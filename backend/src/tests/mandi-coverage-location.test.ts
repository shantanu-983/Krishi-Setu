/**
 * Smart Mandi Location & Crop Coverage Regression Tests
 *
 * Covers:
 * 1. Dynamic available commodities aggregation from MandiPrice (no truncation, original names, official vs synthetic breakdown)
 * 2. LGD <-> OGD normalized state & district alias filtering (Chhattisgarh/Chattisgarh, Kerala/Keralam, Bhatinda/Bathinda, Kozhikode(Calicut), NCT of Delhi/Delhi)
 * 3. Merged district discovery (/mandis/locations/districts)
 * 4. Smart Mandi Decision Engine handling unverified-coordinate priced mandis without fabricated routing/transport, LOCAL State fallback, and regex-safe crop resolution
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { Crop } from '../models/Crop';
import { Mandi } from '../models/Mandi';
import { MandiPrice } from '../models/MandiPrice';
import { ensureDefaultTransportRates } from '../modules/mandi/transport.service';

const app = createApp();

describe('Smart Mandi Location Filtering & All-Crop Coverage', () => {
  beforeEach(async () => {
    await Promise.all([
      Crop.deleteMany({}),
      Mandi.deleteMany({}),
      MandiPrice.deleteMany({}),
    ]);
    await ensureDefaultTransportRates();
  });

  it('GET /api/v1/mandi-prices/commodities returns all available priced commodities without pagination truncation', async () => {
    const mandi = await Mandi.create({
      name: 'Gorantla APMC',
      district: 'Sri Sathya Sai',
      state: 'Andhra Pradesh',
      latitude: 26.8467,
      longitude: 80.9462,
      coordinatesVerified: false,
      isActive: true,
    });

    // Seed 25 distinct commodities (more than default page limit of 20) including special characters
    const names = [
      'Tomato',
      'Brinjal',
      'Potato',
      'Onion',
      'Paddy',
      'Maize',
      'Bengal Gram(Gram)(Whole)',
      'Red gram/Arhar/Tur',
      'Banana',
      'Green Chilli',
      'Mustard',
      'Soyabean',
      'Carrot',
      'Cabbage',
      'Cauliflower',
      'Pumpkin',
      'Lemon',
      'Ginger',
      'Garlic',
      'Turmeric',
      'Coriander',
      'Cucumber',
      'Spinach',
      'Guava',
      'Apple',
    ];

    const createdCrops = await Crop.insertMany(
      names.map((name) => ({
        name,
        category: 'OTHER',
        seasons: ['KHARIF', 'RABI'],
        conditions: {},
        conditionsVerified: false,
        isActive: true,
      }))
    );

    // Seed an additional unpriced crop that MUST NOT appear in priced commodities list
    await Crop.create({
      name: 'Unpriced Saffron Crop',
      category: 'SPICE',
      seasons: ['RABI'],
      conditions: {},
      conditionsVerified: false,
      isActive: true,
    });

    await MandiPrice.insertMany(
      createdCrops.map((c, idx) => ({
        mandiId: mandi._id,
        cropId: c._id,
        observationDate: new Date('2026-11-09T00:00:00.000Z'),
        modalPriceInr: 2000 + idx * 50,
        minPriceInr: 1800 + idx * 50,
        maxPriceInr: 2200 + idx * 50,
        unit: 'quintal',
        dataType: idx === 24 ? 'SYNTHETIC_DEMO' : 'OFFICIAL_OGD',
        sourceName: 'Test OGD Dataset',
      }))
    );

    const res = await request(app).get('/api/v1/mandi-prices/commodities');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.total).toBe(25);
    expect(res.body.data.commodities).toHaveLength(25);

    const returnedNames = res.body.data.commodities.map((c: any) => c.name);
    expect(returnedNames).toContain('Bengal Gram(Gram)(Whole)');
    expect(returnedNames).toContain('Red gram/Arhar/Tur');
    expect(returnedNames).toContain('Tomato');
    expect(returnedNames).not.toContain('Unpriced Saffron Crop');

    const officialOnly = await request(app).get(
      '/api/v1/mandi-prices/commodities?includeSynthetic=false'
    );
    expect(officialOnly.status).toBe(200);
    expect(officialOnly.body.data.total).toBe(24);
  });

  it('resolves LGD vs OGD state and district aliases across /mandis, /mandi-prices, and /mandi-prices/latest', async () => {
    const [keralaMandi, cgMandi, pbMandi, dlMandi] = await Mandi.insertMany([
      {
        name: 'Mukkom Market',
        district: 'Kozhikode(Calicut)',
        state: 'Keralam',
        latitude: 26.8467,
        longitude: 80.9462,
        coordinatesVerified: false,
        isActive: true,
      },
      {
        name: 'Raipur Mandi',
        district: 'Raipur',
        state: 'Chattisgarh',
        latitude: 26.8467,
        longitude: 80.9462,
        coordinatesVerified: false,
        isActive: true,
      },
      {
        name: 'Rampura Phul',
        district: 'Bhatinda',
        state: 'Punjab',
        latitude: 26.8467,
        longitude: 80.9462,
        coordinatesVerified: false,
        isActive: true,
      },
      {
        name: 'Azadpur',
        district: 'North Delhi',
        state: 'NCT of Delhi',
        latitude: 26.8467,
        longitude: 80.9462,
        coordinatesVerified: false,
        isActive: true,
      },
    ]);

    const bananaCrop = await Crop.create({
      name: 'Banana',
      category: 'FRUIT',
      seasons: ['KHARIF', 'RABI'],
      conditions: {},
      conditionsVerified: false,
      isActive: true,
    });

    await MandiPrice.insertMany([
      {
        mandiId: keralaMandi._id,
        cropId: bananaCrop._id,
        observationDate: new Date('2026-11-09T00:00:00.000Z'),
        modalPriceInr: 4200,
        unit: 'quintal',
        dataType: 'OFFICIAL_OGD',
        sourceName: 'OGD',
      },
      {
        mandiId: cgMandi._id,
        cropId: bananaCrop._id,
        observationDate: new Date('2026-11-09T00:00:00.000Z'),
        modalPriceInr: 3100,
        unit: 'quintal',
        dataType: 'OFFICIAL_OGD',
        sourceName: 'OGD',
      },
      {
        mandiId: pbMandi._id,
        cropId: bananaCrop._id,
        observationDate: new Date('2026-11-09T00:00:00.000Z'),
        modalPriceInr: 3500,
        unit: 'quintal',
        dataType: 'OFFICIAL_OGD',
        sourceName: 'OGD',
      },
      {
        mandiId: dlMandi._id,
        cropId: bananaCrop._id,
        observationDate: new Date('2026-11-09T00:00:00.000Z'),
        modalPriceInr: 3800,
        unit: 'quintal',
        dataType: 'OFFICIAL_OGD',
        sourceName: 'OGD',
      },
    ]);

    // Query using LGD names ("Kerala", "Kozhikode") against OGD rows ("Keralam", "Kozhikode(Calicut)")
    const latestKl = await request(app).get(
      `/api/v1/mandi-prices/latest?cropId=${bananaCrop._id}&state=Kerala&district=Kozhikode`
    );
    expect(latestKl.status).toBe(200);
    expect(latestKl.body.data).toHaveLength(1);
    expect(latestKl.body.data[0].mandiName).toBe('Mukkom Market');
    expect(latestKl.body.data[0].modalPriceInr).toBe(4200);

    // Query using "Chhattisgarh" against "Chattisgarh"
    const mandisCg = await request(app).get('/api/v1/mandis?state=Chhattisgarh');
    expect(mandisCg.status).toBe(200);
    expect(mandisCg.body.data).toHaveLength(1);
    expect(mandisCg.body.data[0].name).toBe('Raipur Mandi');

    // Query using "Bathinda" against "Bhatinda"
    const pricesPb = await request(app).get(
      '/api/v1/mandi-prices?state=Punjab&district=Bathinda&commodity=Banana'
    );
    expect(pricesPb.status).toBe(200);
    expect(pricesPb.body.data).toHaveLength(1);
    expect(pricesPb.body.data[0].modalPriceInr).toBe(3500);

    // Query using "Delhi" against "NCT of Delhi"
    const latestDl = await request(app).get(
      '/api/v1/mandi-prices/latest?cropId=Banana&state=Delhi'
    );
    expect(latestDl.status).toBe(200);
    expect(latestDl.body.data).toHaveLength(1);
    expect(latestDl.body.data[0].mandiName).toBe('Azadpur');
  });

  it('GET /api/v1/mandis/locations/districts merges LGD districts with active reporting mandi districts', async () => {
    await Mandi.create({
      name: 'Sidhauli Mandi',
      district: 'Sitapur',
      state: 'Uttar Pradesh',
      isActive: true,
    });

    const res = await request(app).get(
      '/api/v1/mandis/locations/districts?state=Uttar Pradesh'
    );
    expect(res.status).toBe(200);
    const names = res.body.data.districts.map((d: any) => d.name);
    expect(names).toContain('Lucknow'); // From LGD
    expect(names).toContain('Sitapur'); // From live Mandi collection
  });

  it('Decision Engine returns real priced unverified-coord mandis honestly (no false empty result, no fabricated distance)', async () => {
    const odishaMandi = await Mandi.create({
      name: 'Kesinga APMC',
      district: 'Kalahandi',
      state: 'Odisha',
      latitude: 26.8467,
      longitude: 80.9462,
      coordinatesVerified: false,
      isActive: true,
    });
    const odishaEmptyDistrictMandi = await Mandi.create({
      name: 'Gunpur APMC',
      district: 'Rayagada',
      state: 'Odisha',
      coordinatesVerified: false,
      isActive: true,
    });

    const arharCrop = await Crop.create({
      name: 'Red gram/Arhar/Tur',
      category: 'PULSE',
      seasons: ['KHARIF'],
      conditions: {},
      conditionsVerified: false,
      isActive: true,
    });

    await MandiPrice.create({
      mandiId: odishaMandi._id,
      cropId: arharCrop._id,
      observationDate: new Date('2026-11-09T00:00:00.000Z'),
      modalPriceInr: 7400,
      minPriceInr: 7100,
      maxPriceInr: 7600,
      unit: 'quintal',
      dataType: 'OFFICIAL_OGD',
      sourceName: 'OGD',
    });

    // 1. ALL_INDIA search finds the unverified-coord mandi instead of returning 0 prices
    const allIndiaRes = await request(app)
      .post('/api/v1/mandi-decision/compare')
      .send({
        cropId: 'Red gram/Arhar/Tur',
        quantityQuintals: 10,
        searchScope: 'ALL_INDIA',
        allowSynthetic: false,
      });

    expect(allIndiaRes.status).toBe(200);
    expect(allIndiaRes.body.data.mandis).toHaveLength(1);
    expect(allIndiaRes.body.data.mandis[0].mandiName).toBe('Kesinga APMC');
    expect(allIndiaRes.body.data.mandis[0].modalPriceInr).toBe(7400);
    expect(allIndiaRes.body.data.mandis[0].distanceKm).toBeNull();
    expect(allIndiaRes.body.data.mandis[0].estimatedNetRealizationInr).toBeNull();
    expect(allIndiaRes.body.data.mandis[0].status).toBe('INCOMPLETE');

    // 2. LOCAL search in Rayagada (no price) falls back to Odisha state (Kesinga APMC) cleanly
    expect(odishaEmptyDistrictMandi).toBeDefined();
    const fallbackRes = await request(app)
      .post('/api/v1/mandi-decision/compare')
      .send({
        cropId: String(arharCrop._id),
        quantityQuintals: 10,
        state: 'Odisha',
        district: 'Rayagada',
        searchScope: 'LOCAL',
        allowSynthetic: false,
      });

    expect(fallbackRes.status).toBe(200);
    expect(fallbackRes.body.data.locationContext.effectiveLevel).toBe('STATE_FALLBACK');
    expect(fallbackRes.body.data.mandis).toHaveLength(1);
    expect(fallbackRes.body.data.mandis[0].mandiName).toBe('Kesinga APMC');
  });
});
