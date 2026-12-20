/**
 * Shared constants, profile serialization helpers, and UI badge metadata
 * for the Krishi Setu Government Schemes (Yojanaye) frontend module.
 */

export const FALLBACK_CATEGORIES = [
  { code: 'INCOME_SUPPORT', labelEn: 'Income Support', labelHi: 'आय सहायता' },
  { code: 'CROP_INSURANCE', labelEn: 'Crop Insurance', labelHi: 'फसल बीमा' },
  { code: 'AGRICULTURAL_SUBSIDY', labelEn: 'Agricultural Subsidies', labelHi: 'कृषि अनुदान' },
  { code: 'IRRIGATION_WATER', labelEn: 'Irrigation & Water Conservation', labelHi: 'सिंचाई व जल संरक्षण' },
  { code: 'FARM_MACHINERY', labelEn: 'Farm Machinery Subsidies', labelHi: 'कृषि यंत्र अनुदान' },
  { code: 'SEEDS_FERTILIZERS', labelEn: 'Seeds, Fertilizers & Inputs', labelHi: 'बीज, खाद व कृषि आदान' },
  { code: 'HORTICULTURE_ORGANIC', labelEn: 'Horticulture & Organic Farming', labelHi: 'बागवानी व जैविक खेती' },
  { code: 'SOIL_HEALTH', labelEn: 'Soil Health & Testing', labelHi: 'मृदा स्वास्थ्य व जांच' },
  { code: 'CREDIT_FINANCE', labelEn: 'Kisan Credit & Finance', labelHi: 'किसान क्रेडिट व ऋण' },
  { code: 'DAIRY_LIVESTOCK', labelEn: 'Dairy & Livestock', labelHi: 'डेयरी व पशुपालन' },
  { code: 'FISHERIES', labelEn: 'Fisheries & Aquaculture', labelHi: 'मत्स्य पालन' },
  { code: 'FPO_COOPERATIVES', labelEn: 'FPO & Farmer Groups', labelHi: 'एफपीओ व किसान समूह' },
  { code: 'AGRI_INFRASTRUCTURE', labelEn: 'Agricultural Infrastructure', labelHi: 'कृषि अवसंरचना' },
  { code: 'WELFARE_PENSION', labelEn: 'Farmer Welfare & Pension', labelHi: 'किसान कल्याण व पेंशन' },
  { code: 'STATE_ASSISTANCE', labelEn: 'State-Specific Assistance', labelHi: 'राज्य विशेष सहायता' },
  { code: 'OTHER_ASSISTANCE', labelEn: 'Other Government Assistance', labelHi: 'अन्य सरकारी सहायता' },
];

export const INDIAN_STATES_UT = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
];

export const MANDATORY_PRIVACY_NOTICE = {
  hi: 'अपना आधार नंबर, बैंक खाता नंबर, OTP या पासवर्ड यहाँ दर्ज न करें।',
  en: 'Never enter your Aadhaar number, bank account number, OTP, or password here.',
};

export const MANDATORY_ELIGIBILITY_DISCLAIMER = {
  hi: 'यह जानकारी प्रारंभिक योजना-पात्रता समझने में सहायता करती है। अंतिम पात्रता और स्वीकृति संबंधित सरकारी विभाग द्वारा निर्धारित की जाती है।',
  en: 'This information helps you understand preliminary scheme eligibility. Final eligibility and approval are determined by the respective government department.',
};

export const FIELD_TO_WIZARD_STEP = {
  state: 0,
  district: 0,
  age: 0,
  gender: 0,
  landOwnershipStatus: 1,
  farmSizeAcres: 1,
  farmerCategory: 1,
  farmingType: 1,
  primaryCrops: 1,
  currentSeason: 1,
  irrigationSource: 1,
  isIrrigated: 1,
  horticultureCrops: 2,
  livestockOwnership: 2,
  dairyActivity: 2,
  fisheriesActivity: 2,
  fpoMembership: 2,
  equipmentOwned: 2,
  hasBankAccount: 3,
  pmKisanRegistered: 3,
  soilHealthCardAvailable: 3,
  kccStatus: 3,
  hasElectricityConnection: 3,
  socialCategory: 3,
  isIncomeTaxPayer: 3,
  isGovtOrExcludedCategory: 3,
  hasSocialSecurityCoverage: 3,
  landHeldBeforeFeb2019OrInherited: 3,
  landHeldBeforeAug2019: 3,
};

