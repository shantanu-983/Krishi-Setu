import React, { useId } from 'react';
import {
  INDIAN_STATES_UT,
  MANDATORY_PRIVACY_NOTICE,
  parseTriState,
  toTriStateSelectValue,
} from './schemeConstants';

const WIZARD_STEPS = [
  {
    id: 'basic',
    titleHi: 'बुनियादी जानकारी',
    titleEn: 'Basic Info',
    subtitleHi: 'आपका राज्य, जिला और आयु',
    subtitleEn: 'State, district & age',
    icon: 'ri-map-pin-user-line',
  },
  {
    id: 'land',
    titleHi: 'भूमि और खेती',
    titleEn: 'Land & Farming',
    subtitleHi: 'ज़मीन, फसल, सिंचाई व मौसम',
    subtitleEn: 'Ownership, crops & season',
    icon: 'ri-plant-line',
  },
  {
    id: 'allied',
    titleHi: 'अन्य कृषि गतिविधियां',
    titleEn: 'Agri Activities',
    subtitleHi: 'बागवानी, डेयरी, मत्स्य व यंत्र',
    subtitleEn: 'Dairy, fisheries, FPO & tools',
    icon: 'ri-tractor-line',
  },
  {
    id: 'scheme',
    titleHi: 'योजना-विशेष जानकारी',
    titleEn: 'Scheme Specifics',
    subtitleHi: 'DBT खाता, पीएम-किसान व नियम',
    subtitleEn: 'DBT bank, exclusions & cut-off',
    icon: 'ri-file-shield-2-line',
  },
];

function TriStateSelect({ label, hint, value, onChange, yesLabel, noLabel, unsetLabel }) {
  const selectId = useId();
  return (
    <div>
      <label
        htmlFor={selectId}
        className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
      >
        {label}
      </label>
      <select
        id={selectId}
        value={toTriStateSelectValue(value)}
        onChange={(e) => onChange(parseTriState(e.target.value))}
        className="w-full bg-[#f8fafb] dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-2 focus:ring-[#143d35]/30"
      >
        <option value="">{unsetLabel}</option>
        <option value="yes">{yesLabel}</option>
        <option value="no">{noLabel}</option>
      </select>
      {hint && <p className="text-[11px] text-slate-500 dark:text-[#B6C5B8] mt-1">{hint}</p>}
    </div>
  );
}

