/**
 * Krishi Setu — All-India Mandi CSV Dry-Run & Ingestion Audit Tool
 *
 * Performs:
 * 1. Column and Row Count Verification
 * 2. Dry-run Parsing & Schema Validation
 * 3. Normalization checks (dates, commodity names, variety, grade)
 * 4. Geolocation analysis (unique states, districts, markets)
 * 5. Price anomaly detection (modal <= 0, min > max, min > modal, etc.)
 */

import fs from 'fs';
import path from 'path';
import { parseCsvLine, normalizeDate, csvPriceRowSchema } from '../modules/mandi/csv-import.service';

const csvPath = fs.existsSync(path.resolve(__dirname, 'all-india-mandi-prices.csv'))
  ? path.resolve(__dirname, 'all-india-mandi-prices.csv')
  : path.resolve(__dirname, '../../src/seed/all-india-mandi-prices.csv');

export interface DryRunStats {
  filePath: string;
  fileSizeBytes: number;
  totalLines: number;
  headerColumns: string[];
  totalDataRows: number;
  validRows: number;
  invalidRows: number;
  uniqueStates: Set<string>;
  uniqueDistricts: Set<string>;
  uniqueMarkets: Set<string>;
  uniqueCommodities: Set<string>;
  priceDateRange: { earliest: string; latest: string };
  priceAnomalies: {
    minGreaterThanMax: number;
    modalOutOfRange: number;
    zeroOrNegativeModal: number;
  };
  validationErrors: Array<{ line: number; error: string; raw: string }>;
}

export function performDryRun(filePath: string): DryRunStats {
  const fileSizeBytes = fs.statSync(filePath).size;
  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.split(/\r?\n/).filter((l: string) => l.trim().length > 0);

  if (lines.length < 2) {
    throw new Error('CSV file has insufficient lines');
  }

  const header = parseCsvLine(lines[0]);
  const headerLower = header.map((h) => h.toLowerCase().replace(/[^a-z0-9_]/g, '_'));

  const colIndex = {
    state: headerLower.findIndex((h) => h.includes('state')),
    district: headerLower.findIndex((h) => h.includes('district')),
    market: headerLower.findIndex((h) => h.includes('market') || h.includes('mandi')),
    commodity: headerLower.findIndex((h) => h.includes('commodity') || h.includes('crop')),
    variety: headerLower.findIndex((h) => h.includes('variety')),
    grade: headerLower.findIndex((h) => h.includes('grade')),
    arrival_date: headerLower.findIndex((h) => h.includes('arrival') || h.includes('date')),
    min_price: headerLower.findIndex((h) => h.includes('min')),
    max_price: headerLower.findIndex((h) => h.includes('max')),
    modal_price: headerLower.findIndex((h) => h.includes('modal')),
  };

  const stats: DryRunStats = {
    filePath,
    fileSizeBytes,
    totalLines: lines.length,
    headerColumns: header,
    totalDataRows: lines.length - 1,
    validRows: 0,
    invalidRows: 0,
    uniqueStates: new Set(),
    uniqueDistricts: new Set(),
    uniqueMarkets: new Set(),
    uniqueCommodities: new Set(),
    priceDateRange: { earliest: '', latest: '' },
    priceAnomalies: {
      minGreaterThanMax: 0,
      modalOutOfRange: 0,
      zeroOrNegativeModal: 0,
    },
    validationErrors: [],
  };

  let earliestTime = Infinity;
  let latestTime = -Infinity;

  for (let i = 1; i < lines.length; i++) {
    const rawLine = lines[i];
    const cols = parseCsvLine(rawLine);

    if (cols.length < 5) {
      stats.invalidRows++;
      if (stats.validationErrors.length < 25) {
        stats.validationErrors.push({
          line: i + 1,
          error: `Insufficient columns (${cols.length})`,
          raw: rawLine,
        });
      }
      continue;
    }

    const state = colIndex.state !== -1 ? cols[colIndex.state] : 'Unknown';
    const district = colIndex.district !== -1 ? cols[colIndex.district] : 'Unknown';
    const market = colIndex.market !== -1 ? cols[colIndex.market] : '';
    const commodity = colIndex.commodity !== -1 ? cols[colIndex.commodity] : '';
    const variety = colIndex.variety !== -1 ? cols[colIndex.variety] : 'Common';
    const grade = colIndex.grade !== -1 ? cols[colIndex.grade] : 'FAQ';
    const arrivalDateStr = colIndex.arrival_date !== -1 ? cols[colIndex.arrival_date] : '';
    const minPriceRaw = colIndex.min_price !== -1 ? cols[colIndex.min_price] : cols[colIndex.modal_price];
    const maxPriceRaw = colIndex.max_price !== -1 ? cols[colIndex.max_price] : cols[colIndex.modal_price];
    const modalPriceRaw = colIndex.modal_price !== -1 ? cols[colIndex.modal_price] : '';

    const validation = csvPriceRowSchema.safeParse({
      state,
      district,
      market,
      commodity,
      variety,
      grade,
      arrival_date: arrivalDateStr,
      min_price: minPriceRaw,
      max_price: maxPriceRaw,
      modal_price: modalPriceRaw,
    });

    if (!validation.success) {
      stats.invalidRows++;
      if (stats.validationErrors.length < 25) {
        stats.validationErrors.push({
          line: i + 1,
          error: validation.error.issues.map((iss) => `${iss.path.join('.')}: ${iss.message}`).join('; '),
          raw: rawLine,
        });
      }
      continue;
    }

    const data = validation.data;
    stats.validRows++;

    if (data.state) stats.uniqueStates.add(data.state.trim());
    if (data.district) stats.uniqueDistricts.add(`${data.district.trim()}, ${data.state.trim()}`);
    if (data.market) stats.uniqueMarkets.add(`${data.market.trim()} (${data.district.trim()}, ${data.state.trim()})`);
    if (data.commodity) stats.uniqueCommodities.add(data.commodity.trim());

    // Price anomaly checks
    if (data.min_price > data.max_price) {
      stats.priceAnomalies.minGreaterThanMax++;
    }
    if (data.modal_price < data.min_price || data.modal_price > data.max_price) {
      stats.priceAnomalies.modalOutOfRange++;
    }
    if (data.modal_price <= 0) {
      stats.priceAnomalies.zeroOrNegativeModal++;
    }

    // Date range
    const d = normalizeDate(data.arrival_date);
    if (d) {
      const t = d.getTime();
      if (t < earliestTime) {
        earliestTime = t;
        stats.priceDateRange.earliest = d.toISOString().slice(0, 10);
      }
      if (t > latestTime) {
        latestTime = t;
        stats.priceDateRange.latest = d.toISOString().slice(0, 10);
      }
    }
  }

  return stats;
}

