/**
 * Krishi Yantra — Idempotent Master Catalogue Seeder
 *
 * Seeds ONLY reference machinery categories (10) and reference templates (24).
 * NEVER creates fake providers, fake rental listings, fake availability, or fake prices.
 */

import dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();

import mongoose from 'mongoose';
import { MachineryCategory } from '../models/MachineryCategory';
import { MachineryCatalogueItem } from '../models/MachineryCatalogueItem';
import {
  INITIAL_YANTRA_CATEGORIES,
  INITIAL_YANTRA_CATALOGUE_ITEMS,
} from '../modules/yantra/catalogue.data';

export interface SeedCatalogueSummary {
  categoriesTotal: number;
  categoriesInserted: number;
  categoriesExisting: number;
  itemsTotal: number;
  itemsInserted: number;
  itemsExisting: number;
}

/**
 * Idempotently inserts missing reference categories and catalogue items.
 * Never overwrites existing admin-configured `isActive` states unless overwriteExisting=true.
 */
export async function seedYantraCatalogue(
  options: { overwriteExisting?: boolean } = {}
): Promise<SeedCatalogueSummary> {
  let categoriesInserted = 0;
  let categoriesExisting = 0;
  const categoryIdByCode = new Map<string, mongoose.Types.ObjectId>();

  for (const cat of INITIAL_YANTRA_CATEGORIES) {
    const existing = await MachineryCategory.findOne({ code: cat.code });
    if (!existing) {
      const created = await MachineryCategory.create(cat);
      categoriesInserted++;
      categoryIdByCode.set(cat.code, created._id as mongoose.Types.ObjectId);
    } else {
      categoriesExisting++;
      categoryIdByCode.set(cat.code, existing._id as mongoose.Types.ObjectId);
      if (options.overwriteExisting) {
        await MachineryCategory.updateOne(
          { _id: existing._id },
          {
            $set: {
              nameEn: cat.nameEn,
              nameHi: cat.nameHi,
              descriptionEn: cat.descriptionEn,
              descriptionHi: cat.descriptionHi,
              displayOrder: cat.displayOrder,
            },
          }
        );
      }
    }
  }

  let itemsInserted = 0;
  let itemsExisting = 0;

  for (const item of INITIAL_YANTRA_CATALOGUE_ITEMS) {
    const existing = await MachineryCatalogueItem.findOne({ code: item.code });
    const categoryRef = categoryIdByCode.get(item.category);

    if (!existing) {
      await MachineryCatalogueItem.create({
        ...item,
        categoryRef,
      });
      itemsInserted++;
    } else {
      itemsExisting++;
      if (options.overwriteExisting) {
        await MachineryCatalogueItem.updateOne(
          { _id: existing._id },
          {
            $set: {
              category: item.category,
              categoryRef,
              nameEn: item.nameEn,
              nameHi: item.nameHi,
              descriptionEn: item.descriptionEn,
              descriptionHi: item.descriptionHi,
              supportedUnits: item.supportedUnits,
              defaultHoursPerAcre: item.defaultHoursPerAcre,
            },
          }
        );
      }
    }
  }

  return {
    categoriesTotal: INITIAL_YANTRA_CATEGORIES.length,
    categoriesInserted,
    categoriesExisting,
    itemsTotal: INITIAL_YANTRA_CATALOGUE_ITEMS.length,
    itemsInserted,
    itemsExisting,
  };
}

/**
 * Safe empty-collection bootstrap helper called on server startup cleanly.
 */
export async function ensureYantraCatalogueSeededOnEmptyDb(): Promise<{
  seeded: boolean;
  summary?: SeedCatalogueSummary;
}> {
  const [catCount, itemCount] = await Promise.all([
    MachineryCategory.estimatedDocumentCount(),
    MachineryCatalogueItem.estimatedDocumentCount(),
  ]);

  if (catCount > 0 && itemCount > 0) {
    return { seeded: false };
  }

  const summary = await seedYantraCatalogue();
  return { seeded: true, summary };
}

if (require.main === module) {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/krishi_setu';
  mongoose
    .connect(uri)
    .then(async () => {
      const summary = await seedYantraCatalogue();
      console.log('✅ Krishi Yantra Catalogue seeded:', summary);
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch((err) => {
      console.error('❌ Yantra Catalogue seed failed:', err);
      process.exit(1);
    });
}
