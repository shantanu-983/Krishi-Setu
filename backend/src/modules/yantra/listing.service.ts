/**
 * Krishi Yantra Machinery Listing & Farmer Search Service
 *
 * Yeh file provider listings create/edit/resubmit/approve karne aur Pan-India (36 States/UTs)
 * location filters ke saath farmer public search handle karti hai.
 * Search mein sirf `APPROVED` listings aur `VERIFIED` providers ki machines hi dikhai jaati hain
 * (concurrent approval vs suspension ke liye `withKeyedLocks` use hota hai).
 */
import mongoose, { Types } from 'mongoose';
import {
  IMachineryListing,
  ListingApprovalStatus,
  MachineCondition,
  MachineryListing,
} from '../../models/MachineryListing';
import { MachineryCatalogueItem, PricingUnit } from '../../models/MachineryCatalogueItem';
import { MachineryCategory } from '../../models/MachineryCategory';
import { IMachineryProvider, MachineryProvider } from '../../models/MachineryProvider';
import { MachineryOperator } from '../../models/MachineryOperator';
import { BookingSlotLock } from '../../models/BookingSlotLock';
import { MachineryCategoryCode } from '../../models/MachineryCategory';
import { administrativeService } from '../location/administrative.service';
import {
  AppError,
  AuthorizationError,
  NotFoundError,
  ValidationError,
} from '../../shared/errors';
import { recordYantraAuditLog } from './audit.service';
import { resolveCatalogueItemVisualMeta } from './catalogue-visuals';
import { expireStalePendingBookings } from './booking-hold.service';
import { withKeyedLocks } from './yantra-lock';
import {
  PUBLIC_LISTINGS_UPLOAD_DIR,
  YANTRA_MAX_LISTING_IMAGES,
  safeResolveInside,
  yantraStorage,
} from './storage.service';

export interface ListingServiceLocationInput {
  state: string;
  district: string;
  tehsil?: string;
  village?: string;
  pinCode: string;
  latitude?: number;
  longitude?: number;
  coordinatesVerified?: boolean;
  serviceRadiusKm?: number;
}

export interface CreateListingInput {
  catalogueItemId: string;
  titleEn: string;
  titleHi?: string;
  brand: string;
  modelName: string;
  manufacturingYear: number;
  condition: MachineCondition;
  descriptionEn?: string;
  descriptionHi?: string;
  pricing: {
    unit: PricingUnit;
    rateInr: number;
    minBookingUnits?: number;
    transportChargeInr?: number;
    operatorChargeInr?: number;
    otherChargeInr?: number;
    otherChargeNote?: string;
    hoursPerAcre?: number;
  };
  serviceArrangementNoteEn?: string;
  serviceArrangementNoteHi?: string;
  serviceLocation: ListingServiceLocationInput;
  assignedOperatorIds?: string[];
  isAvailableForBooking?: boolean;
}

export interface UpdateListingInput
  extends Partial<Omit<CreateListingInput, 'pricing' | 'serviceLocation'>> {
  pricing?: Partial<CreateListingInput['pricing']>;
  serviceLocation?: Partial<ListingServiceLocationInput>;
}

export interface SearchListingsFilters {
  state?: string;
  district?: string;
  tehsil?: string;
  village?: string;
  pinCode?: string;
  latitude?: number;
  longitude?: number;
  radiusKm?: number;
  category?: MachineryCategoryCode;
  catalogueItemId?: string;
  q?: string;
  pricingUnit?: PricingUnit;
  maxRateInr?: number;
  availableDate?: string;
  page?: number;
  limit?: number;
}

function haversineDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

/**
 * `administrativeService` ke zariye sabhi 36 Indian States/UTs aur optional district/tehsil verify karta hai
 * (legacy 2-state validator ka upyog kabhi nahi karta).
 */
function validateAndNormalizeServiceLocation(loc: ListingServiceLocationInput) {
  const hierarchy = administrativeService.validateAdministrativeHierarchy(
    loc.state,
    loc.district,
    loc.tehsil
  );
  if (!hierarchy.isValid) {
    throw new ValidationError(hierarchy.error || 'Invalid Indian administrative location.');
  }

  const hasLat = loc.latitude !== undefined && loc.latitude !== null;
  const hasLon = loc.longitude !== undefined && loc.longitude !== null;
  if (hasLat !== hasLon) {
    throw new ValidationError('Both latitude and longitude must be provided together.');
  }

  return {
    state: hierarchy.normalizedState!,
    district: hierarchy.normalizedDistrict!,
    tehsil: hierarchy.normalizedSubDistrict || loc.tehsil?.trim() || undefined,
    village: loc.village?.trim() || undefined,
    pinCode: loc.pinCode.trim(),
    ...(hasLat && hasLon ? { latitude: loc.latitude, longitude: loc.longitude } : {}),
    // S1 security hardening: client ke bheje coordinatesVerified: true par kabhi bharosa na karein
    coordinatesVerified: false,
    serviceRadiusKm: loc.serviceRadiusKm ?? 25,
  };
}

