/**
 * Krishi Yantra Provider Onboarding, KYC & Admin Verification Service
 *
 * Yeh service `User` se 1:1 linked `MachineryProvider` profiles (INDIVIDUAL_OWNER / RENTAL_BUSINESS)
 * manage karti hai, private KYC upload/delete/download access control karti hai (public URL ke bina),
 * aur Admin verification (APPROVE / REJECT / SUSPEND) aur provider overview summary handle karti hai.
 */
import crypto from 'crypto';
import mongoose, { Types } from 'mongoose';
import {
  IMachineryProvider,
  IProviderKycDocument,
  MachineryProvider,
  ProviderType,
  ProviderVerificationStatus,
} from '../../models/MachineryProvider';
import { MachineryListing } from '../../models/MachineryListing';
import { MachineryOperator } from '../../models/MachineryOperator';
import { BOOKING_STATUSES, BookingStatus, MachineryBooking } from '../../models/MachineryBooking';
import { YantraAuditLog } from '../../models/YantraAuditLog';
import { administrativeService } from '../location/administrative.service';
import {
  AppError,
  AuthorizationError,
  NotFoundError,
  ValidationError,
} from '../../shared/errors';
import { recordYantraAuditLog } from './audit.service';
import { expireStalePendingBookings } from './booking-hold.service';
import { yantraStorage } from './storage.service';
import { withKeyedLocks } from './yantra-lock';

export const YANTRA_MAX_KYC_DOCUMENTS = 10;

export type KycDocumentType = IProviderKycDocument['docType'];

export interface ProviderAddressInput {
  line1: string;
  state: string;
  district: string;
  tehsil?: string;
  village?: string;
  pinCode: string;
}

export interface RegisterProviderInput {
  providerType: ProviderType;
  ownerOrBusinessName: string;
  contactPhone: string;
  altPhone?: string;
  address: ProviderAddressInput;
  latitude?: number;
  longitude?: number;
  coordinatesVerified?: boolean;
  serviceRadiusKm?: number;
}

export interface UpdateProviderInput {
  providerType?: ProviderType;
  ownerOrBusinessName?: string;
  contactPhone?: string;
  altPhone?: string;
  address?: Partial<ProviderAddressInput>;
  latitude?: number;
  longitude?: number;
  coordinatesVerified?: boolean;
  serviceRadiusKm?: number;
}

export interface AdminProviderFilter {
  verificationStatus?: ProviderVerificationStatus;
  providerType?: ProviderType;
  state?: string;
  district?: string;
  q?: string;
  page?: number;
  limit?: number;
}

function validateAndNormalizeAddress(addr: ProviderAddressInput) {
  const hierarchy = administrativeService.validateAdministrativeHierarchy(
    addr.state,
    addr.district,
    addr.tehsil
  );
  if (!hierarchy.isValid) {
    throw new ValidationError(hierarchy.error || 'Invalid Indian administrative location.');
  }

  return {
    line1: addr.line1.trim(),
    state: hierarchy.normalizedState!,
    district: hierarchy.normalizedDistrict!,
    tehsil: hierarchy.normalizedSubDistrict || addr.tehsil?.trim() || undefined,
    village: addr.village?.trim() || undefined,
    pinCode: addr.pinCode.trim(),
  };
}

function validateCoordinatesPair(latitude?: number, longitude?: number) {
  const hasLat = latitude !== undefined && latitude !== null;
  const hasLon = longitude !== undefined && longitude !== null;
  if (hasLat !== hasLon) {
    throw new ValidationError('Both latitude and longitude must be provided together.');
  }
  return { hasLat, hasLon };
}

function toSafeKycDocSummary(doc: IProviderKycDocument) {
  return {
    docId: doc.docId,
    docType: doc.docType,
    originalName: doc.originalName,
    mimeType: doc.mimeType,
    sizeBytes: doc.sizeBytes,
    uploadedAt: doc.uploadedAt,
    // Jaan-boojh kar `fileKey` aur `publicUrl` chhupa ke rakhta hai (KYC docs sirf authorized endpoint se milte hain)
  };
}

