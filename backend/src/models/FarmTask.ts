/**
 * ============================================================================
 * MODEL: FarmTask (`farmtasks` collection)
 * PURPOSE: Farmer ki personal kheti worklist / task tracker (Sowing, Irrigation,
 *          Fertilizer, Harvesting, etc.) with priority aur completion tracking.
 *
 * RELATIONSHIPS & INDEXES:
 *   - `userId -> User` (strictly per-user isolated queries).
 *   - Indexes: `{ userId, dueDate }`, `{ userId, completed }`, `{ userId, category, dueDate }`.
 * ============================================================================
 */
import { Schema, model, Document, Types } from 'mongoose';

export const TASK_CATEGORIES = [
  'SOWING',
  'IRRIGATION',
  'FERTILIZER',
  'PEST_CONTROL',
  'WEED_MANAGEMENT',
  'HARVESTING',
  'SOIL_TESTING',
  'CUSTOM',
  'GENERAL',
] as const;

export type TaskCategory = (typeof TASK_CATEGORIES)[number];
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface IFarmTask extends Document {
  userId?: Types.ObjectId;
  title: string;
  cropName?: string;
  category: TaskCategory;
  priority: TaskPriority;
  dueDate: Date;
  startTime?: string;
  endTime?: string;
  location?: string;
  completed: boolean;
  completedAt?: Date;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const farmTaskSchema = new Schema<IFarmTask>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    cropName: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    category: {
      type: String,
      enum: TASK_CATEGORIES,
      default: 'GENERAL',
      index: true,
    },
    priority: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH'],
      default: 'MEDIUM',
    },
    dueDate: {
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
    completed: {
      type: Boolean,
      default: false,
      index: true,
    },
    completedAt: {
      type: Date,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
  },
  {
    timestamps: true,
  }
);

farmTaskSchema.index({ userId: 1, dueDate: 1 });
farmTaskSchema.index({ userId: 1, completed: 1 });
farmTaskSchema.index({ userId: 1, category: 1, dueDate: 1 });

export const FarmTask = model<IFarmTask>('FarmTask', farmTaskSchema);
