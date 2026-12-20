/**
 * ============================================================================
 * MODEL: MachineryBooking (`machinerybookings` collection)
 * PURPOSE: Farmer ki machinery rental booking lifecycle (`PENDING` -> `ACCEPTED` ->
 *          `IN_PROGRESS` -> `COMPLETED` / `REJECTED` / `CANCELLED` / `EXPIRED`).
 *
 * KEY DESIGN & INDEXES:
 *   - `priceSnapshot`: `immutable: true` — booking ke waqt calculate hua price kabhi badalta nahi.
 *   - `operatorId -> MachineryOperator`: Mandatory before booking becomes `ACCEPTED`.
 *   - `serviceDate` (YYYY-MM-DD) aur `startHour`/`endHour` consistently IST mein store hote hain.
 *   - Indexes: `{ farmerUserId, createdAt: -1 }`, `{ providerId, status, serviceDate }`,
 *     `{ listingId, serviceDate, status }`, `{ status, expiresAt }`.
 * ============================================================================
 */
import { Schema, model, Document, Types } from 'mongoose';
import { PRICING_UNITS, PricingUnit } from './MachineryCatalogueItem';

export const BOOKING_STATUSES = [
  'PENDING',
  'ACCEPTED',
  'REJECTED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
  'EXPIRED',
] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export interface IPriceSnapshot {
  currency: 'INR';
  unit: PricingUnit;
  unitRateInr: number;
  unitsBilled: number;
  baseRentalInr: number;
  transportChargeInr: number;
  operatorChargeInr: number;
  otherChargeInr: number;
  totalEstimatedInr: number;
  settlementMode: 'OFFLINE_DIRECT';
  calculatedAt: Date;
}

export interface IBookingStatusHistoryEntry {
  fromStatus: BookingStatus | null;
  toStatus: BookingStatus;
  actorUserId?: Types.ObjectId;
  actorRole: 'farmer' | 'provider' | 'admin' | 'system';
  reason?: string;
  timestamp: Date;
}

export interface IMachineryBooking extends Document {
  bookingCode: string;
  farmerUserId: Types.ObjectId;
  providerId: Types.ObjectId;
  listingId: Types.ObjectId;
  operatorId?: Types.ObjectId | null;
  serviceDate: string; // YYYY-MM-DD in IST
  startHour: number;   // 0..23
  endHour: number;     // 1..24
  durationHours: number;
  requestedUnits: number;
  farmLocation: {
    state: string;
    district: string;
    tehsil?: string;
    village?: string;
    pinCode: string;
    landmark?: string;
    latitude?: number;
    longitude?: number;
  };
  farmerNotes?: string;
  priceSnapshot: IPriceSnapshot;
  status: BookingStatus;
  expiresAt: Date;
  statusHistory: IBookingStatusHistoryEntry[];
  cancelledBy?: 'farmer' | 'provider' | 'admin';
  cancellationReason?: string;
  rejectionReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const priceSnapshotSchema = new Schema<IPriceSnapshot>(
  {
    currency: { type: String, enum: ['INR'], default: 'INR', immutable: true },
    unit: { type: String, required: true, enum: PRICING_UNITS, immutable: true },
    unitRateInr: { type: Number, required: true, min: 0, immutable: true },
    unitsBilled: { type: Number, required: true, min: 1, immutable: true },
    baseRentalInr: { type: Number, required: true, min: 0, immutable: true },
    transportChargeInr: { type: Number, required: true, min: 0, immutable: true },
    operatorChargeInr: { type: Number, required: true, min: 0, immutable: true },
    otherChargeInr: { type: Number, required: true, min: 0, immutable: true },
    totalEstimatedInr: { type: Number, required: true, min: 0, immutable: true },
    settlementMode: {
      type: String,
      enum: ['OFFLINE_DIRECT'],
      default: 'OFFLINE_DIRECT',
      immutable: true,
    },
    calculatedAt: { type: Date, required: true, default: Date.now, immutable: true },
  },
  { _id: false }
);

const statusHistorySchema = new Schema<IBookingStatusHistoryEntry>(
  {
    fromStatus: { type: String, enum: [...BOOKING_STATUSES, null], default: null },
    toStatus: { type: String, required: true, enum: BOOKING_STATUSES },
    actorUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    actorRole: {
      type: String,
      required: true,
      enum: ['farmer', 'provider', 'admin', 'system'],
    },
    reason: { type: String, trim: true, maxlength: 400 },
    timestamp: { type: Date, required: true, default: Date.now },
  },
  { _id: false }
);

const machineryBookingSchema = new Schema<IMachineryBooking>(
  {
    bookingCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    farmerUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    providerId: {
      type: Schema.Types.ObjectId,
      ref: 'MachineryProvider',
      required: true,
      index: true,
    },
    listingId: {
      type: Schema.Types.ObjectId,
      ref: 'MachineryListing',
      required: true,
      index: true,
    },
    operatorId: {
      type: Schema.Types.ObjectId,
      ref: 'MachineryOperator',
      default: null,
      index: true,
    },
    serviceDate: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Service date must be YYYY-MM-DD (IST)'],
    },
    startHour: { type: Number, required: true, min: 0, max: 23 },
    endHour: { type: Number, required: true, min: 1, max: 24 },
    durationHours: { type: Number, required: true, min: 1, max: 24 },
    requestedUnits: { type: Number, required: true, min: 1 },
    farmLocation: {
      state: { type: String, required: true, trim: true, maxlength: 100 },
      district: { type: String, required: true, trim: true, maxlength: 100 },
      tehsil: { type: String, trim: true, maxlength: 100 },
      village: { type: String, trim: true, maxlength: 100 },
      pinCode: {
        type: String,
        required: true,
        trim: true,
        match: [/^[1-9]\d{5}$/, 'Valid 6-digit Indian PIN code required'],
      },
      landmark: { type: String, trim: true, maxlength: 200 },
      latitude: { type: Number, min: 6, max: 38 },
      longitude: { type: Number, min: 68, max: 98 },
    },
    farmerNotes: { type: String, trim: true, maxlength: 500 },
    priceSnapshot: {
      type: priceSnapshotSchema,
      required: true,
      immutable: true,
    },
    status: {
      type: String,
      required: true,
      enum: BOOKING_STATUSES,
      default: 'PENDING',
      index: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: [],
    },
    cancelledBy: { type: String, enum: ['farmer', 'provider', 'admin'] },
    cancellationReason: { type: String, trim: true, maxlength: 400 },
    rejectionReason: { type: String, trim: true, maxlength: 400 },
  },
  { timestamps: true }
);

machineryBookingSchema.index({ farmerUserId: 1, createdAt: -1 });
machineryBookingSchema.index({ providerId: 1, status: 1, serviceDate: 1 });
machineryBookingSchema.index({ listingId: 1, serviceDate: 1, status: 1 });
machineryBookingSchema.index({ status: 1, expiresAt: 1 });

export const MachineryBooking = model<IMachineryBooking>(
  'MachineryBooking',
  machineryBookingSchema
);
