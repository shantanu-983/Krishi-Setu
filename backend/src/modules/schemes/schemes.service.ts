/**
 * Government Support Engine (Yojanaye) — Service
 *
 * Yeh service verified sarkari krishi yojanaon ko manage karti hai:
 *  - Scheme listing, category summary, aur single-scheme details
 *  - Deterministic rule-based personalized eligibility recommendations
 *  - Freshness tracking (180-day verification guard)
 *  - Audited Admin create/update/status workflows jahan documentary proof zaroori hai
 */

import mongoose from 'mongoose';
import {
  GovernmentScheme,
  IGovernmentScheme,
  SchemeCategory,
  SchemeStatus,
  GovernmentLevel,
  StructuredBenefits,
  StructuredEligibilityRules,
  SourceType,
  ApplicationAvailability,
  CanonicalAvailability,
  ProgrammeType,
  AccessType,
  BeneficiaryUnit,
  BenefitCategory,
  OperationalStatus,
  EvidenceLevel,
  AlternativeRoute,
} from '../../models/GovernmentScheme';
import { SchemeAuditLog, SchemeAuditAction } from '../../models/SchemeAuditLog';
import { NotFoundError, ValidationError } from '../../shared/errors';
import {
  evaluateSchemeEligibility,
  FarmerEligibilityProfile,
  EligibilityEvaluationResult,
  EligibilityStatus,
  computeSchemeFreshness,
  isValidHttpUrl,
  FreshnessAssessment,
} from './eligibility.service';
import { SCHEME_CATEGORIES, CATEGORY_MAP, FIELD_PROMPTS } from './scheme-categories';
import { FarmerProfileFieldKey } from '../../models/GovernmentScheme';

export interface SchemeSearchParams {
  state?: string;
  district?: string;
  category?: SchemeCategory;
  governmentLevel?: GovernmentLevel;
  crop?: string;
  status?: SchemeStatus | 'ALL';
  search?: string;
  includeExpired?: boolean;
  page?: number;
  limit?: number;
}

export interface SchemeListItem {
  id: string;
  schemeCode: string;
  slug?: string;
  schemeName: string;
  schemeNameHi?: string;
  shortDescription?: string;
  shortDescriptionHi?: string;
  category?: SchemeCategory;
  categoryLabelEn?: string;
  categoryLabelHi?: string;
  governmentLevel?: GovernmentLevel;
  ministry: string;
  ministryHi?: string;
  benefitType: string;
  benefitTypeHi?: string;
  benefitDescription: string;
  benefitDescriptionHi?: string;
  benefits?: StructuredBenefits;
  status: string;
  applicableStates: string[];
  applicableDistricts?: string[];
  applicableCrops?: string[];
  applicableSeasons?: string[];
  officialUrl: string;
  applicationUrl?: string;
  documentUrl?: string;
  sourceVerifiedAt: string | null;
  lastVerifiedAt: string | null;
  lastUpdatedAt: string | null;
  verificationStatus?: string;
  applicationAvailability?: string;
  canonicalAvailability: CanonicalAvailability;
  programmeType: ProgrammeType;
  accessType: AccessType;
  beneficiaryUnit: BeneficiaryUnit;
  benefitCategory: BenefitCategory;
  operationalStatus: OperationalStatus;
  evidenceLevel: EvidenceLevel;
  parentUmbrella?: string;
  publicationDate: string;
  portalAvailabilityNote?: string;
  portalAvailabilityNoteHi?: string;
  alternativeRoutes?: AlternativeRoute[];
  eligibilitySummary: string;
  eligibilitySummaryHi?: string;
  freshness: FreshnessAssessment;
}

export interface SchemeDetail extends SchemeListItem {
  detailedDescription?: string;
  detailedDescriptionHi?: string;
  department?: string;
  departmentHi?: string;
  implementingAgency?: string;
  eligibilityDetails: string[];
  eligibilityDetailsHi: string[];
  exclusions: string[];
  exclusionsHi: string[];
  eligibilityRules?: StructuredEligibilityRules;
  documentsRequired: string[];
  documentsRequiredHi: string[];
  applicationInstructions?: string;
  applicationInstructionsHi?: string;
  onlineApplicationSteps: string[];
  onlineApplicationStepsHi: string[];
  offlineApplicationSteps: string[];
  offlineApplicationStepsHi: string[];
  departmentContact?: string;
  applicationDeadline?: string;
  applicationDeadlineHi?: string;
  officialSourceName?: string;
  sourceType?: string;
  effectiveDate?: string | null;
  expiryDate?: string | null;
  dataConfidence?: string;
  completenessScore?: number;
  notes?: string;
  adminNotes?: string;
  disclaimer: string;
  disclaimerHi: string;
  eligibilityEvaluation?: EligibilityEvaluationResult;
}

export interface SchemeWithEligibility extends SchemeListItem {
  eligibility: EligibilityEvaluationResult;
  documentsRequired: string[];
  documentsRequiredHi: string[];
  exclusions: string[];
  exclusionsHi: string[];
}

export interface RecommendationParams {
  farmerProfile?: FarmerEligibilityProfile;
  state?: string;
  district?: string;
  category?: SchemeCategory;
  governmentLevel?: GovernmentLevel;
  crop?: string;
  eligibilityStatus?: EligibilityStatus;
  search?: string;
  includeExpiredOrInactive?: boolean;
  page?: number;
  limit?: number;
}

export interface AdminActor {
  actorId: string;
  actorRole: string;
}

const ELIGIBILITY_DISCLAIMER =
  'This information is sourced from official government portals and is provided for informational purposes only. ' +
  'Krishi Setu eligibility checks are indicative based on your entered profile — not a legal determination or government approval. ' +
  'Always verify final rules, deadlines, and benefits on the official government portal before applying.';

