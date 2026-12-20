/**
 * ============================================================================
 * MODEL: GovernmentScheme (`governmentschemes` collection)
 * PURPOSE: Central, State, aur UT sarkar ki kisan yojanaon ka curated registry —
 *          declarative eligibility predicates, taxonomy categories, official apply links,
 *          bilingual Hindi/English labels, aur verification status track karta hai.
 *
 * KEY DESIGN & INDEXES:
 *   - `pre('save')` slug generate karta hai aur kabhi bhi `ACTIVE` scheme ko
 *     auto-verify (`VERIFIED`) nahi karta (documentary verification alag hoti hai).
 *   - Full-text index (`scheme_text_search_idx`) Hindi & English search ke liye +
 *     status/state/category/governmentLevel indexes.
 * ============================================================================
 */
import { Schema, model, Document } from 'mongoose';

// ─── GovernmentScheme Model ────────────────────────────────────────────────────
// Admin-managed, source-verified agricultural & farmer support scheme registry.
// Rule-based eligibility conditions are stored declaratively on each document
// and evaluated deterministically by eligibility.service.ts.

export type SchemeStatus =
  | 'ACTIVE'
  | 'INACTIVE'
  | 'EXPIRED'
  | 'UPCOMING'
  | 'UNDER_VERIFICATION'
  | 'REQUIRES_VERIFICATION'; // Legacy alias mapped to UNDER_VERIFICATION in evaluation

export type GovernmentLevel = 'CENTRAL' | 'STATE' | 'UT';

export type SchemeCategory =
  | 'INCOME_SUPPORT'
  | 'CROP_INSURANCE'
  | 'AGRICULTURAL_SUBSIDY'
  | 'IRRIGATION_WATER'
  | 'FARM_MACHINERY'
  | 'SEEDS_FERTILIZERS'
  | 'HORTICULTURE_ORGANIC'
  | 'SOIL_HEALTH'
  | 'CREDIT_FINANCE'
  | 'DAIRY_LIVESTOCK'
  | 'FISHERIES'
  | 'FPO_COOPERATIVES'
  | 'AGRI_INFRASTRUCTURE'
  | 'WELFARE_PENSION'
  | 'STATE_ASSISTANCE'
  | 'OTHER_ASSISTANCE';

export type SourceType =
  | 'CENTRAL_PORTAL'
  | 'STATE_PORTAL'
  | 'MINISTRY_GUIDELINE'
  | 'RBI_NABARD_CIRCULAR'
  | 'GAZETTE_NOTIFICATION'
  | 'MYSCHEME';

export type VerificationStatus =
  | 'VERIFIED'
  | 'PENDING_VERIFICATION'
  | 'STALE'
  | 'UNVERIFIED';

export type DataConfidence = 'HIGH' | 'MEDIUM' | 'LOW';

export type ApplicationAvailability =
  | 'OPEN'
  | 'SEASONAL_WINDOW'
  | 'STATE_NOTIFIED'
  | 'CLOSED'
  | 'CHECK_PORTAL'
  | 'OPEN_CONFIRMED'
  | 'PERIODIC_OR_WINDOW_BASED'
  | 'INVITE_ONLY'
  | 'NOT_OPEN'
  | 'NOT_APPLICABLE'
  | 'UNKNOWN';

export type CanonicalAvailability =
  | 'OPEN_CONFIRMED'
  | 'PERIODIC_OR_WINDOW_BASED'
  | 'INVITE_ONLY'
  | 'NOT_OPEN'
  | 'NOT_APPLICABLE'
  | 'UNKNOWN';

export type ProgrammeType =
  | 'DIRECT_FARMER_SCHEME'
  | 'INSTITUTIONAL_SUPPORT'
  | 'INFRASTRUCTURE_PROGRAMME'
  | 'GOVERNMENT_PORTAL'
  | 'FARMER_REGISTRY'
  | 'NGO_PROGRAMME'
  | 'CSR_PROGRAMME'
  | 'OTHER';

export type AccessType =
  | 'DIRECT_APPLICATION'
  | 'BANK_OR_INSTITUTION_MEDIATED'
  | 'FPO_OR_CLUSTER'
  | 'NGO_PARTNERSHIP'
  | 'INVITE_ONLY'
  | 'GOVERNMENT_IMPLEMENTED'
  | 'NOT_ESTABLISHED';

export type BeneficiaryUnit =
  | 'INDIVIDUAL_FARMER'
  | 'JOINT_FARMER_HOUSEHOLD'
  | 'ALLIED_WORKER_VENDOR'
  | 'COLLECTIVE_FPO_SHG'
  | 'AGRIBUSINESS_ENTERPRISE'
  | 'STATE_OR_INSTITUTION'
  | 'AGRI_GRADUATE'
  | 'UNKNOWN';

