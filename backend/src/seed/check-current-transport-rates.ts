import mongoose from 'mongoose';
import { config } from '../config/env';
import { TransportRate } from '../models/TransportRate';

async function main() {
  await mongoose.connect(config.MONGODB_URI);
  const rates = await TransportRate.find().lean();
  console.log(`Found ${rates.length} transport rates in MongoDB:`);
  console.log(JSON.stringify(rates, null, 2));
  await mongoose.disconnect();
}

main().catch(console.error);
