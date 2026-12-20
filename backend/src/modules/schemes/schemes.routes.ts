/**
 * Yojanaye (Government Schemes) Routes — Public, Farmer aur Admin Endpoints
 *
 * Public/Farmer endpoints (`/api/v1/schemes/*`):
 *  - GET `/` (list & filter), GET `/categories`, GET `/:id` (scheme details)
 *  - POST `/recommendations`, GET `/missing-fields` (optionalAuth ke saath personalized verdicts)
 *
 * Admin endpoints (`/api/v1/schemes/admin/*`, `requireAdminOrApiKey` se protected):
 *  - Verification queue, audit logs, sabhi schemes listing, create, update aur status transitions.
 */
import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import {
  listSchemes,
  getSchemeById,
  getSchemeCategoriesWithCounts,
  getSchemeRecommendations,
  adminCreateScheme,
  adminUpdateScheme,
  adminUpdateSchemeStatus,
  adminGetVerificationQueue,
  adminGetAuditLogs,
  AdminActor,
} from './schemes.service';
import { FarmerEligibilityProfile, isValidHttpUrl } from './eligibility.service';
import { successResponse } from '../../shared/errors';
import { paginationSchema } from '../../shared/validators';
import {
  requireAdminOrApiKey,
  optionalAuth,
} from '../../shared/auth.middleware';
import { IUser } from '../../models/User';

export const schemesRouter = Router();

const SCHEME_CATEGORIES_ENUM = z.enum([
  'INCOME_SUPPORT',
  'CROP_INSURANCE',
  'AGRICULTURAL_SUBSIDY',
  'IRRIGATION_WATER',
  'FARM_MACHINERY',
  'SEEDS_FERTILIZERS',
  'HORTICULTURE_ORGANIC',
  'SOIL_HEALTH',
  'CREDIT_FINANCE',
  'DAIRY_LIVESTOCK',
  'FISHERIES',
  'FPO_COOPERATIVES',
  'AGRI_INFRASTRUCTURE',
  'WELFARE_PENSION',
  'STATE_ASSISTANCE',
  'OTHER_ASSISTANCE',
]);

const SCHEME_STATUS_ENUM = z.enum([
  'ACTIVE',
  'INACTIVE',
  'EXPIRED',
  'UPCOMING',
  'UNDER_VERIFICATION',
  'REQUIRES_VERIFICATION',
]);

const GOV_LEVEL_ENUM = z.enum(['CENTRAL', 'STATE', 'UT']);

const PROGRAMME_TYPE_ENUM = z.enum([
  'DIRECT_FARMER_SCHEME',
  'INSTITUTIONAL_SUPPORT',
  'INFRASTRUCTURE_PROGRAMME',
  'GOVERNMENT_PORTAL',
  'FARMER_REGISTRY',
  'NGO_PROGRAMME',
  'CSR_PROGRAMME',
  'OTHER',
]);

const ACCESS_TYPE_ENUM = z.enum([
  'DIRECT_APPLICATION',
  'BANK_OR_INSTITUTION_MEDIATED',
  'FPO_OR_CLUSTER',
  'NGO_PARTNERSHIP',
  'INVITE_ONLY',
  'GOVERNMENT_IMPLEMENTED',
  'NOT_ESTABLISHED',
]);

const BENEFICIARY_UNIT_ENUM = z.enum([
  'INDIVIDUAL_FARMER',
  'JOINT_FARMER_HOUSEHOLD',
  'ALLIED_WORKER_VENDOR',
  'COLLECTIVE_FPO_SHG',
  'AGRIBUSINESS_ENTERPRISE',
  'STATE_OR_INSTITUTION',
  'AGRI_GRADUATE',
  'UNKNOWN',
]);

const BENEFIT_CATEGORY_ENUM = z.enum([
  'CASH_TRANSFER',
  'SUBSIDY',
  'CREDIT_OR_INTEREST_SUPPORT',
  'INSURANCE',
  'INPUT_SUPPORT',
  'TRAINING_OR_ADVISORY',
  'INFRASTRUCTURE',
  'MARKET_LINKAGE',
  'OTHER',
  'UNKNOWN',
]);

