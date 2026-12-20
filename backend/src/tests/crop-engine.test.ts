/**
 * Crop Opportunity Engine — Comprehensive Test Suite
 *
 * Covers:
 *  1. Valid GPS-based request (Location identification + BHOOMI/ICAR retrieval + 5-tier ranking)
 *  2. State/district-based request (Administrative lookup + regional baseline)
 *  3. Different seasons (Kharif, Rabi, Zaid)
 *  4. Different water availability conditions (Rainfed only, Limited irrigation, Assured irrigation)
 *  5. Different land-area units (Acre, Hectare) & area-dependent calculations
 *  6. Missing soil data handling (Insufficient Data status with clear data limitations)
 *  7. Invalid coordinates (Rejection with ValidationError)
 *  8. Unsupported locations (Handling out-of-bounds coordinates gracefully)
 *  9. Missing crop requirements (Undocumented attributes surfaced transparently without fabrication)
 * 10. No suitable crop found (Clean handling with explicit unsuitability explanations)
 * 11. Backward compatibility (overallAssessment, suitabilityCategory, results array, disclaimer)
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { Crop } from '../models/Crop';
import { assessCropOpportunities } from '../modules/crop/crop.service';
import { identifyGeographicalRegion } from '../modules/crop/region.service';
import { ValidationError } from '../shared/errors';

beforeEach(async () => {
  // Clear and seed representative test crops
  await Crop.deleteMany({});

  await Crop.insertMany([
    {
      name: 'Wheat',
      localName: 'Gehun',
      category: 'CEREAL',
      seasons: ['RABI'],
      conditions: {
        minTempC: 10,
        maxTempC: 25,
        minRainfallMm: 300,
        maxRainfallMm: 1000,
        soilTypes: ['Alluvial', 'Loamy', 'Clay'],
        phMin: 6.0,
        phMax: 7.5,
        waterRequirement: 'MEDIUM',
        notes: 'Optimal for Indo-Gangetic Plains in Rabi.',
      },
      sourceReference: 'ICAR Agronomy Handbook 2023',
      conditionsVerified: true,
      isActive: true,
    },
    {
      name: 'Mustard',
      localName: 'Sarson',
      category: 'OILSEED',
      seasons: ['RABI'],
      conditions: {
        minTempC: 5,
        maxTempC: 25,
        minRainfallMm: 250,
        maxRainfallMm: 750,
        soilTypes: ['Alluvial', 'Loamy', 'Sandy Loam'],
        phMin: 6.0,
        phMax: 7.5,
        waterRequirement: 'LOW',
        notes: 'Low water requirement oilseed.',
      },
      sourceReference: 'DRMR Bharatpur Mustard Guide',
      conditionsVerified: true,
      isActive: true,
    },
    {
      name: 'Paddy',
      localName: 'Dhan',
      category: 'CEREAL',
      seasons: ['KHARIF'],
      conditions: {
        minTempC: 22,
        maxTempC: 35,
        minRainfallMm: 1000,
        maxRainfallMm: 2000,
        soilTypes: ['Clay', 'Alluvial', 'Loamy'],
        phMin: 5.5,
        phMax: 7.0,
        waterRequirement: 'HIGH',
        notes: 'Requires standing water or assured irrigation.',
      },
      sourceReference: 'NRRI Cuttack Rice Manual',
      conditionsVerified: true,
      isActive: true,
    },
    {
      name: 'Moong',
      localName: 'Green Gram',
      category: 'PULSE',
      seasons: ['ZAID'],
      conditions: {
        minTempC: 25,
        maxTempC: 38,
        minRainfallMm: 300,
        maxRainfallMm: 600,
        soilTypes: ['Sandy Loam', 'Loamy', 'Alluvial'],
        phMin: 6.2,
        phMax: 7.5,
        waterRequirement: 'LOW',
        notes: 'Short duration summer pulse.',
      },
      sourceReference: 'IIPR Kanpur Pulse Production',
      conditionsVerified: true,
      isActive: true,
    },
    {
      name: 'Bajra',
      localName: 'Pearl Millet',
      category: 'CEREAL',
      seasons: ['KHARIF'],
      conditions: {
        minTempC: 20,
        maxTempC: 38,
        minRainfallMm: 250,
        maxRainfallMm: 600,
        soilTypes: ['Sandy', 'Sandy Loam', 'Loamy'],
        phMin: 6.5,
        phMax: 8.2,
        waterRequirement: 'LOW',
        notes: 'Drought hardy crop adapted to Western Dry Region.',
      },
      sourceReference: 'ICAR-AICRP Millets 2023',
      conditionsVerified: true,
      isActive: true,
    },
    {
      name: 'ExperimentalCrop',
      category: 'OTHER',
      seasons: ['RABI'],
      conditions: {
        // Missing pH and soil types to test missing requirements
        waterRequirement: 'MEDIUM',
      },
      conditionsVerified: false,
      isActive: true,
    },
  ]);
});

describe('Crop Opportunity Engine — Production Implementation', () => {
  // ── Scenario 1: Valid GPS-Based Request ──────────────────────────────────
  it('1. Evaluates valid GPS-based request, identifies region, and retrieves benchmark soil', async () => {
    // Lucknow, UP [80.9462, 26.8467]
    const result = await assessCropOpportunities({
      lat: 26.8467,
      lon: 80.9462,
      season: 'RABI',
      waterSource: 'Borewell',
      waterAvailability: 'Assured irrigation',
      landArea: 3,
      landAreaUnit: 'Acre',
    });

    expect(result.geographicalRegion).toBe('Gangetic & Trans-Ganga Plains');
    expect(result.soilProfile).toBeDefined();
    expect(result.soilProfile?.soilType).toBe('Alluvial');
    expect(result.recommendations.length).toBeGreaterThan(0);

    const wheat = result.recommendations.find((r) => r.cropName === 'Wheat');
    expect(wheat).toBeDefined();
    expect(wheat?.suitability).toBe('Highly Suitable');
    expect(wheat?.reasons.length).toBeGreaterThan(0);
    expect(wheat?.soilCompatibility).toContain('Optimal');
    expect(wheat?.waterRequirementCategory).toBe('MEDIUM');
    expect(wheat?.areaCalculation?.landArea).toBe(3);
    expect(wheat?.areaCalculation?.unit).toBe('Acre');
    expect(wheat?.areaCalculation?.areaInHectares).toBeCloseTo(1.214, 2);
  });

  // ── Scenario 2: State/District-Based Request ─────────────────────────────
  it('2. Evaluates state and district-based request for Central India', async () => {
    // Indore, Madhya Pradesh
    const result = await assessCropOpportunities({
      state: 'Madhya Pradesh',
      district: 'Indore',
      season: 'RABI',
      waterSource: 'Canal',
      waterAvailability: 'Assured irrigation',
    });

    expect(result.geographicalRegion).toBe('Plateau & Hill Regions');
    expect(result.soilProfile?.soilType).toBe('Black Cotton');
    expect(result.location.resolution).toBe('Verified district-level baseline');
    expect(result.recommendations.length).toBeGreaterThan(0);
  });

  // ── Scenario 3: Different Seasons ────────────────────────────────────────
  it('3. Filters and evaluates across different seasons (Kharif, Rabi, Zaid)', async () => {
    // Kharif
    const kharifRes = await assessCropOpportunities({
      state: 'Uttar Pradesh',
      district: 'Lucknow',
      season: 'KHARIF',
      waterAvailability: 'Assured irrigation',
    });
    expect(kharifRes.season).toBe('KHARIF');
    const kharifCropNames = kharifRes.recommendations.map((r) => r.cropName);
    expect(kharifCropNames).toContain('Paddy');
    expect(kharifCropNames).not.toContain('Wheat');

    // Rabi
    const rabiRes = await assessCropOpportunities({
      state: 'Uttar Pradesh',
      district: 'Lucknow',
      season: 'RABI',
      waterAvailability: 'Assured irrigation',
    });
    const rabiCropNames = rabiRes.recommendations.map((r) => r.cropName);
    expect(rabiCropNames).toContain('Wheat');
    expect(rabiCropNames).not.toContain('Paddy');

    // Zaid
    const zaidRes = await assessCropOpportunities({
      state: 'Uttar Pradesh',
      district: 'Lucknow',
      season: 'ZAID',
      waterAvailability: 'Limited irrigation',
    });
    const zaidCropNames = zaidRes.recommendations.map((r) => r.cropName);
    expect(zaidCropNames).toContain('Moong');
    expect(zaidCropNames).not.toContain('Wheat');
  });

  // ── Scenario 4: Different Water Availability Conditions ─────────────────
  it('4. Correctly classifies high-water crops as Not Suitable under Rainfed only', async () => {
    // Kharif Paddy with Rainfed only in dry context
    const rainfedRes = await assessCropOpportunities({
      season: 'KHARIF',
      soilType: 'Alluvial',
      soilPh: 6.5,
      waterSource: 'Rainfed',
      waterAvailability: 'Rainfed only',
    });

    const paddy = rainfedRes.recommendations.find((r) => r.cropName === 'Paddy');
    expect(paddy).toBeDefined();
    expect(paddy?.suitability).toBe('Not Suitable');
    expect(paddy?.overallAssessment).toBe('CONDITION_MISMATCH');
    expect(paddy?.suitabilityCategory).toBe('NOT_SUITABLE');

    // Paddy with Assured irrigation
    const assuredRes = await assessCropOpportunities({
      season: 'KHARIF',
      soilType: 'Alluvial',
      soilPh: 6.5,
      waterSource: 'Canal',
      waterAvailability: 'Assured irrigation',
    });

    const assuredPaddy = assuredRes.recommendations.find((r) => r.cropName === 'Paddy');
    expect(assuredPaddy?.suitability).toBe('Highly Suitable');
    expect(assuredPaddy?.overallAssessment).toBe('POTENTIALLY_SUITABLE');
  });

  // ── Scenario 5: Different Land Area Units ────────────────────────────────
  it('5. Computes area-dependent conversions without modifying biological suitability', async () => {
    const acreRes = await assessCropOpportunities({
      season: 'RABI',
      soilType: 'Alluvial',
      soilPh: 6.8,
      waterAvailability: 'Assured irrigation',
      landArea: 2.5,
      landAreaUnit: 'Acre',
    });

    const hectareRes = await assessCropOpportunities({
      season: 'RABI',
      soilType: 'Alluvial',
      soilPh: 6.8,
      waterAvailability: 'Assured irrigation',
      landArea: 1.0117,
      landAreaUnit: 'Hectare',
    });

    const acreWheat = acreRes.recommendations.find((r) => r.cropName === 'Wheat');
    const hectareWheat = hectareRes.recommendations.find((r) => r.cropName === 'Wheat');

    // Biological suitability and scores remain identical
    expect(acreWheat?.suitability).toBe(hectareWheat?.suitability);
    expect(acreWheat?.suitabilityScore).toBe(hectareWheat?.suitabilityScore);

    // Area calculations correctly captured
    expect(acreWheat?.areaCalculation?.unit).toBe('Acre');
    expect(hectareWheat?.areaCalculation?.unit).toBe('Hectare');
  });

  // ── Scenario 6: Missing Soil Data ────────────────────────────────────────
  it('6. Marks crops as Insufficient Data when no location or soil data is provided', async () => {
    const result = await assessCropOpportunities({
      season: 'RABI',
      // No coordinates, state, district, or soil parameters
    });

    expect(result.warnings.length).toBeGreaterThan(0);
    expect(result.recommendations.length).toBeGreaterThan(0);
    for (const rec of result.recommendations) {
      expect(rec.suitability).toBe('Insufficient Data');
      expect(rec.overallAssessment).toBe('INSUFFICIENT_DATA');
      expect(rec.suitabilityCategory).toBe('INSUFFICIENT_DATA');
    }
  });

  // ── Scenario 7: Invalid Coordinates ─────────────────────────────────────
  it('7. Rejects invalid coordinates outside Indian bounds with ValidationError', async () => {
    // Latitude out of bounds
    await expect(
      assessCropOpportunities({
        season: 'RABI',
        lat: 52.52, // Germany
        lon: 13.405,
      })
    ).rejects.toThrow(ValidationError);

    // Longitude out of bounds
    await expect(
      assessCropOpportunities({
        season: 'RABI',
        lat: 20.0,
        lon: 120.0, // Philippines
      })
    ).rejects.toThrow(ValidationError);
  });

  // ── Scenario 8: Unsupported Locations & Region Mapping ───────────────────
  it('8. Identifies Western Dry Region for Jodhpur and Himalayan Region for Shimla', () => {
    const jodhpurRegion = identifyGeographicalRegion({ district: 'Jodhpur' });
    expect(jodhpurRegion.region).toBe('Western Dry Region');
    expect(jodhpurRegion.resolutionMethod).toBe('DISTRICT_REGISTRY');

    const shimlaRegion = identifyGeographicalRegion({ district: 'Shimla' });
    expect(shimlaRegion.region).toBe('Himalayan Regions');

    const coastalRegion = identifyGeographicalRegion({ district: 'Thiruvananthapuram' });
    expect(coastalRegion.region).toBe('Coastal Plains & Ghats');
  });

  // ── Scenario 9: Missing Crop Requirements ────────────────────────────────
  it('9. Handles crops with missing parameter documentation without fabrication', async () => {
    const result = await assessCropOpportunities({
      season: 'RABI',
      soilType: 'Alluvial',
      soilPh: 7.0,
      waterAvailability: 'Limited irrigation',
    });

    const experimental = result.recommendations.find(
      (r) => r.cropName === 'ExperimentalCrop'
    );
    expect(experimental).toBeDefined();

    const phFactor = experimental?.factorResults.find((f) => f.factor === 'Soil pH');
    expect(phFactor?.matchLevel).toBe('UNKNOWN');
    expect(experimental?.dataLimitations.length).toBeGreaterThan(0);
  });

  // ── Scenario 10: No Suitable Crop Found ──────────────────────────────────
  it('10. Explains condition mismatch when farm parameters match no documented crops', async () => {
    const result = await assessCropOpportunities({
      season: 'RABI',
      soilType: 'Sandy',
      soilPh: 9.5, // Severely alkaline
      waterAvailability: 'Rainfed only',
    });

    for (const rec of result.recommendations) {
      if (rec.cropName !== 'ExperimentalCrop') {
        expect(rec.suitability).toBe('Not Suitable');
        expect(rec.overallAssessment).toBe('CONDITION_MISMATCH');
      }
    }
  });

  // ── Backward Compatibility Tests ─────────────────────────────────────────
  it('11. Preserves full backward compatibility with legacy API fields and disclaimer', async () => {
    const result = await assessCropOpportunities({
      season: 'RABI',
      soilType: 'Alluvial',
      soilPh: 6.5,
      waterAvailability: 'MEDIUM',
    });

    // Top-level backward compatibility
    expect(result.results).toBeDefined();
    expect(result.results.length).toBeGreaterThan(0);
    expect(result.disclaimer).toBeTruthy();
    expect(result.disclaimer.length).toBeGreaterThan(50);

    // Crop result backward compatibility
    const first = result.results[0];
    expect(first.overallAssessment).toBe('POTENTIALLY_SUITABLE');
    expect(first.suitabilityCategory).toBe('SUITABLE');
    expect(Array.isArray(first.factorResults)).toBe(true);
    expect(first.factorResults.length).toBeGreaterThan(0);
    expect(first.conditionsVerified).toBe(true);
  });
});