export type BenefitCategory =
  | 'CASH_TRANSFER'
  | 'SUBSIDY'
  | 'CREDIT_OR_INTEREST_SUPPORT'
  | 'INSURANCE'
  | 'INPUT_SUPPORT'
  | 'TRAINING_OR_ADVISORY'
  | 'INFRASTRUCTURE'
  | 'MARKET_LINKAGE'
  | 'OTHER'
  | 'UNKNOWN';

export type OperationalStatus =
  | 'ACTIVE_CONFIRMED'
  | 'HISTORICAL'
  | 'EXPIRED_OR_CLOSED'
  | 'UNDER_VERIFICATION'
  | 'UNKNOWN';

export type EvidenceLevel =
  | 'VERIFIED_OFFICIAL'
  | 'OFFICIAL_LISTING'
  | 'SECONDARY_EVIDENCE'
  | 'UNDER_VERIFICATION'
  | 'EXPIRED_OR_CLOSED';

export interface AlternativeRoute {
  routeType: 'CSC' | 'BANK' | 'STATE_PORTAL' | 'DEPARTMENT' | 'KVK' | 'OTHER';
  labelEn: string;
  labelHi: string;
  url?: string;
}

export type FarmerProfileFieldKey =
  | 'state'
  | 'district'
  | 'block'
  | 'age'
  | 'gender'
  | 'socialCategory'
  | 'farmerCategory'
  | 'landOwnershipStatus'
  | 'farmSizeAcres'
  | 'isIrrigated'
  | 'irrigationSource'
  | 'primaryCrops'
  | 'currentSeason'
  | 'horticultureCrops'
  | 'farmingType'
  | 'livestockOwnership'
  | 'dairyActivity'
  | 'fisheriesActivity'
  | 'fpoMembership'
  | 'equipmentOwned'
  | 'hasBankAccount'
  | 'kccStatus'
  | 'pmKisanRegistered'
  | 'soilHealthCardAvailable'
  | 'hasElectricityConnection'
  | 'isIncomeTaxPayer'
  | 'isGovtOrExcludedCategory'
  | 'hasSocialSecurityCoverage'
  | 'landHeldBeforeFeb2019OrInherited'
  | 'landHeldBeforeAug2019';

export type RuleOperator =
  | 'EQ'
  | 'NEQ'
  | 'IN'
  | 'NOT_IN'
  | 'GTE'
  | 'LTE'
  | 'BETWEEN'
  | 'INCLUDES_ANY'
  | 'IS_TRUE'
  | 'IS_FALSE'
  | 'IS_PRESENT';

export interface EligibilityConditionRule {
  id: string;
  field: FarmerProfileFieldKey;
  operator: RuleOperator;
  value?: unknown;
  requiredForCertainty?: boolean;
  labelEn: string;
  labelHi: string;
}

export interface EligibilityOrGroup {
  id: string;
  labelEn: string;
  labelHi: string;
  conditions: EligibilityConditionRule[];
}

export interface ExternalVerificationRequirement {
  reasonEn: string;
  reasonHi: string;
  nextStepEn?: string;
  nextStepHi?: string;
}

export interface StructuredEligibilityRules {
  ruleVersion: string;
  mandatoryAll: EligibilityConditionRule[];
  anyOfGroups?: EligibilityOrGroup[];
  exclusionRules?: EligibilityConditionRule[];
  requiredFields?: FarmerProfileFieldKey[];
  landholdingMinAcres?: number;
  landholdingMaxAcres?: number;
  ageMin?: number;
  ageMax?: number;
  eligibleFarmerCategories?: string[];
  eligibleSocialCategories?: string[];
  externalVerificationRequired?: ExternalVerificationRequirement;
}

export interface StructuredBenefits {
  amountText?: string;
  amountTextHi?: string;
  financialAssistanceMinInr?: number;
  financialAssistanceMaxInr?: number;
  subsidyPercentMin?: number;
  subsidyPercentMax?: number;
  installments?: string;
  installmentsHi?: string;
  insuranceCoverage?: string;
  insuranceCoverageHi?: string;
  equipmentOrInputSupport?: string;
  equipmentOrInputSupportHi?: string;
  otherBenefits?: string[];
  otherBenefitsHi?: string[];
}