const OPERATIONAL_STATUS_ENUM = z.enum([
  'ACTIVE_CONFIRMED',
  'HISTORICAL',
  'EXPIRED_OR_CLOSED',
  'UNDER_VERIFICATION',
  'UNKNOWN',
]);

const EVIDENCE_LEVEL_ENUM = z.enum([
  'VERIFIED_OFFICIAL',
  'OFFICIAL_LISTING',
  'SECONDARY_EVIDENCE',
  'UNDER_VERIFICATION',
  'EXPIRED_OR_CLOSED',
]);

const CANONICAL_AVAILABILITY_ENUM = z.enum([
  'OPEN_CONFIRMED',
  'PERIODIC_OR_WINDOW_BASED',
  'INVITE_ONLY',
  'NOT_OPEN',
  'NOT_APPLICABLE',
  'UNKNOWN',
]);

const schemeSearchSchema = paginationSchema.extend({
  state: z.string().trim().optional(),
  district: z.string().trim().optional(),
  category: SCHEME_CATEGORIES_ENUM.optional(),
  governmentLevel: GOV_LEVEL_ENUM.optional(),
  crop: z.string().trim().optional(),
  status: z
    .enum([
      'ACTIVE',
      'INACTIVE',
      'EXPIRED',
      'UPCOMING',
      'UNDER_VERIFICATION',
      'REQUIRES_VERIFICATION',
      'ALL',
    ])
    .optional(),
  search: z.string().trim().optional(),
  includeExpired: z
    .union([z.boolean(), z.string().transform((v) => v === 'true')])
    .optional(),
});

