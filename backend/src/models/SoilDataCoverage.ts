/**
 * ============================================================================
 * MODEL: SoilDataCoverage (`soildatacoverages` collection)
 * PURPOSE: State/District level par soil data coverage level (COMPLETE/HIGH/BASELINE),
 *          resolution (`1km`–`30m`), aur dominant soil type track karta hai.
 *
 * KEY INDEXES: Unique compound `{ state, district }` taaki har zila ek hi baar rahe.
 * ============================================================================
 */
import { Schema, model, Document } from 'mongoose';

export interface ISoilDataCoverage extends Document {
  state: string;
  district?: string;
  coverageLevel: 'COMPLETE' | 'HIGH' | 'MODERATE' | 'BASELINE';
  resolution: '1km' | '250m' | '90m' | '30m';
  dominantSoilType: string;
  totalProfilesCount: number;
  hasDepthLayers: boolean;
  hasNutrients: boolean;
  hasMicronutrients: boolean;
  benchmarkSeriesCount: number;
  lastUpdated: Date;
  createdAt: Date;
  updatedAt: Date;
}

const soilDataCoverageSchema = new Schema<ISoilDataCoverage>(
  {
    state: { type: String, required: true, trim: true, index: true },
    district: { type: String, trim: true, index: true },
    coverageLevel: {
      type: String,
      required: true,
      enum: ['COMPLETE', 'HIGH', 'MODERATE', 'BASELINE'],
      default: 'HIGH',
    },
    resolution: {
      type: String,
      required: true,
      enum: ['1km', '250m', '90m', '30m'],
      default: '1km',
    },
    dominantSoilType: { type: String, required: true },
    totalProfilesCount: { type: Number, default: 0 },
    hasDepthLayers: { type: Boolean, default: true },
    hasNutrients: { type: Boolean, default: true },
    hasMicronutrients: { type: Boolean, default: false },
    benchmarkSeriesCount: { type: Number, default: 1 },
    lastUpdated: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

soilDataCoverageSchema.index({ state: 1, district: 1 }, { unique: true });

export const SoilDataCoverage = model<ISoilDataCoverage>('SoilDataCoverage', soilDataCoverageSchema);
