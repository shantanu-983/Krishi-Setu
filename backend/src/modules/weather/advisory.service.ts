/**
 * Climate Risk Engine — Agronomic Weather Advisory Service
 *
 * Yeh service weather variables (temperature, precipitation, ET₀, windspeed) ko
 * 6 deterministic aur explainable agronomic rules mein convert karti hai.
 *
 * SAFETY & PROVENANCE CONSTRAINTS:
 *  - Missing (`null` / non-finite) inputs ko kabhi `0` nahi mana jata aur na hi alert trigger hota hai.
 *  - Koi crop-specific unverified threshold, CRI/MOS/COS composite score, ya chemical dosage nahi diya jata.
 *  - Historical ERA5 observations ke liye live field advisories generate nahi hotin.
 *  - Har rule mein variablesUsed, triggeredValue, thresholdRule aur thresholdSource record hota hai.
 */

export interface AgronomicAdvisory {
  id: string;
  category: 'HEAT' | 'RAINFALL' | 'DROUGHT' | 'WIND' | 'SPRAY_WINDOW' | 'DISEASE';
  severity: 'INFO' | 'WARNING' | 'ALERT';
  title: string;
  description: string;
  actionableAdvice: string;
  applicableDates: string[];
  // Phase A source documentation aur audit traceability ke fields
  variablesUsed: string[];
  thresholdRule: string;
  thresholdSource: string;
  triggeredValue: string;
  triggeredUnit: string;
}

export interface DailyWeatherInput {
  date: string;
  maxTempC: number | null;
  minTempC: number | null;
  precipitationSumMm: number | null;
  et0FaoEvapotranspirationMm: number | null;
  weatherCode?: number | null;
  windspeedMaxKmh: number | null;
}

function isValidNumber(v: number | null | undefined): v is number {
  return v !== null && v !== undefined && typeof v === 'number' && Number.isFinite(v);
}

/**
 * Multi-day forecast data ke aadhar par deterministic agronomic advisories generate karta hai
 */
