import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { config } from '../config/env';
import { Mandi } from '../models/Mandi';
import { MandiPrice } from '../models/MandiPrice';
import { parseCsvLine } from '../modules/mandi/csv-import.service';

async function main() {
  await mongoose.connect(config.MONGODB_URI);

  const targets = [
    { query: /sitapur|sidhauli|viswan|mehmoodabad/i, label: 'SITAPUR CLUSTER' },
    { query: /sehore|baktara|bherunda|nasrullaganj|ashta|ichhawar/i, label: 'SEHORE CLUSTER' },
    { query: /lucknow|mohanlalganj|aishbagh/i, label: 'LUCKNOW CLUSTER' },
    { query: /barabanki/i, label: 'BARABANKI CLUSTER' },
    { query: /unnao/i, label: 'UNNAO CLUSTER' },
    { query: /vidisha/i, label: 'VIDISHA CLUSTER' },
    { query: /bhopal/i, label: 'BHOPAL CLUSTER' },
  ];

  console.log('===============================================================');
  console.log(' DATABASE RECORDS FOR TARGET CLUSTERS');
  console.log('===============================================================\n');

  for (const t of targets) {
    console.log(`\n--- ${t.label} (Database Mandis) ---`);
    const mandis = await Mandi.find({
      $or: [{ name: t.query }, { district: t.query }]
    }).lean();

    for (const m of mandis) {
      const priceCount = await MandiPrice.countDocuments({ mandiId: m._id });
      const officialPriceCount = await MandiPrice.countDocuments({ mandiId: m._id, dataType: 'OFFICIAL_OGD' });
      const syntheticPriceCount = await MandiPrice.countDocuments({ mandiId: m._id, dataType: 'SYNTHETIC_DEMO' });
      console.log(`  ID: ${m._id} | Name: "${m.name}" | District: "${m.district}" | State: "${m.state}"`);
      console.log(`      Coords: [${m.latitude}, ${m.longitude}] (verified: ${m.coordinatesVerified}) | Prices: Total=${priceCount}, OGD=${officialPriceCount}, Synthetic=${syntheticPriceCount}`);
    }
  }

  console.log('\n===============================================================');
  console.log(' CSV ROWS FOR TARGET CLUSTERS');
  console.log('===============================================================\n');

  const csvPath = fs.existsSync(path.resolve(__dirname, 'all-india-mandi-prices.csv'))
    ? path.resolve(__dirname, 'all-india-mandi-prices.csv')
    : path.resolve(__dirname, '../../src/seed/all-india-mandi-prices.csv');

  const content = fs.readFileSync(csvPath, 'utf8');
  const lines = content.split(/\r?\n/).filter(l => l.trim().length > 0);
  const header = parseCsvLine(lines[0]);
  const marketIdx = header.findIndex(h => /market/i.test(h));
  const districtIdx = header.findIndex(h => /district/i.test(h));
  const stateIdx = header.findIndex(h => /state/i.test(h));

  const csvClusterSummary: Record<string, Set<string>> = {};

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const m = cols[marketIdx]?.trim() || '';
    const d = cols[districtIdx]?.trim() || '';
    const s = cols[stateIdx]?.trim() || '';

    for (const t of targets) {
      if (t.query.test(m) || t.query.test(d)) {
        const key = `${t.label}: State="${s}", District="${d}", Market="${m}"`;
        if (!csvClusterSummary[t.label]) csvClusterSummary[t.label] = new Set();
        csvClusterSummary[t.label].add(`District: "${d}" | Market: "${m}" | State: "${s}"`);
      }
    }
  }

  for (const [cluster, set] of Object.entries(csvClusterSummary)) {
    console.log(`\n--- ${cluster} (CSV Unique District-Market Pairs) ---`);
    Array.from(set).forEach(s => console.log(`  CSV: ${s}`));
  }

  await mongoose.disconnect();
}

main().catch(console.error);
