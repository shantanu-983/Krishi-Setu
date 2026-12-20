/**
 * Government Schemes Deterministic Eligibility Engine — Service
 *
 * Yeh service farmer profile aur scheme rules ko compare karke 4 strict,
 * explainable verdicts return karti hai:
 *  - ELIGIBLE: Sabhi mandatory shartein poori aur documentary verification valid
 *  - POTENTIALLY_ELIGIBLE: Kuch zaroori profile fields missing hain
 *  - NEEDS_VERIFICATION: Scheme verification >180 din purani (stale) hai ya external portal check chahiye
 *  - NOT_ELIGIBLE: Koi exclusion rule ya eligibility condition fail hui
 */
import {
  IGovernmentScheme,
  EligibilityConditionRule,
  FarmerProfileFieldKey,
  RuleOperator,
} from '../../models/GovernmentScheme';
/**
 * Government Schemes Deterministic Eligibility Engine — Service
 *
 * Yeh service farmer profile aur scheme rules ko compare karke 4 strict,
 * explainable verdicts return karti hai:
 *  - ELIGIBLE: Sabhi mandatory shartein poori aur documentary verification valid
 *  - POTENTIALLY_ELIGIBLE: Kuch zaroori profile fields missing hain
 *  - NEEDS_VERIFICATION: Scheme verification >180 din purani (stale) hai ya external portal check chahiye
 *  - NOT_ELIGIBLE: Koi exclusion rule ya eligibility condition fail hui
 */
import { FIELD_PROMPTS } from './scheme-categories';

export type EligibilityStatus =
  | 'ELIGIBLE'
  | 'POTENTIALLY_ELIGIBLE'
  | 'NOT_ELIGIBLE'
  | 'NEEDS_VERIFICATION';

export interface FarmerEligibilityProfile {
  state?: string;
  district?: string;
  block?: string;
  age?: number;
  gender?: string;
  socialCategory?: string;
  farmerCategory?: string;
  landOwnershipStatus?: string;
  farmSizeAcres?: number;
  isIrrigated?: boolean;
  irrigationSource?: string;
  primaryCrops?: string[];
  currentSeason?: string;
  horticultureCrops?: string[];
  farmingType?: string;
  livestockOwnership?: boolean;
  dairyActivity?: boolean;
  fisheriesActivity?: boolean;
  fpoMembership?: boolean;
  equipmentOwned?: string[];
  hasBankAccount?: boolean;
  kccStatus?: string;
  pmKisanRegistered?: boolean;
  soilHealthCardAvailable?: boolean;
  hasElectricityConnection?: boolean;
  isIncomeTaxPayer?: boolean;
  isGovtOrExcludedCategory?: boolean;
  hasSocialSecurityCoverage?: boolean;
  landHeldBeforeFeb2019OrInherited?: boolean;
  landHeldBeforeAug2019?: boolean;
}

export interface ConditionEvaluationItem {
  id: string;
  field: FarmerProfileFieldKey | string;
  labelEn: string;
  labelHi: string;
}

export interface FailedConditionItem extends ConditionEvaluationItem {
  reasonEn: string;
  reasonHi: string;
}

export interface MissingFieldPrompt {
  field: FarmerProfileFieldKey;
  labelEn: string;
  labelHi: string;
  promptEn: string;
  promptHi: string;
}

export interface FreshnessAssessment {
  isStale: boolean;
  daysSinceVerified: number | null;
  lastVerifiedAt: string | null;
  staleReasonEn?: string;
  staleReasonHi?: string;
  isExpired: boolean;
}

export interface EligibilityEvaluationResult {
  eligibilityStatus: EligibilityStatus;
  satisfiedConditions: ConditionEvaluationItem[];
  missingInfo: MissingFieldPrompt[];
  failedConditions: FailedConditionItem[];
  exclusionsTriggered: ConditionEvaluationItem[];
  summaryEn: string;
  summaryHi: string;
  nextStepEn: string;
  nextStepHi: string;
  ruleVersion: string;
  evaluatedAt: string;
  freshness: FreshnessAssessment;
}

export const VERIFICATION_STALE_DAYS = 180;