function toProviderProfileDto(provider: IMachineryProvider, kycDocs?: IProviderKycDocument[]) {
  return {
    _id: provider._id,
    userId: provider.userId,
    providerType: provider.providerType,
    ownerOrBusinessName: provider.ownerOrBusinessName,
    contactPhone: provider.contactPhone,
    altPhone: provider.altPhone,
    address: provider.address,
    latitude: provider.latitude,
    longitude: provider.longitude,
    coordinatesVerified: provider.coordinatesVerified,
    locationLabel: provider.coordinatesVerified ? 'GPS_VERIFIED' : 'ADMINISTRATIVE_AREA_ONLY',
    serviceRadiusKm: provider.serviceRadiusKm,
    verificationStatus: provider.verificationStatus,
    verifiedAt: provider.verifiedAt,
    suspendedAt: provider.suspendedAt,
    rejectionReason: provider.rejectionReason,
    suspensionReason: provider.suspensionReason,
    ratingAverage: provider.ratingAverage,
    ratingCount: provider.ratingCount,
    ...(kycDocs ? { kycDocuments: kycDocs.map(toSafeKycDocSummary) } : {}),
    createdAt: provider.createdAt,
    updatedAt: provider.updatedAt,
  };
}

function checkRequiredKycDocsForProviderType(
  providerType: ProviderType,
  docs: IProviderKycDocument[]
): { ok: boolean; missingMessage?: string } {
  const types = new Set(docs.map((d) => d.docType));
  if (!types.has('IDENTITY_ID')) {
    return {
      ok: false,
      missingMessage: 'An IDENTITY_ID KYC document is required before verification.',
    };
  }
  if (providerType === 'RENTAL_BUSINESS' && !types.has('CHC_REGISTRATION')) {
    return {
      ok: false,
      missingMessage:
        'A CHC_REGISTRATION business document is required alongside IDENTITY_ID for RENTAL_BUSINESS verification.',
    };
  }
  return { ok: true };
}

export async function registerProvider(
  userId: Types.ObjectId | string,
  input: RegisterProviderInput
) {
  const existing = await MachineryProvider.findOne({ userId });
  if (existing) {
    throw new AppError(
      409,
      'DUPLICATE_PROVIDER_PROFILE',
      'A machinery provider profile already exists for this user account.'
    );
  }

  const normalizedAddress = validateAndNormalizeAddress(input.address);
  const { hasLat, hasLon } = validateCoordinatesPair(input.latitude, input.longitude);

  const created = await MachineryProvider.create({
    userId,
    providerType: input.providerType,
    ownerOrBusinessName: input.ownerOrBusinessName.trim(),
    contactPhone: input.contactPhone.trim(),
    altPhone: input.altPhone?.trim(),
    address: normalizedAddress,
    ...(hasLat && hasLon
      ? {
          latitude: input.latitude,
          longitude: input.longitude,
          // S1 security hardening: client ke bheje coordinates bina verification ke `coordinatesVerified: true` nahi maane jaate
          coordinatesVerified: false,
        }
      : { coordinatesVerified: false }),
    serviceRadiusKm: input.serviceRadiusKm ?? 25,
    verificationStatus: 'PENDING',
  });

  await recordYantraAuditLog({
    actorUserId: userId,
    actorRole: 'farmer',
    actionType: 'PROVIDER_REGISTER',
    targetCollection: 'MachineryProvider',
    targetId: created._id as Types.ObjectId,
    newValue: {
      providerType: created.providerType,
      state: normalizedAddress.state,
      district: normalizedAddress.district,
      verificationStatus: 'PENDING',
    },
  });

  return toProviderProfileDto(created, []);
}

export async function getOwnProviderProfile(providerId: Types.ObjectId) {
  const provider = await MachineryProvider.findById(providerId).select('+kycDocuments');
  if (!provider) {
    throw new NotFoundError('Machinery provider profile');
  }
  if (provider.verificationStatus === 'SUSPENDED' && !provider.suspendedAt) {
    const latestSuspendLog = await YantraAuditLog.findOne({
      targetCollection: 'MachineryProvider',
      targetId: String(provider._id),
      actionType: 'PROVIDER_SUSPEND',
    })
      .sort({ timestamp: -1 })
      .select('timestamp')
      .lean();
    if (latestSuspendLog?.timestamp) {
      provider.suspendedAt = latestSuspendLog.timestamp;
    }
  }
  return toProviderProfileDto(provider, provider.kycDocuments || []);
}

