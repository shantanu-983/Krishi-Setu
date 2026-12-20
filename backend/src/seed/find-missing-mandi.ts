import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { config } from '../config/env';
import { Mandi } from '../models/Mandi';
import { MandiPrice } from '../models/MandiPrice';
import { parseCsvLine } from '../modules/mandi/csv-import.service';

async function findMissingCsvMarket() {
  console.log('=======================================================');
  console.log(' Identifying the Single Missing CSV Market');
  console.log('=======================================================\n');

  await mongoose.connect(config.MONGODB_URI);
  console.log('Connected to Atlas DB');

  // Load CSV markets
  const csvPath = fs.existsSync(path.resolve(__dirname, 'all-india-mandi-prices.csv'))
    ? path.resolve(__dirname, 'all-india-mandi-prices.csv')
    : path.resolve(__dirname, '../../src/seed/all-india-mandi-prices.csv');
  const content = fs.readFileSync(csvPath, 'utf8');
  const lines = content.split(/\r?\n/).filter(l => l.trim().length > 0);
  const header = parseCsvLine(lines[0]);
  const marketIdx = header.findIndex(h => /market/i.test(h));
  const districtIdx = header.findIndex(h => /district/i.test(h));
  const stateIdx = header.findIndex(h => /state/i.test(h));

  const csvMarkets = new Map<string, { market: string; district: string; state: string; lines: number[] }>();

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const m = cols[marketIdx]?.trim();
    const d = cols[districtIdx]?.trim();
    const s = cols[stateIdx]?.trim();
    if (m && d && s) {
      const key = `${m.toLowerCase()}__${d.toLowerCase()}__${s.toLowerCase()}`;
      if (!csvMarkets.has(key)) {
        csvMarkets.set(key, { market: m, district: d, state: s, lines: [i + 1] });
      } else {
        csvMarkets.get(key)!.lines.push(i + 1);
      }
    }
  }

  console.log(`Unique Markets in CSV: ${csvMarkets.size}`);

  // Fetch all mandis from DB
  const dbMandis = await Mandi.find().lean();
  console.log(`Total Mandis in DB: ${dbMandis.length}`);

  const dbMandiKeySet = new Set<string>();
  dbMandis.forEach(m => {
    dbMandiKeySet.add(`${m.name.toLowerCase()}__${m.district.toLowerCase()}__${m.state.toLowerCase()}`);
  });

  const missingFromDb: any[] = [];
  for (const [key, val] of csvMarkets.entries()) {
    if (!dbMandiKeySet.has(key)) {
      missingFromDb.push({ key, ...val });
    }
  }

  console.log(`\nExact CSV Markets missing from DB by exact key (${missingFromDb.length}):`);
  for (const m of missingFromDb) {
    console.log(`Market: "${m.market}" | District: "${m.district}" | State: "${m.state}" | CSV Lines: ${m.lines.slice(0, 5).join(', ')}`);
    // Search DB for fuzzy / partial matches
    const fuzzy = await Mandi.find({
      state: { $regex: new RegExp(`^${m.state}$`, 'i') },
      $or: [
        { name: { $regex: new RegExp(m.market.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') } },
        { district: { $regex: new RegExp(m.district.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') } }
      ]
    }).lean();
    console.log(`   Potential matches in DB (${fuzzy.length}):`);
    fuzzy.forEach(f => console.log(`      -> ID: ${f._id} | Name: "${f.name}" | District: "${f.district}" | State: "${f.state}"`));

    // Also check if any MandiPrice records exist for this market in DB!
    const cropInCsv = parseCsvLine(lines[m.lines[0] - 1])[header.findIndex(h => /commodity/i.test(h))];
    console.log(`   Sample CSV Commodity for this row: ${cropInCsv}`);
  }

  await mongoose.disconnect();
}

findMissingCsvMarket().catch(err => {
  console.error(err);
  process.exit(1);
});