async function validateAssignedOperatorsForProvider(
  providerId: Types.ObjectId,
  operatorIds: string[] | undefined
): Promise<Types.ObjectId[]> {
  if (!operatorIds || operatorIds.length === 0) return [];
  const uniqueIds = Array.from(new Set(operatorIds));
  for (const id of uniqueIds) {
    if (!mongoose.isValidObjectId(id)) {
      throw new ValidationError(`Invalid operator ID: ${id}`);
    }
  }
  const objIds = uniqueIds.map((id) => new Types.ObjectId(id));
  const ownedOperators = await MachineryOperator.find({
    _id: { $in: objIds },
    providerId,
  })
    .select('_id')
    .lean();

  if (ownedOperators.length !== objIds.length) {
    throw new AuthorizationError(
      'One or more assigned operators do not exist or do not belong to your provider account.'
    );
  }
  return objIds;
}

export async function createProviderListing(
  provider: IMachineryProvider,
  actorUserId: Types.ObjectId | string,
  input: CreateListingInput
) {
  if (provider.verificationStatus !== 'VERIFIED') {
    throw new AuthorizationError(
      'Only admin-verified providers can create machinery listings.'
    );
  }

  if (!mongoose.isValidObjectId(input.catalogueItemId)) {
    throw new ValidationError('Invalid catalogueItemId.');
  }

  const catalogueItem = await MachineryCatalogueItem.findById(input.catalogueItemId).lean();
  if (!catalogueItem || !catalogueItem.isActive) {
    throw new NotFoundError('Active machinery catalogue template');
  }

  const categoryDoc = await MachineryCategory.findOne({ code: catalogueItem.category }).lean();
  if (categoryDoc && !categoryDoc.isActive) {
    throw new ValidationError(
      `Catalogue category "${catalogueItem.category}" is currently deactivated.`
    );
  }

  if (!catalogueItem.supportedUnits.includes(input.pricing.unit)) {
    throw new ValidationError(
      `Pricing unit "${input.pricing.unit}" is not supported for ${catalogueItem.nameEn}. Allowed: ${catalogueItem.supportedUnits.join(', ')}.`
    );
  }

  const normalizedLoc = validateAndNormalizeServiceLocation(input.serviceLocation);
  const assignedOperatorIds = await validateAssignedOperatorsForProvider(
    provider._id as Types.ObjectId,
    input.assignedOperatorIds
  );

  // Verified provider hone se listing apne aap approve nahi hoti; admin approval alag hai
  const created = await MachineryListing.create({
    providerId: provider._id,
    catalogueItemId: catalogueItem._id,
    category: catalogueItem.category,
    titleEn: input.titleEn.trim(),
    titleHi: input.titleHi?.trim(),
    brand: input.brand.trim(),
    modelName: input.modelName.trim(),
    manufacturingYear: input.manufacturingYear,
    condition: input.condition,
    descriptionEn: input.descriptionEn?.trim(),
    descriptionHi: input.descriptionHi?.trim(),
    pricing: {
      unit: input.pricing.unit,
      rateInr: input.pricing.rateInr,
      minBookingUnits: input.pricing.minBookingUnits ?? 1,
      transportChargeInr: input.pricing.transportChargeInr ?? 0,
      operatorChargeInr: input.pricing.operatorChargeInr ?? 0,
      otherChargeInr: input.pricing.otherChargeInr ?? 0,
      otherChargeNote: input.pricing.otherChargeNote?.trim(),
      hoursPerAcre: input.pricing.hoursPerAcre ?? catalogueItem.defaultHoursPerAcre,
    },
    serviceArrangementNoteEn: input.serviceArrangementNoteEn?.trim(),
    serviceArrangementNoteHi: input.serviceArrangementNoteHi?.trim(),
    serviceLocation: normalizedLoc,
    assignedOperatorIds,
    isAvailableForBooking: input.isAvailableForBooking ?? true,
    approvalStatus: 'PENDING_APPROVAL',
  });

  await recordYantraAuditLog({
    actorUserId,
    actorRole: 'provider',
    actionType: 'LISTING_CREATE',
    targetCollection: 'MachineryListing',
    targetId: created._id as Types.ObjectId,
    newValue: {
      catalogueCode: catalogueItem.code,
      state: normalizedLoc.state,
      district: normalizedLoc.district,
      approvalStatus: created.approvalStatus,
    },
  });

  return created;
}

export async function listProviderOwnListings(providerId: Types.ObjectId) {
  return MachineryListing.find({ providerId })
    .populate('catalogueItemId', 'code nameEn nameHi category isActive')
    .sort({ updatedAt: -1 })
    .lean();
}

