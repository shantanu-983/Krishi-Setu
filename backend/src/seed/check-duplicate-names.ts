import fs from 'fs';
import path from 'path';
import { parseCsvLine } from '../modules/mandi/csv-import.service';

const csvPath = fs.existsSync(path.resolve(__dirname, 'all-india-mandi-prices.csv'))
  ? path.resolve(__dirname, 'all-india-mandi-prices.csv')
  : path.resolve(__dirname, '../../src/seed/all-india-mandi-prices.csv');

const content = fs.readFileSync(csvPath, 'utf8');
const lines = content.split(/\r?\n/).filter(l => l.trim().length > 0);
const header = parseCsvLine(lines[0]);
const marketIdx = header.findIndex(h => /market/i.test(h));
const districtIdx = header.findIndex(h => /district/i.test(h));
const stateIdx = header.findIndex(h => /state/i.test(h));

const stateMarketToDistricts = new Map<string, Set<string>>();

for (let i = 1; i < lines.length; i++) {
  const cols = parseCsvLine(lines[i]);
  const m = cols[marketIdx]?.trim();
  const d = cols[districtIdx]?.trim();
  const s = cols[stateIdx]?.trim();
  if (m && d && s) {
    const key = `${s.toLowerCase()}__${m.toLowerCase()}`;
    if (!stateMarketToDistricts.has(key)) {
      stateMarketToDistricts.set(key, new Set());
    }
    stateMarketToDistricts.get(key)!.add(d);
  }
}

console.log('Markets that appear in more than 1 district within the same state:');
let count = 0;
for (const [key, dists] of stateMarketToDistricts.entries()) {
  if (dists.size > 1) {
    count++;
    console.log(`  - ${key} -> Districts: ${Array.from(dists).join(', ')}`);
  }
}
console.log(`Total state-market pairs with multiple districts: ${count}`);