export async function updateOwnProviderProfile(
  provider: IMachineryProvider,
  actorUserId: Types.ObjectId | string,
  patch: UpdateProviderInput
) {
  if (provider.verificationStatus === 'SUSPENDED') {
    throw new AuthorizationError(
      'Suspended provider accounts cannot modify profile details. Please contact Krishi Setu administration.'
    );
  }

  const previous = {
    providerType: provider.providerType,
    ownerOrBusinessName: provider.ownerOrBusinessName,
    address: provider.address,
    verificationStatus: provider.verificationStatus,
  };

  let identityOrAddressChanged = false;

  if (patch.providerType !== undefined && patch.providerType !== provider.providerType) {
    provider.providerType = patch.providerType;
    identityOrAddressChanged = true;
  }
  if (
    patch.ownerOrBusinessName !== undefined &&
    patch.ownerOrBusinessName.trim() !== provider.ownerOrBusinessName
  ) {
    provider.ownerOrBusinessName = patch.ownerOrBusinessName.trim();
    identityOrAddressChanged = true;
  }
  if (patch.contactPhone !== undefined) {
    provider.contactPhone = patch.contactPhone.trim();
  }
  if (patch.altPhone !== undefined) {
    provider.altPhone = patch.altPhone.trim();
  }
  if (patch.serviceRadiusKm !== undefined) {
    provider.serviceRadiusKm = patch.serviceRadiusKm;
  }

  if (patch.address !== undefined) {
    const mergedAddr: ProviderAddressInput = {
      line1: patch.address.line1 ?? provider.address.line1,
      state: patch.address.state ?? provider.address.state,
      district: patch.address.district ?? provider.address.district,
      tehsil:
        patch.address.tehsil !== undefined ? patch.address.tehsil : provider.address.tehsil,
      village:
        patch.address.village !== undefined ? patch.address.village : provider.address.village,
      pinCode: patch.address.pinCode ?? provider.address.pinCode,
    };
    const normalized = validateAndNormalizeAddress(mergedAddr);
    provider.address = normalized;
    identityOrAddressChanged = true;
  }

  if (patch.latitude !== undefined || patch.longitude !== undefined) {
    const nextLat = patch.latitude ?? provider.latitude;
    const nextLon = patch.longitude ?? provider.longitude;
    validateCoordinatesPair(nextLat, nextLon);
    const coordsChanged = nextLat !== provider.latitude || nextLon !== provider.longitude;
    provider.latitude = nextLat;
    provider.longitude = nextLon;
    // S1 security hardening: client payload se coordinatesVerified: true set nahi ho sakta; coordinate change par reset hota hai
    if (coordsChanged || nextLat == null || nextLon == null) {
      provider.coordinatesVerified = false;
    }
  }

  // Agar verified provider apna legal entity / business type / address badalta hai toh dobara verification zaroori hai
  if (provider.verificationStatus === 'VERIFIED' && identityOrAddressChanged) {
    provider.verificationStatus = 'PENDING';
    provider.verifiedBy = undefined;
    provider.verifiedAt = undefined;
  }

  await provider.save();

  await recordYantraAuditLog({
    actorUserId,
    actorRole: 'provider',
    actionType: 'PROVIDER_UPDATE',
    targetCollection: 'MachineryProvider',
    targetId: provider._id as Types.ObjectId,
    previousValue: previous,
    newValue: {
      providerType: provider.providerType,
      ownerOrBusinessName: provider.ownerOrBusinessName,
      address: provider.address,
      verificationStatus: provider.verificationStatus,
    },
  });

  const refreshed = await MachineryProvider.findById(provider._id).select('+kycDocuments');
  return toProviderProfileDto(refreshed!, refreshed?.kycDocuments || []);
}

