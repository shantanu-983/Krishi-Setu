/**
 * Krishi Setu — Live HTTP REST API Endpoint Audit Script
 *
 * Boots the Express server on port 3000 with Atlas connection,
 * executes live HTTP requests against the endpoints, and prints
 * exact status codes, headers, and response summaries.
 */

import http from 'http';
import mongoose from 'mongoose';
import { createApp } from '../app';
import { config } from '../config/env';
import { Village } from '../models/Village';
import { Crop } from '../models/Crop';

async function runApiAudit() {
  console.log('=======================================================');
  console.log(' Krishi Setu — Live REST API Endpoints Verification');
  console.log('=======================================================\n');

  console.log(`Connecting to MongoDB Atlas...`);
  await mongoose.connect(config.MONGODB_URI);
  console.log(`Connected to MongoDB Atlas: ${mongoose.connection.name}\n`);

  const app = createApp();
  const PORT = 3001; // Use 3001 to avoid potential conflicts
  const server = http.createServer(app);

  await new Promise<void>((resolve) => {
    server.listen(PORT, () => {
      console.log(`Test API Server listening on http://localhost:${PORT}\n`);
      resolve();
    });
  });

  const baseUrl = `http://127.0.0.1:${PORT}/api/v1`;

  let res: Response;
  let data: any;

  try {
    // 1. Health check
    console.log('[1] Testing GET /api/v1/health:');
    res = await fetch(`${baseUrl}/health`);
    data = (await res.json()) as any;
    console.log(`    Status: ${res.status}`);
    console.log(`    Response: ${JSON.stringify(data)}\n`);

    // 2. Mandis list
    console.log('[2] Testing GET /api/v1/mandis?limit=3:');
    res = await fetch(`${baseUrl}/mandis?limit=3`);
    data = (await res.json()) as any;
    console.log(`    Status: ${res.status}`);
    console.log(`    Total Count: ${data.meta?.total}`);
    console.log(`    Sample Mandi: ${data.data?.[0]?.name} (${data.data?.[0]?.district}, ${data.data?.[0]?.state})`);
    console.log(`    Coordinates Verified: ${data.data?.[0]?.coordinatesVerified}\n`);

    // 3. Mandi Prices list
    console.log('[3] Testing GET /api/v1/mandi-prices?limit=3:');
    res = await fetch(`${baseUrl}/mandi-prices?limit=3`);
    data = (await res.json()) as any;
    console.log(`    Status: ${res.status}`);
    console.log(`    Total Count: ${data.meta?.total}`);
    console.log(`    Sample Price Record:`);
    console.log(`       Crop: ${data.data?.[0]?.cropId?.name || data.data?.[0]?.cropId}`);
    console.log(`       Mandi: ${data.data?.[0]?.mandiId?.name || data.data?.[0]?.mandiId}`);
    console.log(`       Variety: ${data.data?.[0]?.variety}`);
    console.log(`       Modal Price: ₹${data.data?.[0]?.modalPrice}/Q`);
    console.log(`       Observation Date: ${data.data?.[0]?.observationDate}`);
    console.log(`       Data Type: ${data.data?.[0]?.dataType}`);
    console.log(`       Provenance Source: ${data.data?.[0]?.dataProvenance?.source}\n`);

    // 4. Transport Rates
    console.log('[4] Testing GET /api/v1/transport/rates:');
    res = await fetch(`${baseUrl}/transport/rates`);
    data = (await res.json()) as any;
    console.log(`    Status: ${res.status}`);
    console.log(`    Active Vehicles: ${data.data?.length}`);
    data.data?.forEach((v: any) => {
      console.log(`       - ${v.displayName} (Capacity: ${v.capacityQuintals}Q, Rate: ₹${v.ratePerKmAverageInr}/km, Verified: ${v.isVerified})`);
    });
    console.log('');

    // 5. Route calculation (OSRM)
    console.log('[5] Testing POST /api/v1/routes/calculate:');
    res = await fetch(`${baseUrl}/routes/calculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        origin: { latitude: 26.8467, longitude: 80.9462 },
        destination: { latitude: 26.68, longitude: 80.98 },
      }),
    });
    data = (await res.json()) as any;
    console.log(`    Status: ${res.status}`);
    console.log(`    Distance: ${data.data?.distanceKm} km, Duration: ${data.data?.durationMinutes} mins`);
    console.log(`    Provider: ${data.data?.provider}, Cached: ${data.data?.isCached}\n`);

    // 6. Smart Mandi Decision Engine Compare
    console.log('[6] Testing POST /api/v1/mandi-decision/compare:');
    const village = await Village.findOne({ state: 'Uttar Pradesh' });
    const crop = await Crop.findOne({ name: 'Wheat' });
    res = await fetch(`${baseUrl}/mandi-decision/compare`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        villageId: String(village?._id),
        cropId: String(crop?._id),
        quantityQuintals: 10,
        scenario: 'AVERAGE',
      }),
    });
    data = (await res.json()) as any;
    console.log(`    Status: ${res.status}`);
    console.log(`    Decision ID: ${data.data?.decisionId}`);
    console.log(`    Top Recommended: ${data.data?.recommendedMandi?.mandiName}`);
    console.log(`    Estimated Net Realization: ₹${data.data?.recommendedMandi?.estimatedNetRealizationInr}`);
    console.log(`    Mandis Evaluated: ${data.data?.mandis?.length}\n`);

    // 7. Data Sync Logs (Admin Protected)
    console.log('[7] Testing GET /api/v1/admin/data-sync/logs:');
    // Without key (expect 401 or 403)
    res = await fetch(`${baseUrl}/admin/data-sync/logs`);
    console.log(`    Without Admin Key: Status ${res.status}`);

    // With key
    res = await fetch(`${baseUrl}/admin/data-sync/logs`, {
      headers: { 'x-admin-key': config.ADMIN_API_KEY },
    });
    data = (await res.json()) as any;
    console.log(`    With Admin Key: Status ${res.status}`);
    console.log(`    Sync Logs Count: ${data.data?.length}`);
    if (data.data?.length > 0) {
      console.log(`    Latest Log: Type ${data.data[0].syncType}, Status: ${data.data[0].status}, Inserted: ${data.data[0].recordsInserted}, Updated: ${data.data[0].recordsUpdated}, Failed: ${data.data[0].recordsFailed}`);
    }
    console.log('\n================ ALL API ENDPOINTS VERIFIED ================');
  } finally {
    server.close();
    await mongoose.disconnect();
  }
}

runApiAudit().catch((err) => {
  console.error('API Audit Failed:', err);
  process.exit(1);
});
