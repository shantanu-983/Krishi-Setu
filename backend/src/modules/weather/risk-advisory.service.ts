/**
 * Krishi Setu — Weather Risk & Farmer Action Advisory Service (MVP)
 *
 * Yeh service Open-Meteo daily forecast data ko 5 farmer-friendly risk categories
 * (Heat, Heavy Rainfall, Dry Spell, Strong Wind, aur Conditional Cold Precaution) mein
 * translate karti hai, sirf existing validated meteorological thresholds ka upyog karke.
 *
 * STRICT SAFETY & HONESTY RULES:
 *  - Missing (`null`) weather inputs par hamesha `INSUFFICIENT_DATA` return hota hai (`LOW` nahi).
 *  - Missing precipitation ya temperature ko kabhi `0` mein convert nahi kiya jata.
 *  - Bina verified data ke cyclone, flood, hailstorm, ya frost prediction ka dawa nahi kiya jata.
 *  - Internal heuristic thresholds ko kabhi official IMD alerts ke roop mein nahi dikhaya jata.
 *  - Koi unverified pesticide/fertilizer dosage ya CRI/MOS/COS composite score nahi diya jata.
 *  - Historical ERA5 observations par kabhi live risk warnings trigger nahi hotin.
 */

import { DailyWeatherInput } from './advisory.service';

export type FarmerRiskLevel =
  | 'SEVERE'
  | 'WARNING'
  | 'WATCH'
  | 'LOW'
  | 'INSUFFICIENT_DATA';

export type FarmerRiskCategory =
  | 'HEAT_RISK'
  | 'HEAVY_RAIN_RISK'
  | 'DRY_SPELL_RISK'
  | 'STRONG_WIND_RISK'
  | 'COLD_RISK';

export type CropGrowthStage =
  | 'SEEDLING'
  | 'VEGETATIVE'
  | 'FLOWERING'
  | 'GRAIN_FILLING'
  | 'MATURITY'
  | 'HARVEST_READY';

export interface FarmerCropContext {
  cropName?: string;
  localName?: string;
  conditionsVerified?: boolean;
  verifiedMaxTempC?: number;
  verifiedMinTempC?: number;
  waterRequirement?: string;
  sourceReference?: string;
  isIrrigated?: boolean;
  irrigationSource?: string;
  growthStage?: CropGrowthStage;
}

export interface FarmerSafetyAdvisory {
  id: FarmerRiskCategory;
  riskLevel: FarmerRiskLevel;
  priorityOrder: number; // Kam number = zyada urgency (1: SEVERE .. 5: LOW)
  titleEn: string;
  titleHi: string;
  expectedWindowEn: string;
  expectedWindowHi: string;
  applicableDates: string[];
  weatherEvidenceEn: string;
  weatherEvidenceHi: string;
  observedValues: Record<string, string | number | null>;
  agriculturalImpactEn: string;
  agriculturalImpactHi: string;
  doActionsEn: string[];
  doActionsHi: string[];
  avoidActionsEn: string[];
  avoidActionsHi: string[];
  cropContextNoteEn?: string;
  cropContextNoteHi?: string;
  sourceName: string;
  advisoryOrigin: 'INTERNAL_THRESHOLD_HEURISTIC';
  thresholdRule: string;
  thresholdSource: string;
  lastUpdated: string;
  isStale: boolean;
}

export interface OfficialDisasterAlertsStatus {
  available: false;
  status: 'NOT_INTEGRATED';
  sourceName: string;
  supportedHazardsClaimed: string[];
  messageEn: string;
  messageHi: string;
}

const LEVEL_PRIORITY: Record<FarmerRiskLevel, number> = {
  SEVERE: 1,
  WARNING: 2,
  WATCH: 3,
  INSUFFICIENT_DATA: 4,
  LOW: 5,
};

function isFiniteNum(v: number | null | undefined): v is number {
  return v !== null && v !== undefined && typeof v === 'number' && Number.isFinite(v);
}

function formatDateSpan(dates: string[]): { en: string; hi: string } {
  if (!dates || dates.length === 0) {
    return { en: 'Within forecast window', hi: 'पूर्वानुमान अवधि में' };
  }
  if (dates.length === 1) {
    return { en: `On ${dates[0]}`, hi: `${dates[0]} को` };
  }
  return {
    en: `${dates[0]} to ${dates[dates.length - 1]} (${dates.length} day(s))`,
    hi: `${dates[0]} से ${dates[dates.length - 1]} (${dates.length} दिन)`,
  };
}

export function buildOfficialDisasterAlertsStatus(): OfficialDisasterAlertsStatus {
  return {
    available: false,
    status: 'NOT_INTEGRATED',
    sourceName: 'Official IMD Severe Weather / Disaster Alert Feed',
    supportedHazardsClaimed: [],
    messageEn:
      'Official IMD disaster-alert integration is not yet connected. Krishi Setu does not claim cyclone, flood, hailstorm, or frost predictions. Safety cards above are internal meteorological threshold precautions derived from Open-Meteo forecasts.',
    messageHi:
      'आधिकारिक सरकारी (IMD) आपदा चेतावनी प्रणाली अभी जुड़ी नहीं है। कृषि सेतु चक्रवात, बाढ़, ओलावृष्टि या पाला गिरने की आधिकारिक भविष्यवाणी नहीं करता। ऊपर दी गई सलाह केवल Open-Meteo मौसम डेटा और आंतरिक सावधानी सीमाओं पर आधारित है।',
  };
}

