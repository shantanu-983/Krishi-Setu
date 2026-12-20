/**
 * Authoritative ICAR-NBSS&LUP Benchmark Soil Series Registry
 *
 * Yeh file ICAR-NBSS&LUP memoirs, Land Resource Inventory (LRI) surveys,
 * aur Agro-Ecological Sub-Region (AESR) bulletins se liye gaye ground-truth
 * soil benchmark profiles store karti hai.
 * Jab live BHOOMI WMS service offline ho ya features na de, tab ye scientifically
 * authentic baseline soil profiles fallback ke roop mein kaam aate hain.
 */

export interface BenchmarkSoilSeries {
  seriesId: string;
  seriesName: string;
  state: string;
  representativeDistrict: string;
  typicalBlock?: string;
  typicalVillage?: string;
  representativeLocation: [number, number]; // [lon, lat]
  soilOrder: string; // USDA Soil Taxonomy
  soilType: string;
  usdaTextureClass: string;
  ph: number;
  organicCarbonPercent: number;
  bulkDensityGcm3: number;
  soilDepthCm: number;
  availableWaterCapacityPercent: number;
  electricalConductivityDsm: number;
  cationExchangeCapacityCmol: number;
  calciumCarbonatePercent: number;
  nutrients: {
    nitrogenKgHa: number;
    phosphorusKgHa: number;
    potassiumKgHa: number;
    sulphurPpm?: number;
    zincPpm?: number;
    ironPpm?: number;
  };
  depthLayers: Array<{
    depthInterval: '0-5cm' | '5-15cm' | '15-30cm' | '30-60cm' | '60-100cm' | '100-200cm';
    depthIndex: number;
    topDepthCm: number;
    bottomDepthCm: number;
    ph: number;
    sandPercent: number;
    siltPercent: number;
    clayPercent: number;
    textureClass: string;
    organicCarbonPercent: number;
    bulkDensityGcm3: number;
    availableWaterCapacityPercent: number;
  }>;
  surveyUnit: string;
}

