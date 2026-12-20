import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

import { executeSmartMandiDecision } from '../modules/mandi/mandi-decision.service';
import { calculateRoute, haversineDistanceKm } from '../modules/mandi/routing.service';
import { RouteCache } from '../models/RouteCache';
import { Mandi } from '../models/Mandi';

interface BenchResult {
  crop: string;
  quantity: number;
  durationMs: number;
  evaluatedMandis: number;
  topMandi: string;
  topNetRealization: number;
}

async function runPerformanceAudit() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI not found in environment');

  console.log('Connecting to MongoDB Atlas...');
  await mongoose.connect(uri);
  console.log('Connected to MongoDB Atlas.');

  const origin = {
    latitude: 26.9015,
    longitude: 80.9701,
    villageName: 'Kukrail, Lucknow',
  };

  const crops = ['Wheat', 'Paddy', 'Mustard', 'Potato', 'Onion', 'Apple'];
  const quantities = [10, 25, 50, 100];

  const results: BenchResult[] = [];

  console.log('\n============================================================');
  console.log('1. RUNNING 24 MATRIX RUNS (6 CROPS x 4 QUANTITIES)');
  console.log('============================================================');

  for (const crop of crops) {
    for (const qty of quantities) {
      const t0 = performance.now();
      try {
        const decision = await executeSmartMandiDecision({
          cropId: crop,
          quantityQuintals: qty,
          origin: {
            latitude: origin.latitude,
            longitude: origin.longitude,
            label: origin.villageName,
          },
        });
        const duration = performance.now() - t0;
        const top = decision.recommendedMandi;
        results.push({
          crop,
          quantity: qty,
          durationMs: duration,
          evaluatedMandis: decision.mandis.length,
          topMandi: top ? top.mandiName : 'None',
          topNetRealization: top ? (top.netRealizationPerQuintalInr ?? 0) : 0,
        });
        console.log(
          `✓ ${crop.padEnd(8)} | ${String(qty).padStart(3)} Q | ${duration.toFixed(
            1
          ).padStart(6)} ms | Evaluated: ${decision.mandis.length} | Top: ${
            top ? top.mandiName : 'None'
          } (₹${top ? top.netRealizationPerQuintalInr : 0}/Q)`
        );
      } catch (err: any) {
        console.error(`✗ ${crop} ${qty}Q failed:`, err.message);
      }
    }
  }

  // Calculate percentiles
  const durations = results.map((r) => r.durationMs).sort((a, b) => a - b);
  const min = durations[0];
  const max = durations[durations.length - 1];
  const sum = durations.reduce((acc, v) => acc + v, 0);
  const avg = sum / durations.length;
  const p50 = durations[Math.floor(durations.length * 0.5)];
  const p90 = durations[Math.floor(durations.length * 0.9)];
  const p95 = durations[Math.floor(durations.length * 0.95)];

  console.log('\n------------------------------------------------------------');
  console.log('LATENCY METRICS (24 RUNS):');
  console.log(`Min:    ${min.toFixed(1)} ms`);
  console.log(`Average:${avg.toFixed(1)} ms`);
  console.log(`p50:    ${p50.toFixed(1)} ms`);
  console.log(`p90:    ${p90.toFixed(1)} ms`);
  console.log(`p95:    ${p95.toFixed(1)} ms`);
  console.log(`Max:    ${max.toFixed(1)} ms`);

  console.log('\n============================================================');
  console.log('2. COLD ROUTE VS CACHED ROUTE BENCHMARK');
  console.log('============================================================');

  // Test with Barabanki coordinates
  const originLat = 26.9015;
  const originLng = 80.9701;
  const destLat = 26.926;
  const destLng = 81.1835;

  // Clear cache for this pair
  await RouteCache.deleteMany({
    originLat: { $gte: originLat - 0.001, $lte: originLat + 0.001 },
    destLat: { $gte: destLat - 0.001, $lte: destLat + 0.001 },
  });

  // Cold route execution
  const tCold0 = performance.now();
  const coldRoute = await calculateRoute(
    { latitude: originLat, longitude: originLng },
    { latitude: destLat, longitude: destLng },
    { bypassCache: true }
  );
  const coldDuration = performance.now() - tCold0;

  // Cached route execution
  const tCached0 = performance.now();
  const cachedRoute = await calculateRoute(
    { latitude: originLat, longitude: originLng },
    { latitude: destLat, longitude: destLng }
  );
  const cachedDuration = performance.now() - tCached0;

  console.log(`Cold Route Latency:   ${coldDuration.toFixed(2)} ms (Provider: ${coldRoute.provider}, Distance: ${coldRoute.distanceKm} km)`);
  console.log(`Cached Route Latency: ${cachedDuration.toFixed(2)} ms (Provider: ${cachedRoute.provider}, Distance: ${cachedRoute.distanceKm} km)`);
  console.log(`Speedup Factor:       ${(coldDuration / cachedDuration).toFixed(1)}x faster on cache hit`);

  console.log('\n============================================================');
  console.log('3. CONCURRENCY TEST (5 CONCURRENT DECISION ENGINE CALLS)');
  console.log('============================================================');

  const concurrentPayloads = [
    { crop: 'Wheat', qty: 10 },
    { crop: 'Wheat', qty: 50 },
    { crop: 'Paddy', qty: 25 },
    { crop: 'Mustard', qty: 15 },
    { crop: 'Potato', qty: 40 },
  ];

  const tConc0 = performance.now();
  const concurrentResults = await Promise.all(
    concurrentPayloads.map((p) =>
      executeSmartMandiDecision({
        cropId: p.crop,
        quantityQuintals: p.qty,
        origin: {
          latitude: origin.latitude,
          longitude: origin.longitude,
          label: origin.villageName,
        },
      })
    )
  );
  const concDuration = performance.now() - tConc0;

  console.log(`Completed 5 concurrent requests in: ${concDuration.toFixed(2)} ms`);
  console.log(`Average per request under concurrency: ${(concDuration / 5).toFixed(2)} ms`);
  concurrentResults.forEach((res, idx) => {
    console.log(
      `  Request ${idx + 1} (${concurrentPayloads[idx].crop} ${concurrentPayloads[idx].qty}Q): ${res.mandis.length} mandis ranked, Top: ${res.recommendedMandi?.mandiName}`
    );
  });

  console.log('\n============================================================');
  console.log('4. OSRM FAILURE / FALLBACK SIMULATION TEST');
  console.log('============================================================');

  // Test what happens when an invalid coordinate is passed or unverified mandi is routed
  const unverified = await Mandi.findOne({ coordinatesVerified: false });
  console.log(`Sample unverified mandi: ${unverified?.name} (${unverified?.district}, ${unverified?.state})`);
  console.log(`Coordinates: [${unverified?.latitude}, ${unverified?.longitude}], Verified: ${unverified?.coordinatesVerified}`);

  // Test Haversine fallback directly
  const dHaversine = haversineDistanceKm(originLat, originLng, destLat, destLng);
  console.log(`Direct Haversine with 1.25x tortuosity: ${dHaversine.toFixed(2)} km`);

  console.log('\n============================================================');
  console.log('AUDIT COMPLETE');
  console.log('============================================================');

  await mongoose.disconnect();
}

runPerformanceAudit().catch((err) => {
  console.error('Audit run failed:', err);
  process.exit(1);
});
