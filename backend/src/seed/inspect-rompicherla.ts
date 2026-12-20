import mongoose from 'mongoose';
import { config } from '../config/env';
import { Mandi } from '../models/Mandi';
import { MandiPrice } from '../models/MandiPrice';
import { Crop } from '../models/Crop';

async function main() {
  await mongoose.connect(config.MONGODB_URI);
  const mandis = await Mandi.find({ name: /Rompicherla/i }).lean();
  console.log('Mandis found:', JSON.stringify(mandis, null, 2));

  for (const m of mandis) {
    const prices = await MandiPrice.find({ mandiId: m._id }).lean();
    console.log(`Prices for Mandi ${m.name} (${m.district}, ${m.state}): count = ${prices.length}`);
    for (const p of prices) {
      const crop = await Crop.findById(p.cropId).lean();
      console.log(`  - Price ID: ${p._id} | Crop: ${crop?.name} | Modal: ${p.modalPriceInr} | Variety: ${p.variety} | Grade: ${p.grade} | Date: ${p.observationDate}`);
    }
  }

  await mongoose.disconnect();
}

main().catch(console.error);
