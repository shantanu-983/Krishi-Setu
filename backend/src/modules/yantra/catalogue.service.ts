/**
 * Krishi Yantra Catalogue & Category Management Service
 *
 * Yeh service public active reference categories/catalogue templates list karti hai
 * aur Admin ke liye categories/items create, update aur active/inactive toggle karne ki suvidha deti hai.
 */
import mongoose, { Types } from 'mongoose';
import { MachineryCategory, MachineryCategoryCode } from '../../models/MachineryCategory';
import { MachineryCatalogueItem, PricingUnit } from '../../models/MachineryCatalogueItem';
import { AppError, NotFoundError, ValidationError } from '../../shared/errors';
import { recordYantraAuditLog } from './audit.service';
import {
  resolveCatalogueItemVisualMeta,
  resolveCategoryVisualMeta,
} from './catalogue-visuals';

export interface AdminActorContext {
  userId?: Types.ObjectId | string;
  role: 'admin' | 'system';
}

export interface CreateCatalogueItemInput {
  code: string;
  category: MachineryCategoryCode;
  nameEn: string;
  nameHi: string;
  descriptionEn: string;
  descriptionHi: string;
  supportedUnits: PricingUnit[];
  defaultHoursPerAcre?: number;
  isActive?: boolean;
}

export interface UpdateCatalogueItemInput {
  category?: MachineryCategoryCode;
  nameEn?: string;
  nameHi?: string;
  descriptionEn?: string;
  descriptionHi?: string;
  supportedUnits?: PricingUnit[];
  defaultHoursPerAcre?: number;
  isActive?: boolean;
}

export async function listPublicCatalogue(filters: {
  category?: MachineryCategoryCode;
  q?: string;
} = {}) {
  const categories = await MachineryCategory.find({ isActive: true })
    .sort({ displayOrder: 1, nameEn: 1 })
    .lean();

  const activeCategoryCodes = categories.map((c) => c.code);
  const itemFilter: Record<string, unknown> = {
    isActive: true,
    category: { $in: activeCategoryCodes },
  };

  if (filters.category) {
    if (!activeCategoryCodes.includes(filters.category)) {
      return {
        isReferenceTemplateOnly: true,
        notActualRentalAvailability: true,
        noticeEn:
          'Master catalogue entries are reference templates only and do not represent real-world rental inventory.',
        noticeHi:
          'मास्टर कैटलॉग केवल संदर्भ सूची है; यह वास्तविक किराये के लिए उपलब्ध मशीनों को नहीं दर्शाता।',
        totalCategories: categories.length,
        categories,
        totalItems: 0,
        items: [],
      };
    }
    itemFilter.category = filters.category;
  }

  if (filters.q && filters.q.trim()) {
    const escaped = filters.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    itemFilter.$or = [
      { code: regex },
      { nameEn: regex },
      { nameHi: regex },
      { descriptionEn: regex },
      { descriptionHi: regex },
    ];
  }

  const items = await MachineryCatalogueItem.find(itemFilter)
    .sort({ category: 1, nameEn: 1 })
    .lean();

  // Har category aur catalogue machine ke saath representative image aur icon metadata attach karein
  const enrichedCategories = categories.map((cat) => {
    const visual = resolveCategoryVisualMeta(cat.code);
    return {
      ...cat,
      iconKey: visual.categoryIconKey,
      representativeImageUrl: visual.representativeImageUrl,
    };
  });

  const enrichedItems = items.map((item) => {
    const visual = resolveCatalogueItemVisualMeta({
      code: item.code,
      category: item.category,
      nameEn: item.nameEn,
    });
    return {
      ...item,
      iconKey: visual.iconKey,
      categoryIconKey: visual.categoryIconKey,
      representativeImageUrl: visual.representativeImageUrl,
    };
  });

  return {
    isReferenceTemplateOnly: true,
    notActualRentalAvailability: true,
    noticeEn:
      'Master catalogue entries are reference templates only and do not represent real-world rental inventory.',
    noticeHi:
      'मास्टर कैटलॉग केवल संदर्भ सूची है; यह वास्तविक किराये के लिए उपलब्ध मशीनों को नहीं दर्शाता।',
    totalCategories: enrichedCategories.length,
    categories: enrichedCategories,
    totalItems: enrichedItems.length,
    items: enrichedItems,
  };
}

export async function adminListAllCatalogue() {
  const [categories, items] = await Promise.all([
    MachineryCategory.find({}).sort({ displayOrder: 1 }).lean(),
    MachineryCatalogueItem.find({}).sort({ category: 1, nameEn: 1 }).lean(),
  ]);
  const enrichedCategories = categories.map((cat) => ({
    ...cat,
    ...resolveCategoryVisualMeta(cat.code),
  }));
  const enrichedItems = items.map((item) => ({
    ...item,
    ...resolveCatalogueItemVisualMeta({
      code: item.code,
      category: item.category,
      nameEn: item.nameEn,
    }),
  }));
  return {
    totalCategories: enrichedCategories.length,
    categories: enrichedCategories,
    totalItems: enrichedItems.length,
    items: enrichedItems,
  };
}

