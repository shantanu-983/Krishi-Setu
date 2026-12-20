import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  resolveDataStatus,
  getWeatherStatusMeta,
  formatRainfall,
  formatHumidity,
  formatTemperature,
  formatObservationDayLabel,
  localizeAdvisory,
  buildRainfallChartModel,
  buildTempChartModel,
  partitionRiskAdvisories,
} from './weatherUtils.js';
import {
  resolveDistrictCoordinates,
  mapGeolocationError,
} from './weatherLocation.js';

describe('Weather Phase B Frontend Utilities', () => {
  it('handles all four backend statuses (LIVE, CACHED_FRESH, STALE_FALLBACK, UNAVAILABLE) honestly', () => {
    const live = getWeatherStatusMeta({ dataStatus: 'LIVE', forecastDays: [{ date: '2026-12-06' }] }, 'hi');
    assert.equal(live.status, 'LIVE');
    assert.match(live.badgeText, /सजीव/);

    const cached = getWeatherStatusMeta(
      { dataStatus: 'CACHED_FRESH', isCached: true, isStale: false, freshness: { isStale: false, ageHours: 1.5 }, forecastDays: [{ date: '2026-12-06' }] },
      'en'
    );
    assert.equal(cached.status, 'CACHED_FRESH');
    assert.match(cached.badgeText, /Cached/i);

    const stale = getWeatherStatusMeta(
      { dataStatus: 'STALE_FALLBACK', isCached: true, isStale: true, isDegraded: true, freshness: { isStale: true, ageHours: 9.2 }, forecastDays: [{ date: '2026-12-06' }] },
      'hi'
    );
    assert.equal(stale.status, 'STALE_FALLBACK');
    assert.equal(stale.bannerType, 'warning');
    assert.doesNotMatch(stale.badgeText, /ताज़ा/);
    assert.doesNotMatch(stale.badgeText, /सजीव/);

    const staleEn = getWeatherStatusMeta(
      { dataStatus: 'STALE_FALLBACK', isStale: true, isDegraded: true, freshness: { isStale: true, ageHours: 9.2 }, forecastDays: [{ date: '2026-12-06' }] },
      'en'
    );
    assert.doesNotMatch(staleEn.badgeText, /\b(live weather|fresh)\b/i);

    const unavail = getWeatherStatusMeta({ dataStatus: 'UNAVAILABLE', forecastDays: [] }, 'en');
    assert.equal(unavail.status, 'UNAVAILABLE');
    assert.equal(resolveDataStatus(null), 'UNAVAILABLE');
  });

  it('keeps null rainfall and null humidity distinct from 0 mm and 60%', () => {
    assert.equal(formatRainfall(null, 'hi'), 'उपलब्ध नहीं');
    assert.equal(formatRainfall(null, 'en'), 'Unavailable');
    assert.equal(formatRainfall(undefined, 'en'), 'Unavailable');
    assert.equal(formatRainfall(0, 'hi'), '0 मिमी (बारिश नहीं)');
    assert.equal(formatRainfall(0, 'en'), '0 mm (No rain)');
    assert.equal(formatRainfall(12.5, 'en'), '12.5 mm');

    assert.equal(formatHumidity(null, 'hi'), 'उपलब्ध नहीं');
    assert.equal(formatHumidity(null, 'en'), 'Unavailable');
    assert.equal(formatHumidity(48, 'en'), '48%');

    assert.equal(formatTemperature(null, 'en'), 'Unavailable');
  });

  it('never labels historical observations as Today or Tomorrow', () => {
    const histHi = formatObservationDayLabel('2026-10-01', 0, true, 'hi');
    const histEn = formatObservationDayLabel('2026-10-01', 1, true, 'en');
    assert.doesNotMatch(histHi, /आज|कल/);
    assert.doesNotMatch(histEn, /Today|Tomorrow/);

    const forecastTodayHi = formatObservationDayLabel('2026-12-06', 0, false, 'hi');
    const forecastTomorrowEn = formatObservationDayLabel('2026-12-07', 1, false, 'en');
    assert.match(forecastTodayHi, /^आज/);
    assert.match(forecastTomorrowEn, /^Tomorrow/);
  });

  it('builds rainfall and temperature charts preserving null gaps without plotting 0', () => {
    const days = [
      { date: '2026-12-06', maxTempC: 30, minTempC: 15, precipitationSumMm: 0 },
      { date: '2026-12-07', maxTempC: null, minTempC: null, precipitationSumMm: null },
      { date: '2026-12-08', maxTempC: 28, minTempC: 14, precipitationSumMm: 14.5 },
    ];

    const rain = buildRainfallChartModel(days);
    assert.equal(rain.hasAnyData, true);
    assert.equal(rain.bars[0].isZero, true);
    assert.equal(rain.bars[0].isMissing, false);
    assert.equal(rain.bars[1].isMissing, true);
    assert.equal(rain.bars[1].value, null);
    assert.equal(rain.bars[2].value, 14.5);

    const temp = buildTempChartModel(days);
    assert.equal(temp.hasAnyData, true);
    // Middle day is null -> splits polyline into 2 separate segments rather than connecting across null or plotting 0
    assert.equal(temp.maxSegments.length, 2);
    assert.equal(temp.minSegments.length, 2);
    assert.equal(temp.points[1].maxTempC, null);
  });

  it('translates all 6 Phase A advisories cleanly into simple farmer-friendly Hindi', () => {
    const ids = ['ADV-HEAT-01', 'ADV-RAIN-01', 'ADV-DRY-01', 'ADV-WIND-01', 'ADV-SPRAY-01', 'ADV-DISEASE-01'];
    for (const id of ids) {
      const hiAdv = localizeAdvisory(
        { id, title: 'En', description: 'En', actionableAdvice: 'En', applicableDates: ['2026-12-06'], triggeredValue: '36' },
        'hi'
      );
      assert.notEqual(hiAdv.title, 'En');
      assert.notEqual(hiAdv.actionableAdvice, 'En');
    }
  });

  it('handles GPS denial errors and resolves district coordinates vs unavailable districts cleanly', () => {
    const deniedHi = mapGeolocationError({ code: 1 }, 'hi');
    const deniedEn = mapGeolocationError({ code: 1 }, 'en');
    assert.match(deniedHi, /GPS/);
    assert.match(deniedEn, /denied/i);

    const resolvedIndore = resolveDistrictCoordinates({
      stateName: 'Madhya Pradesh',
      districtName: 'Indore',
      villages: [],
      mandis: [],
    });
    assert.equal(resolvedIndore.found, true);
    assert.equal(resolvedIndore.sourceType, 'DISTRICT_REF');

    const unresolved = resolveDistrictCoordinates({
      stateName: 'Sikkim',
      districtName: 'Soreng',
      villages: [],
      mandis: [],
    });
    assert.equal(unresolved.found, false);
    assert.equal(unresolved.reason, 'COORDINATES_UNAVAILABLE');
  });

  it('filters out unnecessary LOW risk cards during normal weather', () => {
    const allLow = partitionRiskAdvisories([
      { id: 'HEAT_RISK', riskLevel: 'LOW' },
      { id: 'HEAVY_RAIN_RISK', riskLevel: 'LOW' },
      { id: 'DRY_SPELL_RISK', riskLevel: 'LOW' },
      { id: 'STRONG_WIND_RISK', riskLevel: 'LOW' },
    ]);
    assert.equal(allLow.meaningfulRisks.length, 0);
    assert.equal(allLow.lowRisks.length, 4);
    assert.equal(allLow.hasMajorRisk, false);

    const mixed = partitionRiskAdvisories([
      { id: 'HEAT_RISK', riskLevel: 'WARNING' },
      { id: 'HEAVY_RAIN_RISK', riskLevel: 'LOW' },
      { id: 'DRY_SPELL_RISK', riskLevel: 'INSUFFICIENT_DATA' },
    ]);
    assert.equal(mixed.meaningfulRisks.length, 2);
    assert.equal(mixed.lowRisks.length, 1);
    assert.equal(mixed.hasMajorRisk, true);
  });
});
