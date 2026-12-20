import React from 'react';
import { partitionRiskAdvisories } from './weatherUtils';

const LEVEL_STYLES = {
  SEVERE: {
    card: 'border-rose-300 dark:border-rose-800 bg-rose-50/90 dark:bg-rose-950/30',
    badge: 'bg-rose-600 text-white',
    labelHi: 'गंभीर (SEVERE)',
    labelEn: 'SEVERE',
    icon: 'ri-alarm-warning-fill text-rose-600 dark:text-rose-400',
  },
  WARNING: {
    card: 'border-amber-300 dark:border-amber-800 bg-amber-50/90 dark:bg-amber-950/30',
    badge: 'bg-amber-600 text-white',
    labelHi: 'चेतावनी (WARNING)',
    labelEn: 'WARNING',
    icon: 'ri-alert-fill text-amber-600 dark:text-amber-400',
  },
  WATCH: {
    card: 'border-sky-300 dark:border-sky-800 bg-sky-50/80 dark:bg-sky-950/25',
    badge: 'bg-sky-600 text-white',
    labelHi: 'निगरानी (WATCH)',
    labelEn: 'WATCH',
    icon: 'ri-eye-line text-sky-600 dark:text-sky-400',
  },
  INSUFFICIENT_DATA: {
    card: 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#17251D]',
    badge: 'bg-slate-600 text-white',
    labelHi: 'डेटा अपर्याप्त',
    labelEn: 'INSUFFICIENT DATA',
    icon: 'ri-question-line text-slate-500 dark:text-slate-400',
  },
  LOW: {
    card: 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/20',
    badge: 'bg-emerald-700 text-white',
    labelHi: 'कम जोखिम (LOW)',
    labelEn: 'LOW',
    icon: 'ri-shield-check-fill text-emerald-600 dark:text-emerald-400',
  },
};

const CATEGORY_ICONS = {
  HEAT_RISK: 'ri-sun-line',
  HEAVY_RAIN_RISK: 'ri-heavy-showers-line',
  DRY_SPELL_RISK: 'ri-contrast-drop-line',
  STRONG_WIND_RISK: 'ri-windy-line',
  COLD_RISK: 'ri-snowy-line',
  CURRENT_OPERATIONS: 'ri-flashlight-line',
  GENERAL_MONITORING: 'ri-compass-3-line',
};

const GROWTH_STAGE_OPTIONS = [
  { value: '', labelHi: 'उपलब्ध नहीं (सामान्य सलाह)', labelEn: 'Not specified (General guidance)' },
  { value: 'SEEDLING', labelHi: 'अंकुरण / नर्सरी अवस्था', labelEn: 'Seedling / Nursery' },
  { value: 'VEGETATIVE', labelHi: 'वानस्पतिक बढ़वार', labelEn: 'Vegetative Growth' },
  { value: 'FLOWERING', labelHi: 'फूल व परागण अवस्था', labelEn: 'Flowering / Pollination' },
  { value: 'GRAIN_FILLING', labelHi: 'दाना / फली भराव', labelEn: 'Grain / Pod Filling' },
  { value: 'MATURITY', labelHi: 'फसल पकने की अवस्था', labelEn: 'Physiological Maturity' },
  { value: 'HARVEST_READY', labelHi: 'कटाई तैयार / कटी फसल', labelEn: 'Harvest-Ready / Cut Crop' },
];

const BASIS_LABELS = {
  CURRENT_OBSERVATION: {
    hi: 'वर्तमान मौसम आधारित',
    en: 'Observed Current Weather',
    cls: 'bg-sky-100 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300',
  },
  FORECAST_RISK: {
    hi: 'पूर्वानुमान आधारित',
    en: 'Forecast-Based Risk',
    cls: 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300',
  },
  COMBINED_CURRENT_AND_FORECAST: {
    hi: 'वर्तमान + पूर्वानुमान',
    en: 'Observed & Forecast',
    cls: 'bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300',
  },
  DATA_GAP_NOTICE: {
    hi: 'खेत जांच आवश्यक',
    en: 'On-Farm Check Needed',
    cls: 'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300',
  },
};

