/**
 * Krishi Setu — Weather Phase B View-Model, Formatting & Chart Utilities
 *
 * Strictly deterministic formatting and SVG chart geometry builders:
 *  - Preserves null vs 0 mm rainfall cleanly (null NEVER becomes 0).
 *  - Handles all 4 Phase A statuses (LIVE, CACHED_FRESH, STALE_FALLBACK, UNAVAILABLE).
 *  - Suppresses Today/Tomorrow wording on historical ERA5 dates.
 *  - Translates WMO weather codes and Phase A advisories cleanly into simple Hindi & English.
 */

export function isValidNum(val) {
  return val !== null && val !== undefined && typeof val === 'number' && Number.isFinite(val);
}

/**
 * Normalizes backend status cleanly while enforcing: stale cached weather NEVER displays as live or fresh.
 */
export function resolveDataStatus(weatherData) {
  if (!weatherData) return 'UNAVAILABLE';
  if (weatherData.dataStatus === 'UNAVAILABLE') return 'UNAVAILABLE';
  if (
    weatherData.dataStatus === 'STALE_FALLBACK' ||
    weatherData.isDegraded === true ||
    weatherData.isStale === true ||
    weatherData.freshness?.isStale === true
  ) {
    return 'STALE_FALLBACK';
  }
  if (weatherData.dataStatus === 'HISTORICAL') return 'HISTORICAL';
  if (weatherData.dataStatus === 'CACHED_FRESH' || weatherData.isCached === true) {
    return 'CACHED_FRESH';
  }
  if (weatherData.dataStatus === 'LIVE') return 'LIVE';
  return Array.isArray(weatherData.forecastDays) && weatherData.forecastDays.length > 0
    ? 'LIVE'
    : 'UNAVAILABLE';
}

export function getWeatherStatusMeta(weatherData, lang = 'hi') {
  const isHi = lang === 'hi';
  const status = resolveDataStatus(weatherData);
  const ageHours = weatherData?.freshness?.ageHours;
  const ageText = isValidNum(ageHours)
    ? isHi
      ? `${ageHours} घंटे पहले अपडेट`
      : `${ageHours}h old`
    : '';

  switch (status) {
    case 'LIVE':
      return {
        status: 'LIVE',
        badgeText: isHi ? 'सजीव मौसम (ताज़ा)' : 'Live Weather',
        detailText: isHi ? 'Open-Meteo से अभी प्राप्त ताज़ा डेटा' : 'Fetched live from Open-Meteo',
        bannerType: null,
        badgeClass:
          'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700',
        dotClass: 'bg-emerald-500',
      };
    case 'CACHED_FRESH':
      return {
        status: 'CACHED_FRESH',
        badgeText: isHi
          ? `ताज़ा सुरक्षित डेटा${ageText ? ` (${ageText})` : ''}`
          : `Recent Cached Forecast${ageText ? ` (${ageText})` : ''}`,
        detailText: isHi
          ? 'निर्धारित समय-सीमा के भीतर सहेजा गया डेटा'
          : 'Served from local cache within freshness window',
        bannerType: null,
        badgeClass:
          'bg-sky-100 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 border-sky-300 dark:border-sky-700',
        dotClass: 'bg-sky-500',
      };
    case 'STALE_FALLBACK':
      return {
        status: 'STALE_FALLBACK',
        badgeText: isHi
          ? `पुराना डेटा • लाइव सेवा उपलब्ध नहीं${ageText ? ` (${ageText})` : ''}`
          : `Stale Cached Data • Live Unavailable${ageText ? ` (${ageText})` : ''}`,
        detailText: isHi
          ? 'चेतावनी: अभी ताज़ा मौसम सेवा से संपर्क नहीं हो सका, इसलिए पहले से सहेजा हुआ पुराना डेटा दिखाया जा रहा है। खेत का कोई बड़ा निर्णय लेने से पहले समय की जांच करें।'
          : 'Notice: Live Open-Meteo refresh could not be reached. Showing previously saved stale cached weather — verify timestamp before field decisions.',
        bannerType: 'warning',
        badgeClass:
          'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-700',
        dotClass: 'bg-amber-500',
      };
    case 'HISTORICAL':
      return {
        status: 'HISTORICAL',
        badgeText: isHi ? 'ऐतिहासिक मौसम रिकॉर्ड (ERA5)' : 'Historical Weather Archive (ERA5)',
        detailText: isHi
          ? 'पिछली तारीखों का अवलोकन डेटा — इस पर लाइव खेत चेतावनी लागू नहीं होती।'
          : 'Past observational archive — live field advisories are intentionally suppressed.',
        bannerType: 'info',
        badgeClass:
          'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300 border-indigo-300 dark:border-indigo-700',
        dotClass: 'bg-indigo-500',
      };
    case 'UNAVAILABLE':
    default:
      return {
        status: 'UNAVAILABLE',
        badgeText: isHi ? 'मौसम डेटा उपलब्ध नहीं' : 'Weather Data Unavailable',
        detailText: isHi
          ? 'इस स्थान या समय-सीमा के लिए मौसम जानकारी अभी उपलब्ध नहीं है।'
          : 'Weather records are unavailable for the selected location or date range.',
        bannerType: 'unavailable',
        badgeClass:
          'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-700',
        dotClass: 'bg-rose-500',
      };
  }
}

