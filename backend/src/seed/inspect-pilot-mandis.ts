import mongoose from 'mongoose';
import { config } from '../config/env';
import { Mandi } from '../models/Mandi';
import { MandiPrice } from '../models/MandiPrice';
import { Crop } from '../models/Crop';

async function main() {
  await mongoose.connect(config.MONGODB_URI);

  const pilotNames = ['Mohanlalganj', 'Aishbagh', 'Barabanki', 'Sitapur', 'Unnao', 'Sehore', 'Bhopal', 'Vidisha'];

  console.log('--- Inspecting 8 Pilot Mandis ---');
  for (const name of pilotNames) {
    const m = await Mandi.findOne({ name, district: { $ne: null } }).lean();
    if (!m) {
      console.log(`Mandi "${name}" NOT FOUND in DB`);
      continue;
    }
    console.log(`\nMandi: "${m.name}" | District: "${m.district}" | State: "${m.state}" | ID: ${m._id}`);
    console.log(`  Coords: [${m.latitude}, ${m.longitude}] | verified: ${m.coordinatesVerified} | createdAt: ${m.createdAt}`);

    const prices = await MandiPrice.find({ mandiId: m._id }).lean();
    console.log(`  Price count: ${prices.length}`);
    for (const p of prices) {
      const crop = await Crop.findById(p.cropId).lean();
      console.log(`    - Crop: ${crop?.name} | Modal: ₹${p.modalPriceInr}/q | DataType: ${p.dataType} | Source: "${p.sourceName}" | Notes: "${p.notes || ''}" | ObsDate: ${p.observationDate}`);
    }
  }

  await mongoose.disconnect();
}

main().catch(console.error);
