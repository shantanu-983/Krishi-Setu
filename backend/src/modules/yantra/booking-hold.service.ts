/**
 * Krishi Yantra Booking Slot Hold & Crash-Safe Lock Recovery Service
 *
 * Yeh file machine aur operator slots par unique `BookingSlotLock` lock lagane,
 * 24-hour / service-day hold expiry manage karne, aur crash recovery (`cleanupOrphanedExpiredLocks`)
 * karne ka kaam karti hai (bina MongoDB multi-document transactions ke).
 */
import { Types } from 'mongoose';
import { BookingSlotLock, SlotLockState, SlotResourceType } from '../../models/BookingSlotLock';
import { MachineryBooking } from '../../models/MachineryBooking';

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

/**
 * IST YYYY-MM-DD calendar date (din ki shuruwat 00:00:00 +05:30) ko UTC Date mein badalta hai
 */
export function istDateStartToUtc(serviceDateIst: string): Date {
  const parsed = Date.parse(`${serviceDateIst}T00:00:00.000+05:30`);
  if (Number.isNaN(parsed)) {
    throw new Error(`Invalid IST service date: ${serviceDateIst}`);
  }
  return new Date(parsed);
}

/**
 * PENDING booking hold expiry time nikalta hai (dono mein se jo pehle aaye):
 *  - Booking banne ke 24 ghante baad
 *  - Requested IST service date ki shuruwat (00:00 +05:30)
 */
export function computePendingExpiresAt(createdAt: Date, serviceDateIst: string): Date {
  const plus24h = new Date(createdAt.getTime() + TWENTY_FOUR_HOURS_MS);
  const serviceDayStart = istDateStartToUtc(serviceDateIst);
  return plus24h.getTime() <= serviceDayStart.getTime() ? plus24h : serviceDayStart;
}

/**
 * Un orphaned `BookingSlotLock` documents ko recover aur delete karta hai jo pehle se terminal
 * (`EXPIRED`, `REJECTED`, `CANCELLED`, `COMPLETED`) bookings ke paas reh gaye hon (jaise status
 * update ke baad server crash hone par). Yeh idempotent hai aur active bookings ke locks ko nahi chhoota.
 */
export async function cleanupOrphanedExpiredLocks(): Promise<{
  recoveredBookingIds: string[];
  releasedLocks: number;
}> {
  const lockedBookingIds = await BookingSlotLock.distinct('bookingId');
  if (!lockedBookingIds || lockedBookingIds.length === 0) {
    return { recoveredBookingIds: [], releasedLocks: 0 };
  }

  const staleBookings = await MachineryBooking.find({
    _id: { $in: lockedBookingIds },
    status: { $in: ['EXPIRED', 'REJECTED', 'CANCELLED', 'COMPLETED'] },
  })
    .select('_id')
    .lean();

  if (staleBookings.length === 0) {
    return { recoveredBookingIds: [], releasedLocks: 0 };
  }

  const orphanedIds = staleBookings.map((b) => b._id as Types.ObjectId);
  const res = await BookingSlotLock.deleteMany({ bookingId: { $in: orphanedIds } });

  return {
    recoveredBookingIds: orphanedIds.map((id) => String(id)),
    releasedLocks: res.deletedCount ?? 0,
  };
}

/**
 * Expired PENDING bookings ko atomically EXPIRED mark karta hai aur sirf unhi bookings ke
 * slot locks delete karta hai, uske baad orphaned-lock cleanup chalata hai.
 */
export async function expireStalePendingBookings(now: Date = new Date()): Promise<number> {
  const candidates = await MachineryBooking.find({
    status: 'PENDING',
    expiresAt: { $lte: now },
  })
    .select('_id status expiresAt')
    .limit(100)
    .lean();

  let expiredCount = 0;

  for (const cand of candidates) {
    const transitioned = await MachineryBooking.findOneAndUpdate(
      { _id: cand._id, status: 'PENDING', expiresAt: { $lte: now } },
      {
        $set: { status: 'EXPIRED' },
        $push: {
          statusHistory: {
            fromStatus: 'PENDING',
            toStatus: 'EXPIRED',
            actorRole: 'system',
            reason: 'Pending booking hold window elapsed before provider confirmation.',
            timestamp: now,
          },
        },
      },
      { returnDocument: 'after' }
    );

    if (transitioned) {
      await BookingSlotLock.deleteMany({ bookingId: transitioned._id });
      expiredCount++;
    }
  }

  // Pichhle kisi interrupted run se bache terminal booking locks ko hamesha clean karein
  await cleanupOrphanedExpiredLocks();

  return expiredCount;
}

export interface AcquireLocksParams {
  bookingId: Types.ObjectId;
  resourceType: SlotResourceType;
  resourceId: Types.ObjectId;
  serviceDate: string;
  slotHours: number[];
  lockState: SlotLockState;
  expiresAt: Date | null;
}

/**
 * Deterministic sorted hour order mein unique slot locks insert karta hai (bina transactions ke).
 * Agar kisi hour par E11000 duplicate conflict aaye toh sirf isi booking ke partial locks rollback karta hai.
 */
export async function acquireSlotLocksAtomically(
  params: AcquireLocksParams
): Promise<{ acquired: boolean; conflictHour?: number }> {
  const orderedHours = Array.from(new Set(params.slotHours)).sort((a, b) => a - b);
  const acquiredLockIds: Types.ObjectId[] = [];

  try {
    for (const hour of orderedHours) {
      const created = await BookingSlotLock.create({
        resourceType: params.resourceType,
        resourceId: params.resourceId,
        serviceDate: params.serviceDate,
        slotHour: hour,
        bookingId: params.bookingId,
        lockState: params.lockState,
        expiresAt: params.expiresAt,
      });
      acquiredLockIds.push(created._id as Types.ObjectId);
    }
    return { acquired: true };
  } catch (err: any) {
    // Sirf is failed attempt mein bane locks delete karein (doosri bookings ke locks ko kabhi haath na lagayein)
    if (acquiredLockIds.length > 0) {
      await BookingSlotLock.deleteMany({ _id: { $in: acquiredLockIds } });
    }
    if (err?.code === 11000) {
      const conflictHour = orderedHours[acquiredLockIds.length];
      return { acquired: false, conflictHour };
    }
    throw err;
  }
}

/**
 * Sirf `bookingId` ke malikana haq wale sabhi (ya scoped `resourceType`) slot locks release karta hai
 */
export async function releaseSlotLocksForBooking(
  bookingId: Types.ObjectId,
  resourceType?: SlotResourceType
): Promise<number> {
  const filter: Record<string, unknown> = { bookingId };
  if (resourceType) filter.resourceType = resourceType;
  const res = await BookingSlotLock.deleteMany(filter);
  return res.deletedCount ?? 0;
}
