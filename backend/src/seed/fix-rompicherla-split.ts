import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { config } from '../config/env';
import { Mandi } from '../models/Mandi';
import { MandiPrice } from '../models/MandiPrice';
import { parseCsvLine } from '../modules/mandi/csv-import.service';

async function main() {
  await mongoose.connect(config.MONGODB_URI);
  console.log('Connected to MongoDB Atlas');

  // 1. Locate Palnadu mandi
  const palnaduMandi = await Mandi.findOne({
    name: { $regex: /^Rompicherla APMC$/i },
    district: { $regex: /^Palnadu$/i },
    state: { $regex: /^Andhra Pradesh$/i }
  });

  if (!palnaduMandi) {
    console.error('Palnadu Rompicherla APMC not found!');
    process.exit(1);
  }
  console.log(`Found Palnadu Mandi: ID=${palnaduMandi._id}`);

  // 2. Check if Chittor mandi already exists
  let chittorMandi = await Mandi.findOne({
    name: { $regex: /^Rompicherla APMC$/i },
    district: { $regex: /^Chittor$/i },
    state: { $regex: /^Andhra Pradesh$/i }
  });

  if (!chittorMandi) {
    chittorMandi = await Mandi.create({
      name: 'Rompicherla APMC',
      district: 'Chittor',
      state: 'Andhra Pradesh',
      latitude: 26.8467,
      longitude: 80.9462,
      coordinatesVerified: false,
      isActive: true,
    });
    console.log(`Created separate Chittor Mandi: ID=${chittorMandi._id}`);
  } else {
    console.log(`Chittor Mandi already exists: ID=${chittorMandi._id}`);
  }

  // 3. Locate the Chittor price record (variety B P T, modal 1950)
  const priceToMove = await MandiPrice.findOne({
    mandiId: palnaduMandi._id,
    variety: { $regex: /B P T/i }
  });

  if (priceToMove) {
    priceToMove.mandiId = chittorMandi._id;
    await priceToMove.save();
    console.log(`Successfully reassigned Price ${priceToMove._id} (Paddy B P T) to Chittor Mandi ${chittorMandi._id}`);
  } else {
    console.log('Price record already reassigned or not found on Palnadu Mandi');
  }

  // 4. Verification
  const palnaduPrices = await MandiPrice.find({ mandiId: palnaduMandi._id }).lean();
  const chittorPrices = await MandiPrice.find({ mandiId: chittorMandi._id }).lean();
  console.log(`Palnadu Prices count: ${palnaduPrices.length}`);
  console.log(`Chittor Prices count: ${chittorPrices.length}`);

  const totalMandis = await Mandi.countDocuments();
  const totalPrices = await MandiPrice.countDocuments();
  console.log(`\nPost-fix DB totals: Mandis=${totalMandis}, Prices=${totalPrices}`);

  // 5. Re-check 1,155 CSV markets against DB
  const csvPath = fs.existsSync(path.resolve(__dirname, 'all-india-mandi-prices.csv'))
    ? path.resolve(__dirname, 'all-india-mandi-prices.csv')
    : path.resolve(__dirname, '../../src/seed/all-india-mandi-prices.csv');
  const content = fs.readFileSync(csvPath, 'utf8');
  const lines = content.split(/\r?\n/).filter(l => l.trim().length > 0);
  const header = parseCsvLine(lines[0]);
  const marketIdx = header.findIndex(h => /market/i.test(h));
  const districtIdx = header.findIndex(h => /district/i.test(h));
  const stateIdx = header.findIndex(h => /state/i.test(h));

  const csvMarkets = new Set<string>();
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const m = cols[marketIdx]?.trim();
    const d = cols[districtIdx]?.trim();
    const s = cols[stateIdx]?.trim();
    if (m && d && s) {
      csvMarkets.add(`${m.toLowerCase()}__${d.toLowerCase()}__${s.toLowerCase()}`);
    }
  }

  const dbMandis = await Mandi.find().lean();
  const dbMandiKeySet = new Set(dbMandis.map(m => `${m.name.toLowerCase()}__${m.district.toLowerCase()}__${m.state.toLowerCase()}`));

  let matched = 0;
  let missing = 0;
  for (const k of csvMarkets) {
    if (dbMandiKeySet.has(k)) matched++;
    else missing++;
  }
  console.log(`\nReconciliation check: CSV Markets=${csvMarkets.size} | Matched in DB=${matched} | Missing=${missing}`);

  await mongoose.disconnect();
}

main().catch(console.error);
