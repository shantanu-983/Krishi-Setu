import mongoose from 'mongoose';
import { MandiPrice } from '../models/MandiPrice';
import { Mandi } from '../models/Mandi';
import { Crop } from '../models/Crop';
import { config } from '../config/env';

async function inspect() {
  await mongoose.connect(config.MONGODB_URI);
  const dates = await MandiPrice.aggregate([
    {
      $group: {
        _id: '$observationDate',
        count: { $sum: 1 },
        sampleMandiId: { $first: '$mandiId' },
        sampleCropId: { $first: '$cropId' },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  console.log('Observation dates in database:');
  for (const d of dates) {
    const mandi = await Mandi.findById(d.sampleMandiId);
    const crop = await Crop.findById(d.sampleCropId);
    console.log(` - Date: ${d._id?.toISOString()} | Count: ${d.count} | Sample: ${crop?.name} at ${mandi?.name} (${mandi?.state})`);
  }

  await mongoose.disconnect();
}

inspect().catch(console.error);