if (require.main === module) {
  console.log(`Starting CSV Dry-Run Audit on: ${csvPath}`);
  const stats = performDryRun(csvPath);

  console.log(`\n================== DRY-RUN AUDIT RESULTS ==================`);
  console.log(` File Path:                 ${stats.filePath}`);
  console.log(` File Size:                 ${(stats.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB (${stats.fileSizeBytes} bytes)`);
  console.log(` Total Lines in File:       ${stats.totalLines}`);
  console.log(` Header Columns (${stats.headerColumns.length}):      ${stats.headerColumns.join(', ')}`);
  console.log(` Total Data Rows:           ${stats.totalDataRows}`);
  console.log(` Valid Data Rows:           ${stats.validRows} (${((stats.validRows / stats.totalDataRows) * 100).toFixed(2)}%)`);
  console.log(` Invalid Data Rows:         ${stats.invalidRows}`);
  console.log(` Unique States Covered:     ${stats.uniqueStates.size}`);
  console.log(` Unique Districts Covered:  ${stats.uniqueDistricts.size}`);
  console.log(` Unique Mandis Covered:     ${stats.uniqueMarkets.size}`);
  console.log(` Unique Commodities:        ${stats.uniqueCommodities.size}`);
  console.log(` Price Observation Dates:   ${stats.priceDateRange.earliest} to ${stats.priceDateRange.latest}`);
  console.log(` Anomalies - Min > Max:     ${stats.priceAnomalies.minGreaterThanMax}`);
  console.log(` Anomalies - Modal Outside: ${stats.priceAnomalies.modalOutOfRange}`);
  console.log(` Anomalies - Modal <= 0:    ${stats.priceAnomalies.zeroOrNegativeModal}`);
  console.log(`===========================================================\n`);

  if (stats.validationErrors.length > 0) {
    console.log(`Sample Validation Errors (${stats.validationErrors.length}):`);
    stats.validationErrors.forEach((e) => {
      console.log(`  Line ${e.line}: ${e.error}`);
    });
  } else {
    console.log(`✓ 100% of rows passed Zod schema validation without a single error.`);
  }

  // Print list of states
  console.log(`\nStates Represented (${stats.uniqueStates.size}):`);
  const sortedStates = Array.from(stats.uniqueStates).sort();
  console.log(sortedStates.join(', '));
}
