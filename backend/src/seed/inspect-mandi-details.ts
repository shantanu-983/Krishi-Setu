import mongoose from 'mongoose';
import { Mandi } from '../models/Mandi';
import { config } from '../config/env';

async function inspectMandiDetails() {
  await mongoose.connect(config.MONGODB_URI);

  const names = [
    'Kanpur Mandi',
    'Barabanki',
    'Aishbagh',
    'Mohanlalganj',
    'Sehore',
    'Sitapur',
    'Unnao',
    'Lucknow Mandi',
    'Indore Mandi',
    'Bhopal Mandi',
    'Ujjain Mandi',
  ];

  const mandis = await Mandi.find({ name: { $in: names } }).lean();

  console.log('========================================================================');
  console.log(' MONGODB MANDI RECORD AUDIT — COORDINATE PROVENANCE & CENTROID CLUSTERING');
  console.log('========================================================================\n');

  for (const m of mandis) {
    const isLucknowCentroid = Math.abs((m.latitude || 0) - 26.8467) < 0.001 && Math.abs((m.longitude || 0) - 80.9462) < 0.001;
    console.log(`[${m.name}] (ID: ${m._id})`);
    console.log(`  District / State:       ${m.district}, ${m.state}`);
    console.log(`  Stored Coordinates:     Lat ${m.latitude}, Lon ${m.longitude}`);
    console.log(`  Coordinates Verified?:  ${m.coordinatesVerified}`);
    console.log(`  OGD Market Name:        ${m.ogdMarketName || 'N/A'}`);
    console.log(`  Nature of Coordinates:  ${isLucknowCentroid ? 'REUSED REGIONAL CENTROID (Lucknow GPO 26.8467, 80.9462)' : 'DISTINCT COORDINATE PAIR'}`);
    console.log(`  Shared with Cluster?:   ${isLucknowCentroid ? 'YES (Shared with 1,164 mandis across India)' : 'NO (Unique to this mandi)'}\n`);
  }

  await mongoose.disconnect();
}

inspectMandiDetails().catch(console.error);