export async function resubmitRejectedProvider(
  providerId: Types.ObjectId,
  actorUserId: Types.ObjectId | string,
  note?: string
) {
  const provider = await MachineryProvider.findById(providerId).select('+kycDocuments');
  if (!provider) {
    throw new NotFoundError('Machinery provider profile');
  }

  if (provider.verificationStatus === 'SUSPENDED') {
    throw new AuthorizationError(
      'Suspended provider accounts cannot self-resubmit. Admin review is required.'
    );
  }
  if (provider.verificationStatus !== 'REJECTED') {
    throw new ValidationError(
      `Only REJECTED provider profiles can be resubmitted (current status: ${provider.verificationStatus}).`
    );
  }

  const docs = provider.kycDocuments || [];
  const kycCheck = checkRequiredKycDocsForProviderType(provider.providerType, docs);
  if (!kycCheck.ok) {
    throw new ValidationError(kycCheck.missingMessage!);
  }

  const previousReason = provider.rejectionReason;
  provider.verificationStatus = 'PENDING';
  provider.rejectionReason = undefined;
  await provider.save();

  await recordYantraAuditLog({
    actorUserId,
    actorRole: 'provider',
    actionType: 'PROVIDER_RESUBMIT',
    targetCollection: 'MachineryProvider',
    targetId: provider._id as Types.ObjectId,
    previousValue: { verificationStatus: 'REJECTED', rejectionReason: previousReason },
    newValue: { verificationStatus: 'PENDING' },
    reason: note?.trim(),
  });

  return toProviderProfileDto(provider, docs);
}

export async function listOwnKycDocuments(providerId: Types.ObjectId) {
  const provider = await MachineryProvider.findById(providerId).select('verificationStatus +kycDocuments');
  if (!provider) {
    throw new NotFoundError('Machinery provider profile');
  }
  const docs = provider.kycDocuments || [];
  return {
    providerId: provider._id,
    verificationStatus: provider.verificationStatus,
    totalDocuments: docs.length,
    documents: docs.map(toSafeKycDocSummary),
  };
}

export async function uploadProviderKycDocument(
  providerId: Types.ObjectId,
  actorUserId: Types.ObjectId | string,
  docType: KycDocumentType,
  file: Express.Multer.File | undefined
) {
  if (!file) {
    throw new ValidationError('KYC document file is required under multipart field "document".');
  }

  const provider = await MachineryProvider.findById(providerId).select('+kycDocuments');
  if (!provider) {
    throw new NotFoundError('Machinery provider profile');
  }
  if (provider.verificationStatus === 'SUSPENDED') {
    throw new AuthorizationError('Suspended provider accounts cannot upload KYC documents.');
  }

  const currentDocs = provider.kycDocuments || [];
  if (currentDocs.length >= YANTRA_MAX_KYC_DOCUMENTS) {
    throw new ValidationError(
      `Maximum ${YANTRA_MAX_KYC_DOCUMENTS} KYC documents allowed per provider profile.`
    );
  }

  const stored = await yantraStorage.savePrivateKycDocument(file);
  const newDoc: IProviderKycDocument = {
    docId: crypto.randomUUID(),
    docType,
    fileKey: stored.fileKey,
    originalName: stored.originalName,
    mimeType: stored.mimeType,
    sizeBytes: stored.sizeBytes,
    uploadedAt: new Date(),
  };

  provider.kycDocuments = [...currentDocs, newDoc];
  await provider.save();

  await recordYantraAuditLog({
    actorUserId,
    actorRole: 'provider',
    actionType: 'KYC_UPLOAD',
    targetCollection: 'MachineryProvider',
    targetId: provider._id as Types.ObjectId,
    newValue: {
      docId: newDoc.docId,
      docType: newDoc.docType,
      mimeType: newDoc.mimeType,
      sizeBytes: newDoc.sizeBytes,
    },
  });

  return toSafeKycDocSummary(newDoc);
}

