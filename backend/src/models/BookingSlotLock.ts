/**
 * ============================================================================
 * MODEL: BookingSlotLock (`bookingslotlocks` collection)
 * PURPOSE: Concurrency-safe hourly lock table taaki ek hi machine ya operator
 *          ek hi IST date & hour mein do farmers ko book na ho (standalone MongoDB compatible).
 *
 * CONCURRENCY & RECOVERY:
 *   - Unique compound index `{ resourceType, resourceId, serviceDate, slotHour }`
 *     duplicate double-bookings ko database level par atomically block karta hai.
 *   - `HELD` locks `PENDING` hold expire hone par ya booking `COMPLETED`/`CANCELLED`/
 *     `REJECTED`/`EXPIRED` hone par `booking-hold.service.ts` release karta hai.
 * ============================================================================
 */
import { Schema, model, Document, Types } from 'mongoose';

export type SlotResourceType = 'MACHINE' | 'OPERATOR';
export type SlotLockState = 'HELD' | 'CONFIRMED';

export interface IBookingSlotLock extends Document {
  resourceType: SlotResourceType;
  resourceId: Types.ObjectId;
  serviceDate: string; // YYYY-MM-DD (IST)
  slotHour: number;    // 0..23
  bookingId: Types.ObjectId;
  lockState: SlotLockState;
  expiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const bookingSlotLockSchema = new Schema<IBookingSlotLock>(
  {
    resourceType: {
      type: String,
      required: true,
      enum: ['MACHINE', 'OPERATOR'],
    },
    resourceId: {
      type: Schema.Types.ObjectId,
      required: true,
    },
    serviceDate: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Service date must be YYYY-MM-DD'],
    },
    slotHour: {
      type: Number,
      required: true,
      min: 0,
      max: 23,
    },
    bookingId: {
      type: Schema.Types.ObjectId,
      ref: 'MachineryBooking',
      required: true,
      index: true,
    },
    lockState: {
      type: String,
      required: true,
      enum: ['HELD', 'CONFIRMED'],
      default: 'HELD',
    },
    expiresAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Atomic concurrency defense: guarantees a single machine or operator cannot hold two overlapping hourly locks
bookingSlotLockSchema.index(
  { resourceType: 1, resourceId: 1, serviceDate: 1, slotHour: 1 },
  { unique: true }
);

// Supports efficient cleanup of stale PENDING holds without touching active CONFIRMED locks
bookingSlotLockSchema.index({ lockState: 1, expiresAt: 1 });

export const BookingSlotLock = model<IBookingSlotLock>(
  'BookingSlotLock',
  bookingSlotLockSchema
);
