/**
 * Government Schemes Categories & Farmer Field Prompts
 *
 * Yeh file sarkari yojanaon ki 9+ standard categories (Income Support, Crop Insurance,
 * Irrigation, Farm Machinery, etc.) aur unke English/Hindi labels define karti hai,
 * saath hi eligibility check ke samay missing farmer profile fields ke liye simple
 * bilingual sawal (`FIELD_PROMPTS`) store karti hai.
 */
import { SchemeCategory, FarmerProfileFieldKey } from '../../models/GovernmentScheme';

export interface CategoryMeta {
  code: SchemeCategory;
  labelEn: string;
  labelHi: string;
  icon: string;
}

export const SCHEME_CATEGORIES: CategoryMeta[] = [
  {
    code: 'INCOME_SUPPORT',
    labelEn: 'Income Support',
    labelHi: 'आय सहायता',
    icon: 'ri-hand-coin-line',
  },
  {
    code: 'CROP_INSURANCE',
    labelEn: 'Crop Insurance',
    labelHi: 'फसल बीमा',
    icon: 'ri-shield-check-line',
  },
  {
    code: 'AGRICULTURAL_SUBSIDY',
    labelEn: 'Agricultural Subsidies',
    labelHi: 'कृषि अनुदान',
    icon: 'ri-percent-line',
  },
  {
    code: 'IRRIGATION_WATER',
    labelEn: 'Irrigation & Water Conservation',
    labelHi: 'सिंचाई व जल संरक्षण',
    icon: 'ri-drop-line',
  },
  {
    code: 'FARM_MACHINERY',
    labelEn: 'Farm Machinery Subsidies',
    labelHi: 'कृषि यंत्र अनुदान',
    icon: 'ri-settings-4-line',
  },
  {
    code: 'SEEDS_FERTILIZERS',
    labelEn: 'Seeds, Fertilizers & Inputs',
    labelHi: 'बीज, खाद व कृषि आदान',
    icon: 'ri-seedling-line',
  },
  {
    code: 'HORTICULTURE_ORGANIC',
    labelEn: 'Horticulture & Organic Farming',
    labelHi: 'बागवानी व जैविक खेती',
    icon: 'ri-leaf-line',
  },
  {
    code: 'SOIL_HEALTH',
    labelEn: 'Soil Health & Testing',
    labelHi: 'मृदा स्वास्थ्य व जांच',
    icon: 'ri-test-tube-line',
  },
  {
    code: 'CREDIT_FINANCE',
    labelEn: 'Kisan Credit & Finance',
    labelHi: 'किसान क्रेडिट व ऋण',
    icon: 'ri-bank-card-line',
  },
  {
    code: 'DAIRY_LIVESTOCK',
    labelEn: 'Dairy & Livestock',
    labelHi: 'डेयरी व पशुपालन',
    icon: 'ri-heart-pulse-line',
  },
  {
    code: 'FISHERIES',
    labelEn: 'Fisheries & Aquaculture',
    labelHi: 'मत्स्य पालन',
    icon: 'ri-water-flash-line',
  },
  {
    code: 'FPO_COOPERATIVES',
    labelEn: 'FPO & Farmer Groups',
    labelHi: 'एफपीओ व किसान समूह',
    icon: 'ri-team-line',
  },
  {
    code: 'AGRI_INFRASTRUCTURE',
    labelEn: 'Agricultural Infrastructure',
    labelHi: 'कृषि अवसंरचना',
    icon: 'ri-building-2-line',
  },
  {
    code: 'WELFARE_PENSION',
    labelEn: 'Farmer Welfare & Pension',
    labelHi: 'किसान कल्याण व पेंशन',
    icon: 'ri-user-heart-line',
  },
  {
    code: 'STATE_ASSISTANCE',
    labelEn: 'State-Specific Assistance',
    labelHi: 'राज्य विशेष सहायता',
    icon: 'ri-government-line',
  },
  {
    code: 'OTHER_ASSISTANCE',
    labelEn: 'Other Government Assistance',
    labelHi: 'अन्य सरकारी सहायता',
    icon: 'ri-apps-line',
  },
];

export const CATEGORY_MAP = new Map<SchemeCategory, CategoryMeta>(
  SCHEME_CATEGORIES.map((c) => [c.code, c])
);

export const FIELD_PROMPTS: Record<
  FarmerProfileFieldKey,
  { labelEn: string; labelHi: string; promptEn: string; promptHi: string }
