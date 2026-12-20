/**
 * Krishi Yantra Catalogue Visual Metadata Helper
 *
 * Yeh helper database mein maujood sabhi 10 machinery categories aur 24+ reference
 * machines ke liye representative photograph path (`/yantra-machines/*.jpg`) aur
 * matching category/machine `iconKey` provide karta hai.
 * Future mein admin dwara nayi machine add ki jaane par keyword matching aur category-level
 * visual fallback automatically milta hai.
 */
import { MachineryCategoryCode } from '../../models/MachineryCategory';

export interface YantraVisualMeta {
  iconKey: string;
  categoryIconKey: string;
  representativeImageUrl: string;
}

// Sabhi 10 standardized categories ke default icon aur fallback representative photo
export const CATEGORY_VISUAL_META: Record<MachineryCategoryCode, YantraVisualMeta> = {
  TRACTOR_VEHICLE: {
    iconKey: 'tractor',
    categoryIconKey: 'tractor',
    representativeImageUrl: '/yantra-machines/standard-tractor.jpg',
  },
  LAND_PREPARATION: {
    iconKey: 'rotavator',
    categoryIconKey: 'land-prep',
    representativeImageUrl: '/yantra-machines/rotavator.jpg',
  },
  SOWING_PLANTING: {
    iconKey: 'seed-drill',
    categoryIconKey: 'sowing',
    representativeImageUrl: '/yantra-machines/seed-drill.jpg',
  },
  HARVESTING: {
    iconKey: 'combine-harvester',
    categoryIconKey: 'harvesting',
    representativeImageUrl: '/yantra-machines/combine-harvester.jpg',
  },
  IRRIGATION: {
    iconKey: 'water-pump',
    categoryIconKey: 'irrigation',
    representativeImageUrl: '/yantra-machines/diesel-water-pump.jpg',
  },
  FERTILIZER_SPRAYING: {
    iconKey: 'power-sprayer',
    categoryIconKey: 'spraying',
    representativeImageUrl: '/yantra-machines/power-sprayer.jpg',
  },
  WEED_MANAGEMENT: {
    iconKey: 'power-weeder',
    categoryIconKey: 'weeding',
    representativeImageUrl: '/yantra-machines/power-weeder.jpg',
  },
  POST_HARVEST: {
    iconKey: 'thresher',
    categoryIconKey: 'post-harvest',
    representativeImageUrl: '/yantra-machines/thresher.jpg',
  },
  HORTICULTURE: {
    iconKey: 'mini-tractor',
    categoryIconKey: 'horticulture',
    representativeImageUrl: '/yantra-machines/mini-tractor.jpg',
  },
  AGRI_TRANSPORT: {
    iconKey: 'tractor-trolley',
    categoryIconKey: 'transport',
    representativeImageUrl: '/yantra-machines/tractor-trolley.jpg',
  },
};

// Sabhi 24 seeded catalogue items ka exact matching photograph aur machine icon mapping
export const CATALOGUE_ITEM_VISUAL_META: Record<
  string,
  { iconKey: string; representativeImageUrl: string }
> = {
  STANDARD_TRACTOR: {
    iconKey: 'tractor',
    representativeImageUrl: '/yantra-machines/standard-tractor.jpg',
  },
  MINI_TRACTOR: {
    iconKey: 'mini-tractor',
    representativeImageUrl: '/yantra-machines/mini-tractor.jpg',
  },
  FOUR_WD_TRACTOR: {
    iconKey: 'four-wd-tractor',
    representativeImageUrl: '/yantra-machines/four-wd-tractor.jpg',
  },
  TRACTOR_TROLLEY: {
    iconKey: 'tractor-trolley',
    representativeImageUrl: '/yantra-machines/tractor-trolley.jpg',
  },
  ROTAVATOR: {
    iconKey: 'rotavator',
    representativeImageUrl: '/yantra-machines/rotavator.jpg',
  },
  CULTIVATOR: {
    iconKey: 'cultivator',
    representativeImageUrl: '/yantra-machines/cultivator.jpg',
  },
  DISC_PLOUGH: {
    iconKey: 'disc-plough',
    representativeImageUrl: '/yantra-machines/disc-plough.jpg',
  },
  LASER_LAND_LEVELER: {
    iconKey: 'laser-leveler',
    representativeImageUrl: '/yantra-machines/laser-land-leveler.jpg',
  },
  SEED_DRILL: {
    iconKey: 'seed-drill',
    representativeImageUrl: '/yantra-machines/seed-drill.jpg',
  },
  ZERO_TILL_DRILL: {
    iconKey: 'zero-till',
    representativeImageUrl: '/yantra-machines/zero-till-drill.jpg',
  },
  PADDY_TRANSPLANTER: {
    iconKey: 'paddy-transplanter',
    representativeImageUrl: '/yantra-machines/paddy-transplanter.jpg',
  },
  POTATO_PLANTER: {
    iconKey: 'potato-planter',
    representativeImageUrl: '/yantra-machines/potato-planter.jpg',
  },
  COMBINE_HARVESTER: {
    iconKey: 'combine-harvester',
    representativeImageUrl: '/yantra-machines/combine-harvester.jpg',
  },
  REAPER: {
    iconKey: 'reaper',
    representativeImageUrl: '/yantra-machines/reaper.jpg',
  },
  THRESHER: {
    iconKey: 'thresher',
    representativeImageUrl: '/yantra-machines/thresher.jpg',
  },
  STRAW_REAPER: {
    iconKey: 'straw-reaper',
    representativeImageUrl: '/yantra-machines/straw-reaper.jpg',
  },
  DIESEL_WATER_PUMP: {
    iconKey: 'water-pump',
    representativeImageUrl: '/yantra-machines/diesel-water-pump.jpg',
  },
  POWER_SPRAYER: {
    iconKey: 'power-sprayer',
    representativeImageUrl: '/yantra-machines/power-sprayer.jpg',
  },
  BOOM_SPRAYER: {
    iconKey: 'boom-sprayer',
    representativeImageUrl: '/yantra-machines/boom-sprayer.jpg',
  },
  POWER_WEEDER: {
    iconKey: 'power-weeder',
    representativeImageUrl: '/yantra-machines/power-weeder.jpg',
  },
  BALER: {
    iconKey: 'baler',
    representativeImageUrl: '/yantra-machines/baler.jpg',
  },
  CHAFF_CUTTER: {
    iconKey: 'chaff-cutter',
    representativeImageUrl: '/yantra-machines/chaff-cutter.jpg',
  },
  MAIZE_SHELLER: {
    iconKey: 'maize-sheller',
    representativeImageUrl: '/yantra-machines/maize-sheller.jpg',
  },
  GRAIN_CLEANER: {
    iconKey: 'grain-cleaner',
    representativeImageUrl: '/yantra-machines/grain-cleaner.jpg',
  },
};