export function formatRainfall(mm, lang = 'hi') {
  const isHi = lang === 'hi';
  if (!isValidNum(mm)) {
    return isHi ? 'उपलब्ध नहीं' : 'Unavailable';
  }
  if (mm === 0) {
    return isHi ? '0 मिमी (बारिश नहीं)' : '0 mm (No rain)';
  }
  return isHi ? `${mm} मिमी` : `${mm} mm`;
}

export function formatHumidity(pct, lang = 'hi') {
  const isHi = lang === 'hi';
  if (!isValidNum(pct)) {
    return isHi ? 'उपलब्ध नहीं' : 'Unavailable';
  }
  return `${pct}%`;
}

export function formatTemperature(tempC, lang = 'hi') {
  const isHi = lang === 'hi';
  if (!isValidNum(tempC)) {
    return isHi ? 'उपलब्ध नहीं' : 'Unavailable';
  }
  return `${Math.round(tempC * 10) / 10}°C`;
}

export function formatWind(kmh, lang = 'hi') {
  const isHi = lang === 'hi';
  if (!isValidNum(kmh)) {
    return isHi ? 'उपलब्ध नहीं' : 'Unavailable';
  }
  return isHi ? `${kmh} किमी/घंटा` : `${kmh} km/h`;
}

export function formatEt0(et0Mm, lang = 'hi') {
  const isHi = lang === 'hi';
  if (!isValidNum(et0Mm)) {
    return isHi ? 'उपलब्ध नहीं' : 'Unavailable';
  }
  return isHi ? `${et0Mm} मिमी/दिन` : `${et0Mm} mm/day`;
}

const WMO_HI = {
  0: 'साफ़ आसमान',
  1: 'मुख्यतः साफ़',
  2: 'हल्के बादल',
  3: 'घने बादल',
  45: 'कोहरा / धुंध',
  48: 'बर्फीला कोहरा',
  51: 'हल्की बूंदाबांदी',
  53: 'मध्यम बूंदाबांदी',
  55: 'घनी बूंदाबांदी',
  61: 'हल्की बारिश',
  63: 'मध्यम बारिश',
  65: 'तेज़ बारिश',
  71: 'हल्की बर्फ़बारी',
  73: 'मध्यम बर्फ़बारी',
  75: 'तेज़ बर्फ़बारी',
  80: 'हल्की बौछारें',
  81: 'मध्यम बौछारें',
  82: 'मूसलाधार बौछारें',
  95: 'गरज-चमक के साथ बारिश',
  96: 'गरज-चमक व ओलावृष्टि',
  99: 'तेज़ आंधी व ओलावृष्टि',
};

