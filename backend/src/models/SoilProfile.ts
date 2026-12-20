/**
 * ============================================================================
 * MODEL: SoilProfile (`soilprofiles` collection)
 * PURPOSE: Multi-depth (0–200 cm) mitti profile — pH, NPK, organic carbon,
 *          USDA texture class, aur provenance (ICAR / Bhoomi INSG / SHC Lab).
 *
 * KEY INDEXES:
 *   - `location: '2dsphere'`: Spatial/GPS soil profile lookup.
 *   - Compound `{ administrative.state, administrative.district, administrative.village }`.
 *   - Partial TTL index on `cachedAt` (30 days) sirf `isCached: true` records par.
 * ============================================================================
 */
import { Schema, model, Document, Types } from 'mongoose';

export type StandardDepthInterval =
  | '0-5cm'
  | '5-15cm'
  | '15-30cm'
  | '30-60cm'
  | '60-100cm'
  | '100-200cm';

export type SoilNutrientRating = 'LOW' | 'MEDIUM' | 'HIGH';

export interface IDepthLayer {
  depthInterval: StandardDepthInterval;
  depthIndex: number; // 1 to 6
  topDepthCm: number;
  bottomDepthCm: number;
  ph?: number;
  sandPercent?: number;
  siltPercent?: number;
  clayPercent?: number;
  textureClass?: string;
  organicCarbonPercent?: number;
  bulkDensityGcm3?: number;
  availableWaterCapacityPercent?: number;
}

export interface ISoilNutrients {
  nitrogenKgHa?: number;
  nitrogenRating?: SoilNutrientRating;
  phosphorusKgHa?: number;
  phosphorusRating?: SoilNutrientRating;
  potassiumKgHa?: number;
  potassiumRating?: SoilNutrientRating;
  sulphurPpm?: number;
  zincPpm?: number;
  ironPpm?: number;
  copperPpm?: number;
  manganesePpm?: number;
  boronPpm?: number;
}

export interface ISoilProvenance {
  source: 'BHOOMI_INSG_GRID' | 'ICAR_BENCHMARK_SERIES' | 'SOIL_HEALTH_CARD_LAB' | 'REGIONAL_AESR_BASELINE';
  sourceId?: string;
  surveyUnit?: string;
  resolution: '1km' | '250m' | '90m' | '30m' | 'plot';
  confidenceScore: number; // 0.0 - 1.0
  sampleDate?: Date;
  isVerifiedLabReport: boolean;
  laboratoryName?: string;
  soilHealthCardNumber?: string;
}