export function isValidHttpUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function normalizeFarmerCategory(
  rawCategory?: string,
  farmSizeAcres?: number
): string | undefined {
  if (rawCategory && rawCategory.trim()) {
    const c = rawCategory.trim().toUpperCase();
    if (c.includes('MARGINAL')) return 'MARGINAL';
    if (c.includes('SEMI')) return 'SEMI_MEDIUM';
    if (c.includes('SMALL')) return 'SMALL';
    if (c.includes('MEDIUM')) return 'MEDIUM';
    if (c.includes('LARGE')) return 'LARGE';
    if (c.includes('LANDLESS')) return 'LANDLESS';
    return c;
  }
  if (typeof farmSizeAcres === 'number' && !Number.isNaN(farmSizeAcres)) {
    if (farmSizeAcres <= 0) return 'LANDLESS';
    if (farmSizeAcres <= 2.47) return 'MARGINAL'; // <= 1 hectare
    if (farmSizeAcres <= 4.94) return 'SMALL'; // 1-2 hectares
    if (farmSizeAcres <= 9.88) return 'SEMI_MEDIUM'; // 2-4 hectares
    if (farmSizeAcres <= 24.7) return 'MEDIUM'; // 4-10 hectares
    return 'LARGE';
  }
  return undefined;
}

export function computeSchemeFreshness(
  scheme: Pick<IGovernmentScheme, 'sourceVerifiedAt' | 'lastVerifiedAt' | 'expiryDate' | 'status'>,
  now: Date = new Date()
): FreshnessAssessment {
  const verifiedDate = scheme.lastVerifiedAt || scheme.sourceVerifiedAt;
  let daysSinceVerified: number | null = null;
  let isStale = false;
  let staleReasonEn: string | undefined;
  let staleReasonHi: string | undefined;

  if (!verifiedDate) {
    isStale = true;
    staleReasonEn = 'Verification date is missing; re-verification recommended.';
    staleReasonHi = 'सत्यापन तिथि उपलब्ध नहीं है; पुनः सत्यापन आवश्यक है।';
  } else {
    const diffMs = now.getTime() - new Date(verifiedDate).getTime();
    daysSinceVerified = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
    if (daysSinceVerified > VERIFICATION_STALE_DAYS) {
      isStale = true;
      staleReasonEn = `Last verified ${daysSinceVerified} days ago (> ${VERIFICATION_STALE_DAYS} days threshold).`;
      staleReasonHi = `अंतिम सत्यापन ${daysSinceVerified} दिन पहले हुआ था (${VERIFICATION_STALE_DAYS} दिन से पुराना)।`;
    }
  }

  const isExpired =
    scheme.status === 'EXPIRED' ||
    Boolean(scheme.expiryDate && new Date(scheme.expiryDate).getTime() < now.getTime());

  return {
    isStale,
    daysSinceVerified,
    lastVerifiedAt: verifiedDate ? new Date(verifiedDate).toISOString() : null,
    staleReasonEn,
    staleReasonHi,
    isExpired,
  };
}

export function isRainfedSource(irrigationSource?: unknown): boolean {
  return (
    typeof irrigationSource === 'string' &&
    irrigationSource.trim().toLowerCase().includes('rainfed')
  );
}

function getProfileFieldValue(
  profile: FarmerEligibilityProfile,
  field: FarmerProfileFieldKey
): unknown {
  if (field === 'farmerCategory') {
    return normalizeFarmerCategory(profile.farmerCategory, profile.farmSizeAcres);
  }
  if (field === 'isIrrigated') {
    if (typeof profile.isIrrigated === 'boolean') return profile.isIrrigated;
    if (profile.irrigationSource) {
      return !isRainfedSource(profile.irrigationSource);
    }
    return undefined;
  }
  return profile[field];
}

function isValueMissing(val: unknown): boolean {
  if (val === undefined || val === null) return true;
  if (typeof val === 'string' && val.trim() === '') return true;
  if (Array.isArray(val) && val.length === 0) return true;
  return false;
}

function evaluateOperator(
  actual: unknown,
  operator: RuleOperator,
  expected: unknown
): boolean {
  switch (operator) {
    case 'IS_PRESENT':
      return !isValueMissing(actual);
    case 'IS_TRUE':
      return actual === true;
    case 'IS_FALSE':
      return actual === false;
    case 'EQ': {
      if (typeof actual === 'string' && typeof expected === 'string') {
        return actual.trim().toLowerCase() === expected.trim().toLowerCase();
      }
      return actual === expected;
    }
    case 'NEQ': {
      if (typeof actual === 'string' && typeof expected === 'string') {
        return actual.trim().toLowerCase() !== expected.trim().toLowerCase();
      }
      return actual !== expected;
    }
    case 'IN': {
      if (!Array.isArray(expected)) return false;
      const actualNorm =
        typeof actual === 'string' ? actual.trim().toLowerCase() : actual;
      return expected.some((item) =>
        typeof item === 'string' && typeof actualNorm === 'string'
          ? item.trim().toLowerCase() === actualNorm
          : item === actual
      );
    }
    case 'NOT_IN': {
      if (!Array.isArray(expected)) return true;
      const actualNorm =
        typeof actual === 'string' ? actual.trim().toLowerCase() : actual;
      return !expected.some((item) =>
        typeof item === 'string' && typeof actualNorm === 'string'
          ? item.trim().toLowerCase() === actualNorm
          : item === actual
      );
    }
    case 'GTE':
      return typeof actual === 'number' && typeof expected === 'number' && actual >= expected;
    case 'LTE':
      return typeof actual === 'number' && typeof expected === 'number' && actual <= expected;
    case 'BETWEEN': {
      if (!Array.isArray(expected) || expected.length < 2 || typeof actual !== 'number') {
        return false;
      }
      return actual >= Number(expected[0]) && actual <= Number(expected[1]);
    }
    case 'INCLUDES_ANY': {
      if (!Array.isArray(actual) || !Array.isArray(expected)) return false;
      const lowerExpected = expected.map((e) => String(e).trim().toLowerCase());
      return actual.some((item) => lowerExpected.includes(String(item).trim().toLowerCase()));
    }
    default:
      return false;
  }
}