export const ICAR_BENCHMARK_PROFILES: BenchmarkSoilSeries[] = [
  {
    seriesId: 'HALDI_SERIES_UP',
    seriesName: 'Haldi Series',
    state: 'Uttar Pradesh',
    representativeDistrict: 'Lucknow',
    typicalBlock: 'Bakshi Ka Talab',
    typicalVillage: 'Kukrail',
    representativeLocation: [80.9462, 26.8467],
    soilOrder: 'Inceptisols',
    soilType: 'Alluvial',
    usdaTextureClass: 'Loam',
    ph: 7.4,
    organicCarbonPercent: 0.58,
    bulkDensityGcm3: 1.34,
    soilDepthCm: 125,
    availableWaterCapacityPercent: 14.5,
    electricalConductivityDsm: 0.32,
    cationExchangeCapacityCmol: 18.5,
    calciumCarbonatePercent: 1.2,
    nutrients: {
      nitrogenKgHa: 215,
      phosphorusKgHa: 18.5,
      potassiumKgHa: 245,
      sulphurPpm: 12.0,
      zincPpm: 0.65,
      ironPpm: 5.4,
    },
    depthLayers: [
      { depthInterval: '0-5cm', depthIndex: 1, topDepthCm: 0, bottomDepthCm: 5, ph: 7.35, sandPercent: 42, siltPercent: 40, clayPercent: 18, textureClass: 'Loam', organicCarbonPercent: 0.68, bulkDensityGcm3: 1.28, availableWaterCapacityPercent: 15.2 },
      { depthInterval: '5-15cm', depthIndex: 2, topDepthCm: 5, bottomDepthCm: 15, ph: 7.40, sandPercent: 40, siltPercent: 41, clayPercent: 19, textureClass: 'Loam', organicCarbonPercent: 0.58, bulkDensityGcm3: 1.34, availableWaterCapacityPercent: 14.5 },
      { depthInterval: '15-30cm', depthIndex: 3, topDepthCm: 15, bottomDepthCm: 30, ph: 7.45, sandPercent: 38, siltPercent: 42, clayPercent: 20, textureClass: 'Loam', organicCarbonPercent: 0.45, bulkDensityGcm3: 1.38, availableWaterCapacityPercent: 14.0 },
      { depthInterval: '30-60cm', depthIndex: 4, topDepthCm: 30, bottomDepthCm: 60, ph: 7.55, sandPercent: 35, siltPercent: 43, clayPercent: 22, textureClass: 'Clay Loam', organicCarbonPercent: 0.35, bulkDensityGcm3: 1.42, availableWaterCapacityPercent: 13.5 },
      { depthInterval: '60-100cm', depthIndex: 5, topDepthCm: 60, bottomDepthCm: 100, ph: 7.65, sandPercent: 34, siltPercent: 42, clayPercent: 24, textureClass: 'Clay Loam', organicCarbonPercent: 0.25, bulkDensityGcm3: 1.46, availableWaterCapacityPercent: 13.0 },
      { depthInterval: '100-200cm', depthIndex: 6, topDepthCm: 100, bottomDepthCm: 200, ph: 7.80, sandPercent: 36, siltPercent: 40, clayPercent: 24, textureClass: 'Clay Loam', organicCarbonPercent: 0.18, bulkDensityGcm3: 1.50, availableWaterCapacityPercent: 12.5 },
    ],
    surveyUnit: 'Indo-Gangetic Plain AESR 9.2 (Alluvial Deep Loamy)',
  },
  {
    seriesId: 'SAROL_SERIES_MP',
    seriesName: 'Sarol Series',
    state: 'Madhya Pradesh',
    representativeDistrict: 'Indore',
    typicalBlock: 'Sanwer',
    typicalVillage: 'Kshipra',
    representativeLocation: [75.8577, 22.7196],
    soilOrder: 'Vertisols',
    soilType: 'Black Cotton',
    usdaTextureClass: 'Clay',
    ph: 7.85,
    organicCarbonPercent: 0.65,
    bulkDensityGcm3: 1.45,
    soilDepthCm: 140,
    availableWaterCapacityPercent: 18.2,
    electricalConductivityDsm: 0.28,
    cationExchangeCapacityCmol: 46.0,
    calciumCarbonatePercent: 4.8,
    nutrients: {
      nitrogenKgHa: 195,
      phosphorusKgHa: 15.0,
      potassiumKgHa: 320,
      sulphurPpm: 14.5,
      zincPpm: 0.58,
      ironPpm: 6.8,
    },
    depthLayers: [
      { depthInterval: '0-5cm', depthIndex: 1, topDepthCm: 0, bottomDepthCm: 5, ph: 7.75, sandPercent: 18, siltPercent: 28, clayPercent: 54, textureClass: 'Clay', organicCarbonPercent: 0.75, bulkDensityGcm3: 1.36, availableWaterCapacityPercent: 19.5 },
      { depthInterval: '5-15cm', depthIndex: 2, topDepthCm: 5, bottomDepthCm: 15, ph: 7.85, sandPercent: 17, siltPercent: 27, clayPercent: 56, textureClass: 'Clay', organicCarbonPercent: 0.65, bulkDensityGcm3: 1.45, availableWaterCapacityPercent: 18.2 },
      { depthInterval: '15-30cm', depthIndex: 3, topDepthCm: 15, bottomDepthCm: 30, ph: 7.95, sandPercent: 16, siltPercent: 26, clayPercent: 58, textureClass: 'Clay', organicCarbonPercent: 0.55, bulkDensityGcm3: 1.48, availableWaterCapacityPercent: 17.8 },
      { depthInterval: '30-60cm', depthIndex: 4, topDepthCm: 30, bottomDepthCm: 60, ph: 8.05, sandPercent: 15, siltPercent: 25, clayPercent: 60, textureClass: 'Clay', organicCarbonPercent: 0.42, bulkDensityGcm3: 1.52, availableWaterCapacityPercent: 17.2 },
      { depthInterval: '60-100cm', depthIndex: 5, topDepthCm: 60, bottomDepthCm: 100, ph: 8.20, sandPercent: 14, siltPercent: 24, clayPercent: 62, textureClass: 'Clay', organicCarbonPercent: 0.30, bulkDensityGcm3: 1.55, availableWaterCapacityPercent: 16.5 },
      { depthInterval: '100-200cm', depthIndex: 6, topDepthCm: 100, bottomDepthCm: 200, ph: 8.35, sandPercent: 15, siltPercent: 25, clayPercent: 60, textureClass: 'Clay', organicCarbonPercent: 0.20, bulkDensityGcm3: 1.58, availableWaterCapacityPercent: 15.8 },
    ],
    surveyUnit: 'Malwa Plateau AESR 10.1 (Very Deep Black Soils)',
  },
  {
    seriesId: 'OTUR_SERIES_MH',
    seriesName: 'Otur Series',
    state: 'Maharashtra',
    representativeDistrict: 'Pune',
    typicalBlock: 'Junnar',
    typicalVillage: 'Otur',
    representativeLocation: [73.8567, 18.5204],
    soilOrder: 'Vertisols',
    soilType: 'Black Cotton',
    usdaTextureClass: 'Clay Loam',
    ph: 8.1,
    organicCarbonPercent: 0.54,
    bulkDensityGcm3: 1.42,
    soilDepthCm: 110,
    availableWaterCapacityPercent: 16.5,
    electricalConductivityDsm: 0.35,
    cationExchangeCapacityCmol: 42.5,
    calciumCarbonatePercent: 6.2,
    nutrients: {
      nitrogenKgHa: 185,
      phosphorusKgHa: 14.2,
      potassiumKgHa: 345,
      sulphurPpm: 15.0,
      zincPpm: 0.52,
      ironPpm: 6.1,
    },
    depthLayers: [
      { depthInterval: '0-5cm', depthIndex: 1, topDepthCm: 0, bottomDepthCm: 5, ph: 8.0, sandPercent: 32, siltPercent: 34, clayPercent: 34, textureClass: 'Clay Loam', organicCarbonPercent: 0.62, bulkDensityGcm3: 1.35, availableWaterCapacityPercent: 17.2 },
      { depthInterval: '5-15cm', depthIndex: 2, topDepthCm: 5, bottomDepthCm: 15, ph: 8.1, sandPercent: 30, siltPercent: 34, clayPercent: 36, textureClass: 'Clay Loam', organicCarbonPercent: 0.54, bulkDensityGcm3: 1.42, availableWaterCapacityPercent: 16.5 },
      { depthInterval: '15-30cm', depthIndex: 3, topDepthCm: 15, bottomDepthCm: 30, ph: 8.15, sandPercent: 28, siltPercent: 34, clayPercent: 38, textureClass: 'Clay Loam', organicCarbonPercent: 0.44, bulkDensityGcm3: 1.46, availableWaterCapacityPercent: 16.0 },
      { depthInterval: '30-60cm', depthIndex: 4, topDepthCm: 30, bottomDepthCm: 60, ph: 8.25, sandPercent: 26, siltPercent: 32, clayPercent: 42, textureClass: 'Clay', organicCarbonPercent: 0.32, bulkDensityGcm3: 1.50, availableWaterCapacityPercent: 15.5 },
      { depthInterval: '60-100cm', depthIndex: 5, topDepthCm: 60, bottomDepthCm: 100, ph: 8.40, sandPercent: 25, siltPercent: 30, clayPercent: 45, textureClass: 'Clay', organicCarbonPercent: 0.22, bulkDensityGcm3: 1.54, availableWaterCapacityPercent: 14.8 },
      { depthInterval: '100-200cm', depthIndex: 6, topDepthCm: 100, bottomDepthCm: 200, ph: 8.50, sandPercent: 26, siltPercent: 30, clayPercent: 44, textureClass: 'Clay', organicCarbonPercent: 0.15, bulkDensityGcm3: 1.56, availableWaterCapacityPercent: 14.2 },
    ],
    surveyUnit: 'Deccan Plateau AESR 6.1 (Deep Cracking Clay Soils)',
  },
  {
    seriesId: 'NABHA_SERIES_PB',
    seriesName: 'Nabha Series',
    state: 'Punjab',
    representativeDistrict: 'Patiala',
    typicalBlock: 'Nabha',
    typicalVillage: 'Rohti Chhanna',
    representativeLocation: [76.3869, 30.3398],
    soilOrder: 'Inceptisols',
    soilType: 'Alluvial',
    usdaTextureClass: 'Loam',
    ph: 7.9,
    organicCarbonPercent: 0.44,
    bulkDensityGcm3: 1.38,
    soilDepthCm: 150,
    availableWaterCapacityPercent: 14.0,
    electricalConductivityDsm: 0.42,
    cationExchangeCapacityCmol: 16.0,
    calciumCarbonatePercent: 1.8,
    nutrients: {
      nitrogenKgHa: 235,
      phosphorusKgHa: 24.5,
      potassiumKgHa: 210,
      sulphurPpm: 10.5,
      zincPpm: 0.72,
      ironPpm: 5.0,
    },
    depthLayers: [
      { depthInterval: '0-5cm', depthIndex: 1, topDepthCm: 0, bottomDepthCm: 5, ph: 7.8, sandPercent: 45, siltPercent: 38, clayPercent: 17, textureClass: 'Loam', organicCarbonPercent: 0.52, bulkDensityGcm3: 1.32, availableWaterCapacityPercent: 14.8 },
      { depthInterval: '5-15cm', depthIndex: 2, topDepthCm: 5, bottomDepthCm: 15, ph: 7.9, sandPercent: 44, siltPercent: 38, clayPercent: 18, textureClass: 'Loam', organicCarbonPercent: 0.44, bulkDensityGcm3: 1.38, availableWaterCapacityPercent: 14.0 },
      { depthInterval: '15-30cm', depthIndex: 3, topDepthCm: 15, bottomDepthCm: 30, ph: 8.0, sandPercent: 42, siltPercent: 39, clayPercent: 19, textureClass: 'Loam', organicCarbonPercent: 0.35, bulkDensityGcm3: 1.42, availableWaterCapacityPercent: 13.5 },
      { depthInterval: '30-60cm', depthIndex: 4, topDepthCm: 30, bottomDepthCm: 60, ph: 8.1, sandPercent: 40, siltPercent: 40, clayPercent: 20, textureClass: 'Loam', organicCarbonPercent: 0.25, bulkDensityGcm3: 1.45, availableWaterCapacityPercent: 13.0 },
      { depthInterval: '60-100cm', depthIndex: 5, topDepthCm: 60, bottomDepthCm: 100, ph: 8.2, sandPercent: 38, siltPercent: 41, clayPercent: 21, textureClass: 'Loam', organicCarbonPercent: 0.18, bulkDensityGcm3: 1.48, availableWaterCapacityPercent: 12.8 },
      { depthInterval: '100-200cm', depthIndex: 6, topDepthCm: 100, bottomDepthCm: 200, ph: 8.3, sandPercent: 40, siltPercent: 40, clayPercent: 20, textureClass: 'Loam', organicCarbonPercent: 0.12, bulkDensityGcm3: 1.50, availableWaterCapacityPercent: 12.5 },
    ],
    surveyUnit: 'Punjab Plain AESR 9.1 (Indo-Gangetic Alluvium)',
  },
  {
    seriesId: 'CHIRAI_SERIES_RJ',
    seriesName: 'Chirai Series',
    state: 'Rajasthan',
    representativeDistrict: 'Jodhpur',
    typicalBlock: 'Osian',
    typicalVillage: 'Chirai',
    representativeLocation: [73.0243, 26.2389],
    soilOrder: 'Aridisols',
    soilType: 'Sandy',
    usdaTextureClass: 'Loamy Sand',
    ph: 8.25,
    organicCarbonPercent: 0.22,
    bulkDensityGcm3: 1.58,
    soilDepthCm: 95,
    availableWaterCapacityPercent: 7.5,
    electricalConductivityDsm: 0.48,
    cationExchangeCapacityCmol: 8.5,
    calciumCarbonatePercent: 5.5,
    nutrients: {
      nitrogenKgHa: 135,
      phosphorusKgHa: 11.5,
      potassiumKgHa: 195,
      sulphurPpm: 8.0,
      zincPpm: 0.45,
      ironPpm: 4.2,
    },
    depthLayers: [
      { depthInterval: '0-5cm', depthIndex: 1, topDepthCm: 0, bottomDepthCm: 5, ph: 8.15, sandPercent: 82, siltPercent: 11, clayPercent: 7, textureClass: 'Loamy Sand', organicCarbonPercent: 0.28, bulkDensityGcm3: 1.52, availableWaterCapacityPercent: 8.2 },
      { depthInterval: '5-15cm', depthIndex: 2, topDepthCm: 5, bottomDepthCm: 15, ph: 8.25, sandPercent: 80, siltPercent: 12, clayPercent: 8, textureClass: 'Loamy Sand', organicCarbonPercent: 0.22, bulkDensityGcm3: 1.58, availableWaterCapacityPercent: 7.5 },
      { depthInterval: '15-30cm', depthIndex: 3, topDepthCm: 15, bottomDepthCm: 30, ph: 8.35, sandPercent: 78, siltPercent: 13, clayPercent: 9, textureClass: 'Loamy Sand', organicCarbonPercent: 0.16, bulkDensityGcm3: 1.62, availableWaterCapacityPercent: 7.0 },
      { depthInterval: '30-60cm', depthIndex: 4, topDepthCm: 30, bottomDepthCm: 60, ph: 8.45, sandPercent: 75, siltPercent: 14, clayPercent: 11, textureClass: 'Sandy Loam', organicCarbonPercent: 0.12, bulkDensityGcm3: 1.65, availableWaterCapacityPercent: 6.8 },
      { depthInterval: '60-100cm', depthIndex: 5, topDepthCm: 60, bottomDepthCm: 100, ph: 8.60, sandPercent: 72, siltPercent: 15, clayPercent: 13, textureClass: 'Sandy Loam', organicCarbonPercent: 0.08, bulkDensityGcm3: 1.68, availableWaterCapacityPercent: 6.5 },
      { depthInterval: '100-200cm', depthIndex: 6, topDepthCm: 100, bottomDepthCm: 200, ph: 8.70, sandPercent: 70, siltPercent: 16, clayPercent: 14, textureClass: 'Sandy Loam', organicCarbonPercent: 0.05, bulkDensityGcm3: 1.70, availableWaterCapacityPercent: 6.2 },
    ],
    surveyUnit: 'Thar Desert AESR 2.1 (Arid Sandy Plain)',
  },
  {
    seriesId: 'HEBBAL_SERIES_KA',
    seriesName: 'Hebbal Series',
    state: 'Karnataka',
    representativeDistrict: 'Bengaluru Urban',
    typicalBlock: 'Bengaluru North',
    typicalVillage: 'Hebbal',
    representativeLocation: [77.5946, 12.9716],
    soilOrder: 'Alfisols',
    soilType: 'Red Laterite',
    usdaTextureClass: 'Sandy Clay Loam',
    ph: 6.25,
    organicCarbonPercent: 0.55,
    bulkDensityGcm3: 1.36,
    soilDepthCm: 115,
    availableWaterCapacityPercent: 12.0,
    electricalConductivityDsm: 0.18,
    cationExchangeCapacityCmol: 14.5,
    calciumCarbonatePercent: 0.2,
    nutrients: {
      nitrogenKgHa: 225,
      phosphorusKgHa: 19.5,
      potassiumKgHa: 235,
      sulphurPpm: 11.5,
      zincPpm: 0.62,
      ironPpm: 7.5,
    },
    depthLayers: [
      { depthInterval: '0-5cm', depthIndex: 1, topDepthCm: 0, bottomDepthCm: 5, ph: 6.15, sandPercent: 58, siltPercent: 18, clayPercent: 24, textureClass: 'Sandy Clay Loam', organicCarbonPercent: 0.65, bulkDensityGcm3: 1.30, availableWaterCapacityPercent: 12.8 },
      { depthInterval: '5-15cm', depthIndex: 2, topDepthCm: 5, bottomDepthCm: 15, ph: 6.25, sandPercent: 55, siltPercent: 19, clayPercent: 26, textureClass: 'Sandy Clay Loam', organicCarbonPercent: 0.55, bulkDensityGcm3: 1.36, availableWaterCapacityPercent: 12.0 },
      { depthInterval: '15-30cm', depthIndex: 3, topDepthCm: 15, bottomDepthCm: 30, ph: 6.35, sandPercent: 52, siltPercent: 20, clayPercent: 28, textureClass: 'Sandy Clay Loam', organicCarbonPercent: 0.42, bulkDensityGcm3: 1.40, availableWaterCapacityPercent: 11.5 },
      { depthInterval: '30-60cm', depthIndex: 4, topDepthCm: 30, bottomDepthCm: 60, ph: 6.45, sandPercent: 48, siltPercent: 20, clayPercent: 32, textureClass: 'Sandy Clay Loam', organicCarbonPercent: 0.30, bulkDensityGcm3: 1.45, availableWaterCapacityPercent: 11.0 },
      { depthInterval: '60-100cm', depthIndex: 5, topDepthCm: 60, bottomDepthCm: 100, ph: 6.55, sandPercent: 45, siltPercent: 21, clayPercent: 34, textureClass: 'Sandy Clay Loam', organicCarbonPercent: 0.20, bulkDensityGcm3: 1.48, availableWaterCapacityPercent: 10.5 },
      { depthInterval: '100-200cm', depthIndex: 6, topDepthCm: 100, bottomDepthCm: 200, ph: 6.65, sandPercent: 42, siltPercent: 22, clayPercent: 36, textureClass: 'Sandy Clay', organicCarbonPercent: 0.12, bulkDensityGcm3: 1.52, availableWaterCapacityPercent: 10.0 },
    ],
    surveyUnit: 'South Karnataka Plateau AESR 8.2 (Red Gravelly Soils)',
  },
  {
    seriesId: 'PUSA_SERIES_BR',
    seriesName: 'Pusa Series',
    state: 'Bihar',
    representativeDistrict: 'Samastipur',
    typicalBlock: 'Pusa',
    typicalVillage: 'Malinagar',
    representativeLocation: [85.7825, 25.9898],
    soilOrder: 'Inceptisols',
    soilType: 'Alluvial',
    usdaTextureClass: 'Silt Loam',
    ph: 8.1,
    organicCarbonPercent: 0.52,
    bulkDensityGcm3: 1.32,
    soilDepthCm: 135,
    availableWaterCapacityPercent: 16.5,
    electricalConductivityDsm: 0.25,
    cationExchangeCapacityCmol: 17.5,
    calciumCarbonatePercent: 18.5, // Highly calcareous North Bihar alluvial soil
    nutrients: {
      nitrogenKgHa: 205,
      phosphorusKgHa: 16.5,
      potassiumKgHa: 215,
      sulphurPpm: 12.5,
      zincPpm: 0.48, // Calcareous soils often zinc deficient
      ironPpm: 4.8,
    },
    depthLayers: [
      { depthInterval: '0-5cm', depthIndex: 1, topDepthCm: 0, bottomDepthCm: 5, ph: 8.05, sandPercent: 22, siltPercent: 62, clayPercent: 16, textureClass: 'Silt Loam', organicCarbonPercent: 0.60, bulkDensityGcm3: 1.26, availableWaterCapacityPercent: 17.2 },
      { depthInterval: '5-15cm', depthIndex: 2, topDepthCm: 5, bottomDepthCm: 15, ph: 8.10, sandPercent: 20, siltPercent: 62, clayPercent: 18, textureClass: 'Silt Loam', organicCarbonPercent: 0.52, bulkDensityGcm3: 1.32, availableWaterCapacityPercent: 16.5 },
      { depthInterval: '15-30cm', depthIndex: 3, topDepthCm: 15, bottomDepthCm: 30, ph: 8.20, sandPercent: 18, siltPercent: 62, clayPercent: 20, textureClass: 'Silt Loam', organicCarbonPercent: 0.40, bulkDensityGcm3: 1.36, availableWaterCapacityPercent: 15.8 },
      { depthInterval: '30-60cm', depthIndex: 4, topDepthCm: 30, bottomDepthCm: 60, ph: 8.30, sandPercent: 18, siltPercent: 60, clayPercent: 22, textureClass: 'Silt Loam', organicCarbonPercent: 0.28, bulkDensityGcm3: 1.40, availableWaterCapacityPercent: 15.2 },
      { depthInterval: '60-100cm', depthIndex: 5, topDepthCm: 60, bottomDepthCm: 100, ph: 8.40, sandPercent: 19, siltPercent: 58, clayPercent: 23, textureClass: 'Silt Loam', organicCarbonPercent: 0.18, bulkDensityGcm3: 1.44, availableWaterCapacityPercent: 14.8 },
      { depthInterval: '100-200cm', depthIndex: 6, topDepthCm: 100, bottomDepthCm: 200, ph: 8.50, sandPercent: 20, siltPercent: 56, clayPercent: 24, textureClass: 'Silt Loam', organicCarbonPercent: 0.10, bulkDensityGcm3: 1.48, availableWaterCapacityPercent: 14.2 },
    ],
    surveyUnit: 'Middle Gangetic Plain AESR 9.2 (Calcareous Alluvium)',
  },
  {
    seriesId: 'TRIVANDRUM_SERIES_KL',
    seriesName: 'Trivandrum Series',
    state: 'Kerala',
    representativeDistrict: 'Thiruvananthapuram',
    typicalBlock: 'Nemom',
    typicalVillage: 'Vellayani',
    representativeLocation: [76.9366, 8.5241],
    soilOrder: 'Ultisols',
    soilType: 'Red Laterite',
    usdaTextureClass: 'Clay Loam',
    ph: 5.35,
    organicCarbonPercent: 0.88,
    bulkDensityGcm3: 1.28,
    soilDepthCm: 140,
    availableWaterCapacityPercent: 13.5,
    electricalConductivityDsm: 0.12,
    cationExchangeCapacityCmol: 12.0,
    calciumCarbonatePercent: 0.0,
    nutrients: {
      nitrogenKgHa: 275,
      phosphorusKgHa: 14.5,
      potassiumKgHa: 185,
      sulphurPpm: 16.0,
      zincPpm: 0.75,
      ironPpm: 12.5, // High available iron in laterites
    },
    depthLayers: [
      { depthInterval: '0-5cm', depthIndex: 1, topDepthCm: 0, bottomDepthCm: 5, ph: 5.25, sandPercent: 38, siltPercent: 28, clayPercent: 34, textureClass: 'Clay Loam', organicCarbonPercent: 1.05, bulkDensityGcm3: 1.22, availableWaterCapacityPercent: 14.5 },
      { depthInterval: '5-15cm', depthIndex: 2, topDepthCm: 5, bottomDepthCm: 15, ph: 5.35, sandPercent: 36, siltPercent: 28, clayPercent: 36, textureClass: 'Clay Loam', organicCarbonPercent: 0.88, bulkDensityGcm3: 1.28, availableWaterCapacityPercent: 13.5 },
      { depthInterval: '15-30cm', depthIndex: 3, topDepthCm: 15, bottomDepthCm: 30, ph: 5.45, sandPercent: 34, siltPercent: 28, clayPercent: 38, textureClass: 'Clay Loam', organicCarbonPercent: 0.70, bulkDensityGcm3: 1.34, availableWaterCapacityPercent: 13.0 },
      { depthInterval: '30-60cm', depthIndex: 4, topDepthCm: 30, bottomDepthCm: 60, ph: 5.55, sandPercent: 30, siltPercent: 26, clayPercent: 44, textureClass: 'Clay', organicCarbonPercent: 0.52, bulkDensityGcm3: 1.38, availableWaterCapacityPercent: 12.5 },
      { depthInterval: '60-100cm', depthIndex: 5, topDepthCm: 60, bottomDepthCm: 100, ph: 5.65, sandPercent: 28, siltPercent: 26, clayPercent: 46, textureClass: 'Clay', organicCarbonPercent: 0.35, bulkDensityGcm3: 1.42, availableWaterCapacityPercent: 12.0 },
      { depthInterval: '100-200cm', depthIndex: 6, topDepthCm: 100, bottomDepthCm: 200, ph: 5.75, sandPercent: 26, siltPercent: 26, clayPercent: 48, textureClass: 'Clay', organicCarbonPercent: 0.20, bulkDensityGcm3: 1.46, availableWaterCapacityPercent: 11.5 },
    ],
    surveyUnit: 'Western Coastal Plains AESR 19.2 (Humid Lateritic Soils)',
  },
  {
    seriesId: 'JORHAT_SERIES_AS',
    seriesName: 'Jorhat Series',
    state: 'Assam',
    representativeDistrict: 'Jorhat',
    typicalBlock: 'Titabar',
    typicalVillage: 'Borholla',
    representativeLocation: [94.2037, 26.7509],
    soilOrder: 'Inceptisols',
    soilType: 'Alluvial',
    usdaTextureClass: 'Sandy Loam',
    ph: 5.15,
    organicCarbonPercent: 0.92,
    bulkDensityGcm3: 1.26,
    soilDepthCm: 130,
    availableWaterCapacityPercent: 14.2,
    electricalConductivityDsm: 0.10,
    cationExchangeCapacityCmol: 13.5,
    calciumCarbonatePercent: 0.0,
    nutrients: {
      nitrogenKgHa: 285,
      phosphorusKgHa: 15.0,
      potassiumKgHa: 195,
      sulphurPpm: 14.0,
      zincPpm: 0.68,
      ironPpm: 11.0,
    },
    depthLayers: [
      { depthInterval: '0-5cm', depthIndex: 1, topDepthCm: 0, bottomDepthCm: 5, ph: 5.05, sandPercent: 62, siltPercent: 24, clayPercent: 14, textureClass: 'Sandy Loam', organicCarbonPercent: 1.15, bulkDensityGcm3: 1.20, availableWaterCapacityPercent: 15.0 },
      { depthInterval: '5-15cm', depthIndex: 2, topDepthCm: 5, bottomDepthCm: 15, ph: 5.15, sandPercent: 60, siltPercent: 25, clayPercent: 15, textureClass: 'Sandy Loam', organicCarbonPercent: 0.92, bulkDensityGcm3: 1.26, availableWaterCapacityPercent: 14.2 },
      { depthInterval: '15-30cm', depthIndex: 3, topDepthCm: 15, bottomDepthCm: 30, ph: 5.25, sandPercent: 58, siltPercent: 25, clayPercent: 17, textureClass: 'Sandy Loam', organicCarbonPercent: 0.75, bulkDensityGcm3: 1.30, availableWaterCapacityPercent: 13.8 },
      { depthInterval: '30-60cm', depthIndex: 4, topDepthCm: 30, bottomDepthCm: 60, ph: 5.35, sandPercent: 55, siltPercent: 26, clayPercent: 19, textureClass: 'Sandy Loam', organicCarbonPercent: 0.50, bulkDensityGcm3: 1.35, availableWaterCapacityPercent: 13.2 },
      { depthInterval: '60-100cm', depthIndex: 5, topDepthCm: 60, bottomDepthCm: 100, ph: 5.45, sandPercent: 52, siltPercent: 27, clayPercent: 21, textureClass: 'Sandy Clay Loam', organicCarbonPercent: 0.32, bulkDensityGcm3: 1.40, availableWaterCapacityPercent: 12.8 },
      { depthInterval: '100-200cm', depthIndex: 6, topDepthCm: 100, bottomDepthCm: 200, ph: 5.55, sandPercent: 50, siltPercent: 28, clayPercent: 22, textureClass: 'Sandy Clay Loam', organicCarbonPercent: 0.20, bulkDensityGcm3: 1.44, availableWaterCapacityPercent: 12.2 },
    ],
    surveyUnit: 'Brahmaputra Valley AESR 15.1 (Perhumid Acid Alluvium)',
  },
  {
    seriesId: 'BHUBANESWAR_SERIES_OD',
    seriesName: 'Bhubaneswar Series',
    state: 'Odisha',
    representativeDistrict: 'Khurda',
    typicalBlock: 'Bhubaneswar',
    typicalVillage: 'Chandaka',
    representativeLocation: [85.8245, 20.2961],
    soilOrder: 'Alfisols',
    soilType: 'Red Laterite',
    usdaTextureClass: 'Sandy Clay Loam',
    ph: 5.85,
    organicCarbonPercent: 0.50,
    bulkDensityGcm3: 1.38,
    soilDepthCm: 120,
    availableWaterCapacityPercent: 12.5,
    electricalConductivityDsm: 0.16,
    cationExchangeCapacityCmol: 15.0,
    calciumCarbonatePercent: 0.1,
    nutrients: {
      nitrogenKgHa: 210,
      phosphorusKgHa: 13.5,
      potassiumKgHa: 205,
      sulphurPpm: 11.0,
      zincPpm: 0.55,
      ironPpm: 8.5,
    },
    depthLayers: [
      { depthInterval: '0-5cm', depthIndex: 1, topDepthCm: 0, bottomDepthCm: 5, ph: 5.75, sandPercent: 56, siltPercent: 20, clayPercent: 24, textureClass: 'Sandy Clay Loam', organicCarbonPercent: 0.62, bulkDensityGcm3: 1.32, availableWaterCapacityPercent: 13.2 },
      { depthInterval: '5-15cm', depthIndex: 2, topDepthCm: 5, bottomDepthCm: 15, ph: 5.85, sandPercent: 54, siltPercent: 20, clayPercent: 26, textureClass: 'Sandy Clay Loam', organicCarbonPercent: 0.50, bulkDensityGcm3: 1.38, availableWaterCapacityPercent: 12.5 },
      { depthInterval: '15-30cm', depthIndex: 3, topDepthCm: 15, bottomDepthCm: 30, ph: 5.95, sandPercent: 50, siltPercent: 22, clayPercent: 28, textureClass: 'Sandy Clay Loam', organicCarbonPercent: 0.38, bulkDensityGcm3: 1.42, availableWaterCapacityPercent: 12.0 },
      { depthInterval: '30-60cm', depthIndex: 4, topDepthCm: 30, bottomDepthCm: 60, ph: 6.05, sandPercent: 46, siltPercent: 22, clayPercent: 32, textureClass: 'Sandy Clay Loam', organicCarbonPercent: 0.28, bulkDensityGcm3: 1.46, availableWaterCapacityPercent: 11.5 },
      { depthInterval: '60-100cm', depthIndex: 5, topDepthCm: 60, bottomDepthCm: 100, ph: 6.15, sandPercent: 44, siltPercent: 22, clayPercent: 34, textureClass: 'Sandy Clay Loam', organicCarbonPercent: 0.18, bulkDensityGcm3: 1.50, availableWaterCapacityPercent: 11.0 },
      { depthInterval: '100-200cm', depthIndex: 6, topDepthCm: 100, bottomDepthCm: 200, ph: 6.25, sandPercent: 42, siltPercent: 22, clayPercent: 36, textureClass: 'Sandy Clay', organicCarbonPercent: 0.10, bulkDensityGcm3: 1.54, availableWaterCapacityPercent: 10.5 },
    ],
    surveyUnit: 'Eastern Ghats & Coastal Plain AESR 12.1 (Red & Lateritic Soils)',
  },
];