export function parseTriState(val) {
  if (val === true || val === 'yes') return true;
  if (val === false || val === 'no') return false;
  return undefined;
}

export function toTriStateSelectValue(val) {
  if (val === true) return 'yes';
  if (val === false) return 'no';
  return '';
}

function mapSourceObjectToDraft(src = {}) {
  return {
    state: src.state || '',
    district: src.district || '',
    age: src.age ?? '',
    gender: src.gender || '',
    landOwnershipStatus: src.landOwnershipStatus || '',
    farmSizeAcres: src.farmSizeAcres ?? '',
    farmerCategory: src.farmerCategory || '',
    farmingType: src.farmingType || '',
    primaryCrop: src.primaryCrops?.[0] || '',
    currentSeason: src.currentSeason || '',
    irrigationSource: src.irrigationSource || '',
    horticultureCropsText: Array.isArray(src.horticultureCrops)
      ? src.horticultureCrops.join(', ')
      : '',
    livestockOwnership:
      src.livestockOwnership !== undefined ? Boolean(src.livestockOwnership) : undefined,
    dairyActivity: src.dairyActivity !== undefined ? Boolean(src.dairyActivity) : undefined,
    fisheriesActivity:
      src.fisheriesActivity !== undefined ? Boolean(src.fisheriesActivity) : undefined,
    fpoMembership: src.fpoMembership !== undefined ? Boolean(src.fpoMembership) : undefined,
    equipmentOwnedText: Array.isArray(src.equipmentOwned) ? src.equipmentOwned.join(', ') : '',
    hasBankAccount: src.hasBankAccount !== undefined ? Boolean(src.hasBankAccount) : undefined,
    pmKisanRegistered:
      src.pmKisanRegistered !== undefined ? Boolean(src.pmKisanRegistered) : undefined,
    soilHealthCardAvailable:
      src.soilHealthCardAvailable !== undefined ? Boolean(src.soilHealthCardAvailable) : undefined,
    kccStatus: src.kccStatus || '',
    hasElectricityConnection:
      src.hasElectricityConnection !== undefined
        ? Boolean(src.hasElectricityConnection)
        : undefined,
    socialCategory: src.socialCategory || '',
    isIncomeTaxPayer:
      src.isIncomeTaxPayer !== undefined ? Boolean(src.isIncomeTaxPayer) : undefined,
    isGovtOrExcludedCategory:
      src.isGovtOrExcludedCategory !== undefined
        ? Boolean(src.isGovtOrExcludedCategory)
        : undefined,
    hasSocialSecurityCoverage:
      src.hasSocialSecurityCoverage !== undefined
        ? Boolean(src.hasSocialSecurityCoverage)
        : undefined,
    landHeldBeforeFeb2019OrInherited:
      src.landHeldBeforeFeb2019OrInherited !== undefined
        ? Boolean(src.landHeldBeforeFeb2019OrInherited)
        : undefined,
    landHeldBeforeAug2019:
      src.landHeldBeforeAug2019 !== undefined ? Boolean(src.landHeldBeforeAug2019) : undefined,
  };
}

export function createEmptyProfileDraft() {
  return mapSourceObjectToDraft({});
}

export function validateFarmerProfileForRecommendations(draft = {}) {
  const payload = toSanitizedProfilePayload(draft);
  const missingRequired = [];
  if (!payload.state) missingRequired.push('state');
  if (!payload.landOwnershipStatus) missingRequired.push('landOwnershipStatus');
  return {
    valid: missingRequired.length === 0,
    payload,
    missingRequired,
  };
}

