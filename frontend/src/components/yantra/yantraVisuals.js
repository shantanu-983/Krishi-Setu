/**
 * Krishi Yantra Visual Mapping Utility (Frontend)
 *
 * Yeh file sabhi 10 machinery categories aur 24+ reference catalogue machines ke liye
 * local representative photograph (`/yantra-machines/*.jpg`), machine icon key, aur
 * category icon key resolve karti hai — saath hi future custom machines ke liye safe fallback deti hai.
 */
import { resolveYantraImageUrl } from './yantraUtils.js';

// Sabhi 10 categories ka default iconKey aur category-level fallback photograph
export const YANTRA_CATEGORY_VISUALS = {
  TRACTOR_VEHICLE: {
    categoryIconKey: 'tractor',
    defaultMachineIconKey: 'tractor',
    fallbackImage: '/yantra-machines/standard-tractor.jpg',
    labelEn: 'Tractor & Vehicles',
    labelHi: 'ट्रैक्टर और कृषि वाहन',
  },
  LAND_PREPARATION: {
    categoryIconKey: 'land-prep',
    defaultMachineIconKey: 'rotavator',
    fallbackImage: '/yantra-machines/rotavator.jpg',
    labelEn: 'Land Preparation',
    labelHi: 'भूमि तैयारी यंत्र',
  },
  SOWING_PLANTING: {
    categoryIconKey: 'sowing',
    defaultMachineIconKey: 'seed-drill',
    fallbackImage: '/yantra-machines/seed-drill.jpg',
    labelEn: 'Sowing & Planting',
    labelHi: 'बुवाई व रोपाई यंत्र',
  },
  HARVESTING: {
    categoryIconKey: 'harvesting',
    defaultMachineIconKey: 'combine-harvester',
    fallbackImage: '/yantra-machines/combine-harvester.jpg',
    labelEn: 'Harvesting',
    labelHi: 'फसल कटाई यंत्र',
  },
  IRRIGATION: {
    categoryIconKey: 'irrigation',
    defaultMachineIconKey: 'water-pump',
    fallbackImage: '/yantra-machines/diesel-water-pump.jpg',
    labelEn: 'Irrigation',
    labelHi: 'सिंचाई यंत्र',
  },
  FERTILIZER_SPRAYING: {
    categoryIconKey: 'spraying',
    defaultMachineIconKey: 'power-sprayer',
    fallbackImage: '/yantra-machines/power-sprayer.jpg',
    labelEn: 'Fertilizer & Spraying',
    labelHi: 'उर्वरक व छिड़काव यंत्र',
  },
  WEED_MANAGEMENT: {
    categoryIconKey: 'weeding',
    defaultMachineIconKey: 'power-weeder',
    fallbackImage: '/yantra-machines/power-weeder.jpg',
    labelEn: 'Weed Management',
    labelHi: 'खरपतवार नियंत्रण यंत्र',
  },
  POST_HARVEST: {
    categoryIconKey: 'post-harvest',
    defaultMachineIconKey: 'thresher',
    fallbackImage: '/yantra-machines/thresher.jpg',
    labelEn: 'Post-Harvest',
    labelHi: 'कटाई-उपरांत प्रसंस्करण',
  },
  HORTICULTURE: {
    categoryIconKey: 'horticulture',
    defaultMachineIconKey: 'mini-tractor',
    fallbackImage: '/yantra-machines/mini-tractor.jpg',
    labelEn: 'Horticulture',
    labelHi: 'बागवानी यंत्र',
  },
  AGRI_TRANSPORT: {
    categoryIconKey: 'transport',
    defaultMachineIconKey: 'tractor-trolley',
    fallbackImage: '/yantra-machines/tractor-trolley.jpg',
    labelEn: 'Agricultural Transportation',
    labelHi: 'कृषि परिवहन',
  },
};

