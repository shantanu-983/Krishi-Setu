/**
 * Soil Data Coverage, Sources & Parameters Directory Service
 * Yeh service official soil data sources, state-wise coverage summary aur
 * supported soil parameters catalog provide karti hai.
 */

import { SoilDataSource, ISoilDataSource } from '../../models/SoilDataSource';
import { SoilDataCoverage, ISoilDataCoverage } from '../../models/SoilDataCoverage';
import { ICAR_BENCHMARK_PROFILES } from './icar-baselines';

export interface SoilParameterDefinition {
  code: string;
  name: string;
  unit: string;
  description: string;
  validRange: string;
  depthSupport: boolean;
  standardMethod: string;
}

export const SOIL_PARAMETERS_CATALOG: SoilParameterDefinition[] = [
  {
    code: 'ph',
    name: 'Soil Reaction (pH)',
    unit: '-log10[H+]',
    description: 'Degree of soil acidity or alkalinity in 1:2.5 soil:water suspension',
    validRange: '3.0 - 11.0',
    depthSupport: true,
    standardMethod: 'ISO 10390 / Potentiometric glass electrode pH meter',
  },
  {
    code: 'sand_fraction',
    name: 'Sand Particle Fraction (0.05 - 2.0 mm)',
    unit: '%',
    description: 'Coarse mineral particle proportion by weight',
    validRange: '0.0 - 100.0%',
    depthSupport: true,
    standardMethod: 'International Pipette / Bouyoucos Hydrometer',
  },
  {
    code: 'silt_fraction',
    name: 'Silt Particle Fraction (0.002 - 0.05 mm)',
    unit: '%',
    description: 'Medium mineral particle proportion by weight',
    validRange: '0.0 - 100.0%',
    depthSupport: true,
    standardMethod: 'International Pipette / Bouyoucos Hydrometer',
  },
  {
    code: 'clay_fraction',
    name: 'Clay Particle Fraction (< 0.002 mm)',
    unit: '%',
    description: 'Fine colloidal mineral particle proportion by weight',
    validRange: '0.0 - 100.0%',
    depthSupport: true,
    standardMethod: 'International Pipette / Bouyoucos Hydrometer',
  },
  {
    code: 'texture_class',
    name: 'USDA Texture Class',
    unit: 'Category',
    description: 'Textural classification derived from Sand, Silt, and Clay percentages',
    validRange: '12 Standard USDA Classes',
    depthSupport: true,
    standardMethod: 'USDA Soil Texture Triangle Classification',
  },
  {
    code: 'organic_carbon',
    name: 'Organic Carbon (OC)',
    unit: '%',
    description: 'Oxidizable organic carbon content of soil',
    validRange: '0.05 - 5.0%',
    depthSupport: true,
    standardMethod: 'Walkley and Black rapid titration method',
  },
  {
    code: 'bulk_density',
    name: 'Bulk Density',
    unit: 'g/cm³',
    description: 'Dry mass of undisturbed soil per unit bulk volume',
    validRange: '0.80 - 2.00 g/cm³',
    depthSupport: true,
    standardMethod: 'Undisturbed core sampler method dried at 105°C',
  },
  {
    code: 'soil_depth',
    name: 'Effective Soil Depth',
    unit: 'cm',
    description: 'Depth to hardpan, bedrock, or severe root-restricting layer',
    validRange: '5 - 250 cm',
    depthSupport: false,
    standardMethod: 'Profile excavation / auger boring',
  },
  {
    code: 'awc',
    name: 'Available Water Capacity (AWC)',
    unit: '% (v/v)',
    description: 'Volumetric water capacity available for plant uptake (FC - PWP)',
    validRange: '2.0 - 25.0%',
    depthSupport: true,
    standardMethod: 'Pressure plate extraction at -33 kPa and -1500 kPa',
  },
  {
    code: 'nitrogen_n',
    name: 'Available Nitrogen (N)',
    unit: 'kg/ha',
    description: 'Mineralizable nitrogen readily absorbable by crop roots',
    validRange: '20 - 800 kg/ha',
    depthSupport: false,
    standardMethod: 'Alkaline permanganate distillation (Subbiah & Asija 1956)',
  },
  {
    code: 'phosphorus_p',
    name: 'Available Phosphorus (P)',
    unit: 'kg/ha',
    description: 'Plant-available phosphorus extracted in bicarbonate or acid solution',
    validRange: '1 - 120 kg/ha',
    depthSupport: false,
    standardMethod: "Olsen's 0.5M NaHCO3 (pH 8.5) / Bray's No. 1",
  },
  {
    code: 'potassium_k',
    name: 'Available Potassium (K)',
    unit: 'kg/ha',
    description: 'Exchangeable and water-soluble potassium',
    validRange: '20 - 900 kg/ha',
    depthSupport: false,
    standardMethod: '1N Neutral Ammonium Acetate flame photometry',
  },
  {
    code: 'ec',
    name: 'Electrical Conductivity (EC)',
    unit: 'dS/m',
    description: 'Indicator of total soluble salt concentration at 25°C',
    validRange: '0.01 - 25.0 dS/m',
    depthSupport: false,
    standardMethod: '1:2.5 soil:water suspension conductivity meter',
  },
];