> = {
  state: {
    labelEn: 'State / UT',
    labelHi: 'राज्य / केंद्र शासित प्रदेश',
    promptEn: 'Select your State or Union Territory',
    promptHi: 'अपना राज्य या केंद्र शासित प्रदेश चुनें',
  },
  district: {
    labelEn: 'District',
    labelHi: 'जिला',
    promptEn: 'Enter your district name',
    promptHi: 'अपना जिला दर्ज करें',
  },
  block: {
    labelEn: 'Block / Tehsil',
    labelHi: 'ब्लॉक / तहसील',
    promptEn: 'Enter your block or tehsil',
    promptHi: 'अपना ब्लॉक या तहसील दर्ज करें',
  },
  age: {
    labelEn: 'Age',
    labelHi: 'आयु',
    promptEn: 'Enter your age in years (only needed for age-bounded schemes like PM-KMY)',
    promptHi: 'अपनी आयु (वर्षों में) दर्ज करें (केवल आयु-सीमा वाली योजनाओं के लिए)',
  },
  gender: {
    labelEn: 'Gender',
    labelHi: 'लिंग',
    promptEn: 'Select gender (only if required by scheme)',
    promptHi: 'लिंग चुनें (केवल यदि योजना में आवश्यक हो)',
  },
  socialCategory: {
    labelEn: 'Social Category',
    labelHi: 'सामाजिक वर्ग',
    promptEn: 'Specify social category if checking category-specific subsidy slabs',
    promptHi: 'सब्सिडी दर की जांच के लिए श्रेणी (यदि लागू हो) चुनें',
  },
  farmerCategory: {
    labelEn: 'Farmer Category',
    labelHi: 'किसान श्रेणी',
    promptEn: 'Specify farmer landholding category (Marginal / Small / Medium / Large)',
    promptHi: 'किसान श्रेणी चुनें (सीमांत / लघु / मध्यम / बड़ा)',
  },
  landOwnershipStatus: {
    labelEn: 'Land Ownership Status',
    labelHi: 'भूमि स्वामित्व स्थिति',
    promptEn: 'Specify whether you own land, lease/sharecrop, or are landless',
    promptHi: 'बताएं कि आपके पास स्वयं की भूमि है, बंटाई/पट्टे पर है, या भूमिहीन हैं',
  },
  farmSizeAcres: {
    labelEn: 'Total Agricultural Land (Acres)',
    labelHi: 'कुल कृषि भूमि (एकड़)',
    promptEn: 'Enter your total cultivable land area in acres',
    promptHi: 'अपनी कुल कृषि भूमि (एकड़ में) दर्ज करें',
  },
  isIrrigated: {
    labelEn: 'Irrigated or Rainfed',
    labelHi: 'सिंचित या वर्षा आधारित',
    promptEn: 'Specify whether your land is irrigated or rainfed',
    promptHi: 'बताएं कि आपकी भूमि सिंचित है या वर्षा आधारित',
  },
  irrigationSource: {
    labelEn: 'Irrigation / Water Source',
    labelHi: 'सिंचाई / जल स्रोत',
    promptEn: 'Specify your irrigation or water source (e.g., Borewell, Canal, Rainfed)',
    promptHi: 'अपना सिंचाई स्रोत चुनें (जैसे बोरवेल, नहर, वर्षा आधारित)',
  },
  primaryCrops: {
    labelEn: 'Main Crops',
    labelHi: 'मुख्य फसलें',
    promptEn: 'Add at least one primary crop you cultivate',
    promptHi: 'अपनी मुख्य उगाई जाने वाली फसल चुनें',
  },
  currentSeason: {
    labelEn: 'Current Season',
    labelHi: 'वर्तमान मौसम (सीजन)',
    promptEn: 'Select current farming season (Kharif / Rabi / Zaid)',
    promptHi: 'वर्तमान खेती का मौसम चुनें (खरीफ / रबी / जायद)',
  },
  horticultureCrops: {
    labelEn: 'Horticulture Crops',
    labelHi: 'बागवानी फसलें',
    promptEn: 'Specify if you grow fruits, vegetables, flowers, or spices',
    promptHi: 'बताएं कि क्या आप फल, सब्जी, फूल या मसाले उगाते हैं',
  },
  farmingType: {
    labelEn: 'Farming Type',
    labelHi: 'खेती का प्रकार',
    promptEn: 'Specify farming practice (Conventional / Organic / Natural)',
    promptHi: 'खेती का प्रकार चुनें (पारंपरिक / जैविक / प्राकृतिक)',
  },
  livestockOwnership: {
    labelEn: 'Livestock Ownership',
    labelHi: 'पशुपालन',
    promptEn: 'Confirm whether you rear livestock (cattle, goat, poultry, etc.)',
    promptHi: 'बताएं कि क्या आप पशुपालन (गाय, भैंस, बकरी, मुर्गी आदि) करते हैं',
  },
  dairyActivity: {
    labelEn: 'Dairy Activity',
    labelHi: 'डेयरी गतिविधि',
    promptEn: 'Confirm whether you engage in dairy farming',
    promptHi: 'बताएं कि क्या आप डेयरी / दुग्ध उत्पादन करते हैं',
  },
  fisheriesActivity: {
    labelEn: 'Fisheries Activity',
    labelHi: 'मत्स्य पालन',
    promptEn: 'Confirm whether you practice fish farming / aquaculture',
    promptHi: 'बताएं कि क्या आप मत्स्य पालन करते हैं',
  },
  fpoMembership: {
    labelEn: 'FPO / Cooperative Membership',
    labelHi: 'एफपीओ / सहकारी सदस्यता',
    promptEn: 'Specify whether you are a member of an FPO or agricultural cooperative',
    promptHi: 'बताएं कि क्या आप किसी FPO या सहकारी समिति के सदस्य हैं',
  },
  equipmentOwned: {
    labelEn: 'Equipment Ownership',
    labelHi: 'कृषि यंत्र स्वामित्व',
    promptEn: 'Specify existing farm machinery/equipment ownership details',
    promptHi: 'अपने पास उपलब्ध कृषि यंत्रों का विवरण दर्ज करें',
  },
  hasBankAccount: {
    labelEn: 'Active Bank Account',
    labelHi: 'सक्रिय बैंक खाता',
    promptEn: 'Confirm whether you have an active bank account for DBT (do not enter account number)',
    promptHi: 'पुष्टि करें कि आपके पास डीबीटी हेतु बैंक खाता है (खाता संख्या दर्ज न करें)',
  },
  kccStatus: {
    labelEn: 'KCC Status',
    labelHi: 'केसीसी (KCC) स्थिति',
    promptEn: 'Specify your Kisan Credit Card status (Active / None / Applied)',
    promptHi: 'अपनी किसान क्रेडिट कार्ड (KCC) स्थिति बताएं',
  },
  pmKisanRegistered: {
    labelEn: 'PM-KISAN Registration',
    labelHi: 'पीएम-किसान पंजीकरण',
    promptEn: 'Confirm whether you are already registered under PM-KISAN',
    promptHi: 'बताएं कि क्या आप पीएम-किसान में पंजीकृत हैं',
  },
  soilHealthCardAvailable: {
    labelEn: 'Soil Health Card Availability',
    labelHi: 'मृदा स्वास्थ्य कार्ड उपलब्धता',
    promptEn: 'Confirm whether you hold a Soil Health Card',
    promptHi: 'बताएं कि क्या आपके पास मृदा स्वास्थ्य कार्ड है',
  },
  hasElectricityConnection: {
    labelEn: 'Farm Electricity Connection',
    labelHi: 'खेत पर बिजली कनेक्शन',
    promptEn: 'Specify whether your farm pump has a grid electricity connection',
    promptHi: 'बताएं कि आपके खेत पर बिजली कनेक्शन है या नहीं',
  },
  isIncomeTaxPayer: {
    labelEn: 'Income Tax Payer Status',
    labelHi: 'आयकर दाता स्थिति',
    promptEn: 'Confirm whether you paid income tax in the last assessment year (exclusion check)',
    promptHi: 'पुष्टि करें कि क्या आप आयकर दाता हैं (पात्रता अपवाद जांच हेतु)',
  },
  isGovtOrExcludedCategory: {
    labelEn: 'Govt/PSU/Pensioner/Professional Exclusion Check',
    labelHi: 'सरकारी कर्मचारी / पेंशनभोगी / पेशेवर अपवाद जांच',
    promptEn:
      'Confirm whether family includes a Group A/B/C govt/PSU employee, ≥₹10,000/month pensioner, MP/MLA/constitutional post holder, registered doctor/engineer/lawyer/CA/architect, or institutional landholder',
    promptHi:
      'बताएं कि क्या परिवार में सरकारी/PSU कर्मचारी (Group D/MTS को छोड़कर), ₹10,000+ पेंशनभोगी, जनप्रतिनिधि, पंजीकृत डॉक्टर/इंजीनियर/वकील/CA/आर्किटेक्ट या संस्थागत भूमिधारक हैं',
  },
  hasSocialSecurityCoverage: {
    labelEn: 'NPS / EPFO / ESIC / PM-SYM Coverage',
    labelHi: 'NPS / EPFO / ESIC / PM-SYM सदस्यता',
    promptEn: 'Confirm whether you are already covered under NPS, ESIC, EPFO, or PM-SYM',
    promptHi: 'बताएं कि क्या आप NPS, ESIC, EPFO या PM-SYM के अंतर्गत पंजीकृत हैं',
  },
  landHeldBeforeFeb2019OrInherited: {
    labelEn: 'Land Held On/Before 01.02.2019 (or Inherited)',
    labelHi: '01.02.2019 से पूर्व भूमि स्वामित्व (या विरासत से प्राप्त)',
    promptEn:
      'Confirm whether the agricultural land was owned on or before 01 Feb 2019 (or acquired through succession/inheritance)',
    promptHi:
      'पुष्टि करें कि कृषि भूमि 01 फरवरी 2019 को या उससे पहले से स्वामित्व में है (या उत्तराधिकार/विरासत से प्राप्त हुई है)',
  },
  landHeldBeforeAug2019: {
    labelEn: 'Land Records As On 01.08.2019',
    labelHi: '01.08.2019 तक के भू-अभिलेख',
    promptEn:
      'Confirm whether your cultivable landholding (up to 2 hectares) appears in State/UT land records as of 01 Aug 2019',
    promptHi:
      'पुष्टि करें कि आपकी कृषि योग्य भूमि (2 हेक्टेयर तक) 01 अगस्त 2019 के राज्य भू-अभिलेखों में दर्ज है',
  },
};
