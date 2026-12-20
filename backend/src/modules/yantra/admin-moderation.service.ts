/**
 * Krishi Yantra Admin Moderation, Overview & Audit Log Service
 *
 * Yeh file Admin Dashboard ke liye platform summary counts (zero fake revenue),
 * review visibility moderation (with keyed rating recalculation), complaint status handling,
 * aur KYC/secret-redacted audit logs listing provide karti hai.
 */
import mongoose, { Types } from 'mongoose';
import { MachineryProvider, ProviderVerificationStatus } from '../../models/MachineryProvider';
import { MachineryListing, ListingApprovalStatus } from '../../models/MachineryListing';
import { BOOKING_STATUSES, BookingStatus, MachineryBooking } from '../../models/MachineryBooking';
import { MachineryOperator } from '../../models/MachineryOperator';
import { YantraReview, ReviewModerationStatus } from '../../models/YantraReview';
import { ComplaintCategory, ComplaintStatus, YantraComplaint } from '../../models/YantraComplaint';
import { YantraAuditAction, YantraAuditLog } from '../../models/YantraAuditLog';
import { AppError, NotFoundError, ValidationError } from '../../shared/errors';
import { recordYantraAuditLog } from './audit.service';
import { expireStalePendingBookings } from './booking-hold.service';
import { withKeyedLocks } from './yantra-lock';

export interface AdminActor {
  userId?: Types.ObjectId | string;
  role: 'admin' | 'system';
}

const MAX_AUDIT_SANITIZE_DEPTH = 20;

function isSensitiveAuditKey(key: string): boolean {
  const lower = key.toLowerCase();
  return (
    lower.includes('filekey') ||
    lower.includes('password') ||
    lower.includes('secret') ||
    lower === 'token' ||
    lower.endsWith('token') ||
    lower.startsWith('token') ||
    lower === 'jwt' ||
    lower.includes('apikey') ||
    lower.includes('api_key') ||
    lower.includes('admin_api_key') ||
    lower === 'x-admin-key' ||
    lower.includes('kycdocument') ||
    lower.includes('kycpath') ||
    lower.includes('licensenumber')
  );
}

function isSensitiveAuditString(val: string): boolean {
  return (
    /(?:^|\s)Bearer\s+[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+/i.test(val) ||
    /(?:uploads[\\/]+yantra[\\/]+kyc)/i.test(val)
  );
}

function sanitizeAuditValue(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value;
  if (depth > MAX_AUDIT_SANITIZE_DEPTH) return '[REDACTED_DEPTH]';
  if (typeof value === 'string') {
    return isSensitiveAuditString(value) ? '[REDACTED]' : value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeAuditValue(item, depth + 1));
  }
  if (typeof value === 'object' && !(value instanceof Date)) {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (isSensitiveAuditKey(key)) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = sanitizeAuditValue(val, depth + 1);
      }
    }
    return out;
  }
  return value;
}

/**
 * A1: Database se nikle asli Admin Overview counts (koi fake revenue ya synthetic trends nahi)
 */
