/**
 * Krishi Setu — Weather-Based Farmer Guidance & Disaster Preparedness Service
 *
 * Yeh service Open-Meteo current observations, daily forecast arrays, validated risk advisories,
 * aur optional verified crop context ko structured 5-part (A–E) farmer guidance mein badalti hai
 * jo 6 practical decision stages par aadharit hai:
 *   1. Current Weather Situation (Abhi ka mausam)
 *   2. Possible Farming Risks (Kheti par sambhavit khatra)
 *   3. What You Should Do Now (Abhi kya karein + #1 Priority Spotlight)
 *   4. Preparation Before Bad Weather (Kharab mausam se pehle ki taiyari)
 *   5. What To Do During the Event (Mausam ke dauran savdhani)
 *   6. Recovery Steps After the Event (Mausam ke baad sudhar aur jaanch)
 *
 * STRICT LOGICAL & SAFETY GUARDRAILS:
 *  - Sirf zyada temperature dekh kar sinchai (irrigation) recommend nahi karta.
 *  - Sirf 1–2 sookhe dino ko sukha (drought) ya mamuli baarish ko baadh (flood) nahi kehta.
 *  - 40°C ko official IMD heatwave ya aam hawa ko toofan nahi batata.
 *  - Crop growth stages khud se invent nahi karta aur na hi unverified chemical/dosage deta hai.
 *  - Stale cached mausam ko kabhi live current condition nahi dikhata.
 *  - Historical ERA5 queries par yeh guidance poori tarah suppress rehti hai.
 */

import { DailyWeatherInput } from './advisory.service';
import {
  CropGrowthStage,
  FarmerCropContext,
  FarmerRiskCategory,
  FarmerRiskLevel,
  FarmerSafetyAdvisory,
} from './risk-advisory.service';

export interface CurrentWeatherSnapshot {
  temperatureC: number | null;
  relativeHumidityPercent: number | null;
  apparentTemperatureC?: number | null;
  precipitationMm: number | null;
  weatherCode: number | null;
  weatherDescription: string | null;
  windspeedKmh: number | null;
  isDay: boolean | null;
  time: string | null;
}

export type GuidanceTimingPhase = 'NOW' | 'BEFORE' | 'DURING' | 'AFTER';

export type GuidanceObservationBasis =
  | 'CURRENT_OBSERVATION'
  | 'FORECAST_RISK'
  | 'COMBINED_CURRENT_AND_FORECAST'
  | 'DATA_GAP_NOTICE';

export interface FivePartGuidanceItem {
  id: string;
  category: FarmerRiskCategory | 'CURRENT_OPERATIONS' | 'GENERAL_MONITORING';
  urgency: FarmerRiskLevel;
  timingPhase: GuidanceTimingPhase;
  timingEn: string;               // E. Timing
  timingHi: string;
  titleEn: string;
  titleHi: string;
  observationBasis: GuidanceObservationBasis;
  weatherObservationEn: string;   // A. Weather Observation
  weatherObservationHi: string;
  possibleThreatEn: string;       // B. Possible Agricultural Threat
  possibleThreatHi: string;
  recommendedActionEn: string;    // C. Recommended Action
  recommendedActionHi: string;
  expectedBenefitEn: string;      // D. Expected Benefit
  expectedBenefitHi: string;
  cropContextAppliedEn?: string;
  cropContextAppliedHi?: string;
}

export interface CurrentSituationSummary {
  status: 'LIVE_OBSERVED' | 'CACHED_RECENT' | 'STALE_NOT_CURRENT' | 'UNAVAILABLE';
  observedAt: string | null;
  temperatureC: number | null;
  apparentTemperatureC: number | null;
  relativeHumidityPercent: number | null;
  precipitationMm: number | null;
  windspeedKmh: number | null;
  weatherCode: number | null;
  weatherDescription: string | null;
  summaryEn: string;
  summaryHi: string;
  dataConditionEn: string;
  dataConditionHi: string;
  operationalChecksEn: string[];
  operationalChecksHi: string[];
}

export interface CropContextDisclosure {
  cropName: string | null;
  localName: string | null;
  conditionsVerified: boolean;
  cropSource: 'VERIFIED_DATABASE' | 'FARMER_SELECTED_UNVERIFIED' | 'NONE';
  growthStage: CropGrowthStage | null;
  growthStageSource: 'FARMER_SELECTED' | 'NONE';
  growthStageLabelEn: string | null;
  growthStageLabelHi: string | null;
  isIrrigated: boolean | null;
  irrigationSource: string | null;
  isCropSpecific: boolean;
  isStageSpecific: boolean;
  disclosureEn: string;
  disclosureHi: string;
}

export interface WeatherGuidance {
  generatedAt: string;
  isStale: boolean;
  staleAgeHours: number | null;
  sourceName: string;
  sourceAttribution: string;
  advisoryOrigin: 'INTERNAL_THRESHOLD_HEURISTIC';
  currentSituation: CurrentSituationSummary;
  cropContext: CropContextDisclosure;
  mostRelevantImmediateAction: FivePartGuidanceItem | null;
  doNow: FivePartGuidanceItem[];
  beforeEvent: FivePartGuidanceItem[];
  duringEvent: FivePartGuidanceItem[];
  afterEvent: FivePartGuidanceItem[];
  missingDataChecksEn: string[];
  missingDataChecksHi: string[];
}

const STAGE_LABELS: Record<CropGrowthStage, { en: string; hi: string }> = {
  SEEDLING: { en: 'Seedling / Nursery', hi: 'अंकुरण / पौध अवस्था' },
  VEGETATIVE: { en: 'Vegetative Growth', hi: 'वानस्पतिक बढ़वार' },
  FLOWERING: { en: 'Flowering / Pollination', hi: 'फूल व परागण अवस्था' },
  GRAIN_FILLING: { en: 'Grain / Pod Filling', hi: 'दाना / फली भराव अवस्था' },
  MATURITY: { en: 'Physiological Maturity', hi: 'फसल पकने की अवस्था' },
  HARVEST_READY: { en: 'Harvest-Ready / Cut Crop', hi: 'कटाई के लिए तैयार / कटी फसल' },
};

function isFiniteNum(v: number | null | undefined): v is number {
  return v !== null && v !== undefined && typeof v === 'number' && Number.isFinite(v);
}

function getRisk(
  advisories: FarmerSafetyAdvisory[],
  id: FarmerRiskCategory
): FarmerSafetyAdvisory | undefined {
  return advisories.find((a) => a.id === id);
}

function isActionableHazard(adv?: FarmerSafetyAdvisory): boolean {
  return !!adv && (adv.riskLevel === 'SEVERE' || adv.riskLevel === 'WARNING' || adv.riskLevel === 'WATCH');
}

