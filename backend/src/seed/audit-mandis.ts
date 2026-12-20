import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { Mandi } from '../models/Mandi';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });

async function auditMandis() {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    console.error('MONGODB_URI not found');
    process.exit(1);
  }

  await mongoose.connect(mongoUri);

  const total = await Mandi.countDocuments();
  const withCoords = await Mandi.countDocuments({
    latitude: { $gte: 8, $lte: 37 },
    longitude: { $gte: 68, $lte: 97 },
  });
  const verifiedCoords = await Mandi.countDocuments({ coordinatesVerified: true });
  const missingCoords = await Mandi.countDocuments({
    $or: [
      { latitude: { $exists: false } },
      { longitude: { $exists: false } },
      { latitude: null },
      { longitude: null },
    ],
  });

  // State breakdown
  const stateAgg = await Mandi.aggregate([
    { $group: { _id: '$state', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
  ]);

  // District count
  const distAgg = await Mandi.aggregate([
    { $group: { _id: { state: '$state', district: '$district' } } },
  ]);

  // Duplicates check on name + district + state
  const dupAgg = await Mandi.aggregate([
    { $group: { _id: { name: '$name', district: '$district', state: '$state' }, count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
  ]);

  console.log(
    JSON.stringify(
      {
        totalMandis: total,
        withValidCoordsForOSRM: withCoords,
        verifiedCoords,
        missingCoords,
        uniqueDistricts: distAgg.length,
        duplicateCount: dupAgg.length,
        stateBreakdown: stateAgg,
      },
      null,
      2
    )
  );

  await mongoose.disconnect();
}

auditMandis();