export async function getAdminPlatformOverview() {
  await expireStalePendingBookings();

  const [
    providerAgg,
    listingAgg,
    bookingAgg,
    operatorAgg,
    reviewAgg,
    complaintAgg,
  ] = await Promise.all([
    MachineryProvider.aggregate([
      { $group: { _id: '$verificationStatus', count: { $sum: 1 } } },
    ]),
    MachineryListing.aggregate([
      { $group: { _id: '$approvalStatus', count: { $sum: 1 } } },
    ]),
    MachineryBooking.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    MachineryOperator.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    YantraReview.aggregate([
      { $group: { _id: '$moderationStatus', count: { $sum: 1 } } },
    ]),
    YantraComplaint.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
  ]);

  const providers: Record<'total' | ProviderVerificationStatus, number> = {
    total: 0,
    PENDING: 0,
    VERIFIED: 0,
    REJECTED: 0,
    SUSPENDED: 0,
  };
  for (const row of providerAgg) {
    const count = Number(row.count) || 0;
    providers.total += count;
    if (row._id && row._id in providers) {
      providers[row._id as ProviderVerificationStatus] = count;
    }
  }

  const listings: Record<'total' | ListingApprovalStatus, number> = {
    total: 0,
    PENDING_APPROVAL: 0,
    APPROVED: 0,
    REJECTED: 0,
    SUSPENDED: 0,
  };
  for (const row of listingAgg) {
    const count = Number(row.count) || 0;
    listings.total += count;
    if (row._id && row._id in listings) {
      listings[row._id as ListingApprovalStatus] = count;
    }
  }

  const bookingByStatus: Record<BookingStatus, number> = {
    PENDING: 0,
    ACCEPTED: 0,
    REJECTED: 0,
    IN_PROGRESS: 0,
    COMPLETED: 0,
    CANCELLED: 0,
    EXPIRED: 0,
  };
  let totalBookings = 0;
  for (const row of bookingAgg) {
    const count = Number(row.count) || 0;
    totalBookings += count;
    if (row._id && (BOOKING_STATUSES as readonly string[]).includes(row._id)) {
      bookingByStatus[row._id as BookingStatus] = count;
    }
  }

  let totalOperators = 0;
  let activeOperators = 0;
  for (const row of operatorAgg) {
    const count = Number(row.count) || 0;
    totalOperators += count;
    if (row._id === 'ACTIVE') activeOperators = count;
  }

  const reviews = { total: 0, VISIBLE: 0, HIDDEN_BY_ADMIN: 0 };
  for (const row of reviewAgg) {
    const count = Number(row.count) || 0;
    reviews.total += count;
    if (row._id === 'VISIBLE') reviews.VISIBLE = count;
    else if (row._id === 'HIDDEN_BY_ADMIN') reviews.HIDDEN_BY_ADMIN = count;
  }

  const complaints = { total: 0, OPEN: 0, UNDER_REVIEW: 0, RESOLVED: 0 };
  for (const row of complaintAgg) {
    const count = Number(row.count) || 0;
    complaints.total += count;
    if (row._id === 'OPEN') complaints.OPEN = count;
    else if (row._id === 'UNDER_REVIEW') complaints.UNDER_REVIEW = count;
    else if (row._id === 'RESOLVED') complaints.RESOLVED = count;
  }

  return {
    providers,
    listings,
    bookings: {
      total: totalBookings,
      byStatus: bookingByStatus,
    },
    operators: {
      total: totalOperators,
      active: activeOperators,
    },
    reviews,
    complaints,
  };
}

/**
 * Listing aur uske provider ka `ratingAverage` aur `ratingCount` sirf VISIBLE reviews se dobara calculate karta hai
 */
