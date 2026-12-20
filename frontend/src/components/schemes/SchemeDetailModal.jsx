import React from 'react';
import {
  formatDisplayDate,
  getEligibilityBadgeMeta,
  getVerificationExplanationMeta,
  isValidOfficialLink,
  MANDATORY_ELIGIBILITY_DISCLAIMER,
} from './schemeConstants';
import { resolveSchemeApplyCta } from './applyCtaPolicy';

export { formatDisplayDate, getEligibilityBadgeMeta };

const PROFILE_FIELD_LABELS = {
  state: { en: 'State', hi: 'राज्य' },
  district: { en: 'District', hi: 'जिला' },
  age: { en: 'Age', hi: 'आयु' },
  gender: { en: 'Gender', hi: 'लिंग' },
  socialCategory: { en: 'Social Category', hi: 'सामाजिक श्रेणी' },
  farmerCategory: { en: 'Farmer Category', hi: 'किसान श्रेणी' },
  landOwnershipStatus: { en: 'Land Ownership', hi: 'भूमि स्वामित्व' },
  farmSizeAcres: { en: 'Farm Size (acres)', hi: 'खेत का आकार (एकड़)' },
  isIrrigated: { en: 'Irrigated Land', hi: 'सिंचित भूमि' },
  irrigationSource: { en: 'Irrigation Source', hi: 'सिंचाई स्रोत' },
  primaryCrops: { en: 'Primary Crops', hi: 'मुख्य फसलें' },
  currentSeason: { en: 'Current Season', hi: 'वर्तमान सीजन' },
  horticultureCrops: { en: 'Horticulture Crops', hi: 'बागवानी फसलें' },
  farmingType: { en: 'Farming Type', hi: 'खेती का प्रकार' },
  livestockOwnership: { en: 'Livestock Ownership', hi: 'पशुपालन' },
  dairyActivity: { en: 'Dairy Activity', hi: 'डेयरी गतिविधि' },
  fisheriesActivity: { en: 'Fisheries Activity', hi: 'मत्स्य पालन' },
  fpoMembership: { en: 'FPO / SHG Membership', hi: 'FPO / समूह सदस्यता' },
  equipmentOwned: { en: 'Equipment / Pump Owned', hi: 'यंत्र / पंप स्वामित्व' },
  hasBankAccount: { en: 'Active Bank Account', hi: 'सक्रिय बैंक खाता' },
  kccStatus: { en: 'KCC Status', hi: 'KCC स्थिति' },
  pmKisanRegistered: { en: 'PM-KISAN Registered', hi: 'PM-KISAN पंजीकरण' },
  soilHealthCardAvailable: { en: 'Soil Health Card', hi: 'मृदा स्वास्थ्य कार्ड' },
  hasElectricityConnection: { en: 'Electricity Connection', hi: 'बिजली कनेक्शन' },
  isIncomeTaxPayer: { en: 'Income Tax Payer', hi: 'आयकर दाता' },
  isGovtOrExcludedCategory: { en: 'Govt / Excluded Post', hi: 'सरकारी / अपात्र श्रेणी' },
  hasSocialSecurityCoverage: { en: 'Other Pension / NPS', hi: 'अन्य पेंशन / NPS' },
  landHeldBeforeFeb2019OrInherited: { en: 'Land Held Pre-Feb 2019', hi: 'फरवरी 2019 से पूर्व भूमि' },
  landHeldBeforeAug2019: { en: 'Land Held Pre-Aug 2019', hi: 'अगस्त 2019 से पूर्व भूमि' },
};

function formatProfileFieldValue(val, isHindi) {
  if (val === undefined || val === null || val === '') {
    return isHindi ? 'दर्ज नहीं' : 'Not provided';
  }
  if (val === true) return isHindi ? 'हाँ' : 'Yes';
  if (val === false) return isHindi ? 'नहीं' : 'No';
  if (Array.isArray(val)) {
    return val.length > 0 ? val.join(', ') : isHindi ? 'दर्ज नहीं' : 'Not provided';
  }
  return String(val);
}

