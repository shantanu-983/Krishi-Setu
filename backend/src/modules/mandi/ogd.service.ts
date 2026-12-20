/**
 * ============================================================================
 * MODULE: Official OGD India Ingestion Service (`ogd.service.ts`)
 * PURPOSE: Government of India Open Government Data (`data.gov.in`) se official
 *          mandi daily prices fetch karke `MandiPrice` aur `DataSyncLog` update karta hai.
 *
 * STRICT SAFETY & HONESTY RULES:
 *   - Third-party wrappers/scrapers strictly blocked hain.
 *   - `OGD_API_KEY` missing ya 403 hone par app crash nahi hota; clearly `BLOCKED`
 *     ya `FALLBACK_DEMO_RETAINED` report karta hai.
 * ============================================================================
 */

import axios, { AxiosError } from 'axios';
import { config } from '../../config/env';
import { Mandi } from '../../models/Mandi';
import { Crop } from '../../models/Crop';
import { MandiPrice } from '../../models/MandiPrice';
import { DataSyncLog } from '../../models/DataSyncLog';

export const OGD_RESOURCE_ID = config.OGD_RESOURCE_ID || '9ef84268-d588-465a-a308-a864a43d0070';
export const OGD_BASE_URL = config.OGD_BASE_URL || 'https://api.data.gov.in/resource';
export const OGD_PORTAL_URL = 'https://www.data.gov.in/catalog/current-daily-price-various-commodities-various-markets-mandi';

export interface OgdStatusResult {
  configured: boolean;
  status: 'ACTIVE_AND_VERIFIED' | 'API_KEY_INVALID_OR_NOT_OBTAINED' | 'NETWORK_ERROR';
  apiKeyMasked: string | null;
  gatewayUrl: string;
  officialDatasetUrl: string;
  thirdPartyWrapperRejected: boolean;
  wrapperRejectionReason: string;
  message: string;
  actionableGuidance: string;
  httpStatus?: number;
  lastCheckedAt: string;
}

export interface OgdRecord {
  state?: string;
  district?: string;
  market?: string;
  commodity?: string;
  variety?: string;
  grade?: string;
  arrival_date?: string;
  min_price?: string | number;
  max_price?: string | number;
  modal_price?: string | number;
}

export interface OgdSyncResult {
  synced: number;
  updated: number;
  skipped: number;
  failed: number;
  status: 'SUCCESS' | 'FALLBACK_DEMO_RETAINED' | 'PARTIAL' | 'FAILED' | 'BLOCKED';
  message: string;
  durationMs: number;
}

/**
 * Check karta hai ki configured `OGD_API_KEY` dummy placeholder toh nahi hai.
 */
export function isPlaceholderKey(key: string | undefined): boolean {
  if (!key) return true;
  const trimmed = key.trim();
  return (
    trimmed === '' ||
    trimmed === 'REPLACE_WITH_YOUR_KEY' ||
    trimmed.startsWith('REPLACE') ||
    trimmed === 'your_ogd_api_key_here' ||
    trimmed.length < 10
  );
}

/**
 * API key leak kiye bina data.gov.in gateway ka connection status check karta hai.
 */