export async function updateProviderListing(
  provider: IMachineryProvider,
  listingId: string,
  patch: UpdateListingInput
) {
  if (!mongoose.isValidObjectId(listingId)) {
    throw new ValidationError('Invalid listing ID.');
  }

  const listing = await MachineryListing.findById(listingId);
  if (!listing) {
    throw new NotFoundError('Machinery listing');
  }
  if (!listing.providerId.equals(provider._id as Types.ObjectId)) {
    throw new AuthorizationError('You can only modify your own machinery listings.');
  }

  let requiresReapproval = false;

  if (patch.catalogueItemId !== undefined) {
    if (!mongoose.isValidObjectId(patch.catalogueItemId)) {
      throw new ValidationError('Invalid catalogueItemId.');
    }
    const catItem = await MachineryCatalogueItem.findById(patch.catalogueItemId).lean();
    if (!catItem || !catItem.isActive) {
      throw new NotFoundError('Active machinery catalogue template');
    }
    if (!listing.catalogueItemId.equals(catItem._id as Types.ObjectId)) {
      requiresReapproval = true;
    }
    listing.catalogueItemId = catItem._id as Types.ObjectId;
    listing.category = catItem.category;
  }

  const activeCatalogue = await MachineryCatalogueItem.findById(listing.catalogueItemId).lean();

  if (patch.titleEn !== undefined) {
    if (patch.titleEn.trim() !== listing.titleEn) requiresReapproval = true;
    listing.titleEn = patch.titleEn.trim();
  }
  if (patch.titleHi !== undefined) listing.titleHi = patch.titleHi.trim();
  if (patch.brand !== undefined) {
    if (patch.brand.trim() !== listing.brand) requiresReapproval = true;
    listing.brand = patch.brand.trim();
  }
  if (patch.modelName !== undefined) {
    if (patch.modelName.trim() !== listing.modelName) requiresReapproval = true;
    listing.modelName = patch.modelName.trim();
  }
  if (patch.manufacturingYear !== undefined) listing.manufacturingYear = patch.manufacturingYear;
  if (patch.condition !== undefined) listing.condition = patch.condition;
  if (patch.descriptionEn !== undefined) listing.descriptionEn = patch.descriptionEn.trim();
  if (patch.descriptionHi !== undefined) listing.descriptionHi = patch.descriptionHi.trim();
  if (patch.serviceArrangementNoteEn !== undefined) {
    listing.serviceArrangementNoteEn = patch.serviceArrangementNoteEn.trim();
  }
  if (patch.serviceArrangementNoteHi !== undefined) {
    listing.serviceArrangementNoteHi = patch.serviceArrangementNoteHi.trim();
  }
  if (patch.isAvailableForBooking !== undefined) {
    listing.isAvailableForBooking = patch.isAvailableForBooking;
  }

  if (patch.pricing) {
    const nextUnit = patch.pricing.unit ?? listing.pricing.unit;
    if (activeCatalogue && !activeCatalogue.supportedUnits.includes(nextUnit)) {
      throw new ValidationError(
        `Pricing unit "${nextUnit}" is not supported for ${activeCatalogue.nameEn}.`
      );
    }
    listing.pricing = {
      unit: nextUnit,
      rateInr: patch.pricing.rateInr ?? listing.pricing.rateInr,
      minBookingUnits: patch.pricing.minBookingUnits ?? listing.pricing.minBookingUnits,
      transportChargeInr: patch.pricing.transportChargeInr ?? listing.pricing.transportChargeInr,
      operatorChargeInr: patch.pricing.operatorChargeInr ?? listing.pricing.operatorChargeInr,
      otherChargeInr: patch.pricing.otherChargeInr ?? listing.pricing.otherChargeInr,
      otherChargeNote: patch.pricing.otherChargeNote ?? listing.pricing.otherChargeNote,
      hoursPerAcre: patch.pricing.hoursPerAcre ?? listing.pricing.hoursPerAcre,
    };
  }

  if (patch.serviceLocation) {
    const prevLat = listing.serviceLocation.latitude;
    const prevLon = listing.serviceLocation.longitude;
    const prevCoordsVerified = Boolean(listing.serviceLocation.coordinatesVerified);
    const mergedLoc = validateAndNormalizeServiceLocation({
      state: patch.serviceLocation.state ?? listing.serviceLocation.state,
      district: patch.serviceLocation.district ?? listing.serviceLocation.district,
      tehsil: patch.serviceLocation.tehsil ?? listing.serviceLocation.tehsil,
      village: patch.serviceLocation.village ?? listing.serviceLocation.village,
      pinCode: patch.serviceLocation.pinCode ?? listing.serviceLocation.pinCode,
      latitude: patch.serviceLocation.latitude ?? listing.serviceLocation.latitude,
      longitude: patch.serviceLocation.longitude ?? listing.serviceLocation.longitude,
      serviceRadiusKm:
        patch.serviceLocation.serviceRadiusKm ?? listing.serviceLocation.serviceRadiusKm,
    });
    const coordsUnchanged =
      mergedLoc.latitude != null &&
      mergedLoc.longitude != null &&
      mergedLoc.latitude === prevLat &&
      mergedLoc.longitude === prevLon;
    mergedLoc.coordinatesVerified = prevCoordsVerified && coordsUnchanged;
    if (
      mergedLoc.state !== listing.serviceLocation.state ||
      mergedLoc.district !== listing.serviceLocation.district ||
      mergedLoc.pinCode !== listing.serviceLocation.pinCode
    ) {
      requiresReapproval = true;
    }
    listing.serviceLocation = mergedLoc;
  }

  if (patch.assignedOperatorIds !== undefined) {
    listing.assignedOperatorIds = await validateAssignedOperatorsForProvider(
      provider._id as Types.ObjectId,
      patch.assignedOperatorIds
    );
  }

  if (requiresReapproval && listing.approvalStatus === 'APPROVED') {
    listing.approvalStatus = 'PENDING_APPROVAL';
  }

  await listing.save();
  return listing;
}

