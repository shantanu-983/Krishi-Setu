import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { config } from '../config/env';
import { importMandiPricesCsv } from '../modules/mandi/csv-import.service';
import { MandiPrice } from '../models/MandiPrice';
import { Crop } from '../models/Crop';
import { Mandi } from '../models/Mandi';

async function importRose() {
  console.log('Connecting to MongoDB Atlas...');
  await mongoose.connect(config.MONGODB_URI);
  console.log('Connected to DB');

  const csvPath = fs.existsSync(path.resolve(__dirname, 'all-india-mandi-prices.csv'))
    ? path.resolve(__dirname, 'all-india-mandi-prices.csv')
    : path.resolve(__dirname, '../../src/seed/all-india-mandi-prices.csv');
  const content = fs.readFileSync(csvPath, 'utf8');
  const lines = content.split(/\r?\n/).filter(l => l.trim().length > 0);
  const header = lines[0];
  const line3665 = lines[3664];
  console.log('Importing Line 3665:', line3665);

  const testCsv = header + '\n' + line3665 + '\n';
  const beforeCount = await MandiPrice.countDocuments();
  console.log('Before count in MandiPrice:', beforeCount);

  const result = await importMandiPricesCsv(testCsv, { sourceName: 'data.gov.in', dataType: 'OFFICIAL_OGD' });
  console.log('Import result:', result);

  const afterCount = await MandiPrice.countDocuments();
  console.log('After count in MandiPrice:', afterCount);

  // Check the newly inserted Mandi and Price
  const badwahaMandi = await Mandi.findOne({ name: /Badwaha/i }).lean();
  console.log('Badwaha Mandi in DB:', badwahaMandi?.name, badwahaMandi?.district, badwahaMandi?.state);

  const rosePrices = await MandiPrice.find({ mandiId: badwahaMandi?._id }).populate('cropId', 'name').lean();
  console.log('Price records for Badwaha Mandi:', rosePrices.length);
  rosePrices.forEach(p => {
    console.log(`  - Crop: ${(p.cropId as any)?.name}, Modal: ₹${p.modalPriceInr}, Date: ${p.observationDate.toISOString()}`);
  });

  await mongoose.disconnect();
}

importRose().catch(err => {
  console.error('Import failed:', err);
  process.exit(1);
});