export function getVerificationExplanationMeta(scheme = {}, evalData = null) {
  const isSchemeLevel =
    scheme.status === 'UNDER_VERIFICATION' ||
    scheme.status === 'REQUIRES_VERIFICATION' ||
    scheme.verificationStatus === 'PENDING_VERIFICATION' ||
    scheme.verificationStatus === 'UNVERIFIED' ||
    evalData?.freshness?.isStale === true;

  const hasMissingFarmerFields = (evalData?.missingInfo?.length || 0) > 0;
  const requiresExternalCheck =
    evalData?.eligibilityStatus === 'NEEDS_VERIFICATION' ||
    scheme.accessType === 'BANK_OR_INSTITUTION_MEDIATED' ||
    Boolean(scheme.eligibilityRules?.externalVerificationRequired);

  let scope = 'NONE';
  if (isSchemeLevel && hasMissingFarmerFields) {
    scope = 'BOTH';
  } else if (isSchemeLevel) {
    scope = 'SCHEME_LEVEL';
  } else if (requiresExternalCheck && hasMissingFarmerFields) {
    scope = 'BOTH';
  } else if (requiresExternalCheck) {
    scope = 'EXTERNAL_VERIFICATION';
  } else if (hasMissingFarmerFields) {
    scope = 'FARMER_SPECIFIC';
  }

  const scopeLabelEn =
    scope === 'SCHEME_LEVEL'
      ? 'Scheme-Level Official Verification (not a gap in your profile)'
      : scope === 'FARMER_SPECIFIC'
      ? 'Farmer-Specific Missing Profile Information'
      : scope === 'BOTH'
      ? 'Both Scheme/External Notification & Your Profile Details'
      : 'External Department / Bank Verification Required';

  const scopeLabelHi =
    scope === 'SCHEME_LEVEL'
      ? 'योजना-स्तरीय आधिकारिक सत्यापन (आपकी प्रोफाइल में कोई कमी नहीं)'
      : scope === 'FARMER_SPECIFIC'
      ? 'किसान-विशेष जानकारी (आपकी प्रोफाइल में अतिरिक्त विवरण आवश्यक)'
      : scope === 'BOTH'
      ? 'योजना/बाहरी जांच व आपकी प्रोफाइल जानकारी दोनों आवश्यक'
      : 'बाहरी सरकारी विभाग / बैंक सत्यापन आवश्यक';

  const extReq = scheme.eligibilityRules?.externalVerificationRequired;
  const whyEn =
    extReq?.reasonEn ||
    evalData?.summaryEn ||
    scheme.portalAvailabilityNote ||
    'Active scheme guidelines, seasonal notification, or institutional appraisal require official confirmation.';
  const whyHi =
    extReq?.reasonHi ||
    evalData?.summaryHi ||
    scheme.portalAvailabilityNoteHi ||
    'योजना के सक्रिय नियम, मौसमी अधिसूचना या संस्थागत मूल्यांकन की आधिकारिक पुष्टि आवश्यक है।';

  const firstAltRoute = Array.isArray(scheme.alternativeRoutes)
    ? scheme.alternativeRoutes[0]
    : null;
  const verifierEn =
    firstAltRoute?.labelEn ||
    scheme.implementingAgency ||
    scheme.department ||
    scheme.ministry ||
    'Concerned State Agriculture / Allied Department or Lending Bank';
  const verifierHi =
    firstAltRoute?.labelHi ||
    scheme.departmentHi ||
    scheme.ministryHi ||
    'संबंधित राज्य कृषि / पशुपालन विभाग अथवा ऋणदाता बैंक शाखा';

  const missingLabelsEn = (evalData?.missingInfo || []).map((m) => m.labelEn);
  const missingLabelsHi = (evalData?.missingInfo || []).map((m) => m.labelHi);
  const docsEn = Array.isArray(scheme.documentsRequired) ? scheme.documentsRequired : [];
  const docsHi =
    Array.isArray(scheme.documentsRequiredHi) && scheme.documentsRequiredHi.length > 0
      ? scheme.documentsRequiredHi
      : docsEn;

  const neededEnParts = [];
  if (missingLabelsEn.length > 0) {
    neededEnParts.push(`Profile fields: ${missingLabelsEn.join(', ')}`);
  }
  if (docsEn.length > 0) {
    neededEnParts.push(`Documents: ${docsEn.slice(0, 3).join(', ')}`);
  }
  const neededHiParts = [];
  if (missingLabelsHi.length > 0) {
    neededHiParts.push(`प्रोफाइल विवरण: ${missingLabelsHi.join(', ')}`);
  }
  if (docsHi.length > 0) {
    neededHiParts.push(`दस्तावेज: ${docsHi.slice(0, 3).join(', ')}`);
  }

  const nextStepEn =
    extReq?.nextStepEn ||
    evalData?.nextStepEn ||
    'Check the official portal circular or contact your District/Block department office.';
  const nextStepHi =
    extReq?.nextStepHi ||
    evalData?.nextStepHi ||
    'आधिकारिक पोर्टल की सूचना जांचें या जिला/ब्लॉक विभाग कार्यालय से संपर्क करें।';

  return {
    scope,
    showVerificationPanel: scope !== 'NONE',
    scopeLabelEn,
    scopeLabelHi,
    whyEn,
    whyHi,
    verifierEn,
    verifierHi,
    neededEn:
      neededEnParts.join(' • ') || 'Check latest official circular / scheme guidelines.',
    neededHi:
      neededHiParts.join(' • ') || 'आधिकारिक पोर्टल पर नवीनतम परिपत्र व शर्तें देखें।',
    nextStepEn,
    nextStepHi,
  };
}