export async function toggleProviderListingAvailability(
  provider: IMachineryProvider,
  listingId: string,
  isAvailableForBooking: boolean
) {
  if (!mongoose.isValidObjectId(listingId)) {
    throw new ValidationError('Invalid listing ID.');
  }
  const listing = await MachineryListing.findById(listingId);
  if (!listing) {
    throw new NotFoundError('Machinery listing');
  }
  if (!listing.providerId.equals(provider._id as Types.ObjectId)) {
    throw new AuthorizationError('You can only toggle availability for your own listings.');
  }

  listing.isAvailableForBooking = isAvailableForBooking;
  await listing.save();
  return listing;
}

export async function attachListingImages(
  provider: IMachineryProvider,
  listingId: string,
  files: Express.Multer.File[],
  caption?: string
) {
  if (!mongoose.isValidObjectId(listingId)) {
    throw new ValidationError('Invalid listing ID.');
  }
  if (!files || files.length === 0) {
    throw new ValidationError('At least one machinery image file is required.');
  }

  const listing = await MachineryListing.findById(listingId);
  if (!listing) {
    throw new NotFoundError('Machinery listing');
  }
  if (!listing.providerId.equals(provider._id as Types.ObjectId)) {
    throw new AuthorizationError('You can only upload images to your own listings.');
  }
  if (listing.images.length + files.length > YANTRA_MAX_LISTING_IMAGES) {
    throw new AppError(
      400,
      'MAX_IMAGES_EXCEEDED',
      `Maximum ${YANTRA_MAX_LISTING_IMAGES} images allowed per listing.`
    );
  }

  const savedDescriptors = [];
  for (const file of files) {
    const saved = await yantraStorage.savePublicListingImage(file);
    savedDescriptors.push(saved);
  }

  for (const item of savedDescriptors) {
    listing.images.push({
      url: item.publicUrl!,
      fileKey: item.fileKey,
      caption: caption?.trim(),
      mimeType: item.mimeType,
      sizeBytes: item.sizeBytes,
      uploadedAt: new Date(),
    });
  }

  await listing.save();
  return listing;
}

/**
 * G1 — Path-traversal aur listing-ownership verify karke owned listing image remove karta hai
 */
export async function removeProviderListingImage(
  provider: IMachineryProvider,
  actorUserId: Types.ObjectId | string,
  listingId: string,
  fileKey: string
) {
  if (provider.verificationStatus !== 'VERIFIED') {
    throw new AuthorizationError('Only verified providers can remove listing images.');
  }
  if (!mongoose.isValidObjectId(listingId)) {
    throw new ValidationError('Invalid listing ID.');
  }
  safeResolveInside(PUBLIC_LISTINGS_UPLOAD_DIR, fileKey);

  const listing = await MachineryListing.findById(listingId);
  if (!listing) {
    throw new NotFoundError('Machinery listing');
  }
  if (!listing.providerId.equals(provider._id as Types.ObjectId)) {
    throw new AuthorizationError('You can only remove images from your own machinery listings.');
  }

  const targetImg = listing.images.find((img) => img.fileKey === fileKey);
  if (!targetImg) {
    throw new NotFoundError('Listing image');
  }

  listing.images = listing.images.filter((img) => img.fileKey !== fileKey);
  await listing.save();
  await yantraStorage.deleteListingImage(targetImg.fileKey);

  await recordYantraAuditLog({
    actorUserId,
    actorRole: 'provider',
    actionType: 'LISTING_IMAGE_DELETE',
    targetCollection: 'MachineryListing',
    targetId: listing._id as Types.ObjectId,
    previousValue: {
      fileKey: targetImg.fileKey,
      url: targetImg.url,
    },
  });

  return listing;
}

/**
 * G2 — REJECTED listing ko wapas PENDING_APPROVAL mein resubmit karta hai (admin approval gating barkarar rakhte hue)
 */
