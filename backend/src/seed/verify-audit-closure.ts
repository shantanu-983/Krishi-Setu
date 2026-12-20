import http from 'http';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

import { calculateRoute } from '../modules/mandi/routing.service';
import { executeSmartMandiDecision } from '../modules/mandi/mandi-decision.service';
import { calculateTransportCost } from '../modules/mandi/transport.service';
import { config } from '../config/env';
import { Mandi } from '../models/Mandi';
import { Crop } from '../models/Crop';
import { MandiPrice } from '../models/MandiPrice';

async function runAuditClosure() {
  await mongoose.connect(process.env.MONGODB_URI!);
  console.log('Connected to MongoDB Atlas.\n');

  console.log('============================================================');
  console.log('1. CROP COVERAGE BREAKDOWN & ROOT CAUSE ANALYSIS');
  console.log('============================================================');

  const crops = ['Wheat', 'Paddy', 'Mustard', 'Potato', 'Onion', 'Apple'];
  const origin = { latitude: 26.9015, longitude: 80.9701, label: 'Kukrail, Lucknow' };

  for (const cropName of crops) {
    const crop = await Crop.findOne({ name: new RegExp(`^${cropName}$`, 'i') }).lean();
    if (!crop) continue;

    const prices = await MandiPrice.find({ cropId: crop._id }).lean();
    const uniqueMandisWithPrice = [...new Set(prices.map((p) => String(p.mandiId)))];

    const verifiedMandisWithPrice = await Mandi.find({
      _id: { $in: uniqueMandisWithPrice },
      coordinatesVerified: true,
    }).lean();

    const unverifiedMandisWithPrice = await Mandi.find({
      _id: { $in: uniqueMandisWithPrice },
      coordinatesVerified: { $ne: true },
    }).lean();

    const decision = await executeSmartMandiDecision({
      cropId: cropName,
      quantityQuintals: 10,
      origin,
    });

    console.log(`\nCrop: ${cropName.toUpperCase()}`);
    console.log(`  - In Registry: YES (_id: ${crop._id})`);
    console.log(`  - Total Stored Prices: ${prices.length} across ${uniqueMandisWithPrice.length} mandis`);
    console.log(`  - Verified Mandis with Prices: ${verifiedMandisWithPrice.length} (${verifiedMandisWithPrice.map(m => m.name).join(', ') || 'None'})`);
    console.log(`  - Unverified Mandis with Prices: ${unverifiedMandisWithPrice.length}`);
    console.log(`  - Recommended Mandi: ${decision.recommendedMandi ? decision.recommendedMandi.mandiName : 'NULL'}`);
    console.log(`  - Net Realization: ${decision.recommendedMandi ? `₹${decision.recommendedMandi.netRealizationPerQuintalInr}/Q (₹${decision.recommendedMandi.estimatedNetRealizationInr} total)` : 'NULL (Never ₹0)'}`);
  }

  console.log('\n============================================================');
  console.log('2. OSRM FAILURE TEST OUTPUT');
  console.log('============================================================');

  const origBaseUrl = config.OSRM_BASE_URL;
  // Clear RouteCache so no cached OSRM routes can be used
  const { RouteCache } = await import('../models/RouteCache');
  await RouteCache.deleteMany({});

  // Simulate OSRM outage
  (config as any).OSRM_BASE_URL = 'http://127.0.0.1:59999/invalid';

  const routeFailure = await calculateRoute(
    { latitude: 26.9015, longitude: 80.9701, label: 'Kukrail' },
    { latitude: 26.93, longitude: 81.19, label: 'Barabanki' },
    { bypassCache: true }
  );
  console.log('calculateRoute response when OSRM fails:', JSON.stringify(routeFailure, null, 2));

  // Run Decision Engine during OSRM outage
  const decisionDuringOutage = await executeSmartMandiDecision({
    cropId: 'Wheat',
    quantityQuintals: 10,
    origin,
  });

  console.log('\nDecision Engine during OSRM outage:');
  console.log(`  - Recommended Mandi: ${decisionDuringOutage.recommendedMandi ? decisionDuringOutage.recommendedMandi.mandiName : 'NULL'}`);
  console.log(`  - Sample evaluated mandi status: ${decisionDuringOutage.mandis[0]?.status}`);
  console.log(`  - Sample evaluated mandi distanceKm: ${decisionDuringOutage.mandis[0]?.distanceKm}`);
  console.log(`  - Sample evaluated mandi totalTransportCostInr: ${decisionDuringOutage.mandis[0]?.totalTransportCostInr}`);
  console.log(`  - Sample evaluated mandi netRealization: ${decisionDuringOutage.mandis[0]?.estimatedNetRealizationInr}`);
  console.log(`  - Sample evaluated mandi coordinatesVerified: ${decisionDuringOutage.mandis[0]?.coordinatesVerified}`);

  // Restore OSRM
  (config as any).OSRM_BASE_URL = origBaseUrl;

  console.log('\n============================================================');
  console.log('3. TRANSPORT API CONTRACT VERIFICATION (10Q, 26.2km)');
  console.log('============================================================');

  const transport = await calculateTransportCost({
    quantityQuintals: 10,
    distanceKm: 26.2,
  });

  const rec = transport.recommended;
  console.log('Transport Recommended Vehicle:', rec.displayName);
  console.log('  - oneWayDistanceKm:      ', rec.oneWayDistanceKm, 'km (physical one-way distance)');
  console.log('  - roundTripDistanceKm:   ', rec.roundTripDistanceKm, 'km (physical round-trip distance)');
  console.log('  - billableDistanceKm:    ', rec.billableDistanceKm, 'km (distance charged to farmer)');
  console.log('  - roundTripMultiplier:   ', rec.roundTripMultiplier, '(1.0x for one-way rate basis)');
  console.log('  - rateBasis:             ', rec.rateBasis);
  console.log('  - isReturnTripIncluded:  ', rec.isReturnTripIncluded, '(empty return run included in rate)');
  console.log('  - Fuel & Driver Included:', rec.fuelIncluded, '&', rec.driverChargesIncluded);
  console.log('  - Loading Cost:          ', `₹${rec.loadingCost} (₹20/Q * 10Q)`);
  console.log('  - Unloading Cost:        ', `₹${rec.unloadingCost} (₹20/Q * 10Q)`);
  console.log('  - Scenarios (Average):');
  console.log('      * Rate/km:           ', `₹${rec.scenarios.average.ratePerKm}/km`);
  console.log('      * Distance Cost:     ', `₹${rec.scenarios.average.distanceCost} (${rec.billableDistanceKm}km * ₹${rec.scenarios.average.ratePerKm})`);
  console.log('      * Handling Cost:     ', `₹${rec.scenarios.average.loadingUnloadingCost} (₹200 loading + ₹200 unloading)`);
  console.log('      * Total Cost:        ', `₹${rec.scenarios.average.totalCost}`);
  console.log('      * Cost per Quintal:  ', `₹${rec.scenarios.average.costPerQuintal}/Q`);
  console.log('  - Explanatory Notes:');
  rec.notes.forEach(n => console.log('      •', n));

  await mongoose.disconnect();
}

runAuditClosure().catch(console.error);
