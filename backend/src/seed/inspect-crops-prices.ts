import mongoose from 'mongoose';
import { Crop } from '../models/Crop';
import { MandiPrice } from '../models/MandiPrice';
import { config } from '../config/env';

async function inspectCropsAndPrices() {
  await mongoose.connect(config.MONGODB_URI);

  const totalCrops = await Crop.countDocuments();
  console.log('Total Crops in database:', totalCrops);

  // Find how many crops have at least one price record in MandiPrice
  const cropsWithPrices = await MandiPrice.aggregate([
    { $group: { _id: '$cropId', count: { $sum: 1 } } },
    { $sort: { count: -1 } }
  ]);
  console.log(`Crops with price observations in MandiPrice: ${cropsWithPrices.length} / ${totalCrops}`);

  console.log('\nTop 20 crops by price observation count:');
  for (const c of cropsWithPrices.slice(0, 20)) {
    const cropDoc = await Crop.findById(c._id).lean();
    console.log(`- ${cropDoc?.name || 'Unknown'} (ID: ${c._id}): ${c.count} price records`);
  }

  // Check sample crops: Wheat, Mustard, Gram, Soybean, Paddy, Maize, Potato, Onion, Tomato
  const testCrops = ['Wheat', 'Mustard', 'Gram', 'Bengal Gram (Gram)', 'Gram / Chana', 'Soybean', 'Paddy', 'Paddy(Dhan)(Common)', 'Maize', 'Potato', 'Onion', 'Tomato', 'Apple', 'Dragon Fruit'];
  console.log('\nChecking specific crop names in Crop collection:');
  for (const name of testCrops) {
    const found = await Crop.findOne({ name: { $regex: new RegExp(`^${name}$`, 'i') } }).lean();
    if (found) {
      const pCount = await MandiPrice.countDocuments({ cropId: found._id });
      console.log(`  ✓ "${found.name}" (ID: ${found._id}) -> ${pCount} price records`);
    } else {
      const partial = await Crop.find({ name: { $regex: new RegExp(name, 'i') } }).lean();
      if (partial.length > 0) {
        console.log(`  ? "${name}" not exact, partial matches: ${partial.map(p => `"${p.name}"`).join(', ')}`);
      } else {
        console.log(`  ✗ "${name}" NOT found in Crop collection`);
      }
    }
  }

  await mongoose.disconnect();
}

inspectCropsAndPrices().catch(console.error);
