/**
 * ============================================================================
 * MODEL: MachineryCatalogueItem (`machinerycatalogueitems` collection)
 * PURPOSE: 24 standardized reference machine templates (e.g. Rotavator, Harvester).
 *          Ye sirf template reference hai — asli provider rental inventory `MachineryListing` mein hoti hai.
 *
 * RELATIONSHIPS & INDEXES:
 *   - `categoryRef -> MachineryCategory`, `createdBy -> User`.
 *   - `operatorRequiredByPolicy`: Immutable `true` (har booking mein operator zaroori).
 *   - Indexes: Unique `code`, `{ category, isActive }`, aur text index `{ nameEn, nameHi }`.
 * ============================================================================
 */
import { Schema, model, Document, Types } from 'mongoose';
import { MACHINERY_CATEGORY_CODES, MachineryCategoryCode } from './MachineryCategory';

export const PRICING_UNITS = ['HOUR', 'DAY', 'ACRE'] as const;
export type PricingUnit = (typeof PRICING_UNITS)[number];

export interface IMachineryCatalogueItem extends Document {
  code: string;
  category: MachineryCategoryCode;
  categoryRef?: Types.ObjectId;
  nameEn: string;
  nameHi: string;
  descriptionEn: string;
  descriptionHi: string;
  supportedUnits: PricingUnit[];
  defaultHoursPerAcre: number;
  operatorRequiredByPolicy: boolean;
  isActive: boolean;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const machineryCatalogueItemSchema = new Schema<IMachineryCatalogueItem>(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: 60,
    },
    category: {
      type: String,
      required: true,
      enum: MACHINERY_CATEGORY_CODES,
      index: true,
    },
    categoryRef: {
      type: Schema.Types.ObjectId,
      ref: 'MachineryCategory',
    },
    nameEn: { type: String, required: true, trim: true, maxlength: 120 },
    nameHi: { type: String, required: true, trim: true, maxlength: 120 },
    descriptionEn: { type: String, required: true, trim: true, maxlength: 600 },
    descriptionHi: { type: String, required: true, trim: true, maxlength: 600 },
    supportedUnits: {
      type: [{ type: String, enum: PRICING_UNITS }],
      required: true,
      validate: {
        validator: (arr: PricingUnit[]) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one supported pricing unit is required',
      },
    },
    defaultHoursPerAcre: {
      type: Number,
      default: 1.5,
      min: 0.5,
      max: 12,
    },
    operatorRequiredByPolicy: {
      type: Boolean,
      default: true,
      immutable: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

machineryCatalogueItemSchema.index({ category: 1, isActive: 1 });
machineryCatalogueItemSchema.index({ nameEn: 'text', nameHi: 'text' });

export const MachineryCatalogueItem = model<IMachineryCatalogueItem>(
  'MachineryCatalogueItem',
  machineryCatalogueItemSchema
);