function addMissingField(
  missingMap: Map<FarmerProfileFieldKey, MissingFieldPrompt>,
  field: FarmerProfileFieldKey
) {
  if (missingMap.has(field)) return;
  const meta = FIELD_PROMPTS[field];
  missingMap.set(field, {
    field,
    labelEn: meta?.labelEn || field,
    labelHi: meta?.labelHi || field,
    promptEn: meta?.promptEn || `Please provide ${field}`,
    promptHi: meta?.promptHi || `कृपया ${field} दर्ज करें`,
  });
}

function evaluateSingleCondition(
  rule: EligibilityConditionRule,
  profile: FarmerEligibilityProfile
): 'PASS' | 'FAIL' | 'MISSING' {
  const actual = getProfileFieldValue(profile, rule.field);
  if (isValueMissing(actual)) {
    return 'MISSING';
  }
  if (rule.id === 'kusum-water' && isRainfedSource(actual)) {
    return 'FAIL';
  }
  return evaluateOperator(actual, rule.operator, rule.value) ? 'PASS' : 'FAIL';
}

/**
 * Deterministic aur explainable rule-based eligibility evaluator.
 * Yeh scheme ka active/verified status, source verification freshness, location applicability,
 * exclusion rules, mandatory AND conditions aur OR condition groups check karta hai.
 */
