/**
 * Krishi Setu — Verified Government Schemes Upsert Seeder
 *
 * Idempotently seeds/updates curated, source-verified Central & State
 * government agricultural schemes into MongoDB without deleting unrelated data.
 *
 * Run: npx ts-node src/seed/seed-schemes.ts
 */

import dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();

import mongoose from 'mongoose';
import { GovernmentScheme } from '../models/GovernmentScheme';
import { VERIFIED_SCHEMES_DATASET } from '../modules/schemes/verified-schemes.data';

export async function syncVerifiedSchemes(options: { overwriteExisting?: boolean } = {}) {
  let inserted = 0;
  let updated = 0;
  let skipped = 0;

  for (const record of VERIFIED_SCHEMES_DATASET) {
    const existing = await GovernmentScheme.findOne({ schemeCode: record.schemeCode });
    if (!existing) {
      await GovernmentScheme.create({
        ...record,
        lastUpdatedAt: new Date(),
      });
      inserted++;
    } else if (options.overwriteExisting) {
      await GovernmentScheme.updateOne(
        { _id: existing._id },
        {
          $set: {
            ...record,
            lastUpdatedAt: new Date(),
          },
        }
      );
      updated++;
    } else {
      skipped++;
    }
  }

  return {
    totalCatalog: VERIFIED_SCHEMES_DATASET.length,
    inserted,
    updated,
    skipped,
  };
}

/**
 * Additive, non-destructive backfill for taxonomy & advisory metadata on existing
 * 22 curated records in MongoDB. Never overwrites status, verificationStatus,
 * eligibilityRules, adminNotes, or officialUrl.
 */
export async function backfillBaselineTaxonomyMetadata() {
  let updated = 0;
  let skipped = 0;

  for (const record of VERIFIED_SCHEMES_DATASET) {
    const existing = await GovernmentScheme.findOne({ schemeCode: record.schemeCode }).lean();
    if (!existing) {
      skipped++;
      continue;
    }
    const patch: Record<string, unknown> = {};
    const fields: Array<keyof typeof record> = [
      'programmeType',
      'accessType',
      'beneficiaryUnit',
      'benefitCategory',
      'operationalStatus',
      'canonicalAvailability',
      'evidenceLevel',
      'parentUmbrella',
      'publicationDate',
      'documentUrl',
      'portalAvailabilityNote',
      'portalAvailabilityNoteHi',
      'alternativeRoutes',
    ];
    for (const f of fields) {
      const existingVal = (existing as unknown as Record<string, unknown>)[f];
      const nextVal = record[f];
      if (
        nextVal !== undefined &&
        (existingVal === undefined ||
          existingVal === null ||
          (Array.isArray(existingVal) && existingVal.length === 0))
      ) {
        patch[f] = nextVal;
      }
    }
    if (Object.keys(patch).length > 0) {
      await GovernmentScheme.updateOne({ _id: existing._id }, { $set: patch });
      updated++;
    } else {
      skipped++;
    }
  }

  return { totalCatalog: VERIFIED_SCHEMES_DATASET.length, updated, skipped };
}

/**
 * Ensures curated verified schemes exist in MongoDB on an empty deployment
 * without overwriting or deleting existing records (preserving admin edits and
 * UNDER_VERIFICATION states).
 */
export async function ensureSchemesSeededOnEmptyDb() {
  const existingCount = await GovernmentScheme.countDocuments({});
  if (existingCount > 0) {
    return {
      seeded: false,
      existingCount,
      inserted: 0,
      updated: 0,
      skipped: existingCount,
    };
  }
  const syncResult = await syncVerifiedSchemes({ overwriteExisting: false });
  return {
    seeded: true,
    existingCount: 0,
    ...syncResult,
  };
}

if (require.main === module) {
  const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/krishi_setu';
  const overwriteExisting = process.argv.includes('--overwrite');
  mongoose
    .connect(MONGODB_URI)
    .then(async () => {
      const result = await syncVerifiedSchemes({ overwriteExisting });
      console.log(
        `✅ Verified schemes synced (overwrite=${overwriteExisting}): ${result.inserted} inserted, ${result.updated} updated, ${result.skipped} skipped (total catalog: ${result.totalCatalog}).`
      );
      await mongoose.disconnect();
    })
    .catch((err) => {
      console.error('❌ Scheme seed failed:', err);
      process.exit(1);
    });
}