const farmerProfileInputSchema = z.object({
  state: z.string().trim().optional(),
  district: z.string().trim().optional(),
  block: z.string().trim().optional(),
  age: z.number().int().min(14).max(120).optional(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']).optional(),
  socialCategory: z.enum(['GENERAL', 'OBC', 'SC', 'ST', 'OTHER']).optional(),
  farmerCategory: z.string().trim().max(50).optional(),
  landOwnershipStatus: z.enum(['OWNER', 'TENANT', 'SHARECROPPER', 'LEASED', 'LANDLESS']).optional(),
  farmSizeAcres: z.number().nonnegative().max(10000).optional(),
  isIrrigated: z.boolean().optional(),
  irrigationSource: z.string().trim().optional(),
  primaryCrops: z.array(z.string().trim()).optional(),
  currentSeason: z.enum(['KHARIF', 'RABI', 'ZAID']).optional(),
  horticultureCrops: z.array(z.string().trim()).optional(),
  farmingType: z.enum(['CONVENTIONAL', 'ORGANIC', 'NATURAL', 'MIXED']).optional(),
  livestockOwnership: z.boolean().optional(),
  dairyActivity: z.boolean().optional(),
  fisheriesActivity: z.boolean().optional(),
  fpoMembership: z.boolean().optional(),
  equipmentOwned: z.array(z.string().trim()).optional(),
  hasBankAccount: z.boolean().optional(),
  kccStatus: z.enum(['ACTIVE', 'NONE', 'APPLIED']).optional(),
  pmKisanRegistered: z.boolean().optional(),
  soilHealthCardAvailable: z.boolean().optional(),
  hasElectricityConnection: z.boolean().optional(),
  isIncomeTaxPayer: z.boolean().optional(),
  isGovtOrExcludedCategory: z.boolean().optional(),
  hasSocialSecurityCoverage: z.boolean().optional(),
  landHeldBeforeFeb2019OrInherited: z.boolean().optional(),
  landHeldBeforeAug2019: z.boolean().optional(),
});

const recommendationsSchema = z.object({
  farmerProfile: farmerProfileInputSchema.optional(),
  state: z.string().trim().optional(),
  district: z.string().trim().optional(),
  category: SCHEME_CATEGORIES_ENUM.optional(),
  governmentLevel: GOV_LEVEL_ENUM.optional(),
  crop: z.string().trim().optional(),
  eligibilityStatus: z
    .enum(['ELIGIBLE', 'POTENTIALLY_ELIGIBLE', 'NOT_ELIGIBLE', 'NEEDS_VERIFICATION'])
    .optional(),
  search: z.string().trim().optional(),
  includeExpiredOrInactive: z.boolean().optional(),
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

const httpUrlSchema = z
  .string()
  .trim()
  .refine((u) => isValidHttpUrl(u), { message: 'Must be a valid http:// or https:// URL' });

const ruleConditionSchema = z.object({
  id: z.string().min(1),
  field: z.string().min(1),
  operator: z.enum([
    'EQ',
    'NEQ',
    'IN',
    'NOT_IN',
    'GTE',
    'LTE',
    'BETWEEN',
    'INCLUDES_ANY',
    'IS_TRUE',
    'IS_FALSE',
    'IS_PRESENT',
  ]),
  value: z.unknown().optional(),
  requiredForCertainty: z.boolean().optional(),
  labelEn: z.string().min(1),
  labelHi: z.string().min(1),
});

const eligibilityRulesSchema = z.object({
  ruleVersion: z.string().default('1.0.0'),
  mandatoryAll: z.array(ruleConditionSchema).default([]),
  anyOfGroups: z
    .array(
      z.object({
        id: z.string().min(1),
        labelEn: z.string().min(1),
        labelHi: z.string().min(1),
        conditions: z.array(ruleConditionSchema),
      })
    )
    .optional(),
  exclusionRules: z.array(ruleConditionSchema).optional(),
  requiredFields: z.array(z.string()).optional(),
  landholdingMinAcres: z.number().nonnegative().optional(),
  landholdingMaxAcres: z.number().nonnegative().optional(),
  ageMin: z.number().int().min(0).optional(),
  ageMax: z.number().int().max(120).optional(),
  eligibleFarmerCategories: z.array(z.string()).optional(),
  eligibleSocialCategories: z.array(z.string()).optional(),
  externalVerificationRequired: z
    .object({
      reasonEn: z.string().min(1),
      reasonHi: z.string().min(1),
      nextStepEn: z.string().optional(),
      nextStepHi: z.string().optional(),
    })
    .optional(),
});

const adminCreateSchemeSchema = z.object({
  schemeCode: z.string().trim().min(2).max(50),
  slug: z.string().trim().optional(),
  schemeName: z.string().trim().min(3).max(200),
  schemeNameHi: z.string().trim().optional(),
  shortDescription: z.string().trim().optional(),
  shortDescriptionHi: z.string().trim().optional(),
  detailedDescription: z.string().trim().optional(),
  detailedDescriptionHi: z.string().trim().optional(),
  category: SCHEME_CATEGORIES_ENUM.optional(),
  tags: z.array(z.string().trim()).optional(),
  governmentLevel: GOV_LEVEL_ENUM.optional(),
  ministry: z.string().trim().min(2),
  ministryHi: z.string().trim().optional(),
  department: z.string().trim().optional(),
  departmentHi: z.string().trim().optional(),
  implementingAgency: z.string().trim().optional(),
  applicableStates: z.array(z.string().trim()).default([]),
  applicableDistricts: z.array(z.string().trim()).optional(),
  applicableSeasons: z.array(z.enum(['KHARIF', 'RABI', 'ZAID'])).optional(),
  applicableCrops: z.array(z.string().trim()).optional(),
  benefitType: z.string().trim().min(2),
  benefitTypeHi: z.string().trim().optional(),
  benefitDescription: z.string().trim().min(2),
  benefitDescriptionHi: z.string().trim().optional(),
  benefits: z.record(z.string(), z.unknown()).optional(),
  eligibilitySummary: z.string().trim().min(2),
  eligibilitySummaryHi: z.string().trim().optional(),
  eligibilityDetails: z.array(z.string().trim()).default([]),
  eligibilityDetailsHi: z.array(z.string().trim()).optional(),
  exclusions: z.array(z.string().trim()).default([]),
  exclusionsHi: z.array(z.string().trim()).optional(),
  eligibilityRules: eligibilityRulesSchema.optional(),
  documentsRequired: z.array(z.string().trim()).optional(),
  documentsRequiredHi: z.array(z.string().trim()).optional(),
  applicationInstructions: z.string().trim().optional(),
  applicationInstructionsHi: z.string().trim().optional(),
  onlineApplicationSteps: z.array(z.string().trim()).optional(),
  onlineApplicationStepsHi: z.array(z.string().trim()).optional(),
  offlineApplicationSteps: z.array(z.string().trim()).optional(),
  offlineApplicationStepsHi: z.array(z.string().trim()).optional(),
  officialUrl: httpUrlSchema,
  applicationUrl: httpUrlSchema.optional(),
  documentUrl: httpUrlSchema.optional(),
  departmentContact: z.string().trim().optional(),
  applicationDeadline: z.string().trim().optional(),
  applicationDeadlineHi: z.string().trim().optional(),
  applicationAvailability: z
    .enum([
      'OPEN',
      'SEASONAL_WINDOW',
      'STATE_NOTIFIED',
      'CLOSED',
      'CHECK_PORTAL',
      'OPEN_CONFIRMED',
      'PERIODIC_OR_WINDOW_BASED',
      'INVITE_ONLY',
      'NOT_OPEN',
      'NOT_APPLICABLE',
      'UNKNOWN',
    ])
    .optional(),
  canonicalAvailability: CANONICAL_AVAILABILITY_ENUM.optional(),
  portalAvailabilityNote: z.string().trim().optional(),
  portalAvailabilityNoteHi: z.string().trim().optional(),
  alternativeRoutes: z
    .array(
      z.object({
        routeType: z.enum(['CSC', 'BANK', 'STATE_PORTAL', 'DEPARTMENT', 'KVK', 'OTHER']),
        labelEn: z.string().trim().min(1),
        labelHi: z.string().trim().min(1),
        url: httpUrlSchema.optional(),
      })
    )
    .optional(),
  programmeType: PROGRAMME_TYPE_ENUM.optional(),
  accessType: ACCESS_TYPE_ENUM.optional(),
  beneficiaryUnit: BENEFICIARY_UNIT_ENUM.optional(),
  benefitCategory: BENEFIT_CATEGORY_ENUM.optional(),
  operationalStatus: OPERATIONAL_STATUS_ENUM.optional(),
  evidenceLevel: EVIDENCE_LEVEL_ENUM.optional(),
  parentUmbrella: z.string().trim().optional(),
  publicationDate: z.string().trim().optional(),
  officialSourceName: z.string().trim().optional(),
  sourceType: z
    .enum([
      'CENTRAL_PORTAL',
      'STATE_PORTAL',
      'MINISTRY_GUIDELINE',
      'RBI_NABARD_CIRCULAR',
      'GAZETTE_NOTIFICATION',
      'MYSCHEME',
    ])
    .optional(),
  status: SCHEME_STATUS_ENUM.optional(),
  effectiveDate: z.coerce.date().optional(),
  expiryDate: z.coerce.date().optional(),
  adminNotes: z.string().trim().optional(),
  notes: z.string().trim().optional(),
});

const adminUpdateSchemeSchema = adminCreateSchemeSchema.partial().extend({
  auditNote: z.string().trim().optional(),
  lastVerifiedAt: z.coerce.date().optional(),
  verificationStatus: z
    .enum(['VERIFIED', 'PENDING_VERIFICATION', 'STALE', 'UNVERIFIED'])
    .optional(),
});

const adminStatusUpdateSchema = z.object({
  status: SCHEME_STATUS_ENUM,
  markVerified: z.boolean().optional(),
  effectiveDate: z.coerce.date().optional(),
  expiryDate: z.coerce.date().nullable().optional(),
  adminNotes: z.string().trim().optional(),
  note: z.string().trim().optional(),
});

// ─── Helper Functions (Profile extraction aur Admin Actor resolution) ─────────

function getAdminActor(req: Request): AdminActor {
  if (req.user) {
    return {
      actorId: `${req.user.name} (${String(req.user._id)})`,
      actorRole: req.user.role,
    };
  }
  return {
    actorId: 'ADMIN_API_KEY',
    actorRole: 'admin',
  };
}

function extractProfileFromUser(user?: IUser): FarmerEligibilityProfile {
  if (!user) return {};
  const profile: FarmerEligibilityProfile = {};
  if (user.state) profile.state = user.state;
  if (user.district) profile.district = user.district;
  if (user.block) profile.block = user.block;
  if (user.age !== undefined) profile.age = user.age;
  if (user.gender) profile.gender = user.gender;
  if (user.socialCategory) profile.socialCategory = user.socialCategory;
  if (user.farmerCategory) profile.farmerCategory = user.farmerCategory;
  if (user.landOwnershipStatus) profile.landOwnershipStatus = user.landOwnershipStatus;
  if (user.farmSizeAcres !== undefined) profile.farmSizeAcres = user.farmSizeAcres;
  if (user.isIrrigated !== undefined) profile.isIrrigated = user.isIrrigated;
  if (user.irrigationSource) profile.irrigationSource = user.irrigationSource;
  if (user.primaryCrops && user.primaryCrops.length > 0) profile.primaryCrops = user.primaryCrops;
  if (user.currentSeason) profile.currentSeason = user.currentSeason;
  if (user.horticultureCrops && user.horticultureCrops.length > 0) {
    profile.horticultureCrops = user.horticultureCrops;
  }
  if (user.farmingType) profile.farmingType = user.farmingType;
  if (user.livestockOwnership !== undefined) profile.livestockOwnership = user.livestockOwnership;
  if (user.dairyActivity !== undefined) profile.dairyActivity = user.dairyActivity;
  if (user.fisheriesActivity !== undefined) profile.fisheriesActivity = user.fisheriesActivity;
  if (user.fpoMembership !== undefined) profile.fpoMembership = user.fpoMembership;
  if (user.equipmentOwned && user.equipmentOwned.length > 0) {
    profile.equipmentOwned = user.equipmentOwned;
  }
  if (user.hasBankAccount !== undefined) profile.hasBankAccount = user.hasBankAccount;
  if (user.kccStatus) profile.kccStatus = user.kccStatus;
  if (user.pmKisanRegistered !== undefined) profile.pmKisanRegistered = user.pmKisanRegistered;
  if (user.soilHealthCardAvailable !== undefined) {
    profile.soilHealthCardAvailable = user.soilHealthCardAvailable;
  }
  if (user.hasElectricityConnection !== undefined) {
    profile.hasElectricityConnection = user.hasElectricityConnection;
  }
  if (user.isIncomeTaxPayer !== undefined) profile.isIncomeTaxPayer = user.isIncomeTaxPayer;
  if (user.isGovtOrExcludedCategory !== undefined) {
    profile.isGovtOrExcludedCategory = user.isGovtOrExcludedCategory;
  }
  if (user.hasSocialSecurityCoverage !== undefined) {
    profile.hasSocialSecurityCoverage = user.hasSocialSecurityCoverage;
  }
  if (user.landHeldBeforeFeb2019OrInherited !== undefined) {
    profile.landHeldBeforeFeb2019OrInherited = user.landHeldBeforeFeb2019OrInherited;
  }
  if (user.landHeldBeforeAug2019 !== undefined) {
    profile.landHeldBeforeAug2019 = user.landHeldBeforeAug2019;
  }
  return profile;
}

// ─── Public & Farmer Endpoints (Yojana khoj aur personalized eligibility) ──────

// GET /api/v1/schemes
schemesRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const params = schemeSearchSchema.parse(req.query);
    const result = await listSchemes(params);
    return successResponse(res, result.schemes, 200, result.pagination);
  } catch (e) {
    return next(e);
  }
});