export async function resubmitRejectedListing(
  provider: IMachineryProvider,
  actorUserId: Types.ObjectId | string,
  listingId: string,
  note?: string
) {
  if (provider.verificationStatus !== 'VERIFIED') {
    throw new AuthorizationError('Only verified providers can resubmit rejected machinery listings.');
  }
  if (!mongoose.isValidObjectId(listingId)) {
    throw new ValidationError('Invalid listing ID.');
  }

  const listing = await MachineryListing.findById(listingId);
  if (!listing) {
    throw new NotFoundError('Machinery listing');
  }
  if (!listing.providerId.equals(provider._id as Types.ObjectId)) {
    throw new AuthorizationError('You can only resubmit your own machinery listings.');
  }
  if (listing.approvalStatus !== 'REJECTED') {
    throw new ValidationError(
      `Only REJECTED machinery listings can be resubmitted (current status: ${listing.approvalStatus}).`
    );
  }

  const catalogueItem = await MachineryCatalogueItem.findById(listing.catalogueItemId).lean();
  if (!catalogueItem || !catalogueItem.isActive) {
    throw new NotFoundError('Active machinery catalogue template');
  }
  const categoryDoc = await MachineryCategory.findOne({ code: catalogueItem.category }).lean();
  if (categoryDoc && !categoryDoc.isActive) {
    throw new ValidationError(
      `Catalogue category "${catalogueItem.category}" is currently deactivated.`
    );
  }

  const previousReason = listing.rejectionReason;
  listing.approvalStatus = 'PENDING_APPROVAL';
  listing.rejectionReason = undefined;
  await listing.save();

  await recordYantraAuditLog({
    actorUserId,
    actorRole: 'provider',
    actionType: 'LISTING_RESUBMIT',
    targetCollection: 'MachineryListing',
    targetId: listing._id as Types.ObjectId,
    previousValue: {
      approvalStatus: 'REJECTED',
      rejectionReason: previousReason,
    },
    newValue: {
      approvalStatus: 'PENDING_APPROVAL',
    },
    reason: note?.trim(),
  });

  return listing;
}

export interface AdminListingFilter {
  approvalStatus?: ListingApprovalStatus;
  category?: MachineryCategoryCode;
  state?: string;
  district?: string;
  providerId?: string;
  q?: string;
  page?: number;
  limit?: number;
}