export function evaluateSchemeEligibility(
  scheme: IGovernmentScheme,
  profile: FarmerEligibilityProfile = {},
  now: Date = new Date()
): EligibilityEvaluationResult {
  const evaluatedAt = now.toISOString();
  const freshness = computeSchemeFreshness(scheme, now);
  const satisfiedConditions: ConditionEvaluationItem[] = [];
  const failedConditions: FailedConditionItem[] = [];
  const exclusionsTriggered: ConditionEvaluationItem[] = [];
  const missingMap = new Map<FarmerProfileFieldKey, MissingFieldPrompt>();

  const ruleVersion = scheme.eligibilityRules?.ruleVersion || '1.0.0';

  // 1. Pehle official source aur documentary verification status verify karein
  const hasValidOfficialUrl = isValidHttpUrl(scheme.officialUrl);
  const isSchemeUnderVerification =
    scheme.status === 'UNDER_VERIFICATION' ||
    scheme.status === 'REQUIRES_VERIFICATION' ||
    scheme.verificationStatus === 'UNVERIFIED';

  if (!hasValidOfficialUrl || isSchemeUnderVerification) {
    const reasonEn = !hasValidOfficialUrl
      ? 'Official government portal URL is missing or invalid.'
      : 'Scheme guidelines or active status are currently under verification.';
    const reasonHi = !hasValidOfficialUrl
      ? 'आधिकारिक सरकारी पोर्टल लिंक उपलब्ध या मान्य नहीं है।'
      : 'योजना के नियम या सक्रिय स्थिति वर्तमान में सत्यापन के अधीन हैं।';

    return {
      eligibilityStatus: 'NEEDS_VERIFICATION',
      satisfiedConditions,
      missingInfo: [],
      failedConditions: [],
      exclusionsTriggered: [],
      summaryEn: reasonEn,
      summaryHi: reasonHi,
      nextStepEn: 'Check official government agriculture portals or await Krishi Setu admin verification.',
      nextStepHi: 'कृपया आधिकारिक सरकारी पोर्टल जांचें या कृषि सेतु एडमिन सत्यापन की प्रतीक्षा करें।',
      ruleVersion,
      evaluatedAt,
      freshness,
    };
  }

  // 2. Scheme ka lifecycle status (ACTIVE / EXPIRED / INACTIVE / UPCOMING) check karein
  if (freshness.isExpired || scheme.status === 'INACTIVE' || !scheme.isActive) {
    const labelEn = freshness.isExpired ? 'Scheme validity expired' : 'Scheme currently inactive';
    const labelHi = freshness.isExpired ? 'योजना की अवधि समाप्त हो चुकी है' : 'योजना वर्तमान में निष्क्रिय है';
    failedConditions.push({
      id: 'scheme-lifecycle-status',
      field: 'state',
      labelEn,
      labelHi,
      reasonEn: `${scheme.schemeName} is no longer open for applications (${scheme.status}).`,
      reasonHi: `${scheme.schemeNameHi || scheme.schemeName} वर्तमान में आवेदन के लिए खुला नहीं है (${scheme.status})।`,
    });

    return {
      eligibilityStatus: 'NOT_ELIGIBLE',
      satisfiedConditions,
      missingInfo: [],
      failedConditions,
      exclusionsTriggered,
      summaryEn: labelEn,
      summaryHi: labelHi,
      nextStepEn: 'Explore currently active Central or State schemes below.',
      nextStepHi: 'नीचे दी गई वर्तमान सक्रिय केंद्र या राज्य योजनाओं को देखें।',
      ruleVersion,
      evaluatedAt,
      freshness,
    };
  }

  if (
    scheme.status === 'UPCOMING' ||
    (scheme.effectiveDate && new Date(scheme.effectiveDate).getTime() > now.getTime())
  ) {
    failedConditions.push({
      id: 'scheme-upcoming',
      field: 'state',
      labelEn: 'Scheme not yet active (Upcoming)',
      labelHi: 'योजना अभी शुरू नहीं हुई है (आगामी)',
      reasonEn: 'Applications for this scheme have not opened yet.',
      reasonHi: 'इस योजना के लिए आवेदन अभी प्रारंभ नहीं हुए हैं।',
    });

    return {
      eligibilityStatus: 'NOT_ELIGIBLE',
      satisfiedConditions,
      missingInfo: [],
      failedConditions,
      exclusionsTriggered,
      summaryEn: 'This scheme is marked as upcoming and is not open yet.',
      summaryHi: 'यह आगामी योजना है और अभी आवेदन के लिए खुली नहीं है।',
      nextStepEn: 'Monitor official portal announcements for launch date.',
      nextStepHi: 'प्रारंभ तिथि के लिए आधिकारिक पोर्टल पर सूचना देखें।',
      ruleVersion,
      evaluatedAt,
      freshness,
    };
  }

  // 2b. Stale verification guard: agar scheme 180 din se zyada purani ya STALE mark ho
  // toh kabhi definitive ELIGIBLE verdict return na karein.
  if (freshness.isStale || scheme.verificationStatus === 'STALE') {
    return {
      eligibilityStatus: 'NEEDS_VERIFICATION',
      satisfiedConditions,
      missingInfo: [],
      failedConditions: [],
      exclusionsTriggered: [],
      summaryEn:
        freshness.staleReasonEn ||
        'Scheme verification is stale (>180 days) and requires admin re-verification.',
      summaryHi:
        freshness.staleReasonHi ||
        'योजना का सत्यापन 180 दिनों से अधिक पुराना है; पुनः सत्यापन आवश्यक है।',
      nextStepEn: 'Verify latest terms on the official government portal or await re-verification.',
      nextStepHi: 'आधिकारिक सरकारी पोर्टल पर नवीनतम शर्तें जांचें या पुनः सत्यापन की प्रतीक्षा करें।',
      ruleVersion,
      evaluatedAt,
      freshness,
    };
  }

  // 3. State aur District applicability check (Central vs specific State/District schemes)
  if (scheme.applicableStates && scheme.applicableStates.length > 0) {
    if (isValueMissing(profile.state)) {
      addMissingField(missingMap, 'state');
    } else {
      const farmerState = profile.state!.trim().toLowerCase();
      const matchesState = scheme.applicableStates.some(
        (s) => s.trim().toLowerCase() === farmerState
      );
      if (matchesState) {
        satisfiedConditions.push({
          id: 'state-applicability',
          field: 'state',
          labelEn: `Resides in applicable state (${profile.state})`,
          labelHi: `लागू राज्य (${profile.state}) के निवासी हैं`,
        });
      } else {
        failedConditions.push({
          id: 'state-applicability',
          field: 'state',
          labelEn: 'State applicability requirement',
          labelHi: 'राज्य लागू होने की शर्त',
          reasonEn: `Scheme applies only to ${scheme.applicableStates.join(', ')}; your state is ${profile.state}.`,
          reasonHi: `यह योजना केवल ${scheme.applicableStates.join(', ')} के लिए है; आपका राज्य ${profile.state} है।`,
        });
      }
    }
  } else {
    satisfiedConditions.push({
      id: 'all-india-applicability',
      field: 'state',
      labelEn: 'Applicable across all States & UTs of India',
      labelHi: 'पूरे भारत के सभी राज्यों और केंद्र शासित प्रदेशों में लागू',
    });
  }

  if (scheme.applicableDistricts && scheme.applicableDistricts.length > 0) {
    if (isValueMissing(profile.district)) {
      addMissingField(missingMap, 'district');
    } else {
      const farmerDist = profile.district!.trim().toLowerCase();
      const matchesDist = scheme.applicableDistricts.some(
        (d) => d.trim().toLowerCase() === farmerDist
      );
      if (matchesDist) {
        satisfiedConditions.push({
          id: 'district-applicability',
          field: 'district',
          labelEn: `District (${profile.district}) is covered`,
          labelHi: `जिला (${profile.district}) इस योजना में शामिल है`,
        });
      } else {
        failedConditions.push({
          id: 'district-applicability',
          field: 'district',
          labelEn: 'District applicability requirement',
          labelHi: 'जिला लागू होने की शर्त',
          reasonEn: `Scheme covers specific districts (${scheme.applicableDistricts.join(', ')}); your district is ${profile.district}.`,
          reasonHi: `यह योजना केवल चयनित जिलों (${scheme.applicableDistricts.join(', ')}) में लागू है; आपका जिला ${profile.district} है।`,
        });
      }
    }
  }

  // 4. Optional scheme-level crop restriction check
  if (scheme.applicableCrops && scheme.applicableCrops.length > 0) {
    const allFarmerCrops = [
      ...(profile.primaryCrops || []),
      ...(profile.horticultureCrops || []),
    ].filter(Boolean);

    if (allFarmerCrops.length === 0) {
      addMissingField(missingMap, 'primaryCrops');
    } else {
      const expectedLower = scheme.applicableCrops.map((c) => c.trim().toLowerCase());
      const hasCropMatch = allFarmerCrops.some((fc) =>
        expectedLower.includes(fc.trim().toLowerCase())
      );
      if (hasCropMatch) {
        satisfiedConditions.push({
          id: 'crop-applicability',
          field: 'primaryCrops',
          labelEn: `Grows eligible crop (${allFarmerCrops.join(', ')})`,
          labelHi: `पात्र फसल (${allFarmerCrops.join(', ')}) उगाते हैं`,
        });
      } else {
        failedConditions.push({
          id: 'crop-applicability',
          field: 'primaryCrops',
          labelEn: 'Eligible crop requirement',
          labelHi: 'पात्र फसल की शर्त',
          reasonEn: `Scheme targets ${scheme.applicableCrops.join(', ')}; your profile lists ${allFarmerCrops.join(', ')}.`,
          reasonHi: `योजना ${scheme.applicableCrops.join(', ')} फसलों के लिए है; आपकी प्रोफाइल में ${allFarmerCrops.join(', ')} दर्ज है।`,
        });
      }
    }
  }

  // 4b. Crop season applicability check (jaise Kharif / Rabi / Zaid)
  if (scheme.applicableSeasons && scheme.applicableSeasons.length > 0) {
    if (isValueMissing(profile.currentSeason)) {
      addMissingField(missingMap, 'currentSeason');
    } else {
      const farmerSeason = profile.currentSeason!.trim().toUpperCase();
      const matchesSeason = scheme.applicableSeasons.some(
        (s) => s.trim().toUpperCase() === farmerSeason
      );
      if (matchesSeason) {
        satisfiedConditions.push({
          id: 'season-applicability',
          field: 'currentSeason',
          labelEn: `Farming season (${farmerSeason}) matches scheme coverage`,
          labelHi: `खेती का मौसम (${farmerSeason}) योजना की अवधि से मेल खाता है`,
        });
      } else {
        failedConditions.push({
          id: 'season-applicability',
          field: 'currentSeason',
          labelEn: 'Applicable farming season requirement',
          labelHi: 'लागू फसल मौसम की शर्त',
          reasonEn: `Scheme applies only during ${scheme.applicableSeasons.join(', ')} season(s); your selected season is ${farmerSeason}.`,
          reasonHi: `यह योजना केवल ${scheme.applicableSeasons.join(', ')} मौसम के लिए लागू है; आपकी प्रोफाइल में ${farmerSeason} दर्ज है।`,
        });
      }
    }
  }

  const rules = scheme.eligibilityRules;

  // 5. Agar structured eligibility rules configured hon toh unhe evaluate karein
  if (rules) {
    // 5a. Numeric aur farmer category shortcuts (land size, age, farmer type) evaluate karein
    if (
      typeof rules.landholdingMinAcres === 'number' ||
      typeof rules.landholdingMaxAcres === 'number'
    ) {
      if (isValueMissing(profile.farmSizeAcres)) {
        addMissingField(missingMap, 'farmSizeAcres');
      } else {
        const acres = profile.farmSizeAcres!;
        const minOk =
          typeof rules.landholdingMinAcres === 'number' ? acres >= rules.landholdingMinAcres : true;
        const maxOk =
          typeof rules.landholdingMaxAcres === 'number' ? acres <= rules.landholdingMaxAcres : true;
        if (minOk && maxOk) {
          satisfiedConditions.push({
            id: 'landholding-range',
            field: 'farmSizeAcres',
            labelEn: `Landholding (${acres} acres) is within scheme limits`,
            labelHi: `भूमि जोत (${acres} एकड़) योजना की सीमा के भीतर है`,
          });
        } else {
          failedConditions.push({
            id: 'landholding-range',
            field: 'farmSizeAcres',
            labelEn: 'Landholding size limit',
            labelHi: 'भूमि जोत सीमा',
            reasonEn: `Landholding (${acres} acres) falls outside required range (${rules.landholdingMinAcres ?? 0}–${rules.landholdingMaxAcres ?? '∞'} acres).`,
            reasonHi: `आपकी भूमि जोत (${acres} एकड़) निर्धारित सीमा (${rules.landholdingMinAcres ?? 0}–${rules.landholdingMaxAcres ?? '∞'} एकड़) से बाहर है।`,
          });
        }
      }
    }

    if (typeof rules.ageMin === 'number' || typeof rules.ageMax === 'number') {
      if (isValueMissing(profile.age)) {
        addMissingField(missingMap, 'age');
      } else {
        const age = profile.age!;
        const minOk = typeof rules.ageMin === 'number' ? age >= rules.ageMin : true;
        const maxOk = typeof rules.ageMax === 'number' ? age <= rules.ageMax : true;
        if (minOk && maxOk) {
          satisfiedConditions.push({
            id: 'age-range',
            field: 'age',
            labelEn: `Age (${age} years) meets scheme age limit (${rules.ageMin ?? 18}–${rules.ageMax ?? 100})`,
            labelHi: `आयु (${age} वर्ष) योजना की आयु सीमा (${rules.ageMin ?? 18}–${rules.ageMax ?? 100}) के अनुरूप है`,
          });
        } else {
          failedConditions.push({
            id: 'age-range',
            field: 'age',
            labelEn: 'Age eligibility requirement',
            labelHi: 'आयु सीमा शर्त',
            reasonEn: `Age (${age} years) does not fall within ${rules.ageMin ?? 18}–${rules.ageMax ?? 100} years.`,
            reasonHi: `आयु (${age} वर्ष) निर्धारित ${rules.ageMin ?? 18}–${rules.ageMax ?? 100} वर्ष के दायरे में नहीं है।`,
          });
        }
      }
    }

    // 5b. Exclusion rules check karein (agar koi bhi exclusion true ho -> NOT_ELIGIBLE)
    for (const exRule of rules.exclusionRules || []) {
      const outcome = evaluateSingleCondition(exRule, profile);
      if (outcome === 'PASS') {
        exclusionsTriggered.push({
          id: exRule.id,
          field: exRule.field,
          labelEn: exRule.labelEn,
          labelHi: exRule.labelHi,
        });
        failedConditions.push({
          id: exRule.id,
          field: exRule.field,
          labelEn: `Exclusion: ${exRule.labelEn}`,
          labelHi: `अपवाद लागू: ${exRule.labelHi}`,
          reasonEn: `Excluded under official criteria: ${exRule.labelEn}.`,
          reasonHi: `आधिकारिक अपवाद नियम के कारण अपात्र: ${exRule.labelHi}।`,
        });
      }
    }

    // 5c. Mandatory AND conditions (saari shartein poori honi chahiye)
    for (const cond of rules.mandatoryAll || []) {
      const outcome = evaluateSingleCondition(cond, profile);
      if (outcome === 'PASS') {
        satisfiedConditions.push({
          id: cond.id,
          field: cond.field,
          labelEn: cond.labelEn,
          labelHi: cond.labelHi,
        });
      } else if (outcome === 'MISSING') {
        if (cond.requiredForCertainty !== false) {
          addMissingField(missingMap, cond.field);
        }
      } else {
        failedConditions.push({
          id: cond.id,
          field: cond.field,
          labelEn: cond.labelEn,
          labelHi: cond.labelHi,
          reasonEn: `Condition not met: ${cond.labelEn}.`,
          reasonHi: `यह शर्त पूरी नहीं हुई: ${cond.labelHi}।`,
        });
      }
    }

    // 5d. OR condition groups (har group mein kam se kam 1 condition PASS honi chahiye)
    for (const group of rules.anyOfGroups || []) {
      let anyPass = false;
      let anyMissing = false;
      let passedCond: EligibilityConditionRule | null = null;
      const missingFieldsInGroup: FarmerProfileFieldKey[] = [];

      for (const cond of group.conditions) {
        const outcome = evaluateSingleCondition(cond, profile);
        if (outcome === 'PASS') {
          anyPass = true;
          passedCond = cond;
          break;
        }
        if (outcome === 'MISSING') {
          anyMissing = true;
          missingFieldsInGroup.push(cond.field);
        }
      }

      if (anyPass && passedCond) {
        satisfiedConditions.push({
          id: group.id,
          field: passedCond.field,
          labelEn: `${group.labelEn} (${passedCond.labelEn})`,
          labelHi: `${group.labelHi} (${passedCond.labelHi})`,
        });
      } else if (anyMissing) {
        for (const mf of missingFieldsInGroup) {
          addMissingField(missingMap, mf);
        }
      } else {
        failedConditions.push({
          id: group.id,
          field: group.conditions[0]?.field || 'state',
          labelEn: group.labelEn,
          labelHi: group.labelHi,
          reasonEn: `None of the qualifying options were satisfied: ${group.labelEn}.`,
          reasonHi: `इनमें से कोई भी आवश्यक विकल्प पूरा नहीं हुआ: ${group.labelHi}।`,
        });
      }
    }

    // 5e. Explicit requiredFields check (additional zaroori farmer profile fields)
    for (const reqField of rules.requiredFields || []) {
      const val = getProfileFieldValue(profile, reqField);
      if (isValueMissing(val)) {
        addMissingField(missingMap, reqField);
      }
    }
  } else {
    // Agar legacy record mein structured rules na hon, toh jhootha ELIGIBLE verdict na dein
    if (!scheme.sourceVerifiedAt && !scheme.lastVerifiedAt) {
      return {
        eligibilityStatus: 'NEEDS_VERIFICATION',
        satisfiedConditions,
        missingInfo: [],
        failedConditions,
        exclusionsTriggered,
        summaryEn: 'Structured eligibility rules and verification timestamp are pending admin review.',
        summaryHi: 'योजना के नियम और सत्यापन तिथि की एडमिन समीक्षा लंबित है।',
        nextStepEn: 'Verify eligibility directly on the official portal.',
        nextStepHi: 'आधिकारिक पोर्टल पर पात्रता की जांच करें।',
        ruleVersion,
        evaluatedAt,
        freshness,
      };
    }

    if (failedConditions.length === 0) {
      return {
        eligibilityStatus: 'POTENTIALLY_ELIGIBLE',
        satisfiedConditions,
        missingInfo: Array.from(missingMap.values()),
        failedConditions,
        exclusionsTriggered,
        summaryEn: 'Location criteria match, but detailed scheme-specific conditions should be verified on the official portal.',
        summaryHi: 'स्थान की शर्त मेल खाती है, लेकिन अन्य पात्रता शर्तों की पुष्टि आधिकारिक पोर्टल पर करें।',
        nextStepEn: 'Review official eligibility details and proceed to the official portal.',
        nextStepHi: 'आधिकारिक पात्रता विवरण पढ़ें और आधिकारिक वेबसाइट पर जांच करें।',
        ruleVersion,
        evaluatedAt,
        freshness,
      };
    }
  }

  const missingInfo = Array.from(missingMap.values());

  // 6. Final Verdict Determination (Strict 4-State Output: ELIGIBLE / POTENTIALLY_ELIGIBLE / NEEDS_VERIFICATION / NOT_ELIGIBLE)
  if (failedConditions.length > 0) {
    // PM-KUSUM rule: Rainfed khet solar pumps (Comp B/C) ke liye eligible nahi hai,
    // lekin Component A (DISCOM sub-station ke paas solar plant/land lease) shayad laagu ho sakta hai.
    if (
      scheme.schemeCode === 'PM-KUSUM' &&
      failedConditions.length === 1 &&
      failedConditions[0].id === 'kusum-water'
    ) {
      return {
        eligibilityStatus: 'NEEDS_VERIFICATION',
        satisfiedConditions,
        missingInfo,
        failedConditions,
        exclusionsTriggered,
        summaryEn:
          'Rainfed land without an irrigation water source does not qualify for PM-KUSUM solar irrigation pumps (Components B & C). However, landowners may still be considered under Component A (500 kW–2 MW solar power plants or land leasing near a DISCOM sub-station), subject to state feeder notification and tender verification.',
        summaryHi:
          'वर्षा आधारित (बिना सिंचाई स्रोत) भूमि पीएम-कुसुम के सोलर कृषि पंप (घटक B व C) के लिए पात्र नहीं है। हालांकि, भूमि मालिक किसान घटक A (DISCOM सब-स्टेशन के पास बंजर/असिंचित भूमि पर सोलर प्लांट या भूमि लीज) हेतु राज्य टेंडर व फीडर उपलब्धता के अधीन सत्यापन करा सकते हैं।',
        nextStepEn:
          'Verify PM-KUSUM Component A DISCOM sub-station proximity and active State Nodal Agency tender availability on pmkusum.mnre.gov.in.',
        nextStepHi:
          'अपने राज्य की ऊर्जा/नोडल एजेंसी पोर्टल (pmkusum.mnre.gov.in) पर घटक A सब-स्टेशन दूरी व सक्रिय टेंडर की जांच करें।',
        ruleVersion,
        evaluatedAt,
        freshness,
      };
    }

    const primaryReasonEn = failedConditions.map((f) => f.reasonEn).join(' ');
    const primaryReasonHi = failedConditions.map((f) => f.reasonHi).join(' ');
    return {
      eligibilityStatus: 'NOT_ELIGIBLE',
      satisfiedConditions,
      missingInfo,
      failedConditions,
      exclusionsTriggered,
      summaryEn: `Not eligible based on your current profile: ${primaryReasonEn}`,
      summaryHi: `आपकी वर्तमान प्रोफाइल के आधार पर अपात्र: ${primaryReasonHi}`,
      nextStepEn: 'Review other active schemes matching your state and farming profile.',
      nextStepHi: 'अपने राज्य और खेती के विवरण के अनुसार अन्य सक्रिय योजनाएं देखें।',
      ruleVersion,
      evaluatedAt,
      freshness,
    };
  }

  if (missingInfo.length > 0) {
    const missingNamesEn = missingInfo.map((m) => m.labelEn).join(', ');
    const missingNamesHi = missingInfo.map((m) => m.labelHi).join(', ');
    return {
      eligibilityStatus: 'POTENTIALLY_ELIGIBLE',
      satisfiedConditions,
      missingInfo,
      failedConditions,
      exclusionsTriggered,
      summaryEn:
        satisfiedConditions.length > 0
          ? `Known criteria match (${satisfiedConditions.length} met), but additional details are needed: ${missingNamesEn}.`
          : `Complete the following details to confirm eligibility: ${missingNamesEn}.`,
      summaryHi:
        satisfiedConditions.length > 0
          ? `उपलब्ध जानकारी के अनुसार संभावित रूप से पात्र (${satisfiedConditions.length} शर्तें पूरी), लेकिन कृपया यह विवरण भी भरें: ${missingNamesHi}।`
          : `पात्रता की पुष्टि के लिए कृपया यह जानकारी पूरी करें: ${missingNamesHi}।`,
      nextStepEn: `Complete missing profile fields (${missingNamesEn}) to verify eligibility.`,
      nextStepHi: `सटीक पात्रता जांचने के लिए कृपया ${missingNamesHi} का विवरण भरें।`,
      ruleVersion,
      evaluatedAt,
      freshness,
    };
  }

  // External/statutory verification sirf farmer profile data se confirm nahi ki ja sakti
  if (rules?.externalVerificationRequired) {
    return {
      eligibilityStatus: 'NEEDS_VERIFICATION',
      satisfiedConditions,
      missingInfo: [],
      failedConditions: [],
      exclusionsTriggered: [],
      summaryEn: rules.externalVerificationRequired.reasonEn,
      summaryHi: rules.externalVerificationRequired.reasonHi,
      nextStepEn:
        rules.externalVerificationRequired.nextStepEn ||
        'Verify notification, cut-off dates, or lending approval on the official government portal.',
      nextStepHi:
        rules.externalVerificationRequired.nextStepHi ||
        'आधिकारिक सरकारी पोर्टल पर अधिसूचना, अंतिम तिथि या बैंक स्वीकृति की पुष्टि करें।',
      ruleVersion,
      evaluatedAt,
      freshness,
    };
  }

  // Sabhi mandatory shartein poori hain aur koi exclusion trigger nahi hua -> ELIGIBLE
  return {
    eligibilityStatus: 'ELIGIBLE',
    satisfiedConditions,
    missingInfo: [],
    failedConditions: [],
    exclusionsTriggered: [],
    summaryEn:
      'Your profile satisfies all mandatory preliminary criteria for this scheme (subject to official document and department verification).',
    summaryHi:
      'आपकी प्रोफाइल इस योजना की सभी प्रारंभिक आवश्यक शर्तों को पूरा करती है (अंतिम स्वीकृति आधिकारिक दस्तावेज सत्यापन के अधीन है)।',
    nextStepEn: 'Check required documents below and apply through the verified official portal.',
    nextStepHi: 'नीचे दिए गए आवश्यक दस्तावेज तैयार करें और आधिकारिक वेबसाइट पर आवेदन करें।',
    ruleVersion,
    evaluatedAt,
    freshness,
  };
}
