import mongoose from 'mongoose';
import { Mandi } from '../models/Mandi';
import { config } from '../config/env';

async function checkProvenance() {
  await mongoose.connect(config.MONGODB_URI);

  // 1. Inspect Vidisha
  const vidisha = await Mandi.findOne({ name: { $regex: new RegExp('^vidisha$', 'i') } }).lean();
  console.log('=== VIDISHA RECORD ===');
  console.log(JSON.stringify(vidisha, null, 2));

  // 2. Inspect fallback-coordinate mandis (those with coordinatesVerified: false)
  const unverifiedCount = await Mandi.countDocuments({ coordinatesVerified: false });
  const verifiedCount = await Mandi.countDocuments({ coordinatesVerified: true });
  console.log(`\n=== MANDI COORDINATE VERIFICATION SUMMARY ===`);
  console.log(`Total Mandis: ${verifiedCount + unverifiedCount}`);
  console.log(`Coordinates Verified: ${verifiedCount}`);
  console.log(`Coordinates Unverified: ${unverifiedCount}`);

  // 3. Sample unverified mandis
  const sampleUnverified = await Mandi.find({ coordinatesVerified: false }).limit(5).lean();
  console.log(`\nSample Unverified Mandis:`);
  for (const m of sampleUnverified) {
    console.log(` - ${m.name} (${m.district}, ${m.state}): [${m.latitude}, ${m.longitude}], verified=${m.coordinatesVerified}`);
  }

  // 4. Sample verified mandis
  const sampleVerified = await Mandi.find({ coordinatesVerified: true }).limit(8).lean();
  console.log(`\nSample Verified Mandis:`);
  for (const m of sampleVerified) {
    console.log(` - ${m.name} (${m.district}, ${m.state}): [${m.latitude}, ${m.longitude}], verified=${m.coordinatesVerified}`);
  }

  await mongoose.disconnect();
}

checkProvenance().catch(console.error);