/**
 * Kisi bhi category code ke liye default icon aur fallback image metadata deta hai
 */
export function resolveCategoryVisualMeta(categoryCode?: string): YantraVisualMeta {
  if (categoryCode && categoryCode in CATEGORY_VISUAL_META) {
    return CATEGORY_VISUAL_META[categoryCode as MachineryCategoryCode];
  }
  return {
    iconKey: 'tractor',
    categoryIconKey: 'tractor',
    representativeImageUrl: '/yantra-machines/standard-tractor.jpg',
  };
}

/**
 * Catalogue item code aur category ke aadhar par exact visual metadata nikalta hai.
 * Future mein nayi custom machine add hone par pehle name/code keywords check karta hai,
 * aur na milne par uski category ke matching visual par safely fallback karta hai.
 */
export function resolveCatalogueItemVisualMeta(params: {
  code?: string;
  category?: string;
  nameEn?: string;
}): YantraVisualMeta {
  const catMeta = resolveCategoryVisualMeta(params.category);
  const normalizedCode = String(params.code || '').trim().toUpperCase();

  if (normalizedCode && CATALOGUE_ITEM_VISUAL_META[normalizedCode]) {
    const exact = CATALOGUE_ITEM_VISUAL_META[normalizedCode];
    return {
      iconKey: exact.iconKey,
      categoryIconKey: catMeta.categoryIconKey,
      representativeImageUrl: exact.representativeImageUrl,
    };
  }

  // Future dynamic machines ke liye keyword heuristic match (exact code na milne par)
  const search = `${normalizedCode} ${String(params.nameEn || '').toUpperCase()}`;
  const keywordRules: Array<[RegExp, string]> = [
    [/4WD|FOUR.?WHEEL/, 'FOUR_WD_TRACTOR'],
    [/MINI.?TRACTOR|ORCHARD/, 'MINI_TRACTOR'],
    [/TROLLEY|TRAILER/, 'TRACTOR_TROLLEY'],
    [/TRACTOR/, 'STANDARD_TRACTOR'],
    [/ROTAVATOR|ROTARY.?TILLER/, 'ROTAVATOR'],
    [/CULTIVATOR/, 'CULTIVATOR'],
    [/DISC|PLOUGH|PLOW/, 'DISC_PLOUGH'],
    [/LASER|LEVEL/, 'LASER_LAND_LEVELER'],
    [/ZERO.?TILL|HAPPY.?SEEDER/, 'ZERO_TILL_DRILL'],
    [/TRANSPLANTER|PADDY/, 'PADDY_TRANSPLANTER'],
    [/POTATO/, 'POTATO_PLANTER'],
    [/SEED.?DRILL|PLANTER|DRILL/, 'SEED_DRILL'],
    [/COMBINE|HARVESTER/, 'COMBINE_HARVESTER'],
    [/STRAW.?REAPER|BHUSA/, 'STRAW_REAPER'],
    [/REAPER/, 'REAPER'],
    [/BALER/, 'BALER'],
    [/THRESHER/, 'THRESHER'],
    [/PUMP|IRRIGAT/, 'DIESEL_WATER_PUMP'],
    [/BOOM.?SPRAY/, 'BOOM_SPRAYER'],
    [/SPRAY/, 'POWER_SPRAYER'],
    [/WEEDER/, 'POWER_WEEDER'],
    [/CHAFF|KUTTI|FODDER/, 'CHAFF_CUTTER'],
    [/MAIZE|CORN|SHELLER/, 'MAIZE_SHELLER'],
    [/CLEANER|GRADER|WINNOW/, 'GRAIN_CLEANER'],
  ];

  for (const [pattern, matchedCode] of keywordRules) {
    if (pattern.test(search)) {
      const matched = CATALOGUE_ITEM_VISUAL_META[matchedCode];
      return {
        iconKey: matched.iconKey,
        categoryIconKey: catMeta.categoryIconKey,
        representativeImageUrl: matched.representativeImageUrl,
      };
    }
  }

  return catMeta;
}
