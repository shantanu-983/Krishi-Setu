/**
 * ============================================================================
 * MODEL: YantraAuditLog (`yantraauditlogs` collection)
 * PURPOSE: Krishi Yantra ke sensitive operations (KYC upload/access/delete,
 *          provider verification, listing approval, bookings, moderation) ka audit log.
 *
 * SECURITY: Admin audit log endpoint response bhejte waqt nested `fileKey`, `token`,
 *           `secret`, `password`, etc. ko recursively redact karta hai.
 * ============================================================================
 */
import { Schema, model, Document, Types } from 'mongoose';

export type YantraAuditAction =
  | 'CATALOGUE_CREATE'
  | 'CATALOGUE_UPDATE'
  | 'CATALOGUE_STATUS'
  | 'PROVIDER_REGISTER'
  | 'PROVIDER_UPDATE'
  | 'PROVIDER_RESUBMIT'
  | 'PROVIDER_VERIFY'
  | 'PROVIDER_REJECT'
  | 'PROVIDER_SUSPEND'
  | 'LISTING_CREATE'
  | 'LISTING_IMAGE_DELETE'
  | 'LISTING_RESUBMIT'
  | 'LISTING_APPROVE'
  | 'LISTING_REJECT'
  | 'LISTING_SUSPEND'
  | 'BOOKING_TRANSITION'
  | 'COMPLAINT_UPDATE'
  | 'REVIEW_MODERATE'
  | 'KYC_UPLOAD'
  | 'KYC_ACCESS'
  | 'KYC_DELETE'
  | 'OPERATOR_CREATE'
  | 'OPERATOR_UPDATE'
  | 'OPERATOR_STATUS';

export interface IYantraAuditLog extends Document {
  actorUserId?: Types.ObjectId;
  actorRole: 'farmer' | 'provider' | 'admin' | 'system';
  actionType: YantraAuditAction;
  targetCollection: string;
  targetId: string;
  previousValue?: unknown;
  newValue?: unknown;
  reason?: string;
  timestamp: Date;
}

const yantraAuditLogSchema = new Schema<IYantraAuditLog>(
  {
    actorUserId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    actorRole: {
      type: String,
      required: true,
      enum: ['farmer', 'provider', 'admin', 'system'],
    },
    actionType: {
      type: String,
      required: true,
      enum: [
        'CATALOGUE_CREATE',
        'CATALOGUE_UPDATE',
        'CATALOGUE_STATUS',
        'PROVIDER_REGISTER',
        'PROVIDER_UPDATE',
        'PROVIDER_RESUBMIT',
        'PROVIDER_VERIFY',
        'PROVIDER_REJECT',
        'PROVIDER_SUSPEND',
        'LISTING_CREATE',
        'LISTING_IMAGE_DELETE',
        'LISTING_RESUBMIT',
        'LISTING_APPROVE',
        'LISTING_REJECT',
        'LISTING_SUSPEND',
        'BOOKING_TRANSITION',
        'COMPLAINT_UPDATE',
        'REVIEW_MODERATE',
        'KYC_UPLOAD',
        'KYC_ACCESS',
        'KYC_DELETE',
        'OPERATOR_CREATE',
        'OPERATOR_UPDATE',
        'OPERATOR_STATUS',
      ],
      index: true,
    },
    targetCollection: { type: String, required: true, trim: true },
    targetId: { type: String, required: true, trim: true, index: true },
    previousValue: { type: Schema.Types.Mixed },
    newValue: { type: Schema.Types.Mixed },
    reason: { type: String, trim: true, maxlength: 500 },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false }
);

yantraAuditLogSchema.index({ targetCollection: 1, targetId: 1, timestamp: -1 });

export const YantraAuditLog = model<IYantraAuditLog>(
  'YantraAuditLog',
  yantraAuditLogSchema
);
