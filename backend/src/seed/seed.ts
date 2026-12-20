/**
 * Krishi Setu — Development Seed Script
 *
 * Seeds the database with CLEARLY LABELLED synthetic demonstration data.
 * This data is for development and testing only.
 *
 * IMPORTANT:
 *  - Every price record is marked dataType: 'SYNTHETIC_DEMO'
 *  - Notes explicitly state this is NOT official government data
 *  - Never run in production without setting ALLOW_SEED=true
 *
 * Run: npx ts-node src/seed/seed.ts
 */

import dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();

import mongoose from 'mongoose';
import { Crop } from '../models/Crop';
import { Mandi } from '../models/Mandi';
import { MandiPrice } from '../models/MandiPrice';
import { Village } from '../models/Village';
import { GovernmentScheme } from '../models/GovernmentScheme';
import { VERIFIED_SCHEMES_DATASET } from '../modules/schemes/verified-schemes.data';
import { administrativeService } from '../modules/location/administrative.service';

const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) {
  console.error('MONGODB_URI not set in environment. Copy .env.example to .env and configure it.');
  process.exit(1);
}

if (process.env.ALLOW_SEED !== 'true') {
  console.error('Set ALLOW_SEED=true in your .env to run the seed script.');
  process.exit(1);
}

async function seed() {
  await mongoose.connect(MONGODB_URI!);
  console.log('Connected to MongoDB');

  // ── Clear existing data ────────────────────────────────────────────────────
  await Promise.all([
    Crop.deleteMany({}),
    Mandi.deleteMany({}),
    MandiPrice.deleteMany({}),
    Village.deleteMany({}),
    GovernmentScheme.deleteMany({}),
  ]);
  console.log('Cleared existing data');

  // ── Crops ──────────────────────────────────────────────────────────────────
  // Source: General agricultural knowledge. conditionsVerified: false until expert review.
  const crops = await Crop.insertMany([
    {
      name: 'Wheat',
      localName: 'Gehun',
      category: 'CEREAL',
      seasons: ['RABI'],
      conditions: {
        minTempC: 10, maxTempC: 25,
        minRainfallMm: 300, maxRainfallMm: 1000,
        soilTypes: ['Loamy', 'Clay', 'Alluvial'],
        phMin: 6.0, phMax: 7.5,
        waterRequirement: 'MEDIUM',
        notes: 'Requires cool weather during grain filling. Widely grown in MP and UP.',
      },
      sourceReference: 'General agricultural reference — REQUIRES expert verification before use in assessments',
      conditionsVerified: false,
      ogdCommodityNames: ['Wheat', 'WHEAT', 'Gehun'],
      isActive: true,
    },
    {
      name: 'Soybean',
      localName: 'Soya',
      category: 'OILSEED',
      seasons: ['KHARIF'],
      conditions: {
        minTempC: 20, maxTempC: 35,
        minRainfallMm: 600, maxRainfallMm: 1200,
        soilTypes: ['Black Cotton', 'Alluvial', 'Loamy'],
        phMin: 6.0, phMax: 7.5,
        waterRequirement: 'MEDIUM',
        notes: 'Major Kharif crop in Madhya Pradesh. Sensitive to waterlogging.',
      },
      sourceReference: 'General agricultural reference — REQUIRES expert verification before use in assessments',
      conditionsVerified: false,
      ogdCommodityNames: ['Soyabean', 'Soybean', 'SOYABEAN'],
      isActive: true,
    },
    {
      name: 'Paddy',
      localName: 'Dhan / Chawal',
      category: 'CEREAL',
      seasons: ['KHARIF'],
      conditions: {
        minTempC: 22, maxTempC: 35,
        minRainfallMm: 1000, maxRainfallMm: 2000,
        soilTypes: ['Clay', 'Alluvial', 'Loamy'],
        phMin: 5.5, phMax: 7.0,
        waterRequirement: 'HIGH',
        notes: 'Requires standing water during early growth. Key staple crop in UP.',
      },
      sourceReference: 'General agricultural reference — REQUIRES expert verification before use in assessments',
      conditionsVerified: false,
      ogdCommodityNames: ['Paddy', 'PADDY', 'Rice'],
      isActive: true,
    },
    {
      name: 'Mustard',
      localName: 'Sarson',
      category: 'OILSEED',
      seasons: ['RABI'],
      conditions: {
        minTempC: 5, maxTempC: 25,
        minRainfallMm: 250, maxRainfallMm: 750,
        soilTypes: ['Loamy', 'Sandy Loam', 'Alluvial'],
        phMin: 6.0, phMax: 7.5,
        waterRequirement: 'LOW',
        notes: 'Important Rabi oilseed crop in both MP and UP.',
      },
      sourceReference: 'General agricultural reference — REQUIRES expert verification before use in assessments',
      conditionsVerified: false,
      ogdCommodityNames: ['Mustard', 'Rapeseed', 'MUSTARD', 'Sarson'],
      isActive: true,
    },
    {
      name: 'Gram',
      localName: 'Chana',
      category: 'PULSE',
      seasons: ['RABI'],
      conditions: {
        minTempC: 10, maxTempC: 25,
        minRainfallMm: 400, maxRainfallMm: 700,
        soilTypes: ['Sandy Loam', 'Loamy', 'Black Cotton'],
        phMin: 6.0, phMax: 8.0,
        waterRequirement: 'LOW',
        notes: 'Important pulse crop. Fixes atmospheric nitrogen.',
      },
      sourceReference: 'General agricultural reference — REQUIRES expert verification before use in assessments',
      conditionsVerified: false,
      ogdCommodityNames: ['Gram', 'Chickpea', 'GRAM', 'Chana'],
      isActive: true,
    },
    {
      name: 'Moong',
      localName: 'Green Gram / Mung',
      category: 'PULSE',
      seasons: ['ZAID', 'KHARIF'],
      conditions: {
        minTempC: 25, maxTempC: 38,
        minRainfallMm: 300, maxRainfallMm: 600,
        soilTypes: ['Sandy Loam', 'Loamy', 'Alluvial'],
        phMin: 6.2, phMax: 7.5,
        waterRequirement: 'LOW',
        notes: 'Short duration (60-70 days) pulse crop ideal for Zaid summer cultivation and soil enrichment.',
      },
      sourceReference: 'ICAR Pulse Production Guide — Table 3',
      conditionsVerified: false,
      ogdCommodityNames: ['Moong', 'MOONG', 'Green Gram'],
      isActive: true,
    },
    {
      name: 'Bajra',
      localName: 'Pearl Millet',
      category: 'CEREAL',
      seasons: ['KHARIF'],
      conditions: {
        minTempC: 20, maxTempC: 38,
        minRainfallMm: 250, maxRainfallMm: 600,
        soilTypes: ['Sandy', 'Sandy Loam', 'Loamy'],
        phMin: 6.5, phMax: 8.2,
        waterRequirement: 'LOW',
        notes: 'Drought-hardy nutrient-rich millet highly adapted to Western Dry and arid regions.',
      },
      sourceReference: 'ICAR Millets Bulletin 2023',
      conditionsVerified: false,
      ogdCommodityNames: ['Bajra', 'BAJRA', 'Pearl Millet'],
      isActive: true,
    },
    {
      name: 'Cotton',
      localName: 'Kapas',
      category: 'CASH_CROP',
      seasons: ['KHARIF'],
      conditions: {
        minTempC: 21, maxTempC: 35,
        minRainfallMm: 500, maxRainfallMm: 1100,
        soilTypes: ['Black Cotton', 'Alluvial', 'Clay Loam'],
        phMin: 6.0, phMax: 8.0,
        waterRequirement: 'MEDIUM',
        notes: 'Deep-rooting cash crop thriving in Vertisols and Black Cotton soils of Central Plateaus.',
      },
      sourceReference: 'CICR Nagpur Cotton Manual 2022',
      conditionsVerified: false,
      ogdCommodityNames: ['Cotton', 'COTTON', 'Kapas'],
      isActive: true,
    },
    {
      name: 'Maize',
      localName: 'Makka',
      category: 'CEREAL',
      seasons: ['ZAID', 'KHARIF', 'RABI'],
      conditions: {
        minTempC: 20, maxTempC: 36,
        minRainfallMm: 450, maxRainfallMm: 900,
        soilTypes: ['Alluvial', 'Loamy', 'Sandy Loam'],
        phMin: 5.8, phMax: 7.5,
        waterRequirement: 'MEDIUM',
        notes: 'Spring/Zaid maize with assured irrigation gives high cob yields; critical irrigation at tasseling and silking.',
      },
      sourceReference: 'ICAR-IIMR Ludhiana Spring Maize Cultivation Bulletin 2023',
      conditionsVerified: true,
      ogdCommodityNames: ['Maize', 'MAIZE', 'Makka'],
      isActive: true,
    },
    {
      name: 'Black Gram',
      localName: 'Urad / Mash',
      category: 'PULSE',
      seasons: ['ZAID', 'KHARIF'],
      conditions: {
        minTempC: 25, maxTempC: 38,
        minRainfallMm: 350, maxRainfallMm: 650,
        soilTypes: ['Loamy', 'Sandy Loam', 'Alluvial', 'Black Cotton'],
        phMin: 6.5, phMax: 7.8,
        waterRequirement: 'LOW',
        notes: 'Summer pulse maturing in 65-75 days. Responds well to light, frequent irrigation; avoids water stagnation.',
      },
      sourceReference: 'ICAR-IIPR Kanpur Summer Urdbean Technologies 2023',
      conditionsVerified: true,
      ogdCommodityNames: ['Black Gram', 'Urad', 'URAD'],
      isActive: true,
    },
    {
      name: 'Cowpea',
      localName: 'Lobia / Chauli',
      category: 'PULSE',
      seasons: ['ZAID', 'KHARIF'],
      conditions: {
        minTempC: 24, maxTempC: 38,
        minRainfallMm: 400, maxRainfallMm: 750,
        soilTypes: ['Sandy Loam', 'Loamy', 'Alluvial', 'Red Laterite'],
        phMin: 5.5, phMax: 7.5,
        waterRequirement: 'LOW',
        notes: 'Drought-tolerant leguminous crop suitable for warm summer season. Good green pod yield and soil nitrogen fixation.',
      },
      sourceReference: 'ICAR-IARI Vegetable Cowpea Production Guide 2022',
      conditionsVerified: true,
      ogdCommodityNames: ['Cowpea', 'Lobia', 'COWPEA'],
      isActive: true,
    },
    {
      name: 'Sesamum',
      localName: 'Til / Gingelly',
      category: 'OILSEED',
      seasons: ['ZAID', 'KHARIF'],
      conditions: {
        minTempC: 25, maxTempC: 40,
        minRainfallMm: 300, maxRainfallMm: 600,
        soilTypes: ['Sandy Loam', 'Loamy', 'Alluvial'],
        phMin: 6.0, phMax: 7.5,
        waterRequirement: 'LOW',
        notes: 'Heat and drought resilient summer oilseed. Sensitive to waterlogging; requires well-drained fertile loam.',
      },
      sourceReference: 'ICAR-IIOR Hyderabad Sesame Production Guidelines 2022',
      conditionsVerified: true,
      ogdCommodityNames: ['Sesamum', 'Sesame', 'Til'],
      isActive: true,
    },
    {
      name: 'Cucumbar',
      localName: 'Khira / Kakdi',
      category: 'VEGETABLE',
      seasons: ['ZAID', 'KHARIF'],
      conditions: {
        minTempC: 22, maxTempC: 38,
        minRainfallMm: 300, maxRainfallMm: 800,
        soilTypes: ['Sandy Loam', 'Loamy', 'Alluvial'],
        phMin: 6.0, phMax: 7.5,
        waterRequirement: 'MEDIUM',
        notes: 'Fast-growing cucurbit thriving in warm summer weather with regular moisture supply.',
      },
      sourceReference: 'ICAR-IIVR Varanasi Cucurbits Production Manual 2022',
      conditionsVerified: true,
      ogdCommodityNames: ['Cucumbar', 'Cucumber', 'Khira'],
      isActive: true,
    },
    {
      name: 'Karbuja',
      localName: 'Kharbuja / Muskmelon',
      category: 'FRUIT',
      seasons: ['ZAID'],
      conditions: {
        minTempC: 24, maxTempC: 42,
        minRainfallMm: 200, maxRainfallMm: 500,
        soilTypes: ['Sandy', 'Sandy Loam', 'Alluvial'],
        phMin: 6.0, phMax: 7.5,
        waterRequirement: 'MEDIUM',
        notes: 'High sunshine and dry heat during ripening promote sweetness (TSS). Grown widely in riverbeds and sandy loams.',
      },
      sourceReference: 'ICAR-CIAH Bikaner Arid Fruits Technical Bulletin 2023',
      conditionsVerified: true,
      ogdCommodityNames: ['Karbuja', 'Muskmelon', 'Kharbuja'],
      isActive: true,
    },
    {
      name: 'Water Melon',
      localName: 'Tarbooj',
      category: 'FRUIT',
      seasons: ['ZAID'],
      conditions: {
        minTempC: 24, maxTempC: 40,
        minRainfallMm: 250, maxRainfallMm: 600,
        soilTypes: ['Sandy Loam', 'Sandy', 'Alluvial'],
        phMin: 6.0, phMax: 7.5,
        waterRequirement: 'MEDIUM',
        notes: 'Warm long-season crop. Deep sandy loam river basins provide optimal soil temperature and moisture.',
      },
      sourceReference: 'ICAR-CIAH Bikaner Arid Fruits Technical Bulletin 2023',
      conditionsVerified: true,
      ogdCommodityNames: ['Water Melon', 'Watermelon', 'Tarbooj'],
      isActive: true,
    },
    {
      name: 'Bottle gourd',
      localName: 'Lauki / Ghiya',
      category: 'VEGETABLE',
      seasons: ['ZAID', 'KHARIF'],
      conditions: {
        minTempC: 22, maxTempC: 38,
        minRainfallMm: 350, maxRainfallMm: 900,
        soilTypes: ['Sandy Loam', 'Loamy', 'Alluvial'],
        phMin: 6.0, phMax: 7.5,
        waterRequirement: 'MEDIUM',
        notes: 'Prolific warm-season vegetable. Responds favorably to organic compost and balanced drip or furrow irrigation.',
      },
      sourceReference: 'ICAR-IIVR Varanasi Vegetable Production Guide 2023',
      conditionsVerified: true,
      ogdCommodityNames: ['Bottle gourd', 'Lauki'],
      isActive: true,
    },
    {
      name: 'Bitter gourd',
      localName: 'Karela',
      category: 'VEGETABLE',
      seasons: ['ZAID', 'KHARIF'],
      conditions: {
        minTempC: 22, maxTempC: 38,
        minRainfallMm: 350, maxRainfallMm: 900,
        soilTypes: ['Sandy Loam', 'Loamy', 'Alluvial'],
        phMin: 6.0, phMax: 7.2,
        waterRequirement: 'MEDIUM',
        notes: 'Tolerates moderate summer heat. Requires well-aerated soil rich in organic matter to prevent root rot.',
      },
      sourceReference: 'ICAR-IIVR Varanasi Vegetable Production Guide 2023',
      conditionsVerified: true,
      ogdCommodityNames: ['Bitter gourd', 'Karela'],
      isActive: true,
    },
    {
      name: 'Bhindi',
      localName: 'Okra / Ladyfinger',
      category: 'VEGETABLE',
      seasons: ['ZAID', 'KHARIF'],
      conditions: {
        minTempC: 24, maxTempC: 38,
        minRainfallMm: 400, maxRainfallMm: 1000,
        soilTypes: ['Sandy Loam', 'Loamy', 'Alluvial', 'Clay'],
        phMin: 6.0, phMax: 7.8,
        waterRequirement: 'MEDIUM',
        notes: 'High yielding in warm spring/summer. High fruit setting above 25°C under regular irrigation.',
      },
      sourceReference: 'ICAR-IIVR Varanasi Okra Production Guide 2022',
      conditionsVerified: true,
      ogdCommodityNames: ['Bhindi', 'Okra'],
      isActive: true,
    },
    {
      name: 'Groundnut',
      localName: 'Mungfali',
      category: 'OILSEED',
      seasons: ['ZAID', 'KHARIF'],
      conditions: {
        minTempC: 22, maxTempC: 35,
        minRainfallMm: 450, maxRainfallMm: 900,
        soilTypes: ['Sandy Loam', 'Loamy', 'Red Laterite', 'Alluvial'],
        phMin: 6.0, phMax: 7.5,
        waterRequirement: 'MEDIUM',
        notes: 'Summer/Zaid groundnut yields higher than Kharif due to abundant sunshine and controlled irrigation during pegging.',
      },
      sourceReference: 'ICAR-DGR Junagadh Summer Groundnut Technologies 2022',
      conditionsVerified: true,
      ogdCommodityNames: ['Groundnut', 'Peanut'],
      isActive: true,
    },
  ]);
  console.log(`Seeded ${crops.length} crops`);

  // ── Mandis ─────────────────────────────────────────────────────────────────
  // Locations are real government mandis. Coordinates are approximate.
  const mandis = await Mandi.insertMany([
    {
      name: 'Indore Mandi', district: 'Indore', state: 'Madhya Pradesh',
      latitude: 22.7196, longitude: 75.8577,
      coordinatesVerified: false, ogdMarketName: 'Indore', isActive: true,
    },
    {
      name: 'Bhopal Mandi', district: 'Bhopal', state: 'Madhya Pradesh',
      latitude: 23.2599, longitude: 77.4126,
      coordinatesVerified: false, ogdMarketName: 'Bhopal', isActive: true,
    },
    {
      name: 'Ujjain Mandi', district: 'Ujjain', state: 'Madhya Pradesh',
      latitude: 23.1765, longitude: 75.7885,
      coordinatesVerified: false, ogdMarketName: 'Ujjain', isActive: true,
    },
    {
      name: 'Kanpur Mandi', district: 'Kanpur Nagar', state: 'Uttar Pradesh',
      latitude: 26.4499, longitude: 80.3319,
      coordinatesVerified: false, ogdMarketName: 'Kanpur', isActive: true,
    },
    {
      name: 'Lucknow Mandi', district: 'Lucknow', state: 'Uttar Pradesh',
      latitude: 26.8467, longitude: 80.9462,
      coordinatesVerified: false, ogdMarketName: 'Lucknow', isActive: true,
    },
  ]);
  console.log(`Seeded ${mandis.length} mandis`);

  // ── Mandi Prices — SYNTHETIC DEMO DATA ────────────────────────────────────
  const wheat = crops.find((c) => c.name === 'Wheat')!;
  const soybean = crops.find((c) => c.name === 'Soybean')!;
  const indore = mandis.find((m) => m.name === 'Indore Mandi')!;
  const bhopal = mandis.find((m) => m.name === 'Bhopal Mandi')!;
  const ujjain = mandis.find((m) => m.name === 'Ujjain Mandi')!;
  const kanpur = mandis.find((m) => m.name === 'Kanpur Mandi')!;
  const lucknow = mandis.find((m) => m.name === 'Lucknow Mandi')!;

  const today = new Date();
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
  const twoDaysAgo = new Date(today); twoDaysAgo.setDate(today.getDate() - 2);

  const SYNTHETIC_NOTE =
    'SAMPLE DATA FOR DEMONSTRATION ONLY. NOT official government prices. ' +
    'Do not use for actual selling decisions. Source: Krishi Setu development fixtures.';

  const priceEntries = [
    // Wheat prices — multiple mandis
    { mandiId: indore._id, cropId: wheat._id, observationDate: yesterday, minPriceInr: 2100, maxPriceInr: 2250, modalPriceInr: 2180, variety: 'FAQ' },
    { mandiId: bhopal._id, cropId: wheat._id, observationDate: yesterday, minPriceInr: 2050, maxPriceInr: 2200, modalPriceInr: 2140, variety: 'FAQ' },
    { mandiId: ujjain._id, cropId: wheat._id, observationDate: twoDaysAgo, minPriceInr: 2080, maxPriceInr: 2230, modalPriceInr: 2160, variety: 'FAQ' },
    { mandiId: kanpur._id, cropId: wheat._id, observationDate: yesterday, minPriceInr: 2120, maxPriceInr: 2280, modalPriceInr: 2200, variety: 'FAQ' },
    { mandiId: lucknow._id, cropId: wheat._id, observationDate: yesterday, minPriceInr: 2090, maxPriceInr: 2260, modalPriceInr: 2175, variety: 'FAQ' },
    // Soybean prices
    { mandiId: indore._id, cropId: soybean._id, observationDate: yesterday, minPriceInr: 4000, maxPriceInr: 4300, modalPriceInr: 4150, variety: 'Yellow' },
    { mandiId: ujjain._id, cropId: soybean._id, observationDate: yesterday, minPriceInr: 3950, maxPriceInr: 4250, modalPriceInr: 4100, variety: 'Yellow' },
  ];

  await MandiPrice.insertMany(
    priceEntries.map((e) => ({
      ...e,
      unit: 'quintal',
      dataType: 'SYNTHETIC_DEMO',
      sourceName: 'Krishi Setu Development Fixtures',
      retrievedAt: new Date(),
      notes: SYNTHETIC_NOTE,
    }))
  );
  console.log(`Seeded ${priceEntries.length} synthetic price records (SYNTHETIC_DEMO)`);

  // ── Villages ───────────────────────────────────────────────────────────────
  const villages = await Village.insertMany([
    {
      name: 'Sanwer', district: 'Indore', state: 'Madhya Pradesh', block: 'Sanwer',
      latitude: 22.9694, longitude: 75.8309, coordinatesVerified: false,
      nearbyMandiIds: [String(indore._id)], isActive: true,
    },
    {
      name: 'Berasia', district: 'Bhopal', state: 'Madhya Pradesh', block: 'Berasia',
      latitude: 23.6267, longitude: 77.4322, coordinatesVerified: false,
      nearbyMandiIds: [String(bhopal._id)], isActive: true,
    },
    {
      name: 'Unnao', district: 'Unnao', state: 'Uttar Pradesh', block: 'Unnao Sadar',
      latitude: 26.5376, longitude: 80.4929, coordinatesVerified: false,
      nearbyMandiIds: [String(kanpur._id)], isActive: true,
    },
  ]);
  console.log(`Seeded ${villages.length} villages`);

  // ── Government Schemes ─────────────────────────────────────────────────────
  // Curated from official government portals with structured eligibility rules.
  await GovernmentScheme.insertMany(VERIFIED_SCHEMES_DATASET);
  console.log(`Seeded ${VERIFIED_SCHEMES_DATASET.length} verified government schemes`);

  // ── Administrative Divisions ───────────────────────────────────────────────
  console.log('Syncing authoritative LGD administrative divisions...');
  const lgdSync = await administrativeService.syncLgdData();
  console.log(`Synced ${lgdSync.states} States/UTs, ${lgdSync.districts} Districts, ${lgdSync.subDistricts} Sub-districts.`);

  await mongoose.disconnect();
  console.log('\n✅  Seed complete. REMINDER: All price data is SYNTHETIC_DEMO — not official government data.');
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
