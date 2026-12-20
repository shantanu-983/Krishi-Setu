import mongoose from 'mongoose';
import { Mandi } from '../models/Mandi';
import { config } from '../config/env';

async function updateBhopal() {
  await mongoose.connect(config.MONGODB_URI);
  const res = await Mandi.updateOne(
    { name: 'Bhopal', state: 'Madhya Pradesh' },
    {
      $set: {
        latitude: 23.2599,
        longitude: 77.4126,
        coordinatesVerified: true,
        location: { type: 'Point', coordinates: [77.4126, 23.2599] },
      },
    }
  );
  console.log('Bhopal update result:', res.modifiedCount);
  await mongoose.disconnect();
}

updateBhopal().catch(console.error);
