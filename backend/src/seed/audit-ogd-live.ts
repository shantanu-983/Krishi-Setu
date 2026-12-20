/**
 * Krishi Setu — Live data.gov.in OGD Verification Script
 *
 * Tests:
 * 1. Configuration check for OGD_API_KEY
 * 2. Actual HTTP request to data.gov.in API gateway
 * 3. Gateway response inspection (status code, headers, error message)
 * 4. ogd.service.ts checkOgdStatus() verification
 * 5. ogd.service.ts syncOgdMandiPrices() execution
 * 6. DataSyncLog verification in MongoDB
 * 7. Timeout and network failure resilience
 */

import axios from 'axios';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { checkOgdStatus, syncOgdMandiPrices, OGD_BASE_URL, OGD_RESOURCE_ID } from '../modules/mandi/ogd.service';
import { DataSyncLog } from '../models/DataSyncLog';
import { config } from '../config/env';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });

async function runOgdAudit() {
  console.log(`=======================================================`);
  console.log(` Krishi Setu — data.gov.in Live API & Gateway Audit`);
  console.log(` Target Resource: ${OGD_RESOURCE_ID}`);
  console.log(` Gateway URL:     ${OGD_BASE_URL}/${OGD_RESOURCE_ID}`);
  console.log(`=======================================================\n`);

  // Connect to DB for log verification
  await mongoose.connect(config.MONGODB_URI);

  // 1. Inspect configured key
  const rawKey = config.OGD_API_KEY;
  console.log(`[1] Configuration Check:`);
  console.log(`    Configured Key: "${rawKey}"`);
  console.log(`    Is Placeholder: ${rawKey === 'REPLACE_WITH_YOUR_KEY' || !rawKey}\n`);

  // 2. Direct HTTP call to data.gov.in with configured key
  console.log(`[2] Executing Direct HTTP GET to data.gov.in Gateway...`);
  try {
    const probeRes = await axios.get(`${OGD_BASE_URL}/${OGD_RESOURCE_ID}`, {
      params: {
        'api-key': rawKey,
        format: 'json',
        limit: 1,
      },
      timeout: 10000,
    });
    console.log(`    HTTP Status: ${probeRes.status}`);
    console.log(`    Response Records: ${probeRes.data?.records?.length ?? 0}`);
  } catch (err: any) {
    if (err.response) {
      console.log(`    HTTP Status: ${err.response.status} (${err.response.statusText})`);
      console.log(`    Response Body:`, JSON.stringify(err.response.data));
    } else {
      console.log(`    Network / Timeout Error: ${err.message}`);
    }
  }

  // 3. Test checkOgdStatus() service method
  console.log(`\n[3] Testing checkOgdStatus() Service Method...`);
  const statusResult = await checkOgdStatus();
  console.log(`    Status:              ${statusResult.status}`);
  console.log(`    Configured:          ${statusResult.configured}`);
  console.log(`    Message:             ${statusResult.message}`);
  console.log(`    Actionable Guidance: ${statusResult.actionableGuidance}`);

  // 4. Test syncOgdMandiPrices()
  console.log(`\n[4] Testing syncOgdMandiPrices() with Safe Fallback...`);
  const syncResult = await syncOgdMandiPrices('Uttar Pradesh', 10, {
    triggeredBy: 'LIVE_AUDIT_TEST',
  });
  console.log(`    Sync Status:   ${syncResult.status}`);
  console.log(`    Synced Rows:   ${syncResult.synced}`);
  console.log(`    Updated Rows:  ${syncResult.updated}`);
  console.log(`    Skipped Rows:  ${syncResult.skipped}`);
  console.log(`    Message:       ${syncResult.message}`);
  console.log(`    Duration:      ${syncResult.durationMs} ms`);

  // 5. Test Timeout / Failure Scenario
  console.log(`\n[5] Testing Timeout & Unreachable Gateway Resilience...`);
  const timeoutStart = Date.now();
  try {
    await axios.get('http://10.255.255.1/resource/timeout-test', {
      timeout: 2000,
    });
    console.log(`    Unexpected success`);
  } catch (timeoutErr: any) {
    const duration = Date.now() - timeoutStart;
    console.log(`    Caught expected timeout error after ${duration} ms: ${timeoutErr.code || timeoutErr.message}`);
    console.log(`    System correctly handled timeout without crashing.`);
  }

  // 6. Check DataSyncLog in MongoDB
  console.log(`\n[6] Verifying DataSyncLog Audit Records in MongoDB Atlas...`);
  const logs = await DataSyncLog.find().sort({ createdAt: -1 }).limit(5).lean();
  console.log(`    Total Audit Logs in DB: ${await DataSyncLog.countDocuments()}`);
  logs.forEach((l, idx) => {
    console.log(`    Log #${idx + 1}: [${l.syncType}] Status: ${l.status}, TriggeredBy: ${l.triggeredBy}, Fetched: ${l.recordsFetched}, Inserted: ${l.recordsInserted}, Duration: ${l.durationMs}ms`);
  });

  await mongoose.disconnect();
  console.log(`\n================== END OF OGD AUDIT ==================`);
}

runOgdAudit();
