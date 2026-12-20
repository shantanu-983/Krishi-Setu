/**
 * CLI Tool: Import Mandi Prices from CSV
 *
 * Usage:
 *   npx ts-node src/seed/import-mandi-csv.ts [filePath]
 */

import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { importMandiPricesCsv, parseCsvLine } from '../modules/mandi/csv-import.service';
import { Mandi } from '../models/Mandi';
import { MandiPrice } from '../models/MandiPrice';
import { Crop } from '../models/Crop';
import { TransportRate } from '../models/TransportRate';

// Load .env
const envPath = path.resolve(__dirname, '../../.env');
dotenv.config({ path: envPath });

async function runCli() {
  const defaultDownloadPath = 'c:\\Users\\admin\\Downloads\\9ef84268-d588-465a-a308-a864a43d0070-compressed\\9ef84268-d588-465a-a308-a864a43d0070.csv';
  const localSeedPath = path.resolve(__dirname, 'all-india-mandi-prices.csv');

  let targetFile = process.argv[2];
  if (!targetFile) {
    if (fs.existsSync(defaultDownloadPath)) {
      targetFile = defaultDownloadPath;
    } else if (fs.existsSync(localSeedPath)) {
      targetFile = localSeedPath;
    } else {
      targetFile = path.resolve(__dirname, '../../src/seed/all-india-mandi-prices.csv');
    }
  }

  const resolvedPath = path.isAbsolute(targetFile) ? targetFile : path.resolve(process.cwd(), targetFile);

  console.log(`=======================================================`);
  console.log(` Krishi Setu — Mandi CSV Ingestion Pipeline`);
  console.log(` Target File: ${resolvedPath}`);
  console.log(`=======================================================`);

  if (!fs.existsSync(resolvedPath)) {
    console.error(`Error: File does not exist at "${resolvedPath}"`);
    process.exit(1);
  }

  const csvContent = fs.readFileSync(resolvedPath, 'utf-8');
  const lines = csvContent.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const header = parseCsvLine(lines[0]);
  const marketIdx = header.findIndex((h) => /market|mandi/i.test(h));
  const districtIdx = header.findIndex((h) => /district/i.test(h));
  const stateIdx = header.findIndex((h) => /state/i.test(h));

  const uniqueMarketsInCsv = new Map<string, { market: string; district: string; state: string }>();
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const m = cols[marketIdx]?.trim();
    const d = cols[districtIdx]?.trim();
    const s = cols[stateIdx]?.trim();
    if (m && d && s) {
      const key = `${m.toLowerCase()}__${d.toLowerCase()}__${s.toLowerCase()}`;
      if (!uniqueMarketsInCsv.has(key)) {
        uniqueMarketsInCsv.set(key, { market: m, district: d, state: s });
      }
    }
  }

  console.log(`Total CSV Rows:           ${lines.length - 1} rows (+ 1 header)`);
  console.log(`Total Unique CSV Markets: ${uniqueMarketsInCsv.size}`);

  // Connect to MongoDB
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    console.error('Error: MONGODB_URI is not defined in environment.');
    process.exit(1);
  }

  console.log('Connecting to MongoDB...');
  await mongoose.connect(mongoUri);
  console.log('MongoDB connected successfully.\n');

  try {
    console.log('Starting CSV parsing and database ingestion...');
    const result = await importMandiPricesCsv(csvContent, {
      sourceName: `data.gov.in Resource 9ef84268-d588-465a-a308-a864a43d0070`,
      dataType: 'OFFICIAL_OGD',
      triggeredBy: 'CLI_IMPORT',
      filePath: resolvedPath,
    });

    console.log(`\n================= Ingestion Summary =================`);
    console.log(` Total Rows in CSV:     ${result.recordsTotal}`);
    console.log(` Successfully Inserted: ${result.recordsInserted}`);
    console.log(` Successfully Updated:  ${result.recordsUpdated}`);
    console.log(` Skipped Rows:          ${result.recordsSkipped}`);
    console.log(` Failed Rows:           ${result.recordsFailed}`);
    console.log(` Duration:              ${result.durationMs} ms`);
    console.log(`=====================================================\n`);

    if (result.errors.length > 0) {
      console.warn(`Encountered ${result.errors.length} validation errors:`);
      result.errors.forEach((err) => {
        console.warn(`  Line ${err.line}: ${err.error}`);
      });
    }

    // Check unmatched markets against DB
    const allDbMandis = await Mandi.find().lean();
    const dbKeySet = new Set(
      allDbMandis.map((m) => `${m.name.toLowerCase()}__${m.district.toLowerCase()}__${m.state.toLowerCase()}`)
    );

    const unmatchedMarkets: Array<{ market: string; district: string; state: string }> = [];
    for (const [key, val] of uniqueMarketsInCsv.entries()) {
      if (!dbKeySet.has(key)) {
        unmatchedMarkets.push(val);
      }
    }

    console.log(`\n================ Market Reconciliation ================`);
    console.log(` Total Unique CSV Markets: ${uniqueMarketsInCsv.size}`);
    console.log(` Matched Mandis in DB:     ${uniqueMarketsInCsv.size - unmatchedMarkets.length}`);
    console.log(` Unmatched Mandi Names:    ${unmatchedMarkets.length}`);
    if (unmatchedMarkets.length > 0) {
      unmatchedMarkets.forEach((u) => {
        console.log(`   - ${u.market} (${u.district}, ${u.state})`);
      });
    }
    console.log(`=======================================================\n`);

    // Final Collection Counts
    const mandiCount = await Mandi.countDocuments();
    const priceCount = await MandiPrice.countDocuments();
    const officialPriceCount = await MandiPrice.countDocuments({ dataType: 'OFFICIAL_OGD' });
    const syntheticPriceCount = await MandiPrice.countDocuments({ dataType: 'SYNTHETIC_DEMO' });
    const cropCount = await Crop.countDocuments();
    const transportRateCount = await TransportRate.countDocuments();

    console.log(`================ MongoDB Collection Counts ================`);
    console.log(` Mandis:         ${mandiCount}`);
    console.log(` MandiPrices:    ${priceCount} (Official: ${officialPriceCount}, Synthetic: ${syntheticPriceCount})`);
    console.log(` Crops:          ${cropCount}`);
    console.log(` TransportRates: ${transportRateCount}`);
    console.log(`===========================================================\n`);

    console.log('CSV Ingestion and Reconciliation verified.');
  } catch (err: any) {
    console.error('Fatal Ingestion Error:', err.message || err);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB.');
  }
}

runCli();