// Sabhi 24 initial catalogue items ki exact machine-specific photo aur icon mapping
export const YANTRA_CATALOGUE_MACHINE_VISUALS = {
  STANDARD_TRACTOR: {
    category: 'TRACTOR_VEHICLE',
    iconKey: 'tractor',
    image: '/yantra-machines/standard-tractor.jpg',
  },
  MINI_TRACTOR: {
    category: 'HORTICULTURE',
    iconKey: 'mini-tractor',
    image: '/yantra-machines/mini-tractor.jpg',
  },
  FOUR_WD_TRACTOR: {
    category: 'TRACTOR_VEHICLE',
    iconKey: 'four-wd-tractor',
    image: '/yantra-machines/four-wd-tractor.jpg',
  },
  TRACTOR_TROLLEY: {
    category: 'AGRI_TRANSPORT',
    iconKey: 'tractor-trolley',
    image: '/yantra-machines/tractor-trolley.jpg',
  },
  ROTAVATOR: {
    category: 'LAND_PREPARATION',
    iconKey: 'rotavator',
    image: '/yantra-machines/rotavator.jpg',
  },
  CULTIVATOR: {
    category: 'LAND_PREPARATION',
    iconKey: 'cultivator',
    image: '/yantra-machines/cultivator.jpg',
  },
  DISC_PLOUGH: {
    category: 'LAND_PREPARATION',
    iconKey: 'disc-plough',
    image: '/yantra-machines/disc-plough.jpg',
  },
  LASER_LAND_LEVELER: {
    category: 'LAND_PREPARATION',
    iconKey: 'laser-leveler',
    image: '/yantra-machines/laser-land-leveler.jpg',
  },
  SEED_DRILL: {
    category: 'SOWING_PLANTING',
    iconKey: 'seed-drill',
    image: '/yantra-machines/seed-drill.jpg',
  },
  ZERO_TILL_DRILL: {
    category: 'SOWING_PLANTING',
    iconKey: 'zero-till',
    image: '/yantra-machines/zero-till-drill.jpg',
  },
  PADDY_TRANSPLANTER: {
    category: 'SOWING_PLANTING',
    iconKey: 'paddy-transplanter',
    image: '/yantra-machines/paddy-transplanter.jpg',
  },
  POTATO_PLANTER: {
    category: 'SOWING_PLANTING',
    iconKey: 'potato-planter',
    image: '/yantra-machines/potato-planter.jpg',
  },
  COMBINE_HARVESTER: {
    category: 'HARVESTING',
    iconKey: 'combine-harvester',
    image: '/yantra-machines/combine-harvester.jpg',
  },
  REAPER: {
    category: 'HARVESTING',
    iconKey: 'reaper',
    image: '/yantra-machines/reaper.jpg',
  },
  THRESHER: {
    category: 'POST_HARVEST',
    iconKey: 'thresher',
    image: '/yantra-machines/thresher.jpg',
  },
  STRAW_REAPER: {
    category: 'HARVESTING',
    iconKey: 'straw-reaper',
    image: '/yantra-machines/straw-reaper.jpg',
  },
  DIESEL_WATER_PUMP: {
    category: 'IRRIGATION',
    iconKey: 'water-pump',
    image: '/yantra-machines/diesel-water-pump.jpg',
  },
  POWER_SPRAYER: {
    category: 'FERTILIZER_SPRAYING',
    iconKey: 'power-sprayer',
    image: '/yantra-machines/power-sprayer.jpg',
  },
  BOOM_SPRAYER: {
    category: 'FERTILIZER_SPRAYING',
    iconKey: 'boom-sprayer',
    image: '/yantra-machines/boom-sprayer.jpg',
  },
  POWER_WEEDER: {
    category: 'WEED_MANAGEMENT',
    iconKey: 'power-weeder',
    image: '/yantra-machines/power-weeder.jpg',
  },
  BALER: {
    category: 'HARVESTING',
    iconKey: 'baler',
    image: '/yantra-machines/baler.jpg',
  },
  CHAFF_CUTTER: {
    category: 'POST_HARVEST',
    iconKey: 'chaff-cutter',
    image: '/yantra-machines/chaff-cutter.jpg',
  },
  MAIZE_SHELLER: {
    category: 'POST_HARVEST',
    iconKey: 'maize-sheller',
    image: '/yantra-machines/maize-sheller.jpg',
  },
  GRAIN_CLEANER: {
    category: 'POST_HARVEST',
    iconKey: 'grain-cleaner',
    image: '/yantra-machines/grain-cleaner.jpg',
  },
};

const KEYWORD_TO_MACHINE_CODE = [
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

/**
 * Kisi bhi category code ke liye matching iconKey aur fallback image return karta hai
 */
export function resolveCategoryVisual(categoryCode) {
  if (categoryCode && YANTRA_CATEGORY_VISUALS[categoryCode]) {
    return YANTRA_CATEGORY_VISUALS[categoryCode];
  }
  return YANTRA_CATEGORY_VISUALS.TRACTOR_VEHICLE;
}

/**
 * Catalogue item ya approved rental listing ke liye exact representative photo,
 * live uploaded image (agar ho), aur matching machine/category icon resolve karta hai.
 */
export function resolveMachineVisual({
  code,
  category,
  nameEn,
  representativeImageUrl,
  iconKey,
  uploadedImageUrl,
  apiBaseUrl = '',
} = {}) {
  const catVisual = resolveCategoryVisual(category);
  const normCode = String(code || '').trim().toUpperCase();

  let matchedMachine = normCode ? YANTRA_CATALOGUE_MACHINE_VISUALS[normCode] : null;
  if (!matchedMachine) {
    // Future ya custom machine code ke liye nameEn/code keywords se nearest machine visual dhoondhein
    const searchText = `${normCode} ${String(nameEn || '').toUpperCase()}`;
    for (const [pattern, targetCode] of KEYWORD_TO_MACHINE_CODE) {
      if (pattern.test(searchText)) {
        matchedMachine = YANTRA_CATALOGUE_MACHINE_VISUALS[targetCode];
        break;
      }
    }
  }

  const representativeImage =
    matchedMachine?.image || representativeImageUrl || catVisual.fallbackImage;
  const resolvedMachineIconKey =
    matchedMachine?.iconKey || iconKey || catVisual.defaultMachineIconKey;
  const resolvedUploadedUrl = uploadedImageUrl
    ? resolveYantraImageUrl(uploadedImageUrl, apiBaseUrl)
    : null;

  return {
    primaryImage: resolvedUploadedUrl || representativeImage,
    uploadedImage: resolvedUploadedUrl,
    representativeImage,
    isRepresentativeImage: !resolvedUploadedUrl,
    iconKey: resolvedMachineIconKey,
    categoryIconKey: catVisual.categoryIconKey,
    categoryLabelEn: catVisual.labelEn,
    categoryLabelHi: catVisual.labelHi,
  };
}
