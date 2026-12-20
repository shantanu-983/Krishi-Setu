/**
 * ============================================================================
 * MODEL: SchemeAuditLog (`schemeauditlogs` collection)
 * PURPOSE: Admin dwara Government Schemes par kiye gaye CREATE, UPDATE,
 *          STATUS_CHANGE, VERIFY, aur DEACTIVATE actions ka field-level history log.
 *
 * RELATIONSHIPS & INDEXES:
 *   - `schemeId -> GovernmentScheme`.
 *   - Compound index `{ schemeId, timestamp: -1 }` latest audit trail dikhane ke liye.
 * ============================================================================
 */
import { Schema, model, Document, Types } from 'mongoose';

export type SchemeAuditAction =
  | 'CREATE'
  | 'UPDATE'
  | 'STATUS_CHANGE'
  | 'VERIFY'
  | 'DEACTIVATE';

export interface ISchemeFieldChange {
  field: string;
  previousValue: unknown;
  newValue: unknown;
}

export interface ISchemeAuditLog extends Document {
  schemeId: Types.ObjectId;
  schemeCode: string;
  schemeName: string;
  action: SchemeAuditAction;
  changedBy: string;
  changedByRole: string;
  changes: ISchemeFieldChange[];
  note?: string;
  timestamp: Date;
}

const schemeFieldChangeSchema = new Schema<ISchemeFieldChange>(
  {
    field: { type: String, required: true },
    previousValue: { type: Schema.Types.Mixed },
    newValue: { type: Schema.Types.Mixed },
  },
  { _id: false }
);

const schemeAuditLogSchema = new Schema<ISchemeAuditLog>(
  {
    schemeId: { type: Schema.Types.ObjectId, ref: 'GovernmentScheme', required: true, index: true },
    schemeCode: { type: String, required: true, uppercase: true, trim: true, index: true },
    schemeName: { type: String, required: true },
    action: {
      type: String,
      required: true,
      enum: ['CREATE', 'UPDATE', 'STATUS_CHANGE', 'VERIFY', 'DEACTIVATE'],
      index: true,
    },
    changedBy: { type: String, required: true },
    changedByRole: { type: String, default: 'admin' },
    changes: { type: [schemeFieldChangeSchema], default: [] },
    note: String,
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false }
);

schemeAuditLogSchema.index({ schemeId: 1, timestamp: -1 });

export const SchemeAuditLog = model<ISchemeAuditLog>('SchemeAuditLog', schemeAuditLogSchema);
