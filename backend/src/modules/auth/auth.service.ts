/**
 * ============================================================================
 * MODULE: Authentication Service (`backend/src/modules/auth/auth.service.ts`)
 * PURPOSE: Account registration, password hashing (`bcryptjs`), JWT token
 *          generation, login verification, aur farmer profile management logic.
 *
 * DATABASE & SECURITY:
 *   - `User` model (`users` collection) ke saath interact karta hai.
 *   - `sanitizeUser()`: Response bhejne se pehle sirf safe fields pick karta hai
 *     taaki `passwordHash` kabhi API response mein leak na ho.
 * ============================================================================
 */
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import {
  User,
  IUser,
  UserRole,
  FarmerCategoryType,
  LandOwnershipType,
  FarmingType,
  KccStatusType,
  SocialCategoryType,
  GenderType,
} from '../../models/User';
import { config } from '../../config/env';
import { AuthenticationError, NotFoundError, ValidationError } from '../../shared/errors';

export interface ExtendedFarmerProfileFields {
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
}

export interface RegisterInput extends ExtendedFarmerProfileFields {
  name: string;
  phone: string;
  password: string;
  state?: string;
  district?: string;
  block?: string;
  villageId?: string;
  villageName?: string;
  preferredLanguage?: 'en' | 'hi';
  farmSizeAcres?: number;
  soilType?: string;
  soilPh?: number;
  irrigationSource?: string;
  primaryCrops?: string[];
}

export interface LoginInput {
  phone: string;
  password: string;
}

export interface UpdateProfileInput extends ExtendedFarmerProfileFields {
  name?: string;
  state?: string;
  district?: string;
  block?: string;
  villageId?: string;
  villageName?: string;
  preferredLanguage?: 'en' | 'hi';
  farmSizeAcres?: number;
  soilType?: string;
  soilPh?: number;
  irrigationSource?: string;
  primaryCrops?: string[];
}

export interface AuthResponse {
  user: {
    id: string;
    name: string;
    phone: string;
    role: UserRole;
    state?: string;
    district?: string;
    block?: string;
    villageId?: string;
    villageName?: string;
    preferredLanguage?: 'en' | 'hi';
    farmSizeAcres?: number;
    soilType?: string;
    soilPh?: number;
    irrigationSource?: string;
    primaryCrops?: string[];
    createdAt: string;
  } & ExtendedFarmerProfileFields;
  token: string;
}

/**
 * User document ko safe JSON profile object mein convert karta hai (passwordHash exclude rehta hai).
 */
function sanitizeUser(user: IUser) {
  return {
    id: String(user._id),
    name: user.name,
    phone: user.phone,
    role: user.role,
    state: user.state,
    district: user.district,
    block: user.block,
    villageId: user.villageId ? String(user.villageId) : undefined,
    villageName: user.villageName,
    preferredLanguage: user.preferredLanguage || 'en',
    farmSizeAcres: user.farmSizeAcres,
    soilType: user.soilType,
    soilPh: user.soilPh,
    irrigationSource: user.irrigationSource,
    primaryCrops: user.primaryCrops,
    age: user.age,
    gender: user.gender,
    socialCategory: user.socialCategory,
    farmerCategory: user.farmerCategory,
    landOwnershipStatus: user.landOwnershipStatus,
    isIrrigated: user.isIrrigated,
    currentSeason: user.currentSeason,
    horticultureCrops: user.horticultureCrops,
    farmingType: user.farmingType,
    livestockOwnership: user.livestockOwnership,
    dairyActivity: user.dairyActivity,
    fisheriesActivity: user.fisheriesActivity,
    fpoMembership: user.fpoMembership,
    equipmentOwned: user.equipmentOwned,
    hasBankAccount: user.hasBankAccount,
    kccStatus: user.kccStatus,
    pmKisanRegistered: user.pmKisanRegistered,
    soilHealthCardAvailable: user.soilHealthCardAvailable,
    hasElectricityConnection: user.hasElectricityConnection,
    isIncomeTaxPayer: user.isIncomeTaxPayer,
    isGovtOrExcludedCategory: user.isGovtOrExcludedCategory,
    hasSocialSecurityCoverage: user.hasSocialSecurityCoverage,
    landHeldBeforeFeb2019OrInherited: user.landHeldBeforeFeb2019OrInherited,
    landHeldBeforeAug2019: user.landHeldBeforeAug2019,
    createdAt: user.createdAt.toISOString(),
  };
}

