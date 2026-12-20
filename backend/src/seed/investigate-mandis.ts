import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { config } from '../config/env';
import { Mandi } from '../models/Mandi';
import { MandiPrice } from '../models/MandiPrice';
import { parseCsvLine } from '../modules/mandi/csv-import.service';

async function investigateMandis() {
  console.log('=======================================================');
  console.log(' Issue 1: Mandi Master Registry & Pilot Mandi Analysis');
  console.log('=======================================================\n');

  await mongoose.connect(config.MONGODB_URI);
  console.log('Connected to MongoDB Atlas:', mongoose.connection.name);

  const totalDbMandis = await Mandi.countDocuments();
  console.log(`Total Mandis in MongoDB Atlas: ${totalDbMandis}`);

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

  const csvMarketMap = new Map<string, { market: string; district: string; state: string }>();

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const m = cols[marketIdx]?.trim();
    const d = cols[districtIdx]?.trim();
    const s = cols[stateIdx]?.trim();
    if (m && d && s) {
      const key = `${m.toLowerCase()}__${d.toLowerCase()}__${s.toLowerCase()}`;
      if (!csvMarketMap.has(key)) {
        csvMarketMap.set(key, { market: m, district: d, state: s });
      }
    }
  }

  console.log(`Unique Markets in all-India CSV: ${csvMarketMap.size}`);

  // Fetch all mandis from DB
  const allDbMandis = await Mandi.find().sort({ createdAt: 1 }).lean();

  const matchedFromCsv: any[] = [];
  const notInCsv: any[] = [];

  for (const dbM of allDbMandis) {
    const key = `${dbM.name.toLowerCase()}__${dbM.district.toLowerCase()}__${dbM.state.toLowerCase()}`;
    if (csvMarketMap.has(key)) {
      matchedFromCsv.push(dbM);
    } else {
      notInCsv.push(dbM);
    }
  }

  console.log(`DB Mandis matching CSV exactly: ${matchedFromCsv.length}`);
  console.log(`DB Mandis NOT in CSV: ${notInCsv.length}`);

  console.log('\n--- Detailed Listing of DB Mandis Not in CSV ---');
  for (const m of notInCsv) {
    const pricesCount = await MandiPrice.countDocuments({ mandiId: m._id });
    console.log(`ID: ${m._id} | Name: "${m.name}" | District: "${m.district}" | State: "${m.state}" | Created: ${m.createdAt} | Prices: ${pricesCount}`);
  }

  // Check if any of these "not in CSV" mandis are aliases of markets that ARE in the CSV!
  console.log('\n--- Checking for Potential Aliases in CSV ---');
  for (const m of notInCsv) {
    const matches: string[] = [];
    for (const [key, val] of csvMarketMap.entries()) {
      if (val.state.toLowerCase() === m.state.toLowerCase() &&
          (val.district.toLowerCase() === m.district.toLowerCase() ||
           val.market.toLowerCase().includes(m.name.toLowerCase()) ||
           m.name.toLowerCase().includes(val.market.toLowerCase()))) {
        matches.push(`"${val.market}" in ${val.district}, ${val.state}`);
      }
    }
    if (matches.length > 0) {
      console.log(`DB Mandi "${m.name}" (${m.district}, ${m.state}) matches CSV markets:`);
      matches.slice(0, 5).forEach(match => console.log(`   -> ${match}`));
    } else {
      console.log(`DB Mandi "${m.name}" (${m.district}, ${m.state}) has NO obvious CSV match.`);
    }
  }

  await mongoose.disconnect();
}

investigateMandis().catch(err => {
  console.error(err);
  process.exit(1);
});
