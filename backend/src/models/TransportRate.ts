/**
 * ============================================================================
 * MODEL: TransportRate (`transportrates` collection)
 * PURPOSE: Smart Mandi ke freight/bhada estimation ke liye vehicle-wise
 *          kilometre rate aur loading/unloading charges.
 *
 * KEY FIELDS & INDEXES:
 *   - `vehicleType`: Unique vehicle category (`MINI_TRUCK`, `TRACTOR_TROLLEY`, etc.).
 *   - Capacity bounds (`minCapacityQuintals`, `maxCapacityQuintals`) ke base par
 *     quantity ke mutabik vehicle auto-select hota hai.
 *   - Indexes: Unique `vehicleType`, `isActive`, aur `{ vehicleType, isActive }`.
 * ============================================================================
 */
import { Schema, model, Document } from 'mongoose';

export type VehicleType =
  | 'MINI_TRUCK'
  | 'TRACTOR_TROLLEY'
  | 'TRUCK_14_FEET'
  | 'TRUCK_32_FEET'
  | 'OTHER';

export interface ITransportRate extends Document {
  vehicleType: VehicleType;
  displayName: string;
  minCapacityQuintals: number;
  maxCapacityQuintals: number;
  ratePerKmMin: number;
  ratePerKmMax: number;
  ratePerKmAvg: number;
  loadingUnloadingMin: number;
  loadingUnloadingMax: number;
  loadingUnloadingAvg: number;
  rateBasis?: 'ONE_WAY' | 'ROUND_TRIP';
  fuelIncluded?: boolean;
  driverChargesIncluded?: boolean;
  loadingPerQuintal?: number;
  unloadingPerQuintal?: number;
  verificationStatus?: 'USER_PROVIDED' | 'SURVEY_ESTIMATE' | 'VERIFIED_TRANSPORTER';
  isReturnTripIncluded: boolean;
  roundTripMultiplier: number;
  isVerified: boolean;
  sourceReference: string;
  applicableStates: string[];
  notes?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const transportRateSchema = new Schema<ITransportRate>(
  {
    vehicleType: {
      type: String,
      required: true,
      unique: true,
      enum: ['MINI_TRUCK', 'TRACTOR_TROLLEY', 'TRUCK_14_FEET', 'TRUCK_32_FEET', 'OTHER'],
      index: true,
    },
    displayName: { type: String, required: true, trim: true },
    minCapacityQuintals: { type: Number, required: true, min: 1 },
    maxCapacityQuintals: { type: Number, required: true, min: 1 },
    ratePerKmMin: { type: Number, required: true, min: 0 },
    ratePerKmMax: { type: Number, required: true, min: 0 },
    ratePerKmAvg: { type: Number, required: true, min: 0 },
    loadingUnloadingMin: { type: Number, required: true, min: 0 },
    loadingUnloadingMax: { type: Number, required: true, min: 0 },
    loadingUnloadingAvg: { type: Number, required: true, min: 0 },
    rateBasis: {
      type: String,
      enum: ['ONE_WAY', 'ROUND_TRIP'],
      default: 'ONE_WAY',
    },
    fuelIncluded: { type: Boolean, default: true },
    driverChargesIncluded: { type: Boolean, default: true },
    loadingPerQuintal: { type: Number, default: 20 },
    unloadingPerQuintal: { type: Number, default: 20 },
    verificationStatus: {
      type: String,
      default: 'USER_PROVIDED',
    },
    isReturnTripIncluded: { type: Boolean, default: true },
    roundTripMultiplier: { type: Number, default: 1.0 },
    isVerified: { type: Boolean, default: true },
    sourceReference: {
      type: String,
      required: true,
      default: 'User-provided verified transport rate configuration',
    },
    applicableStates: { type: [String], default: [] }, // empty = all states
    notes: String,
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

transportRateSchema.index({ isActive: 1 });
transportRateSchema.index({ vehicleType: 1, isActive: 1 });

export const TransportRate = model<ITransportRate>('TransportRate', transportRateSchema);