/**
 * User ID, phone aur role ke saath signed JWT token generate karta hai (`JWT_EXPIRES_IN` validity).
 */
function generateToken(user: IUser): string {
  return jwt.sign(
    {
      userId: String(user._id),
      phone: user.phone,
      role: user.role,
    },
    config.JWT_SECRET,
    {
      expiresIn: config.JWT_EXPIRES_IN as any,
    }
  );
}

/**
 * Duplicate phone number check karke bcrypt password hash ke saath DB mein naya account banata hai.
 */
async function createAccountWithRole(
  input: RegisterInput,
  assignedRole: UserRole
): Promise<AuthResponse> {
  const cleanPhone = input.phone.trim();
  const existing = await User.findOne({ phone: cleanPhone });
  if (existing) {
    throw new ValidationError('A user with this mobile number already exists');
  }

  const saltRounds = 10;
  const passwordHash = await bcrypt.hash(input.password, saltRounds);

  const user = await User.create({
    name: input.name.trim(),
    phone: cleanPhone,
    passwordHash,
    role: assignedRole,
    state: input.state?.trim(),
    district: input.district?.trim(),
    block: input.block?.trim(),
    villageId: input.villageId || undefined,
    villageName: input.villageName?.trim(),
    preferredLanguage: input.preferredLanguage || 'en',
    farmSizeAcres: input.farmSizeAcres,
    soilType: input.soilType?.trim(),
    soilPh: input.soilPh,
    irrigationSource: input.irrigationSource?.trim(),
    primaryCrops: input.primaryCrops || [],
    age: input.age,
    gender: input.gender,
    socialCategory: input.socialCategory,
    farmerCategory: input.farmerCategory,
    landOwnershipStatus: input.landOwnershipStatus,
    isIrrigated: input.isIrrigated,
    currentSeason: input.currentSeason,
    horticultureCrops: input.horticultureCrops || [],
    farmingType: input.farmingType,
    livestockOwnership: input.livestockOwnership,
    dairyActivity: input.dairyActivity,
    fisheriesActivity: input.fisheriesActivity,
    fpoMembership: input.fpoMembership,
    equipmentOwned: input.equipmentOwned || [],
    hasBankAccount: input.hasBankAccount,
    kccStatus: input.kccStatus,
    pmKisanRegistered: input.pmKisanRegistered,
    soilHealthCardAvailable: input.soilHealthCardAvailable,
    hasElectricityConnection: input.hasElectricityConnection,
    isIncomeTaxPayer: input.isIncomeTaxPayer,
    isGovtOrExcludedCategory: input.isGovtOrExcludedCategory,
    hasSocialSecurityCoverage: input.hasSocialSecurityCoverage,
    landHeldBeforeFeb2019OrInherited: input.landHeldBeforeFeb2019OrInherited,
    landHeldBeforeAug2019: input.landHeldBeforeAug2019,
  });

  const token = generateToken(user);
  return {
    user: sanitizeUser(user),
    token,
  };
}

/**
 * Public farmer registration — input kuch bhi ho, role hamesha 'farmer' set karta hai.
 */
export async function registerUser(input: RegisterInput): Promise<AuthResponse> {
  return createAccountWithRole(input, 'farmer');
}

/**
 * Protected admin provisioning helper — sirf authorized admin APIs ya server CLI scripts ke liye.
 */
export async function provisionAdminUser(input: RegisterInput): Promise<AuthResponse> {
  return createAccountWithRole(input, 'admin');
}

/**
 * Mobile number aur password verify karke `lastLoginAt` update karta hai aur JWT return karta hai.
 */
