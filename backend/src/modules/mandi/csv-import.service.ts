/**
 * ============================================================================
 * MODULE: Mandi CSV Import Service (`csv-import.service.ts`)
 * PURPOSE: Agmarknet / OGD CSV price exports ko parse, Zod-validate, aur
 *          MongoDB (`Mandi`, `Crop`, `MandiPrice`) mein 500-row batches mein upsert karta hai.
 *
 * KEY FEATURES:
 *   - Quoted commas aur date formats (DD/MM/YYYY, YYYY-MM-DD, ISO) safely parse karta hai.
 *   - Provenance tagging (`OFFICIAL_OGD` / `VERIFIED_HISTORICAL`) + `DataSyncLog` audit.
 * ============================================================================
 */

import { z } from 'zod';
import { Mandi } from '../../models/Mandi';
import { Crop } from '../../models/Crop';
import { MandiPrice } from '../../models/MandiPrice';
import { DataSyncLog } from '../../models/DataSyncLog';
import { DataType } from '../../shared/provenance';

// ─── CSV Row Validation Schema ────────────────────────────────────────────────

export const csvPriceRowSchema = z.object({
  state: z.string().min(1, 'State is required'),
  district: z.string().min(1, 'District is required'),
  market: z.string().min(1, 'Market/Mandi is required'),
  commodity: z.string().min(1, 'Commodity is required'),
  variety: z.string().default('Common'),
  grade: z.string().default('FAQ'),
  arrival_date: z.string().min(1, 'Arrival date is required'),
  min_price: z.coerce.number().positive('Min price must be > 0'),
  max_price: z.coerce.number().positive('Max price must be > 0'),
  modal_price: z.coerce.number().positive('Modal price must be > 0'),
});

export type CsvPriceRow = z.infer<typeof csvPriceRowSchema>;

export interface CsvImportResult {
  recordsTotal: number;
  recordsInserted: number;
  recordsUpdated: number;
  recordsSkipped: number;
  recordsFailed: number;
  durationMs: number;
  errors: Array<{ line: number; error: string; raw?: string }>;
}

/**
 * Ek CSV line ko safely columns mein split karta hai (quotes ke andar wale commas preserve rehte hain).
 */
export function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++; // skip next quote
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }

  result.push(current.trim());
  return result;
}

/**
 * Alag-alag date strings (DD/MM/YYYY, YYYY-MM-DD, ISO) ko UTC Date mein normalize karta hai.
 */
export function normalizeDate(dateStr: string): Date | null {
  if (!dateStr) return null;
  const trimmed = dateStr.trim();

  // Match DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmyMatch) {
    const day = parseInt(dmyMatch[1], 10);
    const month = parseInt(dmyMatch[2], 10) - 1;
    const year = parseInt(dmyMatch[3], 10);
    const d = new Date(Date.UTC(year, month, day));
    if (!isNaN(d.getTime())) return d;
  }

  // Match standard YYYY-MM-DD
  const ymdMatch = trimmed.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (ymdMatch) {
    const year = parseInt(ymdMatch[1], 10);
    const month = parseInt(ymdMatch[2], 10) - 1;
    const day = parseInt(ymdMatch[3], 10);
    const d = new Date(Date.UTC(year, month, day));
    if (!isNaN(d.getTime())) return d;
  }

  const parsed = new Date(trimmed);
  return isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Commodity brackets hata kar clean crop naam banata hai (jaise "Wheat (Kanak)" -> "Wheat").
 */
function normalizeCommodityName(name: string): string {
  return name
    .replace(/\s*\(.*?\)\s*/g, '')
    .replace(/[()]/g, '')
    .trim();
}

/**
 * Poori CSV string ko line-by-line validate aur process karke MongoDB mein bulk upsert karta hai.
 */
