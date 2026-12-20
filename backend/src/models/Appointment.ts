/**
 * ============================================================================
 * MODEL: Appointment (`appointments` collection)
 * PURPOSE: Farmer ke scheduled visits aur consultations (Mandi visit, Expert
 *          consultation, etc.) store karta hai Farming Schedule tab ke liye.
 *
 * RELATIONSHIPS & INDEXES:
 *   - `userId -> User`.
 *   - Compound indexes `{ userId, scheduledDate }` aur `{ userId, status, scheduledDate }`.
 * ============================================================================
 */
import { Schema, model, Document, Types } from 'mongoose';

export const APPOINTMENT_TYPES = [
  'MANDI_VISIT',
  'EXPERT_CONSULTATION',
  'OTHER',
] as const;

export const APPOINTMENT_STATUSES = [
  'SCHEDULED',
  'COMPLETED',
  'CANCELLED',
] as const;

export type AppointmentType = (typeof APPOINTMENT_TYPES)[number];
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export interface IAppointment extends Document {
  userId: Types.ObjectId;
  title: string;
  appointmentType: AppointmentType;
  scheduledDate: Date;
  startTime?: string;
  endTime?: string;
  location?: string;
  relatedCrop?: string;
  notes?: string;
  status: AppointmentStatus;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const appointmentSchema = new Schema<IAppointment>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 200,
    },
    appointmentType: {
      type: String,
      required: true,
      enum: APPOINTMENT_TYPES,
      default: 'MANDI_VISIT',
      index: true,
    },
    scheduledDate: {
      type: Date,
      required: true,
      index: true,
    },
    startTime: {
      type: String,
      trim: true,
      maxlength: 10,
    },
    endTime: {
      type: String,
      trim: true,
      maxlength: 10,
    },
    location: {
      type: String,
      trim: true,
      maxlength: 200,
    },
    relatedCrop: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    status: {
      type: String,
      required: true,
      enum: APPOINTMENT_STATUSES,
      default: 'SCHEDULED',
      index: true,
    },
    completedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

appointmentSchema.index({ userId: 1, scheduledDate: 1 });
appointmentSchema.index({ userId: 1, status: 1, scheduledDate: 1 });

export const Appointment = model<IAppointment>('Appointment', appointmentSchema);
