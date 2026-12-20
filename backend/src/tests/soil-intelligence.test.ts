/**
 * Krishi Setu — National Soil Intelligence Module Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { SoilProfile } from '../models/SoilProfile';
import { SoilObservation } from '../models/SoilObservation';
import { Crop } from '../models/Crop';
import {
  classifyUsdaTexture,
  rateNitrogen,
  ratePhosphorus,
  ratePotassium,
  describeSoilReaction,
} from '../modules/soil/soil-data.service';
import { soilProfileService } from '../modules/soil/soil-profile.service';
import { ValidationError } from '../shared/errors';

const app = createApp();

describe('National Soil Intelligence Module', () => {
  describe('Soil Data Normalization & USDA Texture Classifier', () => {
    it('classifies Loam texture correctly (Sand: 40%, Silt: 40%, Clay: 20%)', () => {
      const result = classifyUsdaTexture({ sand: 40, silt: 40, clay: 20 });
      expect(result).toBe('Loam');
    });

    it('classifies Clay texture correctly (Sand: 15%, Silt: 25%, Clay: 60%)', () => {
      const result = classifyUsdaTexture({ sand: 15, silt: 25, clay: 60 });
      expect(result).toBe('Clay');
    });

    it('classifies Sand texture correctly (Sand: 90%, Silt: 5%, Clay: 5%)', () => {
      const result = classifyUsdaTexture({ sand: 90, silt: 5, clay: 5 });
      expect(result).toBe('Sand');
    });

    it('classifies Sandy Loam correctly (Sand: 65%, Silt: 25%, Clay: 10%)', () => {
      const result = classifyUsdaTexture({ sand: 65, silt: 25, clay: 10 });
      expect(result).toBe('Sandy Loam');
    });

    it('rejects particle fractions that do not sum to 100% (+/- 1.5%)', () => {
      expect(() =>
        classifyUsdaTexture({ sand: 50, silt: 50, clay: 50 })
      ).toThrow(ValidationError);
    });

    it('rejects negative fractions', () => {
      expect(() =>
        classifyUsdaTexture({ sand: -10, silt: 60, clay: 50 })
      ).toThrow(ValidationError);
    });
  });

  describe('Nutrient & Reaction Rating Rules', () => {
    it('rates Available Nitrogen accurately (Low < 280, Med 280-560, High > 560)', () => {
      expect(rateNitrogen(210)).toBe('LOW');
      expect(rateNitrogen(350)).toBe('MEDIUM');
      expect(rateNitrogen(620)).toBe('HIGH');
    });

    it('rates Available Phosphorus accurately (Low < 10, Med 10-25, High > 25)', () => {
      expect(ratePhosphorus(8)).toBe('LOW');
      expect(ratePhosphorus(18)).toBe('MEDIUM');
      expect(ratePhosphorus(35)).toBe('HIGH');
    });

    it('rates Available Potassium accurately (Low < 110, Med 110-280, High > 280)', () => {
      expect(ratePotassium(95)).toBe('LOW');
      expect(ratePotassium(220)).toBe('MEDIUM');
      expect(ratePotassium(380)).toBe('HIGH');
    });

    it('categorizes soil reaction and provides agronomic descriptions', () => {
      const acid = describeSoilReaction(5.2);
      expect(acid.category).toBe('MODERATELY_ACIDIC');
      expect(acid.description).toContain('lime');

      const neutral = describeSoilReaction(7.2);
      expect(neutral.category).toBe('NEUTRAL');

      const alkaline = describeSoilReaction(8.5);
      expect(alkaline.category).toBe('MODERATELY_ALKALINE');
    });
  });

  describe('SoilProfileService & Geospatial Baseline Retrieval', () => {
    it('retrieves profile for Lucknow, UP [80.9462, 26.8467] with 6 standard depth layers', async () => {
      const profile = await soilProfileService.getProfileByCoordinates(80.9462, 26.8467);
      expect(profile).toBeDefined();
      expect(profile.administrative.state).toBe('Uttar Pradesh');
      expect(profile.soilType).toBe('Alluvial');
      expect(profile.depthLayers.length).toBe(6);
      expect(profile.depthLayers[0].depthInterval).toBe('0-5cm');
      expect(profile.depthLayers[5].depthInterval).toBe('100-200cm');
      expect(profile.provenance.confidenceScore).toBeGreaterThanOrEqual(0.7);
    });

    it('retrieves profile for Indore, MP [75.8577, 22.7196] showing Black Cotton Vertisol', async () => {
      const profile = await soilProfileService.getProfileByCoordinates(75.8577, 22.7196);
      expect(profile).toBeDefined();
      expect(profile.administrative.state).toBe('Madhya Pradesh');
      expect(profile.soilType).toBe('Black Cotton');
      expect(profile.usdaTextureClass).toBe('Clay');
    });

    it('retrieves profile by administrative hierarchy (state & district)', async () => {
      const profile = await soilProfileService.getProfileByAdmin('Uttar Pradesh', 'Lucknow');
      expect(profile).toBeDefined();
      expect(profile.administrative.state).toBe('Uttar Pradesh');
      expect(profile.administrative.district).toBe('Lucknow');
    });

    it('rejects coordinates outside India with ValidationError', async () => {
      await expect(
        soilProfileService.getProfileByCoordinates(10.0, 50.0)
      ).rejects.toThrow(ValidationError);
    });
  });

  describe('REST API Endpoints', () => {
    it('GET /api/v1/soil/profile?lat=26.8467&lon=80.9462 returns 200 and soil profile', async () => {
      const res = await request(app).get('/api/v1/soil/profile?lat=26.8467&lon=80.9462');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.ph).toBeDefined();
      expect(res.body.data.soilType).toBe('Alluvial');
      expect(res.body.data.depthLayers).toHaveLength(6);
    });

    it('GET /api/v1/soil/profile?state=Uttar%20Pradesh&district=Lucknow returns 200', async () => {
      const res = await request(app).get(
        '/api/v1/soil/profile?state=Uttar%20Pradesh&district=Lucknow'
      );
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.administrative.state).toBe('Uttar Pradesh');
    });

    it('GET /api/v1/soil/profile without parameters returns 400 validation error', async () => {
      const res = await request(app).get('/api/v1/soil/profile');
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('GET /api/v1/soil/coverage returns national summary and states list', async () => {
      const res = await request(app).get('/api/v1/soil/coverage');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.nationalSummary.totalStatesCovered).toBe(36);
      expect(res.body.data.nationalSummary.standardDepthIntervals).toBe(6);
      expect(res.body.data.states.length).toBeGreaterThan(0);
    });

    it('GET /api/v1/soil/sources returns connected data sources registry', async () => {
      const res = await request(app).get('/api/v1/soil/sources');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      const codes = res.body.data.map((s: any) => s.sourceCode);
      expect(codes).toContain('BHOOMI_INSG');
      expect(codes).toContain('SHC_DACFW');
    });

    it('GET /api/v1/soil/parameters returns parameter dictionary', async () => {
      const res = await request(app).get('/api/v1/soil/parameters');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const codes = res.body.data.map((p: any) => p.code);
      expect(codes).toContain('ph');
      expect(codes).toContain('organic_carbon');
      expect(codes).toContain('nitrogen_n');
    });

    it('POST /api/v1/soil/lab-report persists verified Soil Health Card report', async () => {
      const payload = {
        soilHealthCardNumber: 'SHC-UP-TEST-001',
        laboratoryName: 'ICAR-IISR Soil Testing Lab, Lucknow',
        coordinates: [80.95, 26.85],
        state: 'Uttar Pradesh',
        district: 'Lucknow',
        village: 'Kukrail',
        ph: 7.25,
        organicCarbonPercent: 0.65,
        availableNitrogenKgHa: 240,
        availablePhosphorusKgHa: 22,
        availablePotassiumKgHa: 270,
        sandPercent: 42,
        siltPercent: 40,
        clayPercent: 18,
        soilType: 'Alluvial',
      };

      const res = await request(app).post('/api/v1/soil/lab-report').send(payload);
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.provenance.isVerifiedLabReport).toBe(true);
      expect(res.body.data.provenance.confidenceScore).toBe(0.98);

      // Verify child observation was created
      const obs = await SoilObservation.find({ parameterCode: 'ph', source: 'SOIL_HEALTH_CARD_LAB' });
      expect(obs.length).toBeGreaterThan(0);
    });

    it('GET /api/v1/soil/profile/:id retrieves profile by ObjectId', async () => {
      const profile = await soilProfileService.getProfileByCoordinates(80.9462, 26.8467);
      const res = await request(app).get(`/api/v1/soil/profile/${profile._id}`);
      expect(res.status).toBe(200);
      expect(res.body.data._id).toBe(String(profile._id));
    });
  });

  describe('Crop Opportunity Engine — Soil Intelligence Integration', () => {
    beforeEach(async () => {
      await Crop.deleteMany({ name: 'IntegrationWheat' });
      await Crop.create({
        name: 'IntegrationWheat',
        category: 'CEREAL',
        seasons: ['RABI'],
        conditions: {
          phMin: 6.0,
          phMax: 7.5,
          soilTypes: ['Alluvial', 'Loamy'],
          waterRequirement: 'MEDIUM',
          minRainfallMm: 300,
          maxRainfallMm: 900,
        },
        sourceReference: 'ICAR Rabi Handbook',
        conditionsVerified: true,
        isActive: true,
      });
    });

    it('auto-detects soil from GPS coordinates and returns suitability with detected profile', async () => {
      const res = await request(app).post('/api/v1/crop-assessments').send({
        season: 'RABI',
        lat: 26.8467,
        lon: 80.9462,
        waterAvailability: 'MEDIUM',
      });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.detectedSoilProfile).toBeDefined();
      expect(res.body.data.detectedSoilProfile.soilType).toBe('Alluvial');
      expect(res.body.data.results.length).toBeGreaterThan(0);

      const wheat = res.body.data.results.find((c: any) => c.cropName === 'IntegrationWheat');
      expect(wheat).toBeDefined();
      expect(wheat.suitabilityCategory).toBe('SUITABLE');
      expect(wheat.overallAssessment).toBe('POTENTIALLY_SUITABLE');
    });

    it('provides remediation advice when soil conditions are conditional/mismatched', async () => {
      const res = await request(app).post('/api/v1/crop-assessments').send({
        season: 'RABI',
        soilType: 'Alluvial',
        soilPh: 5.5, // Acidic for wheat (6.0 - 7.5)
        waterAvailability: 'MEDIUM',
      });

      expect(res.status).toBe(200);
      const wheat = res.body.data.results.find((c: any) => c.cropName === 'IntegrationWheat');
      expect(wheat).toBeDefined();
      expect(wheat.remediationAdvice).toBeDefined();
      expect(wheat.remediationAdvice[0]).toContain('lime');
    });
  });
});