export async function adminCreateCatalogueItem(
  actor: AdminActorContext,
  input: CreateCatalogueItemInput
) {
  const normalizedCode = input.code.trim().toUpperCase();
  const existing = await MachineryCatalogueItem.findOne({ code: normalizedCode });
  if (existing) {
    throw new AppError(
      409,
      'DUPLICATE_CATALOGUE_CODE',
      `Catalogue item with code "${normalizedCode}" already exists.`
    );
  }

  const categoryDoc = await MachineryCategory.findOne({ code: input.category }).lean();

  const created = await MachineryCatalogueItem.create({
    code: normalizedCode,
    category: input.category,
    categoryRef: categoryDoc?._id,
    nameEn: input.nameEn.trim(),
    nameHi: input.nameHi.trim(),
    descriptionEn: input.descriptionEn.trim(),
    descriptionHi: input.descriptionHi.trim(),
    supportedUnits: input.supportedUnits,
    defaultHoursPerAcre: input.defaultHoursPerAcre ?? 1.5,
    operatorRequiredByPolicy: true,
    isActive: input.isActive ?? true,
    createdBy:
      actor.userId && mongoose.isValidObjectId(actor.userId) ? actor.userId : undefined,
  });

  await recordYantraAuditLog({
    actorUserId:
      actor.userId && mongoose.isValidObjectId(actor.userId) ? actor.userId : undefined,
    actorRole: actor.role,
    actionType: 'CATALOGUE_CREATE',
    targetCollection: 'MachineryCatalogueItem',
    targetId: created._id as Types.ObjectId,
    newValue: { code: created.code, category: created.category, isActive: created.isActive },
  });

  return created;
}

export async function adminUpdateCatalogueItem(
  actor: AdminActorContext,
  id: string,
  patch: UpdateCatalogueItemInput
) {
  if (!mongoose.isValidObjectId(id)) {
    throw new ValidationError('Invalid catalogue item ID.');
  }

  const existing = await MachineryCatalogueItem.findById(id);
  if (!existing) {
    throw new NotFoundError('Machinery catalogue item');
  }

  const previous = {
    category: existing.category,
    nameEn: existing.nameEn,
    isActive: existing.isActive,
  };

  if (patch.category !== undefined) {
    const catDoc = await MachineryCategory.findOne({ code: patch.category }).lean();
    existing.category = patch.category;
    existing.categoryRef = catDoc?._id as Types.ObjectId | undefined;
  }
  if (patch.nameEn !== undefined) existing.nameEn = patch.nameEn.trim();
  if (patch.nameHi !== undefined) existing.nameHi = patch.nameHi.trim();
  if (patch.descriptionEn !== undefined) existing.descriptionEn = patch.descriptionEn.trim();
  if (patch.descriptionHi !== undefined) existing.descriptionHi = patch.descriptionHi.trim();
  if (patch.supportedUnits !== undefined) existing.supportedUnits = patch.supportedUnits;
  if (patch.defaultHoursPerAcre !== undefined) {
    existing.defaultHoursPerAcre = patch.defaultHoursPerAcre;
  }
  if (patch.isActive !== undefined) existing.isActive = patch.isActive;

  await existing.save();

  await recordYantraAuditLog({
    actorUserId:
      actor.userId && mongoose.isValidObjectId(actor.userId) ? actor.userId : undefined,
    actorRole: actor.role,
    actionType: patch.isActive !== undefined ? 'CATALOGUE_STATUS' : 'CATALOGUE_UPDATE',
    targetCollection: 'MachineryCatalogueItem',
    targetId: existing._id as Types.ObjectId,
    previousValue: previous,
    newValue: {
      category: existing.category,
      nameEn: existing.nameEn,
      isActive: existing.isActive,
    },
  });

  return existing;
}

export interface UpdateCategoryInput {
  isActive?: boolean;
  nameEn?: string;
  nameHi?: string;
  descriptionEn?: string;
  descriptionHi?: string;
  displayOrder?: number;
}

export async function adminToggleCategoryStatus(
  actor: AdminActorContext,
  id: string,
  patch: boolean | UpdateCategoryInput
) {
  if (!mongoose.isValidObjectId(id)) {
    throw new ValidationError('Invalid category ID.');
  }
  const cat = await MachineryCategory.findById(id);
  if (!cat) {
    throw new NotFoundError('Machinery category');
  }

  const normalized: UpdateCategoryInput =
    typeof patch === 'boolean' ? { isActive: patch } : patch;

  const previous = {
    code: cat.code,
    nameEn: cat.nameEn,
    nameHi: cat.nameHi,
    displayOrder: cat.displayOrder,
    isActive: cat.isActive,
  };

  if (normalized.nameEn !== undefined) cat.nameEn = normalized.nameEn.trim();
  if (normalized.nameHi !== undefined) cat.nameHi = normalized.nameHi.trim();
  if (normalized.descriptionEn !== undefined) cat.descriptionEn = normalized.descriptionEn.trim();
  if (normalized.descriptionHi !== undefined) cat.descriptionHi = normalized.descriptionHi.trim();
  if (normalized.displayOrder !== undefined) cat.displayOrder = normalized.displayOrder;
  if (normalized.isActive !== undefined) cat.isActive = normalized.isActive;

  await cat.save();

  await recordYantraAuditLog({
    actorUserId:
      actor.userId && mongoose.isValidObjectId(actor.userId) ? actor.userId : undefined,
    actorRole: actor.role,
    actionType:
      normalized.isActive !== undefined && Object.keys(normalized).length === 1
        ? 'CATALOGUE_STATUS'
        : 'CATALOGUE_UPDATE',
    targetCollection: 'MachineryCategory',
    targetId: cat._id as Types.ObjectId,
    previousValue: previous,
    newValue: {
      code: cat.code,
      nameEn: cat.nameEn,
      nameHi: cat.nameHi,
      displayOrder: cat.displayOrder,
      isActive: cat.isActive,
    },
  });

  return cat;
}