export function generateAgronomicAdvisories(
  days: DailyWeatherInput[]
): AgronomicAdvisory[] {
  if (!days || days.length === 0) return [];

  const advisories: AgronomicAdvisory[] = [];

  // 1. ADV-HEAT-01: Tej dhoop / high daytime temperature warning (maxTempC >= 35°C)
  const heatDays = days.filter((d) => isValidNumber(d.maxTempC) && d.maxTempC >= 35);
  if (heatDays.length > 0) {
    const peakTemp = Math.max(...heatDays.map((d) => d.maxTempC as number));
    advisories.push({
      id: 'ADV-HEAT-01',
      category: 'HEAT',
      severity: 'WARNING',
      title: 'Elevated Temperature & Evaporative Stress Warning',
      description: `Maximum temperature reaches or exceeds 35°C on ${heatDays.length} day(s) (peak: ${peakTemp}°C).`,
      actionableAdvice:
        'Monitor crop soil moisture and prefer light irrigation during early morning or evening hours where irrigation is available. Avoid midday fieldwork and spraying during peak heat.',
      applicableDates: heatDays.map((d) => d.date),
      variablesUsed: ['maxTempC'],
      thresholdRule: 'maxTempC >= 35°C',
      thresholdSource:
        'Krishi Setu daytime canopy heat-caution threshold (provisional screening level below IMD plains heatwave base of 40°C; not crop-specific).',
      triggeredValue: `${peakTemp}`,
      triggeredUnit: '°C',
    });
  }

  // 2. ADV-RAIN-01: Bhari baarish (>= 35 mm/day) ya 3-din ki lagatar kul baarish (>= 60 mm)
  const heavyRainDays = days.filter(
    (d) => isValidNumber(d.precipitationSumMm) && d.precipitationSumMm >= 35
  );
  const validRainValues = days
    .map((d) => d.precipitationSumMm)
    .filter((v): v is number => isValidNumber(v));
  const peakDailyRain = validRainValues.length > 0 ? Math.max(...validRainValues) : 0;

  let threeDayDelugeDates: string[] = [];
  let maxThreeDaySum = 0;
  for (let i = 0; i <= days.length - 3; i++) {
    const p0 = days[i].precipitationSumMm;
    const p1 = days[i + 1].precipitationSumMm;
    const p2 = days[i + 2].precipitationSumMm;
    // Teeno lagatar dino mein measured precipitation hona zaroori hai; null ko kabhi 0 mm na maanein
    if (isValidNumber(p0) && isValidNumber(p1) && isValidNumber(p2)) {
      const sum3 = p0 + p1 + p2;
      if (sum3 >= 60) {
        maxThreeDaySum = Math.max(maxThreeDaySum, Math.round(sum3 * 10) / 10);
        threeDayDelugeDates.push(days[i].date, days[i + 1].date, days[i + 2].date);
      }
    }
  }
  threeDayDelugeDates = Array.from(new Set(threeDayDelugeDates));

  const allRainAlertDates = Array.from(
    new Set([...heavyRainDays.map((d) => d.date), ...threeDayDelugeDates])
  );
  if (allRainAlertDates.length > 0) {
    const triggeredReasons: string[] = [];
    if (heavyRainDays.length > 0) {
      triggeredReasons.push(`daily peak ${peakDailyRain} mm (>= 35 mm/day)`);
    }
    if (threeDayDelugeDates.length > 0) {
      triggeredReasons.push(`3-day cumulative ${maxThreeDaySum} mm (>= 60 mm/3d)`);
    }

    advisories.push({
      id: 'ADV-RAIN-01',
      category: 'RAINFALL',
      severity: 'ALERT',
      title: 'Heavy Rainfall & Waterlogging Alert',
      description: `Forecast indicates heavy precipitation event: ${triggeredReasons.join(' and ')}.`,
      actionableAdvice:
        'Ensure field drainage channels are clear to reduce waterlogging risk. Postpone surface fertilizer top-dressing and foliar spray operations ahead of heavy rain.',
      applicableDates: allRainAlertDates,
      variablesUsed: ['precipitationSumMm'],
      thresholdRule: 'daily precipitationSumMm >= 35 mm OR 3-day rolling sum >= 60 mm (all 3 days non-null)',
      thresholdSource:
        'IMD 24h Rainfall Intensity Scale (Moderate-to-Rather Heavy >= 35.6 mm/24h; Heavy >= 64.5 mm/24h) adapted with Krishi Setu 3-day runoff heuristic (>= 60 mm).',
      triggeredValue: maxThreeDaySum > 0 ? `${Math.max(peakDailyRain, maxThreeDaySum)}` : `${peakDailyRain}`,
      triggeredUnit: 'mm',
    });
  }

  // 3. ADV-DRY-01: Lamba sookha daur (5+ lagatar din jahan verified rain < 1.0 mm aur ET₀ >= 4.0 mm/day ho)
  let dryRun: DailyWeatherInput[] = [];
  const drySpellDates: string[] = [];
  let peakDryEt0 = 0;

  for (const d of days) {
    // Strict null-safety: missing precipitation ya ET₀ aane par dry run sequence toot jata hai
    const isDry =
      isValidNumber(d.precipitationSumMm) &&
      d.precipitationSumMm < 1.0 &&
      isValidNumber(d.et0FaoEvapotranspirationMm) &&
      d.et0FaoEvapotranspirationMm >= 4.0;
    if (isDry) {
      dryRun.push(d);
    } else {
      if (dryRun.length >= 5) {
        drySpellDates.push(...dryRun.map((item) => item.date));
        peakDryEt0 = Math.max(peakDryEt0, ...dryRun.map((item) => item.et0FaoEvapotranspirationMm as number));
      }
      dryRun = [];
    }
  }
  if (dryRun.length >= 5) {
    drySpellDates.push(...dryRun.map((item) => item.date));
    peakDryEt0 = Math.max(peakDryEt0, ...dryRun.map((item) => item.et0FaoEvapotranspirationMm as number));
  }

  const uniqueDryDates = Array.from(new Set(drySpellDates));
  if (uniqueDryDates.length >= 5) {
    advisories.push({
      id: 'ADV-DRY-01',
      category: 'DROUGHT',
      severity: 'WARNING',
      title: 'Prolonged Dry Spell & Evapotranspiration Deficit',
      description: `Detected ${uniqueDryDates.length} day(s) in 5+ consecutive dry-spell sequences (rainfall < 1.0 mm/day and peak ET₀ ${peakDryEt0} mm/day >= 4.0).`,
      actionableAdvice:
        'Higher evaporative demand expected. Check soil moisture in the root zone, consider organic mulching to conserve moisture, and plan supplemental irrigation based on water availability.',
      applicableDates: uniqueDryDates,
      variablesUsed: ['precipitationSumMm', 'et0FaoEvapotranspirationMm'],
      thresholdRule: '>= 5 consecutive days with non-null precip < 1.0 mm AND non-null ET₀ >= 4.0 mm/day',
      thresholdSource:
        'FAO Irrigation & Drainage Paper No. 56 (ET₀ >= 4.0 mm/day moderate-to-high atmospheric demand) and strict dry-day screen (< 1.0 mm/day, stricter than IMD < 2.5 mm non-rainy day).',
      triggeredValue: `${uniqueDryDates.length} days (peak ET₀ ${peakDryEt0})`,
      triggeredUnit: 'days / mm/day',
    });
  }

  // 4. ADV-WIND-01: Tej hawa / Spray drift khatra (windspeedMaxKmh >= 20.0 km/h)
  const windyDays = days.filter(
    (d) => isValidNumber(d.windspeedMaxKmh) && d.windspeedMaxKmh >= 20.0
  );
  if (windyDays.length > 0) {
    const peakWind = Math.max(...windyDays.map((d) => d.windspeedMaxKmh as number));
    advisories.push({
      id: 'ADV-WIND-01',
      category: 'WIND',
      severity: 'WARNING',
      title: 'High Windspeed — Spray Drift Caution',
      description: `Daily maximum windspeed reaches or exceeds 20 km/h on ${windyDays.length} day(s) (peak: ${peakWind} km/h).`,
      actionableAdvice:
        'Avoid foliar spraying during windy conditions to prevent off-target drift and wastage. Inspect tall standing crops for lodging risk.',
      applicableDates: windyDays.map((d) => d.date),
      variablesUsed: ['windspeedMaxKmh'],
      thresholdRule: 'windspeedMaxKmh >= 20.0 km/h',
      thresholdSource:
        'Krishi Setu daily max wind-drift caution threshold (note: ICAR/DPPQS extension advisories generally suspend spraying when instantaneous wind exceeds 10–12 km/h).',
      triggeredValue: `${peakWind}`,
      triggeredUnit: 'km/h',
    });
  }

  // 5. ADV-SPRAY-01: Shaant aur sookha operational window (verified zero rain = 0, wind 5–15 km/h, maxTemp <= 32°C)
  const idealSprayDays = days.filter(
    (d) =>
      isValidNumber(d.precipitationSumMm) &&
      d.precipitationSumMm === 0 &&
      isValidNumber(d.windspeedMaxKmh) &&
      d.windspeedMaxKmh >= 5 &&
      d.windspeedMaxKmh <= 15 &&
      isValidNumber(d.maxTempC) &&
      d.maxTempC <= 32
  );
  if (idealSprayDays.length > 0) {
    const winds = idealSprayDays.map((d) => d.windspeedMaxKmh as number);
    const maxTemps = idealSprayDays.map((d) => d.maxTempC as number);
    advisories.push({
      id: 'ADV-SPRAY-01',
      category: 'SPRAY_WINDOW',
      severity: 'INFO',
      title: 'Calm & Dry Daily Weather Window',
      description: `Verified dry weather (0 mm rainfall), moderate daily max winds (${Math.min(...winds)}–${Math.max(...winds)} km/h), and temperatures <= 32°C on ${idealSprayDays.length} day(s).`,
      actionableAdvice:
        'Relatively calm daily weather for planned field operations. Always verify local wind conditions at application time and follow registered product label or KVK guidance.',
      applicableDates: idealSprayDays.map((d) => d.date),
      variablesUsed: ['precipitationSumMm', 'windspeedMaxKmh', 'maxTempC'],
      thresholdRule: 'precipitationSumMm === 0 (non-null) AND 5 <= windspeedMaxKmh <= 15 km/h AND maxTempC <= 32°C',
      thresholdSource:
        'Provisional Krishi Setu daily calm-weather screen (requires non-null zero rainfall; note ICAR/DPPQS recommend morning/evening checks below 10–12 km/h before spraying).',
      triggeredValue: `${idealSprayDays.length} day(s) (max wind ${Math.max(...winds)} km/h, max temp ${Math.max(...maxTemps)}°C)`,
      triggeredUnit: 'days',
    });
  }

  // 6. ADV-DISEASE-01: Lagatar nami aur halka garm mausam scouting alert (2+ din rain >= 10mm & maxTemp 22-30°C)
  const fungalDates: string[] = [];
  let maxWetRain = 0;
  for (let i = 0; i <= days.length - 2; i++) {
    const d1 = days[i];
    const d2 = days[i + 1];
    const wet1 =
      isValidNumber(d1.precipitationSumMm) &&
      d1.precipitationSumMm >= 10 &&
      isValidNumber(d1.maxTempC) &&
      d1.maxTempC >= 22 &&
      d1.maxTempC <= 30;
    const wet2 =
      isValidNumber(d2.precipitationSumMm) &&
      d2.precipitationSumMm >= 10 &&
      isValidNumber(d2.maxTempC) &&
      d2.maxTempC >= 22 &&
      d2.maxTempC <= 30;
    if (wet1 && wet2) {
      maxWetRain = Math.max(maxWetRain, d1.precipitationSumMm as number, d2.precipitationSumMm as number);
      fungalDates.push(d1.date, d2.date);
    }
  }
  const uniqueFungalDates = Array.from(new Set(fungalDates));
  if (uniqueFungalDates.length > 0) {
    advisories.push({
      id: 'ADV-DISEASE-01',
      category: 'DISEASE',
      severity: 'WARNING',
      title: 'Persistent Wet & Mild Weather — Crop Scouting Caution',
      description: `Two or more consecutive wet days (>= 10 mm rain, peak ${maxWetRain} mm) with mild daytime temperatures (22–30°C) detected.`,
      actionableAdvice:
        'Prolonged surface moisture may favor foliar fungal pressure in susceptible crops. Scout lower foliage regularly, keep drainage/canopy aeration clear, and consult your district KVK before applying any treatment.',
      applicableDates: uniqueFungalDates,
      variablesUsed: ['precipitationSumMm', 'maxTempC'],
      thresholdRule: '>= 2 consecutive days with non-null precip >= 10 mm AND non-null maxTempC in 22–30°C',
      thresholdSource:
        'Provisional Krishi Setu warm-wet weather proxy (daily relative humidity and leaf wetness are unavailable in current daily records; screening scouting cue only, not a disease diagnosis).',
      triggeredValue: `${uniqueFungalDates.length} day(s) (peak rain ${maxWetRain} mm)`,
      triggeredUnit: 'days / mm',
    });
  }

  return advisories;
}