export async function recalculateVisibleRatings(listingId: Types.ObjectId, providerId: Types.ObjectId) {
  const [listingAgg, providerAgg] = await Promise.all([
    YantraReview.aggregate([
      { $match: { listingId, moderationStatus: 'VISIBLE' } },
      {
        $group: {
          _id: null,
          avg: { $avg: '$overallRating' },
          count: { $sum: 1 },
        },
      },
    ]),
    YantraReview.aggregate([
      { $match: { providerId, moderationStatus: 'VISIBLE' } },
      {
        $group: {
          _id: null,
          avg: { $avg: '$overallRating' },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const lCount = listingAgg[0]?.count || 0;
  const lAvg = lCount > 0 ? Math.round(Number(listingAgg[0].avg) * 100) / 100 : 0;
  const pCount = providerAgg[0]?.count || 0;
  const pAvg = pCount > 0 ? Math.round(Number(providerAgg[0].avg) * 100) / 100 : 0;

  await Promise.all([
    MachineryListing.updateOne({ _id: listingId }, { $set: { ratingAverage: lAvg, ratingCount: lCount } }),
    MachineryProvider.updateOne({ _id: providerId }, { $set: { ratingAverage: pAvg, ratingCount: pCount } }),
  ]);
}

export async function adminListReviews(filters: {
  moderationStatus?: ReviewModerationStatus;
  providerId?: string;
  listingId?: string;
  page?: number;
  limit?: number;
} = {}) {
  const query: Record<string, unknown> = {};
  if (filters.moderationStatus) query.moderationStatus = filters.moderationStatus;
  if (filters.providerId) {
    if (!mongoose.isValidObjectId(filters.providerId)) {
      throw new ValidationError('Invalid providerId filter.');
    }
    query.providerId = new Types.ObjectId(filters.providerId);
  }
  if (filters.listingId) {
    if (!mongoose.isValidObjectId(filters.listingId)) {
      throw new ValidationError('Invalid listingId filter.');
    }
    query.listingId = new Types.ObjectId(filters.listingId);
  }

  const page = Math.max(1, filters.page || 1);
  const limit = Math.min(50, Math.max(1, filters.limit || 20));

  const [total, reviews] = await Promise.all([
    YantraReview.countDocuments(query),
    YantraReview.find(query)
      .populate('farmerUserId', 'name phone')
      .populate('providerId', 'ownerOrBusinessName verificationStatus')
      .populate('listingId', 'titleEn titleHi brand modelName category')
      .populate('bookingId', 'bookingCode serviceDate')
      .populate('moderatedBy', 'name')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  return {
    reviews,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function adminModerateReview(
  actor: AdminActor,
  reviewId: string,
  input: { moderationStatus: ReviewModerationStatus; moderationReason?: string }
) {
  if (!mongoose.isValidObjectId(reviewId)) {
    throw new ValidationError('Invalid review ID.');
  }
  if (input.moderationStatus === 'HIDDEN_BY_ADMIN' && (!input.moderationReason || input.moderationReason.trim().length < 3)) {
    throw new ValidationError('A moderation reason (min 3 characters) is required when hiding a review.');
  }

  const initialReview = await YantraReview.findById(reviewId)
    .select('listingId providerId')
    .lean();
  if (!initialReview) {
    throw new NotFoundError('Yantra review');
  }

  return withKeyedLocks(
    [
      `listing:${String(initialReview.listingId)}`,
      `provider:${String(initialReview.providerId)}`,
    ],
    async () => {
      const review = await YantraReview.findById(reviewId);
      if (!review) {
        throw new NotFoundError('Yantra review');
      }

      const prevStatus = review.moderationStatus;
      review.moderationStatus = input.moderationStatus;
      review.moderatedBy =
        actor.userId && mongoose.isValidObjectId(actor.userId)
          ? new Types.ObjectId(String(actor.userId))
          : undefined;
      review.moderationReason =
        input.moderationStatus === 'HIDDEN_BY_ADMIN'
          ? input.moderationReason!.trim()
          : input.moderationReason?.trim() || undefined;

      await review.save();
      await recalculateVisibleRatings(review.listingId, review.providerId);

      await recordYantraAuditLog({
        actorUserId:
          actor.userId && mongoose.isValidObjectId(actor.userId) ? actor.userId : undefined,
        actorRole: actor.role,
        actionType: 'REVIEW_MODERATE',
        targetCollection: 'YantraReview',
        targetId: review._id as Types.ObjectId,
        previousValue: { moderationStatus: prevStatus },
        newValue: { moderationStatus: review.moderationStatus },
        reason: review.moderationReason,
      });

      const populated = await YantraReview.findById(review._id)
        .populate('farmerUserId', 'name phone')
        .populate('providerId', 'ownerOrBusinessName verificationStatus')
        .populate('listingId', 'titleEn titleHi brand modelName category ratingAverage ratingCount')
        .populate('bookingId', 'bookingCode serviceDate')
        .populate('moderatedBy', 'name')
        .lean();

      return populated || review;
    }
  );
}

export async function adminListComplaints(filters: {
  status?: ComplaintStatus;
  category?: ComplaintCategory;
  page?: number;
  limit?: number;
} = {}) {
  const query: Record<string, unknown> = {};
  if (filters.status) query.status = filters.status;
  if (filters.category) query.category = filters.category;

  const page = Math.max(1, filters.page || 1);
  const limit = Math.min(50, Math.max(1, filters.limit || 20));

  const [total, complaints] = await Promise.all([
    YantraComplaint.countDocuments(query),
    YantraComplaint.find(query)
      .populate('reporterUserId', 'name phone')
      .populate('againstProviderId', 'ownerOrBusinessName verificationStatus contactPhone')
      .populate('bookingId', 'bookingCode serviceDate status')
      .populate('resolvedBy', 'name')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  return {
    complaints,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

const VALID_COMPLAINT_TRANSITIONS: Record<ComplaintStatus, ComplaintStatus[]> = {
  OPEN: ['UNDER_REVIEW', 'RESOLVED'],
  UNDER_REVIEW: ['UNDER_REVIEW', 'RESOLVED'],
  RESOLVED: [],
};

export async function adminUpdateComplaint(
  actor: AdminActor,
  complaintId: string,
  input: { status: ComplaintStatus; adminNotes?: string }
) {
  if (!mongoose.isValidObjectId(complaintId)) {
    throw new ValidationError('Invalid complaint ID.');
  }

  const complaint = await YantraComplaint.findById(complaintId);
  if (!complaint) {
    throw new NotFoundError('Yantra complaint');
  }

  const prevStatus = complaint.status;
  const allowedNext = VALID_COMPLAINT_TRANSITIONS[prevStatus] || [];
  if (!allowedNext.includes(input.status)) {
    throw new AppError(
      409,
      'INVALID_STATE_TRANSITION',
      `Complaint cannot transition from ${prevStatus} to ${input.status}.`
    );
  }

  if (input.status === 'RESOLVED' && (!input.adminNotes || input.adminNotes.trim().length < 3)) {
    throw new ValidationError('Administrative resolution notes (min 3 characters) are required to resolve a complaint.');
  }

  complaint.status = input.status;
  if (input.adminNotes !== undefined) {
    complaint.adminNotes = input.adminNotes.trim();
  }
  if (input.status === 'RESOLVED') {
    complaint.resolvedBy =
      actor.userId && mongoose.isValidObjectId(actor.userId)
        ? new Types.ObjectId(String(actor.userId))
        : undefined;
    complaint.resolvedAt = new Date();
  }

  await complaint.save();

  await recordYantraAuditLog({
    actorUserId:
      actor.userId && mongoose.isValidObjectId(actor.userId) ? actor.userId : undefined,
    actorRole: actor.role,
    actionType: 'COMPLAINT_UPDATE',
    targetCollection: 'YantraComplaint',
    targetId: complaint._id as Types.ObjectId,
    previousValue: { status: prevStatus },
    newValue: { status: complaint.status },
    reason: input.adminNotes?.trim(),
  });

  const populated = await YantraComplaint.findById(complaint._id)
    .populate('reporterUserId', 'name phone')
    .populate('againstProviderId', 'ownerOrBusinessName verificationStatus contactPhone')
    .populate('bookingId', 'bookingCode serviceDate status')
    .populate('resolvedBy', 'name')
    .lean();

  return populated || complaint;
}

export async function adminListAuditLogs(filters: {
  actorRole?: 'farmer' | 'provider' | 'admin' | 'system';
  actionType?: YantraAuditAction;
  targetCollection?: string;
  targetId?: string;
  fromDate?: string;
  toDate?: string;
  page?: number;
  limit?: number;
} = {}) {
  const query: Record<string, unknown> = {};
  if (filters.actorRole) query.actorRole = filters.actorRole;
  if (filters.actionType) query.actionType = filters.actionType;
  if (filters.targetCollection && filters.targetCollection.trim()) {
    query.targetCollection = filters.targetCollection.trim();
  }
  if (filters.targetId && filters.targetId.trim()) {
    query.targetId = filters.targetId.trim();
  }

  if (filters.fromDate && filters.toDate && filters.fromDate > filters.toDate) {
    throw new ValidationError('fromDate must be on or before toDate.');
  }

  if (filters.fromDate || filters.toDate) {
    const range: Record<string, Date> = {};
    if (filters.fromDate) {
      range.$gte = new Date(`${filters.fromDate}T00:00:00.000+05:30`);
    }
    if (filters.toDate) {
      range.$lte = new Date(`${filters.toDate}T23:59:59.999+05:30`);
    }
    query.timestamp = range;
  }

  const page = Math.max(1, filters.page || 1);
  const limit = Math.min(50, Math.max(1, filters.limit || 20));

  const [total, rawLogs] = await Promise.all([
    YantraAuditLog.countDocuments(query),
    YantraAuditLog.find(query)
      .populate('actorUserId', 'name phone role')
      .sort({ timestamp: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  const logs = rawLogs.map((log) => ({
    _id: log._id,
    actorUserId: log.actorUserId,
    actorRole: log.actorRole,
    actionType: log.actionType,
    targetCollection: log.targetCollection,
    targetId: log.targetId,
    previousValue: sanitizeAuditValue(log.previousValue),
    newValue: sanitizeAuditValue(log.newValue),
    reason: log.reason,
    timestamp: log.timestamp,
  }));

  return {
    logs,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}