export function generateFarmerSafetyAdvisories(
  days: DailyWeatherInput[],
  options: {
    retrievedAt: string;
    isStale: boolean;
    cropContext?: FarmerCropContext;
  }
): FarmerSafetyAdvisory[] {
  if (!days || days.length === 0) return [];

  const { retrievedAt, isStale, cropContext } = options;
  const baseSource = 'Weather data by Open-Meteo.com (Internal Krishi Setu Rules)';
  const list: FarmerSafetyAdvisory[] = [];

  // ── 1. HEAT RISK (maxTempC >= 35°C ya >= 40°C checks) ────────────────────────
  const validMaxTemps = days.filter((d) => isFiniteNum(d.maxTempC));
  const missingMaxCount = days.length - validMaxTemps.length;
  const heatSevereDays = validMaxTemps.filter((d) => (d.maxTempC as number) >= 40);
  const heatWarnDays = validMaxTemps.filter(
    (d) => (d.maxTempC as number) >= 35 && (d.maxTempC as number) < 40
  );
  const heatWatchDays = validMaxTemps.filter(
    (d) => (d.maxTempC as number) >= 32 && (d.maxTempC as number) < 35
  );

  const peakHeat =
    validMaxTemps.length > 0
      ? Math.max(...validMaxTemps.map((d) => d.maxTempC as number))
      : null;

  let heatLevel: FarmerRiskLevel;
  let heatDates: string[] = [];
  if (heatSevereDays.length > 0) {
    heatLevel = 'SEVERE';
    heatDates = heatSevereDays.map((d) => d.date);
  } else if (heatWarnDays.length > 0) {
    heatLevel = 'WARNING';
    heatDates = heatWarnDays.map((d) => d.date);
  } else if (heatWatchDays.length > 0) {
    heatLevel = 'WATCH';
    heatDates = heatWatchDays.map((d) => d.date);
  } else if (validMaxTemps.length === 0 || missingMaxCount > 0) {
    heatLevel = 'INSUFFICIENT_DATA';
  } else {
    heatLevel = 'LOW';
    heatDates = days.map((d) => d.date);
  }

  const heatWindow =
    heatLevel === 'INSUFFICIENT_DATA'
      ? {
          en: `${missingMaxCount} of ${days.length} day(s) missing temperature data`,
          hi: `${days.length} में से ${missingMaxCount} दिन तापमान डेटा उपलब्ध नहीं`,
        }
      : heatLevel === 'LOW'
      ? { en: `All ${days.length} forecast day(s) < 32°C`, hi: `सभी ${days.length} दिन तापमान 32°C से कम` }
      : formatDateSpan(heatDates);

  let heatCropNoteEn: string | undefined;
  let heatCropNoteHi: string | undefined;
  if (
    cropContext?.conditionsVerified === true &&
    cropContext?.cropName &&
    isFiniteNum(cropContext.verifiedMaxTempC) &&
    peakHeat !== null
  ) {
    if (peakHeat > cropContext.verifiedMaxTempC) {
      heatCropNoteEn = `Verified database crop reference (${cropContext.cropName}, ${cropContext.sourceReference || 'ICAR Crop Reference'}) lists comfortable max temp up to ${cropContext.verifiedMaxTempC}°C; forecast peak (${peakHeat}°C) exceeds this range.`;
      heatCropNoteHi = `डेटाबेस में सत्यापित ${cropContext.localName || cropContext.cropName} मानक के अनुसार उपयुक्त अधिकतम सीमा ${cropContext.verifiedMaxTempC}°C है; अनुमानित तापमान (${peakHeat}°C) इससे ऊपर जा सकता है।`;
    } else {
      heatCropNoteEn = `Verified database crop reference (${cropContext.cropName}) lists upper temperature comfort up to ${cropContext.verifiedMaxTempC}°C; forecast peak (${peakHeat}°C) stays within this range.`;
      heatCropNoteHi = `डेटाबेस में सत्यापित ${cropContext.localName || cropContext.cropName} की ऊपरी तापमान सीमा ${cropContext.verifiedMaxTempC}°C है; अनुमानित तापमान (${peakHeat}°C) इस सीमा के भीतर है।`;
    }
  }

  list.push({
    id: 'HEAT_RISK',
    riskLevel: heatLevel,
    priorityOrder: LEVEL_PRIORITY[heatLevel],
    titleEn: 'Daytime Heat Risk',
    titleHi: 'तेज़ गर्मी का जोखिम',
    expectedWindowEn: heatWindow.en,
    expectedWindowHi: heatWindow.hi,
    applicableDates: heatDates,
    weatherEvidenceEn:
      peakHeat === null
        ? 'Daily maximum temperature is unavailable across the forecast window.'
        : `Peak forecast max temperature: ${peakHeat}°C${missingMaxCount > 0 ? ` (${missingMaxCount} day(s) missing)` : ''}.`,
    weatherEvidenceHi:
      peakHeat === null
        ? 'पूर्वानुमान अवधि में अधिकतम तापमान उपलब्ध नहीं है।'
        : `अनुमानित अधिकतम तापमान: ${peakHeat}°C${missingMaxCount > 0 ? ` (${missingMaxCount} दिन डेटा अनुपलब्ध)` : ''}।`,
    observedValues: { peakMaxTempC: peakHeat, missingDays: missingMaxCount },
    agriculturalImpactEn:
      heatLevel === 'SEVERE' || heatLevel === 'WARNING'
        ? 'High daytime heat increases soil evaporation and plant water loss, which can cause midday wilting or stress sensitive flowering/grain stages.'
        : heatLevel === 'WATCH'
        ? 'Warm afternoon temperatures may slightly increase crop water demand and spray droplet evaporation at noon.'
        : heatLevel === 'INSUFFICIENT_DATA'
        ? 'Cannot confirm safe daytime heat level because temperature values are missing for one or more days.'
        : 'Daytime temperatures stay within mild limits without acute heat stress.',
    agriculturalImpactHi:
      heatLevel === 'SEVERE' || heatLevel === 'WARNING'
        ? 'दिन में अधिक गर्मी से मिट्टी की नमी तेजी से सूखती है और फसल मुरझाने या फूल/दाने भरने के समय तनाव बढ़ सकता है।'
        : heatLevel === 'WATCH'
        ? 'दोपहर में हल्की तेज़ धूप से पानी की आवश्यकता बढ़ सकती है और दोपहर का छिड़काव जल्दी सूख सकता है।'
        : heatLevel === 'INSUFFICIENT_DATA'
        ? 'कुछ दिनों का तापमान डेटा न होने के कारण गर्मी का कम जोखिम घोषित नहीं किया जा सकता।'
        : 'दिन का तापमान सामान्य सीमा में है, तेज़ गर्मी के तनाव की संभावना कम है।',
    doActionsEn:
      heatLevel === 'INSUFFICIENT_DATA'
        ? ['Check local temperature observations directly on the farm before planning midday spraying or irrigation.']
        : heatLevel === 'LOW'
        ? ['Continue normal field inspections; check topsoil moisture before deciding irrigation.']
        : [
            days.some((d) => isFiniteNum(d.precipitationSumMm) && d.precipitationSumMm >= 15.6)
              ? 'Rainfall is forecast within this window — check root-zone soil moisture first and avoid irrigating ahead of rain.'
              : cropContext?.isIrrigated === false
              ? 'Rainfed field: inspect soil moisture and conserve remaining moisture with organic mulch or shallow inter-cultivation where feasible.'
              : 'Inspect root-zone soil moisture (5–7 cm) first; only if dry and crop needs water, plan light early-morning or evening irrigation.',
            'Complete labor-intensive field work before 10:30 AM or after 4:30 PM, and keep shaded water ready for livestock.',
          ],
    doActionsHi:
      heatLevel === 'INSUFFICIENT_DATA'
        ? ['दोपहर के कृषि कार्य या सिंचाई से पहले खेत में स्थानीय तापमान और मिट्टी की नमी स्वयं जांचें।']
        : heatLevel === 'LOW'
        ? ['फसल की नियमित निगरानी रखें और सिंचाई से पहले मिट्टी की नमी अवश्य जांचें।']
        : [
            days.some((d) => isFiniteNum(d.precipitationSumMm) && d.precipitationSumMm >= 15.6)
              ? 'आगे बारिश का अनुमान है — पहले जड़ क्षेत्र की नमी जांचें और बारिश से ठीक पहले अनावश्यक सिंचाई न करें।'
              : cropContext?.isIrrigated === false
              ? 'असिंचित खेत: पहले मिट्टी की नमी जांचें; बची नमी बचाने के लिए पलवार (मल्च) का उपयोग करें।'
              : 'पहले 5–7 सेमी गहराई में मिट्टी की नमी जांचें; सूखा दिखने और जरूरत होने पर ही सुबह या शाम हल्की सिंचाई करें।',
            'मेहनत वाला कार्य सुबह 10:30 से पहले या शाम 4:30 के बाद करें और पशुओं के लिए छाया व ठंडे पानी की व्यवस्था रखें।',
          ],
    avoidActionsEn:
      heatLevel === 'LOW' || heatLevel === 'INSUFFICIENT_DATA'
        ? ['Do not apply foliar sprays during peak afternoon sunshine.']
        : [
            'Avoid foliar spraying between 11:00 AM and 4:00 PM to prevent rapid evaporation and leaf scorch.',
            'Never irrigate solely because daytime air is warm if root-zone soil is still moist or rain is imminent.',
          ],
    avoidActionsHi:
      heatLevel === 'LOW' || heatLevel === 'INSUFFICIENT_DATA'
        ? ['तेज़ दोपहर की धूप में पत्तियों पर छिड़काव करने से बचें।']
        : [
            'सुबह 11 बजे से शाम 4 बजे के बीच तेज़ धूप में पत्तियों पर छिड़काव न करें (पत्तियां झुलस सकती हैं)।',
            'केवल तेज़ धूप देखकर सिंचाई न करें — यदि जड़ों में नमी है या बारिश आने वाली है तो सिंचाई रोकें।',
          ],
    cropContextNoteEn: heatCropNoteEn,
    cropContextNoteHi: heatCropNoteHi,
    sourceName: baseSource,
    advisoryOrigin: 'INTERNAL_THRESHOLD_HEURISTIC',
    thresholdRule: 'SEVERE >= 40°C (single-day heat screening) | WARNING 35–39.9°C | WATCH 32–34.9°C | LOW < 32°C',
    thresholdSource:
      'Simplified single-day 40°C screening heuristic inspired by IMD plains baseline (official IMD Heat Wave requires +4.5°C normal departure across 2+ days/stations and 37°C/30°C coastal/hill bases) + Krishi Setu ADV-HEAT-01 (35°C) / ADV-SPRAY-01 ceiling (32°C).',
    lastUpdated: retrievedAt,
    isStale,
  });

  // ── 2. HEAVY RAINFALL RISK (daily ya 3-day cumulative precipitationSumMm) ───
  const validRainDays = days.filter((d) => isFiniteNum(d.precipitationSumMm));
  const missingRainCount = days.length - validRainDays.length;
  const rainSevereDays = validRainDays.filter((d) => (d.precipitationSumMm as number) >= 64.5);
  const rainDailyWarnDays = validRainDays.filter((d) => (d.precipitationSumMm as number) >= 35);
  const rainWatchDays = validRainDays.filter(
    (d) => (d.precipitationSumMm as number) >= 15.6 && (d.precipitationSumMm as number) < 35
  );

  // Sirf 3 lagatar non-null days par hi 3-day rolling deluge check karein
  const rainDelugeDates: string[] = [];
  let max3DayRain = 0;
  for (let i = 0; i <= days.length - 3; i++) {
    const p0 = days[i].precipitationSumMm;
    const p1 = days[i + 1].precipitationSumMm;
    const p2 = days[i + 2].precipitationSumMm;
    if (isFiniteNum(p0) && isFiniteNum(p1) && isFiniteNum(p2)) {
      const s3 = p0 + p1 + p2;
      if (s3 >= 60) {
        max3DayRain = Math.max(max3DayRain, Math.round(s3 * 10) / 10);
        rainDelugeDates.push(days[i].date, days[i + 1].date, days[i + 2].date);
      }
    }
  }

  const peakRain =
    validRainDays.length > 0
      ? Math.max(...validRainDays.map((d) => d.precipitationSumMm as number))
      : null;

  let rainLevel: FarmerRiskLevel;
  let rainDates: string[] = [];
  if (rainSevereDays.length > 0) {
    rainLevel = 'SEVERE';
    rainDates = rainSevereDays.map((d) => d.date);
  } else if (rainDailyWarnDays.length > 0 || rainDelugeDates.length > 0) {
    rainLevel = 'WARNING';
    rainDates = Array.from(
      new Set([...rainDailyWarnDays.map((d) => d.date), ...rainDelugeDates])
    ).sort();
  } else if (rainWatchDays.length > 0) {
    rainLevel = 'WATCH';
    rainDates = rainWatchDays.map((d) => d.date);
  } else if (validRainDays.length === 0 || missingRainCount > 0) {
    rainLevel = 'INSUFFICIENT_DATA';
  } else {
    rainLevel = 'LOW';
    rainDates = days.map((d) => d.date);
  }

  const rainWindow =
    rainLevel === 'INSUFFICIENT_DATA'
      ? {
          en: `${missingRainCount} of ${days.length} day(s) missing rainfall data`,
          hi: `${days.length} में से ${missingRainCount} दिन बारिश डेटा उपलब्ध नहीं`,
        }
      : rainLevel === 'LOW'
      ? { en: `All ${days.length} day(s) < 15.6 mm`, hi: `सभी ${days.length} दिन बारिश 15.6 मिमी से कम` }
      : formatDateSpan(rainDates);

  list.push({
    id: 'HEAVY_RAIN_RISK',
    riskLevel: rainLevel,
    priorityOrder: LEVEL_PRIORITY[rainLevel],
    titleEn: 'Heavy Rainfall & Waterlogging Risk',
    titleHi: 'भारी बारिश और जलभराव का जोखिम',
    expectedWindowEn: rainWindow.en,
    expectedWindowHi: rainWindow.hi,
    applicableDates: rainDates,
    weatherEvidenceEn:
      peakRain === null
        ? 'Daily rainfall forecast is unavailable across the forecast window.'
        : `Peak daily rainfall: ${peakRain} mm${max3DayRain > 0 ? `, peak 3-day total: ${max3DayRain} mm` : ''}${missingRainCount > 0 ? ` (${missingRainCount} day(s) missing)` : ''}.`,
    weatherEvidenceHi:
      peakRain === null
        ? 'पूर्वानुमान अवधि में दैनिक बारिश का डेटा उपलब्ध नहीं है।'
        : `अधिकतम दैनिक बारिश: ${peakRain} मिमी${max3DayRain > 0 ? `, 3-दिवसीय कुल: ${max3DayRain} मिमी` : ''}${missingRainCount > 0 ? ` (${missingRainCount} दिन डेटा अनुपलब्ध)` : ''}।`,
    observedValues: {
      peakDailyRainMm: peakRain,
      maxThreeDayRainMm: max3DayRain > 0 ? max3DayRain : null,
      missingDays: missingRainCount,
    },
    agriculturalImpactEn:
      rainLevel === 'SEVERE' || rainLevel === 'WARNING'
        ? 'Heavy rainfall can waterlog roots, wash off fresh fertilizer or spray applications, and damage harvested produce left uncovered.'
        : rainLevel === 'WATCH'
        ? 'Moderate rainfall (15.6–34.9 mm) improves topsoil moisture temporarily but can dilute foliar sprays if timed poorly.'
        : rainLevel === 'INSUFFICIENT_DATA'
        ? 'Missing rainfall records prevent confirming low waterlogging risk.'
        : 'No heavy rainfall event expected; minimal waterlogging concern.',
    agriculturalImpactHi:
      rainLevel === 'SEVERE' || rainLevel === 'WARNING'
        ? 'तेज़ या लगातार बारिश से खेत में जलभराव, जड़ों को नुकसान, खाद/स्प्रे का बह जाना और कटी फसल भीगने का खतरा रहता है।'
        : rainLevel === 'WATCH'
        ? 'मध्यम बारिश (15.6–34.9 मिमी) से मिट्टी में नमी बढ़ेगी, लेकिन बारिश से तुरंत पहले किया गया छिड़काव धुल सकता है।'
        : rainLevel === 'INSUFFICIENT_DATA'
        ? 'बारिश का डेटा अधूरा होने के कारण कम बारिश जोखिम की पुष्टि नहीं की जा सकती।'
        : 'भारी बारिश की संभावना नहीं है, जलभराव का खतरा कम है।',
    doActionsEn:
      rainLevel === 'INSUFFICIENT_DATA'
        ? ['Keep field drainage outlets clear and check local sky conditions before spraying or fertilizing.']
        : rainLevel === 'LOW'
        ? ['Proceed with planned field tasks as per soil moisture conditions.']
        : [
            'Clear bund cuts and surface drainage channels before rainfall begins.',
            'Move harvested grain, fodder, or fertilizer bags to dry covered storage.',
          ],
    doActionsHi:
      rainLevel === 'INSUFFICIENT_DATA'
        ? ['खेत की जल निकासी नालियां साफ़ रखें और छिड़काव या खाद से पहले स्थानीय बादलों की स्थिति देखें।']
        : rainLevel === 'LOW'
        ? ['मिट्टी की नमी देखकर सामान्य खेती कार्य जारी रखें।']
        : [
            'बारिश शुरू होने से पहले खेत की मेड़ों व पानी निकासी की नालियों को साफ़ करें।',
            'कटी हुई उपज, चारा और खाद की बोरियों को सुरक्षित व ढकी हुई सूखी जगह पर रखें।',
          ],
    avoidActionsEn:
      rainLevel === 'LOW' || rainLevel === 'INSUFFICIENT_DATA'
        ? ['Do not leave harvested crop bundles uncovered outdoors if clouds gather.']
        : [
            'Avoid irrigation and postponing surface fertilizer top-dressing ahead of rainfall.',
            'Avoid chemical or nutrient spraying right before rain to prevent wash-off.',
          ],
    avoidActionsHi:
      rainLevel === 'LOW' || rainLevel === 'INSUFFICIENT_DATA'
        ? ['बादल दिखने पर कटी फसल को खुले खेत में बिना ढके न छोड़ें।']
        : [
            'भारी बारिश से पहले सिंचाई न करें और यूरिया/खाद का छिड़काव टाल दें।',
            'बारिश आने से ठीक पहले कीटनाशक या पोषक छिड़काव न करें, अन्यथा घोल बह जाएगा।',
          ],
    sourceName: baseSource,
    advisoryOrigin: 'INTERNAL_THRESHOLD_HEURISTIC',
    thresholdRule: 'SEVERE >= 64.5 mm/24h (IMD Heavy) | WARNING >= 35 mm/day or >= 60 mm/3d | WATCH >= 15.6 mm/day (IMD Moderate)',
    thresholdSource: 'IMD 24h Rainfall Intensity Classification + Krishi Setu ADV-RAIN-01.',
    lastUpdated: retrievedAt,
    isStale,
  });

  // ── 3. DRY SPELL RISK (verified precipitationSumMm < 1.0 aur et0 >= 4.0) ────
  let currentStreak: DailyWeatherInput[] = [];
  let longestStreak: DailyWeatherInput[] = [];
  const dryStreakDates: string[] = [];
  let missingDryInputs = 0;

  for (const d of days) {
    const hasRain = isFiniteNum(d.precipitationSumMm);
    const hasEt0 = isFiniteNum(d.et0FaoEvapotranspirationMm);
    if (!hasRain || !hasEt0) missingDryInputs++;

    if (
      hasRain &&
      (d.precipitationSumMm as number) < 1.0 &&
      hasEt0 &&
      (d.et0FaoEvapotranspirationMm as number) >= 4.0
    ) {
      currentStreak.push(d);
      if (currentStreak.length > longestStreak.length) {
        longestStreak = [...currentStreak];
      }
    } else {
      if (currentStreak.length >= 5) {
        dryStreakDates.push(...currentStreak.map((item) => item.date));
      }
      currentStreak = [];
    }
  }
  if (currentStreak.length >= 5) {
    dryStreakDates.push(...currentStreak.map((item) => item.date));
  }

  const peakEt0 =
    longestStreak.length > 0
      ? Math.max(...longestStreak.map((d) => d.et0FaoEvapotranspirationMm as number))
      : null;

  let dryLevel: FarmerRiskLevel;
  let dryDates: string[] = [];
  if (longestStreak.length >= 5) {
    dryLevel = 'WARNING';
    dryDates = Array.from(new Set(dryStreakDates));
  } else if (longestStreak.length >= 3) {
    dryLevel = 'WATCH';
    dryDates = longestStreak.map((d) => d.date);
  } else if (days.length < 5 || missingDryInputs > 0) {
    dryLevel = 'INSUFFICIENT_DATA';
  } else {
    dryLevel = 'LOW';
    dryDates = days.map((d) => d.date);
  }

  const dryWindow =
    dryLevel === 'INSUFFICIENT_DATA'
      ? {
          en:
            days.length < 5
              ? `Requires >= 5 forecast days (currently ${days.length} day(s))`
              : `${missingDryInputs} day(s) missing rainfall or ET₀ data`,
          hi:
            days.length < 5
              ? `सूखा अवधि जांच के लिए कम से कम 5 दिन चाहिए (अभी ${days.length} दिन हैं)`
              : `${missingDryInputs} दिन बारिश या वाष्पीकरण (ET₀) डेटा उपलब्ध नहीं`,
        }
      : dryLevel === 'LOW'
      ? { en: `No >= 3-day high-ET₀ dry streak`, hi: `लगातार 3+ सूखे व तेज़ वाष्पीकरण दिन नहीं` }
      : formatDateSpan(dryDates);

  list.push({
    id: 'DRY_SPELL_RISK',
    riskLevel: dryLevel,
    priorityOrder: LEVEL_PRIORITY[dryLevel],
    titleEn: 'Dry Spell & Moisture Deficit Risk',
    titleHi: 'लगातार सूखे दिन व नमी की कमी',
    expectedWindowEn: dryWindow.en,
    expectedWindowHi: dryWindow.hi,
    applicableDates: dryDates,
    weatherEvidenceEn:
      dryLevel === 'INSUFFICIENT_DATA'
        ? `Dry spell screening requires 5+ complete days with verified rainfall and FAO ET₀.`
        : `Longest verified dry + high-evaporation run (rain < 1 mm & ET₀ >= 4.0 mm/day): ${longestStreak.length} consecutive day(s)${peakEt0 ? ` (peak ET₀ ${peakEt0} mm/day)` : ''}.`,
    weatherEvidenceHi:
      dryLevel === 'INSUFFICIENT_DATA'
        ? `सूखा दौर जांचने के लिए बारिश और ET₀ डेटा वाले कम से कम 5 पूरे दिन आवश्यक हैं।`
        : `लगातार सूखे व अधिक वाष्पीकरण वाले दिन (<1 मिमी बारिश व ET₀ >= 4.0): ${longestStreak.length} दिन${peakEt0 ? ` (अधिकतम ET₀ ${peakEt0} मिमी/दिन)` : ''}।`,
    observedValues: {
      consecutiveDryHighEt0Days: longestStreak.length,
      peakEt0MmDay: peakEt0,
      missingDays: missingDryInputs,
    },
    agriculturalImpactEn:
      dryLevel === 'WARNING' || dryLevel === 'WATCH'
        ? 'Persistent dry air and high evaporation can deplete topsoil moisture, risking moisture stress at germination, tillering, or flowering.'
        : dryLevel === 'INSUFFICIENT_DATA'
        ? 'Cannot confirm low dry-spell risk with incomplete rainfall/ET₀ window.'
        : 'Soil evaporative loss remains moderate across the forecast window.',
    agriculturalImpactHi:
      dryLevel === 'WARNING' || dryLevel === 'WATCH'
        ? 'लगातार सूखे मौसम और तेज़ वाष्पीकरण से ऊपरी मिट्टी की नमी घट सकती है, जिससे अंकुरण, कल्ले फूटने या फूल आने पर असर पड़ सकता है।'
        : dryLevel === 'INSUFFICIENT_DATA'
        ? 'कम दिनों या अधूरे ET₀ डेटा के कारण सूखे का कम जोखिम घोषित नहीं किया जा सकता।'
        : 'आगामी दिनों में तेज़ वाष्पीकरण से नमी की कमी का खतरा कम है।',
    doActionsEn:
      dryLevel === 'INSUFFICIENT_DATA'
        ? ['Switch forecast slider to 7+ days and check topsoil moisture manually at 5–7 cm depth.']
        : dryLevel === 'LOW'
        ? ['Inspect topsoil moisture before deciding irrigation so water is used only where needed.']
        : [
            cropContext?.isIrrigated === false
              ? 'Check soil moisture first; apply crop residue or straw mulch between rows on rainfed plots to slow evaporation.'
              : 'Check root-zone moisture first; prioritize critical crop growth stages when planning supplemental irrigation.',
            'Reduce conveyance/evaporation losses (irrigate in calm morning/evening hours and inspect leaves for wilting).',
          ],
    doActionsHi:
      dryLevel === 'INSUFFICIENT_DATA'
        ? ['सूखा जांचने के लिए पूर्वानुमान को 7 दिन या अधिक पर रखें और खेत में 5–7 सेमी गहराई की नमी जांचें।']
        : dryLevel === 'LOW'
        ? ['सिंचाई से पहले खेत की मिट्टी की नमी जांच लें ताकि अनावश्यक पानी खर्च न हो।']
        : [
            cropContext?.isIrrigated === false
              ? 'पहले मिट्टी की नमी जांचें; असिंचित खेत में कतारों के बीच पुआल/अवशेष से मल्चिंग (ढकाव) कर वाष्पीकरण घटाएं।'
              : 'जड़ क्षेत्र की नमी जांचकर ही फसल की महत्वपूर्ण अवस्थाओं को प्राथमिकता देते हुए सिंचाई तय करें।',
            'सिंचाई में पानी की बर्बादी रोकें (सुबह/शाम पानी दें और सुबह पत्तियों की मुरझान जांचें)।',
          ],
    avoidActionsEn: [
      'Avoid deep ploughing or turning moist subsoil unnecessarily during dry, evaporative spells.',
    ],
    avoidActionsHi: [
      'सूखे व तेज़ वाष्पीकरण वाले दिनों में बिना जरूरत गहरी जुताई कर मिट्टी की बची नमी न उड़ाएं।',
    ],
    sourceName: baseSource,
    advisoryOrigin: 'INTERNAL_THRESHOLD_HEURISTIC',
    thresholdRule: 'WARNING >= 5 consecutive dry days (precip < 1.0 mm & ET₀ >= 4.0) | WATCH 3–4 days (early screen) | LOW < 3 days',
    thresholdSource:
      'FAO-56 Penman-Monteith ET₀ (>= 4.0 mm/day) & Krishi Setu ADV-DRY-01 (< 1.0 mm/day, >= 5 days; 3–4 days is an internal early-watch screen, never declared drought from 1–2 dry days).',
    lastUpdated: retrievedAt,
    isStale,
  });

  // ── 4. STRONG WIND RISK (windspeedMaxKmh thresholds) ────────────────────────
  const validWindDays = days.filter((d) => isFiniteNum(d.windspeedMaxKmh));
  const missingWindCount = days.length - validWindDays.length;
  const windWarnDays = validWindDays.filter((d) => (d.windspeedMaxKmh as number) >= 20.0);
  const windWatchDays = validWindDays.filter(
    (d) => (d.windspeedMaxKmh as number) > 15.0 && (d.windspeedMaxKmh as number) < 20.0
  );

  const peakWind =
    validWindDays.length > 0
      ? Math.max(...validWindDays.map((d) => d.windspeedMaxKmh as number))
      : null;

  let windLevel: FarmerRiskLevel;
  let windDates: string[] = [];
  if (windWarnDays.length > 0) {
    windLevel = 'WARNING';
    windDates = windWarnDays.map((d) => d.date);
  } else if (windWatchDays.length > 0) {
    windLevel = 'WATCH';
    windDates = windWatchDays.map((d) => d.date);
  } else if (validWindDays.length === 0 || missingWindCount > 0) {
    windLevel = 'INSUFFICIENT_DATA';
  } else {
    windLevel = 'LOW';
    windDates = days.map((d) => d.date);
  }

  const windWindow =
    windLevel === 'INSUFFICIENT_DATA'
      ? {
          en: `${missingWindCount} of ${days.length} day(s) missing windspeed data`,
          hi: `${days.length} में से ${missingWindCount} दिन हवा की गति उपलब्ध नहीं`,
        }
      : windLevel === 'LOW'
      ? { en: `All ${days.length} day(s) <= 15 km/h (calm/moderate)`, hi: `सभी ${days.length} दिन हवा <= 15 किमी/घंटा (सामान्य)` }
      : formatDateSpan(windDates);

  list.push({
    id: 'STRONG_WIND_RISK',
    riskLevel: windLevel,
    priorityOrder: LEVEL_PRIORITY[windLevel],
    titleEn: 'Strong Wind & Spray Drift Risk',
    titleHi: 'तेज़ हवा व छिड़काव बहाव जोखिम',
    expectedWindowEn: windWindow.en,
    expectedWindowHi: windWindow.hi,
    applicableDates: windDates,
    weatherEvidenceEn:
      peakWind === null
        ? 'Daily maximum windspeed is unavailable across the forecast window.'
        : `Peak forecast max windspeed: ${peakWind} km/h${missingWindCount > 0 ? ` (${missingWindCount} day(s) missing)` : ''}.`,
    weatherEvidenceHi:
      peakWind === null
        ? 'पूर्वानुमान अवधि में हवा की अधिकतम गति उपलब्ध नहीं है।'
        : `अनुमानित अधिकतम हवा की गति: ${peakWind} किमी/घंटा${missingWindCount > 0 ? ` (${missingWindCount} दिन डेटा अनुपलब्ध)` : ''}।`,
    observedValues: { peakWindKmh: peakWind, missingDays: missingWindCount },
    agriculturalImpactEn:
      windLevel === 'WARNING'
        ? 'Wind speeds >= 20 km/h cause severe foliar spray drift and can lodge tall crops or disturb loose covers/supports (note: this threshold screens spray/lodging hazard, not severe cyclonic storms).'
        : windLevel === 'WATCH'
        ? 'Moderate winds (15.1–19.9 km/h) reduce spray targeting precision and cause off-target drift, without constituting a damaging storm.'
        : windLevel === 'INSUFFICIENT_DATA'
        ? 'Missing windspeed values prevent confirming safe spraying conditions.'
        : 'Daily max winds remain ordinary (<= 15 km/h — no storm threat). Still verify local instantaneous breeze is < 10–12 km/h before spraying.',
    agriculturalImpactHi:
      windLevel === 'WARNING'
        ? '20 किमी/घंटा या अधिक तेज़ हवा में छिड़काव का घोल उड़ सकता है और ऊंची फसलों या कमजोर सहारों को नुकसान हो सकता है (यह आंधी-तूफान की आधिकारिक चेतावनी नहीं है)।'
        : windLevel === 'WATCH'
        ? '15.1–19.9 किमी/घंटा की मध्यम हवा में छिड़काव सही जगह नहीं टिकता; सामान्य खेत कार्यों के लिए यह तूफान नहीं है।'
        : windLevel === 'INSUFFICIENT_DATA'
        ? 'हवा की गति उपलब्ध न होने के कारण सुरक्षित छिड़काव की पुष्टि नहीं की जा सकती।'
        : 'दैनिक अधिकतम हवा सामान्य (<= 15 किमी/घंटा) है। फिर भी स्प्रे से पहले खेत में शांत हवा (< 10–12 किमी/घंटा) सुनिश्चित करें।',
    doActionsEn:
      windLevel === 'INSUFFICIENT_DATA'
        ? ['Check actual wind conditions directly in the field before operating sprayers.']
        : windLevel === 'LOW'
        ? ['Prefer calm early-morning or late-evening hours (< 10–12 km/h local breeze) if planned spraying is needed.']
        : [
            'Inspect stakes, propping, loose tarps, and weak supports on tall/vine crops before windy hours.',
            'Postpone foliar spraying to calm morning/evening windows and follow local official safety instructions if gusts intensify.',
          ],
    doActionsHi:
      windLevel === 'INSUFFICIENT_DATA'
        ? ['स्प्रे पंप चलाने से पहले खेत में हवा की स्थिति स्वयं जांच लें।']
        : windLevel === 'LOW'
        ? ['यदि छिड़काव जरूरी हो तो सुबह या शाम की शांत हवा (< 10–12 किमी/घंटा) में ही करें।']
        : [
            'तेज़ हवा से पहले मचान, खंभे, ढीली तिरपाल और ऊंची फसलों के सहारे मजबूत कर लें।',
            'पत्तियों पर छिड़काव शांत सुबह या शाम तक टालें; तेज़ झोंके या बिजली चमकने पर सुरक्षित स्थान पर रहें।',
          ],
    avoidActionsEn:
      windLevel === 'LOW' || windLevel === 'INSUFFICIENT_DATA'
        ? ['Do not spray pesticides if local wind gusts exceed 10–12 km/h on site.']
        : [
            'Do not perform foliar pesticide or nutrient spraying during windy hours (> 12–15 km/h).',
            'Avoid heavy irrigation right before >= 20 km/h winds on tall standing crops to reduce root lodging.',
          ],
    avoidActionsHi:
      windLevel === 'LOW' || windLevel === 'INSUFFICIENT_DATA'
        ? ['खेत में हवा 10–12 किमी/घंटा से तेज़ लगे तो दवा का छिड़काव न करें।']
        : [
            'तेज़ हवा (12–15 किमी/घंटा से ऊपर) में किसी भी दवा या घोल का छिड़काव बिल्कुल न करें।',
            '20 किमी/घंटा से तेज़ हवा से ठीक पहले ऊंची खड़ी फसलों में भारी सिंचाई न करें, वरना फसल गिर सकती है।',
          ],
    sourceName: baseSource,
    advisoryOrigin: 'INTERNAL_THRESHOLD_HEURISTIC',
    thresholdRule: 'WARNING >= 20.0 km/h | WATCH 15.1–19.9 km/h | LOW <= 15.0 km/h (ordinary breeze)',
    thresholdSource:
      'Krishi Setu internal spray/lodging thresholds: ADV-WIND-01 (20 km/h) & ADV-SPRAY-01 ceiling (15 km/h); ICAR/DPPQS recommend < 10–12 km/h instantaneous wind for safe spraying.',
    lastUpdated: retrievedAt,
    isStale,
  });

  // ── 5. CONDITIONAL COLD PRECAUTION (minTempC <= 10°C, verified crop min breach, ya missing minTempC) ──
  // Ise sirf ek general precautionary advisory ke roop mein dikhaya jata hai — universal crop-damage ya official cold-wave warning nahi.
  const validMinTemps = days.filter((d) => isFiniteNum(d.minTempC));
  const missingMinCount = days.length - validMinTemps.length;
  const lowestMinTemp =
    validMinTemps.length > 0
      ? Math.min(...validMinTemps.map((d) => d.minTempC as number))
      : null;

  const coldWarnDays = validMinTemps.filter((d) => (d.minTempC as number) <= 4.0);
  const coldWatchDays = validMinTemps.filter(
    (d) => (d.minTempC as number) > 4.0 && (d.minTempC as number) <= 10.0
  );
  const cropMinBreachDays =
    cropContext?.conditionsVerified === true && isFiniteNum(cropContext.verifiedMinTempC)
      ? validMinTemps.filter((d) => (d.minTempC as number) < (cropContext.verifiedMinTempC as number))
      : [];

  let coldLevel: FarmerRiskLevel | null = null;
  let coldDates: string[] = [];
  if (coldWarnDays.length > 0) {
    coldLevel = 'WARNING';
    coldDates = coldWarnDays.map((d) => d.date);
  } else if (coldWatchDays.length > 0 || cropMinBreachDays.length > 0) {
    coldLevel = 'WATCH';
    coldDates = Array.from(
      new Set([...coldWatchDays.map((d) => d.date), ...cropMinBreachDays.map((d) => d.date)])
    ).sort();
  } else if (validMinTemps.length === 0 || missingMinCount > 0) {
    coldLevel = 'INSUFFICIENT_DATA';
  }

  // COLD_RISK sirf tabhi emit karein jab cold data se support ho ya minTempC missing ho
  if (coldLevel !== null) {
    const coldWindow =
      coldLevel === 'INSUFFICIENT_DATA'
        ? {
            en: `${missingMinCount} of ${days.length} day(s) missing min temperature data`,
            hi: `${days.length} में से ${missingMinCount} दिन न्यूनतम तापमान उपलब्ध नहीं`,
          }
        : formatDateSpan(coldDates);

    let coldCropNoteEn: string | undefined;
    let coldCropNoteHi: string | undefined;
    if (
      cropContext?.conditionsVerified === true &&
      cropContext.cropName &&
      isFiniteNum(cropContext.verifiedMinTempC) &&
      lowestMinTemp !== null
    ) {
      if (lowestMinTemp < cropContext.verifiedMinTempC) {
        coldCropNoteEn = `Verified database crop reference (${cropContext.cropName}, ${cropContext.sourceReference || 'ICAR Crop Reference'}) lists comfortable min temp of ${cropContext.verifiedMinTempC}°C; forecast low (${lowestMinTemp}°C) dips below this range.`;
        coldCropNoteHi = `डेटाबेस में सत्यापित ${cropContext.localName || cropContext.cropName} की न्यूनतम उपयुक्त सीमा ${cropContext.verifiedMinTempC}°C है; अनुमानित न्यूनतम तापमान (${lowestMinTemp}°C) इससे नीचे जा सकता है।`;
      }
    }

    list.push({
      id: 'COLD_RISK',
      riskLevel: coldLevel,
      priorityOrder: LEVEL_PRIORITY[coldLevel],
      titleEn: 'Cold Night General Precautionary Advisory',
      titleHi: 'ठंडी रात — सामान्य सावधानी सलाह',
      expectedWindowEn: coldWindow.en,
      expectedWindowHi: coldWindow.hi,
      applicableDates: coldDates,
      weatherEvidenceEn:
        lowestMinTemp === null
          ? 'Daily minimum temperature is unavailable across the forecast window.'
          : `Lowest forecast 2m min temperature: ${lowestMinTemp}°C${missingMinCount > 0 ? ` (${missingMinCount} day(s) missing)` : ''}.`,
      weatherEvidenceHi:
        lowestMinTemp === null
          ? 'पूर्वानुमान अवधि में न्यूनतम तापमान उपलब्ध नहीं है।'
          : `अनुमानित न्यूनतम तापमान (2m): ${lowestMinTemp}°C${missingMinCount > 0 ? ` (${missingMinCount} दिन डेटा अनुपलब्ध)` : ''}।`,
      observedValues: { lowestMinTempC: lowestMinTemp, missingDays: missingMinCount },
      agriculturalImpactEn:
        coldLevel === 'WARNING'
          ? 'General precaution: low 2m forecast nights (<= 4°C) can feel colder near open soil/leaves and slow tender nurseries. Limitation: grid 2m temp does not predict ground frost or universal crop injury across crops.'
          : coldLevel === 'WATCH'
          ? 'General cool-night precaution (<= 10°C): cold tolerance varies widely by crop and variety (e.g., wheat vs tender warm-season vegetables). Limitation: internal screening cue only, not a crop-damage or IMD Cold Wave forecast.'
          : 'Cannot confirm absence of cold-night stress because minimum temperature records are missing.',
      agriculturalImpactHi:
        coldLevel === 'WARNING'
          ? 'सामान्य सावधानी: 4°C या कम रात के तापमान में खुले खेत की सतह अधिक ठंडी हो सकती है, जिससे नाज़ुक नर्सरी धीमी पड़ सकती है। सीमा: यह सामान्य सलाह है, पाला या सभी फसलों के नुकसान का पक्का मानक नहीं।'
          : coldLevel === 'WATCH'
          ? 'सामान्य ठंड सावधानी (<= 10°C): अलग-अलग फसलों की ठंड सहनशक्ति भिन्न होती है। सीमा: यह केवल प्रारंभिक सावधानी है, पाला या IMD शीतलहर की आधिकारिक चेतावनी नहीं।'
          : 'न्यूनतम तापमान का डेटा अधूरा होने के कारण ठंड सावधानी की पुष्टि नहीं की जा सकती।',
      doActionsEn:
        coldLevel === 'INSUFFICIENT_DATA'
          ? ['Check local early-morning temperature before uncovering sensitive nursery beds.']
          : [
              'If growing cold-sensitive nurseries or tender vegetables, cover beds overnight with local thatch/low tunnels where locally practiced.',
              'Check topsoil moisture calmly before evening and protect young livestock from cold night drafts.',
            ],
      doActionsHi:
        coldLevel === 'INSUFFICIENT_DATA'
          ? ['नाज़ुक नर्सरी या पौध खोलने से पहले सुबह का स्थानीय तापमान अवश्य जांचें।']
          : [
              'यदि ठंड के प्रति संवेदनशील नर्सरी या नाज़ुक सब्ज़ी लगी है, तो रात में स्थानीय पलवार या लो-टनल से ढकाव पर विचार करें।',
              'शाम से पहले खेत की नमी जांचें और छोटे पशुओं को रात की ठंडी हवा से बचाएं।',
            ],
      avoidActionsEn: [
        'Do not spray foliage during cold foggy mornings or leave young livestock exposed to cold night drafts.',
      ],
      avoidActionsHi: [
        'कोहरे और कड़ाके की ठंडी सुबह में पत्तियों पर छिड़काव न करें तथा पशुओं को रात की सीधी ठंडी हवा में खुला न छोड़ें।',
      ],
      cropContextNoteEn: coldCropNoteEn,
      cropContextNoteHi: coldCropNoteHi,
      sourceName: baseSource,
      advisoryOrigin: 'INTERNAL_THRESHOLD_HEURISTIC',
      thresholdRule: 'WARNING <= 4.0°C (low night precaution) | WATCH 4.1–10.0°C (cool night precaution, or below DB-verified crop minTempC)',
      thresholdSource:
        'General precautionary screen only (<= 10°C cool / <= 4°C low 2m forecast temperature). NOT a universal crop-damage threshold or official IMD Cold Wave / frost warning (which requires regional normal departure criteria and surface/radiative data unavailable here).',
      lastUpdated: retrievedAt,
      isStale,
    });
  }

  // Urgency ke strict order mein sort karein: SEVERE -> WARNING -> WATCH -> INSUFFICIENT_DATA -> LOW
  return list.sort((a, b) => a.priorityOrder - b.priorityOrder);
}
