/**
 * ============================================================================
 * MODEL: Mandi (`mandis` collection)
 * PURPOSE: APMC / agricultural market yards ka master record aur verified GPS.
 *
 * IMPORTANT FIELDS & INDEXES:
 *   - `coordinatesVerified`: False ho toh routing distance fabricate nahi hoti (`distanceKm: null`).
 *   - `ogdMarketName`: data.gov.in OGD records match karne ke liye exact market naam.
 *   - Indexes: Unique `{ name, district, state }`, `{ state, district }`, `isActive`,
 *     aur sparse `2dsphere` (`location`) geo-search ke liye.
 * ============================================================================
 */
import { Schema, model, Document } from 'mongoose';

// ─── Mandi Model ───────────────────────────────────────────────────────────────
// Agricultural market yards. Location data stored for map display.
// Coordinates must be verified before use — not fabricated.

export interface IMandi extends Document {
  name: string;               // Official market name
  district: string;
  state: string;
  latitude?: number;          // Required for map display — may be null if unverified
  longitude?: number;
  location?: {
    type: 'Point';
    coordinates: [number, number]; // [longitude, latitude]
  };
  coordinatesVerified: boolean;
  ogdMarketName?: string;     // Exact name string used in OGD dataset
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const mandiSchema = new Schema<IMandi>(
  {
    name: { type: String, required: true, trim: true },
    district: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    latitude: { type: Number, min: 8, max: 37 },   // India bounding box
    longitude: { type: Number, min: 68, max: 97 },
    location: {
      type: {
        type: String,
        enum: ['Point'],
      },
      coordinates: [Number],
    },
    coordinatesVerified: { type: Boolean, default: false },
    ogdMarketName: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

mandiSchema.pre('save', function () {
  if (this.longitude != null && this.latitude != null) {
    this.location = {
      type: 'Point',
      coordinates: [this.longitude, this.latitude],
    };
  } else {
    this.location = undefined;
  }
});

// Unique: (name, district, state)
mandiSchema.index({ name: 1, district: 1, state: 1 }, { unique: true });
mandiSchema.index({ state: 1, district: 1 });
mandiSchema.index({ isActive: 1 });
mandiSchema.index({ location: '2dsphere' }, { sparse: true });

export const Mandi = model<IMandi>('Mandi', mandiSchema);
