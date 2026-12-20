/**
 * ============================================================================
 * MODEL: MachineryCategory (`machinerycategories` collection)
 * PURPOSE: Krishi Yantra marketplace ke 10 master equipment categories
 *          (Tractor, Harvesting, Irrigation, etc.) — immutable `code` aur bilingual names.
 *
 * INDEXES: Unique `code`, `isActive`, `displayOrder`.
 * ============================================================================
 */
import { Schema, model, Document } from 'mongoose';

export const MACHINERY_CATEGORY_CODES = [
  'TRACTOR_VEHICLE',
  'LAND_PREPARATION',
  'SOWING_PLANTING',
  'HARVESTING',
  'IRRIGATION',
  'FERTILIZER_SPRAYING',
  'WEED_MANAGEMENT',
  'POST_HARVEST',
  'HORTICULTURE',
  'AGRI_TRANSPORT',
] as const;

export type MachineryCategoryCode = (typeof MACHINERY_CATEGORY_CODES)[number];

export interface IMachineryCategory extends Document {
  code: MachineryCategoryCode;
  nameEn: string;
  nameHi: string;
  descriptionEn: string;
  descriptionHi: string;
  displayOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const machineryCategorySchema = new Schema<IMachineryCategory>(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      enum: MACHINERY_CATEGORY_CODES,
      trim: true,
    },
    nameEn: { type: String, required: true, trim: true, maxlength: 100 },
    nameHi: { type: String, required: true, trim: true, maxlength: 100 },
    descriptionEn: { type: String, required: true, trim: true, maxlength: 400 },
    descriptionHi: { type: String, required: true, trim: true, maxlength: 400 },
    displayOrder: { type: Number, required: true, min: 1, default: 1 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

machineryCategorySchema.index({ displayOrder: 1 });

export const MachineryCategory = model<IMachineryCategory>(
  'MachineryCategory',
  machineryCategorySchema
);
