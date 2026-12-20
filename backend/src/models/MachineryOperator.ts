/**
 * ============================================================================
 * MODEL: MachineryOperator (`machineryoperators` collection)
 * PURPOSE: Provider ke verified machine drivers/operators, unki trained machinery
 *          skills, aur leave / blocked dates manage karta hai.
 *
 * PRIVACY & INDEXES:
 *   - `providerId -> MachineryProvider` (strictly single-provider ownership).
 *   - `licenseNumber`: `select: false` — public search ya farmer view mein leak nahi hota.
 *   - `skilledCatalogueIds -> MachineryCatalogueItem[]`.
 *   - Indexes: `{ providerId, status }`, `{ providerId, skilledCatalogueIds }`.
 * ============================================================================
 */
import { Schema, model, Document, Types } from 'mongoose';

export type OperatorStatus = 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE';

export interface IOperatorBlockedDate {
  date: string; // YYYY-MM-DD in IST
  reason?: string;
}

export interface IMachineryOperator extends Document {
  providerId: Types.ObjectId;
  fullName: string;
  phone: string;
  experienceYears: number;
  licenseNumber?: string;
  skilledCatalogueIds: Types.ObjectId[];
  status: OperatorStatus;
  blockedDates: IOperatorBlockedDate[];
  createdAt: Date;
  updatedAt: Date;
}

const blockedDateSchema = new Schema<IOperatorBlockedDate>(
  {
    date: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Blocked date must be in YYYY-MM-DD format'],
    },
    reason: { type: String, trim: true, maxlength: 200 },
  },
  { _id: false }
);

const machineryOperatorSchema = new Schema<IMachineryOperator>(
  {
    providerId: {
      type: Schema.Types.ObjectId,
      ref: 'MachineryProvider',
      required: true,
      index: true,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
      match: [/^[6-9]\d{9}$/, 'Valid 10-digit Indian mobile number required'],
    },
    experienceYears: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      max: 60,
    },
    licenseNumber: {
      type: String,
      trim: true,
      maxlength: 50,
      select: false,
    },
    skilledCatalogueIds: [
      {
        type: Schema.Types.ObjectId,
        ref: 'MachineryCatalogueItem',
      },
    ],
    status: {
      type: String,
      required: true,
      enum: ['ACTIVE', 'ON_LEAVE', 'INACTIVE'],
      default: 'ACTIVE',
      index: true,
    },
    blockedDates: {
      type: [blockedDateSchema],
      default: [],
    },
  },
  { timestamps: true }
);

machineryOperatorSchema.index({ providerId: 1, status: 1 });
machineryOperatorSchema.index({ providerId: 1, skilledCatalogueIds: 1 });

export const MachineryOperator = model<IMachineryOperator>(
  'MachineryOperator',
  machineryOperatorSchema
);