const ELIGIBILITY_DISCLAIMER_HI =
  'यह जानकारी आधिकारिक सरकारी पोर्टलों से ली गई है और केवल मार्गदर्शन के लिए है। ' +
  'कृषि सेतु द्वारा दिखाया गया पात्रता मिलान आपकी प्रोफाइल पर आधारित प्रारंभिक संकेत है, न कि सरकारी स्वीकृति। ' +
  'आवेदन करने से पहले आधिकारिक सरकारी पोर्टल पर अंतिम नियम, तिथि और लाभ अवश्य सत्यापित करें।';

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildSearchRegexConditions(searchTerm: string) {
  const regex = new RegExp(escapeRegex(searchTerm.trim()), 'i');
  return {
    $or: [
      { schemeCode: regex },
      { schemeName: regex },
      { schemeNameHi: regex },
      { shortDescription: regex },
      { shortDescriptionHi: regex },
      { benefitDescription: regex },
      { benefitDescriptionHi: regex },
      { eligibilitySummary: regex },
      { eligibilitySummaryHi: regex },
      { tags: regex },
    ],
  };
}

export function computeCompletenessScore(scheme: Partial<IGovernmentScheme>): number {
  const checks = [
    Boolean(scheme.schemeCode),
    Boolean(scheme.schemeName),
    Boolean(scheme.schemeNameHi),
    Boolean(scheme.shortDescription),
    Boolean(scheme.category),
    Boolean(scheme.ministry),
    Boolean(scheme.benefitDescription),
    Boolean(scheme.eligibilitySummary),
    Boolean(scheme.eligibilityDetails && scheme.eligibilityDetails.length > 0),
    Boolean(scheme.eligibilityRules && (scheme.eligibilityRules.mandatoryAll?.length || scheme.eligibilityRules.anyOfGroups?.length)),
    Boolean(scheme.documentsRequired && scheme.documentsRequired.length > 0),
    Boolean(scheme.officialUrl && isValidHttpUrl(scheme.officialUrl)),
    Boolean(scheme.officialSourceName),
    Boolean(scheme.lastVerifiedAt || scheme.sourceVerifiedAt),
  ];
  const score = Math.round((checks.filter(Boolean).length / checks.length) * 100);
  return score;
}

function buildApplicabilityConditions(params: {
  state?: string;
  district?: string;
  crop?: string;
}): Record<string, unknown>[] {
  const conditions: Record<string, unknown>[] = [];

  if (params.state && params.state.trim()) {
    const stateRegex = new RegExp(`^${escapeRegex(params.state.trim())}$`, 'i');
    conditions.push({
      $or: [
        { applicableStates: { $size: 0 } },
        { applicableStates: { $exists: false } },
        { applicableStates: stateRegex },
      ],
    });
  }

  if (params.district && params.district.trim()) {
    const distRegex = new RegExp(`^${escapeRegex(params.district.trim())}$`, 'i');
    conditions.push({
      $or: [
        { applicableDistricts: { $size: 0 } },
        { applicableDistricts: { $exists: false } },
        { applicableDistricts: distRegex },
      ],
    });
  }

  if (params.crop && params.crop.trim()) {
    const cropRegex = new RegExp(`^${escapeRegex(params.crop.trim())}$`, 'i');
    conditions.push({
      $or: [
        { applicableCrops: { $size: 0 } },
        { applicableCrops: { $exists: false } },
        { applicableCrops: cropRegex },
      ],
    });
  }

  return conditions;
}

// ─── Schemes List aur Filtering ────────────────────────────────────────────────