export interface ISoilProfile extends Document {
  location: {
    type: 'Point';
    coordinates: [number, number]; // [longitude, latitude]
  };
  administrative: {
    state: string;
    district: string;
    block?: string;
    village?: string;
  };
  soilType: string; // e.g. "Alluvial", "Black Cotton", "Red Laterite", "Loamy"
  usdaTextureClass: string; // e.g. "Clay Loam", "Sandy Loam", "Loam"
  ph: number;
  organicCarbonPercent: number;
  bulkDensityGcm3: number;
  soilDepthCm: number;
  availableWaterCapacityPercent: number;
  fieldCapacityPercent?: number;
  wiltingPointPercent?: number;
  electricalConductivityDsm: number;
  cationExchangeCapacityCmol?: number;
  calciumCarbonatePercent?: number;
  nutrients: ISoilNutrients;
  depthLayers: IDepthLayer[];
  provenance: ISoilProvenance;
  dataLimitations: string[];
  isCached: boolean;
  cachedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const depthLayerSchema = new Schema<IDepthLayer>(
  {
    depthInterval: {
      type: String,
      required: true,
      enum: ['0-5cm', '5-15cm', '15-30cm', '30-60cm', '60-100cm', '100-200cm'],
    },
    depthIndex: { type: Number, required: true, min: 1, max: 6 },
    topDepthCm: { type: Number, required: true },
    bottomDepthCm: { type: Number, required: true },
    ph: { type: Number, min: 0, max: 14 },
    sandPercent: { type: Number, min: 0, max: 100 },
    siltPercent: { type: Number, min: 0, max: 100 },
    clayPercent: { type: Number, min: 0, max: 100 },
    textureClass: String,
    organicCarbonPercent: { type: Number, min: 0, max: 10 },
    bulkDensityGcm3: { type: Number, min: 0.5, max: 2.5 },
    availableWaterCapacityPercent: { type: Number, min: 0, max: 50 },
  },
  { _id: false }
);

const soilNutrientsSchema = new Schema<ISoilNutrients>(
  {
    nitrogenKgHa: Number,
    nitrogenRating: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH'] },
    phosphorusKgHa: Number,
    phosphorusRating: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH'] },
    potassiumKgHa: Number,
    potassiumRating: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH'] },
    sulphurPpm: Number,
    zincPpm: Number,
    ironPpm: Number,
    copperPpm: Number,
    manganesePpm: Number,
    boronPpm: Number,
  },
  { _id: false }
);

const soilProvenanceSchema = new Schema<ISoilProvenance>(
  {
    source: {
      type: String,
      required: true,
      enum: ['BHOOMI_INSG_GRID', 'ICAR_BENCHMARK_SERIES', 'SOIL_HEALTH_CARD_LAB', 'REGIONAL_AESR_BASELINE'],
    },
    sourceId: String,
    surveyUnit: String,
    resolution: {
      type: String,
      required: true,
      enum: ['1km', '250m', '90m', '30m', 'plot'],
    },
    confidenceScore: { type: Number, required: true, min: 0, max: 1 },
    sampleDate: Date,
    isVerifiedLabReport: { type: Boolean, default: false },
    laboratoryName: String,
    soilHealthCardNumber: String,
  },
  { _id: false }
);

const soilProfileSchema = new Schema<ISoilProfile>(
  {
    location: {
      type: {
        type: String,
        enum: ['Point'],
        required: true,
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: true,
        validate: {
          validator: (coords: number[]) =>
            coords.length === 2 &&
            coords[0] >= 65 && coords[0] <= 100 && // India Longitude bounds
            coords[1] >= 6 && coords[1] <= 38,     // India Latitude bounds
          message: 'Coordinates must be valid [longitude, latitude] within India',
        },
      },
    },
    administrative: {
      state: { type: String, required: true, trim: true, index: true },
      district: { type: String, required: true, trim: true, index: true },
      block: { type: String, trim: true },
      village: { type: String, trim: true },
    },
    soilType: { type: String, required: true, trim: true },
    usdaTextureClass: { type: String, required: true, trim: true },
    ph: { type: Number, required: true, min: 0, max: 14 },
    organicCarbonPercent: { type: Number, required: true, min: 0, max: 10 },
    bulkDensityGcm3: { type: Number, required: true, min: 0.5, max: 2.5 },
    soilDepthCm: { type: Number, required: true, min: 1, max: 300 },
    availableWaterCapacityPercent: { type: Number, required: true, min: 0, max: 50 },
    fieldCapacityPercent: Number,
    wiltingPointPercent: Number,
    electricalConductivityDsm: { type: Number, required: true, min: 0, max: 50 },
    cationExchangeCapacityCmol: Number,
    calciumCarbonatePercent: Number,
    nutrients: { type: soilNutrientsSchema, default: () => ({}) },
    depthLayers: [depthLayerSchema],
    provenance: { type: soilProvenanceSchema, required: true },
    dataLimitations: [String],
    isCached: { type: Boolean, default: false },
    cachedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// Spatial Index for proximity/radial searches
soilProfileSchema.index({ location: '2dsphere' });

// Compound Administrative Index
soilProfileSchema.index({ 'administrative.state': 1, 'administrative.district': 1, 'administrative.village': 1 });

// TTL Cache Index: Auto-expire cached profiles after 30 days
soilProfileSchema.index({ cachedAt: 1 }, { expireAfterSeconds: 30 * 24 * 3600, partialFilterExpression: { isCached: true } });

export const SoilProfile = model<ISoilProfile>('SoilProfile', soilProfileSchema);
