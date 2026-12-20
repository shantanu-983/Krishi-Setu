/**
 * ============================================================================
 * MODEL: Village (`villages` collection)
 * PURPOSE: Pilot villages ki metadata, GPS coordinates, aur nearby mandis ki IDs.
 *
 * RELATIONSHIPS & GEO INDEX:
 *   - Referenced by: `User.villageId`, `DecisionResult.villageId`, `RouteCache.originVillageId`.
 *   - `pre('save')`: Lat/Lon se GeoJSON Point `[longitude, latitude]` banata hai.
 *   - Indexes: Unique `{ name, district, state }` duplicate village entries rokta hai;
 *     sparse `2dsphere` index nearby distance queries support karta hai.
 * ============================================================================
 */
import { Schema, model, Document } from 'mongoose';

// ─── Village Model ─────────────────────────────────────────────────────────────

export interface IVillage extends Document {
  name: string;
  district: string;
  state: string;
  block?: string;            // Sub-district / taluka / block
  pincode?: string;
  latitude?: number;
  longitude?: number;
  location?: {
    type: 'Point';
    coordinates: [number, number]; // [longitude, latitude]
  };
  coordinatesVerified: boolean;
  population?: number;
  nearbyMandiIds: string[];  // ObjectId references (kept as string for flexibility)
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const villageSchema = new Schema<IVillage>(
  {
    name: { type: String, required: true, trim: true },
    district: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    block: { type: String, trim: true },
    pincode: { type: String, match: /^\d{6}$/ },
    latitude: { type: Number, min: 8, max: 37 },
    longitude: { type: Number, min: 68, max: 97 },
    location: {
      type: {
        type: String,
        enum: ['Point'],
      },
      coordinates: [Number],
    },
    coordinatesVerified: { type: Boolean, default: false },
    population: { type: Number, min: 0 },
    nearbyMandiIds: [String],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

villageSchema.pre('save', function () {
  if (this.longitude != null && this.latitude != null) {
    this.location = {
      type: 'Point',
      coordinates: [this.longitude, this.latitude],
    };
  } else {
    this.location = undefined;
  }
});

villageSchema.index({ name: 1, district: 1, state: 1 }, { unique: true });
villageSchema.index({ state: 1, district: 1 });
villageSchema.index({ location: '2dsphere' }, { sparse: true });

export const Village = model<IVillage>('Village', villageSchema);
