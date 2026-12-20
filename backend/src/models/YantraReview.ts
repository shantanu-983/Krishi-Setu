/**
 * ============================================================================
 * MODEL: YantraReview (`yantrareviews` collection)
 * PURPOSE: Booking `COMPLETED` hone ke baad farmer dwara di gayi machine aur
 *          operator rating (1–5) + optional comment.
 *
 * RELATIONSHIPS & INTEGRITY:
 *   - `bookingId -> MachineryBooking` (UNIQUE: 1 booking par max 1 review).
 *   - `farmerUserId -> User`, `providerId -> MachineryProvider`, `listingId -> MachineryListing`.
 *   - `moderationStatus`: Admin review hide/restore kar sakta hai bina raw rating delete kiye.
 *   - Indexes: `{ listingId, moderationStatus, createdAt: -1 }`, `{ providerId, moderationStatus }`.
 * ============================================================================
 */
import { Schema, model, Document, Types } from 'mongoose';

export type ReviewModerationStatus = 'VISIBLE' | 'HIDDEN_BY_ADMIN';

export interface IYantraReview extends Document {
  bookingId: Types.ObjectId;
  farmerUserId: Types.ObjectId;
  providerId: Types.ObjectId;
  listingId: Types.ObjectId;
  machineRating: number;
  operatorRating: number;
  overallRating: number;
  comment?: string;
  moderationStatus: ReviewModerationStatus;
  moderatedBy?: Types.ObjectId;
  moderationReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const yantraReviewSchema = new Schema<IYantraReview>(
  {
    bookingId: {
      type: Schema.Types.ObjectId,
      ref: 'MachineryBooking',
      required: true,
      unique: true,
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
    machineRating: { type: Number, required: true, min: 1, max: 5 },
    operatorRating: { type: Number, required: true, min: 1, max: 5 },
    overallRating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true, maxlength: 800 },
    moderationStatus: {
      type: String,
      required: true,
      enum: ['VISIBLE', 'HIDDEN_BY_ADMIN'],
      default: 'VISIBLE',
      index: true,
    },
    moderatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    moderationReason: { type: String, trim: true, maxlength: 400 },
  },
  { timestamps: true }
);

yantraReviewSchema.index({ listingId: 1, moderationStatus: 1, createdAt: -1 });
yantraReviewSchema.index({ providerId: 1, moderationStatus: 1 });

export const YantraReview = model<IYantraReview>('YantraReview', yantraReviewSchema);
