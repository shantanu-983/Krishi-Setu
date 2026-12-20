/**
 * Krishi Setu — Database Reconciliation Script
 *
 * Performs detailed reconciliation of:
 * 1. MandiPrice collection records (inserts vs updates vs existing vs synthetic)
 * 2. Pre-existing records before CSV import (via timestamps or dataType)
 * 3. 1,155 CSV markets vs 1,167 DB mandis
 * 4. 376 CSV districts vs 378 DB districts
 * 5. Re-check Line 3665 (Rose) re-import
 * 6. Duplicate keys in CSV for { mandi, crop, date, variety }
 */

import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { config } from '../config/env';
import { Mandi } from '../models/Mandi';
import { MandiPrice } from '../models/MandiPrice';
import { Crop } from '../models/Crop';
import { Village } from '../models/Village';
import { DataSyncLog } from '../models/DataSyncLog';
import { parseCsvLine } from '../modules/mandi/csv-import.service';

async function runReconciliation() {
  console.log('=======================================================');
  console.log(' Krishi Setu — Database Reconciliation Audit');
  console.log('=======================================================\n');

  await mongoose.connect(config.MONGODB_URI);
  console.log('Connected to MongoDB Atlas:', mongoose.connection.name);

  // ─── 1. MANDIPRICES BREAKDOWN ──────────────────────────────────────────
  const totalPrices = await MandiPrice.countDocuments();
  const byDataType = await MandiPrice.aggregate([
    { $group: { _id: '$dataType', count: { $sum: 1 } } }
  ]);
  console.log('\n[1] MandiPrice Collection Breakdown:');
  console.log(`    Total Documents: ${totalPrices}`);
  console.log('    By DataType:', JSON.stringify(byDataType));

  // Find records with SYNTHETIC_DEMO
  const syntheticCount = await MandiPrice.countDocuments({ dataType: 'SYNTHETIC_DEMO' });
  const officialOgdCount = await MandiPrice.countDocuments({ dataType: 'OFFICIAL_OGD' });
  console.log(`    OFFICIAL_OGD count: ${officialOgdCount}`);
  console.log(`    SYNTHETIC_DEMO count: ${syntheticCount}`);

  // Check createdAt timestamps
  const timestamps = await MandiPrice.aggregate([
    {
      $group: {
        _id: { $dateToString: { format: "%Y-%m-%d %H", date: "$createdAt" } },
        count: { $sum: 1 }
      }
    },
    { $sort: { _id: 1 } }
  ]);
  console.log('    Prices grouped by Creation Hour:', JSON.stringify(timestamps));

  // ─── 2. DATA SYNC LOGS ─────────────────────────────────────────────────
  console.log('\n[2] DataSyncLog History:');
  const logs = await DataSyncLog.find().sort({ startedAt: -1 }).lean();
  logs.forEach((log, idx) => {
    console.log(`    Log #${idx + 1}: Type: ${log.syncType}, Status: ${log.status}, Started: ${log.startedAt.toISOString()}, Duration: ${log.durationMs}ms`);
    console.log(`       Fetched: ${log.recordsFetched}, Inserted: ${log.recordsInserted}, Updated: ${log.recordsUpdated}, Failed: ${log.recordsFailed}, Skipped: ${log.recordsSkipped}`);
    if (log.errorMessage) console.log(`       Error: ${log.errorMessage}`);
  });

  // ─── 3. CSV ANALYSIS & RECONCILIATION ───────────────────────────────────
  console.log('\n[3] CSV Row Analysis:');
  const csvPath = fs.existsSync(path.resolve(__dirname, 'all-india-mandi-prices.csv'))
    ? path.resolve(__dirname, 'all-india-mandi-prices.csv')
    : path.resolve(__dirname, '../../src/seed/all-india-mandi-prices.csv');
  const content = fs.readFileSync(csvPath, 'utf8');
  const lines = content.split(/\r?\n/).filter(l => l.trim().length > 0);
  console.log(`    Total CSV Lines: ${lines.length} (1 header + ${lines.length - 1} data rows)`);

  const header = parseCsvLine(lines[0]);
  const marketIdx = header.findIndex(h => /market/i.test(h));
  const districtIdx = header.findIndex(h => /district/i.test(h));
  const stateIdx = header.findIndex(h => /state/i.test(h));
  const commodityIdx = header.findIndex(h => /commodity/i.test(h));
  const varietyIdx = header.findIndex(h => /variety/i.test(h));
  const dateIdx = header.findIndex(h => /date/i.test(h));

  const csvMarkets = new Set<string>();
  const csvDistricts = new Set<string>();
  const csvStates = new Set<string>();
  const csvKeyMap = new Map<string, number>();

  let duplicateKeyCountInCsv = 0;

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const mkt = cols[marketIdx]?.trim();
    const dst = cols[districtIdx]?.trim();
    const st = cols[stateIdx]?.trim();
    const cmd = cols[commodityIdx]?.trim();
    const varName = cols[varietyIdx]?.trim() || 'Common';
    const dt = cols[dateIdx]?.trim();

    if (mkt) csvMarkets.add(`${mkt}__${dst}__${st}`.toLowerCase());
    if (dst) csvDistricts.add(`${dst}__${st}`.toLowerCase());
    if (st) csvStates.add(st.toLowerCase());

    const key = `${mkt}__${cmd}__${varName}__${dt}`.toLowerCase();
    const prev = csvKeyMap.get(key) || 0;
    if (prev > 0) {
      duplicateKeyCountInCsv++;
    }
    csvKeyMap.set(key, prev + 1);
  }

  console.log(`    Unique Markets in CSV: ${csvMarkets.size}`);
  console.log(`    Unique Districts in CSV: ${csvDistricts.size}`);
  console.log(`    Unique States in CSV: ${csvStates.size}`);
  console.log(`    Duplicate {market, commodity, variety, date} rows inside CSV itself: ${duplicateKeyCountInCsv}`);

  // ─── 4. MANDI & DISTRICT DIFFERENCE ────────────────────────────────────
  console.log('\n[4] Mandi and District Difference Audit:');
  const dbMandis = await Mandi.find().lean();
  console.log(`    Total Mandis in DB: ${dbMandis.length}`);

  const extraMandis = dbMandis.filter(m => {
    const key = `${m.name}__${m.district}__${m.state}`.toLowerCase();
    return !csvMarkets.has(key);
  });
  console.log(`    Mandis in DB not in CSV (${extraMandis.length}):`);
  extraMandis.forEach(m => {
    console.log(`       - "${m.name}" | District: "${m.district}" | State: "${m.state}" | Verified: ${m.coordinatesVerified} | Created: ${m.createdAt}`);
  });

  const dbDistricts = await Mandi.distinct('district');
  console.log(`    Total Districts in DB: ${dbDistricts.length}`);
  const extraDistricts = dbDistricts.filter(d => {
    // Check if district exists in csvDistricts (any state)
    let found = false;
    for (const cd of csvDistricts) {
      if (cd.startsWith(`${d.toLowerCase()}__`)) {
        found = true;
        break;
      }
    }
    return !found;
  });
  console.log(`    Districts in DB not in CSV (${extraDistricts.length}):`, extraDistricts);

  // ─── 5. ROSE RECORD CHECK ──────────────────────────────────────────────
  console.log('\n[5] Rose Record Check (Line 3665):');
  const line3665 = lines[3664]; // 0-indexed: line 1 is index 0
  console.log(`    Line 3665 raw: ${line3665}`);
  const roseCrops = await Crop.find({ name: /Rose/i }).lean();
  console.log('    Crops matching /Rose/:', roseCrops.map(c => ({ id: c._id, name: c.name })));
  
  if (roseCrops.length > 0) {
    const rosePrices = await MandiPrice.find({ cropId: { $in: roseCrops.map(c => c._id) } }).populate('mandiId', 'name district').lean();
    console.log(`    MandiPrices for Rose crops (${rosePrices.length}):`);
    rosePrices.forEach(p => console.log(`       - Mandi: ${(p.mandiId as any)?.name}, Modal: ₹${p.modalPriceInr}, Date: ${p.observationDate}`));
  }

  await mongoose.disconnect();
  console.log('\n================ END OF RECONCILIATION ================');
}

runReconciliation().catch(err => {
  console.error('Reconciliation failed:', err);
  process.exit(1);
});