export async function checkOgdStatus(): Promise<OgdStatusResult> {
  const rawKey = config.OGD_API_KEY;
  const isPlaceholder = isPlaceholderKey(rawKey);
  const now = new Date().toISOString();

  const masked = isPlaceholder || !rawKey
    ? null
    : `${rawKey.slice(0, 4)}...${rawKey.slice(-4)}`;

  const baseResult: Omit<OgdStatusResult, 'status' | 'message' | 'actionableGuidance'> = {
    configured: !isPlaceholder,
    apiKeyMasked: masked,
    gatewayUrl: `${OGD_BASE_URL}/${OGD_RESOURCE_ID}`,
    officialDatasetUrl: OGD_PORTAL_URL,
    thirdPartyWrapperRejected: true,
    wrapperRejectionReason:
      'Third-party scraper wrappers (such as unverified GitHub clients or scraper APIs) ' +
      'violate data provenance integrity and terms of service. Krishi Setu strictly interfaces ' +
      'with official data.gov.in or authenticated local reference fixtures.',
    lastCheckedAt: now,
  };

  if (isPlaceholder) {
    return {
      ...baseResult,
      status: 'API_KEY_INVALID_OR_NOT_OBTAINED',
      message:
        'Official data.gov.in API key has not been configured in .env (placeholder detected). ' +
        'System operates safely with transparently labelled SYNTHETIC_DEMO reference fixtures.',
      actionableGuidance:
        'To enable live government mandi sync, register for a free API key at https://data.gov.in, ' +
        'and set OGD_API_KEY in the backend .env configuration.',
    };
  }

  // Attempt lightweight probe with 5000ms timeout
  try {
    const probeUrl = `${OGD_BASE_URL}/${OGD_RESOURCE_ID}`;
    const res = await axios.get(probeUrl, {
      params: {
        'api-key': rawKey,
        format: 'json',
        limit: 1,
      },
      timeout: 5000,
    });

    if (res.status === 200) {
      return {
        ...baseResult,
        status: 'ACTIVE_AND_VERIFIED',
        httpStatus: 200,
        message: 'Successfully connected and verified against official data.gov.in API gateway.',
        actionableGuidance: 'Live daily mandi price ingestion is operational.',
      };
    }

    return {
      ...baseResult,
      status: 'API_KEY_INVALID_OR_NOT_OBTAINED',
      httpStatus: res.status,
      message: `Gateway responded with unexpected HTTP ${res.status}.`,
      actionableGuidance: 'Check API key activation status on the data.gov.in user portal.',
    };
  } catch (err: any) {
    if (err instanceof AxiosError && err.response) {
      const code = err.response.status;
      if (code === 403) {
        return {
          ...baseResult,
          status: 'API_KEY_INVALID_OR_NOT_OBTAINED',
          httpStatus: 403,
          message:
            'The official data.gov.in gateway rejected the request with HTTP 403 Forbidden. ' +
            'The API key is invalid, unverified, or rate-limited. System defaults to reference fixtures.',
          actionableGuidance:
            'Verify that your data.gov.in account has approved the Mandi Daily Price API and generated an active key.',
        };
      }
      return {
        ...baseResult,
        status: 'NETWORK_ERROR',
        httpStatus: code,
        message: `OGD Gateway returned HTTP ${code}: ${err.message}`,
        actionableGuidance: 'Ensure network route to data.gov.in is accessible.',
      };
    }

    return {
      ...baseResult,
      status: 'NETWORK_ERROR',
      message: `Unable to reach data.gov.in gateway: ${err.message || String(err)}`,
      actionableGuidance: 'Verify outbound internet connectivity to api.data.gov.in.',
    };
  }
}

/**
 * Exponential backoff retries ke saath data.gov.in API se ek paginated record batch fetch karta hai.
 */
async function fetchOgdPage(
  apiKey: string,
  options: {
    limit: number;
    offset: number;
    state?: string;
    district?: string;
    commodity?: string;
  },
  retries = 2
): Promise<OgdRecord[]> {
  const url = `${OGD_BASE_URL}/${OGD_RESOURCE_ID}`;
  const params: Record<string, string | number> = {
    'api-key': apiKey,
    format: 'json',
    limit: options.limit,
    offset: options.offset,
  };

  if (options.state) params['filters[state]'] = options.state;
  if (options.district) params['filters[district]'] = options.district;
  if (options.commodity) params['filters[commodity]'] = options.commodity;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await axios.get(url, {
        params,
        timeout: config.EXTERNAL_API_TIMEOUT_MS,
      });

      const records = res.data?.records;
      if (Array.isArray(records)) {
        return records;
      }
      return [];
    } catch (err: any) {
      if (attempt < retries) {
        const delay = Math.pow(2, attempt) * 1000;
        await new Promise((resolve) => setTimeout(resolve, delay));
        continue;
      }
      throw err;
    }
  }
  return [];
}

