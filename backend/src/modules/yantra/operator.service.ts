/**
 * Krishi Yantra Operator Management Service
 *
 * Yeh service verified providers ke operators create/update/activate/deactivate karne,
 * catalogue machine skills validate karne, aur leave/blocked dates manage karne ka kaam karti hai.
 * Har response mein private `licenseNumber` ko chhupa kar rakha jata hai.
 */
import mongoose, { Types } from 'mongoose';
import {
  IMachineryOperator,
  IOperatorBlockedDate,
  MachineryOperator,
  OperatorStatus,
} from '../../models/MachineryOperator';
import { IMachineryProvider } from '../../models/MachineryProvider';
import { MachineryCatalogueItem } from '../../models/MachineryCatalogueItem';
import { MachineryCategory, MachineryCategoryCode } from '../../models/MachineryCategory';
import { BookingSlotLock } from '../../models/BookingSlotLock';
import {
  AppError,
  AuthorizationError,
  NotFoundError,
  ValidationError,
} from '../../shared/errors';
import { recordYantraAuditLog } from './audit.service';
import { cleanupOrphanedExpiredLocks } from './booking-hold.service';

export interface BlockedDateInput {
  date: string;
  reason?: string;
}

export interface CreateOperatorInput {
  fullName: string;
  phone: string;
  experienceYears?: number;
  licenseNumber?: string;
  skilledCatalogueIds?: string[];
  skilledCategoryCodes?: MachineryCategoryCode[];
  status?: OperatorStatus;
  blockedDates?: BlockedDateInput[];
}

export interface UpdateOperatorInput {
  fullName?: string;
  phone?: string;
  experienceYears?: number;
  licenseNumber?: string;
  skilledCatalogueIds?: string[];
  skilledCategoryCodes?: MachineryCategoryCode[];
}

export interface UpdateOperatorAvailabilityInput {
  status?: OperatorStatus;
  blockedDates?: BlockedDateInput[];
  addBlockedDates?: BlockedDateInput[];
  removeBlockedDates?: string[];
}

/**
 * Check karta hai ki YYYY-MM-DD string ek valid calendar date hai ya nahi
 */
function assertValidIsoDate(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    throw new ValidationError(`Invalid date format "${dateStr}". Expected YYYY-MM-DD.`);
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() + 1 !== m ||
    dt.getUTCDate() !== d
  ) {
    throw new ValidationError(`Invalid calendar date "${dateStr}".`);
  }
  return dateStr;
}

function normalizeBlockedDates(entries: BlockedDateInput[]): IOperatorBlockedDate[] {
  const byDate = new Map<string, IOperatorBlockedDate>();
  for (const item of entries) {
    const validDate = assertValidIsoDate(item.date.trim());
    byDate.set(validDate, {
      date: validDate,
      ...(item.reason?.trim() ? { reason: item.reason.trim() } : {}),
    });
  }
  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
}

function assertProviderCanManageOperators(provider: IMachineryProvider) {
  if (provider.verificationStatus === 'SUSPENDED' || provider.verificationStatus === 'REJECTED') {
    throw new AuthorizationError(
      `Provider account is ${provider.verificationStatus} and cannot create or modify operators.`
    );
  }
}

async function resolveAndValidateSkills(
  skilledCatalogueIds?: string[],
  skilledCategoryCodes?: MachineryCategoryCode[]
): Promise<Types.ObjectId[]> {
  const collectedIds = new Set<string>();

  if (skilledCatalogueIds && skilledCatalogueIds.length > 0) {
    for (const rawId of skilledCatalogueIds) {
      if (!mongoose.isValidObjectId(rawId)) {
        throw new ValidationError(`Invalid machine skill catalogue ID: ${rawId}`);
      }
      collectedIds.add(rawId);
    }
  }

  const activeCategories = await MachineryCategory.find({ isActive: true }).select('code').lean();
  const activeCategorySet = new Set(activeCategories.map((c) => c.code));

  if (skilledCategoryCodes && skilledCategoryCodes.length > 0) {
    for (const code of skilledCategoryCodes) {
      if (!activeCategorySet.has(code)) {
        throw new ValidationError(
          `Machinery category "${code}" is invalid or currently deactivated.`
        );
      }
    }
    const itemsInCats = await MachineryCatalogueItem.find({
      category: { $in: skilledCategoryCodes },
      isActive: true,
    })
      .select('_id')
      .lean();
    for (const item of itemsInCats) {
      collectedIds.add(String(item._id));
    }
  }

  if (collectedIds.size === 0) {
    throw new ValidationError(
      'At least one active machine skill (skilledCatalogueIds or skilledCategoryCodes) is required.'
    );
  }

  const objIds = Array.from(collectedIds).map((id) => new Types.ObjectId(id));
  const foundItems = await MachineryCatalogueItem.find({
    _id: { $in: objIds },
    isActive: true,
  })
    .select('_id category isActive')
    .lean();

  if (foundItems.length !== objIds.length) {
    throw new ValidationError(
      'One or more machine skill references do not exist or are currently inactive.'
    );
  }

  for (const item of foundItems) {
    if (!activeCategorySet.has(item.category)) {
      throw new ValidationError(
        `Machine skill "${String(item._id)}" belongs to deactivated category "${item.category}".`
      );
    }
  }

  return objIds;
}

