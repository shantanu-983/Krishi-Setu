/**
 * Climate Risk Engine — Weather Service
 *
 * Yeh service Open-Meteo API (free, bina API key ke) se live forecast aur historical
 * weather data fetch karti hai aur MongoDB mein cache-first strategy ke saath store karti hai.
 *
 * KEY SAFETY & RELIABILITY CONSTRAINTS:
 *  - FORECAST aur HISTORICAL records ko alag rakhti hai.
 *  - Koi fake/invented CRI, MOS, ya COS composite scores nahi banati.
 *  - Cache-first on forecast reads: `WEATHER_STALE_AFTER_HOURS` ke andar cached data return hota hai;
 *    API failure par stale cache `STALE_FALLBACK` metadata ke saath serve hota hai.
 *  - Missing meteorological values hamesha `null` rehti hain (koi fake 60% RH ya 0 mm rain nahi).
 *  - Historical ERA5 queries par live actionable field advisories suppress ki jaati hain.
 *  - Attribution: "Weather data by Open-Meteo.com" (CC BY 4.0).
 */

import axios, { AxiosError } from 'axios';
import mongoose from 'mongoose';
import { WeatherRecord, ICachedCurrentConditions } from '../../models/WeatherRecord';
import { Crop } from '../../models/Crop';
import { config } from '../../config/env';
import { ExternalApiError, ValidationError } from '../../shared/errors';
import { checkFreshness } from '../../shared/provenance';
import { generateAgronomicAdvisories, AgronomicAdvisory } from './advisory.service';
import {
  generateFarmerSafetyAdvisories,
  buildOfficialDisasterAlertsStatus,
  FarmerSafetyAdvisory,
  OfficialDisasterAlertsStatus,
  FarmerCropContext,
  CropGrowthStage,
} from './risk-advisory.service';
import {
  generateWeatherGuidance,
  WeatherGuidance,
} from './guidance.service';

const OPEN_METEO_FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const OPEN_METEO_ARCHIVE_URL = 'https://archive-api.open-meteo.com/v1/archive';
const OPEN_METEO_ATTRIBUTION = 'Weather data by Open-Meteo.com';
const OPEN_METEO_SOURCE_URL = 'https://open-meteo.com/';
const OPEN_METEO_FORECAST_SOURCE = 'Open-Meteo Forecast API';
const OPEN_METEO_HISTORICAL_SOURCE = 'Open-Meteo Historical API';
const OPEN_METEO_FORECAST_MODEL = 'best_match';
const OPEN_METEO_HISTORICAL_MODEL = 'era5';

export const COORDINATE_PRECISION_DECIMALS = 2;
export const MAX_HISTORICAL_DAYS = 90;

// WMO weather code descriptions (mausam ke standard numeric codes ka short description)
const WMO_DESCRIPTIONS: Record<number, string> = {
  0: 'Clear sky',
  1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast',
  45: 'Foggy', 48: 'Icy fog',
  51: 'Light drizzle', 53: 'Moderate drizzle', 55: 'Dense drizzle',
  61: 'Slight rain', 63: 'Moderate rain', 65: 'Heavy rain',
  71: 'Slight snow', 73: 'Moderate snow', 75: 'Heavy snow',
  80: 'Slight showers', 81: 'Moderate showers', 82: 'Violent showers',
  95: 'Thunderstorm', 96: 'Thunderstorm with hail', 99: 'Heavy thunderstorm with hail',
};

export function canonicalizeCoord(
  value: number,
  decimals = COORDINATE_PRECISION_DECIMALS
): number {
  const factor = 10 ** decimals;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function isValidCalendarDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  return (
    utc.getUTCFullYear() === y &&
    utc.getUTCMonth() === m - 1 &&
    utc.getUTCDate() === d
  );
}

export interface WeatherQueryParams {
  latitude: number;
  longitude: number;
  locationLabel?: string;
  days?: number;             // For forecast: 1–16 days ahead (default: 7)
  crop?: string;             // Optional read-only farmer crop filter
  isIrrigated?: boolean;     // Optional read-only farmer irrigation flag
  growthStage?: CropGrowthStage; // Optional read-only crop growth stage
}

export interface DailyWeatherEntry {
  date: string;              // YYYY-MM-DD
  recordType: 'FORECAST' | 'HISTORICAL';
  maxTempC: number | null;
  minTempC: number | null;
  precipitationSumMm: number | null;
  et0FaoEvapotranspirationMm: number | null;
  weatherCode: number | null;
  weatherDescription: string | null;
  windspeedMaxKmh: number | null;
}

