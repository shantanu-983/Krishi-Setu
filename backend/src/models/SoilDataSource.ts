/**
 * ============================================================================
 * MODEL: SoilDataSource (`soildatasources` collection)
 * PURPOSE: Authoritative soil agencies (BHOOMI_INSG, ICAR_BENCHMARK, SHC_DACFW)
 *          ki registry, governing body, portal URL aur GODL license metadata.
 *
 * KEY INDEXES: Unique `sourceCode` (uppercase).
 * ============================================================================
 */
import { Schema, model, Document } from 'mongoose';

export interface ISoilDataSource extends Document {
  sourceCode: string; // e.g. 'BHOOMI_INSG', 'ICAR_BENCHMARK', 'SHC_DACFW', 'BHUVAN_NRSC'
  name: string;
  governingBody: string;
  portalUrl: string;
  serviceType: 'OGC_WMS' | 'OGC_WFS' | 'REST_API' | 'LOCAL_BENCHMARK' | 'LAB_MANUAL';
  active: boolean;
  license: string;
  coverageScope: 'NATIONAL' | 'STATE' | 'WATERSHED';
  contactEmail?: string;
  description: string;
  lastSyncTimestamp?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const soilDataSourceSchema = new Schema<ISoilDataSource>(
  {
    sourceCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true },
    governingBody: { type: String, required: true },
    portalUrl: { type: String, required: true },
    serviceType: {
      type: String,
      required: true,
      enum: ['OGC_WMS', 'OGC_WFS', 'REST_API', 'LOCAL_BENCHMARK', 'LAB_MANUAL'],
    },
    active: { type: Boolean, default: true },
    license: { type: String, default: 'Government Open Data License - India (GODL)' },
    coverageScope: {
      type: String,
      required: true,
      enum: ['NATIONAL', 'STATE', 'WATERSHED'],
    },
    contactEmail: String,
    description: { type: String, required: true },
    lastSyncTimestamp: Date,
  },
  { timestamps: true }
);

export const SoilDataSource = model<ISoilDataSource>('SoilDataSource', soilDataSourceSchema);