export async function listSchemes(params: SchemeSearchParams) {
  const andConditions: Record<string, unknown>[] = [];
  const now = new Date();

  if (params.status === 'ALL') {
    // Admin / complete view — koi status filter nahi lagaya jata
  } else if (params.status) {
    andConditions.push({ isActive: params.status !== 'INACTIVE' });
    andConditions.push({ status: params.status });
  } else {
    andConditions.push({ isActive: true, status: 'ACTIVE' });
    if (!params.includeExpired) {
      andConditions.push({
        $or: [
          { expiryDate: { $exists: false } },
          { expiryDate: null },
          { expiryDate: { $gte: now } },
        ],
      });
    }
  }

  andConditions.push(
    ...buildApplicabilityConditions({
      state: params.state,
      district: params.district,
      crop: params.crop,
    })
  );

  if (params.category) {
    andConditions.push({ category: params.category });
  }

  if (params.governmentLevel) {
    andConditions.push({ governmentLevel: params.governmentLevel });
  }

  if (params.search && params.search.trim()) {
    andConditions.push(buildSearchRegexConditions(params.search));
  }

  const filter: Record<string, unknown> =
    andConditions.length > 0 ? { $and: andConditions } : {};

  const page = Math.max(params.page ?? 1, 1);
  const limit = Math.min(Math.max(params.limit ?? 20, 1), 100);
  const skip = (page - 1) * limit;

  const [schemes, total] = await Promise.all([
    GovernmentScheme.find(filter)
      .sort({ governmentLevel: 1, lastVerifiedAt: -1, updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    GovernmentScheme.countDocuments(filter),
  ]);

  return {
    schemes: schemes.map((s) => toListItem(s as IGovernmentScheme)),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

// ─── Single Scheme Detail Fetch ──────────────────────────────────────────────

export async function getSchemeById(
  id: string,
  farmerProfile?: FarmerEligibilityProfile
): Promise<SchemeDetail> {
  let scheme = null;
  if (mongoose.Types.ObjectId.isValid(id)) {
    scheme = await GovernmentScheme.findById(id).lean();
  }
  if (!scheme) {
    scheme = await GovernmentScheme.findOne({
      $or: [{ schemeCode: id.toUpperCase() }, { slug: id.toLowerCase() }],
    }).lean();
  }
  if (!scheme) throw new NotFoundError('Government scheme');

  const detail = toDetailItem(scheme as IGovernmentScheme);
  if (farmerProfile) {
    detail.eligibilityEvaluation = evaluateSchemeEligibility(
      scheme as IGovernmentScheme,
      farmerProfile
    );
  }
  return detail;
}

export async function getSchemeByCode(
  code: string,
  farmerProfile?: FarmerEligibilityProfile
): Promise<SchemeDetail> {
  const scheme = await GovernmentScheme.findOne({
    schemeCode: code.toUpperCase(),
  }).lean();
  if (!scheme) throw new NotFoundError(`Scheme with code ${code}`);
  const detail = toDetailItem(scheme as IGovernmentScheme);
  if (farmerProfile) {
    detail.eligibilityEvaluation = evaluateSchemeEligibility(
      scheme as IGovernmentScheme,
      farmerProfile
    );
  }
  return detail;
}

// ─── Categories Summary (Scheme counts ke saath) ───────────────────────────────

export async function getSchemeCategoriesWithCounts() {
  const now = new Date();
  const counts = await GovernmentScheme.aggregate<{ _id: string; count: number }>([
    {
      $match: {
        isActive: true,
        status: 'ACTIVE',
        $or: [
          { expiryDate: { $exists: false } },
          { expiryDate: null },
          { expiryDate: { $gte: now } },
        ],
      },
    },
    {
      $group: {
        _id: '$category',
        count: { $sum: 1 },
      },
    },
  ]);

  const countMap = new Map(counts.map((c) => [c._id, c.count]));
  return SCHEME_CATEGORIES.map((cat) => ({
    ...cat,
    activeCount: countMap.get(cat.code) || 0,
  }));
}

// ─── Personalized Recommendations Engine (Farmer profile se matching) ──────────

export async function getSchemeRecommendations(params: RecommendationParams) {
  const profile: FarmerEligibilityProfile = {
    ...(params.farmerProfile || {}),
  };

  if (params.state && !profile.state) profile.state = params.state;
  if (params.district && !profile.district) profile.district = params.district;
  if (params.crop && (!profile.primaryCrops || profile.primaryCrops.length === 0)) {
    profile.primaryCrops = [params.crop];
  }

  const andConditions: Record<string, unknown>[] = [];
  const now = new Date();

  if (!params.includeExpiredOrInactive) {
    andConditions.push({
      isActive: true,
      status: { $in: ['ACTIVE', 'UNDER_VERIFICATION', 'REQUIRES_VERIFICATION'] },
    });
    andConditions.push({
      $or: [
        { expiryDate: { $exists: false } },
        { expiryDate: null },
        { expiryDate: { $gte: now } },
      ],
    });
  }

  if (params.category) {
    andConditions.push({ category: params.category });
  }
  if (params.governmentLevel) {
    andConditions.push({ governmentLevel: params.governmentLevel });
  }
  andConditions.push(
    ...buildApplicabilityConditions({
      state: params.state,
      district: params.district,
      crop: params.crop,
    })
  );
  if (params.search && params.search.trim()) {
    andConditions.push(buildSearchRegexConditions(params.search));
  }

  const filter: Record<string, unknown> =
    andConditions.length > 0 ? { $and: andConditions } : {};

  // Sabhi matching schemes ko ek hi lean DB query mein fetch karein (N+1 query se bachaav)
  const rawSchemes = await GovernmentScheme.find(filter)
    .sort({ governmentLevel: 1, lastVerifiedAt: -1 })
    .lean();

  const evaluated: SchemeWithEligibility[] = rawSchemes.map((s) => {
    const doc = s as IGovernmentScheme;
    const evaluation = evaluateSchemeEligibility(doc, profile, now);
    return {
      ...toListItem(doc),
      documentsRequired: doc.documentsRequired ?? [],
      documentsRequiredHi: doc.documentsRequiredHi ?? [],
      exclusions: doc.exclusions ?? [],
      exclusionsHi: doc.exclusionsHi ?? [],
      eligibility: evaluation,
    };
  });

  // Deterministic order mein sort karein: ELIGIBLE -> POTENTIALLY_ELIGIBLE -> NEEDS_VERIFICATION -> NOT_ELIGIBLE
  const rankOrder: Record<EligibilityStatus, number> = {
    ELIGIBLE: 1,
    POTENTIALLY_ELIGIBLE: 2,
    NEEDS_VERIFICATION: 3,
    NOT_ELIGIBLE: 4,
  };
  evaluated.sort(
    (a, b) => rankOrder[a.eligibility.eligibilityStatus] - rankOrder[b.eligibility.eligibilityStatus]
  );

  const eligible = evaluated.filter((s) => s.eligibility.eligibilityStatus === 'ELIGIBLE');
  const potentiallyEligible = evaluated.filter(
    (s) => s.eligibility.eligibilityStatus === 'POTENTIALLY_ELIGIBLE'
  );
  const needsVerification = evaluated.filter(
    (s) => s.eligibility.eligibilityStatus === 'NEEDS_VERIFICATION'
  );
  const notEligible = evaluated.filter((s) => s.eligibility.eligibilityStatus === 'NOT_ELIGIBLE');

  // POTENTIALLY_ELIGIBLE schemes mein jo profile fields missing hain unhe ek saath aggregate karein
  const missingCounter = new Map<
    FarmerProfileFieldKey,
    { count: number; schemeCodes: string[] }
  >();
  for (const s of potentiallyEligible) {
    for (const mf of s.eligibility.missingInfo) {
      const existing = missingCounter.get(mf.field) || { count: 0, schemeCodes: [] };
      existing.count++;
      existing.schemeCodes.push(s.schemeCode);
      missingCounter.set(mf.field, existing);
    }
  }

  const missingProfileFields = Array.from(missingCounter.entries())
    .sort((a, b) => b[1].count - a[1].count)
    .map(([field, meta]) => ({
      field,
      unlocksSchemeCount: meta.count,
      schemeCodes: meta.schemeCodes,
      ...FIELD_PROMPTS[field],
    }));

  const filteredList = params.eligibilityStatus
    ? evaluated.filter((s) => s.eligibility.eligibilityStatus === params.eligibilityStatus)
    : evaluated;

  const page = Math.max(params.page ?? 1, 1);
  const limit = Math.min(Math.max(params.limit ?? 50, 1), 100);
  const skip = (page - 1) * limit;
  const pagedSchemes = filteredList.slice(skip, skip + limit);

  return {
    schemes: pagedSchemes,
    grouped: {
      eligible,
      potentiallyEligible,
      needsVerification,
      notEligible,
    },
    summary: {
      totalEvaluated: evaluated.length,
      eligibleCount: eligible.length,
      potentiallyEligibleCount: potentiallyEligible.length,
      needsVerificationCount: needsVerification.length,
      notEligibleCount: notEligible.length,
      centralCount: evaluated.filter((s) => s.governmentLevel === 'CENTRAL').length,
      stateCount: evaluated.filter((s) => s.governmentLevel !== 'CENTRAL').length,
    },
    missingProfileFields,
    profileUsed: {
      state: profile.state || null,
      district: profile.district || null,
      farmSizeAcres: profile.farmSizeAcres ?? null,
      landOwnershipStatus: profile.landOwnershipStatus || null,
      farmerCategory: profile.farmerCategory || null,
      primaryCrops: profile.primaryCrops || [],
      irrigationSource: profile.irrigationSource || null,
      farmingType: profile.farmingType || null,
      livestockOwnership: profile.livestockOwnership ?? null,
      dairyActivity: profile.dairyActivity ?? null,
      fisheriesActivity: profile.fisheriesActivity ?? null,
      fpoMembership: profile.fpoMembership ?? null,
      hasBankAccount: profile.hasBankAccount ?? null,
      pmKisanRegistered: profile.pmKisanRegistered ?? null,
      age: profile.age ?? null,
      currentSeason: profile.currentSeason || null,
      socialCategory: profile.socialCategory || null,
      isIncomeTaxPayer: profile.isIncomeTaxPayer ?? null,
      isGovtOrExcludedCategory: profile.isGovtOrExcludedCategory ?? null,
      hasSocialSecurityCoverage: profile.hasSocialSecurityCoverage ?? null,
      landHeldBeforeFeb2019OrInherited: profile.landHeldBeforeFeb2019OrInherited ?? null,
      landHeldBeforeAug2019: profile.landHeldBeforeAug2019 ?? null,
    },
    pagination: {
      page,
      limit,
      total: filteredList.length,
      totalPages: Math.ceil(filteredList.length / limit),
    },
    disclaimer: ELIGIBILITY_DISCLAIMER,
    disclaimerHi: ELIGIBILITY_DISCLAIMER_HI,
  };
}

// ─── Admin Management & Audit Trail (Verification, Creation & Status Control) ─

function normalizeNameForDuplicateCheck(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097F]+/g, ' ')
    .trim();
}

export function deriveCanonicalAvailability(
  avail?: ApplicationAvailability,
  explicitCanonical?: CanonicalAvailability
): CanonicalAvailability {
  if (explicitCanonical) return explicitCanonical;
  switch (avail) {
    case 'OPEN':
    case 'OPEN_CONFIRMED':
      return 'OPEN_CONFIRMED';
    case 'SEASONAL_WINDOW':
    case 'STATE_NOTIFIED':
    case 'PERIODIC_OR_WINDOW_BASED':
      return 'PERIODIC_OR_WINDOW_BASED';
    case 'INVITE_ONLY':
      return 'INVITE_ONLY';
    case 'CLOSED':
    case 'NOT_OPEN':
      return 'NOT_OPEN';
    case 'NOT_APPLICABLE':
      return 'NOT_APPLICABLE';
    case 'CHECK_PORTAL':
    case 'UNKNOWN':
    default:
      return 'UNKNOWN';
  }
}

export function deriveOperationalStatus(
  status?: SchemeStatus | string,
  explicit?: OperationalStatus
): OperationalStatus {
  if (explicit) return explicit;
  switch (status) {
    case 'ACTIVE':
      return 'ACTIVE_CONFIRMED';
    case 'EXPIRED':
    case 'INACTIVE':
      return 'EXPIRED_OR_CLOSED';
    case 'UNDER_VERIFICATION':
    case 'REQUIRES_VERIFICATION':
      return 'UNDER_VERIFICATION';
    case 'UPCOMING':
    default:
      return 'UNKNOWN';
  }
}

function isDirectDocumentaryUrl(url?: string): boolean {
  if (!isValidHttpUrl(url)) return false;
  try {
    const parsed = new URL(url!.trim());
    const pathname = parsed.pathname.toLowerCase();
    const full = parsed.href.toLowerCase();
    // Khali homepage URLs ya SPA landing pages direct documentary proof nahi maane jaate
    if ((pathname === '/' || pathname === '') && !parsed.search && (!parsed.hash || parsed.hash === '#/' || parsed.hash === '#/landing')) {
      return false;
    }
    if (full === 'https://www.pib.gov.in/' || full === 'https://pib.gov.in/') {
      return false;
    }
    return (
      pathname.endsWith('.pdf') ||
      full.includes('prid=') ||
      pathname.includes('/documents/') ||
      pathname.includes('/circular') ||
      pathname.includes('/guideline') ||
      pathname.includes('/notification') ||
      pathname.includes('/order') ||
      (pathname.length > 1 && pathname !== '/home')
    );
  } catch {
    return false;
  }
}

export function hasCompleteDocumentaryVerification(input: Partial<IGovernmentScheme>): boolean {
  const proofCandidate = input.documentUrl || input.officialUrl;
  const hasDatedPub =
    typeof input.publicationDate === 'string' &&
    input.publicationDate.trim().length >= 4 &&
    input.publicationDate.trim().toUpperCase() !== 'UNKNOWN';
  const hasSourceName = Boolean(input.officialSourceName && input.officialSourceName.trim().length >= 3);
  const validEvidenceTier = input.evidenceLevel === 'VERIFIED_OFFICIAL';
  const validTaxonomy =
    Boolean(input.programmeType) &&
    Boolean(input.accessType) &&
    input.accessType !== 'NOT_ESTABLISHED';

  return (
    validEvidenceTier &&
    hasDatedPub &&
    hasSourceName &&
    validTaxonomy &&
    isDirectDocumentaryUrl(proofCandidate)
  );
}

export function validateTaxonomyCrossFields(input: Partial<IGovernmentScheme>): void {
  const canonicalAvail = deriveCanonicalAvailability(
    input.applicationAvailability,
    input.canonicalAvailability
  );
  const opStatus = input.operationalStatus;

  if (input.evidenceLevel === 'VERIFIED_OFFICIAL') {
    if (!input.publicationDate || input.publicationDate.trim().toUpperCase() === 'UNKNOWN') {
      throw new ValidationError(
        'VERIFIED_OFFICIAL records require a verified publicationDate (cannot be UNKNOWN).'
      );
    }
    if (input.programmeType === 'NGO_PROGRAMME' || input.programmeType === 'CSR_PROGRAMME') {
      throw new ValidationError(
        'NGO_PROGRAMME and CSR_PROGRAMME disclosures cannot carry VERIFIED_OFFICIAL statutory status.'
      );
    }
    if (!isDirectDocumentaryUrl(input.documentUrl || input.officialUrl)) {
      throw new ValidationError(
        'VERIFIED_OFFICIAL records require a direct dated documentUrl or circular/PRID URL (homepage URLs are insufficient).'
      );
    }
  }

  if (
    (opStatus === 'UNDER_VERIFICATION' || opStatus === 'UNKNOWN') &&
    (canonicalAvail === 'OPEN_CONFIRMED' || canonicalAvail === 'PERIODIC_OR_WINDOW_BASED')
  ) {
    throw new ValidationError(
      'UNDER_VERIFICATION or UNKNOWN operationalStatus cannot pair with OPEN_CONFIRMED or PERIODIC_OR_WINDOW_BASED availability.'
    );
  }

  if (
    (opStatus === 'EXPIRED_OR_CLOSED' || opStatus === 'HISTORICAL') &&
    (canonicalAvail === 'OPEN_CONFIRMED' || canonicalAvail === 'PERIODIC_OR_WINDOW_BASED')
  ) {
    throw new ValidationError(
      'EXPIRED_OR_CLOSED or HISTORICAL operationalStatus cannot assert open application availability.'
    );
  }

  if (
    input.programmeType === 'DIRECT_FARMER_SCHEME' &&
    (input.accessType === 'FPO_OR_CLUSTER' ||
      input.accessType === 'NGO_PARTNERSHIP' ||
      input.accessType === 'INVITE_ONLY')
  ) {
    throw new ValidationError(
      'DIRECT_FARMER_SCHEME cannot use FPO_OR_CLUSTER, NGO_PARTNERSHIP, or INVITE_ONLY accessType.'
    );
  }

  if (
    (input.programmeType === 'GOVERNMENT_PORTAL' || input.programmeType === 'FARMER_REGISTRY') &&
    (input.benefitCategory === 'CASH_TRANSFER' || input.benefitCategory === 'INSURANCE')
  ) {
    throw new ValidationError(
      'GOVERNMENT_PORTAL and FARMER_REGISTRY entries cannot use CASH_TRANSFER or INSURANCE benefitCategory.'
    );
  }
}

export async function adminCreateScheme(
  input: Partial<IGovernmentScheme>,
  actor: AdminActor
): Promise<SchemeDetail> {
  if (!input.schemeCode || !input.schemeName || !input.officialUrl) {
    throw new ValidationError('schemeCode, schemeName, and officialUrl are required');
  }
  if (!isValidHttpUrl(input.officialUrl)) {
    throw new ValidationError('officialUrl must be a valid http:// or https:// URL');
  }
  if (input.applicationUrl && !isValidHttpUrl(input.applicationUrl)) {
    throw new ValidationError('applicationUrl must be a valid http:// or https:// URL');
  }
  if (input.documentUrl && !isValidHttpUrl(input.documentUrl)) {
    throw new ValidationError('documentUrl must be a valid http:// or https:// URL');
  }

  validateTaxonomyCrossFields(input);

  const normalizedCode = input.schemeCode.trim().toUpperCase();
  const slug =
    input.slug?.trim().toLowerCase() ||
    normalizedCode.toLowerCase().replace(/[^a-z0-9-]+/g, '-');

  const existingByCode = await GovernmentScheme.findOne({
    $or: [{ schemeCode: normalizedCode }, { slug }],
  }).lean();
  if (existingByCode) {
    throw new ValidationError(
      `Duplicate scheme detected: schemeCode '${normalizedCode}' or slug '${slug}' already exists.`
    );
  }

  const now = new Date();
  const requestedStatus: SchemeStatus = input.status || 'UNDER_VERIFICATION';
  const documentaryVerified = hasCompleteDocumentaryVerification(input);

  // Security & Data-Safety Gate:
  // Admin agar ACTIVE select kare tab bhi bina documentary verification proof ke scheme VERIFIED nahi hogi;
  // adhuri proof wali nayi scheme UNDER_VERIFICATION mein hi rahegi.
  let effectiveStatus: SchemeStatus = requestedStatus;
  let verificationStatus: 'VERIFIED' | 'PENDING_VERIFICATION' | 'STALE' | 'UNVERIFIED' =
    'PENDING_VERIFICATION';
  let operationalStatus: OperationalStatus = deriveOperationalStatus(
    requestedStatus,
    input.operationalStatus
  );
  let evidenceLevel: EvidenceLevel = input.evidenceLevel || 'UNDER_VERIFICATION';
  let verifiedAt: Date | undefined = undefined;
  let createNote = 'Scheme record created by admin';

  if (requestedStatus === 'ACTIVE') {
    if (documentaryVerified) {
      effectiveStatus = 'ACTIVE';
      verificationStatus = 'VERIFIED';
      operationalStatus = 'ACTIVE_CONFIRMED';
      verifiedAt = input.lastVerifiedAt || input.sourceVerifiedAt || now;
      createNote = 'Scheme created with complete documentary verification proof';
    } else {
      effectiveStatus = 'UNDER_VERIFICATION';
      verificationStatus = 'PENDING_VERIFICATION';
      operationalStatus = 'UNDER_VERIFICATION';
      if (evidenceLevel === 'VERIFIED_OFFICIAL') {
        evidenceLevel = 'UNDER_VERIFICATION';
      }
      createNote =
        'Requested ACTIVE downgraded to UNDER_VERIFICATION (PENDING_VERIFICATION): complete documentary proof and taxonomy required';
    }
  } else if (requestedStatus === 'EXPIRED' || requestedStatus === 'INACTIVE') {
    verificationStatus = 'UNVERIFIED';
    operationalStatus = input.operationalStatus || 'EXPIRED_OR_CLOSED';
    evidenceLevel = input.evidenceLevel || 'EXPIRED_OR_CLOSED';
  }

  const canonicalAvailability = deriveCanonicalAvailability(
    input.applicationAvailability,
    input.canonicalAvailability
  );

  const docData: Partial<IGovernmentScheme> = {
    ...input,
    schemeCode: normalizedCode,
    slug,
    status: effectiveStatus,
    isActive: effectiveStatus !== 'INACTIVE',
    verificationStatus,
    operationalStatus,
    evidenceLevel,
    canonicalAvailability,
    programmeType: input.programmeType || 'OTHER',
    accessType: input.accessType || 'NOT_ESTABLISHED',
    beneficiaryUnit: input.beneficiaryUnit || 'UNKNOWN',
    benefitCategory: input.benefitCategory || 'UNKNOWN',
    publicationDate: input.publicationDate || 'UNKNOWN',
    sourceVerifiedAt: verifiedAt,
    lastVerifiedAt: verifiedAt,
    lastUpdatedAt: now,
    sourceVerifiedBy: documentaryVerified ? input.sourceVerifiedBy || actor.actorId : undefined,
  };
  docData.completenessScore = computeCompletenessScore(docData);

  const created = await GovernmentScheme.create(docData);

  await SchemeAuditLog.create({
    schemeId: created._id,
    schemeCode: created.schemeCode,
    schemeName: created.schemeName,
    action: 'CREATE',
    changedBy: actor.actorId,
    changedByRole: actor.actorRole,
    changes: [
      { field: 'schemeCode', previousValue: null, newValue: created.schemeCode },
      { field: 'status', previousValue: requestedStatus, newValue: created.status },
      { field: 'verificationStatus', previousValue: null, newValue: created.verificationStatus },
      { field: 'officialUrl', previousValue: null, newValue: created.officialUrl },
    ],
    note: createNote,
    timestamp: now,
  });

  return toDetailItem(created);
}

export async function adminUpdateScheme(
  id: string,
  updates: Partial<IGovernmentScheme> & { auditNote?: string },
  actor: AdminActor
): Promise<SchemeDetail> {
  let existing = null;
  if (mongoose.Types.ObjectId.isValid(id)) {
    existing = await GovernmentScheme.findById(id);
  }
  if (!existing) {
    existing = await GovernmentScheme.findOne({ schemeCode: id.toUpperCase() });
  }
  if (!existing) throw new NotFoundError('Government scheme');

  if (updates.officialUrl !== undefined && !isValidHttpUrl(updates.officialUrl)) {
    throw new ValidationError('officialUrl must be a valid http:// or https:// URL');
  }
  if (
    updates.applicationUrl !== undefined &&
    updates.applicationUrl !== '' &&
    !isValidHttpUrl(updates.applicationUrl)
  ) {
    throw new ValidationError('applicationUrl must be a valid http:// or https:// URL');
  }

  const trackedFields: (keyof IGovernmentScheme)[] = [
    'schemeName',
    'schemeNameHi',
    'category',
    'governmentLevel',
    'ministry',
    'benefitType',
    'benefitDescription',
    'benefits',
    'eligibilitySummary',
    'eligibilityDetails',
    'exclusions',
    'eligibilityRules',
    'applicableStates',
    'applicableDistricts',
    'documentsRequired',
    'officialUrl',
    'applicationUrl',
    'documentUrl',
    'officialSourceName',
    'sourceType',
    'applicationAvailability',
    'canonicalAvailability',
    'programmeType',
    'accessType',
    'beneficiaryUnit',
    'benefitCategory',
    'operationalStatus',
    'evidenceLevel',
    'parentUmbrella',
    'publicationDate',
    'portalAvailabilityNote',
    'portalAvailabilityNoteHi',
    'alternativeRoutes',
    'status',
    'effectiveDate',
    'expiryDate',
    'lastVerifiedAt',
    'verificationStatus',
    'adminNotes',
  ];

  const mergedValidationTarget: Partial<IGovernmentScheme> = {
    ...(existing.toObject() as IGovernmentScheme),
    ...updates,
  };
  validateTaxonomyCrossFields(mergedValidationTarget);

  if (
    updates.verificationStatus === 'VERIFIED' &&
    !hasCompleteDocumentaryVerification(mergedValidationTarget)
  ) {
    throw new ValidationError(
      'Cannot mark verificationStatus as VERIFIED without complete documentary verification proof.'
    );
  }

  const changes: Array<{ field: string; previousValue: unknown; newValue: unknown }> = [];
  for (const field of trackedFields) {
    if (updates[field] !== undefined) {
      const prevVal = existing.get(field);
      const nextVal = updates[field];
      if (JSON.stringify(prevVal) !== JSON.stringify(nextVal)) {
        changes.push({
          field: String(field),
          previousValue: prevVal ?? null,
          newValue: nextVal ?? null,
        });
        existing.set(field, nextVal);
      }
    }
  }

  const now = new Date();
  existing.lastUpdatedAt = now;
  if (updates.lastVerifiedAt) {
    existing.sourceVerifiedAt = new Date(updates.lastVerifiedAt);
    existing.lastVerifiedAt = new Date(updates.lastVerifiedAt);
  }
  if (updates.status) {
    existing.isActive = updates.status !== 'INACTIVE';
  }
  existing.completenessScore = computeCompletenessScore(existing);

  await existing.save();

  await SchemeAuditLog.create({
    schemeId: existing._id,
    schemeCode: existing.schemeCode,
    schemeName: existing.schemeName,
    action: 'UPDATE',
    changedBy: actor.actorId,
    changedByRole: actor.actorRole,
    changes,
    note: updates.auditNote || 'Scheme updated by admin',
    timestamp: now,
  });

  return toDetailItem(existing);
}

export async function adminUpdateSchemeStatus(
  id: string,
  payload: {
    status: SchemeStatus;
    markVerified?: boolean;
    effectiveDate?: Date;
    expiryDate?: Date | null;
    adminNotes?: string;
    note?: string;
  },
  actor: AdminActor
): Promise<SchemeDetail> {
  let existing = null;
  if (mongoose.Types.ObjectId.isValid(id)) {
    existing = await GovernmentScheme.findById(id);
  }
  if (!existing) {
    existing = await GovernmentScheme.findOne({ schemeCode: id.toUpperCase() });
  }
  if (!existing) throw new NotFoundError('Government scheme');

  if (payload.status === 'ACTIVE' && !isValidHttpUrl(existing.officialUrl)) {
    throw new ValidationError('Cannot activate scheme without a valid officialUrl');
  }

  const now = new Date();
  const changes: Array<{ field: string; previousValue: unknown; newValue: unknown }> = [];

  if (existing.status !== payload.status) {
    changes.push({
      field: 'status',
      previousValue: existing.status,
      newValue: payload.status,
    });
    existing.status = payload.status;
    existing.operationalStatus = deriveOperationalStatus(payload.status);
  }

  const nextIsActive = payload.status !== 'INACTIVE';
  if (existing.isActive !== nextIsActive) {
    changes.push({
      field: 'isActive',
      previousValue: existing.isActive,
      newValue: nextIsActive,
    });
    existing.isActive = nextIsActive;
  }

  if (payload.effectiveDate !== undefined) {
    changes.push({
      field: 'effectiveDate',
      previousValue: existing.effectiveDate ?? null,
      newValue: payload.effectiveDate,
    });
    existing.effectiveDate = payload.effectiveDate;
  }

  if (payload.expiryDate !== undefined) {
    changes.push({
      field: 'expiryDate',
      previousValue: existing.expiryDate ?? null,
      newValue: payload.expiryDate,
    });
    existing.expiryDate = payload.expiryDate || undefined;
  }

  if (payload.markVerified) {
    changes.push({
      field: 'lastVerifiedAt',
      previousValue: existing.lastVerifiedAt ?? null,
      newValue: now,
    });
    existing.lastVerifiedAt = now;
    existing.sourceVerifiedAt = now;
    existing.sourceVerifiedBy = actor.actorId;
    existing.verificationStatus = 'VERIFIED';
  } else if (payload.status === 'UNDER_VERIFICATION' || payload.status === 'REQUIRES_VERIFICATION') {
    existing.verificationStatus = 'PENDING_VERIFICATION';
  }

  if (payload.adminNotes !== undefined) {
    existing.adminNotes = payload.adminNotes;
  }

  existing.lastUpdatedAt = now;
  existing.completenessScore = computeCompletenessScore(existing);
  await existing.save();

  const action: SchemeAuditAction =
    payload.status === 'INACTIVE'
      ? 'DEACTIVATE'
      : payload.markVerified
      ? 'VERIFY'
      : 'STATUS_CHANGE';

  await SchemeAuditLog.create({
    schemeId: existing._id,
    schemeCode: existing.schemeCode,
    schemeName: existing.schemeName,
    action,
    changedBy: actor.actorId,
    changedByRole: actor.actorRole,
    changes,
    note: payload.note || `Status changed to ${payload.status}`,
    timestamp: now,
  });

  return toDetailItem(existing);
}

export async function adminGetVerificationQueue() {
  const now = new Date();
  const allSchemes = await GovernmentScheme.find({}).sort({ updatedAt: -1 }).lean();

  const queueItems: Array<SchemeListItem & { queueReasons: string[] }> = [];
  const nameGroups = new Map<string, string[]>();

  for (const s of allSchemes) {
    const doc = s as IGovernmentScheme;
    const freshness = computeSchemeFreshness(doc, now);
    const reasons: string[] = [];

    if (doc.status === 'UNDER_VERIFICATION' || doc.status === 'REQUIRES_VERIFICATION') {
      reasons.push(`Status is ${doc.status}`);
    }
    if (doc.verificationStatus !== 'VERIFIED') {
      reasons.push(`Verification status: ${doc.verificationStatus || 'UNVERIFIED'}`);
    }
    if (!isValidHttpUrl(doc.officialUrl)) {
      reasons.push('Invalid or missing officialUrl');
    }
    if (freshness.isStale) {
      reasons.push(freshness.staleReasonEn || 'Verification date missing or stale');
    }
    if (freshness.isExpired && doc.status === 'ACTIVE') {
      reasons.push('Expiry date passed while still marked ACTIVE');
    }

    const normName = normalizeNameForDuplicateCheck(doc.schemeName);
    const existingGroup = nameGroups.get(normName) || [];
    existingGroup.push(doc.schemeCode);
    nameGroups.set(normName, existingGroup);

    if (reasons.length > 0) {
      queueItems.push({
        ...toListItem(doc),
        queueReasons: reasons,
      });
    }
  }

  const potentialDuplicates = Array.from(nameGroups.entries())
    .filter(([, codes]) => codes.length > 1)
    .map(([normalizedName, schemeCodes]) => ({ normalizedName, schemeCodes }));

  return {
    totalInRegistry: allSchemes.length,
    dueForVerificationCount: queueItems.length,
    queue: queueItems,
    potentialDuplicates,
  };
}

export async function adminGetAuditLogs(params: {
  schemeCode?: string;
  page?: number;
  limit?: number;
}) {
  const filter: Record<string, unknown> = {};
  if (params.schemeCode) {
    filter.schemeCode = params.schemeCode.toUpperCase();
  }
  const page = Math.max(params.page ?? 1, 1);
  const limit = Math.min(Math.max(params.limit ?? 25, 1), 100);
  const skip = (page - 1) * limit;

  const [logs, total] = await Promise.all([
    SchemeAuditLog.find(filter).sort({ timestamp: -1 }).skip(skip).limit(limit).lean(),
    SchemeAuditLog.countDocuments(filter),
  ]);

  return {
    logs: logs.map((l) => ({
      id: String(l._id),
      schemeId: String(l.schemeId),
      schemeCode: l.schemeCode,
      schemeName: l.schemeName,
      action: l.action,
      changedBy: l.changedBy,
      changedByRole: l.changedByRole,
      changes: l.changes,
      note: l.note,
      timestamp: l.timestamp.toISOString(),
    })),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

// ─── Response Mappers (DB document ko clean API DTO mein badalna) ───────────────

function toListItem(s: IGovernmentScheme): SchemeListItem {
  const catMeta = s.category ? CATEGORY_MAP.get(s.category) : undefined;
  const verifiedDate = s.lastVerifiedAt || s.sourceVerifiedAt;
  const freshness = computeSchemeFreshness(s);

  return {
    id: String(s._id),
    schemeCode: s.schemeCode,
    slug: s.slug,
    schemeName: s.schemeName,
    schemeNameHi: s.schemeNameHi,
    shortDescription: s.shortDescription || s.eligibilitySummary,
    shortDescriptionHi: s.shortDescriptionHi || s.eligibilitySummaryHi,
    category: s.category,
    categoryLabelEn: catMeta?.labelEn,
    categoryLabelHi: catMeta?.labelHi,
    governmentLevel: s.governmentLevel || (s.applicableStates?.length ? 'STATE' : 'CENTRAL'),
    ministry: s.ministry,
    ministryHi: s.ministryHi,
    benefitType: s.benefitType,
    benefitTypeHi: s.benefitTypeHi,
    benefitDescription: s.benefitDescription,
    benefitDescriptionHi: s.benefitDescriptionHi,
    benefits: s.benefits,
    status: s.status,
    applicableStates: s.applicableStates || [],
    applicableDistricts: s.applicableDistricts || [],
    applicableCrops: s.applicableCrops || [],
    applicableSeasons: s.applicableSeasons || [],
    officialUrl: s.officialUrl,
    applicationUrl: s.applicationUrl,
    documentUrl: s.documentUrl,
    sourceVerifiedAt: verifiedDate ? new Date(verifiedDate).toISOString() : null,
    lastVerifiedAt: verifiedDate ? new Date(verifiedDate).toISOString() : null,
    lastUpdatedAt: s.lastUpdatedAt ? new Date(s.lastUpdatedAt).toISOString() : null,
    verificationStatus: s.verificationStatus,
    applicationAvailability: s.applicationAvailability,
    canonicalAvailability: deriveCanonicalAvailability(
      s.applicationAvailability,
      s.canonicalAvailability
    ),
    programmeType: s.programmeType || 'OTHER',
    accessType: s.accessType || 'NOT_ESTABLISHED',
    beneficiaryUnit: s.beneficiaryUnit || 'UNKNOWN',
    benefitCategory: s.benefitCategory || 'UNKNOWN',
    operationalStatus: deriveOperationalStatus(s.status, s.operationalStatus),
    evidenceLevel: s.evidenceLevel || 'UNDER_VERIFICATION',
    parentUmbrella: s.parentUmbrella,
    publicationDate: s.publicationDate || 'UNKNOWN',
    portalAvailabilityNote: s.portalAvailabilityNote,
    portalAvailabilityNoteHi: s.portalAvailabilityNoteHi,
    alternativeRoutes: s.alternativeRoutes || [],
    eligibilitySummary: s.eligibilitySummary,
    eligibilitySummaryHi: s.eligibilitySummaryHi,
    freshness,
  };
}

function toDetailItem(s: IGovernmentScheme): SchemeDetail {
  return {
    ...toListItem(s),
    detailedDescription: s.detailedDescription || s.eligibilitySummary,
    detailedDescriptionHi: s.detailedDescriptionHi || s.eligibilitySummaryHi,
    department: s.department,
    departmentHi: s.departmentHi,
    implementingAgency: s.implementingAgency,
    eligibilityDetails: s.eligibilityDetails || [],
    eligibilityDetailsHi: s.eligibilityDetailsHi || [],
    exclusions: s.exclusions || [],
    exclusionsHi: s.exclusionsHi || [],
    eligibilityRules: s.eligibilityRules,
    documentsRequired: s.documentsRequired ?? [],
    documentsRequiredHi: s.documentsRequiredHi ?? [],
    applicationInstructions: s.applicationInstructions,
    applicationInstructionsHi: s.applicationInstructionsHi,
    onlineApplicationSteps: s.onlineApplicationSteps || [],
    onlineApplicationStepsHi: s.onlineApplicationStepsHi || [],
    offlineApplicationSteps: s.offlineApplicationSteps || [],
    offlineApplicationStepsHi: s.offlineApplicationStepsHi || [],
    departmentContact: s.departmentContact,
    applicationDeadline: s.applicationDeadline,
    applicationDeadlineHi: s.applicationDeadlineHi,
    officialSourceName: s.officialSourceName,
    sourceType: s.sourceType,
    effectiveDate: s.effectiveDate ? new Date(s.effectiveDate).toISOString() : null,
    expiryDate: s.expiryDate ? new Date(s.expiryDate).toISOString() : null,
    dataConfidence: s.dataConfidence,
    completenessScore: s.completenessScore ?? computeCompletenessScore(s),
    notes: s.notes,
    adminNotes: s.adminNotes,
    disclaimer: ELIGIBILITY_DISCLAIMER,
    disclaimerHi: ELIGIBILITY_DISCLAIMER_HI,
  };
}
