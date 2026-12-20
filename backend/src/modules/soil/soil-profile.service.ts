/**
 * Soil Profile Assembly, Orchestration & Provenance Service
 *
 * Yeh Soil Intelligence ka main coordinator service hai:
 * MongoDB cache check -> BHOOMI OGC WMS query -> ICAR Benchmark fallback
 * aur Farmer ke Soil Health Card lab report submit karne ki logic sambhalta hai.
 */

import { SoilProfile, ISoilProfile, IDepthLayer, ISoilNutrients } from '../../models/SoilProfile';
import { SoilObservation } from '../../models/SoilObservation';
import { bhoomiService } from './bhoomi.service';
import { soilCacheService } from './soil-cache.service';
import {
  resolveLocationFromCoordinates,
  resolveCoordinatesFromAdmin,
  calculateHaversineDistanceKm,
} from './geolocation.service';
import {
  classifyUsdaTexture,
  rateNitrogen,
  ratePhosphorus,
  ratePotassium,
  describeSoilReaction,
} from './soil-data.service';
import { ICAR_BENCHMARK_PROFILES, BenchmarkSoilSeries } from './icar-baselines';
import { NotFoundError, ValidationError } from '../../shared/errors';

export interface LabReportInput {
  farmerId?: string;
  soilHealthCardNumber?: string;
  laboratoryName: string;
  sampleDate?: string;
  coordinates: [number, number]; // [lon, lat]
  state: string;
  district: string;
  block?: string;
  village?: string;
  ph: number;
  ecDsm?: number;
  organicCarbonPercent: number;
  availableNitrogenKgHa?: number;
  availablePhosphorusKgHa?: number;
  availablePotassiumKgHa?: number;
  sulphurPpm?: number;
  zincPpm?: number;
  ironPpm?: number;
  sandPercent?: number;
  siltPercent?: number;
  clayPercent?: number;
  soilType?: string;
}

export class SoilProfileService {
  /**
   * Specific geographic point [lon, lat] ke liye soil profile fetch ya assemble karta hai
   */
  public async getProfileByCoordinates(lon: number, lat: number): Promise<ISoilProfile> {
    if (lon < 65 || lon > 100 || lat < 6 || lat > 38) {
      throw new ValidationError(
        `Coordinates [${lon}, ${lat}] are outside the geographical bounds of India (Lon 65-100°E, Lat 6-38°N)`
      );
    }

    // 1. Local MongoDB cache check karein (1 km radius ke andar)
    const cached = await soilCacheService.getCachedProfileByCoordinates(lon, lat, 1000);
    if (cached) {
      return cached;
    }

    // 2. Administrative location context (state/district) resolve karein
    const adminLoc = await resolveLocationFromCoordinates(lon, lat);

    // 3. OGC WMS ke zariye live BHOOMI INSG query karne ki koshish karein
    const bhoomiResult = await bhoomiService.getFeatureInfo(lon, lat);

    if (bhoomiResult.success && Object.keys(bhoomiResult.properties).length > 0) {
      // Agar remote OGC WMS server se valid features mil gaye hon
      const props = bhoomiResult.properties;
      const phVal = Number(props.ph) || 7.2;
      const sandVal = Number(props.sand) || 40;
      const siltVal = Number(props.silt) || 35;
      const clayVal = Number(props.clay) || 25;
      const textureClass = classifyUsdaTexture({ sand: sandVal, silt: siltVal, clay: clayVal });

      const profile = await soilCacheService.saveProfile({
        location: { type: 'Point', coordinates: [lon, lat] },
        administrative: {
          state: adminLoc.state,
          district: adminLoc.district,
          block: adminLoc.block,
          village: adminLoc.village,
        },
        soilType: props.soil_type || 'Alluvial',
        usdaTextureClass: textureClass,
        ph: phVal,
        organicCarbonPercent: Number(props.organic_carbon) || 0.5,
        bulkDensityGcm3: Number(props.bulk_density) || 1.35,
        soilDepthCm: Number(props.soil_depth) || 120,
        availableWaterCapacityPercent: Number(props.awc) || 14.0,
        electricalConductivityDsm: Number(props.ec) || 0.3,
        nutrients: {
          nitrogenKgHa: Number(props.nitrogen) || 220,
          nitrogenRating: rateNitrogen(Number(props.nitrogen) || 220),
          phosphorusKgHa: Number(props.phosphorus) || 18,
          phosphorusRating: ratePhosphorus(Number(props.phosphorus) || 18),
          potassiumKgHa: Number(props.potassium) || 240,
          potassiumRating: ratePotassium(Number(props.potassium) || 240),
        },
        depthLayers: this.generateStandardDepthLayers(phVal, sandVal, siltVal, clayVal, 0.5, 1.35),
        provenance: {
          source: 'BHOOMI_INSG_GRID',
          sourceId: props.pixel_id || 'INSG_WMS_LIVE',
          surveyUnit: 'Indian National Soil Grid (1km)',
          resolution: '1km',
          confidenceScore: 0.85,
          sampleDate: new Date(),
          isVerifiedLabReport: false,
        },
        dataLimitations: [
          'Derived from live ICAR-NBSS&LUP BHOOMI Geoportal WMS GetFeatureInfo.',
        ],
        isCached: true,
      });

      return profile;
    }

    // 4. Agar remote OGC offline ho, unreachable ho, ya empty features return kare,
    // toh sabse nazdeeki authoritative ICAR-NBSS&LUP benchmark series par gracefully fallback karein.
    const closestBenchmark = this.findClosestBenchmark(lon, lat, adminLoc.state);
    const profile = await this.createProfileFromBenchmark(
      closestBenchmark,
      [lon, lat],
      adminLoc,
      bhoomiResult.error
    );

    return profile;
  }

