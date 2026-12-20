import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { config } from '../config/env';
import { TransportRate, ITransportRate } from '../models/TransportRate';

export async function importTransportRates(): Promise<number> {
  const jsonPath = fs.existsSync(path.resolve(__dirname, 'transportRates.json'))
    ? path.resolve(__dirname, 'transportRates.json')
    : path.resolve(__dirname, '../../src/seed/transportRates.json');

  const raw = fs.readFileSync(jsonPath, 'utf8');
  const ratesData: any[] = JSON.parse(raw);

  let updatedCount = 0;
  for (const rate of ratesData) {
    await TransportRate.findOneAndUpdate(
      { vehicleType: rate.vehicleType },
      {
        $set: {
          ...rate,
          updatedAt: new Date(),
        },
      },
      { upsert: true, returnDocument: 'after' }
    );
    updatedCount++;
  }

  return updatedCount;
}

async function main() {
  await mongoose.connect(config.MONGODB_URI);
  console.log('Connected to MongoDB Atlas');

  const count = await importTransportRates();
  console.log(`Successfully imported/updated ${count} transport vehicle rate configurations in MongoDB.`);

  const verified = await TransportRate.find().lean();
  console.log('\nVerified MongoDB TransportRate documents:');
  for (const v of verified) {
    console.log(`- ${v.displayName} (${v.vehicleType}):`);
    console.log(`    Capacity: ${v.minCapacityQuintals} - ${v.maxCapacityQuintals} Q`);
    console.log(`    Rates/km: Min ₹${v.ratePerKmMin}, Avg ₹${v.ratePerKmAvg}, Max ₹${v.ratePerKmMax}`);
    console.log(`    Basis: ${v.rateBasis} | Fuel Included: ${v.fuelIncluded} | Driver Included: ${v.driverChargesIncluded}`);
    console.log(`    Loading: ₹${v.loadingPerQuintal}/Q | Unloading: ₹${v.unloadingPerQuintal}/Q`);
    console.log(`    Status: ${v.verificationStatus} (Verified: ${v.isVerified})\n`);
  }

  await mongoose.disconnect();
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