export async function deleteOwnKycDocument(
  providerId: Types.ObjectId,
  actorUserId: Types.ObjectId | string,
  docId: string
) {
  const provider = await MachineryProvider.findById(providerId).select('+kycDocuments');
  if (!provider) {
    throw new NotFoundError('Machinery provider profile');
  }

  if (
    provider.verificationStatus === 'VERIFIED' ||
    provider.verificationStatus === 'SUSPENDED'
  ) {
    throw new AuthorizationError(
      `KYC documents cannot be deleted while provider verification status is ${provider.verificationStatus}.`
    );
  }

  const currentDocs = provider.kycDocuments || [];
  const target = currentDocs.find((d) => d.docId === docId);
  if (!target) {
    throw new NotFoundError('KYC document');
  }

  provider.kycDocuments = currentDocs.filter((d) => d.docId !== docId);
  await provider.save();
  await yantraStorage.deletePrivateKycDocument(target.fileKey);

  await recordYantraAuditLog({
    actorUserId,
    actorRole: 'provider',
    actionType: 'KYC_DELETE',
    targetCollection: 'MachineryProvider',
    targetId: provider._id as Types.ObjectId,
    previousValue: { docId: target.docId, docType: target.docType },
  });

  return { deletedDocId: target.docId };
}

export async function readAuthorizedKycDocument(params: {
  providerId: string;
  docId: string;
  actorUserId?: Types.ObjectId | string;
  actorRole: 'farmer' | 'admin' | 'system';
}) {
  if (!mongoose.isValidObjectId(params.providerId)) {
    throw new ValidationError('Invalid provider ID.');
  }

  const provider = await MachineryProvider.findById(params.providerId).select('+kycDocuments');
  if (!provider) {
    throw new NotFoundError('Machinery provider profile');
  }

  const isAdmin = params.actorRole === 'admin';
  const isOwner =
    Boolean(params.actorUserId) && String(provider.userId) === String(params.actorUserId);

  if (!isAdmin && !isOwner) {
    throw new AuthorizationError(
      'Only the KYC document owner or an authorized administrator can access this file.'
    );
  }

  const doc = (provider.kycDocuments || []).find((d) => d.docId === params.docId);
  if (!doc) {
    throw new NotFoundError('KYC document');
  }

  const buffer = await yantraStorage.readPrivateKycDocument(doc.fileKey);

  await recordYantraAuditLog({
    actorUserId:
      params.actorUserId && mongoose.isValidObjectId(params.actorUserId)
        ? params.actorUserId
        : undefined,
    actorRole: isAdmin ? 'admin' : 'provider',
    actionType: 'KYC_ACCESS',
    targetCollection: 'MachineryProvider',
    targetId: provider._id as Types.ObjectId,
    newValue: { docId: doc.docId, docType: doc.docType },
  });

  return {
    buffer,
    mimeType: doc.mimeType,
    originalName: doc.originalName,
    docId: doc.docId,
  };
}