export async function importMandiPricesCsv(
  csvContent: string,
  options: {
    sourceName?: string;
    dataType?: DataType;
    triggeredBy?: string;
    filePath?: string;
  } = {}
): Promise<CsvImportResult> {
  const startTime = Date.now();
  const sourceName = options.sourceName || 'OGD India Agmarknet CSV Export';
  const dataType: DataType = options.dataType || 'OFFICIAL_OGD';
  const triggeredBy = options.triggeredBy || 'SYSTEM_IMPORT';

  const lines = csvContent
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    throw new Error('CSV file is empty or missing headers');
  }

  // Parse header
  const header = parseCsvLine(lines[0]).map((h) =>
    h.toLowerCase().replace(/[^a-z0-9_]/g, '_')
  );

  // Map header indices
  const colIndex = {
    state: header.findIndex((h) => h.includes('state')),
    district: header.findIndex((h) => h.includes('district')),
    market: header.findIndex((h) => h.includes('market') || h.includes('mandi')),
    commodity: header.findIndex((h) => h.includes('commodity') || h.includes('crop')),
    variety: header.findIndex((h) => h.includes('variety')),
    grade: header.findIndex((h) => h.includes('grade')),
    arrival_date: header.findIndex((h) => h.includes('arrival') || h.includes('date')),
    min_price: header.findIndex((h) => h.includes('min')),
    max_price: header.findIndex((h) => h.includes('max')),
    modal_price: header.findIndex((h) => h.includes('modal')),
  };

  if (colIndex.market === -1 || colIndex.commodity === -1 || colIndex.modal_price === -1) {
    throw new Error(
      `CSV header missing required columns. Required: market/mandi, commodity/crop, modal_price. Found: ${lines[0]}`
    );
  }

  let recordsInserted = 0;
  let recordsUpdated = 0;
  let recordsSkipped = 0;
  let recordsFailed = 0;
  const errors: Array<{ line: number; error: string; raw?: string }> = [];

  // Pre-populate caches with existing active Mandis and Crops
  const mandiCache = new Map<string, any>();
  const cropCache = new Map<string, any>();

  const [existingMandis, existingCrops] = await Promise.all([
    Mandi.find({ isActive: true }).lean(),
    Crop.find({ isActive: true }).lean(),
  ]);
  for (const m of existingMandis) {
    const key = `${m.name.toLowerCase()}_${m.district.toLowerCase()}_${m.state.toLowerCase()}`;
    mandiCache.set(key, m);
  }
  for (const c of existingCrops) {
    cropCache.set(c.name.toLowerCase(), c);
  }

  const priceOps: any[] = [];

  const flushPriceOps = async () => {
    if (priceOps.length === 0) return;
    const ops = priceOps.splice(0, priceOps.length);
    const result = await MandiPrice.bulkWrite(ops, { ordered: false });
    recordsInserted += result.upsertedCount || 0;
    recordsUpdated += (result.modifiedCount ?? 0) + ((result.matchedCount ?? 0) - (result.modifiedCount ?? 0));
  };

  for (let i = 1; i < lines.length; i++) {
    const rawLine = lines[i];
    const cols = parseCsvLine(rawLine);

    if (cols.length < 3) {
      recordsSkipped++;
      continue;
    }

    try {
      const stateVal = colIndex.state !== -1 ? cols[colIndex.state] : 'Unknown';
      const districtVal = colIndex.district !== -1 ? cols[colIndex.district] : 'Unknown';
      const marketVal = cols[colIndex.market];
      const commodityVal = cols[colIndex.commodity];
      const varietyVal = colIndex.variety !== -1 && cols[colIndex.variety] ? cols[colIndex.variety] : 'Common';
      const gradeVal = colIndex.grade !== -1 && cols[colIndex.grade] ? cols[colIndex.grade] : 'FAQ';
      const arrivalDateVal = colIndex.arrival_date !== -1 && cols[colIndex.arrival_date] ? cols[colIndex.arrival_date] : '';
      const minPriceVal = colIndex.min_price !== -1 ? cols[colIndex.min_price] : cols[colIndex.modal_price];
      const maxPriceVal = colIndex.max_price !== -1 ? cols[colIndex.max_price] : cols[colIndex.modal_price];
      const modalPriceVal = cols[colIndex.modal_price];

      // Validate through Zod
      const parsed = csvPriceRowSchema.safeParse({
        state: stateVal || 'Unknown',
        district: districtVal || 'Unknown',
        market: marketVal,
        commodity: commodityVal,
        variety: varietyVal,
        grade: gradeVal,
        arrival_date: arrivalDateVal || new Date().toISOString().slice(0, 10),
        min_price: minPriceVal,
        max_price: maxPriceVal,
        modal_price: modalPriceVal,
      });

      if (!parsed.success) {
        recordsFailed++;
        errors.push({
          line: i + 1,
          error: parsed.error.issues.map((iss) => `${iss.path.join('.')}: ${iss.message}`).join('; '),
          raw: rawLine,
        });
        continue;
      }

      const row = parsed.data;
      const observationDate = normalizeDate(row.arrival_date) || new Date();

      // 1. Resolve or create Mandi
      const mandiKey = `${row.market.toLowerCase()}_${row.district.toLowerCase()}_${row.state.toLowerCase()}`;
      let mandi = mandiCache.get(mandiKey);

      if (!mandi) {
        const escapedMarket = row.market.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const escapedDistrict = row.district.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const escapedState = row.state.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        mandi = await Mandi.findOne({
          name: { $regex: new RegExp(`^${escapedMarket}$`, 'i') },
          district: { $regex: new RegExp(`^${escapedDistrict}$`, 'i') },
          state: { $regex: new RegExp(`^${escapedState}$`, 'i') },
        });

        if (!mandi) {
          mandi = await Mandi.create({
            name: row.market.trim(),
            state: row.state.trim(),
            district: row.district.trim(),
            latitude: 26.8467, // Default regional anchor if not geo-resolved
            longitude: 80.9462,
            coordinatesVerified: false,
            isActive: true,
          });
        }
        mandiCache.set(mandiKey, mandi);
      }

      // 2. Resolve or create Crop
      const cleanCommodity = normalizeCommodityName(row.commodity);
      const cropKey = cleanCommodity.toLowerCase();
      let crop = cropCache.get(cropKey);

      if (!crop) {
        const escapedCrop = cleanCommodity.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        crop = await Crop.findOne({
          name: { $regex: new RegExp(`^${escapedCrop}$`, 'i') },
        });

        if (!crop) {
          crop = await Crop.create({
            name: cleanCommodity,
            category: 'OTHER',
            seasons: ['RABI', 'KHARIF'],
            conditions: {
              waterRequirement: 'MEDIUM',
              soilTypes: ['Alluvial', 'Loamy'],
            },
            conditionsVerified: false,
            isActive: true,
          });
        }
        cropCache.set(cropKey, crop);
      }

      // 3. Queue MandiPrice record for bulk upsert
      // Unique compound index: mandiId, cropId, observationDate, variety
      const startOfDay = new Date(observationDate);
      startOfDay.setUTCHours(0, 0, 0, 0);

      priceOps.push({
        updateOne: {
          filter: {
            mandiId: mandi._id,
            cropId: crop._id,
            observationDate: startOfDay,
            variety: row.variety,
          },
          update: {
            $set: {
              modalPriceInr: row.modal_price,
              minPriceInr: row.min_price,
              maxPriceInr: row.max_price,
              grade: row.grade,
              unit: 'quintal',
              dataType,
              sourceName,
              retrievedAt: new Date(),
            },
          },
          upsert: true,
        },
      });

      if (priceOps.length >= 500) {
        await flushPriceOps();
      }
    } catch (rowErr: any) {
      recordsFailed++;
      errors.push({
        line: i + 1,
        error: rowErr.message || String(rowErr),
        raw: rawLine,
      });
    }
  }

  // Flush any remaining operations
  await flushPriceOps();

  const durationMs = Date.now() - startTime;
  const status = recordsFailed === 0 ? 'SUCCESS' : recordsInserted > 0 ? 'PARTIAL' : 'FAILED';

  // Audit log in DataSyncLog
  try {
    await DataSyncLog.create({
      syncType: 'CSV_IMPORT',
      status,
      recordsFetched: lines.length - 1,
      recordsInserted,
      recordsUpdated,
      recordsSkipped,
      recordsFailed,
      sourceUrl: options.filePath || sourceName,
      startedAt: new Date(startTime),
      completedAt: new Date(),
      durationMs,
      triggeredBy,
      details: {
        errorCount: errors.length,
        firstErrors: errors.slice(0, 5),
      },
    });
  } catch (logErr) {
    console.error('Failed to write CSV import sync log:', logErr);
  }

  return {
    recordsTotal: lines.length - 1,
    recordsInserted,
    recordsUpdated,
    recordsSkipped,
    recordsFailed,
    durationMs,
    errors: errors.slice(0, 20), // return top 20 errors
  };
}
