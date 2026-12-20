/**
 * Krishi Yantra Reviews & Complaints Service
 *
 * Yeh service sirf genuine completed bookings par farmers ko star rating/review dene
 * aur active/completed/cancelled bookings par complaints darj karne ki suvidha deti hai.
 * Review submit hone par `recalculateVisibleRatings()` ke zariye listing aur provider ratings
 * keyed lock ke andar update hoti hain; complaints par private `adminNotes` chhupa ke rakhe jaate hain.
 */
import mongoose, { Types } from 'mongoose';
import { MachineryBooking } from '../../models/MachineryBooking';
import { MachineryListing } from '../../models/MachineryListing';
import { YantraReview } from '../../models/YantraReview';
import {
  ComplaintCategory,
  ComplaintStatus,
  YantraComplaint,
} from '../../models/YantraComplaint';
import {
  AppError,
  AuthorizationError,
  NotFoundError,
  ValidationError,
} from '../../shared/errors';
import { recalculateVisibleRatings } from './admin-moderation.service';
import { withKeyedLocks } from './yantra-lock';

export const COMPLAINT_PERMITTED_BOOKING_STATUSES = [
  'ACCEPTED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
] as const;

function toPublicReviewDto(doc: Record<string, any>) {
  const farmerObj = doc.farmerUserId as { name?: string } | undefined;
  return {
    _id: doc._id,
    bookingId: doc.bookingId,
    listingId: doc.listingId,
    providerId: doc.providerId,
    farmerName: farmerObj?.name || 'Farmer',
    machineRating: doc.machineRating,
    operatorRating: doc.operatorRating,
    overallRating: doc.overallRating,
    ...(doc.comment ? { comment: doc.comment } : {}),
    createdAt: doc.createdAt,
  };
}

function toFarmerComplaintDto(doc: Record<string, any>) {
  return {
    _id: doc._id,
    bookingId: doc.bookingId,
    againstProviderId: doc.againstProviderId,
    category: doc.category,
    description: doc.description,
    status: doc.status,
    ...(doc.resolvedAt ? { resolvedAt: doc.resolvedAt } : {}),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    // Jaan-boojh kar private `adminNotes` aur `resolvedBy` fields response se bahar rakhe gaye hain
  };
}

export async function submitFarmerReview(params: {
  farmerUserId: Types.ObjectId | string;
  bookingId: string;
  machineRating: number;
  operatorRating: number;
  overallRating: number;
  comment?: string;
}) {
  if (!mongoose.isValidObjectId(params.bookingId)) {
    throw new ValidationError('Invalid booking ID.');
  }

  const booking = await MachineryBooking.findById(params.bookingId)
    .select('farmerUserId listingId providerId status')
    .lean();

  if (!booking) {
    throw new NotFoundError('Machinery booking');
  }

  if (String(booking.farmerUserId) !== String(params.farmerUserId)) {
    throw new AuthorizationError('You can only submit a review for your own machinery booking.');
  }

  if (booking.status !== 'COMPLETED') {
    throw new AppError(
      409,
      'BOOKING_NOT_COMPLETED',
      `Reviews can only be submitted for COMPLETED bookings (current status: ${booking.status}).`
    );
  }

  return withKeyedLocks(
    [`listing:${String(booking.listingId)}`, `provider:${String(booking.providerId)}`],
    async () => {
      const existing = await YantraReview.findOne({ bookingId: booking._id }).select('_id').lean();
      if (existing) {
        throw new AppError(
          409,
          'DUPLICATE_REVIEW',
          'A review has already been submitted for this booking.'
        );
      }

      try {
        const created = await YantraReview.create({
          bookingId: booking._id,
          farmerUserId: new Types.ObjectId(String(params.farmerUserId)),
          providerId: booking.providerId,
          listingId: booking.listingId,
          machineRating: params.machineRating,
          operatorRating: params.operatorRating,
          overallRating: params.overallRating,
          ...(params.comment?.trim() ? { comment: params.comment.trim() } : {}),
          moderationStatus: 'VISIBLE',
        });

        await recalculateVisibleRatings(booking.listingId, booking.providerId);

        const populated = await YantraReview.findById(created._id)
          .populate('farmerUserId', 'name')
          .lean();

        return toPublicReviewDto((populated || created.toObject()) as Record<string, any>);
      } catch (err: any) {
        if (err?.code === 11000) {
          throw new AppError(
            409,
            'DUPLICATE_REVIEW',
            'A review has already been submitted for this booking.'
          );
        }
        throw err;
      }
    }
  );
}