export interface CurrentWeatherEntry {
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

export interface HistoricalWeatherSummary {
  startDate: string;
  endDate: string;
  totalDaysRequested: number;
  daysWithData: number;
  daysMissingRainfall: number;
  totalRainfallMm: number | null;
  rainyDaysCount: number | null;
  maxTemperatureC: number | null;
  minTemperatureC: number | null;
  meanMaxTempC: number | null;
  meanMinTempC: number | null;
  totalEt0Mm: number | null;
  rainyDayDefinitionSource: string;
  note: string;
}

export type WeatherDataStatus =
  | 'LIVE'
  | 'CACHED_FRESH'
  | 'STALE_FALLBACK'
  | 'HISTORICAL'
  | 'UNAVAILABLE';

export interface WeatherResponse {
  latitude: number;
  longitude: number;
  canonicalLatitude?: number;
  canonicalLongitude?: number;
  locationLabel?: string;
  timezone: string;
  attribution: string;
  sourceUrl: string;
  retrievedAt: string;
  freshness: { isStale: boolean; ageHours: number };
  dataStatus?: WeatherDataStatus;
  isCached?: boolean;
  isStale?: boolean;
  isDegraded?: boolean;
  degradedReason?: string;
  current?: CurrentWeatherEntry | null;
  forecastDays: DailyWeatherEntry[];
  advisories?: AgronomicAdvisory[];
  farmerSafetyAdvisories?: FarmerSafetyAdvisory[];
  weatherGuidance?: WeatherGuidance | null;
  officialDisasterAlerts?: OfficialDisasterAlertsStatus;
  farmerContextApplied?: FarmerCropContext | null;
  historicalSummary?: HistoricalWeatherSummary | null;
  limitations: string[];
}

// ─── Forecast Fetch aur Store Karein (Cache-First + Outage Fallback) ──────────
/**
 * Farmer ke location ke liye weather forecast fetch karta hai.
 * Pehle MongoDB cache check karta hai; stale ya missing hone par Open-Meteo call karta hai,
 * aur API fail hone par stale cache ko explicit degraded metadata ke saath serve karta hai.
 */

export async function fetchWeatherForecast(
  params: WeatherQueryParams
): Promise<WeatherResponse> {
  const days = Math.min(Math.max(params.days ?? 7, 1), 16);
  const canonLat = canonicalizeCoord(params.latitude);
  const canonLon = canonicalizeCoord(params.longitude);
  const cropContext = await resolveReadOnlyCropContext(
    params.crop,
    params.isIrrigated,
    params.growthStage
  );
  const officialDisasterAlerts = buildOfficialDisasterAlertsStatus();

  // 1. Pehle MongoDB mein fresh cached forecast check karein
  const cached = await findForecastCache(canonLat, canonLon, params.latitude, params.longitude);
  const hasFullWindow = cached !== null && cached.forecastDays.length >= days;

  if (cached && hasFullWindow && !cached.freshness.isStale) {
    const sliced = cached.forecastDays.slice(0, days);
    const farmerSafetyAdvisories = generateFarmerSafetyAdvisories(sliced, {
      retrievedAt: cached.retrievedAt,
      isStale: false,
      cropContext,
    });
    const weatherGuidance = generateWeatherGuidance({
      days: sliced,
      current: cached.current ?? null,
      safetyAdvisories: farmerSafetyAdvisories,
      retrievedAt: cached.retrievedAt,
      isStale: false,
      isCached: true,
      ageHours: cached.freshness.ageHours,
      cropContext,
    });
    return {
      ...cached,
      locationLabel: params.locationLabel ?? cached.locationLabel,
      forecastDays: sliced,
      advisories: generateAgronomicAdvisories(sliced),
      farmerSafetyAdvisories,
      weatherGuidance,
      officialDisasterAlerts,
      farmerContextApplied: cropContext ?? null,
      dataStatus: 'CACHED_FRESH',
      isCached: true,
      isStale: false,
      isDegraded: false,
      limitations: [
        `Served from fresh MongoDB cache (within ${config.WEATHER_STALE_AFTER_HOURS}h freshness window).`,
        'Forecast accuracy decreases beyond 7 days.',
        'Actionable agronomic advisories are derived using rule-based meteorological thresholds.',
        'Attribution: Weather data by Open-Meteo.com (CC BY 4.0)',
      ],
    };
  }

  // 2. Cache miss, adhura window, ya stale cache hone par Open-Meteo se live refresh karein
  let rawData: OpenMeteoForecastResponse;
  try {
    const response = await axios.get<OpenMeteoForecastResponse>(
      OPEN_METEO_FORECAST_URL,
      {
        params: {
          latitude: canonLat,
          longitude: canonLon,
          current: [
            'temperature_2m',
            'relative_humidity_2m',
            'apparent_temperature',
            'precipitation',
            'weather_code',
            'wind_speed_10m',
            'is_day',
          ].join(','),
          daily: [
            'temperature_2m_max',
            'temperature_2m_min',
            'precipitation_sum',
            'et0_fao_evapotranspiration',
            'weathercode',
            'windspeed_10m_max',
          ].join(','),
          timezone: 'Asia/Kolkata',
          forecast_days: days,
        },
        timeout: config.EXTERNAL_API_TIMEOUT_MS,
      }
    );
    rawData = response.data;
  } catch (err) {
    const msg = err instanceof AxiosError
      ? `Open-Meteo returned ${err.response?.status ?? 'no response'}: ${err.message}`
      : String(err);

    // 3. Outage fallback: API fail hone par stale/partial cached forecast ko explicit degraded markers ke saath dein
    if (cached && cached.forecastDays.length > 0) {
      const slicedDays = cached.forecastDays.slice(0, days);
      const staleAge = cached.freshness.ageHours;
      const farmerSafetyAdvisories = generateFarmerSafetyAdvisories(slicedDays, {
        retrievedAt: cached.retrievedAt,
        isStale: true,
        cropContext,
      });
      const weatherGuidance = generateWeatherGuidance({
        days: slicedDays,
        current: cached.current ?? null,
        safetyAdvisories: farmerSafetyAdvisories,
        retrievedAt: cached.retrievedAt,
        isStale: true,
        isCached: true,
        ageHours: staleAge,
        cropContext,
      });
      return {
        ...cached,
        locationLabel: params.locationLabel ?? cached.locationLabel,
        forecastDays: slicedDays,
        advisories: generateAgronomicAdvisories(slicedDays),
        farmerSafetyAdvisories,
        weatherGuidance,
        officialDisasterAlerts,
        farmerContextApplied: cropContext ?? null,
        dataStatus: 'STALE_FALLBACK',
        isCached: true,
        isStale: true,
        isDegraded: true,
        degradedReason: `External Open-Meteo refresh failed (${msg}); returning cached forecast.`,
        limitations: [
          `DEGRADED STALE FALLBACK: External Open-Meteo API unavailable (${msg}). Cached data is ${staleAge}h old — do not treat as live observations.`,
          'Forecast accuracy decreases beyond 7 days.',
          'Actionable agronomic advisories are derived using rule-based meteorological thresholds.',
          'Attribution: Weather data by Open-Meteo.com (CC BY 4.0)',
        ],
      };
    }

    throw new ExternalApiError('Open-Meteo', msg);
  }

  const retrievedAt = new Date();
  const entries = mapForecastDays(rawData, 'FORECAST');
  const currentEntry = mapCurrentObservation(rawData.current, retrievedAt);

  // Canonical coordinate key (rounded) ke saath MongoDB mein upsert karein taaki duplicate records na banein
  await upsertWeatherRecords({
    canonLat,
    canonLon,
    requestedLat: params.latitude,
    requestedLon: params.longitude,
    locationLabel: params.locationLabel,
    entries,
    retrievedAt,
    sourceName: OPEN_METEO_FORECAST_SOURCE,
    modelUsed: OPEN_METEO_FORECAST_MODEL,
    currentConditions: currentEntry ? toCachedCurrent(currentEntry) : undefined,
  });

  const freshness = checkFreshness(retrievedAt, config.WEATHER_STALE_AFTER_HOURS);
  const publicEntries = entries.map(toPublicEntry);
  const advisories = generateAgronomicAdvisories(publicEntries);
  const farmerSafetyAdvisories = generateFarmerSafetyAdvisories(publicEntries, {
    retrievedAt: retrievedAt.toISOString(),
    isStale: false,
    cropContext,
  });
  const weatherGuidance = generateWeatherGuidance({
    days: publicEntries,
    current: currentEntry,
    safetyAdvisories: farmerSafetyAdvisories,
    retrievedAt: retrievedAt.toISOString(),
    isStale: false,
    isCached: false,
    ageHours: 0,
    cropContext,
  });

  return {
    latitude: rawData.latitude ?? canonLat,
    longitude: rawData.longitude ?? canonLon,
    canonicalLatitude: canonLat,
    canonicalLongitude: canonLon,
    locationLabel: params.locationLabel,
    timezone: rawData.timezone ?? 'Asia/Kolkata',
    attribution: OPEN_METEO_ATTRIBUTION,
    sourceUrl: OPEN_METEO_SOURCE_URL,
    retrievedAt: retrievedAt.toISOString(),
    freshness,
    dataStatus: 'LIVE',
    isCached: false,
    isStale: false,
    isDegraded: false,
    current: currentEntry,
    forecastDays: publicEntries,
    advisories,
    farmerSafetyAdvisories,
    weatherGuidance,
    officialDisasterAlerts,
    farmerContextApplied: cropContext ?? null,
    limitations: [
      'Forecast accuracy decreases beyond 7 days.',
      'Data represents a single coordinate point — local micro-climate variations are not captured.',
      'Actionable agronomic advisories are derived using rule-based meteorological thresholds.',
      'Attribution: Weather data by Open-Meteo.com (CC BY 4.0)',
    ],
  };
}

// ─── Historical Weather Fetch aur Store (Copernicus ERA5 Archive + Cache) ─────
/**
 * Past dates (max 90 days) ka historical ERA5 weather fetch karta hai.
 * Historical mode mein live actionable field advisories kabhi return nahi hotin.
 */

export interface WeatherHistoricalParams {
  latitude: number;
  longitude: number;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  locationLabel?: string;
}

export async function fetchWeatherHistorical(
  params: WeatherHistoricalParams
): Promise<WeatherResponse> {
  validateHistoricalRange(params.startDate, params.endDate);

  const canonLat = canonicalizeCoord(params.latitude);
  const canonLon = canonicalizeCoord(params.longitude);
  const startMs = Date.parse(`${params.startDate}T00:00:00.000Z`);
  const endMs = Date.parse(`${params.endDate}T00:00:00.000Z`);
  const expectedDays = Math.round((endMs - startMs) / (1000 * 60 * 60 * 24)) + 1;

  // 1. Poori requested date range ke liye pehle MongoDB historical cache check karein
  const cachedHist = await findHistoricalCache(
    canonLat,
    canonLon,
    params.latitude,
    params.longitude,
    new Date(startMs),
    new Date(endMs)
  );

  if (cachedHist && cachedHist.forecastDays.length >= expectedDays) {
    const summary = computeHistoricalSummary(
      params.startDate,
      params.endDate,
      expectedDays,
      cachedHist.forecastDays
    );
    return {
      ...cachedHist,
      locationLabel: params.locationLabel ?? cachedHist.locationLabel,
      dataStatus: 'CACHED_FRESH',
      isCached: true,
      isStale: false,
      isDegraded: false,
      current: null,
      advisories: [], // Never emit live field warnings on historical observations
      farmerSafetyAdvisories: [],
      weatherGuidance: null,
      officialDisasterAlerts: buildOfficialDisasterAlertsStatus(),
      historicalSummary: summary,
      limitations: [
        'Historical observations served from MongoDB cache (Copernicus ERA5 / Open-Meteo archive).',
        'Live field advisories are suppressed for historical observations; descriptive summary provided instead.',
        'Attribution: Weather data by Open-Meteo.com (CC BY 4.0)',
      ],
    };
  }

  let rawData: OpenMeteoForecastResponse;
  try {
    const response = await axios.get<OpenMeteoForecastResponse>(
      OPEN_METEO_ARCHIVE_URL,
      {
        params: {
          latitude: canonLat,
          longitude: canonLon,
          start_date: params.startDate,
          end_date: params.endDate,
          daily: [
            'temperature_2m_max',
            'temperature_2m_min',
            'precipitation_sum',
            'et0_fao_evapotranspiration',
            'weathercode',
            'windspeed_10m_max',
          ].join(','),
          timezone: 'Asia/Kolkata',
        },
        timeout: config.EXTERNAL_API_TIMEOUT_MS,
      }
    );
    rawData = response.data;
  } catch (err) {
    const msg = err instanceof AxiosError
      ? `Open-Meteo archive returned ${err.response?.status ?? 'no response'}: ${err.message}`
      : String(err);

    if (cachedHist && cachedHist.forecastDays.length > 0) {
      const summary = computeHistoricalSummary(
        params.startDate,
        params.endDate,
        expectedDays,
        cachedHist.forecastDays
      );
      return {
        ...cachedHist,
        locationLabel: params.locationLabel ?? cachedHist.locationLabel,
        dataStatus: 'STALE_FALLBACK',
        isCached: true,
        isStale: true,
        isDegraded: true,
        degradedReason: `External Open-Meteo archive failed (${msg}); returning partial cached historical records.`,
        current: null,
        advisories: [],
        farmerSafetyAdvisories: [],
        weatherGuidance: null,
        officialDisasterAlerts: buildOfficialDisasterAlertsStatus(),
        historicalSummary: summary,
        limitations: [
          `DEGRADED PARTIAL CACHE: Open-Meteo Archive unavailable (${msg}). Returning ${cachedHist.forecastDays.length} of ${expectedDays} cached day(s).`,
          'Live field advisories are suppressed for historical observations.',
          'Attribution: Weather data by Open-Meteo.com (CC BY 4.0)',
        ],
      };
    }

    throw new ExternalApiError('Open-Meteo Archive', msg);
  }

  const retrievedAt = new Date();
  const entries = mapForecastDays(rawData, 'HISTORICAL');

  await upsertWeatherRecords({
    canonLat,
    canonLon,
    requestedLat: params.latitude,
    requestedLon: params.longitude,
    locationLabel: params.locationLabel,
    entries,
    retrievedAt,
    sourceName: OPEN_METEO_HISTORICAL_SOURCE,
    modelUsed: OPEN_METEO_HISTORICAL_MODEL,
  });

  const publicEntries = entries.map(toPublicEntry);
  const summary = computeHistoricalSummary(
    params.startDate,
    params.endDate,
    expectedDays,
    publicEntries
  );

  if (publicEntries.length === 0) {
    return {
      latitude: rawData.latitude ?? canonLat,
      longitude: rawData.longitude ?? canonLon,
      canonicalLatitude: canonLat,
      canonicalLongitude: canonLon,
      locationLabel: params.locationLabel,
      timezone: rawData.timezone ?? 'Asia/Kolkata',
      attribution: OPEN_METEO_ATTRIBUTION,
      sourceUrl: OPEN_METEO_SOURCE_URL,
      retrievedAt: retrievedAt.toISOString(),
      freshness: { isStale: false, ageHours: 0 },
      dataStatus: 'UNAVAILABLE',
      isCached: false,
      isStale: false,
      isDegraded: false,
      current: null,
      forecastDays: [],
      advisories: [],
      farmerSafetyAdvisories: [],
      weatherGuidance: null,
      officialDisasterAlerts: buildOfficialDisasterAlertsStatus(),
      historicalSummary: summary,
      limitations: [
        `Historical observations were unavailable from Open-Meteo ERA5 archive for ${params.startDate} to ${params.endDate}. Note: ERA5 archive has a ~5-day real-time lag.`,
        'Attribution: Weather data by Open-Meteo.com (CC BY 4.0)',
      ],
    };
  }

  return {
    latitude: rawData.latitude ?? canonLat,
    longitude: rawData.longitude ?? canonLon,
    canonicalLatitude: canonLat,
    canonicalLongitude: canonLon,
    locationLabel: params.locationLabel,
    timezone: rawData.timezone ?? 'Asia/Kolkata',
    attribution: OPEN_METEO_ATTRIBUTION,
    sourceUrl: OPEN_METEO_SOURCE_URL,
    retrievedAt: retrievedAt.toISOString(),
    freshness: { isStale: false, ageHours: 0 },
    dataStatus: 'HISTORICAL',
    isCached: false,
    isStale: false,
    isDegraded: false,
    current: null,
    forecastDays: publicEntries,
    advisories: [], // Never emit live actionable field warnings on historical observations
    farmerSafetyAdvisories: [],
    weatherGuidance: null,
    officialDisasterAlerts: buildOfficialDisasterAlertsStatus(),
    historicalSummary: summary,
    limitations: [
      'Historical observations sourced from Copernicus ERA5 / Open-Meteo reanalysis archive.',
      'Data represents a single coordinate point — local micro-climate variations are not captured.',
      'This is historical weather data, not a predictive risk assessment. Live field advisories are suppressed.',
      'Attribution: Weather data by Open-Meteo.com (CC BY 4.0)',
    ],
  };
}

// ─── Cached Weather Read (Dashboard / Village Hub ke liye) ───────────────────

export async function getCachedWeather(
  latitude: number,
  longitude: number
): Promise<WeatherResponse | null> {
  const canonLat = canonicalizeCoord(latitude);
  const canonLon = canonicalizeCoord(longitude);
  return findForecastCache(canonLat, canonLon, latitude, longitude);
}

// ─── Internal Helpers (Coordinate canonicalization, mappers aur DB upsert) ──

async function resolveReadOnlyCropContext(
  cropName?: string,
  isIrrigated?: boolean,
  growthStage?: CropGrowthStage
): Promise<FarmerCropContext | undefined> {
  const trimmed = cropName?.trim();
  if (!trimmed && isIrrigated === undefined && !growthStage) return undefined;

  const base: FarmerCropContext = {
    ...(trimmed ? { cropName: trimmed } : {}),
    ...(isIrrigated !== undefined ? { isIrrigated } : {}),
    ...(growthStage ? { growthStage } : {}),
    conditionsVerified: false,
  };

  if (!trimmed || mongoose.connection.readyState !== 1) {
    return base;
  }

  try {
    const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const doc = await Crop.findOne({
      name: new RegExp(`^${escaped}$`, 'i'),
      isActive: true,
    }).lean();

    if (!doc || !doc.conditionsVerified || !doc.conditions) {
      return base;
    }

    return {
      cropName: doc.name,
      localName: doc.localName,
      conditionsVerified: true,
      verifiedMaxTempC: doc.conditions.maxTempC,
      verifiedMinTempC: doc.conditions.minTempC,
      waterRequirement: doc.conditions.waterRequirement,
      sourceReference: doc.sourceReference,
      ...(isIrrigated !== undefined ? { isIrrigated } : {}),
      ...(growthStage ? { growthStage } : {}),
    };
  } catch {
    return base;
  }
}

async function findForecastCache(
  canonLat: number,
  canonLon: number,
  rawLat: number,
  rawLon: number
): Promise<WeatherResponse | null> {
  const startOfToday = new Date();
  startOfToday.setUTCHours(0, 0, 0, 0);

  let records = await WeatherRecord.find({
    latitude: canonLat,
    longitude: canonLon,
    recordType: 'FORECAST',
    date: { $gte: startOfToday },
  })
    .sort({ date: 1 })
    .limit(16)
    .lean();

  let matchedLat = canonLat;
  let matchedLon = canonLon;

  if (records.length === 0 && (canonLat !== rawLat || canonLon !== rawLon)) {
    records = await WeatherRecord.find({
      latitude: rawLat,
      longitude: rawLon,
      recordType: 'FORECAST',
      date: { $gte: startOfToday },
    })
      .sort({ date: 1 })
      .limit(16)
      .lean();
    if (records.length > 0) {
      matchedLat = rawLat;
      matchedLon = rawLon;
    }
  }

  if (records.length === 0) return null;

  const mostRecentRetrieval = records.reduce(
    (latest, r) => (r.retrievedAt > latest ? r.retrievedAt : latest),
    records[0].retrievedAt
  );

  const freshness = checkFreshness(mostRecentRetrieval, config.WEATHER_STALE_AFTER_HOURS);
  const publicDays: DailyWeatherEntry[] = records.map((r) => ({
    date: r.date.toISOString().split('T')[0],
    recordType: r.recordType,
    maxTempC: r.maxTempC ?? null,
    minTempC: r.minTempC ?? null,
    precipitationSumMm: r.precipitationSumMm ?? null,
    et0FaoEvapotranspirationMm: r.et0FaoEvapotranspirationMm ?? null,
    weatherCode: r.weatherCode ?? null,
    weatherDescription: r.weatherCode != null ? (WMO_DESCRIPTIONS[r.weatherCode] ?? null) : null,
    windspeedMaxKmh: r.windspeedMaxKmh ?? null,
  }));
  const advisories = generateAgronomicAdvisories(publicDays);

  // Sirf asli persisted live snapshot se current conditions restore karein; 60% RH ya fake temp kabhi fabricate na karein
  const todayRec = records[0];
  let currentEntry: CurrentWeatherEntry | null = null;
  if (todayRec.currentConditions) {
    const cc = todayRec.currentConditions;
    const code = cc.weatherCode ?? null;
    currentEntry = {
      temperatureC: cc.temperatureC ?? null,
      relativeHumidityPercent: cc.relativeHumidityPercent ?? null,
      apparentTemperatureC: cc.apparentTemperatureC ?? null,
      precipitationMm: cc.precipitationMm ?? null,
      weatherCode: code,
      weatherDescription: code !== null ? (WMO_DESCRIPTIONS[code] ?? null) : null,
      windspeedKmh: cc.windspeedKmh ?? null,
      isDay: cc.isDay ?? null,
      time: cc.observedAt ?? null,
    };
  }

  const labelFromCache = records.find((r) => r.locationLabel)?.locationLabel;

  return {
    latitude: matchedLat,
    longitude: matchedLon,
    canonicalLatitude: canonLat,
    canonicalLongitude: canonLon,
    locationLabel: labelFromCache,
    timezone: 'Asia/Kolkata',
    attribution: OPEN_METEO_ATTRIBUTION,
    sourceUrl: OPEN_METEO_SOURCE_URL,
    retrievedAt: mostRecentRetrieval.toISOString(),
    freshness,
    dataStatus: freshness.isStale ? 'STALE_FALLBACK' : 'CACHED_FRESH',
    isCached: true,
    isStale: freshness.isStale,
    isDegraded: freshness.isStale,
    current: currentEntry,
    forecastDays: publicDays,
    advisories,
    limitations: [
      freshness.isStale
        ? `Cached forecast is stale (${freshness.ageHours}h old, limit ${config.WEATHER_STALE_AFTER_HOURS}h).`
        : 'Data served from MongoDB cache. Freshness indicated above.',
      'Actionable agronomic advisories are derived using rule-based meteorological thresholds.',
    ],
  };
}

async function findHistoricalCache(
  canonLat: number,
  canonLon: number,
  rawLat: number,
  rawLon: number,
  startDate: Date,
  endDate: Date
): Promise<WeatherResponse | null> {
  let records = await WeatherRecord.find({
    latitude: canonLat,
    longitude: canonLon,
    recordType: 'HISTORICAL',
    date: { $gte: startDate, $lte: endDate },
  })
    .sort({ date: 1 })
    .lean();

  let matchedLat = canonLat;
  let matchedLon = canonLon;

  if (records.length === 0 && (canonLat !== rawLat || canonLon !== rawLon)) {
    records = await WeatherRecord.find({
      latitude: rawLat,
      longitude: rawLon,
      recordType: 'HISTORICAL',
      date: { $gte: startDate, $lte: endDate },
    })
      .sort({ date: 1 })
      .lean();
    if (records.length > 0) {
      matchedLat = rawLat;
      matchedLon = rawLon;
    }
  }

  if (records.length === 0) return null;

  const mostRecentRetrieval = records.reduce(
    (latest, r) => (r.retrievedAt > latest ? r.retrievedAt : latest),
    records[0].retrievedAt
  );
  const freshness = checkFreshness(mostRecentRetrieval, config.WEATHER_STALE_AFTER_HOURS);
  const publicDays: DailyWeatherEntry[] = records.map((r) => ({
    date: r.date.toISOString().split('T')[0],
    recordType: r.recordType,
    maxTempC: r.maxTempC ?? null,
    minTempC: r.minTempC ?? null,
    precipitationSumMm: r.precipitationSumMm ?? null,
    et0FaoEvapotranspirationMm: r.et0FaoEvapotranspirationMm ?? null,
    weatherCode: r.weatherCode ?? null,
    weatherDescription: r.weatherCode != null ? (WMO_DESCRIPTIONS[r.weatherCode] ?? null) : null,
    windspeedMaxKmh: r.windspeedMaxKmh ?? null,
  }));

  const labelFromCache = records.find((r) => r.locationLabel)?.locationLabel;

  return {
    latitude: matchedLat,
    longitude: matchedLon,
    canonicalLatitude: canonLat,
    canonicalLongitude: canonLon,
    locationLabel: labelFromCache,
    timezone: 'Asia/Kolkata',
    attribution: OPEN_METEO_ATTRIBUTION,
    sourceUrl: OPEN_METEO_SOURCE_URL,
    retrievedAt: mostRecentRetrieval.toISOString(),
    freshness: { isStale: false, ageHours: freshness.ageHours },
    current: null,
    forecastDays: publicDays,
    advisories: [],
    limitations: [
      'Historical observations served from MongoDB cache.',
      'Attribution: Weather data by Open-Meteo.com (CC BY 4.0)',
    ],
  };
}

function validateHistoricalRange(startDate: string, endDate: string): void {
  if (!isValidCalendarDate(startDate)) {
    throw new ValidationError('Invalid startDate; expected valid YYYY-MM-DD calendar date');
  }
  if (!isValidCalendarDate(endDate)) {
    throw new ValidationError('Invalid endDate; expected valid YYYY-MM-DD calendar date');
  }
  const startMs = Date.parse(`${startDate}T00:00:00.000Z`);
  const endMs = Date.parse(`${endDate}T00:00:00.000Z`);
  if (startMs > endMs) {
    throw new ValidationError('startDate must be less than or equal to endDate');
  }
  const spanDays = Math.round((endMs - startMs) / (1000 * 60 * 60 * 24)) + 1;
  if (spanDays > MAX_HISTORICAL_DAYS) {
    throw new ValidationError(`Historical date range cannot exceed ${MAX_HISTORICAL_DAYS} days`);
  }
  const istToday = new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().split('T')[0];
  if (startDate > istToday) {
    throw new ValidationError('startDate cannot be in the future for historical weather queries');
  }
}

function computeHistoricalSummary(
  startDate: string,
  endDate: string,
  totalDaysRequested: number,
  entries: DailyWeatherEntry[]
): HistoricalWeatherSummary {
  const validPrecips = entries
    .map((e) => e.precipitationSumMm)
    .filter((v): v is number => v !== null && v !== undefined && Number.isFinite(v));
  const validMaxT = entries
    .map((e) => e.maxTempC)
    .filter((v): v is number => v !== null && v !== undefined && Number.isFinite(v));
  const validMinT = entries
    .map((e) => e.minTempC)
    .filter((v): v is number => v !== null && v !== undefined && Number.isFinite(v));
  const validEt0 = entries
    .map((e) => e.et0FaoEvapotranspirationMm)
    .filter((v): v is number => v !== null && v !== undefined && Number.isFinite(v));

  const round1 = (n: number) => Math.round(n * 10) / 10;

  return {
    startDate,
    endDate,
    totalDaysRequested,
    daysWithData: entries.length,
    daysMissingRainfall: entries.length - validPrecips.length,
    totalRainfallMm: validPrecips.length > 0 ? round1(validPrecips.reduce((a, b) => a + b, 0)) : null,
    rainyDaysCount: validPrecips.length > 0 ? validPrecips.filter((p) => p >= 2.5).length : null,
    maxTemperatureC: validMaxT.length > 0 ? Math.max(...validMaxT) : null,
    minTemperatureC: validMinT.length > 0 ? Math.min(...validMinT) : null,
    meanMaxTempC: validMaxT.length > 0 ? round1(validMaxT.reduce((a, b) => a + b, 0) / validMaxT.length) : null,
    meanMinTempC: validMinT.length > 0 ? round1(validMinT.reduce((a, b) => a + b, 0) / validMinT.length) : null,
    totalEt0Mm: validEt0.length > 0 ? round1(validEt0.reduce((a, b) => a + b, 0)) : null,
    rainyDayDefinitionSource: 'IMD (>= 2.5 mm accumulated in 24 hours)',
    note:
      entries.length === 0
        ? 'No historical observations returned for the requested period.'
        : 'Descriptive historical summary only; live field advisories are suppressed for past ERA5 observations.',
  };
}

interface StorableEntry {
  date: Date;
  recordType: 'FORECAST' | 'HISTORICAL';
  maxTempC?: number | null;
  minTempC?: number | null;
  precipitationSumMm?: number | null;
  et0FaoEvapotranspirationMm?: number | null;
  weatherCode?: number | null;
  windspeedMaxKmh?: number | null;
}

interface UpsertBatchParams {
  canonLat: number;
  canonLon: number;
  requestedLat: number;
  requestedLon: number;
  locationLabel?: string;
  entries: StorableEntry[];
  retrievedAt: Date;
  sourceName: string;
  modelUsed: string;
  currentConditions?: ICachedCurrentConditions;
}

async function upsertWeatherRecords(batch: UpsertBatchParams) {
  const ops = batch.entries.map((e, idx) => {
    // Sirf explicit meteorological aur provenance fields update karein; existing custom notes preserve rakhein
    const setPayload: Record<string, unknown> = {
      latitude: batch.canonLat,
      longitude: batch.canonLon,
      requestedLatitude: batch.requestedLat,
      requestedLongitude: batch.requestedLon,
      recordType: e.recordType,
      date: e.date,
      sourceName: batch.sourceName,
      sourceUrl: OPEN_METEO_SOURCE_URL,
      modelUsed: batch.modelUsed,
      retrievedAt: batch.retrievedAt,
      maxTempC: e.maxTempC ?? null,
      minTempC: e.minTempC ?? null,
      precipitationSumMm: e.precipitationSumMm ?? null,
      et0FaoEvapotranspirationMm: e.et0FaoEvapotranspirationMm ?? null,
      weatherCode: e.weatherCode ?? null,
      windspeedMaxKmh: e.windspeedMaxKmh ?? null,
    };

    if (batch.locationLabel !== undefined && batch.locationLabel !== '') {
      setPayload.locationLabel = batch.locationLabel;
    }
    if (idx === 0 && batch.currentConditions !== undefined) {
      setPayload.currentConditions = batch.currentConditions;
    }

    return {
      updateOne: {
        filter: {
          latitude: batch.canonLat,
          longitude: batch.canonLon,
          date: e.date,
          recordType: e.recordType,
        },
        update: { $set: setPayload },
        upsert: true,
      },
    };
  });

  if (ops.length > 0) await WeatherRecord.bulkWrite(ops);
}

function mapCurrentObservation(
  current: OpenMeteoForecastResponse['current'] | undefined,
  retrievedAt: Date
): CurrentWeatherEntry | null {
  if (!current) return null;
  const code = current.weather_code ?? null;
  return {
    temperatureC: current.temperature_2m ?? null,
    relativeHumidityPercent: current.relative_humidity_2m ?? null,
    apparentTemperatureC: current.apparent_temperature ?? null,
    precipitationMm: current.precipitation ?? null,
    weatherCode: code,
    weatherDescription: code !== null ? (WMO_DESCRIPTIONS[code] ?? null) : null,
    windspeedKmh: current.wind_speed_10m ?? null,
    isDay: current.is_day === 1 ? true : current.is_day === 0 ? false : null,
    time: current.time || retrievedAt.toISOString(),
  };
}

function toCachedCurrent(c: CurrentWeatherEntry): ICachedCurrentConditions {
  return {
    temperatureC: c.temperatureC,
    relativeHumidityPercent: c.relativeHumidityPercent,
    apparentTemperatureC: c.apparentTemperatureC ?? null,
    precipitationMm: c.precipitationMm,
    weatherCode: c.weatherCode,
    windspeedKmh: c.windspeedKmh,
    isDay: c.isDay,
    observedAt: c.time,
  };
}

function mapForecastDays(
  raw: OpenMeteoForecastResponse,
  recordType: 'FORECAST' | 'HISTORICAL'
): StorableEntry[] {
  const daily = raw.daily;
  if (!daily) return [];
  return (daily.time ?? []).map((dateStr, i) => ({
    date: new Date(dateStr),
    recordType,
    maxTempC: daily.temperature_2m_max?.[i] ?? null,
    minTempC: daily.temperature_2m_min?.[i] ?? null,
    precipitationSumMm: daily.precipitation_sum?.[i] ?? null,
    et0FaoEvapotranspirationMm: daily.et0_fao_evapotranspiration?.[i] ?? null,
    weatherCode: daily.weathercode?.[i] ?? null,
    windspeedMaxKmh: daily.windspeed_10m_max?.[i] ?? null,
  }));
}

function toPublicEntry(e: StorableEntry): DailyWeatherEntry {
  const code = e.weatherCode ?? null;
  return {
    date: e.date.toISOString().split('T')[0],
    recordType: e.recordType,
    maxTempC: e.maxTempC ?? null,
    minTempC: e.minTempC ?? null,
    precipitationSumMm: e.precipitationSumMm ?? null,
    et0FaoEvapotranspirationMm: e.et0FaoEvapotranspirationMm ?? null,
    weatherCode: code,
    weatherDescription: code !== null ? (WMO_DESCRIPTIONS[code] ?? null) : null,
    windspeedMaxKmh: e.windspeedMaxKmh ?? null,
  };
}

// ─── Open-Meteo External API Response Type Shape ──────────────────────────────

interface OpenMeteoForecastResponse {
  latitude: number;
  longitude: number;
  timezone: string;
  current?: {
    time?: string;
    temperature_2m?: number | null;
    relative_humidity_2m?: number | null;
    apparent_temperature?: number | null;
    precipitation?: number | null;
    weather_code?: number | null;
    wind_speed_10m?: number | null;
    is_day?: number | null;
  };
  daily?: {
    time?: string[];
    temperature_2m_max?: (number | null)[];
    temperature_2m_min?: (number | null)[];
    precipitation_sum?: (number | null)[];
    et0_fao_evapotranspiration?: (number | null)[];
    weathercode?: (number | null)[];
    windspeed_10m_max?: (number | null)[];
  };
}