export async function loginUser(input: LoginInput): Promise<AuthResponse> {
  const cleanPhone = input.phone.trim();
  const user = await User.findOne({ phone: cleanPhone }).select('+passwordHash');
  if (!user || !user.isActive) {
    throw new AuthenticationError('Invalid mobile number or password');
  }

  const isMatch = await bcrypt.compare(input.password, user.passwordHash);
  if (!isMatch) {
    throw new AuthenticationError('Invalid mobile number or password');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const token = generateToken(user);
  return {
    user: sanitizeUser(user),
    token,
  };
}

/**
 * Logged-in user ki current profile database se fetch karta hai (`villageId` populate karke).
 */
export async function getUserProfile(userId: string) {
  const user = await User.findById(userId).populate('villageId', 'name district state block');
  if (!user || !user.isActive) {
    throw new NotFoundError('User profile');
  }
  return sanitizeUser(user);
}

/**
 * Logged-in farmer ki profile aur extended Yojana eligibility fields update karke save karta hai.
 */
export async function updateUserProfile(userId: string, updates: UpdateProfileInput) {
  const user = await User.findById(userId);
  if (!user || !user.isActive) {
    throw new NotFoundError('User profile');
  }

  if (updates.name !== undefined) user.name = updates.name.trim();
  if (updates.state !== undefined) user.state = updates.state.trim();
  if (updates.district !== undefined) user.district = updates.district.trim();
  if (updates.block !== undefined) user.block = updates.block.trim();
  if (updates.villageId !== undefined) user.villageId = updates.villageId as any;
  if (updates.villageName !== undefined) user.villageName = updates.villageName.trim();
  if (updates.preferredLanguage !== undefined) user.preferredLanguage = updates.preferredLanguage;
  if (updates.farmSizeAcres !== undefined) user.farmSizeAcres = updates.farmSizeAcres;
  if (updates.soilType !== undefined) user.soilType = updates.soilType.trim();
  if (updates.soilPh !== undefined) user.soilPh = updates.soilPh;
  if (updates.irrigationSource !== undefined) user.irrigationSource = updates.irrigationSource.trim();
  if (updates.primaryCrops !== undefined) user.primaryCrops = updates.primaryCrops;
  if (updates.age !== undefined) user.age = updates.age;
  if (updates.gender !== undefined) user.gender = updates.gender;
  if (updates.socialCategory !== undefined) user.socialCategory = updates.socialCategory;
  if (updates.farmerCategory !== undefined) user.farmerCategory = updates.farmerCategory;
  if (updates.landOwnershipStatus !== undefined) user.landOwnershipStatus = updates.landOwnershipStatus;
  if (updates.isIrrigated !== undefined) user.isIrrigated = updates.isIrrigated;
  if (updates.currentSeason !== undefined) user.currentSeason = updates.currentSeason;
  if (updates.horticultureCrops !== undefined) user.horticultureCrops = updates.horticultureCrops;
  if (updates.farmingType !== undefined) user.farmingType = updates.farmingType;
  if (updates.livestockOwnership !== undefined) user.livestockOwnership = updates.livestockOwnership;
  if (updates.dairyActivity !== undefined) user.dairyActivity = updates.dairyActivity;
  if (updates.fisheriesActivity !== undefined) user.fisheriesActivity = updates.fisheriesActivity;
  if (updates.fpoMembership !== undefined) user.fpoMembership = updates.fpoMembership;
  if (updates.equipmentOwned !== undefined) user.equipmentOwned = updates.equipmentOwned;
  if (updates.hasBankAccount !== undefined) user.hasBankAccount = updates.hasBankAccount;
  if (updates.kccStatus !== undefined) user.kccStatus = updates.kccStatus;
  if (updates.pmKisanRegistered !== undefined) user.pmKisanRegistered = updates.pmKisanRegistered;
  if (updates.soilHealthCardAvailable !== undefined) user.soilHealthCardAvailable = updates.soilHealthCardAvailable;
  if (updates.hasElectricityConnection !== undefined) user.hasElectricityConnection = updates.hasElectricityConnection;
  if (updates.isIncomeTaxPayer !== undefined) user.isIncomeTaxPayer = updates.isIncomeTaxPayer;
  if (updates.isGovtOrExcludedCategory !== undefined) {
    user.isGovtOrExcludedCategory = updates.isGovtOrExcludedCategory;
  }
  if (updates.hasSocialSecurityCoverage !== undefined) {
    user.hasSocialSecurityCoverage = updates.hasSocialSecurityCoverage;
  }
  if (updates.landHeldBeforeFeb2019OrInherited !== undefined) {
    user.landHeldBeforeFeb2019OrInherited = updates.landHeldBeforeFeb2019OrInherited;
  }
  if (updates.landHeldBeforeAug2019 !== undefined) {
    user.landHeldBeforeAug2019 = updates.landHeldBeforeAug2019;
  }

  await user.save();
  return sanitizeUser(user);
}