function toSafeOperatorDto(
  doc: IMachineryOperator | Record<string, unknown>,
  hasLicenseOnFile: boolean
) {
  const plain = typeof (doc as any).toObject === 'function' ? (doc as any).toObject() : { ...doc };
  // Public ya provider DTO response mein raw licenseNumber kabhi expose na karein
  delete plain.licenseNumber;
  return {
    _id: plain._id,
    providerId: plain.providerId,
    fullName: plain.fullName,
    phone: plain.phone,
    experienceYears: plain.experienceYears,
    hasLicenseOnFile,
    skilledCatalogueIds: plain.skilledCatalogueIds,
    status: plain.status,
    blockedDates: plain.blockedDates || [],
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt,
  };
}

async function fetchOwnedOperatorOrThrow(
  providerId: Types.ObjectId,
  operatorId: string,
  includeLicenseCheck = false
) {
  if (!mongoose.isValidObjectId(operatorId)) {
    throw new ValidationError('Invalid operator ID.');
  }

  const query = MachineryOperator.findById(operatorId);
  if (includeLicenseCheck) {
    query.select('+licenseNumber');
  }
  const op = await query;

  if (!op) {
    throw new NotFoundError('Machinery operator');
  }

  if (String(op.providerId) !== String(providerId)) {
    throw new AuthorizationError('You do not have permission to access or modify this operator.');
  }

  return op;
}

export async function createProviderOperator(
  provider: IMachineryProvider,
  actorUserId: Types.ObjectId | string,
  input: CreateOperatorInput
) {
  assertProviderCanManageOperators(provider);

  const skillObjIds = await resolveAndValidateSkills(
    input.skilledCatalogueIds,
    input.skilledCategoryCodes
  );

  const normalizedBlockedDates = input.blockedDates
    ? normalizeBlockedDates(input.blockedDates)
    : [];

  const trimmedLicense = input.licenseNumber?.trim();

  const created = await MachineryOperator.create({
    providerId: provider._id,
    fullName: input.fullName.trim(),
    phone: input.phone.trim(),
    experienceYears: input.experienceYears ?? 0,
    ...(trimmedLicense ? { licenseNumber: trimmedLicense } : {}),
    skilledCatalogueIds: skillObjIds,
    status: input.status ?? 'ACTIVE',
    blockedDates: normalizedBlockedDates,
  });

  await recordYantraAuditLog({
    actorUserId,
    actorRole: 'provider',
    actionType: 'OPERATOR_CREATE',
    targetCollection: 'MachineryOperator',
    targetId: created._id as Types.ObjectId,
    newValue: {
      providerId: String(provider._id),
      fullName: created.fullName,
      status: created.status,
      skillCount: skillObjIds.length,
    },
  });

  const populated = await MachineryOperator.findById(created._id)
    .populate('skilledCatalogueIds', 'code nameEn nameHi category isActive')
    .lean();

  return toSafeOperatorDto(populated || created, Boolean(trimmedLicense));
}

export async function listProviderOperators(providerId: Types.ObjectId) {
  const operators = await MachineryOperator.find({ providerId })
    .select('+licenseNumber')
    .populate('skilledCatalogueIds', 'code nameEn nameHi category isActive')
    .sort({ createdAt: -1 })
    .lean();

  return operators.map((op) =>
    toSafeOperatorDto(op as unknown as Record<string, unknown>, Boolean(op.licenseNumber))
  );
}

export async function getProviderOperatorById(
  providerId: Types.ObjectId,
  operatorId: string
) {
  const op = await fetchOwnedOperatorOrThrow(providerId, operatorId, true);
  const hasLicense = Boolean(op.licenseNumber);
  await op.populate('skilledCatalogueIds', 'code nameEn nameHi category isActive');
  return toSafeOperatorDto(op, hasLicense);
}