export async function adminListProviderApplications(filters: AdminProviderFilter = {}) {
  const query: Record<string, unknown> = {};
  if (filters.verificationStatus) query.verificationStatus = filters.verificationStatus;
  if (filters.providerType) query.providerType = filters.providerType;
  if (filters.state) query['address.state'] = new RegExp(`^${filters.state.trim()}$`, 'i');
  if (filters.district) {
    query['address.district'] = new RegExp(`^${filters.district.trim()}$`, 'i');
  }
  if (filters.q && filters.q.trim()) {
    const escaped = filters.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    query.$or = [
      { ownerOrBusinessName: regex },
      { contactPhone: regex },
      { 'address.district': regex },
      { 'address.pinCode': regex },
    ];
  }

  const page = Math.max(1, filters.page || 1);
  const limit = Math.min(50, Math.max(1, filters.limit || 20));

  const [total, docs] = await Promise.all([
    MachineryProvider.countDocuments(query),
    MachineryProvider.find(query)
      .select('+kycDocuments')
      .populate('userId', 'name phone role isActive')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  const providers = docs.map((doc) => ({
    ...toProviderProfileDto(doc as unknown as IMachineryProvider, doc.kycDocuments || []),
    user: doc.userId,
    kycDocumentCount: (doc.kycDocuments || []).length,
  }));

  return {
    providers,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function adminGetProviderApplicationDetails(providerId: string) {
  if (!mongoose.isValidObjectId(providerId)) {
    throw new ValidationError('Invalid provider ID.');
  }

  const provider = await MachineryProvider.findById(providerId)
    .select('+kycDocuments')
    .populate('userId', 'name phone role isActive createdAt');

  if (!provider) {
    throw new NotFoundError('Machinery provider profile');
  }

  const [listingsCount, operatorsCount] = await Promise.all([
    MachineryListing.countDocuments({ providerId: provider._id }),
    MachineryOperator.countDocuments({ providerId: provider._id }),
  ]);

  return {
    ...toProviderProfileDto(provider, provider.kycDocuments || []),
    user: provider.userId,
    kycDocumentCount: (provider.kycDocuments || []).length,
    listingsCount,
    operatorsCount,
  };
}

export async function adminSetProviderVerificationStatus(
  actor: { userId?: string; role: 'admin' | 'system' },
  providerId: string,
  targetStatus: 'VERIFIED' | 'REJECTED' | 'SUSPENDED',
  reason?: string
) {
  if (!mongoose.isValidObjectId(providerId)) {
    throw new ValidationError('Invalid provider ID.');
  }
  if ((targetStatus === 'REJECTED' || targetStatus === 'SUSPENDED') && !reason?.trim()) {
    throw new ValidationError(`A reason is required when setting provider status to ${targetStatus}.`);
  }

  return withKeyedLocks([`provider:${providerId}`], async () => {
    const provider = await MachineryProvider.findById(providerId).select('+kycDocuments');
    if (!provider) {
      throw new NotFoundError('Machinery provider profile');
    }

    if (targetStatus === 'VERIFIED') {
      const kycCheck = checkRequiredKycDocsForProviderType(
        provider.providerType,
        provider.kycDocuments || []
      );
      if (!kycCheck.ok) {
        throw new ValidationError(kycCheck.missingMessage!);
      }
    }

    const previousStatus = provider.verificationStatus;
    provider.verificationStatus = targetStatus;

    if (targetStatus === 'VERIFIED') {
      provider.verifiedBy =
        actor.userId && mongoose.isValidObjectId(actor.userId)
          ? new mongoose.Types.ObjectId(actor.userId)
          : undefined;
      provider.verifiedAt = new Date();
      provider.suspendedAt = undefined;
      provider.rejectionReason = undefined;
      provider.suspensionReason = undefined;
    } else if (targetStatus === 'REJECTED') {
      provider.verifiedBy = undefined;
      provider.verifiedAt = undefined;
      provider.rejectionReason = reason?.trim();
    } else if (targetStatus === 'SUSPENDED') {
      provider.suspendedAt = new Date();
      provider.suspensionReason = reason?.trim();
    }

    await provider.save();

    const actionType =
      targetStatus === 'VERIFIED'
        ? 'PROVIDER_VERIFY'
        : targetStatus === 'REJECTED'
          ? 'PROVIDER_REJECT'
          : 'PROVIDER_SUSPEND';

    await recordYantraAuditLog({
      actorUserId:
        actor.userId && mongoose.isValidObjectId(actor.userId) ? actor.userId : undefined,
      actorRole: actor.role,
      actionType,
      targetCollection: 'MachineryProvider',
      targetId: provider._id as Types.ObjectId,
      previousValue: { verificationStatus: previousStatus },
      newValue: { verificationStatus: targetStatus },
      reason: reason?.trim(),
    });

    // Provider verification aur listing approval alag-alag rehte hain; public search mein sirf VERIFIED providers dikhte hain
    return toProviderProfileDto(provider, provider.kycDocuments || []);
  });
}

/**
 * Database se nikle asli provider overview counts aur recent sanitized bookings return karta hai (koi fake revenue nahi).
 * PENDING, REJECTED, VERIFIED aur SUSPENDED sabhi providers ke liye read-only accessible hai.
 */
export async function getProviderOverviewSummary(providerId: Types.ObjectId) {
  await expireStalePendingBookings();

  const provider = await MachineryProvider.findById(providerId).lean();
  if (!provider) {
    throw new NotFoundError('Machinery provider profile');
  }

  const [listingAgg, operatorAgg, bookingAgg, recentDocs] = await Promise.all([
    MachineryListing.aggregate([
      { $match: { providerId: provider._id } },
      {
        $group: {
          _id: '$approvalStatus',
          count: { $sum: 1 },
          availableApprovedCount: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ['$approvalStatus', 'APPROVED'] },
                    { $eq: ['$isAvailableForBooking', true] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          enabledCount: {
            $sum: { $cond: [{ $eq: ['$isAvailableForBooking', true] }, 1, 0] },
          },
        },
      },
    ]),
    MachineryOperator.aggregate([
      { $match: { providerId: provider._id } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    MachineryBooking.aggregate([
      { $match: { providerId: provider._id } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    MachineryBooking.find({ providerId: provider._id })
      .populate('farmerUserId', 'name phone state district')
      .populate('listingId', 'titleEn titleHi brand modelName category pricing')
      .populate('operatorId', 'fullName phone experienceYears status')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
  ]);

  const listingStatusCounts: Record<string, number> = {
    APPROVED: 0,
    PENDING_APPROVAL: 0,
    REJECTED: 0,
    SUSPENDED: 0,
  };
  let totalListings = 0;
  let availableListings = 0;
  let enabledListings = 0;

  for (const row of listingAgg) {
    const count = Number(row.count) || 0;
    totalListings += count;
    availableListings += Number(row.availableApprovedCount) || 0;
    enabledListings += Number(row.enabledCount) || 0;
    if (row._id && row._id in listingStatusCounts) {
      listingStatusCounts[row._id] = count;
    }
  }

  const operatorCounts = {
    total: 0,
    active: 0,
    onLeave: 0,
    inactive: 0,
  };
  for (const row of operatorAgg) {
    const count = Number(row.count) || 0;
    operatorCounts.total += count;
    if (row._id === 'ACTIVE') operatorCounts.active = count;
    else if (row._id === 'ON_LEAVE') operatorCounts.onLeave = count;
    else if (row._id === 'INACTIVE') operatorCounts.inactive = count;
  }

  const bookingCountsByStatus: Record<BookingStatus, number> = {
    PENDING: 0,
    ACCEPTED: 0,
    REJECTED: 0,
    IN_PROGRESS: 0,
    COMPLETED: 0,
    CANCELLED: 0,
    EXPIRED: 0,
  };
  let totalBookings = 0;
  for (const row of bookingAgg) {
    const statusKey = row._id as BookingStatus;
    const count = Number(row.count) || 0;
    totalBookings += count;
    if ((BOOKING_STATUSES as readonly string[]).includes(statusKey)) {
      bookingCountsByStatus[statusKey] = count;
    }
  }

  const recentBookings = recentDocs.map((doc) => {
    const sanitized = { ...doc } as Record<string, any>;
    if (sanitized.operatorId && typeof sanitized.operatorId === 'object') {
      const op = { ...sanitized.operatorId };
      delete op.licenseNumber;
      sanitized.operatorId = op;
    }
    return sanitized;
  });

  return {
    provider: {
      _id: provider._id,
      ownerOrBusinessName: provider.ownerOrBusinessName,
      providerType: provider.providerType,
      verificationStatus: provider.verificationStatus,
      rejectionReason: provider.rejectionReason,
      suspensionReason: provider.suspensionReason,
      address: provider.address,
      serviceRadiusKm: provider.serviceRadiusKm,
      locationLabel: provider.coordinatesVerified ? 'GPS_VERIFIED' : 'ADMINISTRATIVE_AREA_ONLY',
    },
    listings: {
      total: totalListings,
      approved: listingStatusCounts.APPROVED,
      available: availableListings,
      enabledForBooking: enabledListings,
      pendingApproval: listingStatusCounts.PENDING_APPROVAL,
      rejected: listingStatusCounts.REJECTED,
      suspended: listingStatusCounts.SUSPENDED,
    },
    operators: operatorCounts,
    bookings: {
      total: totalBookings,
      byStatus: bookingCountsByStatus,
    },
    recentBookings,
  };
}
