/**
 * ============================================================================
 * MODEL: SoilObservation (`soilobservations` collection)
 * PURPOSE: Individual mitti (soil) sensor, lab sample, ya Bhoomi WMS grid
 *          reading store karta hai (e.g. pH, sand%, nitrogen) ek depth interval par.
 *
 * RELATIONSHIPS & INDEXES:
 *   - `profileId -> SoilProfile`.
 *   - Indexes: `2dsphere` (`location`) geo-lookup ke liye, `{ profileId, parameterCode }`.
 * ============================================================================
 */
import { Schema, model, Document, Types } from 'mongoose';

export interface ISoilObservation extends Document {
  profileId?: Types.ObjectId;
  location: {
    type: 'Point';
    coordinates: [number, number]; // [lon, lat]
  };
  parameterCode: string; // e.g., 'ph', 'sand_fraction', 'nitrogen_n'
  parameterName: string;
  value: number;
  unit: string;
  depthInterval?: string; // e.g. '0-5cm'
  measurementMethod: string;
  confidence: number;
  sampleId?: string;
  laboratoryName?: string;
  source: string;
  observationDate: Date;
  createdAt: Date;
  updatedAt: Date;
}

const soilObservationSchema = new Schema<ISoilObservation>(
  {
    profileId: { type: Schema.Types.ObjectId, ref: 'SoilProfile' },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        required: true,
        default: 'Point',
      },
      coordinates: {
        type: [Number],
        required: true,
      },
    },
    parameterCode: { type: String, required: true, index: true },
    parameterName: { type: String, required: true },
    value: { type: Number, required: true },
    unit: { type: String, required: true },
    depthInterval: { type: String, index: true },
    measurementMethod: { type: String, required: true },
    confidence: { type: Number, required: true, min: 0, max: 1 },
    sampleId: String,
    laboratoryName: String,
    source: { type: String, required: true, index: true },
    observationDate: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

soilObservationSchema.index({ location: '2dsphere' });
soilObservationSchema.index({ profileId: 1, parameterCode: 1 });

export const SoilObservation = model<ISoilObservation>('SoilObservation', soilObservationSchema);
