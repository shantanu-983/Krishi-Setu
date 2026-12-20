import mongoose from 'mongoose';
import { Mandi } from '../models/Mandi';
import { config } from '../config/env';

async function checkVidisha() {
  await mongoose.connect(config.MONGODB_URI);
  const m = await Mandi.find({ name: /vidisha/i }).lean();
  console.log('Vidisha mandi records in DB:');
  for (const item of m) {
    console.log(`- ${item.name} (${item.district}, ${item.state}): lat=${item.latitude}, lon=${item.longitude}, verified=${item.coordinatesVerified}`);
  }
  await mongoose.disconnect();
}

checkVidisha().catch(console.error);