export async function adminListListings(filters: AdminListingFilter = {}) {
  const query: Record<string, unknown> = {};
  if (filters.approvalStatus) query.approvalStatus = filters.approvalStatus;
  if (filters.category) query.category = filters.category;
  if (filters.state) query['serviceLocation.state'] = new RegExp(`^${filters.state.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  if (filters.district) {
    query['serviceLocation.district'] = new RegExp(`^${filters.district.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  }
  if (filters.providerId) {
    if (!mongoose.isValidObjectId(filters.providerId)) {
      throw new ValidationError('Invalid providerId filter.');
    }
    query.providerId = new Types.ObjectId(filters.providerId);
  }
  if (filters.q && filters.q.trim()) {
    const escaped = filters.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    query.$or = [
      { titleEn: regex },
      { titleHi: regex },
      { brand: regex },
      { modelName: regex },
      { 'serviceLocation.district': regex },
      { 'serviceLocation.pinCode': regex },
    ];
  }

  const page = Math.max(1, filters.page || 1);
  const limit = Math.min(50, Math.max(1, filters.limit || 20));

  const [total, listings] = await Promise.all([
    MachineryListing.countDocuments(query),
    MachineryListing.find(query)
      .populate('providerId', 'ownerOrBusinessName providerType verificationStatus contactPhone address')
      .populate('catalogueItemId', 'code nameEn nameHi category isActive')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  return {
    listings,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function adminGetListingDetails(listingId: string) {
  if (!mongoose.isValidObjectId(listingId)) {
    throw new ValidationError('Invalid listing ID.');
  }

  const listing = await MachineryListing.findById(listingId)
    .populate('providerId', 'ownerOrBusinessName providerType verificationStatus contactPhone address serviceRadiusKm')
    .populate('catalogueItemId', 'code nameEn nameHi category supportedUnits isActive')
    .populate('assignedOperatorIds', 'fullName phone experienceYears status')
    .lean();

  if (!listing) {
    throw new NotFoundError('Machinery listing');
  }

  return listing;
}

export async function adminSetListingApproval(
  actor: { userId?: Types.ObjectId | string; role: 'admin' | 'system' },
  listingId: string,
  approvalStatus: ListingApprovalStatus,
  reason?: string
) {
  if (!mongoose.isValidObjectId(listingId)) {
    throw new ValidationError('Invalid listing ID.');
  }
  if ((approvalStatus === 'REJECTED' || approvalStatus === 'SUSPENDED') && !reason?.trim()) {
    throw new ValidationError(`Reason is required when setting status to ${approvalStatus}.`);
  }

  const initialListing = await MachineryListing.findById(listingId).select('providerId').lean();
  if (!initialListing) {
    throw new NotFoundError('Machinery listing');
  }

  return withKeyedLocks([`provider:${String(initialListing.providerId)}`], async () => {
    const listing = await MachineryListing.findById(listingId);
    if (!listing) {
      throw new NotFoundError('Machinery listing');
    }

    if (approvalStatus === 'APPROVED') {
      const ownerProvider = await MachineryProvider.findById(listing.providerId)
        .select('verificationStatus ownerOrBusinessName')
        .lean();
      if (!ownerProvider || ownerProvider.verificationStatus !== 'VERIFIED') {
        throw new AppError(
          409,
          'INELIGIBLE_PROVIDER',
          `Cannot approve listing because owning provider verification status is ${ownerProvider?.verificationStatus || 'MISSING'}. Provider must be VERIFIED first.`
        );
      }
    }

    const prevStatus = listing.approvalStatus;
    const prevApprovedBy = listing.approvedBy;
    const prevApprovedAt = listing.approvedAt;
    const prevRejectionReason = listing.rejectionReason;
    const prevSuspensionReason = listing.suspensionReason;

    listing.approvalStatus = approvalStatus;
    if (approvalStatus === 'APPROVED') {
      listing.approvedBy =
        actor.userId && mongoose.isValidObjectId(actor.userId)
          ? new Types.ObjectId(String(actor.userId))
          : undefined;
      listing.approvedAt = new Date();
      listing.rejectionReason = undefined;
      listing.suspensionReason = undefined;
    } else if (approvalStatus === 'REJECTED') {
      listing.rejectionReason = reason!.trim();
    } else if (approvalStatus === 'SUSPENDED') {
      listing.suspensionReason = reason!.trim();
    }

    await listing.save();

    // External DB writes ke liye extra defense-in-depth safety check
    if (approvalStatus === 'APPROVED') {
      const latestProvider = await MachineryProvider.findById(listing.providerId)
        .select('verificationStatus')
        .lean();
      if (!latestProvider || latestProvider.verificationStatus !== 'VERIFIED') {
        listing.approvalStatus = prevStatus;
        listing.approvedBy = prevApprovedBy;
        listing.approvedAt = prevApprovedAt;
        listing.rejectionReason = prevRejectionReason;
        listing.suspensionReason = prevSuspensionReason;
        await listing.save();
        throw new AppError(
          409,
          'INELIGIBLE_PROVIDER',
          `Approval aborted because provider verification status transitioned to ${latestProvider?.verificationStatus || 'MISSING'}.`
        );
      }
    }

    const actionType =
      approvalStatus === 'APPROVED'
        ? 'LISTING_APPROVE'
        : approvalStatus === 'REJECTED'
        ? 'LISTING_REJECT'
        : 'LISTING_SUSPEND';

    await recordYantraAuditLog({
      actorUserId:
        actor.userId && mongoose.isValidObjectId(actor.userId) ? actor.userId : undefined,
      actorRole: actor.role,
      actionType,
      targetCollection: 'MachineryListing',
      targetId: listing._id as Types.ObjectId,
      previousValue: { approvalStatus: prevStatus },
      newValue: { approvalStatus: listing.approvalStatus },
      reason: reason?.trim(),
    });

    return listing;
  });
}

function toPublicListingDto(
  listing: Record<string, any>,
  distanceKm: number | null
) {
  const providerObj = listing.providerObj || (listing.providerId as unknown as Partial<IMachineryProvider>);
  const catalogueObj = listing.catalogueObj || (listing.catalogueItemId as unknown as any);
  const coordsVerified = Boolean(listing.serviceLocation?.coordinatesVerified);

  return {
    _id: listing._id,
    titleEn: listing.titleEn,
    titleHi: listing.titleHi,
    category: listing.category,
    brand: listing.brand,
    modelName: listing.modelName,
    manufacturingYear: listing.manufacturingYear,
    condition: listing.condition,
    descriptionEn: listing.descriptionEn,
    descriptionHi: listing.descriptionHi,
    images: listing.images,
    pricing: listing.pricing,
    serviceArrangementNoteEn: listing.serviceArrangementNoteEn,
    serviceArrangementNoteHi: listing.serviceArrangementNoteHi,
    operatorRequiredByPolicy: true,
    settlementMode: 'OFFLINE_DIRECT',
    serviceLocation: {
      state: listing.serviceLocation.state,
      district: listing.serviceLocation.district,
      tehsil: listing.serviceLocation.tehsil,
      village: listing.serviceLocation.village,
      pinCode: listing.serviceLocation.pinCode,
      serviceRadiusKm: listing.serviceLocation.serviceRadiusKm,
      coordinatesVerified: coordsVerified,
      locationAccuracy: coordsVerified ? 'GPS_VERIFIED' : 'ADMINISTRATIVE_AREA_ONLY',
      ...(coordsVerified && listing.serviceLocation.latitude != null
        ? {
            latitude: listing.serviceLocation.latitude,
            longitude: listing.serviceLocation.longitude,
          }
        : {}),
    },
    distanceKm,
    ratingAverage: listing.ratingAverage,
    ratingCount: listing.ratingCount,
    catalogueItem: catalogueObj
      ? {
          _id: catalogueObj._id,
          code: catalogueObj.code,
          nameEn: catalogueObj.nameEn,
          nameHi: catalogueObj.nameHi,
          // Har listing ko machine type aur category ke hisaab se default icon/photo metadata milega
          ...resolveCatalogueItemVisualMeta({
            code: catalogueObj.code,
            category: listing.category || catalogueObj.category,
            nameEn: catalogueObj.nameEn,
          }),
        }
      : undefined,
    provider: providerObj
      ? {
          _id: providerObj._id,
          providerType: providerObj.providerType,
          ownerOrBusinessName: providerObj.ownerOrBusinessName,
          verificationStatus: providerObj.verificationStatus,
          ratingAverage: providerObj.ratingAverage,
          ratingCount: providerObj.ratingCount,
        }
      : undefined,
  };
}

export async function searchApprovedListings(filters: SearchListingsFilters) {
  const page = Math.max(1, filters.page ?? 1);
  const limit = Math.min(50, Math.max(1, filters.limit ?? 20));

  // Sabhi 36 States/UTs ke liye optional administrative search filters normalize aur validate karein
  let normalizedState: string | undefined;
  let normalizedDistrict: string | undefined;
  let normalizedTehsil: string | undefined;

  if (filters.state) {
    const check = administrativeService.validateAdministrativeHierarchy(
      filters.state,
      filters.district,
      filters.tehsil
    );
    if (!check.isValid) {
      throw new ValidationError(check.error || 'Invalid state or district search parameter.');
    }
    normalizedState = check.normalizedState;
    normalizedDistrict = check.normalizedDistrict;
    normalizedTehsil = check.normalizedSubDistrict || filters.tehsil?.trim();
  } else if (filters.district) {
    normalizedDistrict = filters.district.trim();
  }

  const hasGeoQuery = filters.latitude !== undefined && filters.longitude !== undefined;
  if ((filters.latitude !== undefined) !== (filters.longitude !== undefined)) {
    throw new ValidationError('Both latitude and longitude are required for GPS radius search.');
  }

  // Sirf VERIFIED providers + active categories + active catalogue items hi public search mein aane chahiye
  const [verifiedProviders, activeCats] = await Promise.all([
    MachineryProvider.find({ verificationStatus: 'VERIFIED' })
      .select('_id providerType ownerOrBusinessName verificationStatus ratingAverage ratingCount')
      .lean(),
    MachineryCategory.find({ isActive: true }).select('code').lean(),
  ]);

  const activeCategoryCodes = activeCats.map((c) => c.code);
  const activeCatalogueItems = await MachineryCatalogueItem.find({
    isActive: true,
    category: { $in: activeCategoryCodes },
  })
    .select('_id code nameEn nameHi category')
    .lean();

  if (verifiedProviders.length === 0 || activeCatalogueItems.length === 0) {
    return {
      hasVerifiedInventory: false,
      listings: [],
      meta: { page, limit, total: 0, totalPages: 0 },
      emptyStateNoticeEn:
        'No verified machinery rental listings match this area yet. Catalogue templates do not imply live availability.',
      emptyStateNoticeHi:
        'इस क्षेत्र में अभी कोई सत्यापित मशीनरी लिस्टिंग उपलब्ध नहीं है। कैटलॉग में दिखने वाली मशीनें वास्तविक उपलब्धता नहीं हैं।',
    };
  }

  const verifiedProviderMap = new Map(verifiedProviders.map((p) => [String(p._id), p]));
  const activeCatalogueMap = new Map(activeCatalogueItems.map((c) => [String(c._id), c]));

  const query: Record<string, unknown> = {
    approvalStatus: 'APPROVED',
    isAvailableForBooking: true,
    providerId: { $in: verifiedProviders.map((p) => p._id) },
    catalogueItemId: { $in: activeCatalogueItems.map((c) => c._id) },
  };

  if (normalizedState) {
    query['serviceLocation.state'] = normalizedState;
  }
  if (normalizedDistrict) {
    const distRegex = new RegExp(
      `^${normalizedDistrict.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
      'i'
    );
    query['serviceLocation.district'] = distRegex;
  }
  if (normalizedTehsil) {
    query['serviceLocation.tehsil'] = new RegExp(
      `^${normalizedTehsil.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
      'i'
    );
  }
  if (filters.village && filters.village.trim()) {
    query['serviceLocation.village'] = new RegExp(
      filters.village.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      'i'
    );
  }
  if (filters.pinCode && filters.pinCode.trim()) {
    query['serviceLocation.pinCode'] = filters.pinCode.trim();
  }
  if (filters.category) {
    query.category = filters.category;
  }
  if (filters.catalogueItemId) {
    if (!mongoose.isValidObjectId(filters.catalogueItemId)) {
      throw new ValidationError('Invalid catalogueItemId filter.');
    }
    query.catalogueItemId = new Types.ObjectId(filters.catalogueItemId);
  }
  if (filters.pricingUnit) {
    query['pricing.unit'] = filters.pricingUnit;
  }
  if (filters.maxRateInr !== undefined) {
    query['pricing.rateInr'] = { $lte: filters.maxRateInr };
  }
  if (hasGeoQuery) {
    query['serviceLocation.coordinatesVerified'] = true;
    query['serviceLocation.latitude'] = { $ne: null };
    query['serviceLocation.longitude'] = { $ne: null };
  }
  if (filters.q && filters.q.trim()) {
    const escaped = filters.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const qRegex = new RegExp(escaped, 'i');
    const matchingCatIds = activeCatalogueItems
      .filter((c) => qRegex.test(c.nameEn) || qRegex.test(c.nameHi) || qRegex.test(c.code))
      .map((c) => c._id);
    query.$or = [
      { titleEn: qRegex },
      { titleHi: qRegex },
      { brand: qRegex },
      { modelName: qRegex },
      ...(matchingCatIds.length > 0 ? [{ catalogueItemId: { $in: matchingCatIds } }] : []),
    ];
  }

  let candidates = await MachineryListing.find(query).sort({ updatedAt: -1 }).lean();

  // Listing fetch karne ke baad dobara check karein ki owning provider abhi bhi VERIFIED hai (read-split leak rokne ke liye)
  if (candidates.length > 0) {
    const stillVerifiedIds = await MachineryProvider.find({
      _id: { $in: candidates.map((c) => c.providerId) },
      verificationStatus: 'VERIFIED',
    })
      .select('_id')
      .lean();
    const stillVerifiedSet = new Set(stillVerifiedIds.map((p) => String(p._id)));
    candidates = candidates.filter((c) => stillVerifiedSet.has(String(c.providerId)));
  }

  // Requested `availableDate` par jis machine ke saare hours booked hon use filter out karein
  if (filters.availableDate) {
    await expireStalePendingBookings();
    const candidateIds = candidates.map((l) => l._id);
    if (candidateIds.length > 0) {
      const locks = await BookingSlotLock.aggregate([
        {
          $match: {
            resourceType: 'MACHINE',
            resourceId: { $in: candidateIds },
            serviceDate: filters.availableDate,
          },
        },
        { $group: { _id: '$resourceId', lockedHours: { $sum: 1 } } },
      ]);
      const fullDayExhausted = new Set(
        locks.filter((r) => r.lockedHours >= 24).map((r) => String(r._id))
      );
      candidates = candidates.filter((l) => !fullDayExhausted.has(String(l._id)));
    }
  }

  // Exact GPS distance filtering sirf unhi listings par chalayein jahan coordinatesVerified true ho
  const searchRadius = filters.radiusKm ?? 50;
  const enriched = candidates
    .map((listing) => {
      let distanceKm: number | null = null;
      if (
        hasGeoQuery &&
        listing.serviceLocation.coordinatesVerified &&
        listing.serviceLocation.latitude != null &&
        listing.serviceLocation.longitude != null
      ) {
        distanceKm = haversineDistanceKm(
          filters.latitude!,
          filters.longitude!,
          listing.serviceLocation.latitude,
          listing.serviceLocation.longitude
        );
        const effectiveRadius = Math.min(
          searchRadius,
          listing.serviceLocation.serviceRadiusKm ?? searchRadius
        );
        if (distanceKm > effectiveRadius) {
          return null;
        }
      }

      const providerObj = verifiedProviderMap.get(String(listing.providerId));
      const catalogueObj = activeCatalogueMap.get(String(listing.catalogueItemId));
      if (!providerObj || !catalogueObj) return null;

      return toPublicListingDto(
        {
          ...(listing as unknown as IMachineryListing),
          providerObj,
          catalogueObj,
        },
        distanceKm
      );
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  if (hasGeoQuery) {
    enriched.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
  }

  const total = enriched.length;
  const totalPages = Math.ceil(total / limit);
  const paged = enriched.slice((page - 1) * limit, page * limit);

  return {
    hasVerifiedInventory: total > 0,
    listings: paged,
    meta: { page, limit, total, totalPages },
    ...(total === 0
      ? {
          emptyStateNoticeEn:
            'No verified machinery rental listings match your filters. Catalogue templates do not imply real-world rental availability.',
          emptyStateNoticeHi:
            'आपके फ़िल्टर के अनुसार अभी कोई सत्यापित किराये की मशीन उपलब्ध नहीं है।',
        }
      : {}),
  };
}

export async function getApprovedListingById(listingId: string) {
  if (!mongoose.isValidObjectId(listingId)) {
    throw new ValidationError('Invalid listing ID.');
  }

  const listing = await MachineryListing.findOne({
    _id: listingId,
    approvalStatus: 'APPROVED',
    isAvailableForBooking: true,
  }).lean();

  if (!listing) {
    throw new NotFoundError('Approved machinery listing');
  }

  const [provider, catalogueItem] = await Promise.all([
    MachineryProvider.findOne({
      _id: listing.providerId,
      verificationStatus: 'VERIFIED',
    })
      .select('_id providerType ownerOrBusinessName verificationStatus ratingAverage ratingCount')
      .lean(),
    MachineryCatalogueItem.findOne({
      _id: listing.catalogueItemId,
      isActive: true,
    })
      .select('_id code nameEn nameHi category')
      .lean(),
  ]);

  if (!provider || !catalogueItem) {
    throw new NotFoundError('Approved machinery listing');
  }

  const categoryDoc = await MachineryCategory.findOne({
    code: catalogueItem.category,
    isActive: true,
  }).lean();
  if (!categoryDoc) {
    throw new NotFoundError('Approved machinery listing');
  }

  return toPublicListingDto(
    {
      ...(listing as unknown as IMachineryListing),
      providerObj: provider,
      catalogueObj: catalogueItem,
    },
    null
  );
}
