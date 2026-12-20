/**
 * ============================================================================
 * MODEL: MachineryListing (`machinerylistings` collection)
 * PURPOSE: Provider ki real rental machine inventory (brand, condition, images,
 *          rate/charges per HOUR/DAY/ACRE, service area & rating aggregates).
 *
 * DISCOVERY & INDEXES:
 *   - `providerId -> MachineryProvider`, `catalogueItemId -> MachineryCatalogueItem`,
 *     `assignedOperatorIds -> MachineryOperator[]`, `approvedBy -> User`.
 *   - Public search mein sirf `approvalStatus: 'APPROVED'` + verified provider + active listings aati hain.
 *   - Indexes: `serviceLocation.location: '2dsphere'` (sparse), discovery compound index, pinCode, pricing.
 * ============================================================================
 */
import { Schema, model, Document, Types } from 'mongoose';
import { MACHINERY_CATEGORY_CODES, MachineryCategoryCode } from './MachineryCategory';
import { PRICING_UNITS, PricingUnit } from './MachineryCatalogueItem';

export type MachineCondition = 'EXCELLENT' | 'GOOD' | 'FAIR';
export type ListingApprovalStatus = 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';

export interface IListingImage {
  url: string;
  fileKey: string;
  caption?: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: Date;
}

export interface IMachineryListing extends Document {
  providerId: Types.ObjectId;
  catalogueItemId: Types.ObjectId;
  category: MachineryCategoryCode;
  titleEn: string;
  titleHi?: string;
  brand: string;
  modelName: string;
  manufacturingYear: number;
  condition: MachineCondition;
  descriptionEn?: string;
  descriptionHi?: string;
  images: IListingImage[];
  pricing: {
    unit: PricingUnit;
    rateInr: number;
    minBookingUnits: number;
    transportChargeInr: number;
    operatorChargeInr: number;
    otherChargeInr: number;
    otherChargeNote?: string;
    hoursPerAcre: number;
  };
  serviceArrangementNoteEn?: string;
  serviceArrangementNoteHi?: string;
  serviceLocation: {
    state: string;
    district: string;
    tehsil?: string;
    village?: string;
    pinCode: string;
    latitude?: number;
    longitude?: number;
    location?: {
      type: 'Point';
      coordinates: [number, number]; // [longitude, latitude]
    };
    coordinatesVerified: boolean;
    serviceRadiusKm: number;
  };
  assignedOperatorIds: Types.ObjectId[];
  isAvailableForBooking: boolean;
  approvalStatus: ListingApprovalStatus;
  approvedBy?: Types.ObjectId;
  approvedAt?: Date;
  rejectionReason?: string;
  suspensionReason?: string;
  ratingAverage: number;
  ratingCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const listingImageSchema = new Schema<IListingImage>(
  {
    url: { type: String, required: true },
    fileKey: { type: String, required: true },
    caption: { type: String, trim: true, maxlength: 150 },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true, min: 1 },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const machineryListingSchema = new Schema<IMachineryListing>(
  {
    providerId: {
      type: Schema.Types.ObjectId,
      ref: 'MachineryProvider',
      required: true,
      index: true,
    },
    catalogueItemId: {
      type: Schema.Types.ObjectId,
      ref: 'MachineryCatalogueItem',
      required: true,
      index: true,
    },
    category: {
      type: String,
      required: true,
      enum: MACHINERY_CATEGORY_CODES,
      index: true,
    },
    titleEn: { type: String, required: true, trim: true, maxlength: 150 },
    titleHi: { type: String, trim: true, maxlength: 150 },
    brand: { type: String, required: true, trim: true, maxlength: 80 },
    modelName: { type: String, required: true, trim: true, maxlength: 80 },
    manufacturingYear: {
      type: Number,
      required: true,
      min: 1980,
      max: 2030,
    },
    condition: {
      type: String,
      required: true,
      enum: ['EXCELLENT', 'GOOD', 'FAIR'],
    },
    descriptionEn: { type: String, trim: true, maxlength: 800 },
    descriptionHi: { type: String, trim: true, maxlength: 800 },
    images: {
      type: [listingImageSchema],
      default: [],
      validate: {
        validator: (arr: IListingImage[]) => arr.length <= 5,
        message: 'Maximum 5 images allowed per machinery listing',
      },
    },
    pricing: {
      unit: { type: String, required: true, enum: PRICING_UNITS },
      rateInr: { type: Number, required: true, min: 1 },
      minBookingUnits: { type: Number, default: 1, min: 1 },
      transportChargeInr: { type: Number, default: 0, min: 0 },
      operatorChargeInr: { type: Number, default: 0, min: 0 },
      otherChargeInr: { type: Number, default: 0, min: 0 },
      otherChargeNote: { type: String, trim: true, maxlength: 200 },
      hoursPerAcre: { type: Number, default: 1.5, min: 0.5, max: 12 },
    },
    serviceArrangementNoteEn: { type: String, trim: true, maxlength: 400 },
    serviceArrangementNoteHi: { type: String, trim: true, maxlength: 400 },
    serviceLocation: {
      state: { type: String, required: true, trim: true, maxlength: 100 },
      district: { type: String, required: true, trim: true, maxlength: 100 },
      tehsil: { type: String, trim: true, maxlength: 100 },
      village: { type: String, trim: true, maxlength: 100 },
      pinCode: {
        type: String,
        required: true,
        trim: true,
        match: [/^[1-9]\d{5}$/, 'Valid 6-digit Indian PIN code required'],
      },
      latitude: { type: Number, min: 6, max: 38 },
      longitude: { type: Number, min: 68, max: 98 },
      location: {
        type: {
          type: String,
          enum: ['Point'],
        },
        coordinates: {
          type: [Number],
        },
      },
      coordinatesVerified: { type: Boolean, default: false },
      serviceRadiusKm: { type: Number, required: true, default: 25, min: 1, max: 150 },
    },
    assignedOperatorIds: [
      {
        type: Schema.Types.ObjectId,
        ref: 'MachineryOperator',
      },
    ],
    isAvailableForBooking: { type: Boolean, default: true, index: true },
    approvalStatus: {
      type: String,
      required: true,
      enum: ['PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'SUSPENDED'],
      default: 'PENDING_APPROVAL',
      index: true,
    },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date },
    rejectionReason: { type: String, trim: true, maxlength: 500 },
    suspensionReason: { type: String, trim: true, maxlength: 500 },
    ratingAverage: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

machineryListingSchema.pre('save', function () {
  if (
    this.serviceLocation &&
    this.serviceLocation.longitude != null &&
    this.serviceLocation.latitude != null
  ) {
    this.serviceLocation.location = {
      type: 'Point',
      coordinates: [this.serviceLocation.longitude, this.serviceLocation.latitude],
    };
  } else if (this.serviceLocation) {
    this.serviceLocation.location = undefined;
  }
});

machineryListingSchema.index({ 'serviceLocation.location': '2dsphere' }, { sparse: true });
machineryListingSchema.index({
  approvalStatus: 1,
  isAvailableForBooking: 1,
  category: 1,
  'serviceLocation.state': 1,
  'serviceLocation.district': 1,
});
machineryListingSchema.index({ 'serviceLocation.pinCode': 1, approvalStatus: 1 });
machineryListingSchema.index({ 'pricing.unit': 1, 'pricing.rateInr': 1 });

export const MachineryListing = model<IMachineryListing>(
  'MachineryListing',
  machineryListingSchema
);
