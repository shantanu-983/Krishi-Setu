import dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
import mongoose from 'mongoose';
import { Crop } from '../models/Crop';
import { administrativeService } from '../modules/location/administrative.service';

const ZAID_CROPS_DEFINITIONS = [
  {
    targetNames: ['Green Gram', 'Moong', 'Summer Moong'],
    primaryName: 'Green Gram',
    localName: 'Moong / Mung',
    category: 'PULSE' as const,
    seasons: ['ZAID', 'KHARIF'] as Array<'ZAID' | 'KHARIF' | 'RABI'>,
    conditions: {
      minTempC: 25,
      maxTempC: 40,
      minRainfallMm: 300,
      maxRainfallMm: 600,
      soilTypes: ['Sandy Loam', 'Loamy', 'Alluvial'],
      phMin: 6.0,
      phMax: 7.5,
      waterRequirement: 'LOW' as const,
      notes: 'Short duration (60-65 days) summer catch crop. High heat tolerance during vegetative phase; requires 3-4 light irrigations during Zaid.',
    },
    sourceReference: 'ICAR-IIPR Kanpur Summer Mungbean Bulletin 2023',
    conditionsVerified: true,
    ogdCommodityNames: ['Green Gram', 'Moong', 'MOONG', 'Mung'],
  },
  {
    targetNames: ['Black Gram', 'Urad', 'Summer Urad'],
    primaryName: 'Black Gram',
    localName: 'Urad / Mash',
    category: 'PULSE' as const,
    seasons: ['ZAID', 'KHARIF'] as Array<'ZAID' | 'KHARIF' | 'RABI'>,
    conditions: {
      minTempC: 25,
      maxTempC: 38,
      minRainfallMm: 350,
      maxRainfallMm: 650,
      soilTypes: ['Loamy', 'Sandy Loam', 'Alluvial', 'Black Cotton'],
      phMin: 6.5,
      phMax: 7.8,
      waterRequirement: 'LOW' as const,
      notes: 'Summer pulse maturing in 65-75 days. Responds well to light, frequent irrigation; avoids water stagnation.',
    },
    sourceReference: 'ICAR-IIPR Kanpur Summer Urdbean Technologies 2023',
    conditionsVerified: true,
    ogdCommodityNames: ['Black Gram', 'Urad', 'URAD', 'Mash'],
  },
  {
    targetNames: ['Cowpea', 'Lobia'],
    primaryName: 'Cowpea',
    localName: 'Lobia / Chauli',
    category: 'PULSE' as const,
    seasons: ['ZAID', 'KHARIF'] as Array<'ZAID' | 'KHARIF' | 'RABI'>,
    conditions: {
      minTempC: 24,
      maxTempC: 38,
      minRainfallMm: 400,
      maxRainfallMm: 750,
      soilTypes: ['Sandy Loam', 'Loamy', 'Alluvial', 'Red Laterite'],
      phMin: 5.5,
      phMax: 7.5,
      waterRequirement: 'LOW' as const,
      notes: 'Drought-tolerant leguminous crop suitable for warm summer season. Good green pod yield and soil nitrogen fixation.',
    },
    sourceReference: 'ICAR-IARI Vegetable Cowpea Production Guide 2022',
    conditionsVerified: true,
    ogdCommodityNames: ['Cowpea', 'Lobia', 'COWPEA', 'Chauli'],
  },
  {
    targetNames: ['Sesamum', 'Sesame', 'Til'],
    primaryName: 'Sesamum',
    localName: 'Til / Gingelly',
    category: 'OILSEED' as const,
    seasons: ['ZAID', 'KHARIF'] as Array<'ZAID' | 'KHARIF' | 'RABI'>,
    conditions: {
      minTempC: 25,
      maxTempC: 40,
      minRainfallMm: 300,
      maxRainfallMm: 600,
      soilTypes: ['Sandy Loam', 'Loamy', 'Alluvial'],
      phMin: 6.0,
      phMax: 7.5,
      waterRequirement: 'LOW' as const,
      notes: 'Heat and drought resilient summer oilseed. Sensitive to waterlogging; requires well-drained fertile loam.',
    },
    sourceReference: 'ICAR-IIOR Hyderabad Sesame Production Guidelines 2022',
    conditionsVerified: true,
    ogdCommodityNames: ['Sesamum', 'Sesame', 'Til', 'Gingelly'],
  },
  {
    targetNames: ['Cucumbar', 'Cucumber'],
    primaryName: 'Cucumbar',
    localName: 'Khira / Kakdi',
    category: 'VEGETABLE' as const,
    seasons: ['ZAID', 'KHARIF'] as Array<'ZAID' | 'KHARIF' | 'RABI'>,
    conditions: {
      minTempC: 22,
      maxTempC: 38,
      minRainfallMm: 300,
      maxRainfallMm: 800,
      soilTypes: ['Sandy Loam', 'Loamy', 'Alluvial'],
      phMin: 6.0,
      phMax: 7.5,
      waterRequirement: 'MEDIUM' as const,
      notes: 'Fast-growing cucurbit thriving in warm summer weather with regular moisture supply.',
    },
    sourceReference: 'ICAR-IIVR Varanasi Cucurbits Production Manual 2022',
    conditionsVerified: true,
    ogdCommodityNames: ['Cucumbar', 'Cucumber', 'Khira', 'Kakdi'],
  },
  {
    targetNames: ['Karbuja', 'Muskmelon', 'Kharbuja'],
    primaryName: 'Karbuja',
    localName: 'Kharbuja',
    category: 'FRUIT' as const,
    seasons: ['ZAID'] as Array<'ZAID' | 'KHARIF' | 'RABI'>,
    conditions: {
      minTempC: 24,
      maxTempC: 42,
      minRainfallMm: 200,
      maxRainfallMm: 500,
      soilTypes: ['Sandy', 'Sandy Loam', 'Alluvial'],
      phMin: 6.0,
      phMax: 7.5,
      waterRequirement: 'MEDIUM' as const,
      notes: 'High sunshine and dry heat during ripening promote sweetness (TSS). Grown widely in riverbeds and sandy loams.',
    },
    sourceReference: 'ICAR-CIAH Bikaner Arid Fruits Technical Bulletin 2023',
    conditionsVerified: true,
    ogdCommodityNames: ['Karbuja', 'Muskmelon', 'Kharbuja'],
  },
  {
    targetNames: ['Water Melon', 'Watermelon', 'Tarbooj'],
    primaryName: 'Water Melon',
    localName: 'Tarbooj',
    category: 'FRUIT' as const,
    seasons: ['ZAID'] as Array<'ZAID' | 'KHARIF' | 'RABI'>,
    conditions: {
      minTempC: 24,
      maxTempC: 40,
      minRainfallMm: 250,
      maxRainfallMm: 600,
      soilTypes: ['Sandy Loam', 'Sandy', 'Alluvial'],
      phMin: 6.0,
      phMax: 7.5,
      waterRequirement: 'MEDIUM' as const,
      notes: 'Warm long-season crop. Deep sandy loam river basins provide optimal soil temperature and moisture.',
    },
    sourceReference: 'ICAR-CIAH Bikaner Arid Fruits Technical Bulletin 2023',
    conditionsVerified: true,
    ogdCommodityNames: ['Water Melon', 'Watermelon', 'Tarbooj'],
  },
  {
    targetNames: ['Bottle gourd', 'Lauki'],
    primaryName: 'Bottle gourd',
    localName: 'Lauki / Ghiya',
    category: 'VEGETABLE' as const,
    seasons: ['ZAID', 'KHARIF'] as Array<'ZAID' | 'KHARIF' | 'RABI'>,
    conditions: {
      minTempC: 22,
      maxTempC: 38,
      minRainfallMm: 350,
      maxRainfallMm: 900,
      soilTypes: ['Sandy Loam', 'Loamy', 'Alluvial'],
      phMin: 6.0,
      phMax: 7.5,
      waterRequirement: 'MEDIUM' as const,
      notes: 'Prolific warm-season vegetable. Responds favorably to organic compost and balanced drip or furrow irrigation.',
    },
    sourceReference: 'ICAR-IIVR Varanasi Vegetable Production Guide 2023',
    conditionsVerified: true,
    ogdCommodityNames: ['Bottle gourd', 'Lauki', 'Ghiya'],
  },
  {
    targetNames: ['Bitter gourd', 'Karela'],
    primaryName: 'Bitter gourd',
    localName: 'Karela',
    category: 'VEGETABLE' as const,
    seasons: ['ZAID', 'KHARIF'] as Array<'ZAID' | 'KHARIF' | 'RABI'>,
    conditions: {
      minTempC: 22,
      maxTempC: 38,
      minRainfallMm: 350,
      maxRainfallMm: 900,
      soilTypes: ['Sandy Loam', 'Loamy', 'Alluvial'],
      phMin: 6.0,
      phMax: 7.2,
      waterRequirement: 'MEDIUM' as const,
      notes: 'Tolerates moderate summer heat. Requires well-aerated soil rich in organic matter to prevent root rot.',
    },
    sourceReference: 'ICAR-IIVR Varanasi Vegetable Production Guide 2023',
    conditionsVerified: true,
    ogdCommodityNames: ['Bitter gourd', 'Karela'],
  },
  {
    targetNames: ['Bhindi', 'Okra'],
    primaryName: 'Bhindi',
    localName: 'Okra / Ladyfinger',
    category: 'VEGETABLE' as const,
    seasons: ['ZAID', 'KHARIF'] as Array<'ZAID' | 'KHARIF' | 'RABI'>,
    conditions: {
      minTempC: 24,
      maxTempC: 38,
      minRainfallMm: 400,
      maxRainfallMm: 1000,
      soilTypes: ['Sandy Loam', 'Loamy', 'Alluvial', 'Clay'],
      phMin: 6.0,
      phMax: 7.8,
      waterRequirement: 'MEDIUM' as const,
      notes: 'High yielding in warm spring/summer. High fruit setting above 25°C under regular irrigation.',
    },
    sourceReference: 'ICAR-IIVR Varanasi Okra Production Guide 2022',
    conditionsVerified: true,
    ogdCommodityNames: ['Bhindi', 'Okra', 'Ladyfinger'],
  },
  {
    targetNames: ['Groundnut'],
    primaryName: 'Groundnut',
    localName: 'Mungfali',
    category: 'OILSEED' as const,
    seasons: ['ZAID', 'KHARIF'] as Array<'ZAID' | 'KHARIF' | 'RABI'>,
    conditions: {
      minTempC: 22,
      maxTempC: 35,
      minRainfallMm: 450,
      maxRainfallMm: 900,
      soilTypes: ['Sandy Loam', 'Loamy', 'Red Laterite', 'Alluvial'],
      phMin: 6.0,
      phMax: 7.5,
      waterRequirement: 'MEDIUM' as const,
      notes: 'Summer/Zaid groundnut yields higher than Kharif due to abundant sunshine and controlled irrigation during pegging.',
    },
    sourceReference: 'ICAR-DGR Junagadh Summer Groundnut Technologies 2022',
    conditionsVerified: true,
    ogdCommodityNames: ['Groundnut', 'Peanut', 'Mungfali'],
  },
  {
    targetNames: ['Maize'],
    primaryName: 'Maize',
    localName: 'Makka',
    category: 'CEREAL' as const,
    seasons: ['ZAID', 'KHARIF', 'RABI'] as Array<'ZAID' | 'KHARIF' | 'RABI'>,
    conditions: {
      minTempC: 20,
      maxTempC: 36,
      minRainfallMm: 450,
      maxRainfallMm: 900,
      soilTypes: ['Alluvial', 'Loamy', 'Sandy Loam'],
      phMin: 5.8,
      phMax: 7.5,
      waterRequirement: 'MEDIUM' as const,
      notes: 'Spring/Zaid maize with assured irrigation gives high cob yields; critical irrigation at tasseling and silking stages.',
    },
    sourceReference: 'ICAR-IIMR Ludhiana Spring Maize Cultivation Bulletin 2023',
    conditionsVerified: true,
    ogdCommodityNames: ['Maize', 'Makka', 'Corn'],
  },
];

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('MONGODB_URI is not set in environment.');
    process.exit(1);
  }

  await mongoose.connect(uri);
  console.log('Connected to MongoDB');

  // 1. Sync LGD Administrative Data
  console.log('Syncing authoritative LGD administrative divisions...');
  const lgdSync = await administrativeService.syncLgdData();
  console.log(`Synced LGD Divisions: ${lgdSync.states} States/UTs, ${lgdSync.districts} Districts, ${lgdSync.subDistricts} Sub-districts.`);

  // 2. Update/Insert Zaid Crops
  console.log('Updating Zaid crops with ICAR verified agronomic parameters...');
  let updatedCount = 0;
  let insertedCount = 0;

  for (const cropDef of ZAID_CROPS_DEFINITIONS) {
    // Check if any matching crop exists by name
    const existing = await Crop.findOne({
      $or: [
        { name: { $in: cropDef.targetNames } },
        { localName: { $regex: new RegExp(cropDef.primaryName, 'i') } },
      ],
    });

    if (existing) {
      existing.name = cropDef.primaryName;
      existing.localName = cropDef.localName;
      existing.category = cropDef.category;
      // Ensure 'ZAID' is in seasons without duplicates
      const seasonsSet = new Set([...existing.seasons, ...cropDef.seasons]);
      existing.seasons = Array.from(seasonsSet) as any;
      existing.conditions = {
        ...existing.conditions,
        ...cropDef.conditions,
      };
      existing.sourceReference = cropDef.sourceReference;
      existing.conditionsVerified = cropDef.conditionsVerified;
      existing.ogdCommodityNames = cropDef.ogdCommodityNames;
      existing.isActive = true;
      await existing.save();
      updatedCount++;
      console.log(`Updated crop: ${existing.name} (seasons: [${existing.seasons.join(', ')}])`);
    } else {
      await Crop.create({
        name: cropDef.primaryName,
        localName: cropDef.localName,
        category: cropDef.category,
        seasons: cropDef.seasons,
        conditions: cropDef.conditions,
        sourceReference: cropDef.sourceReference,
        conditionsVerified: cropDef.conditionsVerified,
        ogdCommodityNames: cropDef.ogdCommodityNames,
        isActive: true,
      });
      insertedCount++;
      console.log(`Inserted new crop: ${cropDef.primaryName} (seasons: [${cropDef.seasons.join(', ')}])`);
    }
  }

  // Also check if Moong exists separately from Green Gram, update its seasons too if present
  const moong = await Crop.findOne({ name: 'Moong' });
  if (moong) {
    const seasonsSet = new Set([...moong.seasons, 'ZAID']);
    moong.seasons = Array.from(seasonsSet) as any;
    await moong.save();
    console.log(`Ensured Moong has ZAID in seasons.`);
  }

  // Check total Zaid crops now in database
  const totalZaid = await Crop.countDocuments({ seasons: 'ZAID', isActive: true });
  console.log(`Done! Total active ZAID crops in database: ${totalZaid} (updated: ${updatedCount}, inserted: ${insertedCount})`);

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
