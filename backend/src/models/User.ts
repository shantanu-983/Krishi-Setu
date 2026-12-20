/**
 * ============================================================================
 * MODEL: User (`users` collection)
 * PURPOSE: Registered farmer aur admin accounts, authentication credentials,
 *          farm profile, aur Yojana eligibility ke liye extended attributes.
 *
 * KEY FIELDS & RELATIONSHIPS:
 *   - `phone`: Unique 10-digit Indian mobile number (primary login ID).
 *   - `passwordHash`: `select: false` — normal queries mein kabhi wapas nahi aata.
 *   - `role`: Sirf `'farmer' | 'admin'` (Krishi Yantra provider role separate
 *     1:1 `MachineryProvider` profile se represent hota hai).
 *   - `villageId -> Village`: Optional link to pilot village.
 *   - Indexes: Unique `phone`, `role`, aur compound `{ state, district }`.
 * ============================================================================
 */
import { Schema, model, Document, Types } from 'mongoose';

export type UserRole = 'farmer' | 'admin';
export type FarmerCategoryType =
  | 'MARGINAL'
  | 'SMALL'
  | 'SEMI_MEDIUM'
  | 'MEDIUM'
  | 'LARGE'
  | 'LANDLESS';
export type LandOwnershipType = 'OWNER' | 'TENANT' | 'SHARECROPPER' | 'LEASED' | 'LANDLESS';
export type FarmingType = 'CONVENTIONAL' | 'ORGANIC' | 'NATURAL' | 'MIXED';
export type KccStatusType = 'ACTIVE' | 'NONE' | 'APPLIED';
export type SocialCategoryType = 'GENERAL' | 'OBC' | 'SC' | 'ST' | 'OTHER';
export type GenderType = 'MALE' | 'FEMALE' | 'OTHER';

export interface IUser extends Document {
  name: string;
  phone: string;
  passwordHash: string;
  role: UserRole;
  state?: string;
  district?: string;
  block?: string;
  villageId?: Types.ObjectId;
  villageName?: string;
  preferredLanguage?: 'en' | 'hi';
  farmSizeAcres?: number;
  soilType?: string;
  soilPh?: number;
  irrigationSource?: string;
  primaryCrops?: string[];
  // Extended Farmer Profile Fields (for Personalized Yojana Eligibility)
  age?: number;
  gender?: GenderType;
  socialCategory?: SocialCategoryType;
  farmerCategory?: FarmerCategoryType | string;
  landOwnershipStatus?: LandOwnershipType;
  isIrrigated?: boolean;
  currentSeason?: 'KHARIF' | 'RABI' | 'ZAID';
  horticultureCrops?: string[];
  farmingType?: FarmingType;
  livestockOwnership?: boolean;
  dairyActivity?: boolean;
  fisheriesActivity?: boolean;
  fpoMembership?: boolean;
  equipmentOwned?: string[];
  hasBankAccount?: boolean;
  kccStatus?: KccStatusType;
  pmKisanRegistered?: boolean;
  soilHealthCardAvailable?: boolean;
  hasElectricityConnection?: boolean;
  isIncomeTaxPayer?: boolean;
  isGovtOrExcludedCategory?: boolean;
  hasSocialSecurityCoverage?: boolean;
  landHeldBeforeFeb2019OrInherited?: boolean;
  landHeldBeforeAug2019?: boolean;
  isActive: boolean;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    phone: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
      match: [/^[6-9]\d{9}$/, 'Please provide a valid 10-digit Indian mobile number'],
    },
    passwordHash: {
      type: String,
      required: true,
      select: false, // Never return password hash in queries unless explicitly requested
    },
    role: {
      type: String,
      enum: ['farmer', 'admin'],
      default: 'farmer',
      index: true,
    },
    state: {
      type: String,
      trim: true,
    },
    district: {
      type: String,
      trim: true,
    },
    block: {
      type: String,
      trim: true,
    },
    villageId: {
      type: Schema.Types.ObjectId,
      ref: 'Village',
    },
    villageName: {
      type: String,
      trim: true,
    },
    preferredLanguage: {
      type: String,
      enum: ['en', 'hi'],
      default: 'en',
    },
    farmSizeAcres: {
      type: Number,
      min: 0,
      max: 10000,
    },
    soilType: {
      type: String,
      trim: true,
    },
    soilPh: {
      type: Number,
      min: 0,
      max: 14,
    },
    irrigationSource: {
      type: String,
      trim: true,
    },
    primaryCrops: {
      type: [String],
      default: [],
    },
    // Extended Farmer Profile Fields (privacy-safe: never stores Aadhaar or bank account number)
    age: {
      type: Number,
      min: 14,
      max: 120,
    },
    gender: {
      type: String,
      enum: ['MALE', 'FEMALE', 'OTHER'],
    },
    socialCategory: {
      type: String,
      enum: ['GENERAL', 'OBC', 'SC', 'ST', 'OTHER'],
    },
    farmerCategory: {
      type: String,
      trim: true,
    },
    landOwnershipStatus: {
      type: String,
      enum: ['OWNER', 'TENANT', 'SHARECROPPER', 'LEASED', 'LANDLESS'],
    },
    isIrrigated: {
      type: Boolean,
    },
    currentSeason: {
      type: String,
      enum: ['KHARIF', 'RABI', 'ZAID'],
    },
    horticultureCrops: {
      type: [String],
      default: [],
    },
    farmingType: {
      type: String,
      enum: ['CONVENTIONAL', 'ORGANIC', 'NATURAL', 'MIXED'],
    },
    livestockOwnership: {
      type: Boolean,
    },
    dairyActivity: {
      type: Boolean,
    },
    fisheriesActivity: {
      type: Boolean,
    },
    fpoMembership: {
      type: Boolean,
    },
    equipmentOwned: {
      type: [String],
      default: [],
    },
    hasBankAccount: {
      type: Boolean,
    },
    kccStatus: {
      type: String,
      enum: ['ACTIVE', 'NONE', 'APPLIED'],
    },
    pmKisanRegistered: {
      type: Boolean,
    },
    soilHealthCardAvailable: {
      type: Boolean,
    },
    hasElectricityConnection: {
      type: Boolean,
    },
    isIncomeTaxPayer: {
      type: Boolean,
    },
    isGovtOrExcludedCategory: {
      type: Boolean,
    },
    hasSocialSecurityCoverage: {
      type: Boolean,
    },
    landHeldBeforeFeb2019OrInherited: {
      type: Boolean,
    },
    landHeldBeforeAug2019: {
      type: Boolean,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastLoginAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

userSchema.index({ state: 1, district: 1 });

export const User = model<IUser>('User', userSchema);