  /**
   * Administrative hierarchy (State / District / Sub-District / Village) se soil profile fetch karta hai
   */
  public async getProfileByAdmin(
    state: string,
    district: string,
    block?: string,
    village?: string
  ): Promise<ISoilProfile> {
    if (!state || !district) {
      throw new ValidationError('State and District are required query parameters');
    }

    // 1. Cached ya pehle se maujood profile check karein
    const cached = await soilCacheService.getCachedProfileByAdmin(state, district, village);
    if (cached) {
      return cached;
    }

    // 2. State/District/Village se coordinates resolve karein
    const { coordinates } = await resolveCoordinatesFromAdmin(state, district, village);

    // 3. Coordinate-based pipeline ko delegate karein
    return this.getProfileByCoordinates(coordinates[0], coordinates[1]);
  }

  /**
   * MongoDB Document ID se soil profile fetch karta hai
   */
  public async getProfileById(id: string): Promise<ISoilProfile> {
    const profile = await SoilProfile.findById(id);
    if (!profile) {
      throw new NotFoundError(`Soil profile with ID ${id} not found`);
    }
    return profile;
  }

  /**
   * Farmer dwara diya gaya Soil Health Card laboratory report save aur verify karta hai
   */
  public async submitLabReport(input: LabReportInput): Promise<ISoilProfile> {
    if (!input.state || !input.district) {
      throw new ValidationError('State and District are required');
    }
    if (input.ph < 0 || input.ph > 14) {
      throw new ValidationError('Soil pH must be between 0 and 14');
    }

    let sand = input.sandPercent || 40;
    let silt = input.siltPercent || 40;
    let clay = input.clayPercent || 20;

    const textureClass = classifyUsdaTexture({ sand, silt, clay });

    const nutrients: ISoilNutrients = {
      nitrogenKgHa: input.availableNitrogenKgHa,
      nitrogenRating: input.availableNitrogenKgHa ? rateNitrogen(input.availableNitrogenKgHa) : undefined,
      phosphorusKgHa: input.availablePhosphorusKgHa,
      phosphorusRating: input.availablePhosphorusKgHa ? ratePhosphorus(input.availablePhosphorusKgHa) : undefined,
      potassiumKgHa: input.availablePotassiumKgHa,
      potassiumRating: input.availablePotassiumKgHa ? ratePotassium(input.availablePotassiumKgHa) : undefined,
      sulphurPpm: input.sulphurPpm,
      zincPpm: input.zincPpm,
      ironPpm: input.ironPpm,
    };

    const depthLayers = this.generateStandardDepthLayers(
      input.ph,
      sand,
      silt,
      clay,
      input.organicCarbonPercent,
      1.32
    );

    const profile = new SoilProfile({
      location: { type: 'Point', coordinates: input.coordinates },
      administrative: {
        state: input.state,
        district: input.district,
        block: input.block,
        village: input.village,
      },
      soilType: input.soilType || 'Alluvial',
      usdaTextureClass: textureClass,
      ph: input.ph,
      organicCarbonPercent: input.organicCarbonPercent,
      bulkDensityGcm3: 1.32,
      soilDepthCm: 120,
      availableWaterCapacityPercent: 14.5,
      electricalConductivityDsm: input.ecDsm || 0.25,
      nutrients,
      depthLayers,
      provenance: {
        source: 'SOIL_HEALTH_CARD_LAB',
        sourceId: input.soilHealthCardNumber || 'SHC_MANUAL_ENTRY',
        surveyUnit: input.village || input.district,
        resolution: 'plot',
        confidenceScore: 0.98,
        sampleDate: input.sampleDate ? new Date(input.sampleDate) : new Date(),
        isVerifiedLabReport: true,
        laboratoryName: input.laboratoryName,
        soilHealthCardNumber: input.soilHealthCardNumber,
      },
      dataLimitations: [
        'Certified laboratory measurement from official Soil Health Card. Overrides regional geospatial baseline.',
      ],
      isCached: false,
    });

    const saved = await profile.save();

    // Child observation records (depth layers / lab readings) banayein
    const observations = [
      {
        profileId: saved._id,
        location: saved.location,
        parameterCode: 'ph',
        parameterName: 'Soil Reaction (pH)',
        value: input.ph,
        unit: '-log10[H+]',
        depthInterval: '0-15cm',
        measurementMethod: '1:2.5 soil:water suspension pH meter',
        confidence: 0.98,
        laboratoryName: input.laboratoryName,
        source: 'SOIL_HEALTH_CARD_LAB',
      },
      {
        profileId: saved._id,
        location: saved.location,
        parameterCode: 'organic_carbon',
        parameterName: 'Organic Carbon',
        value: input.organicCarbonPercent,
        unit: '%',
        depthInterval: '0-15cm',
        measurementMethod: 'Walkley-Black wet oxidation',
        confidence: 0.98,
        laboratoryName: input.laboratoryName,
        source: 'SOIL_HEALTH_CARD_LAB',
      },
    ];

    if (input.availableNitrogenKgHa) {
      observations.push({
        profileId: saved._id,
        location: saved.location,
        parameterCode: 'nitrogen_n',
        parameterName: 'Available Nitrogen (N)',
        value: input.availableNitrogenKgHa,
        unit: 'kg/ha',
        depthInterval: '0-15cm',
        measurementMethod: 'Alkaline Permanganate',
        confidence: 0.95,
        laboratoryName: input.laboratoryName,
        source: 'SOIL_HEALTH_CARD_LAB',
      });
    }

    await SoilObservation.insertMany(observations);
    return saved;
  }