export function getWmoDescription(code, rawDesc, lang = 'hi') {
  const isHi = lang === 'hi';
  if (isHi) {
    if (isValidNum(code) && WMO_HI[code]) return WMO_HI[code];
    return rawDesc || 'डेटा उपलब्ध नहीं';
  }
  return rawDesc || (isValidNum(code) ? `WMO Code ${code}` : 'Unavailable');
}

export function formatObservationDayLabel(dateStr, index, isHistorical, lang = 'hi') {
  const isHi = lang === 'hi';
  const parsed = new Date(`${dateStr}T00:00:00`);
  const locale = isHi ? 'hi-IN' : 'en-IN';
  const formatted = Number.isNaN(parsed.getTime())
    ? dateStr
    : parsed.toLocaleDateString(locale, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        ...(isHistorical ? { year: 'numeric' } : {}),
      });

  if (isHistorical) {
    return formatted;
  }
  if (index === 0) return isHi ? `आज (${formatted})` : `Today (${formatted})`;
  if (index === 1) return isHi ? `कल (${formatted})` : `Tomorrow (${formatted})`;
  return formatted;
}

const ADVISORY_HI = {
  'ADV-HEAT-01': {
    title: 'अधिक गर्मी और वाष्पीकरण तनाव की चेतावनी',
    description: (adv) =>
      `अधिकतम तापमान ${adv.applicableDates?.length || 0} दिन 35°C या उससे अधिक रहने का अनुमान है (अधिकतम: ${adv.triggeredValue || '—'}°C)।`,
    actionableAdvice:
      'सिंचाई उपलब्ध हो तो सुबह जल्दी या शाम के समय हल्की सिंचाई करें ताकि मिट्टी व फसल ठंडी रहे। दोपहर की तेज़ धूप में खेत का कार्य और छिड़काव न करें।',
    thresholdSource:
      'कृषि सेतु दिन के तापमान की प्रारंभिक जांच सीमा (IMD 40°C मैदानी लू मानक से नीचे; सामान्य सावधानी)।',
  },
  'ADV-RAIN-01': {
    title: 'भारी बारिश और जलभराव की चेतावनी',
    description: (adv) =>
      `अधिक बारिश की संभावना है (दर्ज मान: ${adv.triggeredValue || '—'} मिमी, ${adv.applicableDates?.length || 0} दिन प्रभावित)।`,
    actionableAdvice:
      'खेत में पानी निकासी की नालियां तुरंत साफ़ रखें ताकि जड़ों में पानी न भरे। भारी बारिश से पहले यूरिया या किसी भी छिड़काव को टाल दें।',
    thresholdSource:
      'भारतीय मौसम विज्ञान विभाग (IMD) 24-घंटे वर्षा स्तर (35.6–64.4 मिमी मध्यम से भारी; >= 64.5 मिमी भारी) एवं 3-दिवसीय संचयी सीमा (>= 60 मिमी)।',
  },
  'ADV-DRY-01': {
    title: 'लगातार सूखे दिन और नमी में कमी',
    description: (adv) =>
      `लगातार 5 या अधिक सूखे दिन (< 1 मिमी बारिश) और अधिक वाष्पीकरण दर्ज हुआ है (${adv.triggeredValue || '—'})।`,
    actionableAdvice:
      'जड़ क्षेत्र की नमी जांचें। नमी बचाने के लिए पलवार (मल्च) का उपयोग करें और पानी की उपलब्धता के अनुसार सिंचाई की योजना बनाएं।',
    thresholdSource:
      'FAO-56 वाष्पीकरण मानक (ET₀ >= 4.0 मिमी/दिन उच्च मांग) एवं सख्त सूखा-दिन जांच (< 1.0 मिमी/दिन बारिश)।',
  },
  'ADV-WIND-01': {
    title: 'तेज़ हवा — छिड़काव बहाव से सावधानी',
    description: (adv) =>
      `हवा की अधिकतम गति ${adv.applicableDates?.length || 0} दिन 20 किमी/घंटा या अधिक रहने का अनुमान है (अधिकतम: ${adv.triggeredValue || '—'} किमी/घंटा)।`,
    actionableAdvice:
      'तेज़ हवा में पत्तियों पर किसी भी घोल का छिड़काव न करें, क्योंकि दवा हवा में उड़कर बर्बाद होगी। ऊंची फसलों को गिरने से बचाने के लिए जांच करें।',
    thresholdSource:
      'कृषि सेतु तेज़ हवा सावधानी सीमा (ICAR/DPPQS आमतौर पर 10–12 किमी/घंटा से तेज़ हवा में छिड़काव रोकने की सलाह देते हैं)।',
  },
  'ADV-SPRAY-01': {
    title: 'शांत और सूखे मौसम का दिन',
    description: (adv) =>
      `सत्यापित सूखा दिन (0 मिमी बारिश), हल्की से मध्यम हवा (5–15 किमी/घंटा) और सामान्य तापमान (<= 32°C) — ${adv.applicableDates?.length || 0} दिन।`,
    actionableAdvice:
      'नियोजित खेती कार्य के लिए मौसम अपेक्षाकृत शांत है। छिड़काव से पहले उस समय की वास्तविक हवा अवश्य जांचें और KVK या उत्पाद लेबल निर्देशों का पालन करें।',
    thresholdSource:
      'कृषि सेतु दैनिक शांत-मौसम प्रारंभिक जांच (बिना वर्षा 0 मिमी व मध्यम हवा पर आधारित; छिड़काव से पहले ताज़ा स्थानीय हवा जांचें)।',
  },
  'ADV-DISEASE-01': {
    title: 'लगातार नमी व हल्के तापमान — फसल निरीक्षण सलाह',
    description: (adv) =>
      `लगातार 2 या अधिक दिनों तक बारिश (>= 10 मिमी) और 22–30°C तापमान रहने से नमी बनी रह सकती है (अधिकतम बारिश: ${adv.triggeredValue || '—'})।`,
    actionableAdvice:
      'लगातार गीलेपन से पत्तियों पर फफूंद का खतरा बढ़ सकता है। निचली पत्तियों की नियमित जांच करें, हवा का बहाव बनाए रखें और किसी उपचार से पहले नजदीकी KVK से सलाह लें।',
    thresholdSource:
      'कृषि सेतु प्रारंभिक नमी-तापमान जांच (दैनिक आर्द्रता डेटा उपलब्ध न होने के कारण यह केवल निगरानी संकेत है, रोग निदान नहीं)।',
  },
};