export default function SchemeDetailModal({
  scheme,
  loadingDetail,
  isHindi,
  farmerProfile,
  onClose,
  onFixMissingField,
}) {
  if (!scheme) return null;

  const evalData = scheme.eligibilityEvaluation || scheme.eligibility;
  const badge = evalData ? getEligibilityBadgeMeta(evalData.eligibilityStatus, isHindi) : null;

  const title = isHindi && scheme.schemeNameHi ? scheme.schemeNameHi : scheme.schemeName;
  const overview =
    isHindi && scheme.detailedDescriptionHi
      ? scheme.detailedDescriptionHi
      : scheme.detailedDescription ||
        (isHindi && scheme.shortDescriptionHi ? scheme.shortDescriptionHi : scheme.shortDescription) ||
        (isHindi && scheme.eligibilitySummaryHi
          ? scheme.eligibilitySummaryHi
          : scheme.eligibilitySummary);
  const ministry = isHindi && scheme.ministryHi ? scheme.ministryHi : scheme.ministry;
  const department = isHindi && scheme.departmentHi ? scheme.departmentHi : scheme.department;
  const benefitType = isHindi && scheme.benefitTypeHi ? scheme.benefitTypeHi : scheme.benefitType;
  const benefitDesc =
    isHindi && scheme.benefitDescriptionHi ? scheme.benefitDescriptionHi : scheme.benefitDescription;

  const eligibilityDetails =
    isHindi && scheme.eligibilityDetailsHi?.length > 0
      ? scheme.eligibilityDetailsHi
      : scheme.eligibilityDetails || [];
  const exclusions =
    isHindi && scheme.exclusionsHi?.length > 0 ? scheme.exclusionsHi : scheme.exclusions || [];
  const documents =
    isHindi && scheme.documentsRequiredHi?.length > 0
      ? scheme.documentsRequiredHi
      : scheme.documentsRequired || [];
  const onlineSteps =
    isHindi && scheme.onlineApplicationStepsHi?.length > 0
      ? scheme.onlineApplicationStepsHi
      : scheme.onlineApplicationSteps || [];
  const offlineSteps =
    isHindi && scheme.offlineApplicationStepsHi?.length > 0
      ? scheme.offlineApplicationStepsHi
      : scheme.offlineApplicationSteps || [];
  const appInstructions =
    isHindi && scheme.applicationInstructionsHi
      ? scheme.applicationInstructionsHi
      : scheme.applicationInstructions;

  const ctaDecision = resolveSchemeApplyCta({
    ...scheme,
    eligibilityEvaluation: evalData,
  });

  const missingInfo = evalData?.missingInfo || [];

  // Derive exact farmer profile fields evaluated for this scheme without modifying backend verdicts
  const evaluatedFieldKeys = Array.from(
    new Set([
      ...(farmerProfile?.state ? ['state'] : []),
      ...(scheme.applicableDistricts?.length > 0 && farmerProfile?.district ? ['district'] : []),
      ...(scheme.applicableSeasons?.length > 0 || farmerProfile?.currentSeason
        ? ['currentSeason']
        : []),
      ...(scheme.applicableCrops?.length > 0 || farmerProfile?.primaryCrops?.length > 0
        ? ['primaryCrops']
        : []),
      ...(evalData?.satisfiedConditions || []).map((c) => c.field),
      ...(evalData?.failedConditions || []).map((f) => f.field),
      ...(evalData?.exclusionsTriggered || []).map((ex) => ex.field),
      ...missingInfo.map((m) => m.field),
    ].filter(Boolean))
  );

  const requiresExternalVerification =
    evalData?.eligibilityStatus === 'NEEDS_VERIFICATION' ||
    Boolean(scheme.eligibilityRules?.externalVerificationRequired) ||
    scheme.accessType === 'BANK_OR_INSTITUTION_MEDIATED' ||
    scheme.status === 'UNDER_VERIFICATION';

  const verificationMeta = getVerificationExplanationMeta(scheme, evalData);

  const verifiedDateStr = formatDisplayDate(
    scheme.lastVerifiedAt || scheme.sourceVerifiedAt,
    isHindi
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/55 backdrop-blur-xs overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="bg-white dark:bg-[#1E3025] rounded-3xl border border-slate-200 dark:border-[#34483A] max-w-3xl w-full shadow-2xl my-4 max-h-[92vh] flex flex-col overflow-hidden"
      >
        {/* Sticky Modal Header */}
        <div className="p-5 sm:px-7 sm:py-5 border-b border-slate-100 dark:border-[#34483A] flex items-start justify-between gap-4 bg-white dark:bg-[#1E3025]">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#eef4f7] dark:bg-[#17251D] text-slate-700 dark:text-slate-300">
                {scheme.governmentLevel === 'CENTRAL'
                  ? isHindi
                    ? 'केंद्रीय योजना'
                    : 'Central Scheme'
                  : isHindi
                  ? `राज्य योजना (${(scheme.applicableStates || []).join(', ') || 'State'})`
                  : `State Scheme (${(scheme.applicableStates || []).join(', ') || 'State'})`}
              </span>
              {scheme.categoryLabelEn && (
                <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-[#17251D] text-slate-600 dark:text-slate-300">
                  {isHindi ? scheme.categoryLabelHi : scheme.categoryLabelEn}
                </span>
              )}
              {badge && (
                <span
                  className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 ${badge.pillClass}`}
                >
                  <i className={badge.icon}></i>
                  <span>{badge.label}</span>
                </span>
              )}
            </div>
            <h2 className="font-serif font-bold text-lg sm:text-2xl text-slate-900 dark:text-[#F3F7F1] leading-snug">
              {title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#B6C5B8]">
              {ministry}
              {department ? ` • ${department}` : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isHindi ? 'बंद करें' : 'Close'}
            className="w-9 h-9 rounded-full bg-slate-100 dark:bg-[#17251D] text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center shrink-0 transition"
          >
            <i className="ri-close-line text-xl"></i>
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="p-5 sm:p-7 space-y-5 overflow-y-auto">
          {loadingDetail && (
            <div className="text-xs text-slate-500 flex items-center gap-2 bg-slate-50 dark:bg-[#17251D]/50 rounded-xl px-3.5 py-2">
              <i className="ri-loader-4-line animate-spin text-[#143d35]"></i>
              <span>
                {isHindi ? 'पूर्ण विवरण लोड हो रहा है...' : 'Loading complete scheme details...'}
              </span>
            </div>
          )}

          {/* 1. Scheme Overview */}
          <section className="space-y-1.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#B6C5B8] flex items-center gap-1.5">
              <i className="ri-file-list-2-line text-[#143d35] dark:text-emerald-400"></i>
              <span>{isHindi ? '1. योजना का परिचय (Overview)' : '1. Scheme Overview'}</span>
            </h3>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {overview}
            </p>
            {(scheme.applicableSeasons?.length > 0 || scheme.applicableCrops?.length > 0) && (
              <div className="flex flex-wrap gap-2 pt-1 text-[11px]">
                {scheme.applicableSeasons?.length > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800 font-semibold">
                    {isHindi ? 'सीजन:' : 'Seasons:'} {scheme.applicableSeasons.join(', ')}
                  </span>
                )}
                {scheme.applicableCrops?.length > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800 font-semibold">
                    {isHindi ? 'लक्षित फसलें:' : 'Crops:'} {scheme.applicableCrops.join(', ')}
                  </span>
                )}
              </div>
            )}
          </section>

          {/* 2. Benefits */}
          <section className="rounded-2xl p-4 bg-[#f4f9f6] dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-900/50 space-y-1.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-900 dark:text-emerald-300 flex items-center gap-1.5">
              <i className="ri-hand-coin-line"></i>
              <span>
                {isHindi ? '2. लाभ एवं सहायता राशि' : '2. Benefits & Financial Assistance'} (
                {benefitType})
              </span>
            </h3>
            <p className="text-xs sm:text-sm font-semibold text-[#143d35] dark:text-emerald-200 leading-relaxed">
              {benefitDesc}
            </p>
            {scheme.benefits?.installments && (
              <p className="text-xs text-slate-600 dark:text-slate-300">
                •{' '}
                {isHindi
                  ? scheme.benefits.installmentsHi || scheme.benefits.installments
                  : scheme.benefits.installments}
              </p>
            )}
            {scheme.benefits?.insuranceCoverage && (
              <p className="text-xs text-slate-600 dark:text-slate-300">
                •{' '}
                {isHindi
                  ? scheme.benefits.insuranceCoverageHi || scheme.benefits.insuranceCoverage
                  : scheme.benefits.insuranceCoverage}
              </p>
            )}
          </section>

          {/* 3. Eligibility Conditions & Exclusions */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl p-4 bg-[#f8fafb] dark:bg-[#17251D]/70 border border-slate-200/70 dark:border-[#34483A] space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                {isHindi ? '3. आधिकारिक पात्रता शर्तें' : '3. Official Eligibility Conditions'}
              </h3>
              <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 list-disc pl-4">
                {eligibilityDetails.length > 0 ? (
                  eligibilityDetails.map((item, idx) => <li key={idx}>{item}</li>)
                ) : (
                  <li>
                    {isHindi && scheme.eligibilitySummaryHi
                      ? scheme.eligibilitySummaryHi
                      : scheme.eligibilitySummary}
                  </li>
                )}
              </ul>
            </div>

            <div className="rounded-2xl p-4 bg-[#f8fafb] dark:bg-[#17251D]/70 border border-slate-200/70 dark:border-[#34483A] space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                {isHindi ? 'अपवाद / कौन पात्र नहीं है' : 'Official Exclusions'}
              </h3>
              {exclusions.length > 0 ? (
                <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 list-disc pl-4">
                  {exclusions.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-500">
                  {isHindi
                    ? 'आधिकारिक पोर्टल पर विस्तृत अपवाद शर्तें देखें।'
                    : 'Verify detailed exclusions on the official portal.'}
                </p>
              )}
            </div>
          </section>

          {/* 4 & 5. Eligibility Verdict & Match Breakdown (Prominent inside Detail Modal) */}
          {evalData && (
            <section className="rounded-2xl p-4 sm:p-5 bg-[#f8fafb] dark:bg-[#17251D]/70 border border-slate-200/80 dark:border-[#34483A] space-y-3.5">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <i className="ri-user-search-line text-[#143d35] dark:text-emerald-400"></i>
                  <span>
                    {isHindi
                      ? '4. आपकी प्रोफाइल से पात्रता आकलन एवं विश्लेषण'
                      : '4. Your Profile Eligibility Verdict & Match Analysis'}
                  </span>
                </h3>
                {badge && (
                  <span className={`text-xs font-bold px-3 py-1 rounded-full inline-flex items-center gap-1.5 ${badge.pillClass}`}>
                    <i className={badge.icon} aria-hidden="true"></i>
                    <span>{badge.label}</span>
                  </span>
                )}
              </div>

              {/* Explicit Preliminary Non-Approval Disclaimer inside Verdict Box */}
              <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-3 py-2 text-[11px] font-medium text-amber-900 dark:text-amber-200">
                <i className="ri-shield-check-line mr-1"></i>
                {isHindi
                  ? 'अस्वीकरण: यह प्रोफाइल-आधारित प्रारंभिक आकलन केवल मार्गदर्शन के लिए है; यह आधिकारिक सरकारी स्वीकृति नहीं है।'
                  : 'Preliminary profile-based assessment is not official government approval.'}
              </div>

              {/* Why This Verdict Was Assigned */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-[#B6C5B8] block">
                  {isHindi ? 'यह निर्णय क्यों दिया गया:' : 'Why This Verdict Was Assigned:'}
                </span>
                <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-100 font-semibold leading-relaxed">
                  {isHindi ? evalData.summaryHi : evalData.summaryEn}
                </p>
              </div>

              {/* Status Interpretation Clarity */}
              <div className="text-xs bg-white dark:bg-[#17251D]/60 border border-slate-200/70 dark:border-[#34483A] rounded-xl px-3 py-2 text-slate-700 dark:text-slate-300">
                <strong className="text-slate-900 dark:text-[#F3F7F1]">
                  {isHindi ? 'स्थिति का अर्थ: ' : 'Status Meaning: '}
                </strong>
                {evalData.eligibilityStatus === 'ELIGIBLE'
                  ? isHindi
                    ? 'यह प्रारंभिक पात्रता संकेत है (सरकारी स्वीकृति नहीं) — अंतिम स्वीकृति आधिकारिक दस्तावेज जांच के बाद विभाग देगा।'
                    : 'Preliminary eligibility only (not government approval) — final approval rests with the government department.'
                  : evalData.eligibilityStatus === 'POTENTIALLY_ELIGIBLE'
                  ? isHindi
                    ? 'संभावित पात्र — छूटी हुई जानकारी जोड़ने पर सटीक स्थिति स्पष्ट होगी।'
                    : 'Potentially eligible — complete missing profile details for exact confirmation.'
                  : evalData.eligibilityStatus === 'NEEDS_VERIFICATION'
                  ? isHindi
                    ? 'सत्यापन आवश्यक — आधिकारिक पोर्टल या राज्य अधिसूचना की पुष्टि के बिना अंतिम पात्रता तय नहीं हो सकती।'
                    : 'Verification required — official portal notification or project appraisal must be checked.'
                  : isHindi
                  ? 'वर्तमान दर्ज विवरण के अनुसार आप इस योजना के पात्र नहीं हैं।'
                  : 'Not eligible under your currently provided profile details.'}
              </div>

              {/* Which Farmer Profile Fields Were Used */}
              {evaluatedFieldKeys.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block">
                    {isHindi
                      ? 'जांच में प्रयुक्त आपकी प्रोफाइल जानकारी:'
                      : 'Farmer Profile Fields Used:'}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {evaluatedFieldKeys.map((fieldKey) => {
                      const lbl = PROFILE_FIELD_LABELS[fieldKey];
                      const fieldTitle = lbl
                        ? isHindi
                          ? lbl.hi
                          : lbl.en
                        : fieldKey;
                      const fieldVal = formatProfileFieldValue(
                        farmerProfile?.[fieldKey],
                        isHindi
                      );
                      return (
                        <span
                          key={fieldKey}
                          className="text-[11px] px-2.5 py-1 rounded-lg bg-white dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] text-slate-700 dark:text-slate-200"
                        >
                          <strong className="text-slate-900 dark:text-[#F3F7F1]">{fieldTitle}:</strong>{' '}
                          {fieldVal}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 5-Point Verification Explanation (Scheme-Level vs Farmer-Specific) */}
              {verificationMeta.showVerificationPanel && (
                <div className="rounded-xl bg-sky-50 dark:bg-sky-950/35 border border-sky-200 dark:border-sky-800 p-3.5 text-xs text-sky-950 dark:text-sky-100 space-y-2 leading-relaxed">
                  <div className="font-bold text-sky-900 dark:text-sky-200 flex items-center gap-1.5">
                    <i className="ri-shield-check-line text-sm"></i>
                    <span>
                      {isHindi
                        ? 'सत्यापन विवरण (क्यों और किसके द्वारा सत्यापन आवश्यक है):'
                        : 'Verification Breakdown (Why & Who Verifies):'}
                    </span>
                  </div>
                  <ul className="space-y-1.5">
                    <li>
                      <strong>{isHindi ? 'सत्यापन स्तर: ' : 'Scope: '}</strong>
                      <span>
                        {isHindi
                          ? verificationMeta.scopeLabelHi
                          : verificationMeta.scopeLabelEn}
                      </span>
                    </li>
                    <li>
                      <strong>{isHindi ? 'क्यों आवश्यक है: ' : 'Why Required: '}</strong>
                      <span>{isHindi ? verificationMeta.whyHi : verificationMeta.whyEn}</span>
                    </li>
                    <li>
                      <strong>{isHindi ? 'कौन सत्यापन करेगा: ' : 'Who Must Verify: '}</strong>
                      <span>
                        {isHindi ? verificationMeta.verifierHi : verificationMeta.verifierEn}
                      </span>
                    </li>
                    <li>
                      <strong>
                        {isHindi ? 'आवश्यक दस्तावेज / जानकारी: ' : 'Document / Information Needed: '}
                      </strong>
                      <span>
                        {isHindi ? verificationMeta.neededHi : verificationMeta.neededEn}
                      </span>
                    </li>
                    <li>
                      <strong>{isHindi ? 'अगला कदम: ' : 'Next Step: '}</strong>
                      <span>
                        {isHindi ? verificationMeta.nextStepHi : verificationMeta.nextStepEn}
                      </span>
                    </li>
                  </ul>
                </div>
              )}

              {/* External Department / Bank Verification Status */}
              <div
                className={`text-xs rounded-xl px-3 py-2 border ${
                  requiresExternalVerification
                    ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800 text-sky-900 dark:text-sky-200'
                    : 'bg-slate-100/80 dark:bg-[#17251D]/50 border-slate-200 dark:border-[#34483A] text-slate-700 dark:text-slate-300'
                }`}
              >
                <strong className="block mb-0.5">
                  {isHindi
                    ? 'बाहरी विभाग / बैंक सत्यापन आवश्यकता:'
                    : 'External Department / Bank Verification:'}
                </strong>
                <span>
                  {requiresExternalVerification
                    ? isHindi
                      ? 'हाँ — इस योजना में अंतिम स्वीकृति से पहले संबंधित सरकारी विभाग, बैंक शाखा या राज्य अधिसूचना पोर्टल द्वारा बाहरी सत्यापन आवश्यक है।'
                      : 'Required — Final confirmation depends on external department notification, bank/PACS appraisal, or official portal verification.'
                    : isHindi
                    ? 'आवेदन के बाद संबंधित विभाग द्वारा सामान्य दस्तावेज व भूमि अभिलेख सत्यापन लागू होगा।'
                    : 'Standard government department document and land-record verification applies upon submission.'}
                </span>
              </div>

              {evalData.satisfiedConditions?.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 block">
                    {isHindi ? 'पूरी हुई शर्तें:' : 'Conditions Satisfied:'}
                  </span>
                  <ul className="space-y-1">
                    {evalData.satisfiedConditions.map((c, idx) => (
                      <li
                        key={idx}
                        className="text-xs text-slate-600 dark:text-slate-300 flex items-start gap-1.5"
                      >
                        <i className="ri-check-line text-emerald-600 mt-0.5 shrink-0"></i>
                        <span>{isHindi ? c.labelHi : c.labelEn}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {evalData.failedConditions?.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[11px] font-bold text-rose-700 dark:text-rose-400 block">
                    {isHindi ? 'जो शर्तें पूरी नहीं हुईं:' : 'Conditions Not Satisfied:'}
                  </span>
                  <ul className="space-y-1">
                    {evalData.failedConditions.map((f, idx) => (
                      <li
                        key={idx}
                        className="text-xs text-rose-800 dark:text-rose-200 flex items-start gap-1.5"
                      >
                        <i className="ri-close-line text-rose-600 mt-0.5 shrink-0"></i>
                        <span>{isHindi ? f.reasonHi : f.reasonEn}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* 5. Missing Information */}
              <div className="space-y-1.5 pt-1 border-t border-slate-200/70 dark:border-[#34483A]">
                <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400 block">
                  {isHindi ? '5. छूटी हुई जानकारी (पुष्टि हेतु):' : '5. Missing Information:'}
                </span>
                {missingInfo.length > 0 ? (
                  <ul className="space-y-1.5">
                    {missingInfo.map((m, idx) => (
                      <li
                        key={idx}
                        className="text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-2 flex-wrap"
                      >
                        <span className="flex items-start gap-1.5">
                          <i className="ri-question-line text-amber-600 mt-0.5 shrink-0"></i>
                          <span>{isHindi ? m.promptHi : m.promptEn}</span>
                        </span>
                        {onFixMissingField && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onFixMissingField(m.field);
                            }}
                            className="text-[11px] font-bold text-[#143d35] dark:text-emerald-300 underline shrink-0"
                          >
                            {isHindi ? 'प्रोफाइल में भरें →' : 'Fill in Profile →'}
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <i className="ri-checkbox-circle-line text-emerald-600 shrink-0"></i>
                    <span>
                      {isHindi
                        ? 'आपकी प्रोफाइल से इस योजना के लिए कोई अतिरिक्त जानकारी शेष नहीं है।'
                        : 'No missing profile fields for evaluating this scheme.'}
                    </span>
                  </p>
                )}
              </div>

              <div className="pt-2 border-t border-slate-200/70 dark:border-[#34483A] text-xs text-slate-600 dark:text-slate-300">
                <strong className="text-slate-800 dark:text-[#F3F7F1]">
                  {isHindi ? 'अगला कदम: ' : 'Next Step: '}
                </strong>
                <span>{isHindi ? evalData.nextStepHi : evalData.nextStepEn}</span>
              </div>
            </section>
          )}

          {/* Profile-First Notice when detail opened before submitting a farmer profile */}
          {!evalData && (
            <section className="rounded-2xl p-4 bg-[#f4f9f6] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-900 dark:text-emerald-300 flex items-center gap-1.5">
                <i className="ri-user-search-line"></i>
                <span>
                  {isHindi
                    ? '4. व्यक्तिगत पात्रता जांच (प्रोफाइल आवश्यक)'
                    : '4. Personalized Eligibility Check (Profile Needed)'}
                </span>
              </h3>
              <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                {isHindi
                  ? 'आपने अभी 4-चरण किसान प्रोफाइल जमा नहीं की है। अपनी खेत, राज्य और फसल के अनुसार सटीक पात्रता (पात्र / संभावित / सत्यापन आवश्यक / पात्र नहीं) देखने के लिए ऊपर किसान प्रोफाइल भरें।'
                  : 'Complete the 4-step Farmer Profile on the Schemes page to check your personalized eligibility verdict and missing conditions for this scheme.'}
              </p>
              {onFixMissingField && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onFixMissingField('state');
                  }}
                  className="bg-[#143d35] hover:bg-[#0f3029] text-white px-4 py-2 rounded-full text-xs font-bold transition inline-flex items-center gap-1.5"
                >
                  <i className="ri-edit-2-line"></i>
                  <span>{isHindi ? '4-चरण प्रोफाइल भरें' : 'Complete 4-Step Profile'}</span>
                </button>
              )}
            </section>
          )}

          {/* 6. Required Documents */}
          <section className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#B6C5B8] flex items-center gap-1.5">
              <i className="ri-folder-check-line text-[#143d35] dark:text-emerald-400"></i>
              <span>{isHindi ? '6. आवश्यक दस्तावेज' : '6. Required Documents'}</span>
            </h3>
            {documents.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {documents.map((doc, idx) => (
                  <span
                    key={idx}
                    className="text-xs bg-slate-100 dark:bg-[#17251D] text-slate-700 dark:text-slate-300 px-3 py-1.5 rounded-xl border border-slate-200/70 dark:border-[#34483A]"
                  >
                    📄 {doc}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                {isHindi
                  ? 'दस्तावेजों की सूची आधिकारिक पोर्टल पर जांचें।'
                  : 'Check official portal for document checklist.'}
              </p>
            )}
          </section>

          {/* 7. Application Process */}
          <section className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#B6C5B8] flex items-center gap-1.5">
              <i className="ri-route-line text-[#143d35] dark:text-emerald-400"></i>
              <span>
                {isHindi ? '7. आवेदन प्रक्रिया (ऑनलाइन / ऑफलाइन)' : '7. Application Process'}
              </span>
            </h3>
            {appInstructions && (
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {appInstructions}
              </p>
            )}
            {onlineSteps.length > 0 && (
              <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                  {isHindi ? 'ऑनलाइन चरण:' : 'Online Steps:'}
                </span>
                <ol className="list-decimal pl-4 space-y-1">
                  {onlineSteps.map((st, i) => (
                    <li key={i}>{st}</li>
                  ))}
                </ol>
              </div>
            )}
            {offlineSteps.length > 0 && (
              <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                  {isHindi ? 'ऑफलाइन विकल्प:' : 'Offline Process:'}
                </span>
                <ul className="list-disc pl-4 space-y-1">
                  {offlineSteps.map((st, i) => (
                    <li key={i}>{st}</li>
                  ))}
                </ul>
              </div>
            )}
            {scheme.departmentContact && (
              <p className="text-xs text-slate-600 dark:text-[#B6C5B8]">
                📞 {isHindi ? 'सहायता संपर्क:' : 'Helpline:'} {scheme.departmentContact}
              </p>
            )}
            {(scheme.applicationDeadline || scheme.applicationDeadlineHi) && (
              <p className="text-xs text-amber-700 dark:text-amber-300">
                🗓️ {isHindi ? 'अंतिम तिथि जानकारी:' : 'Deadline Info:'}{' '}
                {isHindi && scheme.applicationDeadlineHi
                  ? scheme.applicationDeadlineHi
                  : scheme.applicationDeadline}
              </p>
            )}
            {ctaDecision.windowConditionEn && (
              <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
                <strong>{isHindi ? 'आवेदन विंडो शर्त: ' : 'Window Condition: '}</strong>
                <span>{isHindi ? ctaDecision.windowConditionHi : ctaDecision.windowConditionEn}</span>
              </div>
            )}
            {ctaDecision.technicalAdvisoryEn && (
              <div className="rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 px-3 py-2 text-xs text-sky-900 dark:text-sky-200">
                <strong>{isHindi ? 'तकनीकी पोर्टल सूचना: ' : 'Technical Portal Advisory: '}</strong>
                <span>{isHindi ? ctaDecision.technicalAdvisoryHi : ctaDecision.technicalAdvisoryEn}</span>
              </div>
            )}
            {ctaDecision.alternativeRoutes?.length > 0 && (
              <div className="rounded-xl bg-slate-50 dark:bg-[#17251D]/70 border border-slate-200 dark:border-[#34483A] px-3 py-2 text-xs space-y-1">
                <strong className="text-slate-800 dark:text-slate-200 block">
                  {isHindi ? 'वैकल्पिक व सत्यापित आवेदन मार्ग:' : 'Verified Application / Assistance Routes:'}
                </strong>
                <ul className="list-disc pl-4 space-y-0.5 text-slate-600 dark:text-slate-300">
                  {ctaDecision.alternativeRoutes.map((rt, idx) => (
                    <li key={idx}>{isHindi ? rt.labelHi : rt.labelEn}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* 8 & 9. Official Source & Last Verified Date */}
          <section className="rounded-2xl p-4 bg-slate-50 dark:bg-[#17251D]/70 border border-slate-200/80 dark:border-[#34483A] text-xs space-y-1.5">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#B6C5B8]">
              {isHindi
                ? '8 व 9. आधिकारिक स्रोत एवं सत्यापन तिथि'
                : '8 & 9. Official Source & Last Verified Date'}
            </h3>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong className="text-slate-700 dark:text-slate-200">
                  {isHindi ? 'आधिकारिक स्रोत:' : 'Official Source:'}{' '}
                </strong>
                <span className="text-slate-600 dark:text-slate-300">
                  {scheme.officialSourceName || ministry}
                </span>
              </span>
              <span>
                <strong className="text-slate-700 dark:text-slate-200">
                  {isHindi ? 'योजना सत्यापन तिथि:' : 'Scheme Last Verified:'}{' '}
                </strong>
                <span className="text-slate-600 dark:text-slate-300">{verifiedDateStr}</span>
              </span>
            </div>
            {isValidOfficialLink(scheme.officialUrl) && (
              <div className="truncate">
                <strong className="text-slate-700 dark:text-slate-200">
                  {isHindi ? 'आधिकारिक पोर्टल:' : 'Official Portal:'}{' '}
                </strong>
                <a
                  href={scheme.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#143d35] dark:text-emerald-400 underline"
                >
                  {scheme.officialUrl}
                </a>
              </div>
            )}
          </section>

          {/* Mandatory Non-Approval Disclaimer */}
          <div className="bg-[#fbf4ea] dark:bg-amber-950/30 text-[#8a5d28] dark:text-amber-300 border border-[#f3e5d0] dark:border-amber-900/50 rounded-2xl p-3.5 text-[11px] leading-relaxed">
            {isHindi ? MANDATORY_ELIGIBILITY_DISCLAIMER.hi : MANDATORY_ELIGIBILITY_DISCLAIMER.en}
          </div>
        </div>

        {/* Sticky Footer CTA (Deterministic 9-Scenario Policy) */}
        <div className="p-4 sm:px-7 border-t border-slate-100 dark:border-[#34483A] bg-white dark:bg-[#1E3025] space-y-2.5">
          <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
            <span className="inline-block font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#17251D] text-slate-800 dark:text-slate-200 mr-2">
              {isHindi ? ctaDecision.badgeLabelHi : ctaDecision.badgeLabelEn}
            </span>
            {isHindi ? ctaDecision.noticeHi : ctaDecision.noticeEn}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3">
            {ctaDecision.showPrimaryApplyCta && ctaDecision.actionUrl ? (
              <a
                href={ctaDecision.actionUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-[#d97736] hover:bg-[#c46527] text-white px-5 py-2.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition"
              >
                <span>{isHindi ? ctaDecision.ctaLabelHi : ctaDecision.ctaLabelEn}</span>
                <i className="ri-external-link-line"></i>
              </a>
            ) : ctaDecision.actionKind !== 'NONE' && ctaDecision.actionUrl ? (
              <a
                href={ctaDecision.actionUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-slate-100 hover:bg-slate-200 dark:bg-[#17251D] dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition"
              >
                <span>{isHindi ? ctaDecision.ctaLabelHi : ctaDecision.ctaLabelEn}</span>
                <i className="ri-external-link-line"></i>
              </a>
            ) : (
              <span className="text-xs text-slate-500 dark:text-[#B6C5B8] italic">
                {isHindi ? ctaDecision.ctaLabelHi : ctaDecision.ctaLabelEn}
              </span>
            )}

            <button
              type="button"
              onClick={onClose}
              className="bg-[#143d35] text-white px-5 py-2.5 rounded-full text-xs font-semibold hover:bg-[#0f3029] transition"
            >
              {isHindi ? 'बंद करें' : 'Close'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