export async function updateProviderOperator(
  provider: IMachineryProvider,
  actorUserId: Types.ObjectId | string,
  operatorId: string,
  patch: UpdateOperatorInput
) {
  assertProviderCanManageOperators(provider);
  const op = await fetchOwnedOperatorOrThrow(provider._id as Types.ObjectId, operatorId, true);

  const previous = {
    fullName: op.fullName,
    phone: op.phone,
    experienceYears: op.experienceYears,
    skillCount: op.skilledCatalogueIds.length,
  };

  if (patch.fullName !== undefined) op.fullName = patch.fullName.trim();
  if (patch.phone !== undefined) op.phone = patch.phone.trim();
  if (patch.experienceYears !== undefined) op.experienceYears = patch.experienceYears;
  if (patch.licenseNumber !== undefined) {
    op.licenseNumber = patch.licenseNumber.trim() || undefined;
  }

  if (patch.skilledCatalogueIds !== undefined || patch.skilledCategoryCodes !== undefined) {
    op.skilledCatalogueIds = await resolveAndValidateSkills(
      patch.skilledCatalogueIds,
      patch.skilledCategoryCodes
    );
  }

  await op.save();

  await recordYantraAuditLog({
    actorUserId,
    actorRole: 'provider',
    actionType: 'OPERATOR_UPDATE',
    targetCollection: 'MachineryOperator',
    targetId: op._id as Types.ObjectId,
    previousValue: previous,
    newValue: {
      fullName: op.fullName,
      phone: op.phone,
      experienceYears: op.experienceYears,
      skillCount: op.skilledCatalogueIds.length,
    },
  });

  const hasLicense = Boolean(op.licenseNumber);
  await op.populate('skilledCatalogueIds', 'code nameEn nameHi category isActive');
  return toSafeOperatorDto(op, hasLicense);
}

export async function updateProviderOperatorAvailability(
  provider: IMachineryProvider,
  actorUserId: Types.ObjectId | string,
  operatorId: string,
  input: UpdateOperatorAvailabilityInput
) {
  assertProviderCanManageOperators(provider);
  await cleanupOrphanedExpiredLocks();
  const op = await fetchOwnedOperatorOrThrow(provider._id as Types.ObjectId, operatorId, true);

  const previous = {
    status: op.status,
    blockedDatesCount: op.blockedDates.length,
  };

  if (input.status !== undefined) {
    if (input.status === 'INACTIVE' || input.status === 'ON_LEAVE') {
      const istNow = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
      const todayIst = `${istNow.getUTCFullYear()}-${String(istNow.getUTCMonth() + 1).padStart(
        2,
        '0'
      )}-${String(istNow.getUTCDate()).padStart(2, '0')}`;
      const activeFutureLock = await BookingSlotLock.findOne({
        resourceType: 'OPERATOR',
        resourceId: op._id,
        lockState: 'CONFIRMED',
        serviceDate: { $gte: todayIst },
      })
        .select('serviceDate')
        .lean();
      if (activeFutureLock) {
        throw new AppError(
          409,
          'OPERATOR_HAS_CONFIRMED_BOOKING',
          `Operator has a confirmed booking on ${activeFutureLock.serviceDate} and cannot be marked ${input.status} until it completes or is cancelled.`
        );
      }
    }
    op.status = input.status;
  }

  let nextBlockedDates = op.blockedDates || [];
  if (input.blockedDates !== undefined) {
    nextBlockedDates = normalizeBlockedDates(input.blockedDates);
  } else {
    const map = new Map<string, IOperatorBlockedDate>();
    for (const existing of op.blockedDates || []) {
      map.set(existing.date, {
        date: existing.date,
        ...(existing.reason ? { reason: existing.reason } : {}),
      });
    }
    if (input.addBlockedDates) {
      for (const entry of normalizeBlockedDates(input.addBlockedDates)) {
        map.set(entry.date, entry);
      }
    }
    if (input.removeBlockedDates) {
      for (const rem of input.removeBlockedDates) {
        const valid = assertValidIsoDate(rem.trim());
        map.delete(valid);
      }
    }
    nextBlockedDates = Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
  }

  if (nextBlockedDates.length > 0) {
    const blockedDateStrings = nextBlockedDates.map((b) => b.date);
    const conflictLock = await BookingSlotLock.findOne({
      resourceType: 'OPERATOR',
      resourceId: op._id,
      lockState: 'CONFIRMED',
      serviceDate: { $in: blockedDateStrings },
    })
      .select('serviceDate')
      .lean();
    if (conflictLock) {
      throw new AppError(
        409,
        'OPERATOR_HAS_CONFIRMED_BOOKING',
        `Operator already has a confirmed booking on ${conflictLock.serviceDate}; cancel or reassign that booking before blocking this date.`
      );
    }
  }
  op.blockedDates = nextBlockedDates;

  await op.save();

  await recordYantraAuditLog({
    actorUserId,
    actorRole: 'provider',
    actionType: 'OPERATOR_STATUS',
    targetCollection: 'MachineryOperator',
    targetId: op._id as Types.ObjectId,
    previousValue: previous,
    newValue: {
      status: op.status,
      blockedDatesCount: op.blockedDates.length,
    },
  });

  const hasLicense = Boolean(op.licenseNumber);
  await op.populate('skilledCatalogueIds', 'code nameEn nameHi category isActive');
  return toSafeOperatorDto(op, hasLicense);
}