function buildCropContextDisclosure(cropContext?: FarmerCropContext): CropContextDisclosure {
  const cropName = cropContext?.cropName ?? null;
  const localName = cropContext?.localName ?? null;
  const conditionsVerified = Boolean(cropContext?.conditionsVerified);
  const cropSource: CropContextDisclosure['cropSource'] = !cropName
    ? 'NONE'
    : conditionsVerified
    ? 'VERIFIED_DATABASE'
    : 'FARMER_SELECTED_UNVERIFIED';
  const growthStage = cropContext?.growthStage ?? null;
  const growthStageSource: CropContextDisclosure['growthStageSource'] = growthStage
    ? 'FARMER_SELECTED'
    : 'NONE';
  const stageMeta = growthStage ? STAGE_LABELS[growthStage] : null;
  const isIrrigated =
    cropContext?.isIrrigated !== undefined ? cropContext.isIrrigated : null;
  const irrigationSource = cropContext?.irrigationSource ?? null;

  const isCropSpecific = Boolean(cropName && conditionsVerified);
  const isStageSpecific = Boolean(growthStage);

  const cropPartEn = !cropName
    ? 'Crop: Not selected (general advice)'
    : conditionsVerified
    ? `Crop: ${cropName} [Verified DB thresholds — read-only]`
    : `Crop: ${cropName} [Farmer-selected, UNVERIFIED in DB — crop-specific limits omitted]`;
  const cropPartHi = !cropName
    ? 'फसल: चयनित नहीं (सामान्य सलाह)'
    : conditionsVerified
    ? `फसल: ${localName || cropName} [डेटाबेस सत्यापित मानक — केवल संदर्भ]`
    : `फसल: ${cropName} [किसान द्वारा चयनित, डेटाबेस में असत्यापित — फसल-विशिष्ट सीमा लागू नहीं]`;

  const stagePartEn = stageMeta
    ? `Growth stage: ${stageMeta.en} [Farmer-selected input, NOT system-verified]`
    : 'Growth stage: Not specified (not assumed)';
  const stagePartHi = stageMeta
    ? `अवस्था: ${stageMeta.hi} [किसान द्वारा चयनित, प्रणाली-सत्यापित नहीं]`
    : 'अवस्था: दर्ज नहीं (अनुमान नहीं लगाया गया)';

  const irrPartEn =
    isIrrigated === false ? 'Irrigation: Rainfed profile' : isIrrigated === true ? 'Irrigation: Irrigated profile' : null;
  const irrPartHi =
    isIrrigated === false ? 'सिंचाई: असिंचित प्रोफ़ाइल' : isIrrigated === true ? 'सिंचाई: सिंचित प्रोफ़ाइल' : null;

  const disclosureEn = [cropPartEn, stagePartEn, irrPartEn].filter(Boolean).join(' • ');
  const disclosureHi = [cropPartHi, stagePartHi, irrPartHi].filter(Boolean).join(' • ');

  return {
    cropName,
    localName,
    conditionsVerified,
    cropSource,
    growthStage,
    growthStageSource,
    growthStageLabelEn: stageMeta?.en ?? null,
    growthStageLabelHi: stageMeta?.hi ?? null,
    isIrrigated,
    irrigationSource,
    isCropSpecific,
    isStageSpecific,
    disclosureEn,
    disclosureHi,
  };
}

function buildCurrentSituation(options: {
  current?: CurrentWeatherSnapshot | null;
  today?: DailyWeatherInput;
  isStale: boolean;
  isCached: boolean;
  ageHours?: number | null;
}): CurrentSituationSummary {
  const { current, today, isStale, isCached, ageHours } = options;

  const temp = current?.temperatureC ?? null;
  const appTemp = current?.apparentTemperatureC ?? null;
  const rh = current?.relativeHumidityPercent ?? null;
  const rain = current?.precipitationMm ?? null;
  const wind = current?.windspeedKmh ?? null;
  const code = current?.weatherCode ?? null;
  const desc = current?.weatherDescription ?? null;

  if (isStale) {
    return {
      status: 'STALE_NOT_CURRENT',
      observedAt: current?.time ?? null,
      temperatureC: temp,
      apparentTemperatureC: appTemp,
      relativeHumidityPercent: rh,
      precipitationMm: rain,
      windspeedKmh: wind,
      weatherCode: code,
      weatherDescription: desc,
      summaryEn: `Last saved observation is ${ageHours ?? '?'}h old (${isFiniteNum(temp) ? `${temp}°C` : 'Temp N/A'}). Live Open-Meteo conditions could not be refreshed, so this is NOT current weather.`,
      summaryHi: `अंतिम सहेजा गया मौसम डेटा ${ageHours ?? '?'} घंटे पुराना है (${isFiniteNum(temp) ? `${temp}°C` : 'तापमान अनुपलब्ध'})। ताज़ा सेवा बंद होने के कारण इसे अभी का वर्तमान मौसम न मानें।`,
      dataConditionEn: `Stale cached snapshot (${ageHours ?? '?'}h old) — verify live sky, breeze, and field moisture on-site.`,
      dataConditionHi: `पुराना कैश डेटा (${ageHours ?? '?'} घंटे पुराना) — खेत में वास्तविक हवा, बादल और नमी देखकर ही काम तय करें।`,
      operationalChecksEn: [
        'Inspect actual sky, local wind, and surface moisture directly in your field before irrigation or spraying.',
      ],
      operationalChecksHi: [
        'सिंचाई या छिड़काव से पहले अपने खेत में अभी की हवा, बादल और मिट्टी की नमी स्वयं देखें।',
      ],
    };
  }

  if (!current) {
    const fallbackRangeEn =
      today && isFiniteNum(today.maxTempC)
        ? `Today's forecast range: ${today.minTempC ?? '?'}–${today.maxTempC}°C${isFiniteNum(today.precipitationSumMm) ? `, daily rain ${today.precipitationSumMm} mm` : ''}.`
        : 'Real-time station/current snapshot is unavailable; check local field conditions directly.';
    const fallbackRangeHi =
      today && isFiniteNum(today.maxTempC)
        ? `आज का दैनिक अनुमान: ${today.minTempC ?? '?'} से ${today.maxTempC}°C${isFiniteNum(today.precipitationSumMm) ? `, बारिश ${today.precipitationSumMm} मिमी` : ''}।`
        : 'अभी के घंटे का लाइव स्नैपशॉट उपलब्ध नहीं है; खेत में स्थानीय स्थिति स्वयं जांचें।';

    return {
      status: 'UNAVAILABLE',
      observedAt: null,
      temperatureC: null,
      apparentTemperatureC: null,
      relativeHumidityPercent: null,
      precipitationMm: null,
      windspeedKmh: null,
      weatherCode: null,
      weatherDescription: null,
      summaryEn: `Current instantaneous weather snapshot is unavailable. ${fallbackRangeEn}`,
      summaryHi: `अभी के क्षण की मौसम स्थिति उपलब्ध नहीं है। ${fallbackRangeHi}`,
      dataConditionEn: 'Current hourly observation not returned; using daily forecast values only.',
      dataConditionHi: 'तात्कालिक अवलोकन अनुपलब्ध — केवल दैनिक पूर्वानुमान उपलब्ध है।',
      operationalChecksEn: ['Verify local breeze (< 10–12 km/h) and topsoil dryness before field operations.'],
      operationalChecksHi: ['खेती कार्य से पहले खेत की हवा (< 10–12 किमी/घंटा) और ऊपरी मिट्टी की नमी जांच लें।'],
    };
  }

  const partsEn: string[] = [];
  const partsHi: string[] = [];
  if (isFiniteNum(temp)) {
    partsEn.push(`${temp}°C`);
    partsHi.push(`${temp}°C तापमान`);
  }
  if (isFiniteNum(rh)) {
    partsEn.push(`${rh}% humidity`);
    partsHi.push(`${rh}% नमी`);
  }
  if (isFiniteNum(wind)) {
    partsEn.push(`${wind} km/h wind`);
    partsHi.push(`${wind} किमी/घंटा हवा`);
  }
  if (isFiniteNum(rain)) {
    partsEn.push(rain > 0 ? `${rain} mm active rain` : 'no active rain (0 mm)');
    partsHi.push(rain > 0 ? `${rain} मिमी अभी की बारिश` : 'अभी बारिश नहीं (0 मिमी)');
  }

  const checksEn: string[] = [];
  const checksHi: string[] = [];
  if (isFiniteNum(rain) && rain > 0) {
    checksEn.push('Active rain observed now — pause spraying, top-dressing, and dry harvest handling.');
    checksHi.push('अभी बारिश हो रही है — छिड़काव, खाद डालना और खुली फसल सुखाना तुरंत रोकें।');
  } else if (isFiniteNum(wind) && wind > 12) {
    checksEn.push(`Current wind (${wind} km/h) exceeds calm spray limit (< 10–12 km/h) — postpone foliar spraying.`);
    checksHi.push(`अभी हवा (${wind} किमी/घंटा) शांत छिड़काव सीमा (< 10–12 किमी/घंटा) से अधिक है — अभी स्प्रे न करें।`);
  } else if (isFiniteNum(temp) && temp >= 35) {
    checksEn.push(`Current temperature (${temp}°C) is high — avoid midday heavy labor and foliar spraying.`);
    checksHi.push(`अभी तापमान (${temp}°C) अधिक है — दोपहर की तेज़ धूप में मेहनत व स्प्रे टालें।`);
  } else if (isFiniteNum(temp) && temp <= 7) {
    checksEn.push(`Cold conditions (${temp}°C) right now — inspect sensitive seedlings and livestock shelter.`);
    checksHi.push(`अभी तापमान कम (${temp}°C) है — नाज़ुक पौध व पशुओं के आश्रय की जांच करें।`);
  } else {
    checksEn.push('Current instantaneous readings show moderate conditions; still check topsoil moisture and field breeze before acting.');
    checksHi.push('अभी का मौसम मध्यम दिख रहा है; फिर भी सिंचाई या स्प्रे से पहले खेत की हवा व मिट्टी की नमी जांच लें।');
  }

  const status = isCached ? 'CACHED_RECENT' : 'LIVE_OBSERVED';
  return {
    status,
    observedAt: current.time ?? null,
    temperatureC: temp,
    apparentTemperatureC: appTemp,
    relativeHumidityPercent: rh,
    precipitationMm: rain,
    windspeedKmh: wind,
    weatherCode: code,
    weatherDescription: desc,
    summaryEn:
      partsEn.length > 0
        ? `Observed now (${desc || 'Current reading'}): ${partsEn.join(', ')}.`
        : 'Current weather snapshot retrieved without numeric details.',
    summaryHi:
      partsHi.length > 0
        ? `अभी की दर्ज स्थिति: ${partsHi.join(', ')}।`
        : 'वर्तमान मौसम स्नैपशॉट प्राप्त हुआ लेकिन संख्यात्मक मान उपलब्ध नहीं हैं।',
    dataConditionEn: isCached
      ? `Recent cached observation (${ageHours ?? 0}h old, within freshness limit).`
      : 'Live current observation from Open-Meteo Forecast API.',
    dataConditionHi: isCached
      ? `ताज़ा सुरक्षित डेटा (${ageHours ?? 0} घंटे पहले अपडेट)।`
      : 'Open-Meteo से प्राप्त ताज़ा वर्तमान मौसम स्थिति।',
    operationalChecksEn: checksEn,
    operationalChecksHi: checksHi,
  };
}