export class SoilCoverageService {
  /**
   * Sabhi official soil data sources (ICAR-NBSS&LUP, BHOOMI, Soil Health Card) ki list return karta hai
   */
  public async getDataSources(): Promise<ISoilDataSource[]> {
    let sources = await SoilDataSource.find().lean();
    if (sources.length === 0) {
      // Default official soil data sources seed karein agar DB khali ho
      await SoilDataSource.create([
        {
          sourceCode: 'BHOOMI_INSG',
          name: 'ICAR-NBSS&LUP Indian National Soil Grid (INSG)',
          governingBody: 'ICAR - National Bureau of Soil Survey and Land Use Planning',
          portalUrl: 'https://bhoomigeoportal-nbsslup.in/IndianNationalSoilGrid/',
          serviceType: 'OGC_WMS',
          active: true,
          license: 'Government Open Data License - India (GODL)',
          coverageScope: 'NATIONAL',
          contactEmail: 'director.nbsslup@icar.gov.in',
          description:
            'Continuous 1km and 30m digital soil property rasters across 6 standard GlobalSoilMap depth intervals (0-5, 5-15, 15-30, 30-60, 60-100, 100-200 cm).',
          lastSyncTimestamp: new Date(),
        },
        {
          sourceCode: 'ICAR_BENCHMARK',
          name: 'ICAR-NBSS&LUP Benchmark Soil Series & LRI Baselines',
          governingBody: 'ICAR - NBSS&LUP',
          portalUrl: 'https://bhoomigeoportal-nbsslup.in/',
          serviceType: 'LOCAL_BENCHMARK',
          active: true,
          license: 'Government of India Agricultural DPI',
          coverageScope: 'NATIONAL',
          contactEmail: 'itcell.nbsslup@icar.gov.in',
          description:
            'Authoritative ground-truth soil benchmark series covering 60 Agro-Ecological Sub-Regions (AESR) across all 28 states and 8 union territories.',
          lastSyncTimestamp: new Date(),
        },
        {
          sourceCode: 'SHC_DACFW',
          name: 'Soil Health Card Scheme',
          governingBody: 'Department of Agriculture & Farmers Welfare, Ministry of Agriculture',
          portalUrl: 'https://soilhealth.dac.gov.in/',
          serviceType: 'LAB_MANUAL',
          active: true,
          license: 'Farmer Personal Soil Health Record',
          coverageScope: 'NATIONAL',
          contactEmail: 'soilhealthcard.support@krishitantra.com',
          description:
            'Plot-level certified laboratory test results for 12 macro, secondary and micronutrients.',
          lastSyncTimestamp: new Date(),
        },
        {
          sourceCode: 'BHUVAN_NRSC',
          name: 'ISRO / NRSC Bhuvan Spatial Services',
          governingBody: 'National Remote Sensing Centre (NRSC), ISRO',
          portalUrl: 'https://bhuvan-vec1.nrsc.gov.in/bhuvan/ows',
          serviceType: 'OGC_WMS',
          active: true,
          license: 'ISRO Open Geospatial Data Sharing Policy',
          coverageScope: 'NATIONAL',
          contactEmail: 'bhuvan@nrsc.gov.in',
          description:
            'Land Use/Land Cover (LULC 1:50k), Geomorphology, and Wasteland spatial layers.',
          lastSyncTimestamp: new Date(),
        },
      ]);
      sources = await SoilDataSource.find().lean();
    }
    return sources;
  }

  /**
   * Sabhi Indian states mein soil data coverage summary (benchmarks + cached profiles) return karta hai
   */
  public async getCoverageSummary(stateFilter?: string): Promise<{
    nationalSummary: {
      totalStatesCovered: number;
      standardDepthIntervals: number;
      spatialResolutions: string[];
      nationalGridResolution: string;
      sourcesCount: number;
    };
    states: Array<{
      state: string;
      coverageLevel: string;
      resolution: string;
      dominantSoilType: string;
      benchmarkSeriesAvailable: number;
      depthLayersSupported: boolean;
    }>;
  }> {
    const statesMap = new Map<string, any>();

    // ICAR benchmark registry se state-wise counts aggregate karein
    for (const b of ICAR_BENCHMARK_PROFILES) {
      if (!statesMap.has(b.state)) {
        statesMap.set(b.state, {
          state: b.state,
          coverageLevel: 'HIGH',
          resolution: '1km INSG / 1:50k LRI',
          dominantSoilType: b.soilType,
          benchmarkSeriesAvailable: 1,
          depthLayersSupported: true,
        });
      } else {
        const item = statesMap.get(b.state);
        item.benchmarkSeriesAvailable += 1;
      }
    }

    let statesList = Array.from(statesMap.values());
    if (stateFilter) {
      statesList = statesList.filter(
        (s) => s.state.toLowerCase() === stateFilter.trim().toLowerCase()
      );
    }

    return {
      nationalSummary: {
        totalStatesCovered: 36, // All 28 States + 8 UTs
        standardDepthIntervals: 6, // 0-5, 5-15, 15-30, 30-60, 60-100, 100-200 cm
        spatialResolutions: ['1km (INSG National)', '250m (AESR)', '90m (DEM)', '30m (LRI)'],
        nationalGridResolution: '1km x 1km',
        sourcesCount: 4,
      },
      states: statesList,
    };
  }

  /**
   * Supported soil parameters aur unki units ka catalog return karta hai
   */
  public getParametersCatalog(): SoilParameterDefinition[] {
    return SOIL_PARAMETERS_CATALOG;
  }
}

export const soilCoverageService = new SoilCoverageService();