export function buildProfileFromSources(user) {
  if (user) {
    return mapSourceObjectToDraft(user);
  }
  try {
    const guest = localStorage.getItem('krishi_guest_profile');
    if (guest) {
      return mapSourceObjectToDraft(JSON.parse(guest));
    }
  } catch {
    // Ignore storage read errors
  }
  return mapSourceObjectToDraft({});
}

export function toSanitizedProfilePayload(draft) {
  const p = {};
  if (draft.state) p.state = draft.state;
  if (draft.district && draft.district.trim()) p.district = draft.district.trim();
  if (draft.age !== '' && draft.age !== undefined) {
    const a = Number(draft.age);
    if (!Number.isNaN(a) && a >= 14 && a <= 120) p.age = a;
  }
  if (draft.gender) p.gender = draft.gender;

  if (draft.landOwnershipStatus) p.landOwnershipStatus = draft.landOwnershipStatus;
  if (draft.farmSizeAcres !== '' && draft.farmSizeAcres !== undefined) {
    const n = Number(draft.farmSizeAcres);
    if (!Number.isNaN(n) && n >= 0) p.farmSizeAcres = n;
  }
  if (draft.farmerCategory) p.farmerCategory = draft.farmerCategory;
  if (draft.farmingType) p.farmingType = draft.farmingType;
  if (draft.primaryCrop && draft.primaryCrop.trim()) p.primaryCrops = [draft.primaryCrop.trim()];
  if (draft.currentSeason) p.currentSeason = draft.currentSeason;
  if (draft.irrigationSource) p.irrigationSource = draft.irrigationSource;

  if (draft.horticultureCropsText && draft.horticultureCropsText.trim()) {
    const list = draft.horticultureCropsText
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);
    if (list.length > 0) p.horticultureCrops = list;
  }
  if (draft.livestockOwnership !== undefined) {
    p.livestockOwnership = Boolean(draft.livestockOwnership);
  }
  if (draft.dairyActivity !== undefined) {
    p.dairyActivity = Boolean(draft.dairyActivity);
  }
  if (draft.fisheriesActivity !== undefined) {
    p.fisheriesActivity = Boolean(draft.fisheriesActivity);
  }
  if (draft.fpoMembership !== undefined) {
    p.fpoMembership = Boolean(draft.fpoMembership);
  }
  if (draft.equipmentOwnedText && draft.equipmentOwnedText.trim()) {
    const eq = draft.equipmentOwnedText
      .split(',')
      .map((e) => e.trim())
      .filter(Boolean);
    if (eq.length > 0) p.equipmentOwned = eq;
  }

  if (draft.hasBankAccount !== undefined) p.hasBankAccount = draft.hasBankAccount;
  if (draft.pmKisanRegistered !== undefined) p.pmKisanRegistered = draft.pmKisanRegistered;
  if (draft.soilHealthCardAvailable !== undefined) {
    p.soilHealthCardAvailable = draft.soilHealthCardAvailable;
  }
  if (draft.kccStatus) p.kccStatus = draft.kccStatus;
  if (draft.hasElectricityConnection !== undefined) {
    p.hasElectricityConnection = draft.hasElectricityConnection;
  }
  if (draft.socialCategory) p.socialCategory = draft.socialCategory;
  if (draft.isIncomeTaxPayer !== undefined) p.isIncomeTaxPayer = draft.isIncomeTaxPayer;
  if (draft.isGovtOrExcludedCategory !== undefined) {
    p.isGovtOrExcludedCategory = draft.isGovtOrExcludedCategory;
  }
  if (draft.hasSocialSecurityCoverage !== undefined) {
    p.hasSocialSecurityCoverage = draft.hasSocialSecurityCoverage;
  }
  if (draft.landHeldBeforeFeb2019OrInherited !== undefined) {
    p.landHeldBeforeFeb2019OrInherited = draft.landHeldBeforeFeb2019OrInherited;
  }
  if (draft.landHeldBeforeAug2019 !== undefined) {
    p.landHeldBeforeAug2019 = draft.landHeldBeforeAug2019;
  }
  return p;
}