export function generateWeatherGuidance(input: {
  days: DailyWeatherInput[];
  current?: CurrentWeatherSnapshot | null;
  safetyAdvisories: FarmerSafetyAdvisory[];
  retrievedAt: string;
  isStale: boolean;
  isCached?: boolean;
  ageHours?: number | null;
  cropContext?: FarmerCropContext;
}): WeatherGuidance {
  const {
    days,
    current = null,
    safetyAdvisories,
    retrievedAt,
    isStale,
    isCached = false,
    ageHours = null,
    cropContext,
  } = input;

  const cropDisclosure = buildCropContextDisclosure(cropContext);
  const currentSituation = buildCurrentSituation({
    current,
    today: days[0],
    isStale,
    isCached,
    ageHours,
  });

  const heatRisk = getRisk(safetyAdvisories, 'HEAT_RISK');
  const rainRisk = getRisk(safetyAdvisories, 'HEAVY_RAIN_RISK');
  const dryRisk = getRisk(safetyAdvisories, 'DRY_SPELL_RISK');
  const windRisk = getRisk(safetyAdvisories, 'STRONG_WIND_RISK');
  const coldRisk = getRisk(safetyAdvisories, 'COLD_RISK');

  const rainComingSoon =
    rainRisk && (rainRisk.riskLevel === 'SEVERE' || rainRisk.riskLevel === 'WARNING' || rainRisk.riskLevel === 'WATCH');
  const rainHeavyOrSevere =
    rainRisk && (rainRisk.riskLevel === 'SEVERE' || rainRisk.riskLevel === 'WARNING');

  const doNow: FivePartGuidanceItem[] = [];
  const beforeEvent: FivePartGuidanceItem[] = [];
  const duringEvent: FivePartGuidanceItem[] = [];
  const afterEvent: FivePartGuidanceItem[] = [];
  const missingDataChecksEn: string[] = [];
  const missingDataChecksHi: string[] = [];

  const stage = cropDisclosure.growthStage;
  const stageTagEn =
    cropDisclosure.isCropSpecific && cropDisclosure.growthStageLabelEn
      ? `DB-verified crop reference (${cropDisclosure.cropName}) + Farmer-selected stage (not system-verified): ${cropDisclosure.growthStageLabelEn}.`
      : cropDisclosure.isCropSpecific
      ? `DB-verified crop reference (${cropDisclosure.cropName}); growth stage not provided.`
      : cropDisclosure.growthStageLabelEn
      ? `Farmer-selected stage (not system-verified): ${cropDisclosure.growthStageLabelEn} (general guidance — unverified crop limits omitted).`
      : 'General guidance (no verified crop or growth stage applied).';
  const stageTagHi =
    cropDisclosure.isCropSpecific && cropDisclosure.growthStageLabelHi
      ? `डेटाबेस सत्यापित फसल (${cropDisclosure.localName || cropDisclosure.cropName}) + किसान-चयनित अवस्था (प्रणाली-सत्यापित नहीं): ${cropDisclosure.growthStageLabelHi}।`
      : cropDisclosure.isCropSpecific
      ? `डेटाबेस सत्यापित फसल (${cropDisclosure.localName || cropDisclosure.cropName}); फसल अवस्था दर्ज नहीं।`
      : cropDisclosure.growthStageLabelHi
      ? `किसान-चयनित अवस्था (प्रणाली-सत्यापित नहीं): ${cropDisclosure.growthStageLabelHi} (सामान्य मार्गदर्शन — असत्यापित फसल सीमा लागू नहीं)।`
      : 'सामान्य खेती सलाह (सत्यापित फसल व अवस्था उपलब्ध नहीं)।';

  // Missing data advisories ko alag se collect karein
  for (const adv of safetyAdvisories) {
    if (adv.riskLevel === 'INSUFFICIENT_DATA') {
      missingDataChecksEn.push(`${adv.titleEn}: ${adv.expectedWindowEn}. ${adv.doActionsEn[0] || ''}`);
      missingDataChecksHi.push(`${adv.titleHi}: ${adv.expectedWindowHi}। ${adv.doActionsHi[0] || ''}`);
    }
  }

  // ── Fresh Current Conditions se Turant ("Now") ki Jaanch ──────────────────────
  if (!isStale && current) {
    if (isFiniteNum(current.precipitationMm) && current.precipitationMm > 0) {
      doNow.push({
        id: 'NOW-ACTIVE-RAIN',
        category: 'HEAVY_RAIN_RISK',
        urgency: current.precipitationMm >= 7.5 ? 'WARNING' : 'WATCH',
        timingPhase: 'NOW',
        timingEn: 'Immediately (Ongoing rainfall observed)',
        timingHi: 'तुरंत अभी (बारिश जारी है)',
        titleEn: 'Pause Spraying & Protect Open Produce Now',
        titleHi: 'अभी छिड़काव रोकें और खुली उपज ढकें',
        observationBasis: 'CURRENT_OBSERVATION',
        weatherObservationEn: `Live observation shows ${current.precipitationMm} mm active rainfall right now.`,
        weatherObservationHi: `अभी के मौसम डेटा में ${current.precipitationMm} मिमी सक्रिय बारिश दर्ज हुई है।`,
        possibleThreatEn:
          'Active rain washes off foliar inputs immediately, wets harvested grain/fodder, and makes soil slippery for heavy machinery.',
        possibleThreatHi:
          'चलती बारिश में छिड़काव और खाद बह जाती है, कटी उपज भीगने से खराब होती है और गीले खेत में मशीन चलाने से मिट्टी दबती है।',
        recommendedActionEn:
          'Stop spraying or top-dressing immediately, cover cut produce/bags outdoors, and check that outlet bunds are unobstructed.',
        recommendedActionHi:
          'छिड़काव व ऊपरी खाद तुरंत रोकें, बाहर रखी फसल/खाद को ढकें और मेड़ों के पानी निकास रास्ते खुले रखें।',
        expectedBenefitEn:
          'Prevents input wastage, avoids grain spoilage, and protects root-zone aeration.',
        expectedBenefitHi:
          'खाद-दवा की बर्बादी रुकती है, अनाज भीगने से बचता है और जड़ों में पानी भरने से बचाव होता है।',
        cropContextAppliedEn: stageTagEn,
        cropContextAppliedHi: stageTagHi,
      });
    } else if (isFiniteNum(current.windspeedKmh) && current.windspeedKmh > 12) {
      doNow.push({
        id: 'NOW-HIGH-WIND-SPRAY',
        category: 'STRONG_WIND_RISK',
        urgency: current.windspeedKmh >= 20 ? 'WARNING' : 'WATCH',
        timingPhase: 'NOW',
        timingEn: 'Right now (Before starting spray pumps)',
        timingHi: 'तुरंत अभी (स्प्रे पंप चलाने से पहले)',
        titleEn: 'Hold Foliar Spraying in Current Breeze',
        titleHi: 'तेज़ हवा के कारण अभी छिड़काव रोकें',
        observationBasis: 'CURRENT_OBSERVATION',
        weatherObservationEn: `Live current windspeed is ${current.windspeedKmh} km/h (above ICAR/DPPQS calm-spray limit of 10–12 km/h).`,
        weatherObservationHi: `अभी हवा की गति ${current.windspeedKmh} किमी/घंटा है (सुरक्षित स्प्रे सीमा 10–12 किमी/घंटा से अधिक)।`,
        possibleThreatEn:
          'Spraying in > 12 km/h wind causes off-target drift, uneven leaf coverage, and input waste.',
        possibleThreatHi:
          '12 किमी/घंटा से तेज़ हवा में दवा फसल पर न टिककर उड़ जाती है और नुकसान होता है।',
        recommendedActionEn:
          'Wait for a calm morning or evening window when field wind drops below 10–12 km/h before operating sprayers.',
        recommendedActionHi:
          'सुबह या शाम जब खेत में हवा 10–12 किमी/घंटा से कम और शांत हो, तभी छिड़काव करें।',
        expectedBenefitEn:
          'Saves input cost, reduces drift exposure, and improves spray effectiveness.',
        expectedBenefitHi:
          'छिड़काव की लागत बचती है और सही असर मिलता है।',
        cropContextAppliedEn: stageTagEn,
        cropContextAppliedHi: stageTagHi,
      });
    }
  }

  // ── 1. HEAVY RAINFALL PREPAREDNESS (Pehle / Dauran / Baad ki Taiyari) ─────────
  if (isActionableHazard(rainRisk) && rainRisk) {
    const harvestSensitive =
      (cropDisclosure.isCropSpecific || !cropDisclosure.cropName) &&
      (stage === 'MATURITY' || stage === 'HARVEST_READY');
    beforeEvent.push({
      id: 'PREP-RAIN-DRAINAGE',
      category: 'HEAVY_RAIN_RISK',
      urgency: rainRisk.riskLevel,
      timingPhase: 'BEFORE',
      timingEn: `Before rainfall begins (${rainRisk.expectedWindowEn})`,
      timingHi: `बारिश शुरू होने से पहले (${rainRisk.expectedWindowHi})`,
      titleEn: rainHeavyOrSevere
        ? 'Clear Field Drainage & Secure Harvested Produce'
        : 'Check Drainage Outlets & Delay Pre-Rain Sprays',
      titleHi: rainHeavyOrSevere
        ? 'खेत की नालियां साफ़ करें व कटी उपज सुरक्षित रखें'
        : 'जल निकासी जांचें और बारिश से पहले स्प्रे टालें',
      observationBasis: 'FORECAST_RISK',
      weatherObservationEn: rainRisk.weatherEvidenceEn,
      weatherObservationHi: rainRisk.weatherEvidenceHi,
      possibleThreatEn: harvestSensitive
        ? 'Rain on mature or cut crops causes grain discoloration, sprouting, fungal rot, and surface waterlogging.'
        : rainRisk.agriculturalImpactEn,
      possibleThreatHi: harvestSensitive
        ? 'पक चुकी या कटी फसल पर बारिश से दाने काले पड़ने, सड़ने और खेत में जलभराव का खतरा बढ़ता है।'
        : rainRisk.agriculturalImpactHi,
      recommendedActionEn: harvestSensitive
        ? 'Clear blocked field drainage channels, shift cut/mature produce into covered dry storage, and pause irrigation or fertilizer top-dressing ahead of rain.'
        : 'Check and clear field drainage channels and bund cuts, move fertilizer bags/harvested produce under dry cover, and suspend irrigation before rain.',
      recommendedActionHi: harvestSensitive
        ? 'जल निकासी की बंद नालियां खोलें, पकी या कटी फसल को तुरंत सूखे ढके स्थान पर रखें और बारिश से पहले सिंचाई व खाद बंद रखें।'
        : 'खेत की मेड़ व पानी निकासी की नालियां साफ़ करें, खाद-अनाज को सूखे ढके स्थान पर रखें और बारिश से पहले सिंचाई रोकें।',
      expectedBenefitEn:
        'Reduces root suffocation from waterlogging, protects stored produce from moisture loss, and avoids wash-off of fertilizers/sprays.',
      expectedBenefitHi:
        'जड़ों को जलभराव से बचाता है, उपज भीगकर खराब होने से रोकता है और खाद-स्प्रे का पैसा बचाता है।',
      cropContextAppliedEn: stageTagEn,
      cropContextAppliedHi: stageTagHi,
    });

    if (rainHeavyOrSevere) {
      duringEvent.push({
        id: 'DURING-RAIN-SAFETY',
        category: 'HEAVY_RAIN_RISK',
        urgency: rainRisk.riskLevel,
        timingPhase: 'DURING',
        timingEn: `During heavy rainfall (${rainRisk.expectedWindowEn})`,
        timingHi: `तेज़ बारिश के दौरान (${rainRisk.expectedWindowHi})`,
        titleEn: 'Avoid Wet-Field Operations & Stay Safe',
        titleHi: 'तेज़ बारिश में खेत के काम व जोखिम से बचें',
        observationBasis: 'FORECAST_RISK',
        weatherObservationEn: rainRisk.weatherEvidenceEn,
        weatherObservationHi: rainRisk.weatherEvidenceHi,
        possibleThreatEn:
          'Operating tractors or spraying on waterlogged soil compacts soil structure; open thunder/heavy rain poses personal safety hazards.',
        possibleThreatHi:
          'गीले खेत में ट्रैक्टर या कार्य करने से मिट्टी सख्त होती है तथा तेज़ बारिश-बिजली में खुले में काम करना असुरक्षित होता है।',
        recommendedActionEn:
          'Avoid unnecessary field operations, spraying, and electrical pump checks during heavy downpours; inspect storage roofs only from safe dry areas.',
        recommendedActionHi:
          'तेज़ बारिश के दौरान खेत में काम, छिड़काव और बिजली के पंप छूने से बचें; सुरक्षित स्थान पर रहें।',
        expectedBenefitEn:
          'Protects farmer safety and prevents soil compaction or crop trampling in muddy plots.',
        expectedBenefitHi:
          'किसान की सुरक्षा सुनिश्चित होती है और गीली मिट्टी व खड़ी फसल दबने से बचती है।',
        cropContextAppliedEn: stageTagEn,
        cropContextAppliedHi: stageTagHi,
      });

      afterEvent.push({
        id: 'AFTER-RAIN-INSPECT',
        category: 'HEAVY_RAIN_RISK',
        urgency: rainRisk.riskLevel,
        timingPhase: 'AFTER',
        timingEn: `After rainfall stops`,
        timingHi: `बारिश रुकने के बाद`,
        titleEn: 'Inspect Waterlogging, Drains & Crop Damage',
        titleHi: 'जलभराव, नालियों व फसल की स्थिति जांचें',
        observationBasis: 'FORECAST_RISK',
        weatherObservationEn: `Following forecast rain (${rainRisk.weatherEvidenceEn}).`,
        weatherObservationHi: `अनुमानित बारिश (${rainRisk.weatherEvidenceHi}) थमने के बाद।`,
        possibleThreatEn:
          'Standing water > 24 hours deprives roots of oxygen and lingering wet canopies invite leaf/root fungal stress.',
        possibleThreatHi:
          '24 घंटे से अधिक पानी भरा रहने पर जड़ें सड़ सकती हैं और नमी के कारण फफूंद व कीट बढ़ने का खतरा रहता है।',
        recommendedActionEn:
          'Walk field edges once rain subsides, reopen silted drain outlets, inspect for lodging or leaf spots before deciding any nutrient/KVK-advised care, and dry damp grain.',
        recommendedActionHi:
          'बारिश थमने पर मेड़ से खेत देखें, मिट्टी से बंद नालियां फिर खोलें, गिरी फसल या पत्तियों के दाग जांचें और भीगे अनाज को हवा दिखाएं।',
        expectedBenefitEn:
          'Drains excess water faster so roots recover and prevents secondary spoilage or unverified spray guesswork.',
        expectedBenefitHi:
          'जमा पानी जल्दी निकलता है जिससे जड़ें सुरक्षित रहती हैं और बिना जांचे छिड़काव से बचाव होता है।',
        cropContextAppliedEn: stageTagEn,
        cropContextAppliedHi: stageTagHi,
      });
    }
  }

  // ── 2. HEAT STRESS PREPAREDNESS (Tez Garmi se Bachaav) ──────────────────────
  if (isActionableHazard(heatRisk) && heatRisk) {
    const heatActionEn = rainComingSoon
      ? 'Inspect root-zone soil moisture (5–7 cm) first; because rainfall is also forecast in this window, avoid routine irrigation ahead of rain. Keep livestock in shade with clean cool water.'
      : cropDisclosure.isIrrigated === false
      ? 'Inspect soil moisture first; on rainfed plots conserve existing moisture with organic residue mulch and provide shade and cool water for livestock.'
      : 'Check root-zone moisture (5–7 cm) and crop need before irrigating; if dry and water is available, schedule light early-morning or evening irrigation and keep livestock shaded with ample drinking water.';

    const heatActionHi = rainComingSoon
      ? 'पहले 5–7 सेमी गहराई की नमी जांचें; इस अवधि में बारिश भी संभावित है इसलिए अनावश्यक सिंचाई न करें। पशुओं को छाया व ताज़ा पानी दें।'
      : cropDisclosure.isIrrigated === false
      ? 'पहले मिट्टी की नमी जांचें; असिंचित खेत में पुआल/मल्च से नमी बचाएं और पशुओं के लिए छाया व ठंडा पानी रखें।'
      : 'केवल गर्मी देखकर नहीं — पहले 5–7 सेमी मिट्टी की नमी व फसल की जरूरत जांचें। मिट्टी सूखी हो तभी सुबह या शाम हल्की सिंचाई करें और पशुओं को छाया में रखें।';

    beforeEvent.push({
      id: 'PREP-HEAT-MOISTURE',
      category: 'HEAT_RISK',
      urgency: heatRisk.riskLevel,
      timingPhase: 'BEFORE',
      timingEn: `Ahead of peak warm days (${heatRisk.expectedWindowEn})`,
      timingHi: `तेज़ गर्मी वाले दिनों से पहले (${heatRisk.expectedWindowHi})`,
      titleEn: 'Check Soil Moisture & Livestock Shade Readiness',
      titleHi: 'मिट्टी की नमी जांचें व छाया-पानी की तैयारी करें',
      observationBasis: 'FORECAST_RISK',
      weatherObservationEn: `${heatRisk.weatherEvidenceEn}${rainComingSoon ? ' Note: rainfall is also expected within this forecast window.' : ''}`,
      weatherObservationHi: `${heatRisk.weatherEvidenceHi}${rainComingSoon ? ' (इस सप्ताह बारिश भी संभावित है)।' : ''}`,
      possibleThreatEn:
        stage === 'FLOWERING' || stage === 'GRAIN_FILLING'
          ? 'High heat during flowering/grain filling accelerates moisture stress, flower drop, and shriveled grains; livestock also face heat stress.'
          : heatRisk.agriculturalImpactEn,
      possibleThreatHi:
        stage === 'FLOWERING' || stage === 'GRAIN_FILLING'
          ? 'फूल व दाना भराव अवस्था में तेज़ गर्मी से फूल झड़ने, दाने हल्के पड़ने और पशुओं को लू लगने का खतरा रहता है।'
          : heatRisk.agriculturalImpactHi,
      recommendedActionEn: heatActionEn,
      recommendedActionHi: heatActionHi,
      expectedBenefitEn:
        'Protects soil moisture and livestock health while preventing unnecessary water waste when rain is near or soil is already wet.',
      expectedBenefitHi:
        'पानी की बर्बादी रोके बिना नमी व पशु स्वास्थ्य की रक्षा होती है।',
      cropContextAppliedEn: heatRisk.cropContextNoteEn || stageTagEn,
      cropContextAppliedHi: heatRisk.cropContextNoteHi || stageTagHi,
    });

    if (heatRisk.riskLevel === 'SEVERE' || heatRisk.riskLevel === 'WARNING') {
      duringEvent.push({
        id: 'DURING-HEAT-TIMING',
        category: 'HEAT_RISK',
        urgency: heatRisk.riskLevel,
        timingPhase: 'DURING',
        timingEn: `During hot daytime hours (${heatRisk.expectedWindowEn})`,
        timingHi: `दोपहर की तेज़ गर्मी के समय (${heatRisk.expectedWindowHi})`,
        titleEn: 'Shift Field Work to Cool Hours & Avoid Midday Sprays',
        titleHi: 'दोपहर में काम व छिड़काव रोकें, सुबह-शाम काम करें',
        observationBasis: 'COMBINED_CURRENT_AND_FORECAST',
        weatherObservationEn: heatRisk.weatherEvidenceEn,
        weatherObservationHi: heatRisk.weatherEvidenceHi,
        possibleThreatEn:
          'Midday spraying evaporates droplets before absorption and can scorch leaves; afternoon heavy work risks farmer heat exhaustion.',
        possibleThreatHi:
          'दोपहर के छिड़काव से पत्तियां झुलस सकती हैं, घोल उड़ जाता है और किसानों को तेज़ धूप से थकान/लू लग सकती है।',
        recommendedActionEn:
          'Shift fieldwork before 10:30 AM or after 4:30 PM, skip foliar sprays between 11:00 AM and 4:00 PM, and keep water cool for cattle/poultry.',
        recommendedActionHi:
          'खेत के कार्य सुबह 10:30 से पहले या शाम 4:30 के बाद करें, 11 से 4 बजे छिड़काव न करें और पशुओं को साफ ठंडा पानी पिलाएं।',
        expectedBenefitEn:
          'Prevents leaf scorch, saves spray solution, and safeguards farmer and livestock wellbeing.',
        expectedBenefitHi:
          'पत्तियां झुलसने से बचती हैं, दवाई बेकार नहीं जाती और किसान व पशु सुरक्षित रहते हैं।',
        cropContextAppliedEn: stageTagEn,
        cropContextAppliedHi: stageTagHi,
      });

      afterEvent.push({
        id: 'AFTER-HEAT-CHECK',
        category: 'HEAT_RISK',
        urgency: heatRisk.riskLevel,
        timingPhase: 'AFTER',
        timingEn: 'Early morning following hot afternoons',
        timingHi: 'गर्म दिनों के बाद अगली सुबह',
        titleEn: 'Inspect Morning Leaf Turgor & Topsoil Moisture',
        titleHi: 'सुबह फसल की ताज़गी व मिट्टी की नमी जांचें',
        observationBasis: 'FORECAST_RISK',
        weatherObservationEn: `Post-heat check after days >= 35°C (${heatRisk.weatherEvidenceEn}).`,
        weatherObservationHi: `35°C+ गर्म दिनों के बाद अगली सुबह जांच (${heatRisk.weatherEvidenceHi})।`,
        possibleThreatEn:
          'Plants recovering overnight is normal, but persistent morning wilting indicates genuine root-zone moisture deficit.',
        possibleThreatHi:
          'दोपहर में हल्का मुरझाना सामान्य हो सकता है, लेकिन यदि सुबह भी पत्तियां मुड़ी रहें तो जड़ों में नमी की कमी है।',
        recommendedActionEn:
          'Check if leaves stay curled at dawn and verify soil dryness at 5–7 cm before scheduling light evening irrigation.',
        recommendedActionHi:
          'सुबह पत्तियां मुड़ी दिखें तो 5–7 सेमी मिट्टी जांचकर शाम को हल्की सिंचाई की जरूरत तय करें।',
        expectedBenefitEn:
          'Distinguishes temporary midday heat wilt from true soil water deficit, avoiding over-irrigation.',
        expectedBenefitHi:
          'असली पानी की कमी की सही पहचान होती है और अनावश्यक सिंचाई से बचाव होता है।',
        cropContextAppliedEn: stageTagEn,
        cropContextAppliedHi: stageTagHi,
      });
    }
  }

  // ── 3. DRY SPELL & MOISTURE CONSERVATION (Nami Bachaav) ──────────────────────
  if (isActionableHazard(dryRisk) && dryRisk) {
    beforeEvent.push({
      id: 'PREP-DRY-CONSERVATION',
      category: 'DRY_SPELL_RISK',
      urgency: dryRisk.riskLevel,
      timingPhase: 'BEFORE',
      timingEn: `Ahead of prolonged dry-evaporative run (${dryRisk.expectedWindowEn})`,
      timingHi: `लगातार सूखे दिनों से पहले (${dryRisk.expectedWindowHi})`,
      titleEn: 'Prioritize Critical Crop Stages & Conserve Soil Moisture',
      titleHi: 'मुख्य अवस्थाओं को प्राथमिकता दें व नमी बचाएं',
      observationBasis: 'FORECAST_RISK',
      weatherObservationEn: dryRisk.weatherEvidenceEn,
      weatherObservationHi: dryRisk.weatherEvidenceHi,
      possibleThreatEn: dryRisk.agriculturalImpactEn,
      possibleThreatHi: dryRisk.agriculturalImpactHi,
      recommendedActionEn:
        'Check root-zone moisture before deciding irrigation; when water is limited, prioritize critical growth stages (flowering/grain filling), use locally available straw/residue mulch, and repair leaking water channels.',
      recommendedActionHi:
        'सिंचाई तय करने से पहले जड़ों की नमी देखें; पानी सीमित हो तो फूल/दाना भराव जैसी मुख्य अवस्थाओं को प्राथमिकता दें, नालियों का रिसाव रोकें और स्थानीय पुआल से मल्चिंग करें।',
      expectedBenefitEn:
        'Stretches limited irrigation supplies across critical yield-forming days and reduces bare-soil evaporation.',
      expectedBenefitHi:
        'कम पानी में भी फसल की मुख्य अवस्थाएं सुरक्षित रहती हैं और मिट्टी से भाप बनकर पानी उड़ना कम होता है।',
      cropContextAppliedEn: stageTagEn,
      cropContextAppliedHi: stageTagHi,
    });

    if (dryRisk.riskLevel === 'WARNING') {
      duringEvent.push({
        id: 'DURING-DRY-AVOID-LOSS',
        category: 'DRY_SPELL_RISK',
        urgency: dryRisk.riskLevel,
        timingPhase: 'DURING',
        timingEn: `During dry high-ET₀ stretch (${dryRisk.expectedWindowEn})`,
        timingHi: `सूखे व तेज़ वाष्पीकरण दौर में (${dryRisk.expectedWindowHi})`,
        titleEn: 'Avoid Deep Soil Turning & Midday Sprinkler Losses',
        titleHi: 'गहरी जुताई व दोपहर में छिड़काव सिंचाई से बचें',
        observationBasis: 'FORECAST_RISK',
        weatherObservationEn: dryRisk.weatherEvidenceEn,
        weatherObservationHi: dryRisk.weatherEvidenceHi,
        possibleThreatEn:
          'Deep ploughing exposes moist subsoil to dry air; midday irrigation loses a high fraction to direct evaporation.',
        possibleThreatHi:
          'सूखे दिनों में गहरी जुताई से नीचे की नमी उड़ जाती है और दोपहर की सिंचाई में काफी पानी भाप बन जाता है।',
        recommendedActionEn:
          'Avoid unnecessary deep ploughing, maintain surface mulch cover, and irrigate only during calm early-morning or evening hours after checking root moisture.',
        recommendedActionHi:
          'बिना जरूरत गहरी जुताई न करें, मल्च बनाए रखें और नमी जांचकर केवल सुबह या शाम को ही सिंचाई करें।',
        expectedBenefitEn:
          'Preserves residual subsoil moisture and cuts avoidable irrigation water losses.',
        expectedBenefitHi:
          'ज़मीन की बची नमी सुरक्षित रहती है और पानी व डीजल/बिजली की बचत होती है।',
        cropContextAppliedEn: stageTagEn,
        cropContextAppliedHi: stageTagHi,
      });

      afterEvent.push({
        id: 'AFTER-DRY-RECOVERY',
        category: 'DRY_SPELL_RISK',
        urgency: dryRisk.riskLevel,
        timingPhase: 'AFTER',
        timingEn: 'After dry spell breaks or after targeted irrigation',
        timingHi: `सूखे दौर के बाद या सिंचाई के बाद`,
        titleEn: 'Re-check Crop Recovery & Mulch Continuity',
        titleHi: 'सिंचाई/बारिश के बाद फसल की स्थिति व मल्च जांचें',
        observationBasis: 'FORECAST_RISK',
        weatherObservationEn: `After consecutive high-ET₀ dry period (${dryRisk.weatherEvidenceEn}).`,
        weatherObservationHi: `सूखे व तेज़ वाष्पीकरण दौर (${dryRisk.weatherEvidenceHi}) के बाद।`,
        possibleThreatEn:
          'Sudden heavy irrigation after severe drying can stress roots or cause cracking and nutrient lockup.',
        possibleThreatHi:
          'सूखी ज़मीन में अचानक बहुत ज़्यादा पानी भरने से जड़ों को झटका लग सकता है।',
        recommendedActionEn:
          'Inspect whether leaves recover turgor after measured wetting/rain, and top up disturbed mulch gaps along crop rows.',
        recommendedActionHi:
          'हल्की नमी मिलने के बाद पत्तियों में सुधार देखें और कतारों के बीच हटी हुई मल्च को फिर से ठीक करें।',
        expectedBenefitEn:
          'Supports steady root recovery without waterlogging shock.',
        expectedBenefitHi:
          'जड़ों को बिना नुकसान पहुंचे संतुलित नमी मिलती रहती है।',
        cropContextAppliedEn: stageTagEn,
        cropContextAppliedHi: stageTagHi,
      });
    }
  }

  // ── 4. STRONG WIND PREPAREDNESS (Tez Hawa se Suraksha) ──────────────────────
  if (isActionableHazard(windRisk) && windRisk) {
    beforeEvent.push({
      id: 'PREP-WIND-SUPPORTS',
      category: 'STRONG_WIND_RISK',
      urgency: windRisk.riskLevel,
      timingPhase: 'BEFORE',
      timingEn: `Before windy period (${windRisk.expectedWindowEn})`,
      timingHi: `तेज़ हवा चलने से पहले (${windRisk.expectedWindowHi})`,
      titleEn: 'Strengthen Crop Supports & Secure Loose Farm Gear',
      titleHi: 'फसल के सहारे मज़बूत करें व खुला सामान बांधें',
      observationBasis: 'FORECAST_RISK',
      weatherObservationEn: windRisk.weatherEvidenceEn,
      weatherObservationHi: windRisk.weatherEvidenceHi,
      possibleThreatEn: windRisk.agriculturalImpactEn,
      possibleThreatHi: windRisk.agriculturalImpactHi,
      recommendedActionEn:
        'Inspect vulnerable tall crops, vine trellises, weak stakes, shed sheets, tarpaulins, and loose equipment; anchor or move lightweight gear indoors and skip heavy irrigation before >= 20 km/h winds.',
      recommendedActionHi:
        'ऊंची फसलों व बेलदार पौधों के मचान-खंभे मज़बूत करें, ढीली तिरपाल व कृषि उपकरण सुरक्षित बांधें/अंदर रखें और >= 20 किमी/घंटा हवा से पहले भारी सिंचाई न करें।',
      expectedBenefitEn:
        'Reduces crop lodging, trellis collapse, and torn storage covers.',
      expectedBenefitHi:
        'फसल गिरने, मचान टूटने और तिरपाल/शेड को होने वाले नुकसान में कमी आती है।',
      cropContextAppliedEn: stageTagEn,
      cropContextAppliedHi: stageTagHi,
    });

    if (windRisk.riskLevel === 'WARNING') {
      duringEvent.push({
        id: 'DURING-WIND-SAFETY',
        category: 'STRONG_WIND_RISK',
        urgency: windRisk.riskLevel,
        timingPhase: 'DURING',
        timingEn: `During strong winds (${windRisk.expectedWindowEn})`,
        timingHi: `तेज़ हवा के दौरान (${windRisk.expectedWindowHi})`,
        titleEn: 'Suspend Spraying & Avoid Hazardous Outdoor Work',
        titleHi: 'छिड़काव बंद रखें और तेज़ झोंकों में सुरक्षित रहें',
        observationBasis: 'FORECAST_RISK',
        weatherObservationEn: windRisk.weatherEvidenceEn,
        weatherObservationHi: windRisk.weatherEvidenceHi,
        possibleThreatEn:
          'Pesticide/nutrient spraying drifts off-target; strong gusts near weak trees, sheds, or lightning endanger farmers.',
        possibleThreatHi:
          'तेज़ हवा में दवा का घोल उड़ जाता है और पेड़, टिन शेड या बिजली के खंभों के पास काम करना खतरनाक होता है।',
        recommendedActionEn:
          'Do not spray any chemicals during windy hours, stay indoors if sudden gusts or lightning develop, and follow local official safety instructions.',
        recommendedActionHi:
          'तेज़ हवा में कोई भी छिड़काव न करें; तेज़ झोंके या बिजली चमकने पर खुले खेत से सुरक्षित स्थान पर आ जाएं और आधिकारिक निर्देश मानें।',
        expectedBenefitEn:
          'Prevents chemical drift waste and reduces physical injury risk.',
        expectedBenefitHi:
          'दवा की बर्बादी रुकती है और किसान व पशुओं की सुरक्षा बनी रहती है।',
        cropContextAppliedEn: stageTagEn,
        cropContextAppliedHi: stageTagHi,
      });

      afterEvent.push({
        id: 'AFTER-WIND-RECOVERY',
        category: 'STRONG_WIND_RISK',
        urgency: windRisk.riskLevel,
        timingPhase: 'AFTER',
        timingEn: 'Once wind calms down',
        timingHi: 'हवा शांत होने के बाद',
        titleEn: 'Inspect Lodged Plants, Stakes & Covers',
        titleHi: 'गिरी हुई फसल, खंभों व छप्पर की जांच करें',
        observationBasis: 'FORECAST_RISK',
        weatherObservationEn: `Following forecast >= 20 km/h wind period (${windRisk.weatherEvidenceEn}).`,
        weatherObservationHi: `तेज़ हवा (${windRisk.weatherEvidenceHi}) थमने के बाद।`,
        possibleThreatEn:
          'Broken supports or leaning stems reduce light interception and invite soil-borne rot if touching wet soil.',
        possibleThreatHi:
          'टूटे मचान या झुके पौधे गीली मिट्टी से लगकर सड़ सकते हैं और उपज घट सकती है।',
        recommendedActionEn:
          'Re-tie loosened trellises, clear fallen branches safely, and gently prop tall stalks only where roots will not snap.',
        recommendedActionHi:
          'ढीले पड़े मचान-रस्सियां फिर से बांधें, टूटी टहनियां हटाएं और बिना जड़ तोड़े झुकी फसल को सहारा दें।',
        expectedBenefitEn:
          'Helps partially lodged crops recover upright canopy exposure and prevents storage roof leaks.',
        expectedBenefitHi:
          'फसल को फिर से सीधी बढ़वार व हवा मिलती है और नुकसान सीमित रहता है।',
        cropContextAppliedEn: stageTagEn,
        cropContextAppliedHi: stageTagHi,
      });
    }
  }

  // ── 5. CONDITIONAL COLD NIGHT PREPAREDNESS (Thandi Raat ki Savdhani) ──────────
  if (isActionableHazard(coldRisk) && coldRisk) {
    beforeEvent.push({
      id: 'PREP-COLD-NURSERY',
      category: 'COLD_RISK',
      urgency: coldRisk.riskLevel,
      timingPhase: 'BEFORE',
      timingEn: `Before cold nights (${coldRisk.expectedWindowEn})`,
      timingHi: `ठंडी रातों से पहले (${coldRisk.expectedWindowHi})`,
      titleEn: 'Protect Sensitive Nurseries & Check Animal Shelter',
      titleHi: 'नाज़ुक नर्सरी ढकें व पशु आश्रय जांचें',
      observationBasis: 'FORECAST_RISK',
      weatherObservationEn: coldRisk.weatherEvidenceEn,
      weatherObservationHi: coldRisk.weatherEvidenceHi,
      possibleThreatEn: coldRisk.agriculturalImpactEn,
      possibleThreatHi: coldRisk.agriculturalImpactHi,
      recommendedActionEn:
        'Prepare local thatch/low covers for young nurseries or tender vegetables, close cold drafts in animal sheds, and check soil moisture calmly before evening.',
      recommendedActionHi:
        'नर्सरी व नाज़ुक सब्ज़ी पौधों पर रात में स्थानीय पलवार या लो-टनल ढकने की तैयारी करें, पशुशाला की ठंडी हवा रोकें और शाम से पहले नमी जांचें।',
      expectedBenefitEn:
        'Reduces chilling stress on tender seedlings and keeps young livestock warm overnight.',
      expectedBenefitHi:
        'नाज़ुक पौध व छोटे पशु रात की ठंड के झटके से सुरक्षित रहते हैं।',
      cropContextAppliedEn: coldRisk.cropContextNoteEn || stageTagEn,
      cropContextAppliedHi: coldRisk.cropContextNoteHi || stageTagHi,
    });

    if (coldRisk.riskLevel === 'WARNING') {
      duringEvent.push({
        id: 'DURING-COLD-NIGHT',
        category: 'COLD_RISK',
        urgency: coldRisk.riskLevel,
        timingPhase: 'DURING',
        timingEn: `During cold nights & foggy mornings (${coldRisk.expectedWindowEn})`,
        timingHi: `ठंडी रात व कोहरे वाली सुबह में (${coldRisk.expectedWindowHi})`,
        titleEn: 'Keep Covers Closed Overnight & Delay Cold-Morning Sprays',
        titleHi: 'रात में ढकाव रखें व ठंडे कोहरे में स्प्रे टालें',
        observationBasis: 'FORECAST_RISK',
        weatherObservationEn: coldRisk.weatherEvidenceEn,
        weatherObservationHi: coldRisk.weatherEvidenceHi,
        possibleThreatEn:
          'General precaution: uncovered tender nurseries lose heat on calm clear nights; spraying during dense cold fog delays drying (exact frost risk depends on local field surface conditions).',
        possibleThreatHi:
          'सामान्य सावधानी: खुली नर्सरी में रात की ठंड लगती है और कोहरे में किया स्प्रे देर तक जमा रह सकता है (सटीक पाला स्थिति स्थानीय खेत पर निर्भर होती है)।',
        recommendedActionEn:
          'Keep temporary nursery covers/shed curtains closed until morning sun warms the air, and skip morning sprays during cold fog.',
        recommendedActionHi:
          'धूप निकलकर हवा हल्की गर्म होने तक नर्सरी व पशुशाला का ढकाव रखें और कोहरे भरी ठंडी सुबह में स्प्रे न करें।',
        expectedBenefitEn:
          'Helps buffer tender nurseries and livestock against pre-dawn temperature drops.',
        expectedBenefitHi:
          'भोर के सबसे ठंडे समय में पौधों और पशुओं को ठंड से सुरक्षा मिलती है।',
        cropContextAppliedEn: stageTagEn,
        cropContextAppliedHi: stageTagHi,
      });

      afterEvent.push({
        id: 'AFTER-COLD-INSPECT',
        category: 'COLD_RISK',
        urgency: coldRisk.riskLevel,
        timingPhase: 'AFTER',
        timingEn: 'Late morning once temperature rises',
        timingHi: 'धूप निकलने पर सुबह देर से',
        titleEn: 'Uncover Nurseries & Check Leaves Before Acting',
        titleHi: 'धूप निकलने पर नर्सरी खोलें व पत्तियां जांचें',
        observationBasis: 'FORECAST_RISK',
        weatherObservationEn: `Morning follow-up after <= 4°C 2m forecast nights (${coldRisk.weatherEvidenceEn}).`,
        weatherObservationHi: `<= 4°C ठंडी रात के बाद सुबह की जांच (${coldRisk.weatherEvidenceHi})।`,
        possibleThreatEn:
          'Leaving thatch/plastic covers sealed under bright daytime sun traps heat and humidity inside.',
        possibleThreatHi:
          'धूप में ढकाव बंद रहने से पौध के अंदर गर्मी व नमी बढ़कर नुकसान कर सकती है।',
        recommendedActionEn:
          'Remove or ventilate overnight covers once sun warms the field, and inspect leaves directly for chilling spots before consulting local KVK if injury appears.',
        recommendedActionHi:
          'धूप निकलने पर पौध का ढकाव खोलकर हवा लगने दें और पत्तियों की प्रत्यक्ष जांच के बाद ही कोई उपचार चुनें।',
        expectedBenefitEn:
          'Prevents daytime overheating inside covers and avoids guesswork.',
        expectedBenefitHi:
          'दिन में ढकाव के अंदर अधिक गर्मी से बचाव होता है और फसल नुकसान की सही जांच हो पाती है।',
        cropContextAppliedEn: stageTagEn,
        cropContextAppliedHi: stageTagHi,
      });
    }
  }

  // ── "Abhi Kya Karein" (doNow) aur #1 Priority Spotlight Assemble Karein ─────
  if (isStale) {
    doNow.unshift({
      id: 'NOW-VERIFY-STALE-DATA',
      category: 'GENERAL_MONITORING',
      urgency: 'WARNING',
      timingPhase: 'NOW',
      timingEn: 'Immediately (Stale cached data shown)',
      timingHi: 'तुरंत अभी (पुराना डेटा दिखाया जा रहा है)',
      titleEn: 'Verify Local Sky, Wind & Soil Before Acting',
      titleHi: 'किसी बड़े निर्णय से पहले खेत का ताज़ा मौसम स्वयं जांचें',
      observationBasis: 'DATA_GAP_NOTICE',
      weatherObservationEn: `Live weather refresh failed; currently viewing ${ageHours ?? '?'}h old cached data.`,
      weatherObservationHi: `ताज़ा मौसम सेवा उपलब्ध नहीं है; अभी ${ageHours ?? '?'} घंटे पुराना डेटा दिख रहा है।`,
      possibleThreatEn:
        'Weather may have shifted since the last cached update, making timed sprays or irrigation risky.',
      possibleThreatHi:
        'पिछले अपडेट के बाद हवा, बादल या बारिश की स्थिति बदल चुकी हो सकती है।',
      recommendedActionEn:
        'Confirm actual wind speed (< 10–12 km/h for spraying), cloud cover, and topsoil moisture (5–7 cm) directly on-farm, and refresh weather once connectivity returns.',
      recommendedActionHi:
        'खेत में जाकर अभी की हवा, बादल और 5–7 सेमी मिट्टी की नमी देखकर ही काम तय करें और नेटवर्क आने पर पेज रिफ्रेश करें।',
      expectedBenefitEn:
        'Prevents acting on outdated conditions and reduces costly fieldwork mistakes.',
      expectedBenefitHi:
        'पुराने डेटा पर गलत निर्णय लेने से बचाव होता है।',
      cropContextAppliedEn: stageTagEn,
      cropContextAppliedHi: stageTagHi,
    });
  } else if (doNow.length === 0) {
    // Agar urgent ho toh aaj ke liye sabse zaroori forecast preparation step chunein,
    // warna bina faaltu spam kiye shaant monitoring advice dikhayein.
    const urgentPrep = [...beforeEvent].sort(
      (a, b) => (a.urgency === 'SEVERE' ? 1 : a.urgency === 'WARNING' ? 2 : 3) - (b.urgency === 'SEVERE' ? 1 : b.urgency === 'WARNING' ? 2 : 3)
    )[0];

    if (urgentPrep && (urgentPrep.urgency === 'SEVERE' || urgentPrep.urgency === 'WARNING')) {
      doNow.push({
        ...urgentPrep,
        id: `NOW-PRIORITY-${urgentPrep.id}`,
        timingPhase: 'NOW',
        timingEn: `Start today ahead of forecast (${urgentPrep.timingEn})`,
        timingHi: `आज से शुरू करें (${urgentPrep.timingHi})`,
      });
    } else if (missingDataChecksEn.length > 0 && beforeEvent.length === 0) {
      doNow.push({
        id: 'NOW-MISSING-DATA-CHECK',
        category: 'GENERAL_MONITORING',
        urgency: 'INSUFFICIENT_DATA',
        timingPhase: 'NOW',
        timingEn: 'Before planning today’s fieldwork',
        timingHi: 'आज के खेत कार्य से पहले',
        titleEn: 'Inspect Soil Moisture & Local Weather on Farm',
        titleHi: 'अधूरे डेटा के कारण खेत में नमी व मौसम स्वयं जांचें',
        observationBasis: 'DATA_GAP_NOTICE',
        weatherObservationEn:
          'One or more forecast weather inputs are missing, so full hazard screening cannot confirm low risk.',
        weatherObservationHi:
          'पूर्वानुमान के कुछ जरूरी मौसम आंकड़े उपलब्ध नहीं हैं, इसलिए कम जोखिम की पुष्टि नहीं की जा सकती।',
        possibleThreatEn:
          'Assuming conditions are safe without complete temperature, rain, ET₀, or wind data can lead to mistimed irrigation or spray drift.',
        possibleThreatHi:
          'अधूरे मौसम आंकड़ों के आधार पर छिड़काव या सिंचाई करने से नुकसान हो सकता है।',
        recommendedActionEn:
          'Check 5–7 cm topsoil moisture by hand, watch local sky/wind (< 10–12 km/h before spraying), and switch forecast days to 7+ if available.',
        recommendedActionHi:
          'हाथ से 5–7 सेमी गहराई की मिट्टी की नमी जांचें, स्थानीय हवा (< 10–12 किमी/घंटा) व बादल देखें।',
        expectedBenefitEn:
          'Keeps field decisions grounded in actual farm observations rather than incomplete data gaps.',
        expectedBenefitHi:
          'अधूरे डेटा के बजाय वास्तविक खेत स्थिति से सही निर्णय लेने में मदद मिलती है।',
        cropContextAppliedEn: stageTagEn,
        cropContextAppliedHi: stageTagHi,
      });
    } else {
      doNow.push({
        id: 'NOW-CALM-MONITORING',
        category: 'GENERAL_MONITORING',
        urgency: 'LOW',
        timingPhase: 'NOW',
        timingEn: 'Routine daily farm check (Today)',
        timingHi: 'दैनिक सामान्य खेत निगरानी (आज)',
        titleEn: 'Routine Soil & Breeze Check Before Any Task',
        titleHi: 'सामान्य स्थिति — काम से पहले केवल नमी व हवा जांचें',
        observationBasis: current ? 'COMBINED_CURRENT_AND_FORECAST' : 'FORECAST_RISK',
        weatherObservationEn: currentSituation.summaryEn,
        weatherObservationHi: currentSituation.summaryHi,
        possibleThreatEn:
          'No severe weather hazard is flagged right now; however, premature irrigation or gusty afternoon spraying can still waste resources.',
        possibleThreatHi:
          'अभी कोई बड़ा मौसमी खतरा नहीं दिख रहा, फिर भी बिना जांचे सिंचाई या हल्की तेज़ हवा में स्प्रे से नुकसान हो सकता है।',
        recommendedActionEn:
          'Proceed with routine weeding, scouting, or crop care; verify 5–7 cm root-zone moisture before irrigating and < 10–12 km/h calm air before spraying.',
        recommendedActionHi:
          'सामान्य निंदाई-गुड़ाई व फसल निगरानी जारी रखें; सिंचाई से पहले 5–7 सेमी मिट्टी की नमी और स्प्रे से पहले शांत हवा (< 10–12 किमी/घंटा) अवश्य जांचें।',
        expectedBenefitEn:
          'Saves water, avoids unnecessary sprays, and catches localized pest or moisture changes early.',
        expectedBenefitHi:
          'पानी व दवा की बचत होती है और खेत में शुरुआती बदलाव समय पर दिख जाते हैं।',
        cropContextAppliedEn: stageTagEn,
        cropContextAppliedHi: stageTagHi,
      });
    }
  }

  const mostRelevantImmediateAction = doNow[0] ?? null;

  return {
    generatedAt: retrievedAt,
    isStale,
    staleAgeHours: ageHours ?? null,
    sourceName: 'Open-Meteo Weather Data + Internal Krishi Setu Agronomic Guidance Rules',
    sourceAttribution: 'Weather data by Open-Meteo.com (CC BY 4.0)',
    advisoryOrigin: 'INTERNAL_THRESHOLD_HEURISTIC',
    currentSituation,
    cropContext: cropDisclosure,
    mostRelevantImmediateAction,
    doNow,
    beforeEvent,
    duringEvent,
    afterEvent,
    missingDataChecksEn,
    missingDataChecksHi,
  };
}