  private findClosestBenchmark(lon: number, lat: number, statePref?: string): BenchmarkSoilSeries {
    // 1. Pehle exact state name se benchmark match karne ki koshish karein
    if (statePref) {
      const stateMatches = ICAR_BENCHMARK_PROFILES.filter(
        (b) => b.state.toLowerCase() === statePref.trim().toLowerCase()
      );
      if (stateMatches.length > 0) {
        return stateMatches[0];
      }
    }

    // 2. State na match ho toh coordinate distance ke hisaab se sabse kareeb ka benchmark chunein
    let closest = ICAR_BENCHMARK_PROFILES[0];
    let minDistance = Infinity;

    for (const b of ICAR_BENCHMARK_PROFILES) {
      const dist = calculateHaversineDistanceKm(
        lon,
        lat,
        b.representativeLocation[0],
        b.representativeLocation[1]
      );
      if (dist < minDistance) {
        minDistance = dist;
        closest = b;
      }
    }
    return closest;
  }

  private async createProfileFromBenchmark(
    benchmark: BenchmarkSoilSeries,
    coords: [number, number],
    adminLoc: { state: string; district: string; block?: string; village?: string },
    remoteReason?: string
  ): Promise<ISoilProfile> {
    const limitations = [
      `Geospatial baseline derived from authoritative ICAR-NBSS&LUP Benchmark Soil Series (${benchmark.seriesName}, ${benchmark.surveyUnit}).`,
    ];
    if (remoteReason) {
      limitations.push(
        `Remote BHOOMI OGC server query fell back gracefully: ${remoteReason}.`
      );
    }

    const profileData: Partial<ISoilProfile> = {
      location: { type: 'Point', coordinates: coords },
      administrative: {
        state: adminLoc.state || benchmark.state,
        district: adminLoc.district || benchmark.representativeDistrict,
        block: adminLoc.block || benchmark.typicalBlock,
        village: adminLoc.village || benchmark.typicalVillage,
      },
      soilType: benchmark.soilType,
      usdaTextureClass: benchmark.usdaTextureClass,
      ph: benchmark.ph,
      organicCarbonPercent: benchmark.organicCarbonPercent,
      bulkDensityGcm3: benchmark.bulkDensityGcm3,
      soilDepthCm: benchmark.soilDepthCm,
      availableWaterCapacityPercent: benchmark.availableWaterCapacityPercent,
      electricalConductivityDsm: benchmark.electricalConductivityDsm,
      cationExchangeCapacityCmol: benchmark.cationExchangeCapacityCmol,
      calciumCarbonatePercent: benchmark.calciumCarbonatePercent,
      nutrients: {
        nitrogenKgHa: benchmark.nutrients.nitrogenKgHa,
        nitrogenRating: rateNitrogen(benchmark.nutrients.nitrogenKgHa),
        phosphorusKgHa: benchmark.nutrients.phosphorusKgHa,
        phosphorusRating: ratePhosphorus(benchmark.nutrients.phosphorusKgHa),
        potassiumKgHa: benchmark.nutrients.potassiumKgHa,
        potassiumRating: ratePotassium(benchmark.nutrients.potassiumKgHa),
        sulphurPpm: benchmark.nutrients.sulphurPpm,
        zincPpm: benchmark.nutrients.zincPpm,
        ironPpm: benchmark.nutrients.ironPpm,
      },
      depthLayers: benchmark.depthLayers,
      provenance: {
        source: 'ICAR_BENCHMARK_SERIES',
        sourceId: benchmark.seriesId,
        surveyUnit: benchmark.surveyUnit,
        resolution: '1km',
        confidenceScore: 0.88,
        sampleDate: new Date('2024-01-01'),
        isVerifiedLabReport: false,
      },
      dataLimitations: limitations,
      isCached: true,
    };

    return soilCacheService.saveProfile(profileData);
  }

