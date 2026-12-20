/**
 * ============================================================================
 * MODEL: YantraComplaint (`yantracomplaints` collection)
 * PURPOSE: Machinery rental service issues (machine condition, operator no-show,
 *          overcharging, delay) ke liye farmer complaint/dispute tickets.
 *
 * RELATIONSHIPS & INDEXES:
 *   - `bookingId -> MachineryBooking`, `reporterUserId -> User`,
 *     `againstProviderId -> MachineryProvider`, `resolvedBy -> User`.
 *   - `adminNotes`: Sirf admin panel ko dikhta hai, farmer complaint list mein leak nahi hota.
 *   - Index: `{ status: 1, createdAt: -1 }`.
 * ============================================================================
 */
import { Schema, model, Document, Types } from 'mongoose';

export type ComplaintStatus = 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED';
export type ComplaintCategory =
  | 'MACHINE_CONDITION'
  | 'OPERATOR_NO_SHOW'
  | 'OVERCHARGING'
  | 'SERVICE_DELAY'
  | 'MISCONDUCT'
  | 'OTHER';

export interface IYantraComplaint extends Document {
  bookingId?: Types.ObjectId;
  reporterUserId: Types.ObjectId;
  againstProviderId?: Types.ObjectId;
  category: ComplaintCategory;
  description: string;
  status: ComplaintStatus;
  adminNotes?: string;
  resolvedBy?: Types.ObjectId;
  resolvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const yantraComplaintSchema = new Schema<IYantraComplaint>(
  {
    bookingId: {
      type: Schema.Types.ObjectId,
      ref: 'MachineryBooking',
      index: true,
    },
    reporterUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    againstProviderId: {
      type: Schema.Types.ObjectId,
      ref: 'MachineryProvider',
      index: true,
    },
    category: {
      type: String,
      required: true,
      enum: [
        'MACHINE_CONDITION',
        'OPERATOR_NO_SHOW',
        'OVERCHARGING',
        'SERVICE_DELAY',
        'MISCONDUCT',
        'OTHER',
      ],
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 1200,
    },
    status: {
      type: String,
      required: true,
      enum: ['OPEN', 'UNDER_REVIEW', 'RESOLVED'],
      default: 'OPEN',
      index: true,
    },
    adminNotes: { type: String, trim: true, maxlength: 800 },
    resolvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    resolvedAt: { type: Date },
  },
  { timestamps: true }
);

yantraComplaintSchema.index({ status: 1, createdAt: -1 });

export const YantraComplaint = model<IYantraComplaint>(
  'YantraComplaint',
  yantraComplaintSchema
);