function formatLastUpdated(iso, lang) {
  if (!iso) return lang === 'hi' ? 'उपलब्ध नहीं' : 'Unavailable';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function FivePartGuidanceCard({ item, lang, isPriority = false }) {
  const isHi = lang === 'hi';
  const style = LEVEL_STYLES[item.urgency] || LEVEL_STYLES.LOW;
  const catIcon = CATEGORY_ICONS[item.category] || 'ri-shield-check-line';
  const basisMeta = BASIS_LABELS[item.observationBasis] || BASIS_LABELS.FORECAST_RISK;

  return (
    <article
      data-testid={isPriority ? 'priority-guidance-card' : `guidance-item-${item.id}`}
      className={`rounded-2xl border p-4 space-y-3 ${
        isPriority
          ? 'border-2 border-emerald-500 dark:border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/35 shadow-xs'
          : `${style.card}`
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {isPriority && (
              <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-700 text-white">
                {isHi ? 'सबसे ज़रूरी कदम' : 'PRIORITY ACTION'}
              </span>
            )}
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${basisMeta.cls}`}>
              {isHi ? basisMeta.hi : basisMeta.en}
            </span>
          </div>
          <h5 className="font-bold text-sm sm:text-base text-slate-900 dark:text-[#F3F7F1] flex items-center gap-1.5">
            <i className={`${catIcon} text-lg shrink-0 text-slate-700 dark:text-slate-200`}></i>
            <span>{isHi ? item.titleHi : item.titleEn}</span>
          </h5>
        </div>

        <span
          className={`shrink-0 text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full ${style.badge}`}
        >
          {isHi ? style.labelHi : style.labelEn}
        </span>
      </div>

      {/* Explicit 5-Part Breakdown (A: Observation, B: Threat, C: Action, D: Benefit, E: Timing) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-xl bg-white/85 dark:bg-[#17251D]/90 p-2.5 border border-black/5 dark:border-white/5 space-y-1">
          <div className="font-bold text-[11px] text-sky-800 dark:text-sky-300">
            {isHi ? 'A. मौसम स्थिति' : 'A. Weather Observation'}
          </div>
          <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
            {isHi ? item.weatherObservationHi : item.weatherObservationEn}
          </p>
        </div>

        <div className="rounded-xl bg-white/85 dark:bg-[#17251D]/90 p-2.5 border border-black/5 dark:border-white/5 space-y-1">
          <div className="font-bold text-[11px] text-rose-800 dark:text-rose-300">
            {isHi ? 'B. संभावित कृषि खतरा' : 'B. Possible Agricultural Threat'}
          </div>
          <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
            {isHi ? item.possibleThreatHi : item.possibleThreatEn}
          </p>
        </div>

        <div className="sm:col-span-2 rounded-xl bg-white/95 dark:bg-[#17251D] p-3 border border-emerald-300/70 dark:border-emerald-800/60 space-y-1">
          <div className="font-bold text-[11px] text-emerald-800 dark:text-emerald-300">
            {isHi ? 'C. आपको क्या करना चाहिए' : 'C. Recommended Action'}
          </div>
          <p className="text-slate-900 dark:text-[#F3F7F1] font-medium leading-relaxed">
            {isHi ? item.recommendedActionHi : item.recommendedActionEn}
          </p>
        </div>

        <div className="rounded-xl bg-white/85 dark:bg-[#17251D]/90 p-2.5 border border-black/5 dark:border-white/5 space-y-1">
          <div className="font-bold text-[11px] text-teal-800 dark:text-teal-300">
            {isHi ? 'D. संभावित लाभ' : 'D. Expected Benefit'}
          </div>
          <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
            {isHi ? item.expectedBenefitHi : item.expectedBenefitEn}
          </p>
        </div>

        <div className="rounded-xl bg-white/85 dark:bg-[#17251D]/90 p-2.5 border border-black/5 dark:border-white/5 space-y-1">
          <div className="font-bold text-[11px] text-amber-800 dark:text-amber-300">
            {isHi ? 'E. सही समय' : 'E. Timing'}
          </div>
          <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
            {isHi ? item.timingHi : item.timingEn}
          </p>
        </div>
      </div>

      {(item.cropContextAppliedHi || item.cropContextAppliedEn) && (
        <div className="text-[11px] text-slate-600 dark:text-[#B6C5B8] flex items-center gap-1.5 pt-0.5">
          <i className="ri-plant-line text-emerald-600 dark:text-emerald-400 shrink-0"></i>
          <span>{isHi ? item.cropContextAppliedHi : item.cropContextAppliedEn}</span>
        </div>
      )}
    </article>
  );
}

export default function FarmerSafetyAdvisories({
  advisories = [],
  weatherGuidance = null,
  officialDisasterAlerts = null,
  lang = 'hi',
  isStale = false,
  ageHours = null,
  cropsList = [],
  selectedCrop = '',
  onSelectCrop,
  selectedGrowthStage = '',
  onSelectGrowthStage,
  farmerIrrigationNote = null,
}) {
  const isHi = lang === 'hi';

  if (!Array.isArray(advisories) || advisories.length === 0) {
    return null;
  }

  const currentSit = weatherGuidance?.currentSituation;
  const cropCtx = weatherGuidance?.cropContext;
  const priorityAction = weatherGuidance?.mostRelevantImmediateAction;
  const doNowList = weatherGuidance?.doNow || [];
  const beforeList = weatherGuidance?.beforeEvent || [];
  const duringList = weatherGuidance?.duringEvent || [];
  const afterList = weatherGuidance?.afterEvent || [];
  const missingChecks = isHi
    ? weatherGuidance?.missingDataChecksHi || []
    : weatherGuidance?.missingDataChecksEn || [];

  const additionalDoNow = priorityAction
    ? doNowList.filter((item) => item.id !== priorityAction.id)
    : doNowList;

  const { meaningfulRisks, lowRisks } = partitionRiskAdvisories(advisories);
  const hasBefore = Boolean(weatherGuidance && beforeList.length > 0);
  const hasDuring = Boolean(weatherGuidance && duringList.length > 0);
  const hasAfter = Boolean(weatherGuidance && afterList.length > 0);
  const duringStepNum = 4 + (hasBefore ? 1 : 0);
  const afterStepNum = duringStepNum + (hasDuring ? 1 : 0);

  const updatedIso = weatherGuidance?.generatedAt || advisories[0]?.lastUpdated;

  const currentStatusBadge = (() => {
    if (!currentSit) return null;
    if (currentSit.status === 'STALE_NOT_CURRENT') {
      return {
        text: isHi ? 'पुराना डेटा — अभी का मौसम न मानें' : 'Stale Snapshot — Not Current',
        cls: 'bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-700',
      };
    }
    if (currentSit.status === 'LIVE_OBSERVED') {
      return {
        text: isHi ? 'ताज़ा देखा गया मौसम' : 'Live Observed Weather',
        cls: 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700',
      };
    }
    if (currentSit.status === 'CACHED_RECENT') {
      return {
        text: isHi ? 'ताज़ा सुरक्षित अवलोकन' : 'Recent Cached Observation',
        cls: 'bg-sky-100 dark:bg-sky-950/70 text-sky-800 dark:text-sky-300 border-sky-300 dark:border-sky-700',
      };
    }
    return {
      text: isHi ? 'तात्कालिक स्नैपशॉट अनुपलब्ध' : 'Current Snapshot Unavailable',
      cls: 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700',
    };
  })();

  return (
    <section
      data-testid="farmer-weather-safety-section"
      className="bg-white dark:bg-[#1E3025] rounded-3xl border-2 border-[#b7dfc5] dark:border-[#34483A] p-4 sm:p-7 shadow-xs space-y-6"
    >
      {/* Main Section Title + Read-Only Crop & Stage Context */}
      <div className="flex flex-col gap-4 pb-4 border-b border-slate-100 dark:border-[#34483A]">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
              <i className="ri-shield-user-line"></i>
              {isHi
                ? 'मौसम आधारित खेती सलाह • आपदा तैयारी'
                : 'Weather-Based Farming Guidance • Preparedness'}
            </div>
            <h3 className="text-lg sm:text-2xl font-extrabold text-slate-900 dark:text-[#F3F7F1]">
              {isHi ? 'मौसम आधारित खेती सलाह' : 'Weather-Based Farming Guidance'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-[#B6C5B8] leading-relaxed max-w-3xl">
              {isHi
                ? 'यह सलाह वर्तमान मौसम और पूर्वानुमान के आधार पर बताती है कि अभी क्या हो रहा है, संभावित खतरा क्या है और घटना से पहले, दौरान व बाद में क्या कदम उठाएं।'
                : 'Action-oriented guidance explaining observed conditions, potential farm risks, immediate priority steps, and before/during/after preparedness actions.'}
            </p>
          </div>

          <div className="text-[11px] text-slate-600 dark:text-[#B6C5B8] bg-slate-50 dark:bg-[#17251D] border border-slate-200 dark:border-[#34483A] rounded-2xl px-3.5 py-2.5 shrink-0 space-y-0.5">
            <div>
              <span className="font-bold text-slate-800 dark:text-slate-200">
                {isHi ? 'स्रोत: ' : 'Source: '}
              </span>
              Open-Meteo.com ({isHi ? 'आंतरिक कृषि सेतु नियम' : 'Internal Rules'})
            </div>
            <div>
              <span className="font-bold text-slate-800 dark:text-slate-200">
                {isHi ? 'अंतिम अपडेट: ' : 'Last Updated: '}
              </span>
              {formatLastUpdated(updatedIso, lang)}
              {isStale ? (isHi ? ' (पुराना)' : ' (Stale)') : ''}
            </div>
          </div>
        </div>

        {/* Optional Crop, Growth Stage & Irrigation Read-Only Selectors */}
        <div className="flex flex-wrap items-center gap-3">
          {typeof onSelectCrop === 'function' && (
            <div className="flex items-center gap-2">
              <label
                htmlFor="safety-crop-select"
                className="text-xs font-semibold text-slate-600 dark:text-[#B6C5B8] whitespace-nowrap"
              >
                {isHi ? 'मेरी फसल (ऐच्छिक):' : 'My Crop (Optional):'}
              </label>
              <select
                id="safety-crop-select"
                value={selectedCrop}
                onChange={(e) => onSelectCrop(e.target.value)}
                className="bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-xl px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                <option value="">{isHi ? 'सामान्य खेत सलाह' : 'General Field Guidance'}</option>
                {cropsList.map((c) => (
                  <option key={c._id || c.name} value={c.name}>
                    {isHi && c.localName ? `${c.localName} (${c.name})` : c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {typeof onSelectGrowthStage === 'function' && (
            <div className="flex items-center gap-2">
              <label
                htmlFor="safety-stage-select"
                className="text-xs font-semibold text-slate-600 dark:text-[#B6C5B8] whitespace-nowrap"
              >
                {isHi ? 'फसल अवस्था (ऐच्छिक):' : 'Growth Stage (Optional):'}
              </label>
              <select
                id="safety-stage-select"
                value={selectedGrowthStage}
                onChange={(e) => onSelectGrowthStage(e.target.value)}
                className="bg-slate-50 dark:bg-[#17251D] border border-slate-300 dark:border-[#34483A] rounded-xl px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-[#F3F7F1] focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {GROWTH_STAGE_OPTIONS.map((opt) => (
                  <option key={opt.value || 'none'} value={opt.value}>
                    {isHi ? opt.labelHi : opt.labelEn}
                  </option>
                ))}
              </select>
            </div>
          )}

          {farmerIrrigationNote && (
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-[#17251D] text-slate-700 dark:text-[#B6C5B8] border border-slate-200 dark:border-[#34483A]">
              <i className="ri-water-flash-line text-sky-600 mr-1"></i>
              {farmerIrrigationNote}
            </span>
          )}
        </div>

        {/* Honest Crop & Growth Stage Provenance Disclosure */}
        {cropCtx && (
          <div
            data-testid="crop-context-disclosure"
            className="rounded-xl bg-slate-50 dark:bg-[#17251D] border border-slate-200/80 dark:border-[#34483A] px-3.5 py-2.5 text-xs text-slate-700 dark:text-slate-300 space-y-1.5"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              {cropCtx.cropSource === 'VERIFIED_DATABASE' && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  {isHi ? 'डेटाबेस सत्यापित फसल सीमा' : 'DB-Verified Crop Reference'}
                </span>
              )}
              {cropCtx.cropSource === 'FARMER_SELECTED_UNVERIFIED' && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                  {isHi ? 'किसान चयन (डेटाबेस में असत्यापित)' : 'Farmer-Selected Crop (Unverified in DB)'}
                </span>
              )}
              {cropCtx.growthStageSource === 'FARMER_SELECTED' && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-100 dark:bg-sky-950/70 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                  {isHi ? 'किसान-चयनित अवस्था (प्रणाली-सत्यापित नहीं)' : 'Farmer-Selected Stage (Not System-Verified)'}
                </span>
              )}
            </div>
            <div className="flex items-start gap-2">
              <i className="ri-information-line text-emerald-600 dark:text-emerald-400 text-sm shrink-0 mt-0.5"></i>
              <span>{isHi ? cropCtx.disclosureHi : cropCtx.disclosureEn}</span>
            </div>
          </div>
        )}
      </div>

      {/* Stale Freshness Alert Banner */}
      {isStale && (
        <div
          data-testid="safety-stale-warning"
          className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-xs text-amber-950 dark:text-amber-200 flex items-start gap-2.5"
        >
          <i className="ri-time-line text-lg text-amber-600 dark:text-amber-400 shrink-0"></i>
          <span>
            {isHi
              ? `चेतावनी: यह मार्गदर्शन पुराने कैश मौसम डेटा (${ageHours ?? '?'} घंटे पहले) से बना है। इसे अभी का ताज़ा मौसम न मानें — बड़ा निर्णय लेने से पहले खेत की स्थिति देखें।`
              : `Warning: Guidance is built from stale cached weather (${ageHours ?? '?'}h old). Never treat stale data as current — verify field conditions directly.`}
          </span>
        </div>
      )}

      {/* 1. CURRENT WEATHER SITUATION */}
      {currentSit && (
        <div
          data-testid="guidance-current-situation"
          className="rounded-2xl border border-sky-200 dark:border-[#34483A] bg-sky-50/50 dark:bg-[#17251D] p-4 sm:p-5 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-[#F3F7F1] flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-sky-600 text-white text-xs font-bold inline-flex items-center justify-center">
                1
              </span>
              {isHi ? 'मौजूदा मौसम की स्थिति' : 'Current Weather Situation'}
            </h4>
            {currentStatusBadge && (
              <span className={`text-[10.5px] font-bold px-2.5 py-0.5 rounded-full border ${currentStatusBadge.cls}`}>
                {currentStatusBadge.text}
              </span>
            )}
          </div>

          <p className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 leading-relaxed">
            {isHi ? currentSit.summaryHi : currentSit.summaryEn}
          </p>

          <p className="text-[11px] text-slate-500 dark:text-[#B6C5B8]">
            {isHi ? currentSit.dataConditionHi : currentSit.dataConditionEn}
          </p>

          <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-1 list-disc pl-5">
            {(isHi ? currentSit.operationalChecksHi : currentSit.operationalChecksEn).map((chk, i) => (
              <li key={i}>{chk}</li>
            ))}
          </ul>
        </div>
      )}

      {/* 2. POSSIBLE FARMING RISKS (Show ONLY meaningful elevated or insufficient-data cards; omit unnecessary LOW cards) */}
      <div data-testid="guidance-possible-risks" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-[#F3F7F1] flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-amber-600 text-white text-xs font-bold inline-flex items-center justify-center">
              2
            </span>
            {isHi ? 'संभावित कृषि जोखिम (पूर्वानुमान आधारित)' : 'Possible Farming Risks (Forecast-Based)'}
          </h4>
          <span className="text-[10.5px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-[#17251D] text-slate-600 dark:text-[#B6C5B8]">
            {isHi ? 'आंतरिक सीमाएं • आधिकारिक IMD नहीं' : 'Internal Screening Rules • Not Official IMD'}
          </span>
        </div>

        {meaningfulRisks.length === 0 ? (
          <div
            data-testid="no-major-weather-risk"
            className="rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/20 p-4 sm:p-5 flex items-start gap-3"
          >
            <i className="ri-shield-check-fill text-2xl text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"></i>
            <div className="space-y-1">
              <div className="font-bold text-sm text-emerald-950 dark:text-emerald-200">
                {isHi
                  ? 'उपलब्ध पूर्वानुमान में कृषि के लिए कोई बड़ा मौसमी जोखिम नहीं पाया गया है'
                  : 'No major weather-related agricultural risk detected in the available forecast'}
              </div>
              <p className="text-xs text-emerald-900/80 dark:text-emerald-300/90 leading-relaxed">
                {isHi
                  ? 'तेज़ गर्मी, भारी बारिश, लगातार सूखा दौर और तेज़ हवा सभी सामान्य सीमा के भीतर रहे। अनावश्यक सामान्य कार्ड नहीं दिखाए गए हैं।'
                  : 'Checked Heat, Heavy Rainfall, Dry Spell, and Strong Wind — all stayed within mild thresholds. Unnecessary generic risk cards are omitted.'}
              </p>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4" data-testid="farmer-safety-cards">
              {meaningfulRisks.map((card) => {
                const style = LEVEL_STYLES[card.riskLevel] || LEVEL_STYLES.INSUFFICIENT_DATA;
                const catIcon = CATEGORY_ICONS[card.id] || 'ri-shield-line';
                const title = isHi ? card.titleHi : card.titleEn;
                const windowText = isHi ? card.expectedWindowHi : card.expectedWindowEn;
                const evidenceText = isHi ? card.weatherEvidenceHi : card.weatherEvidenceEn;
                const impactText = isHi ? card.agriculturalImpactHi : card.agriculturalImpactEn;
                const doList = isHi ? card.doActionsHi : card.doActionsEn;
                const avoidList = isHi ? card.avoidActionsHi : card.avoidActionsEn;
                const cropNote = isHi ? card.cropContextNoteHi : card.cropContextNoteEn;

                return (
                  <article
                    key={card.id}
                    data-testid={`safety-card-${card.id}`}
                    className={`rounded-2xl border p-4 sm:p-5 flex flex-col justify-between space-y-3 ${style.card}`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <h5 className="font-bold text-sm sm:text-base text-slate-900 dark:text-[#F3F7F1] flex items-center gap-2">
                          <i className={`${catIcon} text-lg shrink-0 text-slate-700 dark:text-slate-200`}></i>
                          <span>{title}</span>
                        </h5>
                        <span
                          data-testid={`risk-level-${card.id}`}
                          className={`shrink-0 text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full ${style.badge}`}
                        >
                          {isHi ? style.labelHi : style.labelEn}
                        </span>
                      </div>

                      <div className="text-xs space-y-1 text-slate-800 dark:text-slate-200 bg-white/75 dark:bg-[#17251D]/80 rounded-xl p-3 border border-black/5 dark:border-white/5">
                        <div>
                          <span className="font-bold">{isHi ? 'कब: ' : 'When: '}</span>
                          <span>{windowText}</span>
                        </div>
                        <div>
                          <span className="font-bold">{isHi ? 'मौसम प्रमाण: ' : 'Weather Evidence: '}</span>
                          <span>{evidenceText}</span>
                        </div>
                      </div>

                      <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        <span className="font-bold text-slate-900 dark:text-[#F3F7F1]">
                          {isHi ? 'खेती पर संभावित खतरा: ' : 'Possible Agricultural Threat: '}
                        </span>
                        {impactText}
                      </p>

                      {cropNote && (
                        <p className="text-[11.5px] leading-relaxed bg-emerald-100/70 dark:bg-emerald-950/50 text-emerald-950 dark:text-emerald-200 rounded-xl px-3 py-2 border border-emerald-200 dark:border-emerald-800">
                          <i className="ri-plant-line mr-1"></i>
                          {cropNote}
                        </p>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                        <div className="rounded-xl bg-white/80 dark:bg-[#17251D]/85 p-2.5 border border-emerald-200/70 dark:border-emerald-900/50">
                          <div className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 mb-1 flex items-center gap-1">
                            <i className="ri-checkbox-circle-line"></i>
                            {isHi ? 'क्या करें' : 'What To Do'}
                          </div>
                          <ul className="space-y-1 text-[11.5px] text-slate-700 dark:text-slate-300 list-disc pl-4">
                            {doList?.map((item, idx) => (
                              <li key={idx}>{item}</li>
                            ))}
                          </ul>
                        </div>

                        <div className="rounded-xl bg-white/80 dark:bg-[#17251D]/85 p-2.5 border border-rose-200/70 dark:border-rose-900/50">
                          <div className="text-[11px] font-bold text-rose-800 dark:text-rose-300 mb-1 flex items-center gap-1">
                            <i className="ri-close-circle-line"></i>
                            {isHi ? 'क्या न करें' : 'What To Avoid'}
                          </div>
                          <ul className="space-y-1 text-[11.5px] text-slate-700 dark:text-slate-300 list-disc pl-4">
                            {avoidList?.map((item, idx) => (
                              <li key={idx}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-black/10 dark:border-white/10 text-[10.5px] text-slate-500 dark:text-[#B6C5B8] space-y-0.5">
                      <div>
                        <span className="font-semibold">{isHi ? 'स्रोत:' : 'Source:'}</span> {card.sourceName}
                      </div>
                      <div>
                        <span className="font-semibold">{isHi ? 'नियम सीमा:' : 'Threshold Basis:'}</span>{' '}
                        {card.thresholdSource}
                      </div>
                      <div>
                        <span className="font-semibold">{isHi ? 'अंतिम अपडेट:' : 'Last Updated:'}</span>{' '}
                        {formatLastUpdated(card.lastUpdated, lang)}
                        {card.isStale ? (isHi ? ' (पुराना)' : ' (Stale)') : ''}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {lowRisks.length > 0 && (
              <p
                data-testid="screened-low-summary"
                className="text-[11px] text-slate-500 dark:text-[#B6C5B8] px-1"
              >
                <span className="font-semibold">{isHi ? 'कम जोखिम जांचे गए: ' : 'Screened Low (not shown): '}</span>
                {lowRisks.map((r) => (isHi ? r.titleHi : r.titleEn)).join(', ')}
              </p>
            )}
          </>
        )}
      </div>

      {/* 3. WHAT YOU SHOULD DO NOW (#1 Priority Action Spotlight) */}
      {weatherGuidance && (
        <div data-testid="guidance-do-now" className="space-y-3">
          <h4 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-[#F3F7F1] flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center">
              3
            </span>
            {isHi ? 'अभी आपको क्या करना चाहिए' : 'What You Should Do Now'}
          </h4>

          {priorityAction && (
            <FivePartGuidanceCard item={priorityAction} lang={lang} isPriority />
          )}

          {additionalDoNow.length > 0 && (
            <div className="grid grid-cols-1 gap-3">
              {additionalDoNow.map((item) => (
                <FivePartGuidanceCard key={item.id} item={item} lang={lang} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ONLY render Before / During / After sections when forecast evidence generates actions (never force empty sections) */}
      {(hasBefore || hasDuring || hasAfter) && (
        <div className="space-y-5">
          {hasBefore && (
            <div data-testid="guidance-before-event" className="space-y-3">
              <h4 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-[#F3F7F1] flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-bold inline-flex items-center justify-center">
                  4
                </span>
                {isHi ? 'खराब मौसम से पहले तैयारी' : 'Preparation Before Bad Weather'}
              </h4>
              <div className="grid grid-cols-1 gap-3">
                {beforeList.map((item) => (
                  <FivePartGuidanceCard key={item.id} item={item} lang={lang} />
                ))}
              </div>
            </div>
          )}

          {hasDuring && (
            <div data-testid="guidance-during-event" className="space-y-3">
              <h4 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-[#F3F7F1] flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-amber-600 text-white text-xs font-bold inline-flex items-center justify-center">
                  {duringStepNum}
                </span>
                {isHi ? 'मौसम के दौरान क्या करें' : 'What To Do During the Event'}
              </h4>
              <div className="grid grid-cols-1 gap-3">
                {duringList.map((item) => (
                  <FivePartGuidanceCard key={item.id} item={item} lang={lang} />
                ))}
              </div>
            </div>
          )}

          {hasAfter && (
            <div data-testid="guidance-after-event" className="space-y-3">
              <h4 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-[#F3F7F1] flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-teal-700 text-white text-xs font-bold inline-flex items-center justify-center">
                  {afterStepNum}
                </span>
                {isHi ? 'मौसम के बाद सुधार व देखभाल' : 'Recovery Steps After the Event'}
              </h4>
              <div className="grid grid-cols-1 gap-3">
                {afterList.map((item) => (
                  <FivePartGuidanceCard key={item.id} item={item} lang={lang} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Missing Weather Data Physical Check Box */}
      {missingChecks.length > 0 && (
        <div
          data-testid="guidance-missing-data-checks"
          className="rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#17251D] p-4 text-xs text-slate-700 dark:text-slate-300 space-y-1.5"
        >
          <div className="font-bold text-slate-900 dark:text-[#F3F7F1] flex items-center gap-1.5">
            <i className="ri-search-eye-line text-slate-600 dark:text-slate-300"></i>
            {isHi
              ? 'अधूरे डेटा के कारण खेत पर स्वयं जांचें'
              : 'On-Farm Checks Required Due to Missing Weather Data'}
          </div>
          <ul className="list-disc pl-5 space-y-1">
            {missingChecks.map((m, idx) => (
              <li key={idx}>{m}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Separated Official Disaster Alerts Box (Honest Unavailability Disclosure) */}
      <div
        data-testid="official-disaster-alerts-box"
        className="rounded-2xl border border-slate-300 dark:border-[#34483A] bg-slate-100/80 dark:bg-[#17251D] p-4 text-xs text-slate-700 dark:text-slate-300 space-y-1.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-slate-900 dark:text-[#F3F7F1] flex items-center gap-1.5">
            <i className="ri-government-line text-slate-600 dark:text-slate-400"></i>
            {isHi
              ? 'आधिकारिक सरकारी आपदा चेतावनी (IMD Severe Alerts)'
              : 'Official Government Disaster Warnings (IMD Severe Alerts)'}
          </span>
          <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            {isHi ? 'अभी एकीकृत नहीं' : 'Not Yet Integrated'}
          </span>
        </div>
        <p className="leading-relaxed">
          {officialDisasterAlerts
            ? isHi
              ? officialDisasterAlerts.messageHi
              : officialDisasterAlerts.messageEn
            : isHi
            ? 'आधिकारिक IMD आपदा चेतावनी अभी जुड़ी नहीं है। कृषि सेतु चक्रवात, बाढ़, ओलावृष्टि या पाला की भविष्यवाणी नहीं करता।'
            : 'Official IMD disaster alerts are not yet integrated. Krishi Setu does not claim cyclone, flood, hailstorm, or frost predictions.'}
        </p>
      </div>
    </section>
  );
}