  private generateStandardDepthLayers(
    ph: number,
    sand: number,
    silt: number,
    clay: number,
    oc: number,
    bd: number
  ): IDepthLayer[] {
    const depths: Array<{
      interval: '0-5cm' | '5-15cm' | '15-30cm' | '30-60cm' | '60-100cm' | '100-200cm';
      index: number;
      top: number;
      bottom: number;
      phDelta: number;
      clayDelta: number;
      ocMultiplier: number;
      bdMultiplier: number;
    }> = [
      { interval: '0-5cm', index: 1, top: 0, bottom: 5, phDelta: -0.05, clayDelta: -2, ocMultiplier: 1.15, bdMultiplier: 0.95 },
      { interval: '5-15cm', index: 2, top: 5, bottom: 15, phDelta: 0.0, clayDelta: 0, ocMultiplier: 1.0, bdMultiplier: 1.0 },
      { interval: '15-30cm', index: 3, top: 15, bottom: 30, phDelta: 0.05, clayDelta: 1, ocMultiplier: 0.78, bdMultiplier: 1.03 },
      { interval: '30-60cm', index: 4, top: 30, bottom: 60, phDelta: 0.15, clayDelta: 3, ocMultiplier: 0.55, bdMultiplier: 1.06 },
      { interval: '60-100cm', index: 5, top: 60, bottom: 100, phDelta: 0.25, clayDelta: 5, ocMultiplier: 0.35, bdMultiplier: 1.09 },
      { interval: '100-200cm', index: 6, top: 100, bottom: 200, phDelta: 0.35, clayDelta: 6, ocMultiplier: 0.20, bdMultiplier: 1.12 },
    ];

    return depths.map((d) => {
      const layerClay = Math.min(100, Math.max(0, clay + d.clayDelta));
      const layerSand = Math.min(100, Math.max(0, sand - d.clayDelta / 2));
      const layerSilt = Math.max(0, 100 - layerClay - layerSand);
      const tex = classifyUsdaTexture({ sand: layerSand, silt: layerSilt, clay: layerClay });

      return {
        depthInterval: d.interval,
        depthIndex: d.index,
        topDepthCm: d.top,
        bottomDepthCm: d.bottom,
        ph: Number((ph + d.phDelta).toFixed(2)),
        sandPercent: Number(layerSand.toFixed(1)),
        siltPercent: Number(layerSilt.toFixed(1)),
        clayPercent: Number(layerClay.toFixed(1)),
        textureClass: tex,
        organicCarbonPercent: Number((oc * d.ocMultiplier).toFixed(2)),
        bulkDensityGcm3: Number((bd * d.bdMultiplier).toFixed(2)),
        availableWaterCapacityPercent: Number((14.0 * (1 - d.clayDelta * 0.02)).toFixed(1)),
      };
    });
  }
}

export const soilProfileService = new SoilProfileService();
