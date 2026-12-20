import mongoose from 'mongoose';
import { Mandi } from '../models/Mandi';
import { config } from '../config/env';

async function analyzeCoords() {
  await mongoose.connect(config.MONGODB_URI);
  const total = await Mandi.countDocuments();
  const withCoords = await Mandi.countDocuments({ latitude: { $exists: true, $ne: null }, longitude: { $exists: true, $ne: null } });
  const verified = await Mandi.countDocuments({ coordinatesVerified: true });
  
  // Find distinct coordinate pairs
  const distinct = await Mandi.aggregate([
    { $group: { _id: { lat: '$latitude', lon: '$longitude' }, count: { $sum: 1 }, sample: { $first: '$name' }, district: { $first: '$district' }, state: { $first: '$state' } } },
    { $sort: { count: -1 } }
  ]);

  console.log('Total Mandis in Database:', total);
  console.log('Mandis with latitude/longitude:', withCoords);
  console.log('Mandis with coordinatesVerified = true:', verified);
  console.log('Distinct coordinate pairs:', distinct.length);
  console.log('\nTop 10 most common coordinate clusters:');
  distinct.slice(0, 10).forEach(d => {
    console.log(` - (${d._id.lat}, ${d._id.lon}) : used by ${d.count} mandis (e.g. ${d.sample}, ${d.district}, ${d.state})`);
  });

  console.log('\nSample mandis with unique / varied coordinates:');
  const uniqueSamples = distinct.filter(d => d.count <= 2).slice(0, 10);
  uniqueSamples.forEach(d => {
    console.log(` - (${d._id.lat}, ${d._id.lon}) : ${d.sample} (${d.district}, ${d.state})`);
  });

  await mongoose.disconnect();
}

analyzeCoords().catch(console.error);
