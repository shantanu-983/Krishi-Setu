/**
 * Krishi Setu — Transport Cost Verification Script
 *
 * Verifies:
 * 1. All 4 vehicle configurations from MongoDB
 * 2. Capacity validation and utilization percentage
 * 3. Round-trip distance assumptions (One-Way x 2)
 * 4. Multi-scenario cost calculations (LOW, AVERAGE, HIGH)
 * 5. Cost per quintal calculations
 * 6. Over-capacity handling (multiple trips calculation)
 * 7. Transparency audit: Identifies unverified quotation assumptions
 */

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { getTransportRates, calculateTransportCost } from '../modules/mandi/transport.service';
import { config } from '../config/env';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });

async function runTransportAudit() {
  console.log(`=======================================================`);
  console.log(` Krishi Setu — Transport Cost Model & Rate Audit`);
  console.log(`=======================================================\n`);

  await mongoose.connect(config.MONGODB_URI);

  // 1. Audit active rate configurations
  const rates = await getTransportRates();
  console.log(`[1] Active Vehicle Rate Configurations (${rates.length}):`);
  rates.forEach((r, idx) => {
    console.log(`    Vehicle ${idx + 1}: ${r.displayName} (${r.vehicleType})`);
    console.log(`      Capacity:        ${r.minCapacityQuintals} to ${r.maxCapacityQuintals} quintals`);
    console.log(`      KM Rate (₹/km):  Min: ₹${r.ratePerKmMin}, Avg: ₹${r.ratePerKmAvg}, Max: ₹${r.ratePerKmMax}`);
    console.log(`      L/U Charges (₹): Min: ₹${r.loadingUnloadingMin}, Avg: ₹${r.loadingUnloadingAvg}, Max: ₹${r.loadingUnloadingMax}`);
    console.log(`      Round-Trip Mult: ${r.roundTripMultiplier}x (Return empty trip factored: ${!r.isReturnTripIncluded})`);
    console.log(`      Ground-Verified: ${r.isVerified}`);
    console.log(`      Source Survey:   ${r.sourceReference}\n`);
  });

  // 2. Test standard load: 15 quintals, 25 km one-way (Kukrail to Mohanlalganj)
  console.log(`[2] Scenario Test: 15 Quintals, 25 km One-Way Distance`);
  const standardCalc = await calculateTransportCost({
    distanceKm: 25,
    quantityQuintals: 15,
  });

  const rec = standardCalc.recommended;
  console.log(`    Recommended Vehicle:       ${rec.displayName}`);
  console.log(`    Fits Quantity cleanly:     ${rec.fitsQuantity}`);
  console.log(`    Trips Needed:              ${rec.tripsNeeded}`);
  console.log(`    Capacity Utilization:      ${rec.capacityUtilizationPercent}%`);
  console.log(`    One-Way Road Distance:     ${rec.oneWayDistanceKm} km`);
  console.log(`    Round-Trip Road Distance:  ${rec.roundTripDistanceKm} km (${rec.oneWayDistanceKm} km x 2)`);
  console.log(`    --- Cost Scenarios ---`);
  console.log(`    LOW Scenario:`);
  console.log(`      Rate: ₹${rec.scenarios.low.ratePerKm}/km | Distance Cost: ₹${rec.scenarios.low.distanceCost} | L/U: ₹${rec.scenarios.low.loadingUnloadingCost}`);
  console.log(`      Total Cost: ₹${rec.scenarios.low.totalCost} | Cost Per Quintal: ₹${rec.scenarios.low.costPerQuintal}/Q`);
  console.log(`    AVERAGE Scenario:`);
  console.log(`      Rate: ₹${rec.scenarios.average.ratePerKm}/km | Distance Cost: ₹${rec.scenarios.average.distanceCost} | L/U: ₹${rec.scenarios.average.loadingUnloadingCost}`);
  console.log(`      Total Cost: ₹${rec.scenarios.average.totalCost} | Cost Per Quintal: ₹${rec.scenarios.average.costPerQuintal}/Q`);
  console.log(`    HIGH Scenario:`);
  console.log(`      Rate: ₹${rec.scenarios.high.ratePerKm}/km | Distance Cost: ₹${rec.scenarios.high.distanceCost} | L/U: ₹${rec.scenarios.high.loadingUnloadingCost}`);
  console.log(`      Total Cost: ₹${rec.scenarios.high.totalCost} | Cost Per Quintal: ₹${rec.scenarios.high.costPerQuintal}/Q\n`);

  // 3. Test Over-Capacity Load: 45 quintals on a Mini Truck (max 20 quintals)
  console.log(`[3] Over-Capacity Test: 45 Quintals on Mini Truck`);
  const overCapacityCalc = await calculateTransportCost({
    distanceKm: 20,
    quantityQuintals: 45,
    vehicleType: 'MINI_TRUCK',
  });
  const overRec = overCapacityCalc.recommended;
  console.log(`    Requested Vehicle:  ${overRec.displayName}`);
  console.log(`    Fits in 1 Trip:     ${overRec.fitsQuantity}`);
  console.log(`    Trips Required:     ${overRec.tripsNeeded} trips (45Q / 20Q max capacity = ceil(2.25) = 3 trips)`);
  console.log(`    Total Round-Trip:   ${overRec.roundTripDistanceKm * overRec.tripsNeeded} km (3 trips x 40 km)`);
  console.log(`    Total Average Cost: ₹${overRec.scenarios.average.totalCost} (3 x [40km x ₹25 + ₹390 L/U])`);
  console.log(`    Capacity Warning:   "${overRec.capacityWarning}"\n`);

  // 4. Quotation Verification Audit
  console.log(`[4] Unverified Assumptions & Quotation Audit:`);
  const unverified = rates.filter((r) => !r.isVerified);
  console.log(`    Total Unverified Vehicles: ${unverified.length} of ${rates.length}`);
  unverified.forEach((u) => {
    console.log(`    - ${u.displayName}: Sourced from "${u.sourceReference}". Labeled as indicative survey estimate; NOT ground-truth transporter quotation.`);
  });

  await mongoose.disconnect();
  console.log(`\n================ END OF TRANSPORT AUDIT ================`);
}

runTransportAudit();