// GET /api/v1/schemes/categories
schemesRouter.get('/categories', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const categories = await getSchemeCategoriesWithCounts();
    return successResponse(res, categories);
  } catch (e) {
    return next(e);
  }
});

// POST /api/v1/schemes/recommendations
schemesRouter.post(
  '/recommendations',
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = recommendationsSchema.parse(req.body || {});
      const storedProfile = extractProfileFromUser(req.user);
      const mergedProfile: FarmerEligibilityProfile = {
        ...storedProfile,
        ...(body.farmerProfile || {}),
      };

      const result = await getSchemeRecommendations({
        ...body,
        farmerProfile: mergedProfile,
      });

      return successResponse(res, result);
    } catch (e) {
      return next(e);
    }
  }
);

// GET /api/v1/schemes/missing-fields
schemesRouter.get(
  '/missing-fields',
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const storedProfile = extractProfileFromUser(req.user);
      const result = await getSchemeRecommendations({ farmerProfile: storedProfile });
      return successResponse(res, {
        missingProfileFields: result.missingProfileFields,
        profileUsed: result.profileUsed,
        potentiallyEligibleCount: result.summary.potentiallyEligibleCount,
      });
    } catch (e) {
      return next(e);
    }
  }
);

// ─── Admin Endpoints (Sirf Admin JWT ya valid API Key ke liye protected) ───────