export default function FarmerProfileWizard({
  isHindi,
  profileDraft,
  setProfileDraft,
  currentStep,
  setCurrentStep,
  savingProfile,
  validationError,
  onResetProfile,
  onSubmit,
  onClose,
}) {
  const stepMeta = WIZARD_STEPS[currentStep] || WIZARD_STEPS[0];
  const progressPercent = Math.round(((currentStep + 1) / WIZARD_STEPS.length) * 100);

  function updateField(key, value) {
    setProfileDraft((prev) => ({ ...prev, [key]: value }));
  }

  return (
    <form
      onSubmit={onSubmit}
      className="pt-4 border-t border-slate-200/80 dark:border-[#34483A] space-y-5"
    >
      {/* Prominent Privacy Notice */}
      <div className="rounded-2xl bg-[#eef7f2] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 p-3.5 flex items-start gap-2.5 text-xs text-[#143d35] dark:text-emerald-200">
        <i className="ri-shield-keyhole-line text-base shrink-0 mt-0.5 text-emerald-700 dark:text-emerald-400"></i>
        <div className="space-y-0.5">
          <p className="font-bold">
            {isHindi ? MANDATORY_PRIVACY_NOTICE.hi : MANDATORY_PRIVACY_NOTICE.en}
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-300">
            {isHindi
              ? 'केवल आवश्यक खेत व पात्रता जानकारी भरें। वैकल्पिक प्रश्न छोड़ भी सकते हैं।'
              : 'Only fill what applies to you. Optional fields can be left blank and updated anytime.'}
          </p>
        </div>
      </div>

      {/* Stepper & Progress Bar */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-[#143d35] dark:text-emerald-300">
            {isHindi
              ? `चरण ${currentStep + 1} / ${WIZARD_STEPS.length}: ${stepMeta.titleHi}`
              : `Step ${currentStep + 1} of ${WIZARD_STEPS.length}: ${stepMeta.titleEn}`}
          </span>
          <span className="text-[11px] font-semibold text-slate-500 dark:text-[#B6C5B8]">
            {progressPercent}% {isHindi ? 'पूर्ण' : 'progress'}
          </span>
        </div>

        <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-[#17251D] overflow-hidden">
          <div
            className="h-full bg-[#143d35] dark:bg-emerald-500 rounded-full transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {WIZARD_STEPS.map((st, idx) => {
            const active = idx === currentStep;
            const completed = idx < currentStep;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setCurrentStep(idx)}
                className={`text-left px-3 py-2.5 rounded-2xl border transition flex items-start gap-2 ${
                  active
                    ? 'bg-[#143d35] text-white border-[#143d35] shadow-xs'
                    : completed
                    ? 'bg-[#e6f3ee] dark:bg-emerald-950/40 text-[#143d35] dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
                    : 'bg-[#f8fafb] dark:bg-[#17251D]/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-[#34483A] hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <i className={`${st.icon} text-sm mt-0.5 shrink-0`}></i>
                <div className="min-w-0">
                  <div className="text-[11px] font-bold truncate">
                    {isHindi ? st.titleHi : st.titleEn}
                  </div>
                  <div
                    className={`text-[10px] truncate ${
                      active ? 'text-emerald-100' : 'text-slate-500 dark:text-[#B6C5B8]'
                    }`}
                  >
                    {isHindi ? st.subtitleHi : st.subtitleEn}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step Content */}
      <div className="bg-[#f9fbf9] dark:bg-[#17251D]/40 rounded-2xl border border-slate-200/80 dark:border-[#34483A] p-4 sm:p-5 space-y-4">
        {/* STEP A: BASIC INFO */}
        {currentStep === 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {isHindi ? 'राज्य / केंद्र शासित प्रदेश' : 'State / Union Territory'}{' '}
                <span className="text-[#d97736] text-[10px] font-bold">
                  ({isHindi ? 'अनुशंसित' : 'Recommended'})
                </span>
              </label>
              <select
                value={profileDraft.state}
                onChange={(e) => updateField('state', e.target.value)}
                className="w-full bg-white dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1]"
              >
                <option value="">{isHindi ? '-- राज्य चुनें --' : '-- Select State --'}</option>
                {INDIAN_STATES_UT.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-slate-500 mt-1">
                {isHindi
                  ? 'आपके राज्य की विशेष योजनाओं और अधिसूचनाओं को प्राथमिकता देने के लिए।'
                  : 'Used to prioritize State-specific and Central agricultural schemes.'}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {isHindi ? 'जिला' : 'District'}{' '}
                <span className="text-slate-400 text-[10px]">
                  ({isHindi ? 'वैकल्पिक' : 'Optional'})
                </span>
              </label>
              <input
                type="text"
                value={profileDraft.district}
                onChange={(e) => updateField('district', e.target.value)}
                placeholder={isHindi ? 'जैसे: सीहोर, लखनऊ' : 'e.g. Sehore, Lucknow'}
                className="w-full bg-white dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1]"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                {isHindi
                  ? 'फसल बीमा (PMFBY) जैसी जिला-आधारित योजनाओं की जांच के लिए उपयोगी।'
                  : 'Helpful for district-notified schemes like PMFBY.'}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {isHindi ? 'आयु (वर्ष में)' : 'Age (Years)'}{' '}
                <span className="text-slate-400 text-[10px]">
                  ({isHindi ? 'वैकल्पिक' : 'Optional'})
                </span>
              </label>
              <input
                type="number"
                min="14"
                max="120"
                value={profileDraft.age}
                onChange={(e) => updateField('age', e.target.value)}
                placeholder={isHindi ? 'जैसे: 35' : 'e.g. 35'}
                className="w-full bg-white dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1]"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                {isHindi
                  ? 'किसान पेंशन योजना (PM-KMY: 18 से 40 वर्ष) के लिए आवश्यक।'
                  : 'Required for age-specific schemes like PM-KMY (18–40 years).'}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {isHindi ? 'लिंग (जहाँ पात्रता में लागू हो)' : 'Gender (where relevant to scheme slab)'}{' '}
                <span className="text-slate-400 text-[10px]">
                  ({isHindi ? 'वैकल्पिक' : 'Optional'})
                </span>
              </label>
              <select
                value={profileDraft.gender}
                onChange={(e) => updateField('gender', e.target.value)}
                className="w-full bg-white dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1]"
              >
                <option value="">{isHindi ? '-- वैकल्पिक --' : '-- Optional --'}</option>
                <option value="MALE">{isHindi ? 'पुरुष (Male)' : 'Male'}</option>
                <option value="FEMALE">{isHindi ? 'महिला (Female)' : 'Female'}</option>
                <option value="OTHER">{isHindi ? 'अन्य (Other)' : 'Other'}</option>
              </select>
              <p className="text-[11px] text-slate-500 mt-1">
                {isHindi
                  ? 'महिला किसानों को मत्स्य/यंत्र योजनाओं (PMMSY, SMAM) में अधिक सब्सिडी मिलती है।'
                  : 'Women farmers qualify for higher subsidy slabs in PMMSY & SMAM.'}
              </p>
            </div>
          </div>
        )}

        {/* STEP B: LAND & FARMING */}
        {currentStep === 1 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {isHindi ? 'भूमि स्वामित्व स्थिति' : 'Land Ownership Status'}{' '}
                <span className="text-[#d97736] text-[10px] font-bold">
                  ({isHindi ? 'अनुशंसित' : 'Recommended'})
                </span>
              </label>
              <select
                value={profileDraft.landOwnershipStatus}
                onChange={(e) => updateField('landOwnershipStatus', e.target.value)}
                className="w-full bg-white dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1]"
              >
                <option value="">{isHindi ? '-- चुनें --' : '-- Select --'}</option>
                <option value="OWNER">{isHindi ? 'स्वयं की ज़मीन (भूमि स्वामी)' : 'Land Owner (Own Land)'}</option>
                <option value="TENANT">{isHindi ? 'पट्टेदार (किराये पर खेती)' : 'Tenant Farmer'}</option>
                <option value="SHARECROPPER">{isHindi ? 'बंटाईदार (साझा खेती)' : 'Sharecropper'}</option>
                <option value="LEASED">{isHindi ? 'पंजीकृत लीज (Registered Lease)' : 'Registered Lease'}</option>
                <option value="LANDLESS">{isHindi ? 'भूमिहीन (पशुपालक/श्रमिक)' : 'Landless'}</option>
              </select>
              <p className="text-[11px] text-slate-500 mt-1">
                {isHindi
                  ? 'पट्टेदार/बंटाईदार फसल बीमा और केसीसी ले सकते हैं; पीएम-किसान में स्वयं की भूमि जरूरी है।'
                  : 'Tenants qualify for PMFBY/KCC; PM-KISAN requires owned land.'}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {isHindi ? 'कुल कृषि भूमि (एकड़ में)' : 'Landholding Size (Acres)'}{' '}
                <span className="text-slate-400 text-[10px]">
                  ({isHindi ? 'वैकल्पिक' : 'Optional'})
                </span>
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={profileDraft.farmSizeAcres}
                onChange={(e) => updateField('farmSizeAcres', e.target.value)}
                placeholder={isHindi ? 'जैसे: 2.5' : 'e.g. 2.5'}
                className="w-full bg-white dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1]"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                {isHindi
                  ? '1 हेक्टेयर ≈ 2.47 एकड़। छोटे व सीमांत किसानों की श्रेणी तय करने हेतु।'
                  : '1 Hectare ≈ 2.47 Acres. Determines Small/Marginal priority slabs.'}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {isHindi ? 'खेती का तरीका' : 'Farming Type'}{' '}
                <span className="text-slate-400 text-[10px]">
                  ({isHindi ? 'वैकल्पिक' : 'Optional'})
                </span>
              </label>
              <select
                value={profileDraft.farmingType}
                onChange={(e) => updateField('farmingType', e.target.value)}
                className="w-full bg-white dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1]"
              >
                <option value="">{isHindi ? '-- चुनें --' : '-- Select --'}</option>
                <option value="CONVENTIONAL">{isHindi ? 'पारंपरिक खेती' : 'Conventional'}</option>
                <option value="ORGANIC">{isHindi ? 'जैविक खेती (Organic)' : 'Organic Farming'}</option>
                <option value="NATURAL">{isHindi ? 'प्राकृतिक खेती (Natural)' : 'Natural Farming'}</option>
                <option value="MIXED">{isHindi ? 'मिश्रित खेती' : 'Mixed Farming'}</option>
              </select>
              <p className="text-[11px] text-slate-500 mt-1">
                {isHindi
                  ? 'जैविक (PKVY) और प्राकृतिक खेती (NMNF) योजनाओं की पहचान के लिए।'
                  : 'Matches PKVY (Organic) & NMNF (Natural Farming) schemes.'}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {isHindi ? 'मुख्य फसल' : 'Primary Crop'}{' '}
                <span className="text-slate-400 text-[10px]">
                  ({isHindi ? 'वैकल्पिक' : 'Optional'})
                </span>
              </label>
              <input
                type="text"
                value={profileDraft.primaryCrop}
                onChange={(e) => updateField('primaryCrop', e.target.value)}
                placeholder={isHindi ? 'जैसे: Wheat, Soybean, Paddy' : 'e.g. Wheat, Soybean, Paddy'}
                className="w-full bg-white dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {isHindi ? 'वर्तमान फसल मौसम (सीजन)' : 'Current Crop Season'}{' '}
                <span className="text-slate-400 text-[10px]">
                  ({isHindi ? 'वैकल्पिक' : 'Optional'})
                </span>
              </label>
              <select
                value={profileDraft.currentSeason}
                onChange={(e) => updateField('currentSeason', e.target.value)}
                className="w-full bg-white dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1]"
              >
                <option value="">{isHindi ? '-- चुनें --' : '-- Select --'}</option>
                <option value="KHARIF">{isHindi ? 'खरीफ (मानसून: जून–अक्टूबर)' : 'Kharif (Monsoon)'}</option>
                <option value="RABI">{isHindi ? 'रबी (सर्दियां: अक्टूबर–मार्च)' : 'Rabi (Winter)'}</option>
                <option value="ZAID">{isHindi ? 'जायद (गर्मी: मार्च–जून)' : 'Zaid (Summer)'}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {isHindi ? 'सिंचाई उपलब्धता' : 'Irrigation Availability'}{' '}
                <span className="text-slate-400 text-[10px]">
                  ({isHindi ? 'वैकल्पिक' : 'Optional'})
                </span>
              </label>
              <select
                value={profileDraft.irrigationSource}
                onChange={(e) => updateField('irrigationSource', e.target.value)}
                className="w-full bg-white dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1]"
              >
                <option value="">{isHindi ? '-- चुनें --' : '-- Select --'}</option>
                <option value="Borewell">{isHindi ? 'बोरवेल / ट्यूबवेल' : 'Borewell / Tubewell'}</option>
                <option value="Canal">{isHindi ? 'नहर (Canal)' : 'Canal'}</option>
                <option value="Open Well">{isHindi ? 'कुआं / तालाब' : 'Open Well / Pond'}</option>
                <option value="Rainfed">{isHindi ? 'वर्षा आधारित (असिंचित)' : 'Rainfed (No irrigation source)'}</option>
              </select>
              <p className="text-[11px] text-slate-500 mt-1">
                {isHindi
                  ? 'ड्रिप/स्प्रिंकलर (PDMC) और सोलर पंप (PM-KUSUM) के लिए जल स्रोत जरूरी है।'
                  : 'Micro-irrigation & Solar pump subsidies require a water source.'}
              </p>
            </div>
          </div>
        )}

        {/* STEP C: ADDITIONAL AGRICULTURAL ACTIVITIES */}
        {currentStep === 2 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  {isHindi ? 'बागवानी फसलें (फल, सब्जी, फूल, मसाले)' : 'Horticulture Crops'}{' '}
                  <span className="text-slate-400 text-[10px]">
                    ({isHindi ? 'वैकल्पिक' : 'Optional'})
                  </span>
                </label>
                <input
                  type="text"
                  value={profileDraft.horticultureCropsText}
                  onChange={(e) => updateField('horticultureCropsText', e.target.value)}
                  placeholder={isHindi ? 'जैसे: टमाटर, आम, प्याज' : 'e.g. Tomato, Mango, Onion'}
                  className="w-full bg-white dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1]"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  {isHindi
                    ? 'राष्ट्रीय बागवानी बोर्ड (MIDH-NHB) व पॉलीहाउस योजनाओं के लिए।'
                    : 'Unlocks MIDH / NHB horticulture & polyhouse subsidies.'}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  {isHindi ? 'मौजूदा कृषि यंत्र (यदि कोई हो)' : 'Agricultural Equipment Owned'}{' '}
                  <span className="text-slate-400 text-[10px]">
                    ({isHindi ? 'वैकल्पिक' : 'Optional'})
                  </span>
                </label>
                <input
                  type="text"
                  value={profileDraft.equipmentOwnedText}
                  onChange={(e) => updateField('equipmentOwnedText', e.target.value)}
                  placeholder={isHindi ? 'जैसे: Tractor, Rotavator' : 'e.g. Tractor, Rotavator'}
                  className="w-full bg-white dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1]"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  {isHindi
                    ? 'ट्रैक्टर-चालित यंत्रों पर अनुदान जांचने के लिए (खाली भी छोड़ सकते हैं)।'
                    : 'Optional reference for implement subsidies (e.g. MP e-Krishi Yantra).'}
                </p>
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
                {isHindi
                  ? 'संबद्ध कृषि व्यवसाय व समूह सदस्यता (हाँ / नहीं / पता नहीं चुनें):'
                  : 'Allied Activities & Group Membership (choose Yes, No, or Not sure):'}
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <TriStateSelect
                  label={
                    isHindi ? 'पशुपालन (गाय/भैंस/बकरी/मुर्गी)' : 'Livestock Rearing'
                  }
                  value={profileDraft.livestockOwnership}
                  onChange={(v) => updateField('livestockOwnership', v)}
                  unsetLabel={isHindi ? '-- पता नहीं / अनिश्चित --' : '-- Not sure / Unanswered --'}
                  yesLabel={isHindi ? 'हाँ, पशुपालन करते हैं' : 'Yes, Livestock Rearing'}
                  noLabel={isHindi ? 'नहीं' : 'No'}
                />

                <TriStateSelect
                  label={isHindi ? 'डेयरी / दुग्ध उत्पादन' : 'Dairy Farming'}
                  value={profileDraft.dairyActivity}
                  onChange={(v) => updateField('dairyActivity', v)}
                  unsetLabel={isHindi ? '-- पता नहीं / अनिश्चित --' : '-- Not sure / Unanswered --'}
                  yesLabel={isHindi ? 'हाँ, डेयरी व्यवसाय है' : 'Yes, Dairy Farming'}
                  noLabel={isHindi ? 'नहीं' : 'No'}
                />

                <TriStateSelect
                  label={isHindi ? 'मत्स्य पालन (तालाब/जलीय कृषि)' : 'Fisheries / Aquaculture'}
                  value={profileDraft.fisheriesActivity}
                  onChange={(v) => updateField('fisheriesActivity', v)}
                  unsetLabel={isHindi ? '-- पता नहीं / अनिश्चित --' : '-- Not sure / Unanswered --'}
                  yesLabel={isHindi ? 'हाँ, मत्स्य पालन करते हैं' : 'Yes, Fisheries / Aquaculture'}
                  noLabel={isHindi ? 'नहीं' : 'No'}
                />

                <TriStateSelect
                  label={isHindi ? 'FPO / सहकारी समिति सदस्य' : 'FPO / Cooperative Member'}
                  value={profileDraft.fpoMembership}
                  onChange={(v) => updateField('fpoMembership', v)}
                  unsetLabel={isHindi ? '-- पता नहीं / अनिश्चित --' : '-- Not sure / Unanswered --'}
                  yesLabel={isHindi ? 'हाँ, FPO सदस्य हैं' : 'Yes, FPO / Cooperative Member'}
                  noLabel={isHindi ? 'नहीं' : 'No'}
                />
              </div>
              <p className="text-[11px] text-slate-500 mt-2">
                {isHindi
                  ? 'FPO (किसान उत्पादक संगठन) किसानों का पंजीकृत समूह होता है जिसे भंडारण, मशीनरी बैंक और इक्विटी अनुदान मिलता है।'
                  : 'FPO = Farmer Producer Organization eligible for group grants & farm machinery banks.'}
              </p>
            </div>
          </div>
        )}

        {/* STEP D: SCHEME-SPECIFIC & EXCLUSION CHECKS */}
        {currentStep === 3 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <TriStateSelect
                label={
                  isHindi
                    ? 'सक्रिय बैंक खाता है? (खाता संख्या दर्ज न करें)'
                    : 'Active Bank Account for DBT? (Do not enter account number)'
                }
                hint={
                  isHindi
                    ? 'DBT का अर्थ सरकारी सहायता सीधे बैंक खाते में आना है।'
                    : 'DBT transfers government benefits directly to your bank account.'
                }
                value={profileDraft.hasBankAccount}
                onChange={(v) => updateField('hasBankAccount', v)}
                unsetLabel={isHindi ? '-- पुष्टि नहीं की गई --' : '-- Not Specified --'}
                yesLabel={isHindi ? 'हाँ, सक्रिय बैंक खाता है' : 'Yes, Active Bank Account'}
                noLabel={isHindi ? 'नहीं है' : 'No'}
              />

              <TriStateSelect
                label={isHindi ? 'क्या PM-KISAN में पंजीकृत हैं?' : 'Registered in PM-KISAN?'}
                hint={
                  isHindi
                    ? 'म.प्र. मुख्यमंत्री किसान कल्याण योजना आदि राज्य टॉप-अप हेतु।'
                    : 'Needed for state top-ups such as MP Mukhyamantri Kisan Kalyan.'
                }
                value={profileDraft.pmKisanRegistered}
                onChange={(v) => updateField('pmKisanRegistered', v)}
                unsetLabel={isHindi ? '-- पुष्टि नहीं की गई --' : '-- Not Specified --'}
                yesLabel={isHindi ? 'हाँ, पंजीकृत हैं' : 'Yes, Registered'}
                noLabel={isHindi ? 'नहीं' : 'No'}
              />

              <TriStateSelect
                label={isHindi ? 'मृदा स्वास्थ्य कार्ड (SHC) उपलब्ध है?' : 'Soil Health Card Available?'}
                value={profileDraft.soilHealthCardAvailable}
                onChange={(v) => updateField('soilHealthCardAvailable', v)}
                unsetLabel={isHindi ? '-- वैकल्पिक --' : '-- Optional --'}
                yesLabel={isHindi ? 'हाँ' : 'Yes'}
                noLabel={isHindi ? 'नहीं' : 'No'}
              />

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  {isHindi ? 'केसीसी (KCC) की वर्तमान स्थिति' : 'Kisan Credit Card (KCC) Status'}
                </label>
                <select
                  value={profileDraft.kccStatus}
                  onChange={(e) => updateField('kccStatus', e.target.value)}
                  className="w-full bg-white dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1]"
                >
                  <option value="">{isHindi ? '-- वैकल्पिक --' : '-- Optional --'}</option>
                  <option value="ACTIVE">{isHindi ? 'सक्रिय केसीसी है' : 'Active KCC'}</option>
                  <option value="NONE">{isHindi ? 'केसीसी नहीं है' : 'No KCC'}</option>
                  <option value="APPLIED">{isHindi ? 'आवेदन किया है' : 'Applied'}</option>
                </select>
              </div>

              <TriStateSelect
                label={isHindi ? 'खेत पर ग्रिड बिजली कनेक्शन है?' : 'Grid Electricity Connection on Farm?'}
                hint={
                  isHindi
                    ? 'पीएम-कुसुम ऑफ-ग्रिड (घटक B) और ग्रिड सौरीकरण (घटक C) चुनने में मदद करता है।'
                    : 'Helps distinguish PM-KUSUM off-grid (Comp B) vs grid solarisation (Comp C).'
                }
                value={profileDraft.hasElectricityConnection}
                onChange={(v) => updateField('hasElectricityConnection', v)}
                unsetLabel={isHindi ? '-- पुष्टि नहीं की गई --' : '-- Not Specified --'}
                yesLabel={isHindi ? 'हाँ, बिजली कनेक्शन है' : 'Yes'}
                noLabel={isHindi ? 'नहीं (ऑफ-ग्रिड)' : 'No (Off-grid)'}
              />

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  {isHindi ? 'सामाजिक श्रेणी (सब्सिडी दर हेतु)' : 'Social Category (Subsidy Slabs)'}
                </label>
                <select
                  value={profileDraft.socialCategory}
                  onChange={(e) => updateField('socialCategory', e.target.value)}
                  className="w-full bg-white dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F3F7F1]"
                >
                  <option value="">{isHindi ? '-- वैकल्पिक --' : '-- Optional --'}</option>
                  <option value="GENERAL">General</option>
                  <option value="OBC">OBC</option>
                  <option value="SC">SC</option>
                  <option value="ST">ST</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
            </div>

            {/* Statutory Exclusion & Cut-Off Section */}
            <div className="pt-3 border-t border-slate-200/70 dark:border-[#34483A] space-y-3">
              <div className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <i className="ri-scales-3-line text-[#d97736]"></i>
                <span>
                  {isHindi
                    ? 'आधिकारिक अपवाद एवं तिथि जांच (पीएम-किसान, मानधन व राज्य योजनाएं)'
                    : 'Official Exclusions & Land Record Cut-off Checks (PM-KISAN / PM-KMY)'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <TriStateSelect
                  label={isHindi ? 'क्या आप पिछले वर्ष आयकर दाता रहे हैं?' : 'Paid Income Tax Last Year?'}
                  value={profileDraft.isIncomeTaxPayer}
                  onChange={(v) => updateField('isIncomeTaxPayer', v)}
                  unsetLabel={isHindi ? '-- पुष्टि नहीं की गई --' : '-- Not Specified --'}
                  yesLabel={isHindi ? 'हाँ (आयकर दाता)' : 'Yes (Tax Payer)'}
                  noLabel={isHindi ? 'नहीं (आयकर दाता नहीं)' : 'No'}
                />

                <TriStateSelect
                  label={
                    isHindi
                      ? 'सरकारी/PSU कर्मचारी, ₹10k+ पेंशन या जनप्रतिनिधि?'
                      : 'Govt/PSU Employee, ≥₹10k Pensioner, MP/MLA or Doctor/CA?'
                  }
                  hint={
                    isHindi
                      ? 'चतुर्थ श्रेणी / MTS कर्मचारी इस अपवाद से मुक्त हैं।'
                      : 'Group D / MTS staff are exempt from this exclusion.'
                  }
                  value={profileDraft.isGovtOrExcludedCategory}
                  onChange={(v) => updateField('isGovtOrExcludedCategory', v)}
                  unsetLabel={isHindi ? '-- पुष्टि नहीं की गई --' : '-- Not Specified --'}
                  yesLabel={isHindi ? 'हाँ (अपवाद श्रेणी में)' : 'Yes (Excluded Category)'}
                  noLabel={isHindi ? 'नहीं (लागू नहीं)' : 'No'}
                />

                <TriStateSelect
                  label={isHindi ? 'NPS / EPFO / ESIC / PM-SYM सदस्य हैं?' : 'Covered by NPS / EPFO / ESIC / PM-SYM?'}
                  hint={
                    isHindi
                      ? 'केवल पीएम किसान मानधन पेंशन योजना (PM-KMY) के लिए।'
                      : 'Relevant for PM-KMY old-age farmer pension exclusion.'
                  }
                  value={profileDraft.hasSocialSecurityCoverage}
                  onChange={(v) => updateField('hasSocialSecurityCoverage', v)}
                  unsetLabel={isHindi ? '-- पुष्टि नहीं की गई --' : '-- Not Specified --'}
                  yesLabel={isHindi ? 'हाँ' : 'Yes'}
                  noLabel={isHindi ? 'नहीं' : 'No'}
                />

                <TriStateSelect
                  label={
                    isHindi
                      ? 'क्या भूमि 01.02.2019 से पूर्व स्वामित्व या विरासत में है?'
                      : 'Land Held ≤ 01.02.2019 (or Inherited)?'
                  }
                  hint={
                    isHindi
                      ? 'PM-KISAN नियम: 01.02.2019 के बाद खरीदी नई भूमि (विरासत छोड़कर) 5 वर्ष तक अपात्र।'
                      : 'PM-KISAN statutory cut-off: post-Feb 2019 non-inherited purchases barred 5 yrs.'
                  }
                  value={profileDraft.landHeldBeforeFeb2019OrInherited}
                  onChange={(v) => updateField('landHeldBeforeFeb2019OrInherited', v)}
                  unsetLabel={isHindi ? '-- पुष्टि नहीं की गई --' : '-- Not Specified --'}
                  yesLabel={isHindi ? 'हाँ (पात्र स्वामित्व)' : 'Yes'}
                  noLabel={isHindi ? 'नहीं (बाद में क्रय)' : 'No (Bought After Cutoff)'}
                />

                <TriStateSelect
                  label={
                    isHindi
                      ? 'क्या भूमि 01.08.2019 के राज्य अभिलेखों में दर्ज है?'
                      : 'Land Recorded As On 01.08.2019 (PM-KMY)?'
                  }
                  value={profileDraft.landHeldBeforeAug2019}
                  onChange={(v) => updateField('landHeldBeforeAug2019', v)}
                  unsetLabel={isHindi ? '-- पुष्टि नहीं की गई --' : '-- Not Specified --'}
                  yesLabel={isHindi ? 'हाँ' : 'Yes'}
                  noLabel={isHindi ? 'नहीं' : 'No'}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Validation Error Banner */}
      {validationError && (
        <div
          role="alert"
          className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 px-4 py-3 text-xs font-semibold text-rose-900 dark:text-rose-200 flex items-center gap-2"
        >
          <i className="ri-error-warning-line text-base shrink-0"></i>
          <span>{validationError}</span>
        </div>
      )}

      {/* Footer Navigation & Submit Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={currentStep === 0}
            onClick={() => setCurrentStep((s) => Math.max(0, s - 1))}
            className="px-4 py-2 rounded-full text-xs font-semibold border border-slate-200 dark:border-[#34483A] text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 transition inline-flex items-center gap-1"
          >
            <i className="ri-arrow-left-line"></i>
            <span>{isHindi ? 'पिछला चरण' : 'Previous'}</span>
          </button>

          {currentStep < WIZARD_STEPS.length - 1 && (
            <button
              type="button"
              onClick={() => setCurrentStep((s) => Math.min(WIZARD_STEPS.length - 1, s + 1))}
              className="px-4 py-2 rounded-full text-xs font-semibold bg-[#e6f3ee] dark:bg-emerald-950/60 text-[#143d35] dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 transition inline-flex items-center gap-1"
            >
              <span>{isHindi ? 'अगला चरण' : 'Next Step'}</span>
              <i className="ri-arrow-right-line"></i>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 ml-auto">
          {onResetProfile && (
            <button
              type="button"
              onClick={onResetProfile}
              className="px-3.5 py-2 rounded-full text-xs font-semibold text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
            >
              {isHindi ? 'प्रोफाइल रीसेट करें' : 'Reset Profile'}
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            {isHindi ? 'रद्द करें' : 'Cancel'}
          </button>

          <button
            type="submit"
            disabled={savingProfile}
            className="bg-[#143d35] hover:bg-[#0f3029] text-white px-5 py-2.5 rounded-full text-xs font-bold shadow-xs transition inline-flex items-center gap-1.5"
          >
            <i className="ri-check-double-line"></i>
            <span>
              {savingProfile
                ? isHindi
                  ? 'पात्रता जांच रहे हैं...'
                  : 'Evaluating...'
                : isHindi
                ? 'सहेजें और पात्रता जांचें'
                : 'Save & Check Eligibility'}
            </span>
          </button>
        </div>
      </div>
    </form>
  );
}
