import mongoose from 'mongoose';
import { Mandi } from '../models/Mandi';
import { config } from '../config/env';

async function updateVidisha() {
  await mongoose.connect(config.MONGODB_URI);

  const vidisha = await Mandi.findOne({ name: { $regex: /^vidisha$/i } });
  if (!vidisha) {
    console.log('Vidisha mandi not found!');
    await mongoose.disconnect();
    return;
  }

  console.log('Before update:');
  console.log(`- Name: ${vidisha.name}`);
  console.log(`- District: ${vidisha.district}, State: ${vidisha.state}`);
  console.log(`- Latitude: ${vidisha.latitude}, Longitude: ${vidisha.longitude}`);
  console.log(`- CoordinatesVerified: ${vidisha.coordinatesVerified}`);

  // Krishi Upaj Mandi Samiti, Vidisha, Madhya Pradesh
  // Physical coordinates: 23.5250 N, 77.8100 E
  vidisha.latitude = 23.5250;
  vidisha.longitude = 77.8100;
  vidisha.state = 'Madhya Pradesh';
  vidisha.district = 'Vidisha';
  vidisha.coordinatesVerified = true;
  await vidisha.save();

  console.log('\nAfter update:');
  console.log(`- Latitude: ${vidisha.latitude}, Longitude: ${vidisha.longitude}`);
  console.log(`- District: ${vidisha.district}, State: ${vidisha.state}`);
  console.log(`- CoordinatesVerified: ${vidisha.coordinatesVerified}`);

  await mongoose.disconnect();
}

updateVidisha().catch(console.error);