// GET /api/v1/schemes/admin/verification-queue
schemesRouter.get(
  '/admin/verification-queue',
  requireAdminOrApiKey,
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const queue = await adminGetVerificationQueue();
      return successResponse(res, queue);
    } catch (e) {
      return next(e);
    }
  }
);

// GET /api/v1/schemes/admin/audit-logs
schemesRouter.get(
  '/admin/audit-logs',
  requireAdminOrApiKey,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const params = paginationSchema
        .extend({ schemeCode: z.string().trim().optional() })
        .parse(req.query);
      const result = await adminGetAuditLogs(params);
      return successResponse(res, result.logs, 200, result.pagination);
    } catch (e) {
      return next(e);
    }
  }
);

// GET /api/v1/schemes/admin/all
schemesRouter.get(
  '/admin/all',
  requireAdminOrApiKey,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const params = schemeSearchSchema.parse({ ...req.query, status: req.query.status || 'ALL' });
      const result = await listSchemes(params);
      return successResponse(res, result.schemes, 200, result.pagination);
    } catch (e) {
      return next(e);
    }
  }
);

// POST /api/v1/schemes/admin
schemesRouter.post(
  '/admin',
  requireAdminOrApiKey,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = adminCreateSchemeSchema.parse(req.body);
      const actor = getAdminActor(req);
      const created = await adminCreateScheme(input as any, actor);
      return successResponse(res, created, 201);
    } catch (e) {
      return next(e);
    }
  }
);

