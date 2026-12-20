import mongoose from 'mongoose';
import { Mandi } from '../models/Mandi';
import { config } from '../config/env';

async function checkCoords() {
  await mongoose.connect(config.MONGODB_URI);
  const targetNames = ['Barabanki', 'Aishbagh', 'Mohanlalganj', 'Sehore', 'Sitapur', 'Unnao', 'Kanpur Mandi', 'Lucknow Mandi'];
  const mandis = await Mandi.find({ name: { $in: targetNames } }).lean();
  console.log(`Found ${mandis.length} mandis:`);
  for (const m of mandis) {
    console.log(`- ${m.name} (${m.district}, ${m.state}): lat=${m.latitude}, lon=${m.longitude}, verified=${m.coordinatesVerified}`);
  }
  await mongoose.disconnect();
}

checkCoords().catch(console.error);