export function isValidOfficialLink(url) {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function formatDisplayDate(dateStr, isHindi) {
  if (!dateStr) return isHindi ? 'सत्यापन तिथि अनुपलब्ध' : 'Verification date unavailable';
  try {
    return new Date(dateStr).toLocaleDateString(isHindi ? 'hi-IN' : 'en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

export function getEligibilityBadgeMeta(status, isHindi) {
  switch (status) {
    case 'ELIGIBLE':
      return {
        label: isHindi ? '✓ प्रारंभिक पात्र' : '✓ Preliminary Eligible',
        shortDesc: isHindi
          ? 'आवश्यक शर्तें पूरी, आधिकारिक सत्यापन शेष'
          : 'Criteria met; subject to official approval',
        pillClass:
          'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700',
        borderAccent: 'border-l-4 border-l-emerald-600',
        icon: 'ri-checkbox-circle-fill',
      };
    case 'POTENTIALLY_ELIGIBLE':
      return {
        label: isHindi ? '! संभावित पात्र' : '! Potentially Eligible',
        shortDesc: isHindi
          ? 'अधिक जानकारी भरने पर स्थिति स्पष्ट होगी'
          : 'Provide missing details to confirm',
        pillClass:
          'bg-amber-100 dark:bg-amber-950/70 text-amber-950 dark:text-amber-200 border border-amber-300 dark:border-amber-700',
        borderAccent: 'border-l-4 border-l-amber-500',
        icon: 'ri-information-fill',
      };
    case 'NOT_ELIGIBLE':
      return {
        label: isHindi ? '✕ पात्र नहीं' : '✕ Not Eligible',
        shortDesc: isHindi
          ? 'वर्तमान विवरण के अनुसार पात्रता शर्त पूरी नहीं'
          : 'Does not meet current profile criteria',
        pillClass:
          'bg-rose-100 dark:bg-rose-950/70 text-rose-900 dark:text-rose-200 border border-rose-300 dark:border-rose-700',
        borderAccent: 'border-l-4 border-l-rose-500',
        icon: 'ri-close-circle-fill',
      };
    case 'NEEDS_VERIFICATION':
    default:
      return {
        label: isHindi ? '⚑ सत्यापन आवश्यक' : '⚑ Needs Verification',
        shortDesc: isHindi
          ? 'सरकारी पोर्टल/सूचना से पुष्टि आवश्यक'
          : 'Requires official portal notification check',
        pillClass:
          'bg-sky-100 dark:bg-sky-950/70 text-sky-900 dark:text-sky-200 border border-sky-300 dark:border-sky-700',
        borderAccent: 'border-l-4 border-l-sky-600',
        icon: 'ri-shield-check-line',
      };
  }
}