export function localizeAdvisory(adv, lang = 'hi') {
  const isHi = lang === 'hi';
  if (!isHi) return adv;
  const tr = ADVISORY_HI[adv.id];
  if (!tr) return adv;
  return {
    ...adv,
    title: tr.title,
    description: typeof tr.description === 'function' ? tr.description(adv) : adv.description,
    actionableAdvice: tr.actionableAdvice,
    thresholdSource: tr.thresholdSource,
  };
}

/**
 * Pure SVG Bar Chart Model for Daily Rainfall (preserves null vs 0 mm strictly).
 */
export function buildRainfallChartModel(days = []) {
  const width = 560;
  const height = 210;
  const pad = { top: 20, right: 16, bottom: 42, left: 42 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  if (!days || days.length === 0) {
    return { width, height, pad, maxY: 10, bars: [], hasAnyData: false };
  }

  const validValues = days
    .map((d) => d.precipitationSumMm)
    .filter((v) => isValidNum(v));
  const rawMax = validValues.length > 0 ? Math.max(...validValues) : 0;
  const maxY = rawMax <= 5 ? 10 : Math.ceil(rawMax * 1.2);
  const slotW = plotW / days.length;
  const barW = Math.min(28, Math.max(8, slotW * 0.56));

  const bars = days.map((d, idx) => {
    const val = d.precipitationSumMm;
    const missing = !isValidNum(val);
    const centerX = pad.left + idx * slotW + slotW / 2;
    const x = centerX - barW / 2;
    const barH = missing ? 0 : Math.max(val > 0 ? 4 : 0, (val / maxY) * plotH);
    const y = pad.top + plotH - barH;
    return {
      date: d.date,
      shortDate: d.date ? d.date.slice(5) : '',
      value: missing ? null : val,
      isMissing: missing,
      isZero: !missing && val === 0,
      x,
      centerX,
      y,
      barW,
      barH,
      baseY: pad.top + plotH,
    };
  });

  return {
    width,
    height,
    pad,
    maxY,
    bars,
    hasAnyData: validValues.length > 0,
  };
}

/**
 * Pure SVG Line Chart Model for Max / Min Temperature (breaks lines across null gaps).
 */
export function buildTempChartModel(days = []) {
  const width = 560;
  const height = 210;
  const pad = { top: 20, right: 16, bottom: 42, left: 42 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  if (!days || days.length === 0) {
    return {
      width,
      height,
      pad,
      minY: 0,
      maxY: 45,
      maxSegments: [],
      minSegments: [],
      points: [],
      hasAnyData: false,
    };
  }

  const temps = [];
  for (const d of days) {
    if (isValidNum(d.maxTempC)) temps.push(d.maxTempC);
    if (isValidNum(d.minTempC)) temps.push(d.minTempC);
  }

  const rawMin = temps.length > 0 ? Math.min(...temps) : 10;
  const rawMax = temps.length > 0 ? Math.max(...temps) : 35;
  const minY = Math.floor((rawMin - 3) / 5) * 5;
  const maxY = Math.ceil((rawMax + 3) / 5) * 5;
  const spanY = Math.max(5, maxY - minY);

  const toY = (t) => pad.top + plotH - ((t - minY) / spanY) * plotH;
  const slotW = plotW / days.length;

  const points = days.map((d, idx) => {
    const cx = pad.left + idx * slotW + slotW / 2;
    const hasMax = isValidNum(d.maxTempC);
    const hasMin = isValidNum(d.minTempC);
    return {
      date: d.date,
      shortDate: d.date ? d.date.slice(5) : '',
      cx,
      maxTempC: hasMax ? d.maxTempC : null,
      minTempC: hasMin ? d.minTempC : null,
      maxY: hasMax ? toY(d.maxTempC) : null,
      minY: hasMin ? toY(d.minTempC) : null,
    };
  });

  function splitSegments(key) {
    const segs = [];
    let current = [];
    for (const p of points) {
      if (p[key] !== null) {
        current.push({ x: p.cx, y: p[key] });
      } else {
        if (current.length > 0) {
          segs.push(current);
          current = [];
        }
      }
    }
    if (current.length > 0) segs.push(current);
    return segs;
  }

  return {
    width,
    height,
    pad,
    minY,
    maxY,
    maxSegments: splitSegments('maxY'),
    minSegments: splitSegments('minY'),
    points,
    hasAnyData: temps.length > 0,
  };
}

/**
 * Partitions safety risk cards so unnecessary LOW risk cards are hidden from the primary grid.
 * If meaningfulRisks is empty, UI displays the calm-weather "No major risk" summary instead.
 */
export function partitionRiskAdvisories(advisories = []) {
  if (!Array.isArray(advisories)) {
    return { meaningfulRisks: [], lowRisks: [], hasMajorRisk: false };
  }
  const meaningfulRisks = advisories.filter((a) => a && a.riskLevel !== 'LOW');
  const lowRisks = advisories.filter((a) => a && a.riskLevel === 'LOW');
  return {
    meaningfulRisks,
    lowRisks,
    hasMajorRisk: meaningfulRisks.some(
      (a) => a.riskLevel === 'SEVERE' || a.riskLevel === 'WARNING' || a.riskLevel === 'WATCH'
    ),
  };
}