// PUT /api/v1/schemes/admin/:id
schemesRouter.put(
  '/admin/:id',
  requireAdminOrApiKey,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const updates = adminUpdateSchemeSchema.parse(req.body);
      const actor = getAdminActor(req);
      const updated = await adminUpdateScheme(id, updates as any, actor);
      return successResponse(res, updated);
    } catch (e) {
      return next(e);
    }
  }
);

// PATCH /api/v1/schemes/admin/:id/status
schemesRouter.patch(
  '/admin/:id/status',
  requireAdminOrApiKey,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const payload = adminStatusUpdateSchema.parse(req.body);
      const actor = getAdminActor(req);
      const updated = await adminUpdateSchemeStatus(id, payload, actor);
      return successResponse(res, updated);
    } catch (e) {
      return next(e);
    }
  }
);

// ─── Single Scheme Detail (Static routes ke baad rakhna zaroori hai) ───────────

// GET /api/v1/schemes/:id
schemesRouter.get('/:id', optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const storedProfile = extractProfileFromUser(req.user);
    const hasUserProfile = Object.keys(storedProfile).length > 0;
    const scheme = await getSchemeById(id, hasUserProfile ? storedProfile : undefined);
    return successResponse(res, scheme);
  } catch (e) {
    return next(e);
  }
});