/**
 * Official OGD API se daily mandi prices pull karke `Mandi`, `Crop`, `MandiPrice` aur `DataSyncLog` sync karta hai.
 */
export async function syncOgdMandiPrices(
  state = 'Uttar Pradesh',
  limit = 50,
  options: {
    offset?: number;
    district?: string;
    commodity?: string;
    triggeredBy?: string;
  } = {}
): Promise<OgdSyncResult> {
  const startTime = Date.now();
  const rawKey = config.OGD_API_KEY;
  const triggeredBy = options.triggeredBy || 'MANUAL_ADMIN';

  if (isPlaceholderKey(rawKey)) {
    const durationMs = Date.now() - startTime;
    // Log BLOCKED status to DataSyncLog for full audit compliance
    try {
      await DataSyncLog.create({
        syncType: 'OGD_MANDI_PRICES',
        status: 'FAILED',
        recordsFetched: 0,
        recordsInserted: 0,
        recordsUpdated: 0,
        recordsSkipped: 0,
        recordsFailed: 0,
        state,
        sourceUrl: `${OGD_BASE_URL}/${OGD_RESOURCE_ID}`,
        startedAt: new Date(startTime),
        completedAt: new Date(),
        durationMs,
        errorMessage: 'BLOCKED: OGD_API_KEY is not configured or pending data.gov.in key approval.',
        triggeredBy,
      });
    } catch (_) {}

    return {
      synced: 0,
      updated: 0,
      skipped: 0,
      failed: 0,
      status: 'BLOCKED',
      message: 'BLOCKED: OGD_API_KEY is not configured. Live government data sync is blocked until a valid API key is supplied.',
      durationMs,
    };
  }

  let recordsFetched: OgdRecord[] = [];
  try {
    recordsFetched = await fetchOgdPage(rawKey!, {
      limit,
      offset: options.offset || 0,
      state,
      district: options.district,
      commodity: options.commodity,
    });
  } catch (netErr: any) {
    const durationMs = Date.now() - startTime;
    // Log failure
    try {
      await DataSyncLog.create({
        syncType: 'OGD_MANDI_PRICES',
        status: 'FAILED',
        recordsFetched: 0,
        recordsInserted: 0,
        recordsUpdated: 0,
        recordsSkipped: 0,
        recordsFailed: 0,
        state,
        sourceUrl: `${OGD_BASE_URL}/${OGD_RESOURCE_ID}`,
        startedAt: new Date(startTime),
        completedAt: new Date(),
        durationMs,
        errorMessage: netErr.message || String(netErr),
        triggeredBy,
      });
    } catch (_) {}

    return {
      synced: 0,
      updated: 0,
      skipped: 0,
      failed: 0,
      status: 'FALLBACK_DEMO_RETAINED',
      message: `OGD sync safely avoided breaking: ${netErr.message || String(netErr)}. Retaining reference fixtures.`,
      durationMs,
    };
  }

  if (recordsFetched.length === 0) {
    const durationMs = Date.now() - startTime;
    return {
      synced: 0,
      updated: 0,
      skipped: 0,
      failed: 0,
      status: 'SUCCESS',
      message: `No new mandi price records returned by OGD for state ${state}.`,
      durationMs,
    };
  }

  let synced = 0;
  let updated = 0;
  let skipped = 0;
  let failed = 0;

  for (const rec of recordsFetched) {
    try {
      if (!rec.market || !rec.commodity || !rec.modal_price) {
        skipped++;
        continue;
      }

      const modalPrice = Number(rec.modal_price);
      if (isNaN(modalPrice) || modalPrice <= 0) {
        skipped++;
        continue;
      }

      // Upsert Mandi
      const mandi = await Mandi.findOneAndUpdate(
        { name: rec.market.trim(), state: rec.state?.trim() || state },
        {
          $setOnInsert: {
            name: rec.market.trim(),
            state: rec.state?.trim() || state,
            district: rec.district?.trim() || 'General',
            latitude: 26.8467,
            longitude: 80.9462,
            coordinatesVerified: false,
            isActive: true,
          },
        },
        { upsert: true, new: true }
      );

      // Find or create Crop
      const cropName = rec.commodity.trim().replace(/\s*\(.*?\)\s*/g, '');
      const crop = await Crop.findOneAndUpdate(
        { name: { $regex: new RegExp(`^${cropName}$`, 'i') } },
        {
          $setOnInsert: {
            name: cropName,
            category: 'OTHER',
            seasons: ['RABI', 'KHARIF'],
            conditions: {
              waterRequirement: 'MEDIUM',
              soilTypes: ['Alluvial', 'Loamy'],
            },
            isActive: true,
            conditionsVerified: false,
          },
        },
        { upsert: true, new: true }
      );

      const obsDate = rec.arrival_date ? new Date(rec.arrival_date) : new Date();
      const validDate = isNaN(obsDate.getTime()) ? new Date() : obsDate;
      const startOfDay = new Date(validDate);
      startOfDay.setUTCHours(0, 0, 0, 0);
      const endOfDay = new Date(validDate);
      endOfDay.setUTCHours(23, 59, 59, 999);

      const variety = rec.variety?.trim() || 'Common';

      // Check if price record exists for this day
      const existing = await MandiPrice.findOne({
        mandiId: mandi._id,
        cropId: crop._id,
        variety,
        observationDate: { $gte: startOfDay, $lte: endOfDay },
      });

      if (existing) {
        existing.modalPriceInr = modalPrice;
        existing.minPriceInr = Number(rec.min_price) || modalPrice;
        existing.maxPriceInr = Number(rec.max_price) || modalPrice;
        existing.grade = rec.grade?.trim() || existing.grade;
        existing.dataType = 'OFFICIAL_OGD';
        existing.sourceName = 'Open Government Data (data.gov.in)';
        existing.sourceUrl = `${OGD_BASE_URL}/${OGD_RESOURCE_ID}`;
        existing.retrievedAt = new Date();
        await existing.save();
        updated++;
      } else {
        await MandiPrice.create({
          mandiId: mandi._id,
          cropId: crop._id,
          variety,
          grade: rec.grade?.trim() || 'FAQ',
          modalPriceInr: modalPrice,
          minPriceInr: Number(rec.min_price) || modalPrice,
          maxPriceInr: Number(rec.max_price) || modalPrice,
          unit: 'quintal',
          observationDate: startOfDay,
          dataType: 'OFFICIAL_OGD',
          sourceName: 'Open Government Data (data.gov.in)',
          sourceUrl: `${OGD_BASE_URL}/${OGD_RESOURCE_ID}`,
          retrievedAt: new Date(),
        });
        synced++;
      }
    } catch (itemErr) {
      failed++;
    }
  }

  const durationMs = Date.now() - startTime;
  const syncStatus = failed === 0 ? 'SUCCESS' : synced > 0 ? 'PARTIAL' : 'FAILED';

  // Log in DataSyncLog
  try {
    await DataSyncLog.create({
      syncType: 'OGD_MANDI_PRICES',
      status: syncStatus,
      recordsFetched: recordsFetched.length,
      recordsInserted: synced,
      recordsUpdated: updated,
      recordsSkipped: skipped,
      recordsFailed: failed,
      state,
      sourceUrl: `${OGD_BASE_URL}/${OGD_RESOURCE_ID}`,
      startedAt: new Date(startTime),
      completedAt: new Date(),
      durationMs,
      triggeredBy,
      details: {
        recordsCount: recordsFetched.length,
      },
    });
  } catch (logErr) {
    console.error('Failed to write OGD sync log:', logErr);
  }

  return {
    synced,
    updated,
    skipped,
    failed,
    status: syncStatus,
    message: `Synchronized ${synced} new and updated ${updated} official mandi prices from data.gov.in.`,
    durationMs,
  };
}
