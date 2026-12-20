import { describe, it, expect, vi, beforeEach } from 'vitest';
import axios from 'axios';
import request from 'supertest';
import { createApp } from '../app';
import {
  fetchWeatherForecast,
  fetchWeatherHistorical,
  getCachedWeather,
  canonicalizeCoord,
} from '../modules/weather/weather.service';
import { generateAgronomicAdvisories } from '../modules/weather/advisory.service';
import {
  generateFarmerSafetyAdvisories,
  buildOfficialDisasterAlertsStatus,
} from '../modules/weather/risk-advisory.service';
import { generateWeatherGuidance } from '../modules/weather/guidance.service';
import { WeatherRecord } from '../models/WeatherRecord';
import { Crop } from '../models/Crop';
import { ExternalApiError, ValidationError } from '../shared/errors';

vi.mock('axios');
const app = createApp();

function isoDaysFromToday(offsetDays: number): string {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().split('T')[0];
}

describe('Climate Risk Engine — Weather Service', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await WeatherRecord.deleteMany({});
  });

  it('successfully fetches and stores Open-Meteo forecast data with provenance', async () => {
    const mockApiResponse = {
      data: {
        latitude: 23.25,
        longitude: 77.41,
        timezone: 'Asia/Kolkata',
        daily: {
          time: ['2026-11-01', '2026-11-02'],
          temperature_2m_max: [31.5, 30.8],
          temperature_2m_min: [18.2, 17.5],
          precipitation_sum: [0.0, 2.4],
          et0_fao_evapotranspiration: [4.2, 3.8],
          weathercode: [1, 61],
          windspeed_10m_max: [12.5, 15.0],
        },
      },
    };

    vi.mocked(axios.get).mockResolvedValueOnce(mockApiResponse);

    const result = await fetchWeatherForecast({
      latitude: 23.25,
      longitude: 77.41,
      locationLabel: 'Bhopal Central',
      days: 2,
    });

    expect(result.latitude).toBe(23.25);
    expect(result.longitude).toBe(77.41);
    expect(result.attribution).toContain('Open-Meteo.com');
    expect(result.forecastDays).toHaveLength(2);
    expect(result.forecastDays[0].maxTempC).toBe(31.5);
    expect(result.forecastDays[0].recordType).toBe('FORECAST');
    expect(result.forecastDays[1].weatherDescription).toBe('Slight rain');

    // Verify stored in DB
    const records = await WeatherRecord.find({ latitude: 23.25, longitude: 77.41 });
    expect(records).toHaveLength(2);
    expect(records[0].recordType).toBe('FORECAST');
  });

  it('successfully fetches and stores historical weather data (ERA5)', async () => {
    const mockApiResponse = {
      data: {
        latitude: 22.72,
        longitude: 75.86,
        timezone: 'Asia/Kolkata',
        daily: {
          time: ['2026-10-01'],
          temperature_2m_max: [32.0],
          temperature_2m_min: [20.0],
          precipitation_sum: [0.0],
          et0_fao_evapotranspiration: [4.5],
          weathercode: [0],
          windspeed_10m_max: [10.0],
        },
      },
    };

    vi.mocked(axios.get).mockResolvedValueOnce(mockApiResponse);

    const result = await fetchWeatherHistorical({
      latitude: 22.72,
      longitude: 75.86,
      startDate: '2026-10-01',
      endDate: '2026-10-01',
      locationLabel: 'Indore',
    });

    expect(result.forecastDays[0].recordType).toBe('HISTORICAL');
    expect(result.forecastDays[0].weatherDescription).toBe('Clear sky');

    const dbRecord = await WeatherRecord.findOne({
      latitude: 22.72,
      recordType: 'HISTORICAL',
    });
    expect(dbRecord).not.toBeNull();
    expect(dbRecord?.recordType).toBe('HISTORICAL');
  });

  it('handles external API network error gracefully with ExternalApiError', async () => {
    vi.mocked(axios.get).mockRejectedValueOnce(new Error('Connection timed out'));

    await expect(
      fetchWeatherForecast({
        latitude: 23.25,
        longitude: 77.41,
      })
    ).rejects.toThrow(ExternalApiError);
  });

  it('retrieves cached weather when available and reports freshness', async () => {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 1);

    await WeatherRecord.create({
      latitude: 23.25,
      longitude: 77.41,
      recordType: 'FORECAST',
      date: futureDate,
      maxTempC: 30,
      minTempC: 18,
      sourceName: 'Weather data by Open-Meteo.com',
      sourceUrl: 'https://open-meteo.com/',
      retrievedAt: new Date(),
    });

    const cached = await getCachedWeather(23.25, 77.41);
    expect(cached).not.toBeNull();
    expect(cached?.forecastDays).toHaveLength(1);
    expect(cached?.forecastDays[0].maxTempC).toBe(30);
    expect(cached?.freshness.isStale).toBe(false);
  });

  it('generates actionable agronomic advisories when thresholds are breached', async () => {
    const mockApiResponse = {
      data: {
        latitude: 23.25,
        longitude: 77.41,
        timezone: 'Asia/Kolkata',
        daily: {
          time: ['2026-11-01', '2026-11-02'],
          temperature_2m_max: [38.5, 31.0], // Day 1 triggers ADV-HEAT-01
          temperature_2m_min: [22.0, 18.0],
          precipitation_sum: [0.0, 42.0],  // Day 2 triggers ADV-RAIN-01
          et0_fao_evapotranspiration: [5.2, 2.5],
          weathercode: [0, 65],
          windspeed_10m_max: [24.0, 10.0], // Day 1 triggers ADV-WIND-01
        },
      },
    };

    vi.mocked(axios.get).mockResolvedValueOnce(mockApiResponse);

    const result = await fetchWeatherForecast({
      latitude: 23.25,
      longitude: 77.41,
      days: 2,
    });

    expect(result.advisories).toBeDefined();
    expect(result.advisories?.length).toBeGreaterThanOrEqual(3);

    const ids = result.advisories?.map((a) => a.id);
    expect(ids).toContain('ADV-HEAT-01');
    expect(ids).toContain('ADV-RAIN-01');
    expect(ids).toContain('ADV-WIND-01');

    const heatAdv = result.advisories?.find((a) => a.id === 'ADV-HEAT-01');
    expect(heatAdv?.actionableAdvice).toMatch(/irrigation/i);
    expect(heatAdv?.applicableDates).toContain('2026-11-01');
  });

  it('returns null when no cached records exist', async () => {
    const cached = await getCachedWeather(10.0, 10.0);
    expect(cached).toBeNull();
  });

  it('populates live current weather conditions when returned by Open-Meteo', async () => {
    const mockApiResponse = {
      data: {
        latitude: 26.85,
        longitude: 80.95,
        timezone: 'Asia/Kolkata',
        current: {
          time: '2026-11-09T18:00',
          temperature_2m: 25.4,
          relative_humidity_2m: 62,
          apparent_temperature: 26.0,
          precipitation: 0.0,
          weather_code: 1,
          wind_speed_10m: 8.5,
          is_day: 0,
        },
        daily: {
          time: ['2026-11-09'],
          temperature_2m_max: [28.0],
          temperature_2m_min: [16.0],
          precipitation_sum: [0.0],
          et0_fao_evapotranspiration: [3.9],
          weathercode: [1],
          windspeed_10m_max: [8.5],
        },
      },
    };

    vi.mocked(axios.get).mockResolvedValueOnce(mockApiResponse);

    const result = await fetchWeatherForecast({
      latitude: 26.85,
      longitude: 80.95,
      days: 1,
    });

    expect(result.current).toBeDefined();
    expect(result.current?.temperatureC).toBe(25.4);
    expect(result.current?.relativeHumidityPercent).toBe(62);
    expect(result.current?.windspeedKmh).toBe(8.5);
    expect(result.current?.weatherDescription).toBe('Mainly clear');
    expect(result.current?.isDay).toBe(false);
  });

  // ── Phase A: Cache-First, Outage Fallback, Coordinate Consistency & Safety ──

  it('serves fresh cache hit without calling Open-Meteo externally', async () => {
    const today = isoDaysFromToday(0);
    const tomorrow = isoDaysFromToday(1);

    vi.mocked(axios.get).mockResolvedValueOnce({
      data: {
        latitude: 23.26,
        longitude: 77.41,
        timezone: 'Asia/Kolkata',
        current: {
          time: `${today}T10:00`,
          temperature_2m: 27.2,
          relative_humidity_2m: 44,
          apparent_temperature: 26.8,
          precipitation: 0,
          weather_code: 0,
          wind_speed_10m: 9.0,
          is_day: 1,
        },
        daily: {
          time: [today, tomorrow],
          temperature_2m_max: [29.0, 30.0],
          temperature_2m_min: [15.0, 16.0],
          precipitation_sum: [0, 0],
          et0_fao_evapotranspiration: [3.5, 3.6],
          weathercode: [0, 1],
          windspeed_10m_max: [9.0, 11.0],
        },
      },
    });

    // First call: cache miss -> fetches externally
    const liveRes = await fetchWeatherForecast({
      latitude: 23.26,
      longitude: 77.41,
      locationLabel: 'Bhopal',
      days: 2,
    });
    expect(liveRes.dataStatus).toBe('LIVE');
    expect(liveRes.isCached).toBe(false);
    expect(vi.mocked(axios.get)).toHaveBeenCalledTimes(1);

    // Second call within freshness window -> cache hit, no axios call
    const cachedRes = await fetchWeatherForecast({
      latitude: 23.26,
      longitude: 77.41,
      days: 2,
    });
    expect(vi.mocked(axios.get)).toHaveBeenCalledTimes(1);
    expect(cachedRes.dataStatus).toBe('CACHED_FRESH');
    expect(cachedRes.isCached).toBe(true);
    expect(cachedRes.isStale).toBe(false);
    expect(cachedRes.isDegraded).toBe(false);
    expect(cachedRes.current?.relativeHumidityPercent).toBe(44);
    expect(cachedRes.locationLabel).toBe('Bhopal');
  });

  it('refreshes stale cache when external Open-Meteo succeeds', async () => {
    const today = isoDaysFromToday(0);
    const staleTime = new Date(Date.now() - 8 * 60 * 60 * 1000); // 8h old (> 6h threshold)

    await WeatherRecord.create({
      latitude: 22.72,
      longitude: 75.86,
      recordType: 'FORECAST',
      date: new Date(`${today}T00:00:00.000Z`),
      maxTempC: 25,
      minTempC: 14,
      precipitationSumMm: 0,
      sourceName: 'Open-Meteo Forecast API',
      sourceUrl: 'https://open-meteo.com/',
      modelUsed: 'best_match',
      retrievedAt: staleTime,
    });

    vi.mocked(axios.get).mockResolvedValueOnce({
      data: {
        latitude: 22.72,
        longitude: 75.86,
        timezone: 'Asia/Kolkata',
        daily: {
          time: [today],
          temperature_2m_max: [29.5],
          temperature_2m_min: [17.0],
          precipitation_sum: [1.5],
          et0_fao_evapotranspiration: [3.2],
          weathercode: [2],
          windspeed_10m_max: [12.0],
        },
      },
    });

    const res = await fetchWeatherForecast({
      latitude: 22.72,
      longitude: 75.86,
      days: 1,
    });

    expect(vi.mocked(axios.get)).toHaveBeenCalledTimes(1);
    expect(res.dataStatus).toBe('LIVE');
    expect(res.isStale).toBe(false);
    expect(res.forecastDays[0].maxTempC).toBe(29.5);
  });

  it('returns stale cached forecast with degraded flags when external refresh fails', async () => {
    const today = isoDaysFromToday(0);
    const staleTime = new Date(Date.now() - 10 * 60 * 60 * 1000); // 10h old

    await WeatherRecord.create({
      latitude: 26.85,
      longitude: 80.95,
      locationLabel: 'Lucknow',
      recordType: 'FORECAST',
      date: new Date(`${today}T00:00:00.000Z`),
      maxTempC: 28,
      minTempC: 14,
      precipitationSumMm: 0,
      et0FaoEvapotranspirationMm: 3.1,
      windspeedMaxKmh: 10,
      sourceName: 'Open-Meteo Forecast API',
      sourceUrl: 'https://open-meteo.com/',
      modelUsed: 'best_match',
      retrievedAt: staleTime,
    });

    vi.mocked(axios.get).mockRejectedValueOnce(new Error('Open-Meteo 503 Service Unavailable'));

    const res = await fetchWeatherForecast({
      latitude: 26.85,
      longitude: 80.95,
      days: 1,
    });

    expect(res.dataStatus).toBe('STALE_FALLBACK');
    expect(res.isCached).toBe(true);
    expect(res.isStale).toBe(true);
    expect(res.isDegraded).toBe(true);
    expect(res.degradedReason).toMatch(/unavailable/i);
    expect(res.limitations.some((l) => l.includes('STALE FALLBACK'))).toBe(true);
    expect(res.forecastDays[0].maxTempC).toBe(28);
    expect(res.current).toBeNull(); // Must NOT fabricate 60% RH
  });

  it('canonicalizes nearby coordinates to avoid duplicates and preserves unrelated fields', async () => {
    const today = isoDaysFromToday(0);
    expect(canonicalizeCoord(23.2591)).toBe(23.26);
    expect(canonicalizeCoord(23.2644)).toBe(23.26);

    // Pre-existing record with user note and label
    await WeatherRecord.create({
      latitude: 23.26,
      longitude: 77.41,
      locationLabel: 'Bhopal Pilot',
      notes: 'Custom station note must stay intact',
      recordType: 'FORECAST',
      date: new Date(`${today}T00:00:00.000Z`),
      maxTempC: 26,
      sourceName: 'Open-Meteo Forecast API',
      sourceUrl: 'https://open-meteo.com/',
      retrievedAt: new Date(Date.now() - 8 * 60 * 60 * 1000),
    });

    vi.mocked(axios.get).mockResolvedValueOnce({
      data: {
        latitude: 23.26,
        longitude: 77.41,
        timezone: 'Asia/Kolkata',
        daily: {
          time: [today],
          temperature_2m_max: [30.2],
          temperature_2m_min: [15.5],
          precipitation_sum: [0],
          et0_fao_evapotranspiration: [3.4],
          weathercode: [0],
          windspeed_10m_max: [8.0],
        },
      },
    });

    // Jittered coordinate (23.2591, 77.4126) hits canonical (23.26, 77.41)
    await fetchWeatherForecast({
      latitude: 23.2591,
      longitude: 77.4126,
      days: 1,
    });

    // Subsequent slightly shifted coordinate hits fresh cache without calling axios again
    const cachedHit = await fetchWeatherForecast({
      latitude: 23.2639,
      longitude: 77.4148,
      days: 1,
    });
    expect(vi.mocked(axios.get)).toHaveBeenCalledTimes(1);
    expect(cachedHit.dataStatus).toBe('CACHED_FRESH');

    const allDocs = await WeatherRecord.find({ recordType: 'FORECAST' });
    expect(allDocs).toHaveLength(1);
    expect(allDocs[0].notes).toBe('Custom station note must stay intact');
    expect(allDocs[0].locationLabel).toBe('Bhopal Pilot');
    expect(allDocs[0].sourceName).toBe('Open-Meteo Forecast API');
    expect(allDocs[0].modelUsed).toBe('best_match');
  });

  it('preserves null humidity and null precipitation without fabricating 60% or 0 mm', async () => {
    const today = isoDaysFromToday(0);

    vi.mocked(axios.get).mockResolvedValueOnce({
      data: {
        latitude: 25.0,
        longitude: 80.0,
        timezone: 'Asia/Kolkata',
        current: {
          time: `${today}T12:00`,
          temperature_2m: 26.0,
          relative_humidity_2m: null,
          precipitation: null,
          weather_code: 2,
          wind_speed_10m: 8.0,
          is_day: 1,
        },
        daily: {
          time: [today],
          temperature_2m_max: [27.0],
          temperature_2m_min: [16.0],
          precipitation_sum: [null],
          et0_fao_evapotranspiration: [4.8],
          weathercode: [2],
          windspeed_10m_max: [10.0],
        },
      },
    });

    const live = await fetchWeatherForecast({
      latitude: 25.0,
      longitude: 80.0,
      days: 1,
    });

    expect(live.current?.relativeHumidityPercent).toBeNull();
    expect(live.current?.precipitationMm).toBeNull();
    expect(live.forecastDays[0].precipitationSumMm).toBeNull();
    // Missing precipitation must NOT trigger ADV-SPRAY-01!
    expect(live.advisories?.find((a) => a.id === 'ADV-SPRAY-01')).toBeUndefined();

    // Verify cache restores exact nulls (no fabricated 60% RH)
    const cached = await getCachedWeather(25.0, 80.0);
    expect(cached?.current?.relativeHumidityPercent).toBeNull();
    expect(cached?.current?.precipitationMm).toBeNull();
    expect(cached?.forecastDays[0].precipitationSumMm).toBeNull();
  });

  it('never converts null precipitation into dry/spray/rain/disease triggers in advisory rules', () => {
    const nullSeries = Array.from({ length: 6 }, (_, i) => ({
      date: `2026-12-${String(10 + i).padStart(2, '0')}`,
      maxTempC: 26,
      minTempC: 15,
      precipitationSumMm: null,
      et0FaoEvapotranspirationMm: 5.2,
      windspeedMaxKmh: 10,
    }));

    const advisories = generateAgronomicAdvisories(nullSeries);
    expect(advisories.find((a) => a.id === 'ADV-DRY-01')).toBeUndefined();
    expect(advisories.find((a) => a.id === 'ADV-SPRAY-01')).toBeUndefined();
    expect(advisories.find((a) => a.id === 'ADV-RAIN-01')).toBeUndefined();
    expect(advisories.find((a) => a.id === 'ADV-DISEASE-01')).toBeUndefined();
  });

  it('evaluates all six advisory rules with documented sources and triggered values', () => {
    const series = [
      // Days 1–5: 5 consecutive verified dry days (precip === 0, ET0 >= 4.0) + calm spray window (wind 10, Tmax 29)
      { date: '2026-12-10', maxTempC: 29, minTempC: 16, precipitationSumMm: 0, et0FaoEvapotranspirationMm: 4.5, windspeedMaxKmh: 10 },
      { date: '2026-12-11', maxTempC: 30, minTempC: 16, precipitationSumMm: 0, et0FaoEvapotranspirationMm: 4.6, windspeedMaxKmh: 8 },
      { date: '2026-12-12', maxTempC: 36, minTempC: 20, precipitationSumMm: 0.2, et0FaoEvapotranspirationMm: 5.1, windspeedMaxKmh: 22 }, // HEAT + WIND
      { date: '2026-12-13', maxTempC: 31, minTempC: 18, precipitationSumMm: 0, et0FaoEvapotranspirationMm: 4.2, windspeedMaxKmh: 9 },
      { date: '2026-12-14', maxTempC: 28, minTempC: 17, precipitationSumMm: 0, et0FaoEvapotranspirationMm: 4.1, windspeedMaxKmh: 7 },
      // Days 6–8: 2 wet mild days -> ADV-DISEASE-01, plus 3-day cumulative rain 15+25+25 = 65 mm -> ADV-RAIN-01
      { date: '2026-12-15', maxTempC: 25, minTempC: 18, precipitationSumMm: 15, et0FaoEvapotranspirationMm: 2.1, windspeedMaxKmh: 10 },
      { date: '2026-12-16', maxTempC: 26, minTempC: 19, precipitationSumMm: 25, et0FaoEvapotranspirationMm: 2.0, windspeedMaxKmh: 12 },
      { date: '2026-12-17', maxTempC: 27, minTempC: 18, precipitationSumMm: 25, et0FaoEvapotranspirationMm: 2.2, windspeedMaxKmh: 11 },
    ];

    const advisories = generateAgronomicAdvisories(series);
    const byId = Object.fromEntries(advisories.map((a) => [a.id, a]));

    expect(Object.keys(byId).sort()).toEqual([
      'ADV-DISEASE-01',
      'ADV-DRY-01',
      'ADV-HEAT-01',
      'ADV-RAIN-01',
      'ADV-SPRAY-01',
      'ADV-WIND-01',
    ]);

    for (const adv of advisories) {
      expect(adv.variablesUsed.length).toBeGreaterThan(0);
      expect(adv.thresholdRule.length).toBeGreaterThan(0);
      expect(adv.thresholdSource.length).toBeGreaterThan(0);
      expect(adv.triggeredValue.length).toBeGreaterThan(0);
    }

    expect(byId['ADV-HEAT-01'].triggeredValue).toBe('36');
    expect(byId['ADV-WIND-01'].triggeredValue).toBe('22');
    expect(byId['ADV-RAIN-01'].applicableDates).toContain('2026-12-16');
  });

  it('suppresses live advisories on historical data and returns descriptive IMD summary & cache hit', async () => {
    vi.mocked(axios.get).mockResolvedValueOnce({
      data: {
        latitude: 22.72,
        longitude: 75.86,
        timezone: 'Asia/Kolkata',
        daily: {
          time: ['2025-10-01', '2025-10-02', '2025-10-03'],
          temperature_2m_max: [41.0, 29.0, 27.0], // Would trigger HEAT if not suppressed
          temperature_2m_min: [22.0, 18.0, 17.5],
          precipitation_sum: [0.0, 40.0, 2.0],    // 40 mm triggers RAIN if not suppressed; 1 IMD rainy day (>= 2.5 mm)
          et0_fao_evapotranspiration: [5.5, 2.2, 3.0],
          weathercode: [0, 65, 2],
          windspeed_10m_max: [25.0, 12.0, 9.0],   // 25 km/h triggers WIND if not suppressed
        },
      },
    });

    const hist = await fetchWeatherHistorical({
      latitude: 22.72,
      longitude: 75.86,
      startDate: '2025-10-01',
      endDate: '2025-10-03',
      locationLabel: 'Indore Archive',
    });

    expect(hist.dataStatus).toBe('HISTORICAL');
    expect(hist.advisories).toEqual([]);
    expect(hist.current).toBeNull();
    expect(hist.historicalSummary?.totalRainfallMm).toBe(42);
    expect(hist.historicalSummary?.rainyDaysCount).toBe(1); // Only 40.0 mm >= 2.5 mm IMD threshold
    expect(hist.historicalSummary?.maxTemperatureC).toBe(41);
    expect(hist.historicalSummary?.minTemperatureC).toBe(17.5);
    expect(hist.historicalSummary?.rainyDayDefinitionSource).toContain('IMD');

    // Second query for same range uses MongoDB historical cache without calling axios again
    const histCached = await fetchWeatherHistorical({
      latitude: 22.72,
      longitude: 75.86,
      startDate: '2025-10-01',
      endDate: '2025-10-03',
    });
    expect(vi.mocked(axios.get)).toHaveBeenCalledTimes(1);
    expect(histCached.dataStatus).toBe('CACHED_FRESH');
    expect(histCached.isCached).toBe(true);
    expect(histCached.advisories).toEqual([]);
  });

  it('rejects invalid historical date ranges and handles unavailable archive records explicitly', async () => {
    await expect(
      fetchWeatherHistorical({
        latitude: 22.72,
        longitude: 75.86,
        startDate: '2025-10-10',
        endDate: '2025-10-01',
      })
    ).rejects.toThrow(ValidationError);

    // HTTP route rejections
    const reversedRes = await request(app).get(
      '/api/v1/weather/historical?latitude=22.72&longitude=75.86&startDate=2025-10-10&endDate=2025-10-01'
    );
    expect(reversedRes.status).toBe(400);
    expect(reversedRes.body.error.code).toBe('VALIDATION_ERROR');

    const tooLongRes = await request(app).get(
      '/api/v1/weather/historical?latitude=22.72&longitude=75.86&startDate=2025-01-01&endDate=2025-06-01'
    );
    expect(tooLongRes.status).toBe(400);

    const invalidDateRes = await request(app).get(
      '/api/v1/weather/historical?latitude=22.72&longitude=75.86&startDate=2025-02-30&endDate=2025-03-01'
    );
    expect(invalidDateRes.status).toBe(400);

    const futureDateRes = await request(app).get(
      '/api/v1/weather/historical?latitude=22.72&longitude=75.86&startDate=2099-01-01&endDate=2099-01-05'
    );
    expect(futureDateRes.status).toBe(400);

    // Unavailable empty ERA5 archive response
    vi.mocked(axios.get).mockResolvedValueOnce({
      data: {
        latitude: 22.72,
        longitude: 75.86,
        timezone: 'Asia/Kolkata',
        daily: { time: [] },
      },
    });
    const unavailRes = await request(app).get(
      '/api/v1/weather/historical?latitude=22.72&longitude=75.86&startDate=2026-12-01&endDate=2026-12-02'
    );
    expect(unavailRes.status).toBe(200);
    expect(unavailRes.body.data.dataStatus).toBe('UNAVAILABLE');
    expect(unavailRes.body.data.forecastDays).toEqual([]);
    expect(unavailRes.body.data.advisories).toEqual([]);

    // No-cache external API outage on /api/v1/weather returns 502
    vi.mocked(axios.get).mockRejectedValueOnce(new Error('ETIMEDOUT'));
    const failRes = await request(app).get(
      '/api/v1/weather?latitude=18.52&longitude=73.85&days=3'
    );
    expect(failRes.status).toBe(502);
    expect(failRes.body.error.code).toBe('EXTERNAL_API_ERROR');
  });

  // ── Farmer Weather Safety Advisory MVP Tests ─────────────────────────────

  it('evaluates all four risk categories sorted by urgency (SEVERE -> WARNING -> WATCH -> LOW)', () => {
    const days = [
      { date: '2026-12-10', maxTempC: 41.5, minTempC: 24, precipitationSumMm: 0.0, et0FaoEvapotranspirationMm: 4.5, windspeedMaxKmh: 22.0 },
      { date: '2026-12-11', maxTempC: 39.0, minTempC: 23, precipitationSumMm: 0.2, et0FaoEvapotranspirationMm: 4.4, windspeedMaxKmh: 18.0 },
      { date: '2026-12-12', maxTempC: 38.0, minTempC: 22, precipitationSumMm: 0.0, et0FaoEvapotranspirationMm: 4.6, windspeedMaxKmh: 12.0 },
      { date: '2026-12-13', maxTempC: 37.5, minTempC: 21, precipitationSumMm: 0.5, et0FaoEvapotranspirationMm: 4.3, windspeedMaxKmh: 11.0 },
      { date: '2026-12-14', maxTempC: 36.0, minTempC: 20, precipitationSumMm: 0.0, et0FaoEvapotranspirationMm: 4.2, windspeedMaxKmh: 10.0 },
      { date: '2026-12-15', maxTempC: 31.0, minTempC: 19, precipitationSumMm: 20.0, et0FaoEvapotranspirationMm: 2.5, windspeedMaxKmh: 9.0 },
    ];

    const safety = generateFarmerSafetyAdvisories(days, {
      retrievedAt: '2026-12-10T06:00:00.000Z',
      isStale: false,
    });

    expect(safety).toHaveLength(4);
    // Heat = SEVERE (>=40C), Dry Spell = WARNING (5 consecutive days), Strong Wind = WARNING (>=20 km/h), Rain = WATCH (20.0 mm)
    expect(safety[0].id).toBe('HEAT_RISK');
    expect(safety[0].riskLevel).toBe('SEVERE');
    expect(safety[3].id).toBe('HEAVY_RAIN_RISK');
    expect(safety[3].riskLevel).toBe('WATCH');

    for (const card of safety) {
      expect(card.titleHi.length).toBeGreaterThan(0);
      expect(card.titleEn.length).toBeGreaterThan(0);
      expect(card.doActionsHi.length).toBeGreaterThan(0);
      expect(card.avoidActionsHi.length).toBeGreaterThan(0);
      expect(card.thresholdSource.length).toBeGreaterThan(0);
      expect(card.lastUpdated).toBe('2026-12-10T06:00:00.000Z');
      expect(card.advisoryOrigin).toBe('INTERNAL_THRESHOLD_HEURISTIC');
    }
  });

  it('reports INSUFFICIENT_DATA instead of LOW when required weather inputs are missing', () => {
    const partialMissingDays = [
      { date: '2026-12-10', maxTempC: null, minTempC: null, precipitationSumMm: null, et0FaoEvapotranspirationMm: null, windspeedMaxKmh: null },
      { date: '2026-12-11', maxTempC: 26, minTempC: 14, precipitationSumMm: 0, et0FaoEvapotranspirationMm: 3.1, windspeedMaxKmh: 8 },
    ];

    const safety = generateFarmerSafetyAdvisories(partialMissingDays, {
      retrievedAt: '2026-12-10T06:00:00.000Z',
      isStale: false,
    });

    for (const card of safety) {
      expect(card.riskLevel).toBe('INSUFFICIENT_DATA');
    }
  });

  it('includes read-only crop note when verified crop exists, suppresses safety advisories on historical queries, and marks official alerts NOT_INTEGRATED', async () => {
    await Crop.deleteMany({});
    await Crop.create({
      name: 'Wheat',
      localName: 'गेहूं',
      category: 'CEREAL',
      seasons: ['RABI'],
      conditions: { maxTempC: 25, minTempC: 10, waterRequirement: 'MEDIUM' },
      sourceReference: 'ICAR-IIWBR Wheat Production Manual',
      conditionsVerified: true,
      isActive: true,
    });

    const today = isoDaysFromToday(0);
    vi.mocked(axios.get).mockResolvedValueOnce({
      data: {
        latitude: 23.26,
        longitude: 77.41,
        timezone: 'Asia/Kolkata',
        daily: {
          time: [today],
          temperature_2m_max: [36.0],
          temperature_2m_min: [18.0],
          precipitation_sum: [0],
          et0_fao_evapotranspiration: [4.2],
          weathercode: [0],
          windspeed_10m_max: [10.0],
        },
      },
    });

    const res = await request(app).get(
      '/api/v1/weather?latitude=23.26&longitude=77.41&days=1&crop=Wheat&isIrrigated=false'
    );
    expect(res.status).toBe(200);
    const heatCard = res.body.data.farmerSafetyAdvisories.find((a: any) => a.id === 'HEAT_RISK');
    expect(heatCard.riskLevel).toBe('WARNING');
    expect(heatCard.cropContextNoteEn).toContain('Wheat');
    expect(heatCard.cropContextNoteHi).toContain('गेहूं');
    expect(heatCard.doActionsEn.some((d: string) => /Rainfed/i.test(d))).toBe(true);

    // Official disaster alerts always honest NOT_INTEGRATED
    const alerts = res.body.data.officialDisasterAlerts;
    expect(alerts.available).toBe(false);
    expect(alerts.status).toBe('NOT_INTEGRATED');
    expect(alerts.supportedHazardsClaimed).toEqual([]);
    expect(buildOfficialDisasterAlertsStatus().available).toBe(false);

    // Historical query must suppress farmerSafetyAdvisories completely
    vi.mocked(axios.get).mockResolvedValueOnce({
      data: {
        latitude: 23.26,
        longitude: 77.41,
        timezone: 'Asia/Kolkata',
        daily: {
          time: ['2025-11-01'],
          temperature_2m_max: [42.0],
          temperature_2m_min: [22.0],
          precipitation_sum: [70.0],
          et0_fao_evapotranspiration: [4.5],
          weathercode: [65],
          windspeed_10m_max: [25.0],
        },
      },
    });
    const histRes = await request(app).get(
      '/api/v1/weather/historical?latitude=23.26&longitude=77.41&startDate=2025-11-01&endDate=2025-11-01'
    );
    expect(histRes.status).toBe(200);
    expect(histRes.body.data.farmerSafetyAdvisories).toEqual([]);
    expect(histRes.body.data.weatherGuidance).toBeNull();
    expect(histRes.body.data.officialDisasterAlerts.available).toBe(false);
  });

  // ── Action-Oriented Weather Guidance & Preparedness Tests ────────────────

  it('builds 5-part (A-E) structured guidance, cross-checks heat vs upcoming rain, and activates conditional COLD_RISK only when cold thresholds breach', () => {
    const hotAndRainyDays = [
      { date: '2026-12-10', maxTempC: 37.0, minTempC: 20.0, precipitationSumMm: 0.0, et0FaoEvapotranspirationMm: 4.5, windspeedMaxKmh: 14.0 },
      { date: '2026-12-11', maxTempC: 36.0, minTempC: 19.0, precipitationSumMm: 0.0, et0FaoEvapotranspirationMm: 4.4, windspeedMaxKmh: 12.0 },
      { date: '2026-12-12', maxTempC: 29.0, minTempC: 18.0, precipitationSumMm: 72.0, et0FaoEvapotranspirationMm: 2.0, windspeedMaxKmh: 22.0 },
      { date: '2026-12-13', maxTempC: 28.0, minTempC: 18.0, precipitationSumMm: 5.0, et0FaoEvapotranspirationMm: 2.5, windspeedMaxKmh: 11.0 },
      { date: '2026-12-14', maxTempC: 29.0, minTempC: 18.0, precipitationSumMm: 0.0, et0FaoEvapotranspirationMm: 3.1, windspeedMaxKmh: 9.0 },
    ];

    const safety = generateFarmerSafetyAdvisories(hotAndRainyDays, {
      retrievedAt: '2026-12-10T06:00:00.000Z',
      isStale: false,
    });
    // Mild minTempC (18-20°C) -> COLD_RISK omitted; 2 dry days only -> DRY_SPELL_RISK is LOW
    expect(safety).toHaveLength(4);
    expect(safety.find((a) => a.id === 'DRY_SPELL_RISK')?.riskLevel).toBe('LOW');
    expect(safety.find((a) => a.id === 'HEAVY_RAIN_RISK')?.riskLevel).toBe('SEVERE');

    const guidance = generateWeatherGuidance({
      days: hotAndRainyDays,
      current: {
        temperatureC: 34.5,
        apparentTemperatureC: 36.0,
        relativeHumidityPercent: 45,
        precipitationMm: 0,
        weatherCode: 1,
        weatherDescription: 'Mainly clear',
        windspeedKmh: 14.0, // > 12 km/h spray limit
        isDay: true,
        time: '2026-12-10T11:30',
      },
      safetyAdvisories: safety,
      retrievedAt: '2026-12-10T06:00:00.000Z',
      isStale: false,
    });

    expect(guidance.currentSituation.status).toBe('LIVE_OBSERVED');
    expect(guidance.cropContext.isCropSpecific).toBe(false);
    expect(guidance.cropContext.isStageSpecific).toBe(false);
    expect(guidance.mostRelevantImmediateAction).not.toBeNull();
    expect(guidance.beforeEvent.length).toBeGreaterThan(0);
    expect(guidance.duringEvent.length).toBeGreaterThan(0);
    expect(guidance.afterEvent.length).toBeGreaterThan(0);

    // Every generated item must contain all 5 elements (A-E)
    const allItems = [
      ...guidance.doNow,
      ...guidance.beforeEvent,
      ...guidance.duringEvent,
      ...guidance.afterEvent,
    ];
    for (const item of allItems) {
      expect(item.weatherObservationEn.length).toBeGreaterThan(5);
      expect(item.weatherObservationHi.length).toBeGreaterThan(5);
      expect(item.possibleThreatEn.length).toBeGreaterThan(5);
      expect(item.recommendedActionEn.length).toBeGreaterThan(5);
      expect(item.expectedBenefitEn.length).toBeGreaterThan(5);
      expect(item.timingEn.length).toBeGreaterThan(3);
    }

    // Cross-hazard logic: Heat card/guidance avoids recommending irrigation ahead of 72 mm heavy rain
    const heatPrep = guidance.beforeEvent.find((i) => i.id === 'PREP-HEAT-MOISTURE');
    expect(heatPrep?.recommendedActionEn).toMatch(/avoid routine irrigation ahead of rain/i);

    // Conditional cold night <= 4°C triggers general precautionary WARNING (not universal crop damage or SEVERE)
    const coldDays = hotAndRainyDays.map((d, i) => ({
      ...d,
      maxTempC: 20,
      minTempC: i === 0 ? 3.5 : 8.0,
      precipitationSumMm: 0,
      et0FaoEvapotranspirationMm: 2.1,
      windspeedMaxKmh: 8,
    }));
    const coldSafety = generateFarmerSafetyAdvisories(coldDays, {
      retrievedAt: '2026-12-10T06:00:00.000Z',
      isStale: false,
    });
    const coldCard = coldSafety.find((c) => c.id === 'COLD_RISK');
    expect(coldCard?.riskLevel).toBe('WARNING');
    expect(coldCard?.titleEn).toMatch(/General Precautionary Advisory/i);
    expect(coldCard?.thresholdSource).toMatch(/NOT a universal crop-damage threshold/i);

    // Mild days omit unnecessary disaster prep checklists & stale never claims current
    const staleMildGuidance = generateWeatherGuidance({
      days: coldDays.map((d) => ({ ...d, minTempC: 16 })),
      current: {
        temperatureC: 24,
        relativeHumidityPercent: 50,
        precipitationMm: 0,
        weatherCode: 0,
        weatherDescription: 'Clear sky',
        windspeedKmh: 8,
        isDay: true,
        time: '2026-12-10T08:00',
      },
      safetyAdvisories: generateFarmerSafetyAdvisories(
        coldDays.map((d) => ({ ...d, minTempC: 16 })),
        { retrievedAt: '2026-12-09T12:00:00.000Z', isStale: true }
      ),
      retrievedAt: '2026-12-09T12:00:00.000Z',
      isStale: true,
      ageHours: 14,
    });
    expect(staleMildGuidance.currentSituation.status).toBe('STALE_NOT_CURRENT');
    expect(staleMildGuidance.beforeEvent).toEqual([]);
    expect(staleMildGuidance.duringEvent).toEqual([]);
    expect(staleMildGuidance.afterEvent).toEqual([]);
  });

  it('never uses unverified crop thresholds or invents growth stage in weather guidance API', async () => {
    await Crop.deleteMany({});
    await Crop.create([
      {
        name: 'Tomato',
        localName: 'टमाटर',
        category: 'VEGETABLE',
        seasons: ['RABI'],
        conditions: { maxTempC: 29, minTempC: 12 },
        conditionsVerified: false,
        isActive: true,
      },
      {
        name: 'Wheat',
        localName: 'गेहूं',
        category: 'CEREAL',
        seasons: ['RABI'],
        conditions: { maxTempC: 25, minTempC: 10, waterRequirement: 'MEDIUM' },
        sourceReference: 'ICAR-IIWBR Wheat Manual',
        conditionsVerified: true,
        isActive: true,
      },
    ]);

    const today = isoDaysFromToday(0);
    vi.mocked(axios.get).mockResolvedValueOnce({
      data: {
        latitude: 23.26,
        longitude: 77.41,
        timezone: 'Asia/Kolkata',
        daily: {
          time: [today],
          temperature_2m_max: [33.0],
          temperature_2m_min: [18.0],
          precipitation_sum: [40.0],
          et0_fao_evapotranspiration: [3.0],
          weathercode: [63],
          windspeed_10m_max: [12.0],
        },
      },
    });

    // Unverified crop + no growthStage supplied
    const resUnverified = await request(app).get(
      '/api/v1/weather?latitude=23.26&longitude=77.41&days=1&crop=Tomato'
    );
    expect(resUnverified.status).toBe(200);
    const guidance = resUnverified.body.data.weatherGuidance;
    expect(guidance.cropContext.isCropSpecific).toBe(false);
    expect(guidance.cropContext.cropSource).toBe('FARMER_SELECTED_UNVERIFIED');
    expect(guidance.cropContext.growthStageSource).toBe('NONE');
    expect(guidance.cropContext.growthStage).toBeNull();
    const heatCard = resUnverified.body.data.farmerSafetyAdvisories.find((a: any) => a.id === 'HEAT_RISK');
    expect(heatCard.cropContextNoteEn).toBeUndefined();

    // Unverified crop + growthStage supplied: farmer stage is NOT described as system-verified, crop-specific rain override withheld
    const resUnverifiedStage = await request(app).get(
      '/api/v1/weather?latitude=23.26&longitude=77.41&days=1&crop=Tomato&growthStage=HARVEST_READY'
    );
    expect(resUnverifiedStage.status).toBe(200);
    expect(resUnverifiedStage.body.data.weatherGuidance.cropContext.cropSource).toBe('FARMER_SELECTED_UNVERIFIED');
    expect(resUnverifiedStage.body.data.weatherGuidance.cropContext.growthStageSource).toBe('FARMER_SELECTED');
    expect(resUnverifiedStage.body.data.weatherGuidance.cropContext.disclosureEn).toMatch(/NOT system-verified/i);
    const unverifiedRainPrep = resUnverifiedStage.body.data.weatherGuidance.beforeEvent.find(
      (i: any) => i.id === 'PREP-RAIN-DRAINAGE'
    );
    expect(unverifiedRainPrep.recommendedActionEn).not.toMatch(/cut\/mature produce/i);

    // Verified DB crop + farmer-selected growthStage=HARVEST_READY clearly separates provenance and tailors harvest rain prep
    const resVerifiedStage = await request(app).get(
      '/api/v1/weather?latitude=23.26&longitude=77.41&days=1&crop=Wheat&growthStage=HARVEST_READY'
    );
    expect(resVerifiedStage.status).toBe(200);
    expect(resVerifiedStage.body.data.weatherGuidance.cropContext.cropSource).toBe('VERIFIED_DATABASE');
    expect(resVerifiedStage.body.data.weatherGuidance.cropContext.growthStageSource).toBe('FARMER_SELECTED');
    expect(resVerifiedStage.body.data.weatherGuidance.cropContext.isCropSpecific).toBe(true);
    const verifiedRainPrep = resVerifiedStage.body.data.weatherGuidance.beforeEvent.find(
      (i: any) => i.id === 'PREP-RAIN-DRAINAGE'
    );
    expect(verifiedRainPrep.recommendedActionEn).toMatch(/cut\/mature produce/i);
    expect(verifiedRainPrep.cropContextAppliedEn).toMatch(/Farmer-selected stage \(not system-verified\)/i);
  });
});