export interface IGovernmentScheme extends Document {
  // Basic Information
  schemeCode: string; // e.g. "PM-KISAN", "PMFBY"
  slug?: string; // URL-safe unique slug
  schemeName: string;
  schemeNameHi?: string;
  shortDescription?: string;
  shortDescriptionHi?: string;
  detailedDescription?: string;
  detailedDescriptionHi?: string;
  category?: SchemeCategory;
  tags?: string[];
  governmentLevel?: GovernmentLevel;
  ministry: string;
  ministryHi?: string;
  department?: string;
  departmentHi?: string;
  implementingAgency?: string;

  // Applicability
  applicableStates: string[]; // Empty array = all India
  applicableDistricts?: string[]; // Empty array = all districts
  applicableSeasons?: ('KHARIF' | 'RABI' | 'ZAID')[];
  applicableCrops?: string[];

  // Eligibility Information
  eligibilitySummary: string;
  eligibilitySummaryHi?: string;
  eligibilityDetails: string[];
  eligibilityDetailsHi?: string[];
  exclusions: string[];
  exclusionsHi?: string[];
  requiredVerificationInfo?: string[];
  eligibilityRules?: StructuredEligibilityRules;

  // Benefits
  benefitType: string;
  benefitTypeHi?: string;
  benefitDescription: string;
  benefitDescriptionHi?: string;
  benefits?: StructuredBenefits;

  // Application Information
  documentsRequired?: string[];
  documentsRequiredHi?: string[];
  applicationInstructions?: string;
  applicationInstructionsHi?: string;
  onlineApplicationSteps?: string[];
  onlineApplicationStepsHi?: string[];
  offlineApplicationSteps?: string[];
  offlineApplicationStepsHi?: string[];
  officialUrl: string;
  applicationUrl?: string;
  documentUrl?: string;
  departmentContact?: string;
  applicationDeadline?: string;
  applicationDeadlineHi?: string;
  applicationAvailability?: ApplicationAvailability;
  canonicalAvailability?: CanonicalAvailability;
  portalAvailabilityNote?: string;
  portalAvailabilityNoteHi?: string;
  alternativeRoutes?: AlternativeRoute[];

  // Phase 3.3 Audited Taxonomy Metadata (Backward-Compatible & Additive)
  programmeType?: ProgrammeType;
  accessType?: AccessType;
  beneficiaryUnit?: BeneficiaryUnit;
  benefitCategory?: BenefitCategory;
  operationalStatus?: OperationalStatus;
  evidenceLevel?: EvidenceLevel;
  parentUmbrella?: string;
  publicationDate?: string;

  // Source & Freshness
  officialSourceName?: string;
  sourceType?: SourceType;
  sourceVerifiedAt?: Date;
  lastVerifiedAt?: Date;
  lastUpdatedAt?: Date;
  sourceVerifiedBy?: string;
  verificationStatus?: VerificationStatus;
  effectiveDate?: Date;
  expiryDate?: Date;
  dataConfidence?: DataConfidence;
  completenessScore?: number;
  adminNotes?: string;
  notes?: string;

