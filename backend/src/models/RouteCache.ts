/**
 * ============================================================================
 * MODEL: RouteCache (`routecaches` collection)
 * PURPOSE: OSRM road distance aur travel time ko 30 dino tak cache karna taaki
 *          baar-baar external routing API call na karni pade.
 *
 * RELATIONSHIPS & TTL INDEX:
 *   - `origin.villageId -> Village`, `destination.mandiId -> Mandi`.
 *   - `expiresAt`: MongoDB TTL index (`expires: 0`) se 30 din baad cache
 *     automatically delete ho jata hai.
 *   - Unique compound index `{ originCoordKey, destinationCoordKey, provider }`.
 * ============================================================================
 */
import { Schema, model, Document, Types } from 'mongoose';

export interface IRouteCache extends Document {
  originCoordKey: string;      // e.g. "26.8467,80.9462"
  destinationCoordKey: string; // e.g. "26.6800,80.9800"
  origin: {
    latitude: number;
    longitude: number;
    label?: string;
    villageId?: Types.ObjectId;
  };
  destination: {
    latitude: number;
    longitude: number;
    label?: string;
    mandiId?: Types.ObjectId;
  };
  distanceKm: number;
  durationMinutes: number;
  geometry?: {
    type: string;
    coordinates: number[][];
  };
  provider: 'osrm' | 'haversine_fallback';
  cachedAt: Date;
  expiresAt: Date;
}

const routeCacheSchema = new Schema<IRouteCache>(
  {
    originCoordKey: { type: String, required: true, index: true },
    destinationCoordKey: { type: String, required: true, index: true },
    origin: {
      latitude: { type: Number, required: true },
      longitude: { type: Number, required: true },
      label: String,
      villageId: { type: Schema.Types.ObjectId, ref: 'Village' },
    },
    destination: {
      latitude: { type: Number, required: true },
      longitude: { type: Number, required: true },
      label: String,
      mandiId: { type: Schema.Types.ObjectId, ref: 'Mandi' },
    },
    distanceKm: { type: Number, required: true, min: 0 },
    durationMinutes: { type: Number, required: true, min: 0 },
    geometry: {
      type: { type: String, default: 'LineString' },
      coordinates: { type: [[Number]], default: undefined },
    },
    provider: {
      type: String,
      required: true,
      enum: ['osrm', 'haversine_fallback'],
      default: 'osrm',
    },
    cachedAt: { type: Date, default: Date.now },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30-day cache
      index: { expires: 0 }, // MongoDB TTL auto-cleanup
    },
  },
  { timestamps: true }
);

routeCacheSchema.index(
  { originCoordKey: 1, destinationCoordKey: 1, provider: 1 },
  { unique: true }
);

export const RouteCache = model<IRouteCache>('RouteCache', routeCacheSchema);
