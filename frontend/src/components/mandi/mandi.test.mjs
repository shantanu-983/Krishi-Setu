import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  INITIAL_LOCATION_STATE,
  applyLocationCascade,
  filterCommodities,
  mergeMandiResults,
  sortMandiResults,
} from './mandiUtils.js';

describe('Smart Mandi Frontend Utilities', () => {
  it('resets dependent district, sub-district, and GPS when parent state changes', () => {
    const start = {
      ...INITIAL_LOCATION_STATE,
      state: 'Uttar Pradesh',
      district: 'Lucknow',
      subDistrict: 'Mohanlalganj',
      villageName: 'Rampur',
      gpsOrigin: { latitude: 26.8, longitude: 80.9, label: 'GPS' },
    };

    const afterDist = applyLocationCascade(start, 'district', 'Barabanki');
    assert.equal(afterDist.state, 'Uttar Pradesh');
    assert.equal(afterDist.district, 'Barabanki');
    assert.equal(afterDist.subDistrict, '');
    assert.equal(afterDist.villageName, 'Rampur');

    const afterState = applyLocationCascade(start, 'state', 'Madhya Pradesh');
    assert.equal(afterState.state, 'Madhya Pradesh');
    assert.equal(afterState.district, '');
    assert.equal(afterState.subDistrict, '');
    assert.equal(afterState.gpsOrigin, null);
  });

  it('filters dynamic commodities while preserving original OGD names', () => {
    const commodities = [
      { cropId: '1', name: 'Bengal Gram(Gram)(Whole)', category: 'PULSE' },
      { cropId: '2', name: 'Red gram/Arhar/Tur', category: 'PULSE' },
      { cropId: '3', name: 'Tomato', category: 'VEGETABLE' },
    ];

    const gramHits = filterCommodities(commodities, 'Bengal Gram');
    assert.equal(gramHits.length, 1);
    assert.equal(gramHits[0].name, 'Bengal Gram(Gram)(Whole)');

    const allHits = filterCommodities(commodities, '');
    assert.equal(allHits.length, 3);
  });

  it('merges decision-engine mandis with latest-price mandis without fabricating transport or net values', () => {
    const merged = mergeMandiResults({
      quantityQuintals: 10,
      decisionMandis: [
        {
          mandiId: 'm1',
          mandiName: 'Lucknow Mandi',
          district: 'Lucknow',
          state: 'Uttar Pradesh',
          distanceKm: 18.4,
          modalPriceInr: 2500,
          estimatedNetRealizationInr: 24200,
          netRealizationPerQuintalInr: 2420,
          totalTransportCostInr: 800,
          vehicleRecommendation: {
            vehicleType: 'MINI_TRUCK',
            displayName: 'Mini Truck',
            costPerQuintalInr: 80,
            tripsNeeded: 1,
          },
          coordinatesVerified: true,
          status: 'COMPLETE',
        },
        {
          mandiId: 'm2',
          mandiName: 'Kesinga APMC',
          district: 'Kalahandi',
          state: 'Odisha',
          distanceKm: null,
          modalPriceInr: 3100,
          estimatedNetRealizationInr: null,
          netRealizationPerQuintalInr: null,
          coordinatesVerified: false,
          status: 'INCOMPLETE',
        },
      ],
      latestPrices: [
        {
          mandiId: 'm2',
          mandiName: 'Kesinga APMC',
          district: 'Kalahandi',
          state: 'Odisha',
          modalPriceInr: 3100,
          coordinatesVerified: false,
          dataType: 'OFFICIAL_OGD',
        },
        {
          mandiId: 'm3',
          mandiName: 'Mukkom Market',
          district: 'Kozhikode(Calicut)',
          state: 'Keralam',
          modalPriceInr: 5400,
          minPriceInr: 5200,
          maxPriceInr: 5500,
          coordinatesVerified: false,
          dataType: 'OFFICIAL_OGD',
        },
      ],
    });

    assert.equal(merged.length, 3);

    const m1 = merged.find((m) => m.id === 'm1');
    assert.equal(m1.netTotal, 24200);
    assert.equal(m1.transportPerQ, 80);

    const m2 = merged.find((m) => m.id === 'm2');
    assert.equal(m2.netTotal, null);
    assert.equal(m2.transportPerQ, null);
    assert.equal(m2.distanceKm, null);
    assert.equal(m2.grossTotal, 31000);

    const m3 = merged.find((m) => m.id === 'm3');
    assert.equal(m3.netTotal, null);
    assert.equal(m3.quotedPricePerQ, 5400);
    assert.equal(m3.grossTotal, 54000);

    const recommendedSorted = sortMandiResults(merged, 'RECOMMENDED');
    assert.equal(recommendedSorted[0].id, 'm1'); // Verified Net Realization ranked first
    assert.equal(recommendedSorted[1].id, 'm3'); // Higher modal price next among price-only markets

    const priceSorted = sortMandiResults(merged, 'PRICE_DESC');
    assert.equal(priceSorted[0].id, 'm3');
  });
});