  // Lifecycle Status
  status: SchemeStatus;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const eligibilityConditionSchema = new Schema<EligibilityConditionRule>(
  {
    id: { type: String, required: true },
    field: { type: String, required: true },
    operator: {
      type: String,
      required: true,
      enum: [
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
      ],
    },
    value: { type: Schema.Types.Mixed },
    requiredForCertainty: { type: Boolean, default: true },
    labelEn: { type: String, required: true },
    labelHi: { type: String, required: true },
  },
  { _id: false }
);

const eligibilityOrGroupSchema = new Schema<EligibilityOrGroup>(
  {
    id: { type: String, required: true },
    labelEn: { type: String, required: true },
    labelHi: { type: String, required: true },
    conditions: { type: [eligibilityConditionSchema], default: [] },
  },
  { _id: false }
);

const structuredEligibilityRulesSchema = new Schema<StructuredEligibilityRules>(
  {
    ruleVersion: { type: String, default: '1.0.0' },
    mandatoryAll: { type: [eligibilityConditionSchema], default: [] },
    anyOfGroups: { type: [eligibilityOrGroupSchema], default: [] },
    exclusionRules: { type: [eligibilityConditionSchema], default: [] },
    requiredFields: { type: [String], default: [] },
    landholdingMinAcres: Number,
    landholdingMaxAcres: Number,
    ageMin: Number,
    ageMax: Number,
    eligibleFarmerCategories: { type: [String], default: [] },
    eligibleSocialCategories: { type: [String], default: [] },
    externalVerificationRequired: {
      type: new Schema(
        {
          reasonEn: { type: String, required: true },
          reasonHi: { type: String, required: true },
          nextStepEn: String,
          nextStepHi: String,
        },
        { _id: false }
      ),
    },
  },
  { _id: false }
);

const structuredBenefitsSchema = new Schema<StructuredBenefits>(
  {
    amountText: String,
    amountTextHi: String,
    financialAssistanceMinInr: Number,
    financialAssistanceMaxInr: Number,
    subsidyPercentMin: Number,
    subsidyPercentMax: Number,
    installments: String,
    installmentsHi: String,
    insuranceCoverage: String,
    insuranceCoverageHi: String,
    equipmentOrInputSupport: String,
    equipmentOrInputSupportHi: String,
    otherBenefits: { type: [String], default: [] },
    otherBenefitsHi: { type: [String], default: [] },
  },
  { _id: false }
);

const governmentSchemeSchema = new Schema<IGovernmentScheme>(
  {
    schemeCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    slug: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
    schemeName: { type: String, required: true, trim: true },
    schemeNameHi: { type: String, trim: true },
    shortDescription: { type: String, trim: true },
    shortDescriptionHi: { type: String, trim: true },
    detailedDescription: { type: String, trim: true },
    detailedDescriptionHi: { type: String, trim: true },
    category: {
      type: String,
      enum: [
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
      ],
      default: 'OTHER_ASSISTANCE',
      index: true,
    },
    tags: { type: [String], default: [] },
    governmentLevel: {
      type: String,
      enum: ['CENTRAL', 'STATE', 'UT'],
      default: 'CENTRAL',
      index: true,
    },
    ministry: { type: String, required: true, trim: true },
    ministryHi: { type: String, trim: true },
    department: String,
    departmentHi: String,
    implementingAgency: String,

    applicableStates: { type: [String], default: [] },
    applicableDistricts: { type: [String], default: [] },
    applicableSeasons: { type: [String], default: [] },
    applicableCrops: { type: [String], default: [] },

    eligibilitySummary: { type: String, required: true },
    eligibilitySummaryHi: String,
    eligibilityDetails: { type: [String], default: [] },
    eligibilityDetailsHi: { type: [String], default: [] },
    exclusions: { type: [String], default: [] },
    exclusionsHi: { type: [String], default: [] },
    requiredVerificationInfo: { type: [String], default: [] },
    eligibilityRules: { type: structuredEligibilityRulesSchema },

    benefitType: { type: String, required: true },
    benefitTypeHi: String,
    benefitDescription: { type: String, required: true },
    benefitDescriptionHi: String,
    benefits: { type: structuredBenefitsSchema },

    documentsRequired: { type: [String], default: [] },
    documentsRequiredHi: { type: [String], default: [] },
    applicationInstructions: String,
    applicationInstructionsHi: String,
    onlineApplicationSteps: { type: [String], default: [] },
    onlineApplicationStepsHi: { type: [String], default: [] },
    offlineApplicationSteps: { type: [String], default: [] },
    offlineApplicationStepsHi: { type: [String], default: [] },
    officialUrl: { type: String, required: true },
    applicationUrl: String,
    documentUrl: String,
    departmentContact: String,
    applicationDeadline: String,
    applicationDeadlineHi: String,
    applicationAvailability: {
      type: String,
      enum: [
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
      ],
      default: 'CHECK_PORTAL',
    },
    canonicalAvailability: {
      type: String,
      enum: [
        'OPEN_CONFIRMED',
        'PERIODIC_OR_WINDOW_BASED',
        'INVITE_ONLY',
        'NOT_OPEN',
        'NOT_APPLICABLE',
        'UNKNOWN',
      ],
    },
    portalAvailabilityNote: String,
    portalAvailabilityNoteHi: String,
    alternativeRoutes: {
      type: [
        new Schema(
          {
            routeType: {
              type: String,
              enum: ['CSC', 'BANK', 'STATE_PORTAL', 'DEPARTMENT', 'KVK', 'OTHER'],
              default: 'OTHER',
            },
            labelEn: { type: String, required: true },
            labelHi: { type: String, required: true },
            url: String,
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    programmeType: {
      type: String,
      enum: [
        'DIRECT_FARMER_SCHEME',
        'INSTITUTIONAL_SUPPORT',
        'INFRASTRUCTURE_PROGRAMME',
        'GOVERNMENT_PORTAL',
        'FARMER_REGISTRY',
        'NGO_PROGRAMME',
        'CSR_PROGRAMME',
        'OTHER',
      ],
      default: 'OTHER',
    },
    accessType: {
      type: String,
      enum: [
        'DIRECT_APPLICATION',
        'BANK_OR_INSTITUTION_MEDIATED',
        'FPO_OR_CLUSTER',
        'NGO_PARTNERSHIP',
        'INVITE_ONLY',
        'GOVERNMENT_IMPLEMENTED',
        'NOT_ESTABLISHED',
      ],
      default: 'NOT_ESTABLISHED',
    },
    beneficiaryUnit: {
      type: String,
      enum: [
        'INDIVIDUAL_FARMER',
        'JOINT_FARMER_HOUSEHOLD',
        'ALLIED_WORKER_VENDOR',
        'COLLECTIVE_FPO_SHG',
        'AGRIBUSINESS_ENTERPRISE',
        'STATE_OR_INSTITUTION',
        'AGRI_GRADUATE',
        'UNKNOWN',
      ],
      default: 'UNKNOWN',
    },
    benefitCategory: {
      type: String,
      enum: [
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
      ],
      default: 'UNKNOWN',
    },
    operationalStatus: {
      type: String,
      enum: [
        'ACTIVE_CONFIRMED',
        'HISTORICAL',
        'EXPIRED_OR_CLOSED',
        'UNDER_VERIFICATION',
        'UNKNOWN',
      ],
    },
    evidenceLevel: {
      type: String,
      enum: [
        'VERIFIED_OFFICIAL',
        'OFFICIAL_LISTING',
        'SECONDARY_EVIDENCE',
        'UNDER_VERIFICATION',
        'EXPIRED_OR_CLOSED',
      ],
      default: 'UNDER_VERIFICATION',
    },
    parentUmbrella: String,
    publicationDate: { type: String, default: 'UNKNOWN' },

    officialSourceName: String,
    sourceType: {
      type: String,
      enum: [
        'CENTRAL_PORTAL',
        'STATE_PORTAL',
        'MINISTRY_GUIDELINE',
        'RBI_NABARD_CIRCULAR',
        'GAZETTE_NOTIFICATION',
        'MYSCHEME',
      ],
    },
    sourceVerifiedAt: Date,
    lastVerifiedAt: Date,
    lastUpdatedAt: Date,
    sourceVerifiedBy: String,
    verificationStatus: {
      type: String,
      enum: ['VERIFIED', 'PENDING_VERIFICATION', 'STALE', 'UNVERIFIED'],
      default: 'PENDING_VERIFICATION',
    },
    effectiveDate: Date,
    expiryDate: Date,
    dataConfidence: {
      type: String,
      enum: ['HIGH', 'MEDIUM', 'LOW'],
      default: 'MEDIUM',
    },
    completenessScore: { type: Number, min: 0, max: 100 },
    adminNotes: String,
    notes: String,

    status: {
      type: String,
      required: true,
      enum: [
        'ACTIVE',
        'INACTIVE',
        'EXPIRED',
        'UPCOMING',
        'UNDER_VERIFICATION',
        'REQUIRES_VERIFICATION',
      ],
      default: 'UNDER_VERIFICATION',
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Auto-sync slug, lastVerifiedAt, governmentLevel, and completeness before validation
governmentSchemeSchema.pre('validate', function () {
  if (!this.slug && this.schemeCode) {
    this.slug = this.schemeCode
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-|-$/g, '');
  }
  if (!this.lastVerifiedAt && this.sourceVerifiedAt) {
    this.lastVerifiedAt = this.sourceVerifiedAt;
  } else if (this.lastVerifiedAt && !this.sourceVerifiedAt) {
    this.sourceVerifiedAt = this.lastVerifiedAt;
  }
  if (!this.governmentLevel) {
    this.governmentLevel =
      this.applicableStates && this.applicableStates.length > 0 ? 'STATE' : 'CENTRAL';
  }
  // Never auto-promote verificationStatus to VERIFIED just because status is ACTIVE.
  if (!this.verificationStatus) {
    this.verificationStatus = 'PENDING_VERIFICATION';
  }
});

governmentSchemeSchema.index({ status: 1, isActive: 1 });
governmentSchemeSchema.index({ applicableStates: 1 });
governmentSchemeSchema.index({ category: 1, status: 1 });
governmentSchemeSchema.index({ governmentLevel: 1, status: 1 });
governmentSchemeSchema.index({ lastVerifiedAt: 1 });
governmentSchemeSchema.index(
  {
    schemeCode: 'text',
    schemeName: 'text',
    schemeNameHi: 'text',
    shortDescription: 'text',
    benefitDescription: 'text',
    eligibilitySummary: 'text',
  },
  { name: 'scheme_text_search_idx' }
);

export const GovernmentScheme = model<IGovernmentScheme>(
  'GovernmentScheme',
  governmentSchemeSchema
);
