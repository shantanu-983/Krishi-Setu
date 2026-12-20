import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

import { Crop } from '../models/Crop';
import { Mandi } from '../models/Mandi';
import { MandiPrice } from '../models/MandiPrice';
import { executeSmartMandiDecision } from '../modules/mandi/mandi-decision.service';

async function investigateCropCoverage() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI not found');

  await mongoose.connect(uri);
  console.log('Connected to MongoDB Atlas.\n');

  const crops = ['Wheat', 'Paddy', 'Mustard', 'Potato', 'Onion', 'Apple'];
  const origin = { latitude: 26.9015, longitude: 80.9701, label: 'Kukrail, Lucknow' };

  // 1. Check verified mandis in the database
  const verifiedMandis = await Mandi.find({ coordinatesVerified: true }).lean();
  console.log(`=== VERIFIED PHYSICAL MANDIS (${verifiedMandis.length} total) ===`);
  verifiedMandis.forEach((m) => {
    console.log(`- ${m.name} (${m.district}, ${m.state}) [${m.latitude}, ${m.longitude}] _id: ${m._id}`);
  });
  console.log('\n');

  // 2. For each crop, inspect:
  // - In crop registry?
  // - Total price observations?
  // - Which mandis have prices for this crop?
  // - Do any verified mandis have prices for this crop?
  // - Run decision engine for this crop and inspect output

  console.log('=== CROP-BY-CROP COVERAGE AUDIT ===\n');

  for (const cropName of crops) {
    console.log(`------------------------------------------------------------`);
    console.log(`CROP: ${cropName}`);
    console.log(`------------------------------------------------------------`);

    // A. Crop registry check
    const cropDoc = await Crop.findOne({ name: { $regex: new RegExp(`^${cropName}$`, 'i') } }).lean();
    if (!cropDoc) {
      console.log(`1. Crop Registry: NOT FOUND in Crop collection`);
      continue;
    }
    console.log(`1. Crop Registry: FOUND (_id: ${cropDoc._id}, name: ${cropDoc.name}, category: ${cropDoc.category})`);

    // B. Stored price observations
    const priceDocs = await MandiPrice.find({ cropId: cropDoc._id }).lean();
    console.log(`2. Stored Price Observations: ${priceDocs.length} total records`);

    if (priceDocs.length === 0) {
      console.log(`   (No price observations exist for ${cropName} in any mandi)`);
    } else {
      // Find unique mandis in these prices
      const mandiIdsWithPrices = [...new Set(priceDocs.map((p) => String(p.mandiId)))];
      console.log(`   Unique mandis with ${cropName} prices: ${mandiIdsWithPrices.length}`);

      // Check which of these are verified
      const verifiedWithPrices = verifiedMandis.filter((vm) =>
        mandiIdsWithPrices.includes(String(vm._id))
      );
      console.log(`3. Verified Mandis with ${cropName} prices: ${verifiedWithPrices.length}`);
      verifiedWithPrices.forEach((vm) => {
        const prices = priceDocs.filter((p) => String(p.mandiId) === String(vm._id));
        const latestPrice = prices.sort((a, b) => b.observationDate.getTime() - a.observationDate.getTime())[0];
        console.log(`   * ${vm.name} (${vm.district}): Modal ₹${latestPrice?.modalPriceInr}/Q on ${latestPrice?.observationDate.toISOString()}`);
      });

      // Check unverified mandis with prices
      const unverifiedCount = mandiIdsWithPrices.length - verifiedWithPrices.length;
      console.log(`   Unverified Mandis with ${cropName} prices: ${unverifiedCount}`);
      if (unverifiedCount > 0) {
        const unverifiedSample = await Mandi.find({
          _id: { $in: mandiIdsWithPrices, $nin: verifiedMandis.map((v) => v._id) },
        }).limit(3).lean();
        unverifiedSample.forEach((um) => {
          console.log(`     - [Unverified] ${um.name} (${um.district}, ${um.state}) coordsVerified: ${um.coordinatesVerified}`);
        });
      }
    }

    // C. Execute Smart Mandi Decision
    try {
      const decision = await executeSmartMandiDecision({
        cropId: cropName,
        quantityQuintals: 10,
        origin,
      });

      console.log(`4. Decision Engine Output:`);
      console.log(`   - Recommended Mandi: ${decision.recommendedMandi ? decision.recommendedMandi.mandiName : 'NULL'}`);
      console.log(`   - Total Mandis Evaluated: ${decision.mandis.length}`);
      decision.mandis.forEach((m) => {
        console.log(`     * ${m.mandiName.padEnd(25)} | dist: ${String(m.distanceKm).padStart(6)} km | modal: ₹${String(m.modalPriceInr).padStart(5)} | transport: ₹${String(m.totalTransportCostInr).padStart(5)} | net: ₹${String(m.estimatedNetRealizationInr).padStart(6)} | status: ${m.status}`);
      });
    } catch (err: any) {
      console.log(`4. Decision Engine Failed:`, err.message);
    }
    console.log('\n');
  }

  await mongoose.disconnect();
}

investigateCropCoverage().catch((err) => {
  console.error(err);
  process.exit(1);
});
