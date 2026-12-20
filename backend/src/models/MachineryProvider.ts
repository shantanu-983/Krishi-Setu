/**
 * ============================================================================
 * MODEL: MachineryProvider (`machineryproviders` collection)
 * PURPOSE: Krishi Yantra provider profile (`INDIVIDUAL_OWNER` ya `RENTAL_BUSINESS`/CHC).
 *          Kisan ka existing `User` account hi unique `userId` ke through provider banta hai.
 *
 * SECURITY & INDEXES:
 *   - `userId`: Unique 1:1 link to `User` (user schema ka `role` unchanged rehta hai).
 *   - `kycDocuments`: `select: false` — private documents sirf authorized owner/admin endpoint se milte hain.
 *   - `verificationStatus`: Admin verify kare tabhi provider active listing approve kara sakta hai.
 *   - Indexes: `location: '2dsphere'` (sparse), `{ verificationStatus, address.state, address.district }`, `address.pinCode`.
 * ============================================================================
 */
import { Schema, model, Document, Types } from 'mongoose';

export type ProviderType = 'INDIVIDUAL_OWNER' | 'RENTAL_BUSINESS';
export type ProviderVerificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED' | 'SUSPENDED';

export interface IProviderKycDocument {
  docId: string;
  docType: 'IDENTITY_ID' | 'MACHINERY_RC' | 'CHC_REGISTRATION' | 'ADDRESS_PROOF' | 'OTHER';
  fileKey: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: Date;
}

export interface IMachineryProvider extends Document {
  userId: Types.ObjectId;
  providerType: ProviderType;
  ownerOrBusinessName: string;
  contactPhone: string;
  altPhone?: string;
  address: {
    line1: string;
    state: string;
    district: string;
    tehsil?: string;
    village?: string;
    pinCode: string;
  };
  latitude?: number;
  longitude?: number;
  location?: {
    type: 'Point';
    coordinates: [number, number]; // [longitude, latitude]
  };
  coordinatesVerified: boolean;
  serviceRadiusKm: number;
  kycDocuments?: IProviderKycDocument[]; // Excluded by default (select: false)
  verificationStatus: ProviderVerificationStatus;
  verifiedBy?: Types.ObjectId;
  verifiedAt?: Date;
  suspendedAt?: Date;
  rejectionReason?: string;
  suspensionReason?: string;
  ratingAverage: number;
  ratingCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const kycDocumentSchema = new Schema<IProviderKycDocument>(
  {
    docId: { type: String, required: true },
    docType: {
      type: String,
      required: true,
      enum: ['IDENTITY_ID', 'MACHINERY_RC', 'CHC_REGISTRATION', 'ADDRESS_PROOF', 'OTHER'],
    },
    fileKey: { type: String, required: true },
    originalName: { type: String, required: true, maxlength: 200 },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true, min: 1 },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const machineryProviderSchema = new Schema<IMachineryProvider>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    providerType: {
      type: String,
      required: true,
      enum: ['INDIVIDUAL_OWNER', 'RENTAL_BUSINESS'],
    },
    ownerOrBusinessName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 140,
    },
    contactPhone: {
      type: String,
      required: true,
      trim: true,
      match: [/^[6-9]\d{9}$/, 'Valid 10-digit Indian mobile number required'],
    },
    altPhone: {
      type: String,
      trim: true,
      match: [/^[6-9]\d{9}$/, 'Valid 10-digit Indian mobile number required'],
    },
    address: {
      line1: { type: String, required: true, trim: true, maxlength: 250 },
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
    kycDocuments: {
      type: [kycDocumentSchema],
      default: [],
      select: false,
    },
    verificationStatus: {
      type: String,
      required: true,
      enum: ['PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED'],
      default: 'PENDING',
      index: true,
    },
    verifiedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    verifiedAt: { type: Date },
    suspendedAt: { type: Date },
    rejectionReason: { type: String, trim: true, maxlength: 500 },
    suspensionReason: { type: String, trim: true, maxlength: 500 },
    ratingAverage: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

machineryProviderSchema.pre('save', function () {
  if (this.longitude != null && this.latitude != null) {
    this.location = {
      type: 'Point',
      coordinates: [this.longitude, this.latitude],
    };
  } else {
    this.location = undefined;
  }
});

machineryProviderSchema.index({ location: '2dsphere' }, { sparse: true });
machineryProviderSchema.index({ verificationStatus: 1, 'address.state': 1, 'address.district': 1 });
machineryProviderSchema.index({ 'address.pinCode': 1 });

export const MachineryProvider = model<IMachineryProvider>(
  'MachineryProvider',
  machineryProviderSchema
);