export async function listPublicListingReviews(
  listingId: string,
  filters: { page?: number; limit?: number } = {}
) {
  if (!mongoose.isValidObjectId(listingId)) {
    throw new ValidationError('Invalid listing ID.');
  }

  const listing = await MachineryListing.findById(listingId)
    .select('_id ratingAverage ratingCount')
    .lean();
  if (!listing) {
    throw new NotFoundError('Machinery listing');
  }

  const page = Math.max(1, filters.page || 1);
  const limit = Math.min(50, Math.max(1, filters.limit || 10));
  const query = {
    listingId: listing._id,
    moderationStatus: 'VISIBLE' as const,
  };

  const [total, rawReviews] = await Promise.all([
    YantraReview.countDocuments(query),
    YantraReview.find(query)
      .select('bookingId listingId providerId farmerUserId machineRating operatorRating overallRating comment createdAt')
      .populate('farmerUserId', 'name')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  return {
    ratingAverage: listing.ratingAverage ?? 0,
    ratingCount: total,
    reviews: rawReviews.map((r) => toPublicReviewDto(r as Record<string, any>)),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function submitFarmerComplaint(params: {
  farmerUserId: Types.ObjectId | string;
  bookingId: string;
  category: ComplaintCategory;
  description: string;
}) {
  if (!mongoose.isValidObjectId(params.bookingId)) {
    throw new ValidationError('Invalid booking ID.');
  }

  const booking = await MachineryBooking.findById(params.bookingId)
    .select('farmerUserId providerId status')
    .lean();
  if (!booking) {
    throw new NotFoundError('Machinery booking');
  }

  if (String(booking.farmerUserId) !== String(params.farmerUserId)) {
    throw new AuthorizationError('You can only file a complaint for your own machinery booking.');
  }

  if (!(COMPLAINT_PERMITTED_BOOKING_STATUSES as readonly string[]).includes(booking.status)) {
    throw new AppError(
      409,
      'INVALID_BOOKING_STATE',
      `Complaints can only be submitted for ${COMPLAINT_PERMITTED_BOOKING_STATUSES.join(', ')} bookings (current status: ${booking.status}).`
    );
  }

  const created = await YantraComplaint.create({
    bookingId: booking._id,
    reporterUserId: new Types.ObjectId(String(params.farmerUserId)),
    againstProviderId: booking.providerId,
    category: params.category,
    description: params.description.trim(),
    status: 'OPEN',
  });

  const populated = await YantraComplaint.findById(created._id)
    .select('-adminNotes -resolvedBy')
    .populate('bookingId', 'bookingCode serviceDate status')
    .populate('againstProviderId', 'ownerOrBusinessName')
    .lean();

  return toFarmerComplaintDto((populated || created.toObject()) as Record<string, any>);
}

export async function listFarmerOwnComplaints(
  farmerUserId: Types.ObjectId | string,
  filters: { status?: ComplaintStatus; page?: number; limit?: number } = {}
) {
  const query: Record<string, unknown> = {
    reporterUserId: new Types.ObjectId(String(farmerUserId)),
  };
  if (filters.status) {
    query.status = filters.status;
  }

  const page = Math.max(1, filters.page || 1);
  const limit = Math.min(50, Math.max(1, filters.limit || 10));

  const [total, rawComplaints] = await Promise.all([
    YantraComplaint.countDocuments(query),
    YantraComplaint.find(query)
      .select('-adminNotes -resolvedBy')
      .populate('bookingId', 'bookingCode serviceDate status')
      .populate('againstProviderId', 'ownerOrBusinessName')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  return {
    complaints: rawComplaints.map((c) => toFarmerComplaintDto(c as Record<string, any>)),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}
