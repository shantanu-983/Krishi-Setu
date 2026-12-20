/**
 * Comprehensive Test Suite for Mandi & Smart Mandi Decision Engine
 *
 * Covers:
 * 1. Routing calculation, RouteCache, and Haversine fallback
 * 2. Transport rate calculations (vehicle capacities, multi-scenarios, round-trip)
 * 3. CSV parsing, validation, and idempotent price ingestion
 * 4. Smart Mandi decision engine ranking and take-home net profit calculations
 * 5. Full REST API endpoints (mandis, nearby, prices, latest, history, routing, transport, admin sync)
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { Crop } from '../models/Crop';
import { Mandi } from '../models/Mandi';
import { MandiPrice } from '../models/MandiPrice';
import { Village } from '../models/Village';
import { TransportRate } from '../models/TransportRate';
import { RouteCache } from '../models/RouteCache';
import { DecisionResult } from '../models/DecisionResult';
import { ConfirmedDecision } from '../models/ConfirmedDecision';
import { User } from '../models/User';
import { DataSyncLog } from '../models/DataSyncLog';
import { calculateRoute, calculateHaversineDistanceKm } from '../modules/mandi/routing.service';
import {
  ensureDefaultTransportRates,
  getTransportRates,
  calculateTransportCost,
} from '../modules/mandi/transport.service';
import {
  parseCsvLine,
  normalizeDate,
  importMandiPricesCsv,
} from '../modules/mandi/csv-import.service';
import { executeSmartMandiDecision } from '../modules/mandi/mandi-decision.service';
import { config } from '../config/env';

const app = createApp();

describe('Smart Mandi Module — Unit & Integration Tests', () => {
  let wheatCrop: any;
  let village: any;
  let mandi1: any;
  let mandi2: any;

  beforeEach(async () => {
    // Clear collections
    await Promise.all([
      Crop.deleteMany({}),
      Mandi.deleteMany({}),
      MandiPrice.deleteMany({}),
      Village.deleteMany({}),
      TransportRate.deleteMany({}),
      RouteCache.deleteMany({}),
      DecisionResult.deleteMany({}),
      ConfirmedDecision.deleteMany({}),
      User.deleteMany({}),
      DataSyncLog.deleteMany({}),
    ]);

    // Seed test Crop
    wheatCrop = await Crop.create({
      name: 'Wheat',
      category: 'CEREAL',
      seasons: ['RABI'],
      conditions: {
        waterRequirement: 'MEDIUM',
        soilTypes: ['Alluvial', 'Loamy'],
      },
      conditionsVerified: true,
      isActive: true,
    });

    // Seed test Mandis
    mandi1 = await Mandi.create({
      name: 'Mohanlalganj Mandi',
      district: 'Lucknow',
      state: 'Uttar Pradesh',
      latitude: 26.68,
      longitude: 80.98,
      coordinatesVerified: true,
      isActive: true,
    });

    mandi2 = await Mandi.create({
      name: 'Barabanki Mandi',
      district: 'Barabanki',
      state: 'Uttar Pradesh',
      latitude: 26.93,
      longitude: 81.19,
      coordinatesVerified: true,
      isActive: true,
    });

    // Seed test Village
    village = await Village.create({
      name: 'Kukrail',
      district: 'Lucknow',
      state: 'Uttar Pradesh',
      latitude: 26.89,
      longitude: 80.96,
      coordinatesVerified: true,
      nearbyMandiIds: [String(mandi1._id), String(mandi2._id)],
      isActive: true,
    });

    // Seed prices
    await MandiPrice.create({
      mandiId: mandi1._id,
      cropId: wheatCrop._id,
      modalPriceInr: 2580,
      minPriceInr: 2450,
      maxPriceInr: 2650,
      unit: 'quintal',
      observationDate: new Date(),
      dataType: 'OFFICIAL_OGD',
      sourceName: 'Official OGD Mandi Feed',
      retrievedAt: new Date(),
    });

    await MandiPrice.create({
      mandiId: mandi2._id,
      cropId: wheatCrop._id,
      modalPriceInr: 2680,
      minPriceInr: 2550,
      maxPriceInr: 2750,
      unit: 'quintal',
      observationDate: new Date(),
      dataType: 'OFFICIAL_OGD',
      sourceName: 'Official OGD Mandi Feed',
      retrievedAt: new Date(),
    });

    // Ensure default transport rates
    await ensureDefaultTransportRates();
  });

  // ─── 1. Routing Service Tests ────────────────────────────────────────────────
  describe('Routing Service', () => {
    it('calculates Haversine geodesic distance with 1.25x tortuosity', () => {
      // Lucknow (26.8467, 80.9462) to Barabanki (26.93, 81.19) ~ 26 km direct
      const distanceKm = calculateHaversineDistanceKm(26.8467, 80.9462, 26.93, 81.19);
      expect(distanceKm).toBeGreaterThan(25);
      expect(distanceKm).toBeLessThan(45);
    });

    it('calculates road route and caches result in RouteCache', async () => {
      const origin = { latitude: 26.89, longitude: 80.96, label: 'Kukrail' };
      const dest = { latitude: 26.68, longitude: 80.98, label: 'Mohanlalganj' };

      const res = await calculateRoute(origin, dest);
      expect(res.distanceKm).toBeGreaterThan(0);
      expect(res.durationMinutes).toBeGreaterThan(0);
      expect(['osrm', 'haversine_fallback']).toContain(res.provider);

      // Verify route is cached in MongoDB
      const cached = await RouteCache.findOne({
        originCoordKey: `${origin.latitude.toFixed(4)},${origin.longitude.toFixed(4)}`,
      });
      expect(cached).not.toBeNull();
      expect(cached?.distanceKm).toBe(res.distanceKm);

      // Second call should return cached = true
      const secondCall = await calculateRoute(origin, dest);
      expect(secondCall.isCached).toBe(true);
    });

    it('handles identical origin and destination gracefully', async () => {
      const point = { latitude: 26.89, longitude: 80.96 };
      const res = await calculateRoute(point, point);
      expect(res.distanceKm).toBe(0.5);
      expect(res.durationMinutes).toBe(2);
    });

    it('returns distanceKm: null and marks route unavailable when OSRM fails without fabricating geodesic distance', async () => {
      const origBaseUrl = config.OSRM_BASE_URL;
      (config as any).OSRM_BASE_URL = 'http://127.0.0.1:59999/invalid';

      const origin = { latitude: 26.89, longitude: 80.96, label: 'Kukrail' };
      const dest = { latitude: 26.45, longitude: 80.33, label: 'Kanpur' };

      const res = await calculateRoute(origin, dest, { bypassCache: true });
      expect(res.distanceKm).toBeNull();
      expect(res.durationMinutes).toBeNull();
      expect(res.provider).toBe('route_unavailable');
      expect(res.routeStatus).toBe('UNAVAILABLE');
      expect(res.isFallback).toBe(true);

      (config as any).OSRM_BASE_URL = origBaseUrl;
    });
  });

  // ─── 2. Transport Service Tests ──────────────────────────────────────────────
  describe('Transport Service', () => {
    it('seeds and retrieves active transport rates from MongoDB', async () => {
      const rates = await getTransportRates();
      expect(rates.length).toBeGreaterThanOrEqual(4);
      const vehicleTypes = rates.map((r) => r.vehicleType);
      expect(vehicleTypes).toContain('MINI_TRUCK');
      expect(vehicleTypes).toContain('TRACTOR_TROLLEY');
      expect(vehicleTypes).toContain('TRUCK_14_FEET');
      expect(vehicleTypes).toContain('TRUCK_32_FEET');

      // Verify user-provided configuration properties
      rates.forEach((r) => {
        expect(r.rateBasis).toBe('ONE_WAY');
        expect(r.fuelIncluded).toBe(true);
        expect(r.driverChargesIncluded).toBe(true);
        expect(r.loadingPerQuintal).toBe(20);
        expect(r.unloadingPerQuintal).toBe(20);
        expect(r.verificationStatus).toBe('USER_PROVIDED');
      });
    });

    it('calculates one-way costs, loading/unloading, and multi-scenarios accurately', async () => {
      // 10 quintals, 20 km -> Mini Truck (up to 20Q)
      // Formula: TransportCost = (OneWayDistanceKm × RatePerKm × Trips) + (Quantity × 20) + (Quantity × 20)
      const costRes = await calculateTransportCost({
        distanceKm: 20,
        quantityQuintals: 10,
      });

      const rec = costRes.recommended;
      expect(rec.vehicleType).toBe('MINI_TRUCK');
      expect(rec.fitsQuantity).toBe(true);
      expect(rec.oneWayDistanceKm).toBe(20);
      expect(rec.roundTripDistanceKm).toBe(40);
      expect(rec.billableDistanceKm).toBe(20);
      expect(rec.roundTripMultiplier).toBe(1.0);
      expect(rec.rateBasis).toBe('ONE_WAY');
      expect(rec.isReturnTripIncluded).toBe(true);
      expect(rec.tripsNeeded).toBe(1);
      expect(rec.loadingCost).toBe(200); // 10 Q * 20
      expect(rec.unloadingCost).toBe(200); // 10 Q * 20

      // Average: (20 km * 25 ₹/km * 1) + 200 + 200 = 500 + 400 = 900
      expect(rec.scenarios.average.distanceCost).toBe(500);
      expect(rec.scenarios.average.loadingUnloadingCost).toBe(400);
      expect(rec.scenarios.average.totalCost).toBe(900);
      expect(rec.scenarios.average.costPerQuintal).toBe(90);

      // Low: (20 * 20) + 400 = 800
      expect(rec.scenarios.low.totalCost).toBe(800);
      // High: (20 * 30) + 400 = 1000
      expect(rec.scenarios.high.totalCost).toBe(1000);

      // Scenarios hierarchy: Low < Average < High
      expect(rec.scenarios.low.totalCost).toBeLessThan(rec.scenarios.average.totalCost);
      expect(rec.scenarios.average.totalCost).toBeLessThan(rec.scenarios.high.totalCost);
    });

    it('automatically selects vehicle based on quantity thresholds', async () => {
      // 15 Q -> Mini Truck (up to 20 Q)
      const res15 = await calculateTransportCost({ distanceKm: 25, quantityQuintals: 15 });
      expect(res15.recommended.vehicleType).toBe('MINI_TRUCK');

      // 35 Q -> Tractor Trolley (above 20 up to 50 Q)
      const res35 = await calculateTransportCost({ distanceKm: 25, quantityQuintals: 35 });
      expect(res35.recommended.vehicleType).toBe('TRACTOR_TROLLEY');

      // 65 Q -> 14 Feet Truck (above 50 up to 80 Q)
      const res65 = await calculateTransportCost({ distanceKm: 25, quantityQuintals: 65 });
      expect(res65.recommended.vehicleType).toBe('TRUCK_14_FEET');

      // 120 Q -> 32 Feet Truck (above 80 up to 150 Q)
      const res120 = await calculateTransportCost({ distanceKm: 25, quantityQuintals: 120 });
      expect(res120.recommended.vehicleType).toBe('TRUCK_32_FEET');
      expect(res120.recommended.tripsNeeded).toBe(1);
    });

    it('factors multiple trips when load exceeds vehicle capacity and for loads above 150 Q', async () => {
      // 250 quintals -> 32 Feet Truck (max 150Q) requires CEIL(250 / 150) = 2 trips
      const res250 = await calculateTransportCost({
        distanceKm: 20,
        quantityQuintals: 250,
      });
      expect(res250.recommended.vehicleType).toBe('TRUCK_32_FEET');
      expect(res250.recommended.tripsNeeded).toBe(2);
      expect(res250.recommended.capacityWarning).toBeDefined();

      // 45 quintals on a requested Mini Truck (max 20Q) -> CEIL(45 / 20) = 3 trips
      const resOver = await calculateTransportCost({
        distanceKm: 15,
        quantityQuintals: 45,
        vehicleType: 'MINI_TRUCK',
      });
      expect(resOver.recommended.tripsNeeded).toBe(3);
      // Average: (15 km * 25 ₹/km * 3) + (45 * 20) + (45 * 20) = 1125 + 900 + 900 = 2925
      expect(resOver.recommended.scenarios.average.distanceCost).toBe(1125);
      expect(resOver.recommended.scenarios.average.totalCost).toBe(2925);
    });

    it('rejects invalid quantities and non-positive distances with ValidationError', async () => {
      await expect(calculateTransportCost({ distanceKm: 20, quantityQuintals: 0 })).rejects.toThrow();
      await expect(calculateTransportCost({ distanceKm: 20, quantityQuintals: -10 })).rejects.toThrow();
      await expect(calculateTransportCost({ distanceKm: 0, quantityQuintals: 10 })).rejects.toThrow();
      await expect(calculateTransportCost({ distanceKm: -5, quantityQuintals: 10 })).rejects.toThrow();
    });
  });

  // ─── 3. CSV Import Service Tests ─────────────────────────────────────────────
  describe('CSV Import Service', () => {
    it('parses CSV lines correctly with quotes and internal commas', () => {
      const line = 'Uttar Pradesh,Lucknow,"Mohanlalganj, Rural",Wheat,Common,FAQ,12/11/2026,2450,2650,2580';
      const parsed = parseCsvLine(line);
      expect(parsed.length).toBe(10);
      expect(parsed[2]).toBe('Mohanlalganj, Rural');
      expect(parsed[9]).toBe('2580');
    });

    it('normalizes various date formats', () => {
      const d1 = normalizeDate('12/11/2026');
      expect(d1).not.toBeNull();
      expect(d1?.getUTCFullYear()).toBe(2026);
      expect(d1?.getUTCMonth()).toBe(10); // November (0-indexed)
      expect(d1?.getUTCDate()).toBe(12);

      const d2 = normalizeDate('2026-11-12');
      expect(d2?.getUTCFullYear()).toBe(2026);
    });

    it('imports CSV and updates records idempotently', async () => {
      const csv = `State,District,Market,Commodity,Variety,Grade,Arrival_Date,Min_Price,Max_Price,Modal_Price
Uttar Pradesh,Lucknow,Mohanlalganj,Wheat,HD-2967,FAQ,12/11/2026,2450,2650,2580
Uttar Pradesh,Lucknow,Mohanlalganj,Mustard,Pusa Bold,FAQ,12/11/2026,5100,5400,5250`;

      const res1 = await importMandiPricesCsv(csv, { dataType: 'OFFICIAL_OGD' });
      expect(res1.recordsInserted).toBe(2);
      expect(res1.recordsFailed).toBe(0);

      // Re-running same CSV should update, not create duplicate rows
      const res2 = await importMandiPricesCsv(csv, { dataType: 'OFFICIAL_OGD' });
      expect(res2.recordsInserted).toBe(0);
      expect(res2.recordsUpdated).toBe(2);

      // Verify audit log
      const log = await DataSyncLog.findOne({ syncType: 'CSV_IMPORT' });
      expect(log).not.toBeNull();
      expect(log?.status).toBe('SUCCESS');
    });

    it('preserves historical dates without overwriting records from different dates', async () => {
      // Day 1
      const day1Csv = `State,District,Market,Commodity,Variety,Grade,Arrival_Date,Min_Price,Max_Price,Modal_Price
Uttar Pradesh,Lucknow,Mohanlalganj,Wheat,HD-2967,FAQ,10/11/2026,2400,2600,2500`;
      await importMandiPricesCsv(day1Csv, { dataType: 'OFFICIAL_OGD' });

      // Day 2 (different date for same market & commodity)
      const day2Csv = `State,District,Market,Commodity,Variety,Grade,Arrival_Date,Min_Price,Max_Price,Modal_Price
Uttar Pradesh,Lucknow,Mohanlalganj,Wheat,HD-2967,FAQ,11/11/2026,2450,2650,2550`;
      await importMandiPricesCsv(day2Csv, { dataType: 'OFFICIAL_OGD' });

      const priceDocs = await MandiPrice.find({ variety: 'HD-2967' }).sort({ observationDate: 1 });
      expect(priceDocs.length).toBe(2);
      expect(priceDocs[0].modalPriceInr).toBe(2500);
      expect(priceDocs[1].modalPriceInr).toBe(2550);
    });
  });

  // ─── 4. Smart Mandi Decision Engine Tests ─────────────────────────────────────
  describe('Smart Mandi Decision Engine', () => {
    it('ranks mandis by net take-home realization, showing higher profit beats higher quoted price', async () => {
      // mandi1 (Mohanlalganj): closer (~23 km), quoted 2580
      // mandi2 (Barabanki): farther (~33 km), quoted 2680
      // For 10 quintals: Mohanlalganj will save on transport and give higher or competitive net realization!
      const decision = await executeSmartMandiDecision({
        villageId: String(village._id),
        cropId: String(wheatCrop._id),
        quantityQuintals: 10,
        scenario: 'AVERAGE',
      });

      expect(decision.mandis.length).toBeGreaterThanOrEqual(2);
      expect(decision.recommendedMandi).not.toBeNull();

      // Check formula: Net Realization = Gross Sale Value - Transport Cost - Other Costs
      decision.mandis.forEach((m) => {
        if (m.modalPriceInr && m.grossSaleValueInr && m.totalTransportCostInr !== null) {
          expect(m.grossSaleValueInr).toBe(m.modalPriceInr * 10);
          expect(m.estimatedNetRealizationInr).toBe(
            m.grossSaleValueInr - m.totalTransportCostInr - (m.otherSellingCostsInr || 0)
          );
          expect(m.rank).toBeGreaterThanOrEqual(1);
        }
      });

      // #1 Ranked mandi must have highest net realization
      const rank1 = decision.mandis.find((m) => m.rank === 1);
      const rank2 = decision.mandis.find((m) => m.rank === 2);
      if (rank1?.estimatedNetRealizationInr && rank2?.estimatedNetRealizationInr) {
        expect(rank1.estimatedNetRealizationInr).toBeGreaterThanOrEqual(
          rank2.estimatedNetRealizationInr
        );
      }

      // Result must be saved in DecisionResult collection
      const savedDoc = await DecisionResult.findById(decision.decisionId);
      expect(savedDoc).not.toBeNull();
      expect(savedDoc?.mandis.length).toBe(decision.mandis.length);
    });
  });

  // ─── 5. Full API Endpoints Tests (Supertest) ──────────────────────────────────
  describe('REST API Endpoints', () => {
    it('GET /api/v1/mandis returns paginated mandis list', async () => {
      const res = await request(app).get('/api/v1/mandis');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(2);
    });

    it('GET /api/v1/mandis/nearby finds mandis near given coordinates', async () => {
      const res = await request(app)
        .get('/api/v1/mandis/nearby')
        .query({ latitude: 26.89, longitude: 80.96, maxDistanceKm: 60 });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
      expect(res.body.data[0].calculatedDistanceKm).toBeDefined();
    });

    it('GET /api/v1/mandi-prices returns prices with pagination and metadata', async () => {
      const res = await request(app).get('/api/v1/mandi-prices');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
    });

    it('GET /api/v1/mandi-prices/latest returns latest price for a crop', async () => {
      const res = await request(app)
        .get('/api/v1/mandi-prices/latest')
        .query({ cropId: String(wheatCrop._id) });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    });

    it('GET /api/v1/mandi-prices/history returns time-series with summary statistics', async () => {
      const res = await request(app)
        .get('/api/v1/mandi-prices/history')
        .query({ cropId: String(wheatCrop._id), mandiId: String(mandi1._id) });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.summary).toBeDefined();
      expect(res.body.data.summary.avgModalPriceInr).toBe(2580);
      expect(Array.isArray(res.body.data.timeSeries)).toBe(true);
    });

    it('POST /api/v1/routes/calculate computes road distance', async () => {
      const res = await request(app)
        .post('/api/v1/routes/calculate')
        .send({
          origin: { latitude: 26.89, longitude: 80.96 },
          destination: { latitude: 26.68, longitude: 80.98 },
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.distanceKm).toBeGreaterThan(0);
    });

    it('GET /api/v1/transport/rates returns active transport rates', async () => {
      const res = await request(app).get('/api/v1/transport/rates');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
    });

    it('POST /api/v1/transport/estimate returns vehicle cost estimation', async () => {
      const res = await request(app)
        .post('/api/v1/transport/estimate')
        .send({ distanceKm: 25, quantityQuintals: 15 });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.recommended).toBeDefined();
    });

    it('POST /api/v1/mandi-decision/compare executes end-to-end decision engine', async () => {
      const res = await request(app)
        .post('/api/v1/mandi-decision/compare')
        .send({
          villageId: String(village._id),
          cropId: String(wheatCrop._id),
          quantityQuintals: 10,
          scenario: 'AVERAGE',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.decisionId).toBeDefined();
      expect(res.body.data.mandis.length).toBeGreaterThan(0);

      // Verify retrieving saved decision by ID
      const savedRes = await request(app).get(
        `/api/v1/mandi-decision/${res.body.data.decisionId}`
      );
      expect(savedRes.status).toBe(200);
      expect(savedRes.body.data._id).toBe(res.body.data.decisionId);
    });

    it('POST /api/v1/mandi-decision/confirm persists user decision with strict user isolation', async () => {
      // Register Farmer 1
      const reg1 = await request(app).post('/api/v1/auth/register').send({
        name: 'Farmer Ramesh',
        phone: '9876543210',
        password: 'password123',
        state: 'Uttar Pradesh',
        district: 'Lucknow',
      });
      const token1 = reg1.body.data.token;

      // Register Farmer 2
      const reg2 = await request(app).post('/api/v1/auth/register').send({
        name: 'Farmer Suresh',
        phone: '9876543211',
        password: 'password123',
        state: 'Uttar Pradesh',
        district: 'Barabanki',
      });
      const token2 = reg2.body.data.token;

      const confirmPayload = {
        cropName: 'Wheat',
        cropId: String(wheatCrop._id),
        quantityQuintals: 10,
        mandiName: 'Barabanki Mandi',
        mandiId: String(mandi2._id),
        district: 'Barabanki',
        state: 'Uttar Pradesh',
        vehicleType: 'Mini Truck',
        distanceKm: 26.2,
        quotedPricePerQ: 2680,
        transportPerQ: 105.5,
        netRealizationPerQ: 2574.5,
        netTotalInr: 25745,
        villageName: 'Kukrail, Lucknow',
      };

      // Farmer 1 confirms decision
      const postRes = await request(app)
        .post('/api/v1/mandi-decision/confirm')
        .set('Authorization', `Bearer ${token1}`)
        .send(confirmPayload);

      expect(postRes.status).toBe(201);
      expect(postRes.body.success).toBe(true);
      expect(postRes.body.data.mandiName).toBe('Barabanki Mandi');
      expect(postRes.body.data.netTotalInr).toBe(25745);
      expect(postRes.body.data.status).toBe('CONFIRMED');

      // 1. Farmer 1 retrieves their confirmed decision
      const getRes1 = await request(app)
        .get('/api/v1/mandi-decision/confirmed')
        .set('Authorization', `Bearer ${token1}`);
      expect(getRes1.status).toBe(200);
      expect(getRes1.body.success).toBe(true);
      expect(getRes1.body.data).not.toBeNull();
      expect(getRes1.body.data.mandiName).toBe('Barabanki Mandi');
      expect(getRes1.body.data.netTotalInr).toBe(25745);

      // 2. Farmer 2 cannot see Farmer 1's confirmed decision (strict user isolation)
      const getRes2 = await request(app)
        .get('/api/v1/mandi-decision/confirmed')
        .set('Authorization', `Bearer ${token2}`);
      expect(getRes2.status).toBe(200);
      expect(getRes2.body.success).toBe(true);
      expect(getRes2.body.data).toBeNull();

      // 3. Unauthenticated caller cannot see any user's confirmed decision
      const getResAnon = await request(app).get('/api/v1/mandi-decision/confirmed');
      expect(getResAnon.status).toBe(200);
      expect(getResAnon.body.success).toBe(true);
      expect(getResAnon.body.data).toBeNull();
    });

    it('returns distanceKm: null for mandis with unverified coordinates and never fabricates route', async () => {
      // Create an unverified mandi with Lucknow fallback centroid
      const unverifiedMandi = await Mandi.create({
        name: 'Remote Mandi',
        district: 'Faraway District',
        state: 'Remote State',
        latitude: 26.8467,
        longitude: 80.9462,
        coordinatesVerified: false,
        isActive: true,
      });

      await MandiPrice.create({
        cropId: wheatCrop._id,
        mandiId: unverifiedMandi._id,
        state: 'Remote State',
        district: 'Faraway District',
        market: 'Remote Mandi',
        commodity: 'Wheat',
        variety: 'FAQ',
        grade: 'FAQ',
        arrivalDate: new Date(),
        observationDate: new Date(),
        modalPriceInr: 2700,
        dataType: 'OFFICIAL_OGD',
        sourceName: 'TEST_SUITE',
      });

      const decision = await executeSmartMandiDecision({
        origin: { latitude: 26.89, longitude: 80.96, label: 'Kukrail, Lucknow' },
        cropId: String(wheatCrop._id),
        quantityQuintals: 10,
        scenario: 'AVERAGE',
      });

      const unverifiedEntry = decision.mandis.find(
        (m) => m.mandiName === 'Remote Mandi'
      );
      if (unverifiedEntry) {
        expect(unverifiedEntry.distanceKm).toBeNull();
        expect(unverifiedEntry.coordinatesVerified).toBe(false);
        expect(unverifiedEntry.routingProvider).toBe('unverified_coordinates');
        expect(unverifiedEntry.status).toBe('INCOMPLETE');
      }
    });

    it('sets distanceKm: null and marks route unavailable when OSRM fails during mandi evaluation', async () => {
      // Clear RouteCache so no cached routes are used
      await RouteCache.deleteMany({});

      const origBaseUrl = config.OSRM_BASE_URL;
      (config as any).OSRM_BASE_URL = 'http://127.0.0.1:59999/invalid';

      const decision = await executeSmartMandiDecision({
        origin: { latitude: 26.89, longitude: 80.96, label: 'Kukrail, Lucknow' },
        cropId: String(wheatCrop._id),
        quantityQuintals: 10,
        scenario: 'AVERAGE',
      });

      (config as any).OSRM_BASE_URL = origBaseUrl;

      // All un-routed mandis must have distanceKm: null and no fabricated transport cost
      expect(decision.mandis.length).toBeGreaterThan(0);
      decision.mandis.forEach((m) => {
        expect(m.distanceKm).toBeNull();
        expect(m.totalTransportCostInr).toBeNull();
        expect(m.estimatedNetRealizationInr).toBeNull();
        expect(m.status).toBe('ROUTE_UNAVAILABLE');
      });
      // Recommended mandi must be null when no valid road routes exist
      expect(decision.recommendedMandi).toBeNull();
    });

    it('POST /api/v1/admin/data-sync/mandi-prices rejects unauthorized calls without admin key', async () => {
      const res = await request(app)
        .post('/api/v1/admin/data-sync/mandi-prices')
        .send({ state: 'Uttar Pradesh' });

      expect([401, 403]).toContain(res.status);
    });

    it('POST /api/v1/admin/data-sync/mandi-prices accepts authorized calls with admin key header', async () => {
      const res = await request(app)
        .post('/api/v1/admin/data-sync/mandi-prices')
        .set('x-admin-key', config.ADMIN_API_KEY)
        .send({ state: 'Uttar Pradesh', limit: 1 });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBeDefined();
    });

    it('GET /api/v1/admin/data-sync/logs returns audit records with admin key', async () => {
      const res = await request(app)
        .get('/api/v1/admin/data-sync/logs')
        .set('x-admin-key', config.ADMIN_API_KEY);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
    });
  });
});
