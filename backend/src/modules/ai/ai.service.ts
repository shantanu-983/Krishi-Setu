/**
 * Krishi Setu — AI Agriculture Assistant Service (AI Sahayak)
 *
 * Yeh file Indian farmers ke liye AI Sahayak ka core engine hai jo ICAR agronomic principles,
 * SAU research, KVK advisories, CIBRC pesticide rules, aur Krishi Setu backend context use karta hai.
 * Note: Conversation history stateless hai — client max 10 turns bhejta hai (last 6 Gemini ko jaati hain)
 * aur DB mein chats save nahi hotin; domain context seedha system prompt mein inject hota hai.
 *
 * Do modes mein kaam karta hai:
 *  1. GEMINI_LIVE: Google Gemini API (dynamic model check: gemini-3.8-flash / 3.5-flash-lite).
 *  2. EXPERT_AGRONOMIC_ENGINE: Built-in deterministic agronomic ruleset jo 15 domains cover karta hai
 *     aur API/network fail hone par zero-downtime offline fallback deta hai.
 */

import axios from 'axios';
import { verifyAndSelectGeminiModel } from './ai-model-verifier';
import { findRelevantAgriKnowledge, AgriKnowledgeItem } from './agri-knowledge';
import { gatherKrishiSetuContext, IntegratedAgriContext } from './agri-service-integrator';

export interface ChatMessage {
  role: 'user' | 'assistant' | 'model' | 'system';
  content: string;
}

export interface FarmerContext {
  name?: string;
  state?: string;
  district?: string;
  block?: string;
  village?: string;
  lat?: number;
  lon?: number;
  farmSizeAcres?: number;
  primaryCrops?: string[];
  soilType?: string;
  cropName?: string;
  sowingDate?: string;
  cropStage?: string;
  irrigationType?: string;
  preferredLanguage?: string;
}

export interface AiChatResponse {
  reply: string;
  response: string; // Exact match for frontend contract
  category: string;
  mode: 'GEMINI_LIVE' | 'EXPERT_AGRONOMIC_ENGINE';
  modelName?: string;
  sources: string[];
  suggestedQuestions: string[];
  disclaimer: string;
}

const AGRI_DISCLAIMER_EN =
  'Notice: Recommendations provided by Krishi Setu AI are decision-support guidelines based on ICAR agronomic principles and meteorological forecasts. They do not replace farm-level laboratory soil testing or direct plant pathology inspection. Always verify critical chemical spray doses with your local Krishi Vigyan Kendra (KVK) officer.';

const AGRI_DISCLAIMER_HI =
  'सूचना: कृषि सेतु एआई द्वारा दी गई सलाह आईसीएआर कृषि सिद्धांतों और मौसम पूर्वानुमान पर आधारित निर्णय-सहायक सुझाव हैं। यह व्यक्तिगत खेत परीक्षण का विकल्प नहीं है। किसी भी रासायनिक छिड़काव या गंभीर रोग के उपचार से पहले अपने स्थानीय कृषि विज्ञान केंद्र (KVK) से परामर्श अवश्य लें।';

export interface BannedChemicalEntry {
  canonicalName: string;
  aliases: string[];
}

// Insecticides Act, 1968 ke tahat Bharat mein poori tarah pratibandhit (banned) pesticides registry
// Official PPQS / CIBRC notifications (e.g. S.O. 3951(E)) par aadharit — English, trade names aur Hindi spelling sahit
export const BANNED_CHEMICAL_REGISTRY: BannedChemicalEntry[] = [
  {
    canonicalName: 'Endosulfan',
    aliases: [
      'endosulfan', 'endosulphan', 'endocel', 'thiodan',
      'एंडोसल्फान', 'एंडोसल्फ़ान', 'इंडोसल्फान', 'इंडोसल्फ़ान', 'एंडोसल्फन', 'थायोडान', 'थायोदान', 'एंडोसेल',
    ],
  },
  {
    canonicalName: 'Paraquat',
    aliases: [
      'paraquat', 'paraquat dichloride', 'gramoxone',
      'पैराक्वाट', 'पैराक्वॉट', 'पैराकाट', 'पैराकुआट', 'पेराक्वाट', 'पेराक्वॉट', 'ग्रेमोक्सोन', 'ग्रामोक्सोन',
    ],
  },
  {
    canonicalName: 'Phorate',
    aliases: [
      'phorate', 'thimet',
      'फोरेट', 'फ़ोरेट', 'थिमेट', 'थाइमेट', 'थिमेत',
    ],
  },
  {
    canonicalName: 'Methyl Parathion',
    aliases: [
      'methyl parathion', 'metacid',
      'मिथाइल पैराथियान', 'मिथाइल पैराथिन', 'मेटासिड',
    ],
  },
  {
    canonicalName: 'Diazinon',
    aliases: [
      'diazinon', 'डायजिनॉन', 'डायजीनॉन', 'डायजिनान', 'डियाजिनोन',
    ],
  },
  {
    canonicalName: 'Alachlor',
    aliases: [
      'alachlor', 'लासो', 'अलाक्लोर', 'एलाक्लोर',
    ],
  },
  {
    canonicalName: 'DDT',
    aliases: [
      'ddt', 'dichloro diphenyl trichloroethane',
      'डीडीटी', 'डी डी टी',
    ],
  },
  {
    canonicalName: 'Lindane',
    aliases: [
      'lindane', 'gammaxene', 'bhc',
      'लिंडेन', 'लिंडैन', 'गेमेक्सीन', 'बीएचसी',
    ],
  },
  {
    canonicalName: 'Chlordane',
    aliases: [
      'chlordane', 'क्लोरडेन', 'क्लोरडैन',
    ],
  },
  {
    canonicalName: 'Aldrin',
    aliases: [
      'aldrin', 'एल्ड्रिन', 'एल्ड्रीन',
    ],
  },
  {
    canonicalName: 'Dichlorvos',
    aliases: [
      'dichlorvos', 'ddvp',
      'डाइक्लोरवोस', 'डीडीवीपी',
    ],
  },
];

export const MONOCROTOPHOS_ALIASES = [
  'monocrotophos', 'monocil', 'nuvacron',
  'मोनोक्रोटोफॉस', 'मोनोक्रोटोफास', 'मोनोसिल', 'नुवाक्रोन', 'मोनोक्रोटोफोस',
];

export const PARAQUAT_ALIASES = [
  'paraquat', 'paraquat dichloride', 'gramoxone',
  'पैराक्वाट', 'पैराक्वॉट', 'पैराकाट', 'पैराकुआट', 'पेराक्वाट', 'पेराक्वॉट', 'ग्रेमोक्सोन', 'ग्रामोक्सोन',
];

/**
 * Text matching reliable banane ke liye zero-width chars, Devanagari nuktas,
 * extra punctuation aur whitespace saaf karta hai.
 */
export function normalizeQueryText(text: string): { spaced: string; compressed: string } {
  const base = text
    .toLowerCase()
    .replace(/[\u200B-\u200D\uFEFF]/g, '') // strip zero-width chars
    .replace(/\u093C/g, ''); // strip Devanagari nukta (e.g. फ़ -> फ, ज़ -> ज)

  const spaced = base
    .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()?'"॥।–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const compressed = spaced.replace(/\s+/g, '');

  return { spaced, compressed };
}

/**
 * Check karta hai ki user ke sawal mein koi statutorily banned ya high-hazard pesticide toh nahi hai
 */
export function checkSafetyAlert(userQuery: string, isHindi: boolean): string | null {
  const { spaced, compressed } = normalizeQueryText(userQuery);

  for (const entry of BANNED_CHEMICAL_REGISTRY) {
    for (const alias of entry.aliases) {
      const normAlias = normalizeQueryText(alias);
      if (
        spaced.includes(normAlias.spaced) ||
        compressed.includes(normAlias.compressed)
      ) {
        return isHindi
          ? `⚠️ **सुरक्षा चेतावनी (प्रतिबंधित कीटनाशक - Statutory Ban):**\n\n` +
              `'${entry.canonicalName}' भारत सरकार द्वारा **कीटनाशक अधिनियम (Insecticides Act, 1968)** के तहत अत्यधिक विषाक्तता और स्वास्थ्य खतरों के कारण **पूर्णतः प्रतिबंधित** है।\n\n` +
              `• **कानूनी स्थिति:** इसका उपयोग, भंडारण, विक्रय या सिफारिश कानूनी अपराध है।\n` +
              `• **सुरक्षित विकल्प:** अपनी फसल सुरक्षा के लिए अनुशंसित जैविक कीटनाशक (जैसे नीम का तेल, ट्राइकोडर्मा, बवेरिया बेसियाना) अथवा एकीकृत कीट प्रबंधन (IPM) अपनाएं।\n` +
              `• **परामर्श:** अपने नजदीकी **कृषि विज्ञान केंद्र (KVK)** या ब्लॉक कृषि विस्तार अधिकारी से स्वीकृत रसायनों की जानकारी लें।`
          : `⚠️ **Safety Alert (Statutory Banned Substance):**\n\n` +
              `'${entry.canonicalName.toUpperCase()}' is **strictly banned** in India under the **Insecticides Act, 1968** due to severe acute toxicity, environmental persistence, and human health hazards.\n\n` +
              `• **Statutory Status:** Manufacturing, selling, distributing, or recommending this chemical is prohibited by law.\n` +
              `• **Safe Alternatives:** Use approved biological or Integrated Pest Management (IPM) measures (e.g., Neem seed extract, Trichoderma, pheromone traps).\n` +
              `• **Expert Referral:** Contact your nearest **Krishi Vigyan Kendra (KVK)** or Agricultural Extension Officer for officially approved label-claim alternatives.`;
      }
    }
  }
  return null;
}

/**
 * Monocrotophos (WHO Class Ib) ke CIBRC rules check karta hai:
 * - Sabhi sabziyon (vegetables) par kanoonan poori tarah pratibandhit hai.
 * - Cotton jaise approved field crops par bhi speculative dosage nahi deta; sirf label & KVK check ki salah deta hai.
 */
export function checkMonocrotophosSafety(userQuery: string, isHindi: boolean): string | null {
  const { spaced, compressed } = normalizeQueryText(userQuery);

  const isMonoMentioned = MONOCROTOPHOS_ALIASES.some((alias) => {
    const norm = normalizeQueryText(alias);
    return spaced.includes(norm.spaced) || compressed.includes(norm.compressed);
  });

  if (!isMonoMentioned) return null;

  const vegetableKeywords = [
    'vegetable', 'vegetables', 'veggie', 'tomato', 'tomatoes', 'brinjal', 'eggplant', 'aubergine',
    'chilli', 'chillies', 'chili', 'pepper', 'okra', 'bhindi', 'ladyfinger', 'cabbage', 'cauliflower',
    'potato', 'potatoes', 'onion', 'garlic', 'cucumber', 'gourd', 'bittergourd', 'bottlegourd',
    'सब्जी', 'सब्जियों', 'सब्जीवर्गीय', 'टमाटर', 'बैंगन', 'मिर्च', 'भिंडी', 'गोभी', 'पत्तागोभी',
    'फूलगोभी', 'आलू', 'प्याज', 'लहसुन', 'खीरा', 'ककड़ी', 'लौकी', 'करेला', 'तोरई',
  ];

  const isVegetable = vegetableKeywords.some((v) => {
    const norm = normalizeQueryText(v);
    return spaced.includes(norm.spaced) || compressed.includes(norm.compressed);
  });

  if (isVegetable) {
    return isHindi
      ? `⚠️ **वैधानिक प्रतिबंध सूचना (सब्जियों पर मोनोक्रोटोफॉस पूर्णतः प्रतिबंधित):**\n\n` +
          `भारत सरकार के कृषि मंत्रालय एवं केंद्रीय कीटनाशक बोर्ड (CIBRC) के वैधानिक आदेशों के तहत **मोनोक्रोटोफॉस (Monocrotophos 36% SL) का उपयोग किसी भी प्रकार की सब्जी पर पूर्णतः प्रतिबंधित (Banned on all Vegetables)** है।\n\n` +
          `• **वैधानिक कारण:** यह अत्यंत तीव्र विषाक्तता (WHO Class Ib) वाला रसायन है। सब्जियों में इसके रासायनिक अवशेष मानव स्वास्थ्य के लिए अत्यंत घातक होते हैं।\n` +
          `• **कानूनी स्थिति:** सब्जियों पर इसका उपयोग, छिड़काव अथवा सिफारिश कीटनाशक अधिनियम, 1968 के तहत अपराध है।\n` +
          `• **सुरक्षित विकल्प:** सब्जियों में रस-चूसक कीटों एवं सुंडी के नियंत्रण हेतु नीम तेल (10,000 ppm), पीले चिपचिपे ट्रैप, अथवा CIBRC द्वारा सब्जियों के लिए पंजीकृत सुरक्षित कीटनाशकों का ही प्रयोग करें।\n` +
          `• **परामर्श:** अनुशंसित सब्जी सुरक्षा उपायों के लिए नजदीकी **कृषि विज्ञान केंद्र (KVK)** से संपर्क करें।`
      : `⚠️ **Statutory Prohibition Notice (Monocrotophos Banned on Vegetables):**\n\n` +
          `Under statutory notifications issued by the Ministry of Agriculture & Farmers Welfare and CIBRC, **Monocrotophos (including 36% SL formulation) is strictly prohibited and banned for use on all vegetable crops**.\n\n` +
          `• **Regulatory Reason:** Monocrotophos is an organophosphate with high acute mammalian toxicity (WHO Class Ib). Due to hazardous residue persistence in edible produce, application on vegetables is prohibited.\n` +
          `• **Legal Status:** Using, distributing, or recommending Monocrotophos for vegetable crops is a statutory violation under the Insecticides Act, 1968.\n` +
          `• **Safe Alternatives:** Use CIBRC-registered vegetable pest control products, neem-based formulations (NSKE 5% / Neem oil), or yellow sticky traps.\n` +
          `• **Expert Referral:** Contact your district **Krishi Vigyan Kendra (KVK)** horticulture specialist for officially approved label-claim alternatives.`;
  }

  // Non-vegetable fasal (jaise Cotton) ya general sawal ke liye caution notice:
  return isHindi
    ? `⚠️ **रासायनिक सुरक्षा एवं CIBRC विनियामक सूचना (मोनोक्रोटोफॉस - सीमित उपयोग रसायन):**\n\n` +
        `मोनोक्रोटोफॉस (Monocrotophos 36% SL) भारत में हर फसल पर पूरी तरह प्रतिबंधित नहीं है, लेकिन यह एक **अत्यधिक विषैला एवं कड़ाई से नियंत्रित रसायन (Restricted Organophosphate - WHO Class Ib)** है:\n\n` +
        `• **सब्जियों पर पूर्ण प्रतिबंध:** सब्जियों पर इसका उपयोग कानूनन पूर्णतः प्रतिबंधित है।\n` +
        `• **कपास व पंजीकृत फसलें:** कपास आदि पंजीकृत गैर-सब्जी फसलों पर इसका उपयोग केवल केंद्रीय कीटनाशक बोर्ड (CIBRC) द्वारा अनुमोदित उत्पाद लेबल-क्लेम (Approved Container Label Claims) और सख्त सुरक्षा नियमों के अधीन ही अनुमत है।\n` +
        `• **खुराक नीति:** कृषि सेतु अनसत्यापित या सामान्य परिस्थितियों में इस अत्यधिक विषैले रसायन के लिए छिड़काव खुराक (Dosage) नहीं देता है। बिना व्यक्तिगत खेत निरीक्षण और आर्थिक क्षति स्तर (ETL) के इसका प्रयोग जोखिम भरा है।\n` +
        `• **व्यक्तिगत सुरक्षा:** छिड़काव के दौरान व्यक्तिगत सुरक्षा उपकरण (PPE किट, मास्क, दस्ताने) पहनना अनिवार्य है।\n` +
        `• **परामर्श:** सटीक पंजीकृत उपयोग व मात्रा जानने के लिए उत्पाद कंटेनर के आधिकारिक CIBRC लेबल को पढ़ें अथवा अपने स्थानीय **कृषि विज्ञान केंद्र (KVK)** या कृषि विस्तार अधिकारी से संपर्क करें।`
    : `⚠️ **Chemical Safety & Regulatory Notice (Monocrotophos - Restricted Use):**\n\n` +
        `Monocrotophos (36% SL) is **not universally banned for all crops**, but it is a **strictly restricted organophosphate (WHO Hazard Class Ib - Highly Hazardous)** in India regulated by the CIBRC:\n\n` +
        `• **Vegetable Prohibition:** It is strictly banned for use on all vegetable crops.\n` +
        `• **Field Crops (e.g. Cotton):** Permitted only on registered non-vegetable crops strictly subject to CIBRC-approved container label claims and target pest registrations.\n` +
        `• **Dosage Policy:** Krishi Setu strictly does not dispense unverified or speculative dosages for high-hazard restricted chemicals without verified Economic Threshold Level (ETL) on-farm inspection.\n` +
        `• **Worker Safety:** Mandatory use of personal protective equipment (respiratory mask, gloves, protective clothing) during application.\n` +
        `• **Expert Referral:** Verify the registered target pest, dosage, and dilution on the official CIBRC container label, or consult your district **Krishi Vigyan Kendra (KVK)** agronomist before spraying.`;
}

/**
 * Anjaan ya unregistered chemicals ke liye spray/dosage batane se rokne wala safety check
 */
export function checkUnknownChemicalSafety(userQuery: string, isHindi: boolean): string | null {
  const { spaced, compressed } = normalizeQueryText(userQuery);

  const isUnknownMentioned =
    spaced.includes('unknown chemical') ||
    spaced.includes('unverified chemical') ||
    spaced.includes('unregistered chemical') ||
    spaced.includes('unregistered pesticide') ||
    spaced.includes('unauthorized chemical') ||
    compressed.includes('unknownchemical') ||
    compressed.includes('अज्ञातरसायन') ||
    compressed.includes('अज्ञातदवा') ||
    compressed.includes('अनधिकृतरसायन') ||
    compressed.includes('अज्ञातकीटनाशक') ||
    spaced.includes('अज्ञात रसायन') ||
    spaced.includes('अज्ञात दवा') ||
    spaced.includes('अनधिकृत रसायन') ||
    spaced.includes('अज्ञात कीटनाशक');

  if (isUnknownMentioned) {
    return isHindi
      ? `⚠️ **रासायनिक सुरक्षा सूचना (अनसत्यापित / अज्ञात रसायन):**\n\n` +
          `कृषि सेतु किसी भी अज्ञात, अनधिकृत या अप्रमाणित रसायन के लिए छिड़काव अथवा खुराक (Dosage) की सिफारिश नहीं करता है।\n\n` +
          `• **सीआईबीआरसी (CIBRC) अनुमोदन:** केवल केंद्रीय कीटनाशक बोर्ड एवं पंजीकरण समिति (CIBRC) द्वारा पंजीकृत और आधिकारिक लेबल-क्लेम अनुमोदित रसायनों का ही उपयोग करें।\n` +
          `• **सुरक्षा दिशानिर्देश:** गलत रसायन या अनधिकृत मात्रा से फसल जलने (Phytotoxicity), पर्यावरण प्रदूषण और मानव स्वास्थ्य को गंभीर खतरा हो सकता है।\n` +
          `• **अनुशंसा:** दवा के कंटेनर पर छपे आधिकारिक CIBRC लेबल एवं लीफलेट को ध्यानपूर्वक पढ़ें अथवा अपने स्थानीय **कृषि विज्ञान केंद्र (KVK)** या ब्लॉक कृषि विस्तार अधिकारी से संपर्क करें।`
      : `⚠️ **Chemical Safety Notice (Unverified / Unknown Substance):**\n\n` +
          `Krishi Setu strictly does not provide dosage or spraying recommendations for unidentified, unregistered, or unverified chemical substances.\n\n` +
          `• **CIBRC Approval Mandate:** Only use chemical formulations holding official label-claim registration from the Central Insecticides Board & Registration Committee (CIBRC).\n` +
          `• **Safety Warning:** Unverified agrochemicals or improper doses can cause severe crop phytotoxicity, toxic residues, and environmental hazards.\n` +
          `• **Expert Referral:** Always verify the active ingredient, target pest, dosage, and Pre-Harvest Interval (PHI) on the official CIBRC-approved product container label, or consult your nearest **Krishi Vigyan Kendra (KVK)** agronomist before spraying.`;
  }

  return null;
}

export interface ResolvedAgriContext {
  effectiveCrop: string;
  detectedQueryCrop: string | null;
  historyCrop: string | null;
  historyTopic: string | null;
  isFollowUp: boolean;
  isExplicitCropChange: boolean;
  isTreatmentOrSymptomQuery: boolean;
  effectiveSearchQuery: string;
}

export const KNOWN_CROPS_MAP: Record<string, string[]> = {
  Tomato: ['tomato', 'tomatoes', 'टमाटर'],
  Soybean: ['soybean', 'सोयाबीन', 'soya'],
  Wheat: ['wheat', 'गेहूं', 'gehu', 'गेहू'],
  Paddy: ['paddy', 'rice', 'धान', 'चावल'],
  Mustard: ['mustard', 'सरसों', 'राई', 'sarson'],
  Chickpea: ['chickpea', 'gram', 'चना', 'चने'],
  Cotton: ['cotton', 'कपास'],
  Chilli: ['chilli', 'chili', 'मिर्च', 'mirchi'],
  Maize: ['maize', 'corn', 'मक्का', 'makka'],
  Potato: ['potato', 'potatoes', 'आलू'],
  Onion: ['onion', 'onions', 'प्याज', 'कांदा'],
  Garlic: ['garlic', 'लहसुन'],
};

export function detectCropInText(text: string): string | null {
  const norm = text.toLowerCase();
  for (const [crop, keywords] of Object.entries(KNOWN_CROPS_MAP)) {
    if (keywords.some((kw) => norm.includes(kw))) {
      return crop;
    }
  }
  return null;
}

export function isTreatmentOrActionQuery(q: string): boolean {
  const treatmentKeywords = [
    'इलाज', 'उपचार', 'दवा', 'दवाई', 'दवाएं', 'दवाइयां', 'छिड़काव', 'स्प्रे',
    'क्या करें', 'क्या करना', 'अब क्या', 'आगे क्या', 'मात्रा', 'डालें', 'डालूं', 'डालना',
    'क्यों हो रहा', 'क्यों होता', 'कारण क्या', 'कारण', 'रोकथाम', 'बचाव',
    'treat', 'treatment', 'cure', 'spray', 'medicine', 'chemical', 'pesticide',
    'what should i do', 'what to do', 'what next', 'how to control', 'dosage', 'dose',
    'how much', 'why is this', 'why does this', 'cause of this', 'how do i',
  ];
  return treatmentKeywords.some((kw) => q.includes(kw));
}

export function hasDeicticReference(q: string): boolean {
  const deicticWords = [
    'इसका', 'इसकी', 'इसके', 'इसमें', 'इन्हें', 'इनका', 'इनकी', 'इनके',
    'यह', 'ये', 'ऐसा', 'ऐसी', 'ऐसे',
    'it', 'this', 'these', 'its', 'that', 'them',
  ];
  const tokens = q.split(/[\s,?.!।॥]+/);
  return (
    tokens.some((t) => deicticWords.includes(t)) ||
    q.includes('इसका') || q.includes('इसकी') || q.includes('इसके') || q.includes('इसमें') ||
    q.includes('how do i treat it') || q.includes('how to treat it') || q.includes('spray on it') ||
    q.includes('what should i do') || q.includes('what to do next')
  );
}

/**
 * Multi-turn chat ke dauran pichhli conversation history se active fasal/topic resolve karta hai
 */
export function resolveConversationContext(
  userQuery: string,
  farmerContext?: FarmerContext,
  history?: ChatMessage[]
): ResolvedAgriContext {
  const q = userQuery.toLowerCase().trim();
  const detectedQueryCrop = detectCropInText(q);

  let historyCrop: string | null = null;
  let historyTopic: string | null = null;

  if (history && history.length > 0) {
    // Bounded history ko peeche se check karein (pichhle 6 messages)
    const recent = history.slice(-6);
    for (let i = recent.length - 1; i >= 0; i--) {
      const content = recent[i].content.toLowerCase();
      if (!historyCrop) {
        historyCrop = detectCropInText(content);
      }
      if (!historyTopic) {
        if (
          content.includes('leaf') || content.includes('leaves') ||
          content.includes('पत्ता') || content.includes('पत्ते') || content.includes('पत्ती') ||
          content.includes('yellow') || content.includes('पीला') ||
          content.includes('curl') || content.includes('blight') ||
          content.includes('मरोड़िया') || content.includes('झुलसा') ||
          content.includes('chlorosis') || content.includes('mosaic')
        ) {
          historyTopic = 'FOLIAR_DISEASE';
        } else if (
          content.includes('irrigation') || content.includes('सिंचाई') ||
          content.includes('cri') || content.includes('water') || content.includes('awd')
        ) {
          historyTopic = 'IRRIGATION';
        } else if (
          content.includes('fertilizer') || content.includes('खाद') ||
          content.includes('urea') || content.includes('dap') || content.includes('npk')
        ) {
          historyTopic = 'FERTILIZER';
        } else if (
          content.includes('mandi') || content.includes('मंडी') ||
          content.includes('bhav') || content.includes('price')
        ) {
          historyTopic = 'MANDI';
        } else if (
          content.includes('scheme') || content.includes('योजना') ||
          content.includes('pmfby') || content.includes('kcc') || content.includes('pm kisan')
        ) {
          historyTopic = 'SCHEME';
        }
      }
    }
  }

  const isTreatment = isTreatmentOrActionQuery(q);
  const isDeictic = hasDeicticReference(q);

  const isOperationFollowUp =
    (q.includes('खाद') || q.includes('fertilizer') || q.includes('सिंचाई') || q.includes('irrigation')) &&
    !detectedQueryCrop &&
    !!historyCrop;

  const isFollowUp = (isDeictic || isTreatment || isOperationFollowUp) && !detectedQueryCrop && !!historyCrop;
  const isExplicitCropChange = !!detectedQueryCrop && !!historyCrop && detectedQueryCrop !== historyCrop;

  let effectiveCrop = '';
  if (detectedQueryCrop) {
    effectiveCrop = detectedQueryCrop;
  } else if (isFollowUp && historyCrop) {
    effectiveCrop = historyCrop;
  } else if (historyCrop) {
    effectiveCrop = historyCrop;
  } else if (farmerContext?.cropName) {
    effectiveCrop = farmerContext.cropName;
  } else if (farmerContext?.primaryCrops && farmerContext.primaryCrops.length > 0) {
    effectiveCrop = farmerContext.primaryCrops[0];
  }

  const effectiveSearchQuery =
    isFollowUp && effectiveCrop
      ? `${effectiveCrop} ${historyTopic || ''} ${userQuery}`.trim()
      : userQuery;

  return {
    effectiveCrop,
    detectedQueryCrop,
    historyCrop,
    historyTopic,
    isFollowUp,
    isExplicitCropChange,
    isTreatmentOrSymptomQuery: isTreatment,
    effectiveSearchQuery,
  };
}

/**
 * AI Sahayak ka main entry point: safety check -> domain context gather -> Gemini Live -> Offline Engine fallback
 */
export async function processAgriQuery(
  userQuery: string,
  language: 'en' | 'hi' = 'en',
  farmerContext?: FarmerContext,
  history?: ChatMessage[]
): Promise<AiChatResponse> {
  const q = userQuery.toLowerCase().trim();
  const isHindi = language === 'hi' || /[\u0900-\u097F]/.test(userQuery);

  // Conversation history ke aadhar par topic/crop context resolve karein
  const resolved = resolveConversationContext(userQuery, farmerContext, history);
  const effectiveContext: FarmerContext = {
    ...farmerContext,
    cropName: resolved.effectiveCrop || farmerContext?.cropName,
  };

  // 1. Pehle banned pesticides, restricted chemicals (Monocrotophos), aur unknown chemicals ka safety check karein
  const safetyWarning =
    checkSafetyAlert(userQuery, isHindi) ||
    checkMonocrotophosSafety(userQuery, isHindi) ||
    checkUnknownChemicalSafety(userQuery, isHindi);
  if (safetyWarning) {
    return {
      reply: safetyWarning,
      response: safetyWarning,
      category: 'SAFETY_ALERT',
      mode: 'EXPERT_AGRONOMIC_ENGINE',
      sources: ['Insecticides Act, 1968', 'CIBRC Statutory Guidelines', 'PPQS Gazette Notifications'],
      suggestedQuestions: getSuggestedQuestions(isHindi),
      disclaimer: isHindi ? AGRI_DISCLAIMER_HI : AGRI_DISCLAIMER_EN,
    };
  }

  // 2. Krishi Setu ke domain services (Soil, Mandi, Weather, Schemes, Crop) se context ikattha karein
  const integratedContext = await gatherKrishiSetuContext(resolved.effectiveSearchQuery, effectiveContext);

  // 3. Check karein ki valid Gemini API key configured hai ya nahi
  const geminiKey = process.env.GEMINI_API_KEY;

  if (geminiKey && geminiKey.trim().length > 10 && !geminiKey.startsWith('REPLACE')) {
    try {
      // Dynamic model verification (gemini-3.8-flash, gemini-3.5-flash-lite aadi check karta hai)
      const verification = await verifyAndSelectGeminiModel(geminiKey.trim(), process.env.GEMINI_MODEL);
      const activeModel = verification.selectedModel;

      const geminiReply = await queryGeminiApi(
        userQuery,
        geminiKey.trim(),
        activeModel,
        language,
        effectiveContext,
        history,
        integratedContext,
        resolved
      );

      if (geminiReply) {
        return {
          reply: geminiReply,
          response: geminiReply,
          category: 'GEMINI_AI',
          mode: 'GEMINI_LIVE',
          modelName: activeModel,
          sources: [
            `Google Gemini (${activeModel})`,
            'ICAR Research Advisories',
            'CIBRC Label Claim Standards',
            ...integratedContext.attributions,
          ],
          suggestedQuestions: getSuggestedQuestions(isHindi),
          disclaimer: isHindi ? AGRI_DISCLAIMER_HI : AGRI_DISCLAIMER_EN,
        };
      }
    } catch (err: any) {
      if (process.env.NODE_ENV !== 'test') {
        console.warn(
          `[AI Sahayak] Gemini API call failed (${err?.response?.status || err?.message || 'unknown'}). Falling back to Expert Agronomic Engine.`
        );
      }
    }
  }

  // 4. Built-in Expert Agronomic Engine Fallback (agar Gemini key missing ho ya API fail ho)
  return queryExpertEngine(q, isHindi, effectiveContext, history, integratedContext, resolved);
}

/**
 * Grounded system prompt banakar Google Gemini API ko request bhejta hai.
 */
export async function queryGeminiApi(
  userPrompt: string,
  apiKey: string,
  modelName: string = 'gemini-3.8-flash',
  language: string = 'en',
  context?: FarmerContext,
  history?: ChatMessage[],
  providedContext?: IntegratedAgriContext,
  resolvedContext?: ResolvedAgriContext
): Promise<string | null> {
  const isHindi = language === 'hi' || /[\u0900-\u097F]/.test(userPrompt);
  const resolved = resolvedContext || resolveConversationContext(userPrompt, context, history);
  const activeCrop = resolved.effectiveCrop || context?.cropName || context?.primaryCrops?.[0] || 'Unspecified';

  // Curated ICAR knowledge aur Krishi Setu domain services ka context ikattha karein
  const searchPrompt = resolved.effectiveSearchQuery || userPrompt;
  const curatedDocs = findRelevantAgriKnowledge(searchPrompt);
  const integratedContext = providedContext || (await gatherKrishiSetuContext(searchPrompt, context));

  let groundingText = '';
  if (curatedDocs.length > 0) {
    groundingText += '\nCurated ICAR Grounding:\n' + curatedDocs.map((d) => `• ${d.title}: ${d.summary} Steps: ${d.steps.join('; ')}`).join('\n');
  }
  if (integratedContext.soilSummary) {
    groundingText += `\n${integratedContext.soilSummary}`;
  }
  if (integratedContext.mandiSummary) {
    groundingText += `\n${integratedContext.mandiSummary}`;
  }
  if (integratedContext.weatherSummary) {
    groundingText += `\n${integratedContext.weatherSummary}`;
  }
  if (integratedContext.schemesSummary) {
    groundingText += `\n${integratedContext.schemesSummary}`;
  }
  if (integratedContext.cropSuitabilitySummary) {
    groundingText += `\n${integratedContext.cropSuitabilitySummary}`;
  }

  const systemInstruction = `You are Krishi Setu AI Sahayak (कृषि सेतु एआई सहायक), an authoritative, practical, and empathetic Agricultural Expert Assistant for Indian farmers.

Your Core Competencies:
1. Crop selection, cultivation, certified seed rates, and seed treatment (Trichoderma, Rhizobium, Azotobacter, FIR method).
2. Soil health, pH management (Gypsum for sodic/alkali soil, Lime for acid soil), organic carbon, and balanced NPK fertilizers (4R nutrient stewardship).
3. Irrigation management (CRI stage in wheat, Alternate Wetting and Drying AWD in paddy, drip/sprinkler).
4. Crop disease and pest diagnosis: Distinguish viral, bacterial, and fungal symptoms. Never diagnose with certainty from incomplete symptoms; ask 2-3 focused clarifying questions (e.g. leaf underside, spot rings, growth stage).
5. Integrated Pest Management (IPM): Monitoring thresholds, pheromone/sticky traps, biological agents (Neem oil, Beauveria, Trichoderma). Strictly zero tolerance for banned chemicals (e.g., Endosulfan, Paraquat, Phorate).
6. Weather-based decisions: Rain forecast spray delays, frost protection (light irrigation/smoke), heat stress mitigation (potassium nitrate spray).
7. Harvesting & post-harvest storage: 10-12% moisture for grains to prevent mold, hermetic storage (PICS bags).
8. Organic and natural farming: Jeevamrit, Beejamrit, Dashparni ark, and natural bio-fertilizers.
9. Agricultural machinery & modern farming: Happy Seeder, Super Seeder, Laser Land Leveler, drone spraying guidelines.
10. Horticulture: Vegetables (Tomato, Onion, Potato, Chilli, Garlic) and fruits.
11. Dairy & Livestock: Balanced ration (TMR), 40-50g mineral mixture/day, clean full-hand milking, mastitis hygiene, vaccination schedules.
12. Government schemes: PM-KISAN, PMFBY (72-hour claim window), KCC (4% effective interest), PMKSY.
13. Farm marketing: Net Mandi Realization (Modal price minus transport and handling fees) and e-NAM trading.

Farmer Context:
- State: ${context?.state || 'Madhya Pradesh'}
- District: ${context?.district || 'Indore'}
- Crop: ${activeCrop}
- Sowing Date / Growth Stage: ${context?.sowingDate || context?.cropStage || 'Unspecified'}
- Soil: ${context?.soilType || 'Black / Alluvial soil'}
- Landholding: ${context?.farmSizeAcres ? `${context.farmSizeAcres} acres` : 'Smallholder farm'}
${groundingText}

Adaptive Response Framework:
- Language: Respond naturally in the language used by the farmer (${isHindi ? 'Hindi in clean Devanagari script' : 'Clear, simple English'}). Avoid heavy English technical jargon in Hindi without explaining it in brackets.
- Follow-ups: Allow follow-up questions naturally; do not ask the farmer to repeat crop or location already established in the conversation.
- Contextual Follow-up Guidance: When the farmer asks a brief follow-up question (e.g. 'इसका इलाज क्या है?', 'How do I treat it?', 'इसमें क्या दवा डालें?', 'अब क्या करना चाहिए?') regarding an unconfirmed crop disease or symptom discussed in recent turns:
  * Preserve the established crop context (${activeCrop}).
  * If the specific disease has not yet been confirmed, state clearly that the disease is not yet confirmed.
  * Ask 2–3 structured diagnostic questions to differentiate the probable causes (e.g., upward leaf curling and stunting for Leaf Curl virus; concentric rings for Early Blight; water-soaked decay for Late Blight; or interveinal yellowing for nutrient deficiency).
  * Recommend immediate, safe, non-chemical pest monitoring (such as 15–20 yellow sticky traps per acre) and sanitation (removing infected leaves).
  * Do NOT invent a confirmed diagnosis and do NOT prescribe chemical pesticides or speculative dosages before the exact disease is identified.
- Structured Answers for Complex Farming Questions (Pests, Diseases, Soil, Irrigation, Fertilization, Storage):
  1. सीधा जवाब / Direct Answer (1–3 simple, reassuring sentences)
  2. क्या करना चाहिए? / Action Plan (Numbered, practical steps in logical order)
  3. कब और कितना? / Dosage & Timing (Exact verified quantities, water ratios, and growth stages — only when scientifically justified by ICAR/CIBRC)
  4. सावधानी / Precautions (Crucial mistakes, safety warnings, Pre-Harvest Interval (PHI) waiting period)
  5. आसान भाषा में कारण / Why This Works (Simple explanation in everyday terms of how this helps the crop/soil)
  6. स्रोत / Source & Advisory (ICAR Institute, KVK, or SAU citation, and when to consult local KVK)
- Adaptive Conciseness: Keep simple, brief factual questions concise and direct. Do NOT force the entire 6-part structure if the question is short (e.g., "What is CRI?", "Wheat sowing date?").
- Non-Agricultural Questions: Politely decline questions outside farming, livestock, soil, weather, mandi, and agricultural schemes.
- Scientific Safety: Never invent pesticide dosages. If an unfamiliar, unregistered, or unknown chemical is mentioned, instruct the farmer to check the approved CIBRC product label and consult their local KVK before spraying.`;

  // Agar conversation history bheji gayi ho toh Gemini contents array tayyar karein
  const contentsPayload: Array<{ role: string; parts: Array<{ text: string }> }> = [];

  if (history && history.length > 0) {
    // Pichhle 6 turns tak ki conversation history shamil karein
    const recentHistory = history.slice(-6);
    for (const msg of recentHistory) {
      const mappedRole = msg.role === 'assistant' || msg.role === 'model' ? 'model' : 'user';
      contentsPayload.push({
        role: mappedRole,
        parts: [{ text: msg.content }],
      });
    }
  }

  // Ant mein current user sawal jodein
  contentsPayload.push({
    role: 'user',
    parts: [{ text: userPrompt }],
  });

  // Security: Gemini API key URL query ki jagah x-goog-api-key HTTP header mein bhejein
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`;

  const response = await axios.post(
    url,
    {
      system_instruction: {
        parts: [{ text: systemInstruction }],
      },
      contents: contentsPayload,
      generationConfig: {
        temperature: 0.25,
        maxOutputTokens: 1000,
      },
    },
    {
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      timeout: 9000,
    }
  );

  const text = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
  return text ? text.trim() : null;
}

/**
 * Kheti se bahar (non-agricultural) sawalon ko pehchanta hai taaki vinamrata se scope boundary bata sake
 */
export function isNonAgriQuery(q: string): boolean {
  const nonAgriPatterns = [
    'capital of', 'prime minister', 'president of', 'cricket', 'football', 'movie', 'cinema',
    'bollywood', 'hollywood', 'song', 'lyrics', 'python', 'javascript', 'html', 'css',
    'coding', 'software', 'bitcoin', 'crypto', 'stock market', 'sensex', 'nifty',
    'recipe for cake', 'cook pizza', 'car repair', 'smartphone', 'mobile recharge',
    'how to hack', 'translate into french', 'tell me a joke', 'who are you',
    'राजधानी', 'क्रिकेट', 'फिल्म', 'गाना', 'सिनेमा', 'कंप्यूटर', 'पायथन', 'सॉफ्टवेयर',
  ];
  return nonAgriPatterns.some((pattern) => q.includes(pattern));
}

/**
 * Curated ICAR knowledge item ko adaptive 6-part farmer-friendly format mein dhalta hai
 */
export function formatAgriKnowledgeItem(item: AgriKnowledgeItem, isHindi: boolean): AiChatResponse {
  const timingDosageHi =
    item.stepsHi.find((s) => s.includes('ग्राम') || s.includes('किग्रा') || s.includes('लीटर') || s.includes('दिन') || s.includes('%')) ||
    'अनुशंसित अवस्था एवं वैज्ञानिक मात्रा अनुसार प्रयोग करें।';
  const timingDosageEn =
    item.steps.find((s) => s.includes('g/') || s.includes('kg') || s.includes('ml') || s.includes('days') || s.includes('%')) ||
    'Apply strictly at the verified growth stage and dosage.';

  const replyText = isHindi
    ? `**${item.titleHi}**\n\n` +
      `**1. सीधा जवाब:**\n${item.summaryHi}\n\n` +
      `**2. क्या करना चाहिए? (कदम-दर-कदम):**\n` +
      item.stepsHi.map((s, idx) => `${idx + 1}. ${s}`).join('\n') + '\n\n' +
      `**3. कब और कितना? (मात्रा व समय):**\n• ${timingDosageHi}\n\n` +
      `**4. मुख्य सावधानियां:**\n` +
      item.precautionsHi.map((p) => `• ${p}`).join('\n') + '\n\n' +
      `**5. आसान भाषा में कारण:**\n` +
      `वैज्ञानिक पद्धति अपनाने से फसल का स्वास्थ्य सुधरता है, अवांछित लागत कम होती है और पैदावार में वृद्धि होती है।\n\n` +
      `**6. स्रोत एवं KVK परामर्श:**\n` +
      `• स्रोत: ${item.sources.join(', ')}\n` +
      `• KVK सलाह: ${item.kvkAdvisoryHi}`
    : `**${item.title}**\n\n` +
      `**1. Direct Answer:**\n${item.summary}\n\n` +
      `**2. Recommended Action Plan:**\n` +
      item.steps.map((s, idx) => `${idx + 1}. ${s}`).join('\n') + '\n\n' +
      `**3. Timing & Application Rate:**\n• ${timingDosageEn}\n\n` +
      `**4. Precautions & Safety:**\n` +
      item.precautions.map((p) => `• ${p}`).join('\n') + '\n\n' +
      `**5. Why It Works (Simple Science):**\n` +
      `Applying verified scientific practices safeguards crop vigor, reduces input costs, and optimizes harvest yield.\n\n` +
      `**6. Source & Expert Advisory:**\n` +
      `• Sources: ${item.sources.join(', ')}\n` +
      `• KVK Advisory: ${item.kvkAdvisory}`;

  return {
    mode: 'EXPERT_AGRONOMIC_ENGINE',
    category: item.domain,
    reply: replyText,
    response: replyText,
    sources: [...item.sources, 'ICAR Benchmark Package of Practices'],
    suggestedQuestions: getSuggestedQuestions(isHindi),
    disclaimer: isHindi ? AGRI_DISCLAIMER_HI : AGRI_DISCLAIMER_EN,
  };
}

/**
 * Built-in deterministic agronomic knowledge engine (Offline Fallback).
 * Sabhi 15 domains ko verified ICAR/SAU salah aur multi-turn context ke saath handle karta hai.
 */
export function queryExpertEngine(
  q: string,
  isHindi: boolean,
  context?: FarmerContext,
  history?: ChatMessage[],
  integratedContext?: IntegratedAgriContext,
  resolvedContext?: ResolvedAgriContext
): AiChatResponse {
  const resolved = resolvedContext || resolveConversationContext(q, context, history);

  // Follow-up sawalon ke liye chat history se context nikalna
  let inferredCrop = resolved.effectiveCrop;
  let inferredLocation = context?.district || context?.state || '';

  if (history && history.length > 0 && !inferredLocation) {
    const combinedHistory = history.map((h) => h.content.toLowerCase()).join(' ');
    if (combinedHistory.includes('indore') || combinedHistory.includes('इंदौर')) inferredLocation = 'Indore';
    else if (combinedHistory.includes('bhopal') || combinedHistory.includes('भोपाल')) inferredLocation = 'Bhopal';
  }
  const crop = inferredCrop;
  const state = context?.state || 'Madhya Pradesh';
  const district = context?.district || inferredLocation || 'Indore';

  // ── 0. Non-Agricultural (Kheti se Bahar ke) Sawalon ki Jaanch ───────────────
  if (isNonAgriQuery(q)) {
    const replyText = isHindi
      ? `नमस्ते किसान साथी! मैं कृषि सेतु का समर्पित कृषि सलाहकार (AI Sahayak) हूँ।\n\n` +
        `मैं केवल खेती, फसल सुरक्षा, खाद-बीज, सिंचाई, पशुपालन, मौसम, मंडी भाव और सरकारी कृषि योजनाओं से संबंधित प्रश्नों के उत्तर दे सकता हूँ।\n\n` +
        `कृपया अपनी फसल, मिट्टी या पशुपालन से जुड़ा कोई भी प्रश्न पूछें।`
      : `Hello farmer friend! I am Krishi Setu's dedicated Agricultural Advisor (AI Sahayak).\n\n` +
        `I specialize exclusively in farming, crop protection, soil health, irrigation, livestock care, weather forecasts, mandi prices, and government agricultural schemes.\n\n` +
        `Please feel free to ask any farming or agriculture-related question!`;

    return {
      mode: 'EXPERT_AGRONOMIC_ENGINE',
      category: 'OUT_OF_SCOPE',
      reply: replyText,
      response: replyText,
      sources: ['Krishi Setu Agricultural Advisory Scope'],
      suggestedQuestions: getSuggestedQuestions(isHindi),
      disclaimer: isHindi ? AGRI_DISCLAIMER_HI : AGRI_DISCLAIMER_EN,
    };
  }

  // ── 1. Soybean Peela Padna (YMV Virus vs Iron Chlorosis) ───────────────────
  const isTomatoQuery =
    !resolved.isExplicitCropChange && (q.includes('tomato') || q.includes('tomatoes') || q.includes('टमाटर') || crop === 'Tomato');

  const isSoybeanMatch =
    !isTomatoQuery &&
    (q.includes('soybean') || q.includes('सोयाबीन') || crop === 'Soybean') &&
    (q.includes('yellow') ||
      q.includes('पीला') ||
      q.includes('पीली') ||
      q.includes('पीले') ||
      q.includes('chlorosis') ||
      q.includes('mosaic') ||
      (resolved.isFollowUp && (resolved.historyTopic === 'FOLIAR_DISEASE' || crop === 'Soybean')));

  if (isSoybeanMatch) {
    const isDirectFollowUpTreatment =
      resolved.isFollowUp &&
      (q.includes('दवा') || q.includes('इलाज') || q.includes('treat') || q.includes('spray') || q.includes('क्या करें') || q.includes('do'));

    const directAnswerHi = isDirectFollowUpTreatment
      ? `आप सोयाबीन की पत्तियों के पीलेपन के उपचार (दवा) के बारे में पूछ रहे हैं।\n\nसोयाबीन में पत्तियों का पीलापन मुख्यतः दो कारणों से होता है: सफेद मक्खी द्वारा फैलने वाला पीला मोजेक वायरस (YMV) अथवा अधिक pH व चूनेदार मिट्टी में आयरन (लौह तत्व) की कमी (Iron Chlorosis)। दोनों की पहचान कर उचित प्रबंधन करना आवश्यक है।`
      : `सोयाबीन में पत्तियों का पीलापन मुख्यतः दो कारणों से होता है: सफेद मक्खी द्वारा फैलने वाला पीला मोजेक वायरस (YMV) अथवा अधिक pH व चूनेदार मिट्टी में आयरन (लौह तत्व) की कमी (Iron Chlorosis)। दोनों की पहचान कर उचित प्रबंधन करना आवश्यक है।`;

    const directAnswerEn = isDirectFollowUpTreatment
      ? `You are asking about the treatment/spray for soybean leaf yellowing.\n\nSoybean leaf yellowing is primarily triggered by two distinct issues: Whitefly-transmitted Yellow Mosaic Virus (YMV), or Iron Deficiency Chlorosis occurring in high pH calcareous soils. Differential diagnosis is critical before spraying.`
      : `Soybean leaf yellowing is primarily triggered by two distinct issues: Whitefly-transmitted Yellow Mosaic Virus (YMV), or Iron Deficiency Chlorosis occurring in high pH calcareous soils. Differential diagnosis is critical.`;

    const replyText = isHindi
      ? `**सोयाबीन की पत्तियों में पीलापन: लक्षण, पहचान एवं उपचार (ICAR दिशानिर्देश)**\n\n` +
        `**1. सीधा जवाब:**\n` +
        `${directAnswerHi}\n\n` +
        `**2. क्या करना चाहिए? (कदम-दर-कदम):**\n` +
        `1. सफेद मक्खी (YMV) नियंत्रण: प्रति एकड़ 15-20 पीले चिपचिपे ट्रैप (Yellow Sticky Traps) लगाएं। नीम का तेल (10,000 ppm) 2-3 मिली/लीटर का छिड़काव करें। यदि प्रकोप अधिक हो तो थायमेथॉक्सम 25% WG 80 ग्राम/एकड़ का छिड़काव करें।\n` +
        `2. आयरन क्लोरोसिस उपचार: फेरस सल्फेट (19%) 5 ग्राम + साइट्रिक एसिड (नींबू सत्त) 1 ग्राम प्रति लीटर पानी में मिलाकर सुबह के समय छिड़काव करें।\n\n` +
        `**3. कब और कितना? (मात्रा व समय):**\n` +
        `• फेरस सल्फेट 5 ग्राम/लीटर + नींबू सत्त 1 ग्राम/लीटर (धूप तेज होने से पूर्व छिड़काव करें)।\n` +
        `• थायमेथॉक्सम 25% WG 80 ग्राम प्रति एकड़ (सफेद मक्खी की संख्या आर्थिक क्षति स्तर ETL पार करने पर)।\n\n` +
        `**4. मुख्य सावधानियां:**\n` +
        `• अधिक यूरिया न डालें क्योंकि सोयाबीन अपनी जड़ों की ग्रंथियों (Rhizobium) से नाइट्रोजन का स्थिरीकरण स्वयं करती है।\n` +
        `• प्रारंभिक अवस्था में रोगग्रस्त मोजेक पौधों को उखाड़कर तुरंत नष्ट करें।\n\n` +
        `**5. आसान भाषा में कारण:**\n` +
        `सफेद मक्खी रस चूसकर वायरस फैलाती है, और क्षारीय मिट्टी में मौजूद लोहा पौधे की जड़ों को सुलभ नहीं हो पाता। पत्तियों पर सीधे छिड़काव से तुरंत क्लोरोफिल बनता है।\n\n` +
        `**6. स्रोत एवं KVK परामर्श:**\n` +
        `• संदर्भ: ICAR-भारतीय सोयाबीन अनुसंधान संस्थान (IISR), इंदौर एवं NCIPM दिशानिर्देश।\n` +
        `• KVK सलाह: यदि पीलापन पूरे खेत में तेजी से फैल रहा हो तो पत्ती का ताजा नमूना तुरंत नजदीकी KVK में दिखाएं।`
      : `**Soybean Leaf Yellowing: Differential Diagnosis & Remediation (ICAR Guidelines)**\n\n` +
        `**1. Direct Answer:**\n` +
        `${directAnswerEn}\n\n` +
        `**2. Recommended Action Plan:**\n` +
        `1. For Whitefly / YMV: Install 15–20 yellow sticky traps per acre. Spray Neem oil (10,000 ppm) @ 2-3 ml/L. If threshold is breached, spray Thiamethoxam 25% WG @ 80g/acre.\n` +
        `2. For Iron Chlorosis: Foliar spray of Ferrous Sulphate (19%) @ 5 g/L + Citric Acid @ 1 g/L during cool morning hours.\n\n` +
        `**3. Timing & Application Rate:**\n` +
        `• Ferrous Sulphate: 5 g/L + Citric Acid 1 g/L applied early morning.\n` +
        `• Thiamethoxam 25% WG: 80 g/acre dissolved in 200 L water.\n\n` +
        `**4. Precautions & Safety:**\n` +
        `• Avoid excess urea; soybean fixes its own nitrogen through Rhizobium root nodules.\n` +
        `• Rouge out early infected YMV plants to prevent secondary whitefly transmission.\n\n` +
        `**5. Why It Works (Simple Science):**\n` +
        `Whiteflies vector viral particles, whereas high soil calcium locks iron into an insoluble form. Foliar sprays bypass root lockout.\n\n` +
        `**6. Source & Expert Referral:**\n` +
        `• Sources: ICAR-IISR Indore Package of Practices, NCIPM Protocols.\n` +
        `• KVK Referral: Take a fresh leaf sample to your local KVK for microscopic viral confirmation if symptoms persist.`;

    return {
      mode: 'EXPERT_AGRONOMIC_ENGINE',
      category: 'DISEASE_DIAGNOSIS',
      reply: replyText,
      response: replyText,
      sources: ['ICAR-Indian Institute of Soybean Research (IISR), Indore', 'NCIPM Protocols'],
      suggestedQuestions: getSuggestedQuestions(isHindi),
      disclaimer: isHindi ? AGRI_DISCLAIMER_HI : AGRI_DISCLAIMER_EN,
    };
  }

  // ── 2. Tamatar Ke Patte Peela Padna / Rog (Diagnosis vs Treatment Check) ────
  if (
    isTomatoQuery &&
    (q.includes('disease') ||
      q.includes('leaf') ||
      q.includes('leaves') ||
      q.includes('foliage') ||
      q.includes('पत्ता') ||
      q.includes('पत्ते') ||
      q.includes('पत्ती') ||
      q.includes('पत्तियां') ||
      q.includes('पत्तियों') ||
      q.includes('yellow') ||
      q.includes('yellowing') ||
      q.includes('पीला') ||
      q.includes('पीली') ||
      q.includes('पीले') ||
      q.includes('पीलापन') ||
      q.includes('curl') ||
      q.includes('curling') ||
      q.includes('मरोड़िया') ||
      q.includes('blight') ||
      q.includes('झुलसा') ||
      q.includes('spot') ||
      q.includes('spots') ||
      q.includes('धब्बे') ||
      q.includes('रोग') ||
      resolved.isFollowUp)
  ) {
    const hasSpecificSymptoms =
      q.includes('curl') ||
      q.includes('curling') ||
      q.includes('मरोड़िया') ||
      q.includes('blight') ||
      q.includes('झुलसा') ||
      q.includes('target') ||
      q.includes('छल्ले') ||
      q.includes('black spot') ||
      q.includes('काले धब्बे');

    if (!hasSpecificSymptoms) {
      // Lakshan viral leaf curl, fungal blight ya nutrient kami alag karne ke liye kaafi nahi: diagnostic sawal poochhein
      const directAnswerHi = resolved.isFollowUp
        ? `आप टमाटर की पत्तियों की बीमारी के इलाज के बारे में पूछ रहे हैं।\n\nअभी बीमारी की पुष्टि नहीं हुई है। टमाटर में पत्तियों का पीला पड़ना कई भिन्न कारणों से हो सकता है—जैसे विषाणु जनित मरोड़िया रोग (ToLCV), कवक जनित झुलसा (Early/Late Blight), या मिट्टी में सूक्ष्म पोषक तत्वों की कमी। बिना सटीक लक्षण जाने दवा का छिड़काव करने से फसल को नुकसान हो सकता है।`
        : `टमाटर में पत्तियों का पीला पड़ना कई भिन्न कारणों से हो सकता है—जैसे विषाणु जनित मरोड़िया रोग (ToLCV), कवक जनित झुलसा (Early/Late Blight), या मिट्टी में सूक्ष्म पोषक तत्वों की कमी। बिना सटीक लक्षण जाने दवा का छिड़काव करने से फसल को नुकसान हो सकता है।`;

      const directAnswerEn = resolved.isFollowUp
        ? `You are asking about the treatment for tomato foliar disease.\n\nSpecific disease diagnosis is not yet confirmed. Tomato leaves turning yellow can indicate distinct problems—such as viral Leaf Curl (ToLCV), fungal Blights (Early or Late Blight), or micronutrient deficiencies. Accurate symptom differentiation is required before prescribing any chemical treatment.`
        : `Tomato leaves turning yellow can indicate distinct problems—such as viral Leaf Curl (ToLCV), fungal Blights (Early or Late Blight), or micronutrient deficiencies. Accurate symptom differentiation is required before prescribing any chemical treatment.`;

      const replyText = isHindi
        ? `**टमाटर की पत्तियों में पीलापन: लक्षण पहचान एवं नैदानिक प्रश्न (ICAR-IIVR प्रोटोकॉल)**\n\n` +
          `**1. सीधा जवाब:**\n` +
          `${directAnswerHi}\n\n` +
          `**2. लक्षण स्पष्ट करने हेतु 3 मुख्य प्रश्न (कृपया अपने खेत में जांचें):**\n` +
          `1. **पत्तियों का मुड़ना (Leaf Curl):** क्या पत्तियां ऊपर की तरफ मुड़कर प्यालेनुमा हो रही हैं? (यह सफेद मक्खी द्वारा फैलने वाला **लीफ कर्ल मरोड़िया वायरस** हो सकता है)।\n` +
          `2. **गोल छल्लेदार धब्बे (Target Spots):** क्या पत्तियों पर गोल भूरे छल्लेदार धब्बे बन रहे हैं? (यह **अगेती झुलसा / Early Blight** फफूंद का लक्षण है)।\n` +
          `3. **पानी जैसे काले धब्बे (Water-soaked decay):** क्या पत्तियों पर पानी जैसे काले धब्बे दिखाई दे रहे हैं? (यह **पछेती झुलसा / Late Blight** हो सकता है) अथवा क्या नसों के बीच पीलापन है?\n\n` +
          `**3. क्या करना चाहिए? (प्राथमिक कदम):**\n` +
          `• जब तक रोग का प्रकार स्पष्ट न हो, किसी भी रासायनिक कीटनाशक का अंधाधुंध छिड़काव न करें।\n` +
          `• रस-चूसक सफेद मक्खियों की निगरानी के लिए खेत में 15–20 पीले चिपचिपे ट्रैप (Yellow Sticky Traps) प्रति एकड़ लगाएं और रोगग्रस्त निचली पत्तियों को तोड़कर नष्ट करें।\n` +
          `• इन लक्षणों के आधार पर सही उपचार बताया जा सकेगा।\n\n` +
          `**4. स्रोत एवं KVK परामर्श:**\n` +
          `• संदर्भ: ICAR-भारतीय सब्जी अनुसंधान संस्थान (IIVR), वाराणसी एवं ICAR-IIHR Bengaluru.\n` +
          `• KVK सलाह: कृपया उपरोक्त में से सही लक्षण बताएं अथवा पत्ती का ताजा नमूना लेकर नजदीकी कृषि विज्ञान केंद्र (KVK) के पौध रोग विशेषज्ञ से संपर्क करें।`
        : `**Tomato Foliar Yellowing: Diagnostic Assessment (ICAR-IIVR Protocols)**\n\n` +
          `**1. Direct Answer:**\n` +
          `${directAnswerEn}\n\n` +
          `**2. Key Diagnostic Questions (Please inspect your crop):**\n` +
          `1. **Leaf Curling:** Are the leaves curling upward with crinkling? (Tomato Leaf Curl Virus).\n` +
          `2. **Concentric Spot Pattern:** Are there circular dark brown spots with concentric rings? (Early Blight - *Alternaria solani*).\n` +
          `3. **Water-Soaked Decay Patches:** Are there water-soaked dark decay patches or interveinal yellowing?\n\n` +
          `**3. Recommended Initial Steps:**\n` +
          `• Do not apply speculative chemical fungicides or insecticides without identifying the primary cause.\n` +
          `• As a safe preventive step, install 15–20 yellow sticky traps per acre to monitor whitefly vectors and remove heavily diseased lower leaves.\n` +
          `• Based on these confirmed symptoms, verified scientific treatment can be determined.\n\n` +
          `**4. Source & KVK Referral:**\n` +
          `• Sources: ICAR-Indian Institute of Vegetable Research (IIVR), Varanasi; ICAR-IIHR Bengaluru.\n` +
          `• Action: Please clarify which of these symptoms match your plants, or take a fresh leaf sample to your local Krishi Vigyan Kendra (KVK) plant pathology laboratory for definitive confirmation.`;

      return {
        mode: 'EXPERT_AGRONOMIC_ENGINE',
        category: 'DISEASE_DIAGNOSIS',
        reply: replyText,
        response: replyText,
        sources: ['ICAR-Indian Institute of Vegetable Research (IIVR)', 'ICAR-IIHR Bengaluru'],
        suggestedQuestions: getSuggestedQuestions(isHindi),
        disclaimer: isHindi ? AGRI_DISCLAIMER_HI : AGRI_DISCLAIMER_EN,
      };
    }

    const replyText = isHindi
      ? `**टमाटर की पत्ती बीमारियों की पहचान व वैज्ञानिक उपचार (ICAR दिशानिर्देश)**\n\n` +
        `**1. सीधा जवाब:**\n` +
        `टमाटर में पत्तियों का ऊपर की ओर मुड़ना वायरस जनित मरोड़िया रोग (Leaf Curl) है, जबकि पुरानी पत्तियों पर गोल छल्लेदार धब्बे अगेती झुलसा (Early Blight) और ठंडे-गीले मौसम में पानीदार काले धब्बे पछेती झुलसा (Late Blight) फफूंद के लक्षण हैं।\n\n` +
        `**2. क्या करना चाहिए? (कदम-दर-कदम):**\n` +
        `1. मरोड़िया (Leaf Curl): वाहक सफेद मक्खी को रोकने हेतु प्रति एकड़ 15-20 पीले चिपचिपे ट्रैप लगाएं और नीम अर्क (NSKE 5%) या नीम तेल (10,000 ppm @ 2 मिली/लीटर) का छिड़काव करें।\n` +
        `2. झुलसा (Blights): रोगग्रस्त निचली पत्तियों को हटा दें। मैंकोजेब 75% WP 2.5 ग्राम/लीटर अथवा कॉपर ऑक्सीक्लोराइड 50% WP 2.5 ग्राम/लीटर का सुरक्षात्मक छिड़काव करें।\n\n` +
        `**3. कब और कितना? (मात्रा व समय):**\n` +
        `• मैंकोजेब 75% WP: 2.5 ग्राम प्रति लीटर पानी।\n` +
        `• कॉपर ऑक्सीक्लोराइड 50% WP: 2.5 ग्राम प्रति लीटर पानी।\n` +
        `• नीम तेल (10,000 ppm): 2 मिली प्रति लीटर पानी।\n\n` +
        `**4. मुख्य सावधानियां:**\n` +
        `• दवा छिड़काव के बाद 3-5 दिन तक टमाटर की तुड़ाई न करें (PHI अवधि - Pre-Harvest Interval)।\n` +
        `• पौधों के ऊपर से पानी न छिड़कें; पत्तियों को सूखा रखने के लिए ड्रिप सिंचाई अपनाएं।\n\n` +
        `**5. आसान भाषा में कारण:**\n` +
        `झुलसा फंगस नमी मिलने पर तेजी से फैलता है, जबकि मरोड़िया वायरस सफेद मक्खी द्वारा पत्तियों की नसें चूसने से पौधे के रस में प्रवेश करता है।\n\n` +
        `**6. स्रोत एवं KVK परामर्श:**\n` +
        `• संदर्भ: ICAR-भारतीय सब्जी अनुसंधान संस्थान (IIVR), वाराणसी एवं ICAR-IIHR Bengaluru.\n` +
        `• KVK सलाह: सटीक कवकनाशी और छिड़काव समय के लिए स्थानीय KVK उद्यान विशेषज्ञ से संपर्क करें।`
      : `**Tomato Foliar Disease Diagnosis & Management (ICAR-IIVR Protocols)**\n\n` +
        `**1. Direct Answer:**\n` +
        `Tomato leaf curling is viral Tomato Leaf Curl Virus (ToLCV) spread by whiteflies. Concentric rings on lower leaves indicate Early Blight (*Alternaria*), while water-soaked dark decay in cool damp weather signifies Late Blight (*Phytophthora*).\n\n` +
        `**2. Recommended Action Plan:**\n` +
        `1. For Leaf Curl: Install 15–20 yellow sticky traps/acre. Spray Neem oil (10,000 ppm) @ 2 ml/L to suppress whitefly.\n` +
        `2. For Blights: Remove diseased lower leaves. Spray Mancozeb 75% WP @ 2.5 g/L or Copper Oxychloride 50% WP @ 2.5 g/L.\n\n` +
        `**3. Timing & Application Rate:**\n` +
        `• Mancozeb 75% WP: 2.5 g/L in clean water.\n` +
        `• Copper Oxychloride 50% WP: 2.5 g/L applied preventively.\n` +
        `• Neem Oil: 2 ml/L at early vegetative stage.\n\n` +
        `**4. Precautions & Safety:**\n` +
        `• Observe a strict 3–5 day Pre-Harvest Interval (PHI) before picking tomatoes.\n` +
        `• Avoid overhead sprinkler irrigation to keep the leaf canopy dry.\n\n` +
        `**5. Why It Works (Simple Science):**\n` +
        `Fungal spores require free moisture to germinate on leaf surfaces, whereas whitefly vectors transmit viral DNA into leaf phloem.\n\n` +
        `**6. Source & Expert Referral:**\n` +
        `• Sources: ICAR-Indian Institute of Vegetable Research (IIVR), ICAR-IIHR Bengaluru.\n` +
        `• KVK Referral: Consult your district KVK Horticulture specialist for resistant F1 hybrid recommendations.`;

    return {
      mode: 'EXPERT_AGRONOMIC_ENGINE',
      category: 'HORTICULTURE_PROTECTION',
      reply: replyText,
      response: replyText,
      sources: ['ICAR-Indian Institute of Vegetable Research (IIVR)', 'ICAR-IIHR Bengaluru'],
      suggestedQuestions: getSuggestedQuestions(isHindi),
      disclaimer: isHindi ? AGRI_DISCLAIMER_HI : AGRI_DISCLAIMER_EN,
    };
  }

  // ── 3. Gehun Ki Kheti aur Sinchai Ke Charan (CRI Stage aadi) ─────────────────
  const isSpecializedOperation =
    q.includes('happy seeder') || q.includes('हैप्पी सीडर') ||
    q.includes('weed') || q.includes('खरपतवार') || q.includes('herbicide') || q.includes('शाकनाशी') || q.includes('pendimethalin') || q.includes('पेंडीमेथालिन') ||
    q.includes('storage') || q.includes('भंडारण') || q.includes('pics') ||
    q.includes('machinery') || q.includes('यंत्र') || q.includes('पराली');

  if (
    !isSpecializedOperation &&
    (q.includes('wheat') ||
      q.includes('गेहूं') ||
      q.includes('gehu') ||
      (crop === 'Wheat' && !resolved.isExplicitCropChange && (q.includes('irrigation') || q.includes('water') || q.includes('सिंचाई') || q.includes('paani') || q.includes('fertilizer') || q.includes('urea') || q.includes('खाद') || q.includes('यूरिया') || resolved.isFollowUp)))
  ) {
    const isWheatIrrigation =
      q.includes('irrigation') || q.includes('water') || q.includes('सिंचाई') || q.includes('paani') || q.includes('stage') ||
      (resolved.isFollowUp && resolved.historyTopic === 'IRRIGATION' && !q.includes('fertilizer') && !q.includes('urea') && !q.includes('खाद') && !q.includes('यूरिया'));

    const isWheatFertilizer =
      q.includes('fertilizer') || q.includes('urea') || q.includes('खाद') || q.includes('यूरिया') ||
      (resolved.isFollowUp && resolved.historyTopic === 'FERTILIZER');

    if (isWheatIrrigation && (!isWheatFertilizer || q.includes('सिंचाई') || q.includes('irrigation'))) {
      const replyText = isHindi
        ? `**गेहूं की फसल में 5 मुख्य सिंचाई चरण (ICAR-IIWBR दिशानिर्देश):**\n\n` +
          `**1. सीधा जवाब:**\n` +
          `गेहूं में पहली सिंचाई बुवाई के 20–25 दिन बाद ताज जड़ निकलने की अवस्था (CRI - Crown Root Initiation) पर करना सबसे महत्वपूर्ण है। जल की उपलब्धता अनुसार गेहूं में 5 मुख्य सिंचाई चरण होते हैं।\n\n` +
          `**2. क्या करना चाहिए? (कदम-दर-कदम):**\n` +
          `1. **ताज जड़ निकलने की अवस्था (CRI - Crown Root Initiation):** बुवाई के 20–25 दिन बाद (सबसे महत्वपूर्ण सिंचाई; इस समय पानी न मिलने से कल्ले नहीं फूटते)।\n` +
          `2. **कल्ले फूटने की अवस्था (Tillering):** बुवाई के 40–45 दिन बाद।\n` +
          `3. **गांठ बनने की अवस्था (Jointing):** बुवाई के 60–65 दिन बाद।\n` +
          `4. **फूल आने की अवस्था (Flowering):** बुवाई के 80–85 दिन बाद।\n` +
          `5. **दाना भरने की अवस्था (Milking/Dough):** बुवाई के 100–105 दिन बाद।\n\n` +
          `**3. कब और कितना? (मात्रा व समय):**\n` +
          `• पहली सिंचाई 20-25 दिन पर 5-6 सेमी गहराई पर हल्की करें। यदि केवल एक सिंचाई उपलब्ध हो तो वह CRI पर ही दें।\n\n` +
          `**4. मुख्य सावधानियां:**\n` +
          `• हवा की स्थिति: तेज या झोंके वाली हवा के समय सिंचाई करने से बचें, विशेष रूप से बालियां निकलने (Heading) और दाना भरने (Milking/Dough) के चरणों में जब फसल भारी होकर गिरने (Lodging) की प्रबल आशंका होती है। शांत मौसम (सुबह या शाम) में हल्की सिंचाई करें।\n` +
          `• दाना भरते समय तेज हवा में भारी पानी न लगाएं।\n\n` +
          `**5. आसान भाषा में कारण:**\n` +
          `CRI अवस्था में बीज वाली प्राथमिक जड़ों के सूखने के बाद पौधे की मुख्य ताज जड़ें (Crown Roots) विकसित होती हैं और कल्लों का निर्माण शुरू होता है। इस समय नमी की कमी होने से ताज जड़ों का विकास और कल्लों का फुटाव गंभीर रूप से बाधित होता है।\n\n` +
          `**6. स्रोत एवं KVK परामर्श:**\n` +
          `• संदर्भ: ICAR Indian Institute of Wheat and Barley Research (IIWBR), Krishi Setu Agronomic Database.\n` +
          `• KVK सलाह: सीमित पानी वाले क्षेत्रों में स्प्रिंकलर या फव्वारा सिंचाई के लिए KVK से संपर्क करें।`
        : `**Critical Irrigation Stages for Wheat (${crop || 'Wheat'}) (ICAR-IIWBR Guidelines):**\n\n` +
          `**1. Direct Answer:**\n` +
          `The first irrigation at Crown Root Initiation (CRI), 20–25 days after sowing, is the single most critical moisture stage in wheat. There are 5 primary irrigation stages across the crop cycle.\n\n` +
          `**2. Recommended Action Plan:**\n` +
          `1. **Crown Root Initiation (CRI):** 20–25 days after sowing (Most critical irrigation stage; moisture stress here restricts tillering and nodal root anchor).\n` +
          `2. **Tillering Stage:** 40–45 days after sowing.\n` +
          `3. **Jointing Stage:** 60–65 days after sowing.\n` +
          `4. **Flowering Stage:** 80–85 days after sowing.\n` +
          `5. **Grain Filling (Dough) Stage:** 100–105 days after sowing.\n\n` +
          `**3. Timing & Application Rate:**\n` +
          `• Provide light 5–6 cm irrigation depth at CRI. If water is limited to a single irrigation, apply strictly at CRI.\n\n` +
          `**4. Precautions & Safety:**\n` +
          `• Wind Considerations: Avoid irrigating during strong or gusty wind conditions, especially during heading, flowering, and grain-filling stages when the crop canopy is heavy and highly susceptible to lodging (falling over). Irrigate during calm wind periods (such as early morning or late evening) with light water application.\n\n` +
          `**5. Why It Works (Simple Science):**\n` +
          `At the CRI stage, seminal roots transition to permanent nodal crown roots and tillering initiates. Moisture stress at this stage severely restricts crown root establishment and tiller development, directly reducing the productive ear-bearing head count.\n\n` +
          `**6. Source & Expert Referral:**\n` +
          `• Sources: ICAR Indian Institute of Wheat and Barley Research (IIWBR), Krishi Setu Agronomic Database.\n` +
          `• KVK Referral: Consult your district KVK agronomist for micro-irrigation scheduling in light soils.`;

      return {
        mode: 'EXPERT_AGRONOMIC_ENGINE',
        category: 'IRRIGATION_MANAGEMENT',
        reply: replyText,
        response: replyText,
        sources: ['ICAR Indian Institute of Wheat and Barley Research (IIWBR)', 'Krishi Setu Agronomic Database'],
        suggestedQuestions: getSuggestedQuestions(isHindi),
        disclaimer: isHindi ? AGRI_DISCLAIMER_HI : AGRI_DISCLAIMER_EN,
      };
    }

    if (isWheatFertilizer || q.includes('fertilizer') || q.includes('urea') || q.includes('खाद') || q.includes('यूरिया')) {
      const replyText = isHindi
        ? `**गेहूं के लिए संतुलित उर्वरक प्रबंधन (सिंचित दशा, ICAR-IIWBR मानक):**\n\n` +
          `**1. सीधा जवाब:**\n` +
          `गेहूं की समय पर बोई जाने वाली सिंचित फसल (मध्यम उर्वरता वाली मिट्टी) के लिए ICAR-IIWBR मानक (NPK 120:60:40 किग्रा/हेक्टेयर) अनुसार संतुलित पोषक तत्वों का प्रयोग अनुशंसित है। यह सिफारिश प्रति एकड़ आधार पर दी गई है और आपके व्यक्तिगत खेत के सॉइल हेल्थ कार्ड अनुसार समायोजित की जानी चाहिए।\n\n` +
          `**2. क्या करना चाहिए? (कदम-दर-कदम):**\n` +
          `1. **बुवाई के समय (आधार खाद प्रति एकड़):** 1 बैग DAP (50 किग्रा) + 15 किग्रा MOP (पोटाश) + 20-25 किग्रा यूरिया (बीज के नीचे कतारों में डालें)।\n` +
          `2. **पहली सिंचाई (CRI चरण, 20-25 दिन):** 35-40 किग्रा नीम-लेपित यूरिया + 5 किग्रा जिंक सल्फेट (21%) (केवल यदि मिट्टी में जिंक की कमी हो)।\n` +
          `3. **दूसरी सिंचाई (गांठ बनने पर, 40-45 दिन):** 30-35 किग्रा यूरिया का दूसरा छिड़काव।\n\n` +
          `**3. कब और कितना? (मात्रा, इकाई व शर्त):**\n` +
          `• लागू क्षेत्र व दशा: समय पर बोई जाने वाली सिंचित बौनी गेहूं (मध्यम उर्वरता दोमट/काली मिट्टी)।\n` +
          `• आधार खाद प्रति एकड़: 50 किग्रा DAP + 15 किग्रा MOP + 20-25 किग्रा Urea.\n` +
          `• पहली सिंचाई पर: 35-40 किग्रा Urea + 5 किग्रा Zinc Sulphate (21%).\n` +
          `• दूसरी सिंचाई पर: 30-35 किग्रा Urea.\n\n` +
          `**4. मुख्य सावधानियां:**\n` +
          `• यूरिया का प्रयोग हमेशा मिट्टी में पर्याप्त नमी होने पर ही करें; सूखी जमीन में यूरिया न बिखरें।\n` +
          `• डीएपी और जिंक सल्फेट को कभी एक साथ मिलाकर न डालें; इससे अघुलनशील जिंक फॉस्फेट बन जाता है।\n` +
          `• यह मात्रा मानक ICAR अनुसंधान पर आधारित है; वास्तविक प्रयोग अपने खेत के मृदा स्वास्थ्य कार्ड (Soil Health Card) के अनुसार करें।\n\n` +
          `**5. आसान भाषा में कारण:**\n` +
          `जिंक जड़ों का विकास और एंजाइम क्रियाशीलता तेज करता है, और यूरिया को किस्तों में देने से नाइट्रोजन हवा या पानी में बहकर नष्ट नहीं होती।\n\n` +
          `**6. स्रोत एवं KVK परामर्श:**\n` +
          `• संदर्भ: ICAR Indian Institute of Wheat and Barley Research (IIWBR) Package of Practices, Soil Health Card Guidelines.\n` +
          `• KVK सलाह: अपने खेत के मृदा स्वास्थ्य कार्ड (Soil Health Card) की जांच के अनुसार ही मात्रा तय करें।`
        : `**Balanced Fertilizer Management for Timely Sown Irrigated Wheat (ICAR-IIWBR Benchmark):**\n\n` +
          `**1. Direct Answer:**\n` +
          `For timely sown irrigated wheat under medium soil fertility, balanced nutrition follows the ICAR-IIWBR benchmark (NPK 120:60:40 kg/ha). The quantities below are provided on a per-acre basis for dwarf high-yielding varieties and must be adjusted according to your farm's Soil Health Card.\n\n` +
          `**2. Recommended Action Plan:**\n` +
          `1. **Basal Dose (at Sowing, per Acre):** 1 bag DAP (50 kg) + 15 kg MOP (Potash) + 20-25 kg Neem-coated Urea placed below seed depth in furrows.\n` +
          `2. **Top-Dressing 1 (at CRI stage, 20-25 DAS):** 35-40 kg Neem-coated Urea + 5 kg Zinc Sulphate (21%) (only if soil is zinc-deficient).\n` +
          `3. **Top-Dressing 2 (Jointing stage, 40-45 DAS):** 30-35 kg Urea after second irrigation.\n\n` +
          `**3. Timing, Units & Recommendation Basis:**\n` +
          `• Applicability: Timely sown irrigated dwarf wheat under medium fertility loam/clay soils.\n` +
          `• Basal per Acre: 50 kg DAP + 15 kg MOP + 20-25 kg Urea.\n` +
          `• CRI Top-dress: 35-40 kg Urea + 5 kg Zinc Sulphate (21%).\n` +
          `• Jointing Top-dress: 30-35 kg Urea.\n\n` +
          `**4. Precautions & Safety:**\n` +
          `• Never broadcast urea in dry fields; always apply when soil has adequate field capacity moisture.\n` +
          `• Do not tank-mix zinc sulphate directly with DAP.\n` +
          `• Adjust dosages according to your individual farm's Soil Health Card test values.\n\n` +
          `**5. Why It Works (Simple Science):**\n` +
          `Split nitrogen prevents leaching and volatilization losses, while basal phosphorus and potassium ensure robust seedling vigor and lodging resistance.\n\n` +
          `**6. Source & Expert Referral:**\n` +
          `• Sources: ICAR Indian Institute of Wheat and Barley Research (IIWBR) Package of Practices, Soil Health Card Scheme Guidelines.\n` +
          `• KVK Referral: Verify specific NPK requirements with your district Soil Testing Laboratory.`;

      return {
        mode: 'EXPERT_AGRONOMIC_ENGINE',
        category: 'NUTRIENT_MANAGEMENT',
        reply: replyText,
        response: replyText,
        sources: ['ICAR Agronomic Package of Practices', 'Soil Health Card Guidelines'],
        suggestedQuestions: getSuggestedQuestions(isHindi),
        disclaimer: isHindi ? AGRI_DISCLAIMER_HI : AGRI_DISCLAIMER_EN,
      };
    }
  }

  // ── 4. Dhaan / Rice Sinchai (Alternate Wetting & Drying) ────────────────────
  if (
    (q.includes('paddy') || q.includes('rice') || q.includes('धान') || crop === 'Paddy') &&
    (q.includes('irrigation') || q.includes('water') || q.includes('सिंचाई') || q.includes('awd') || q.includes('पानी'))
  ) {
    const replyText = isHindi
      ? `**धान में कुशल जल प्रबंधन एवं AWD (बारी-बारी से भिगोना व सुखाना) विधि:**\n\n` +
        `**1. सीधा जवाब:**\n` +
        `धान में लगातार गहरा पानी भरकर रखने की आवश्यकता नहीं होती। ICAR के अनुसार AWD (बारी-बारी से भिगोना व सुखाना) विधि से 25–30% पानी बचता है और पैदावार बढ़ती है।\n\n` +
        `**2. क्या करना चाहिए? (कदम-दर-कदम):**\n` +
        `1. **रोपाई से 10 दिन तक:** 2-3 सेमी उथला पानी रखें ताकि पौधे की जड़ें अच्छी तरह जम जाएं।\n` +
        `2. **कल्ले निकलने की अवस्था (Vegetative Phase):** पानी सूखने पर जब जमीन में बाल जैसी हल्की दरारें दिखें, तब 3-5 सेमी पानी लगाएं (AWD)।\n` +
        `3. **गाभा एवं बालियां निकलने की अवस्था (Panicle Initiation to Flowering):** खेत में निरंतर 3-5 सेमी पानी बनाए रखें; इस समय पानी की कमी से दाने खोखले रह जाते हैं।\n` +
        `4. **कटाई से 10-12 दिन पहले:** खेत से सारा पानी निकाल दें ताकि फसल एक समान पके।\n\n` +
        `**3. कब और कितना? (मात्रा व समय):**\n` +
        `• कल्ले फूटते समय: पानी सूखने के 2-3 दिन बाद 3-5 सेमी पानी।\n` +
        `• बालियां निकलते समय: लगातार 3-5 सेमी पानी की परत बनाए रखें।\n\n` +
        `**4. मुख्य सावधानियां:**\n` +
        `• बालियां निकलते समय पानी की बिल्कुल कमी न होने दें।\n` +
        `• खेत में 15 सेमी गहरा छिद्रित पीवीसी 'पानी पाइप' लगाकर जल स्तर मापें।\n\n` +
        `**5. आसान भाषा में कारण:**\n` +
        `लगातार पानी भरने से जड़ें सड़ने लगती हैं और मीथेन गैस का उत्सर्जन बढ़ता है। AWD से जड़ों को भरपूर ऑक्सीजन मिलती है और जड़ें गहराई तक जाती हैं।\n\n` +
        `**6. स्रोत एवं KVK परामर्श:**\n` +
        `• संदर्भ: ICAR-राष्ट्रीय चावल अनुसंधान संस्थान (NRRI), कटक एवं IRRI जल प्रबंधन दिशानिर्देश।\n` +
        `• KVK सलाह: नहरी पानी वितरण और स्थानीय जल उपलब्धता अनुसार AWD चक्र तय करने हेतु ब्लॉक कृषि अधिकारी से संपर्क करें।`
      : `**Paddy Water Management & Alternate Wetting and Drying (AWD) Protocol:**\n\n` +
        `**1. Direct Answer:**\n` +
        `Continuous deep ponding is not necessary for rice and leads to methane emissions and root suffocation. Alternate Wetting and Drying (AWD) saves 25–30% water while maintaining peak yield.\n\n` +
        `**2. Recommended Action Plan:**\n` +
        `1. **Transplanting to Day 10:** Maintain shallow 2–3 cm standing water for seedling anchorage.\n` +
        `2. **Active Tillering:** Practice AWD; allow surface water to recede until hairline cracks appear, then irrigate to 3–5 cm.\n` +
        `3. **Panicle Initiation to Flowering:** Keep continuous 3–5 cm standing water (critical stage; water deficit here causes spikelet sterility).\n` +
        `4. **Pre-Harvest:** Drain water completely 10–12 days prior to harvest for uniform grain hardening.\n\n` +
        `**3. Timing & Application Rate:**\n` +
        `• Maintain 3–5 cm depth during reproductive stage; allow hairline cracking during tillering.\n\n` +
        `**4. Precautions & Safety:**\n` +
        `• Never allow moisture stress during panicle emergence and flowering.\n` +
        `• Install a 15-cm perforated PVC "field water tube" to monitor sub-surface root water depth.\n\n` +
        `**5. Why It Works (Simple Science):**\n` +
        `Intermittent aeration oxygenates root tissues, stimulates deep root growth, and curtails anaerobic root rot.\n\n` +
        `**6. Source & Expert Referral:**\n` +
        `• Sources: ICAR-NRRI Cuttack (National Rice Research Institute), IRRI Water Management Guidelines.\n` +
        `• KVK Referral: Check local canal water schedules with your Block Agronomist.`;

    return {
      mode: 'EXPERT_AGRONOMIC_ENGINE',
      category: 'IRRIGATION_MANAGEMENT',
      reply: replyText,
      response: replyText,
      sources: ['ICAR-NRRI Cuttack (National Rice Research Institute)', 'IRRI Water Management Guidelines'],
      suggestedQuestions: getSuggestedQuestions(isHindi),
      disclaimer: isHindi ? AGRI_DISCLAIMER_HI : AGRI_DISCLAIMER_EN,
    };
  }

  // ── 5. Mitti ka pH Sudhar (Kshariya/Gypsum vs Amliya/Chuna) ─────────────────
  if (
    q.includes('ph') ||
    q.includes('gypsum') ||
    q.includes('जिप्सम') ||
    q.includes('lime') ||
    q.includes('चूना') ||
    q.includes('alkaline') ||
    q.includes('acidic') ||
    q.includes('क्षारीय') ||
    q.includes('अम्लीय') ||
    q.includes('ऊसर')
  ) {
    const replyText = isHindi
      ? `**मृदा pH सुधार की वैज्ञानिक विधि (ICAR-CSSRI दिशानिर्देश):**\n\n` +
        `**1. सीधा जवाब:**\n` +
        `अधिकांश फसलों के लिए मिट्टी का आदर्श pH 6.5 से 7.5 होता है। क्षारीय/ऊसर भूमि (pH > 8.5) को सुधारने के लिए कृषि जिप्सम और ढैंचा हरी खाद, जबकि अम्लीय भूमि (pH < 6.0) को सुधारने के लिए कृषि चूना (Lime) का प्रयोग किया जाता है।\n\n` +
        `**2. क्या करना चाहिए? (कदम-दर-कदम):**\n` +
        `1. **क्षारीय / ऊसर भूमि सुधार (pH > 8.5):** मिट्टी परीक्षण की जिप्सम आवश्यकता (GR) के अनुसार 50% मात्रा में कृषि जिप्सम डालें। गर्मियों में जिप्सम को ऊपरी 10 सेमी मिट्टी में मिलाकर 10-15 दिन पानी भरकर रखें ताकि अतिरिक्त सोडियम घुलकर नीचे चला जाए। ढैंचा (Sesbania) की हरी खाद 45 दिन पर खेत में पलटें।\n` +
        `2. **अम्लीय भूमि सुधार (pH < 6.0):** बुवाई से 3 सप्ताह पूर्व 1-2 टन प्रति एकड़ कृषि चूना (Agricultural Lime) मिट्टी में मिलाएं। सुपरफॉस्फेट की जगह रॉक फॉस्फेट का प्रयोग करें।\n\n` +
        `**3. कब और कितना? (मात्रा व समय):**\n` +
        `• जिप्सम: मिट्टी परीक्षण अनुसार 50% GR मात्रा गर्मियों में ऊपरी 10 सेमी में।\n` +
        `• चूना: बुवाई से 3 सप्ताह पूर्व 1–2 टन प्रति एकड़।\n\n` +
        `**4. मुख्य सावधानियां:**\n` +
        `• बिना जल निकासी की व्यवस्था के जिप्सम न डालें। सटीक मात्रा के लिए सॉइल हेल्थ कार्ड की जांच अवश्य कराएं।\n\n` +
        `**5. आसान भाषा में कारण:**\n` +
        `जिप्सम का कैल्शियम हानिकारक सोडियम को हटाकर लीच करता है और चूना अम्लीयता को निष्क्रिय कर पोषक तत्वों की उपलब्धता बढ़ाता है।\n\n` +
        `**6. संदर्भ एवं KVK सलाह:**\n` +
        `• संदर्भ: ICAR-केंद्रीय मृदा लवणता अनुसंधान संस्थान (CSSRI), करनाल एवं NBSS&LUP।\n` +
        `• KVK सलाह: नजदीकी KVK में मिट्टी का नमूना जमा कर Gypsum Requirement की पुष्टि करें।`
      : `**Soil pH Correction & Soil Health Protocols (ICAR-CSSRI Guidelines):**\n\n` +
        `**1. Direct Answer:**\n` +
        `Most crops perform best in pH 6.5–7.5. Out-of-range pH locks up key nutrients. Alkaline/sodic soils (pH > 8.5) require Agricultural Gypsum and Dhaincha green manuring, while acidic soils (pH < 6.0) require Agricultural Lime.\n\n` +
        `**2. Recommended Action Plan:**\n` +
        `1. **For Alkaline / Sodic Soils (pH > 8.5):** Apply agricultural gypsum based on Soil Test Gypsum Requirement (GR). Broadcast and mix into the top 10 cm of soil during summer. Leaching: Impound irrigation/rainwater for 10–14 days to leach displaced sodium ions below the root zone. Green Manuring: Grow Dhaincha (*Sesbania aculeata*) and incorporate at 45 days.\n` +
        `2. **For Acidic Soils (pH < 6.0):** Apply Agricultural Lime (Calcium Carbonate) @ 1–2 tonnes/acre 3 weeks prior to sowing. Use Rock Phosphate as a phosphorus source.\n\n` +
        `**3. Timing & Application Rate:**\n` +
        `• Gypsum: 50% Soil Test Gypsum Requirement (GR) incorporated in summer.\n` +
        `• Lime: 1–2 tonnes/acre incorporated 3 weeks pre-sowing.\n\n` +
        `**4. Precautions & Safety:**\n` +
        `• Do not apply gypsum without adequate underground drainage or leaching water.\n\n` +
        `**5. Why It Works (Simple Science):**\n` +
        `Gypsum calcium replaces toxic exchangeable sodium on soil clay colloids, allowing sodium sulphate to leach away.\n\n` +
        `**6. Source & Expert Referral:**\n` +
        `• Sources: ICAR-CSSRI Karnal, ICAR-NBSS&LUP.\n` +
        `• KVK Referral: Always test composite soil samples at your district soil laboratory before purchasing bulk soil amendments.`;

    let finalReply = replyText;
    const sources = ['ICAR-Central Soil Salinity Research Institute (CSSRI), Karnal', 'ICAR-NBSS&LUP'];
    if (integratedContext?.soilSummary) {
      finalReply += isHindi
        ? `\n\n**क्षेत्रीय मृदा विश्लेषण (ICAR-NBSS&LUP बेंचमार्क):**\n${integratedContext.soilSummary}`
        : `\n\n**Regional Soil Intelligence (ICAR-NBSS&LUP Benchmark):**\n${integratedContext.soilSummary}`;
      sources.push('ICAR-NBSS&LUP BHOOMI Repository');
    }

    return {
      mode: 'EXPERT_AGRONOMIC_ENGINE',
      category: 'SOIL_HEALTH',
      reply: finalReply,
      response: finalReply,
      sources,
      suggestedQuestions: getSuggestedQuestions(isHindi),
      disclaimer: isHindi ? AGRI_DISCLAIMER_HI : AGRI_DISCLAIMER_EN,
    };
  }

  // ── 6. Jaivik aur Prakritik Kheti (Jeevamrit, Beejamrit) ────────────────────
  if (
    q.includes('organic') ||
    q.includes('natural') ||
    q.includes('जैविक') ||
    q.includes('प्राकृतिक') ||
    q.includes('जीवामृत') ||
    q.includes('jeevamrit') ||
    q.includes('beejamrit') ||
    q.includes('neemastra')
  ) {
    const replyText = isHindi
      ? `**प्राकृतिक खेती: जीवामृत, बीजामृत एवं जैविक कीट नियंत्रक (ICAR/NCOF विधि):**\n\n` +
        `**1. सीधा जवाब:**\n` +
        `जीवामृत मिट्टी में सूक्ष्मजीवों की संख्या लाखों गुना बढ़ाकर जैविक कार्बन और पोषण सुधारता है, जबकि बीजामृत बीजों को फफूंद से बचाता है।\n\n` +
        `**2. क्या करना चाहिए? (कदम-दर-कदम):**\n` +
        `1. **जीवामृत निर्माण विधि (1 एकड़ हेतु):** 200 लीटर पानी के प्लास्टिक ड्रम में 10 किग्रा देसी गाय का ताजा गोबर, 5-10 लीटर गोमूत्र, 2 किग्रा पुराना गुड़, 2 किग्रा बेसन और मेड़ की एक मुट्ठी मिट्टी मिलाएं। लकड़ी के डंडे से घड़ी की दिशा में रोज दो बार चलाएं। 48 से 72 घंटे में जीवामृत तैयार हो जाता है। उपयोग: सिंचाई के पानी के साथ नाली में दें या छानकर 10% का छिड़काव करें।\n` +
        `2. **बीजामृत (बीज शोधन):** 5 किग्रा गोबर, 5 लीटर गोमूत्र, 50 ग्राम बुझा हुआ चूना 20 लीटर पानी में मिलाकर बीजों को 15 मिनट उपचारित कर छाया में सुखाएं।\n` +
        `3. **नीमास्त्र (रसचूसक कीटों हेतु):** 5 किग्रा नीम पत्ती पेस्ट, 5 लीटर गोमूत्र, 2 किग्रा गोबर 100 लीटर पानी में 48 घंटे सड़ाएं। छानकर छिड़कें।\n\n` +
        `**3. कब और कितना? (मात्रा व समय):**\n` +
        `• जीवामृत: 200 लीटर प्रति एकड़ सिंचाई पानी के साथ या 10% छिड़काव महीने में 1-2 बार।\n\n` +
        `**4. मुख्य सावधानियां:**\n` +
        `• जीवामृत के ड्रम को सीधी धूप से बचाकर पेड़ की छाया में रखें। धातु (लोहे/तांबे) के बर्तन का प्रयोग न करें।\n\n` +
        `**5. आसान भाषा में कारण:**\n` +
        `देसी गाय के गोबर में मौजूद अरबों जीवाणु गुड़-बेसन से ऊर्जा पाकर मिट्टी के अनुपलब्ध खनिजों को पौधों के लिए सुलभ बनाते हैं।\n\n` +
        `**6. संदर्भ एवं KVK सलाह:**\n` +
        `• संदर्भ: राष्ट्रीय जैविक एवं प्राकृतिक खेती केंद्र (NCONF), ICAR Natural Farming Guidelines.\n` +
        `• KVK सलाह: जैविक क्लस्टर (PKVY) व PGS-India प्रमाणीकरण सहायता हेतु KVK से संपर्क करें।`
      : `**Natural Farming Formulations & Bio-Inputs (ICAR/NCONF Protocols):**\n\n` +
        `**1. Direct Answer:**\n` +
        `Jeevamrit acts as a biological culture inoculating soil with beneficial microbes, while Beejamrit shields germinating seeds against soil-borne pathogens.\n\n` +
        `**2. Recommended Action Plan:**\n` +
        `1. **Jeevamrit Preparation (for 1 Acre):** In a 200L plastic drum, mix 10 kg fresh desi cow dung, 5–10 L cow urine, 2 kg jaggery, 2 kg gram/pulse flour (besan), and a handful of fertile undisturbed bund soil. Stir clockwise twice daily for 2 minutes. Ferments in 48–72 hours. Application: Channel with irrigation water or filter and spray at 10% dilution.\n` +
        `2. **Beejamrit (Seed Treatment):** 5 kg dung + 5 L urine + 50 g slaked lime in 20 L water. Dip seeds for 10–15 min, shade dry, and sow.\n` +
        `3. **Neemastra (Sucking Pest Control):** 5 kg crushed neem leaves, 5 L urine, 2 kg dung in 100 L water for 48 hrs. Filter and spray against aphids, jassids, and whitefly.\n\n` +
        `**3. Timing & Application Rate:**\n` +
        `• Apply 200 L/acre with irrigation once or twice monthly.\n\n` +
        `**4. Precautions & Safety:**\n` +
        `• Store drums in shade away from direct sunlight. Never use metal containers.\n\n` +
        `**5. Why It Works (Simple Science):**\n` +
        `Pulse flour protein and jaggery sugar foster explosive multiplication of nitrogen-fixing and phosphorus-solubilizing bacteria.\n\n` +
        `**6. Source & Expert Referral:**\n` +
        `• Sources: National Centre for Organic and Natural Farming (NCONF), ICAR Natural Farming Guidelines.\n` +
        `• KVK Referral: Consult your KVK for PGS-India organic certification.`;

    return {
      mode: 'EXPERT_AGRONOMIC_ENGINE',
      category: 'ORGANIC_FARMING',
      reply: replyText,
      response: replyText,
      sources: ['National Centre for Organic and Natural Farming (NCONF)', 'ICAR Natural Farming Guidelines'],
      suggestedQuestions: getSuggestedQuestions(isHindi),
      disclaimer: isHindi ? AGRI_DISCLAIMER_HI : AGRI_DISCLAIMER_EN,
    };
  }

  // ── 7. Pashupalan, Dairy aur Chara Prabandhan ────────────────────────────────
  if (
    q.includes('dairy') ||
    q.includes('cow') ||
    q.includes('buffalo') ||
    q.includes('गाय') ||
    q.includes('भैंस') ||
    q.includes('दूध') ||
    q.includes('milk') ||
    q.includes('पशुपालन') ||
    q.includes('fodder') ||
    q.includes('mastitis') ||
    q.includes('थनेला')
  ) {
    const replyText = isHindi
      ? `**वैज्ञानिक डेयरी प्रबंधन, संतुलित आहार एवं थनेला रोग रोकथाम (ICAR-NDRI दिशानिर्देश):**\n\n` +
        `**1. सीधा जवाब:**\n` +
        `दुधारू पशुओं के स्वास्थ्य और उच्च दुग्ध उत्पादन के लिए संतुलित आहार (TMR), दैनिक खनिज मिश्रण और थनेला (Mastitis) रोग से बचाव के स्वच्छता नियम अनिवार्य हैं।\n\n` +
        `**2. क्या करना चाहिए? (कदम-दर-कदम):**\n` +
        `1. **संतुलित पशु आहार (TMR):** वयस्क दुधारू गाय/भैंस को प्रतिदिन 15-20 किग्रा हरा चारा (नेपियर/बरसीम), 4-5 किग्रा सूखा भूसा, और प्रति 2.5-3 लीटर दूध पर 1 किग्रा संतुलित दाना मिश्रण दें।\n` +
        `2. **खनिज मिश्रण (Mineral Mixture):** प्रतिदिन 40-50 ग्राम खनिज मिश्रण और 30 ग्राम सादा नमक चारे में अवश्य मिलाएं (बांझपन व मिल्क फीवर से बचाव)।\n` +
        `3. **थनेला (Mastitis) रोग से बचाव:** दुहने से पहले थनों को साफ पानी या पोटाश (KMnO4 0.01%) से धोएं। अंगूठा दबाकर न दुहें, हमेशा पूरी हथेली (Full Hand Method) से दुहें। दुहने के बाद थनों को 0.5% पोवीडोन आयोडीन में डुबोएं (Teat Dip)। दूध निकालने के बाद 30 मिनट तक पशु को बैठने न दें ताकि थन का छिद्र बंद हो सके।\n` +
        `4. **टीकाकरण:** खुरपका-मुंहपका (FMD) वर्ष में दो बार, और गलघोंटू (HS) व लंगड़ा बुखार (BQ) मई-जून में लगाएं। नवजात बछड़े को जन्म के 1 घंटे में मां का पहला दूध (खीस) पिलाएं।\n\n` +
        `**3. कब और कितना? (मात्रा व समय):**\n` +
        `• खनिज मिश्रण: 40-50 ग्राम प्रतिदिन लगातार दाने में दें।\n` +
        `• खीस: जन्म के 1 घंटे के भीतर शरीर भार के 10% अनुसार।\n\n` +
        `**4. मुख्य सावधानियां:**\n` +
        `• अंगूठा मोड़कर दुहने से थन के ऊतक टूटते हैं जिससे थनेला रोग पनपता है।\n` +
        `• दुहने के तुरंत बाद फर्श पर न बैठने दें; सामने चारा डाल दें ताकि पशु खड़ा रहे।\n\n` +
        `**5. आसान भाषा में कारण:**\n` +
        `खनिज मिश्रण की कमी से पशु में गर्भाधान समस्या आती है और पूरी हथेली से दुहने पर थन के ऊतक सुरक्षित रहते हैं।\n\n` +
        `**6. संदर्भ एवं KVK सलाह:**\n` +
        `• संदर्भ: ICAR-राष्ट्रीय डेयरी अनुसंधान संस्थान (NDRI), करनाल एवं ICAR-IVRI Izatnagar.\n` +
        `• KVK सलाह: थन में सूजन या दूध में छिछड़े आने पर तत्काल स्थानीय पशु चिकित्सालय से संपर्क करें।`
      : `**Scientific Dairy Herd Management, Nutrition & Mastitis Prevention (ICAR-NDRI):**\n\n` +
        `**1. Direct Answer:**\n` +
        `Optimizing dairy productivity requires total mixed ration (TMR), mandatory daily mineral mixture, and strict hygiene to prevent Mastitis.\n\n` +
        `**2. Recommended Action Plan:**\n` +
        `1. **Balanced Daily Ration (TMR):** Adult milch cow: 15–20 kg green fodder (Napier/Berseem), 4–5 kg dry straw, plus 1 kg concentrate for every 2.5–3 L of milk produced + 1.5 kg maintenance feed.\n` +
        `2. **Mineral Mixture:** Supplement 40–50 g ISI-certified chelated mineral mixture + 30 g common salt daily to prevent repeat breeding and milk fever.\n` +
        `3. **Mastitis Prevention Protocols:** Practice clean full-hand milking (knuckling injures teat cistern tissues). Post-milking teat dip in 0.5% Povidone-Iodine solution. Keep cows standing for 30 minutes post milking by offering feed while the teat sphincter is open.\n` +
        `4. **Calf Care & Vaccination:** Feed colostrum within 1 hour of birth. Vaccinate against FMD biannually, and HS/BQ in May–June before monsoon.\n\n` +
        `**3. Timing & Application Rate:**\n` +
        `• Feed 40–50 g mineral mixture daily continuously.\n` +
        `• Colostrum: Feed within 1 hour of birth at 10% body weight.\n\n` +
        `**4. Precautions & Safety:**\n` +
        `• Never practice thumb-knuckling milking; it fractures sensitive teat sphincters.\n` +
        `• Avoid dirty, wet bedding immediately post milking.\n\n` +
        `**5. Why It Works (Simple Science):**\n` +
        `Teat sphincters stay physically dilated for ~30 minutes post-milking; keeping the cow standing prevents environmental bacterial entry.\n\n` +
        `**6. Source & Expert Referral:**\n` +
        `• Sources: ICAR-National Dairy Research Institute (NDRI), Karnal, ICAR-IVRI Izatnagar.\n` +
        `• KVK Referral: Consult your district Veterinary Officer for health issues.`;

    return {
      mode: 'EXPERT_AGRONOMIC_ENGINE',
      category: 'LIVESTOCK_DAIRY',
      reply: replyText,
      response: replyText,
      sources: ['ICAR-NDRI Karnal (National Dairy Research Institute)', 'ICAR-IVRI Izatnagar'],
      suggestedQuestions: getSuggestedQuestions(isHindi),
      disclaimer: isHindi ? AGRI_DISCLAIMER_HI : AGRI_DISCLAIMER_EN,
    };
  }

  // ── 8. Sarkari Krishi Yojanaayein (PM-KISAN, PMFBY, KCC, PMKSY) ───────────────
  if (
    q.includes('scheme') ||
    q.includes('yojana') ||
    q.includes('योजना') ||
    q.includes('pm kisan') ||
    q.includes('पीएम किसान') ||
    q.includes('फसल बीमा') ||
    q.includes('kcc') ||
    q.includes('केसीसी') ||
    q.includes('pmfby') ||
    q.includes('subsidy') ||
    q.includes('सब्सिडी') ||
    q.includes('ऋण')
  ) {
    const replyText = isHindi
      ? `**किसानों के लिए प्रमुख सरकारी कृषि योजनाएं (${state}):**\n\n` +
        `**1. सीधा जवाब:**\n` +
        `भारत सरकार एवं राज्य सरकार किसानों को प्रत्यक्ष आय सहायता, फसल बीमा और किफायती ब्याज पर संस्थागत ऋण उपलब्ध कराती है।\n\n` +
        `**2. क्या करना चाहिए? (कदम-दर-कदम):**\n` +
        `1. **पीएम-किसान सम्मान निधि (PM-KISAN):** प्रति वर्ष ₹6,000 (₹2,000 की 3 समान किस्तों में) सीधे बैंक खाते में (डीबीटी)। अनिवार्य शर्तें: ई-केवाईसी (e-KYC), भू-अभिलेख लिंकिंग (Land Seeding), और बैंक खाता आधार से लिंक (NPCI मैपिंग) होना। आधिकारिक पोर्टल: pmkisan.gov.in\n` +
        `2. **प्रधानमंत्री फसल बीमा योजना (PMFBY):** रबी फसलों पर मात्र 1.5% और खरीफ पर 2.0% किसान प्रीमियम। **72 घंटे की सूचना शर्त:** 72 घंटे के भीतर व्यक्तिगत सूचना की अनिवार्यता केवल **स्थानीयकृत आपदाओं (Localized Calamities)** जैसे ओलावृष्टि (Hailstorm), जलभराव (Inundation), बादल फटना, भूस्खलन तथा **कटाई उपरांत नुकसान (Post-Harvest Losses)** (खेत में सुखाते समय चक्रवाती/असामयिक वर्षा, अधिकतम 14 दिन) पर लागू होती है। सूचना 'Crop Insurance App', टोल-फ्री 14447, अथवा संबंधित बैंक शाखा में दें। व्यापक मौसमी सूखा या क्षेत्रीय नुकसान फसल कटाई प्रयोगों (CCE) द्वारा ग्राम पंचायत स्तर पर स्वतः निर्धारित होता है।\n` +
        `3. **किसान क्रेडिट कार्ड (KCC):** ₹3 लाख तक का अल्पावधि फसल ऋण; **समय पर चुकता करने (Prompt Repayment) की शर्त पर मात्र 4% प्रभावी वार्षिक ब्याज दर**। (सामान्य कृषि ऋण दर 9% है; केंद्र सरकार 2% ब्याज छूट (Interest Subvention) देती है जिससे आधार दर 7% होती है। नियत समय यानी 1 वर्ष के भीतर चुकता करने पर 3% अतिरिक्त प्रोत्साहन छूट (PRI) मिलती है, जिससे प्रभावी ब्याज 4% रह जाता है; समय पर न चुकाने पर 3% की छूट समाप्त हो जाती है)। ₹1.60 लाख तक बिना किसी बंधक (Collateral) के ऋण।\n` +
        `4. **पीएम कृषि सिंचाई योजना (PMKSY):** ड्रिप एवं स्प्रिंकलर लगाने पर 45% से 55% तक अनुदान।\n\n` +
        `**3. कब और कितना? (मात्रा व लाभ):**\n` +
        `• PM-KISAN: ₹6,000 प्रति वर्ष (₹2,000 की 3 किस्तें)।\n` +
        `• KCC: ₹3 लाख तक ऋण समय पर भुगतान की शर्त पर 4% प्रभावी वार्षिक ब्याज पर।\n` +
        `• PMFBY: रबी पर 1.5%, खरीफ पर 2.0% प्रीमियम।\n\n` +
        `**4. मुख्य सावधानियां:**\n` +
        `• स्थानीयकृत आपदा या कटाई उपरांत वर्षा होने पर 72 घंटे के भीतर व्यक्तिगत सूचना दर्ज कराना अनिवार्य है, अन्यथा दावा अमान्य हो सकता है।\n` +
        `• KCC पर 4% रियायती ब्याज दर केवल समय पर ऋण चुकता करने वाले किसानों को मिलती है; विलंब पर सामान्य ब्याज दर देय होगी।\n` +
        `• किस्त न आने पर बैंक खाते में आधार-एनपीसीआई (Aadhaar-NPCI) मैपिंग की जांच कराएं।\n\n` +
        `**5. आसान भाषा में कारण:**\n` +
        `समय पर बीमा दावा और सस्ता KCC ऋण किसान को साहूकारों के महंगे कर्ज और फसल नष्ट होने के संकट से उबारता है।\n\n` +
        `**6. संदर्भ एवं KVK सलाह:**\n` +
        `• संदर्भ: Ministry of Agriculture & Farmers Welfare, GoI, DBT Agriculture Portal.\n` +
        `• KVK सलाह: अपने नजदीकी ब्लॉक कृषि कार्यालय या अधिकृत सीएससी (CSC) केंद्र से संपर्क करें।`
      : `**Key Agricultural Support Schemes (${state}):**\n\n` +
        `**1. Direct Answer:**\n` +
        `The Government of India and State Governments provide income support, subsidized crop insurance, and institutional credit to protect farmers.\n\n` +
        `**2. Recommended Action Plan:**\n` +
        `1. **PM-KISAN (Direct Income Support):** ₹6,000 per annum in three equal installments of ₹2,000 via Direct Benefit Transfer (DBT). Mandatory prerequisites: Biometric/OTP e-KYC, land-record seeding, and Aadhaar-NPCI mapped bank account at pmkisan.gov.in.\n` +
        `2. **PMFBY (Crop Insurance):** Subsidized farmer premiums: 1.5% for Rabi, 2.0% for Kharif, 5% for commercial/horticultural crops. **72-Hour Notification Condition:** The mandatory 72-hour individual loss intimation applies strictly to **Localized Calamities** (hailstorm, landslide, inundation, cloudburst, natural fire) and **Post-Harvest Losses** (cyclonic or unseasonal rains while harvested crop is drying in the field up to 14 days). Report within 72 hours via the Crop Insurance App, toll-free 14447, or your bank branch. Widespread seasonal yield loss (e.g., drought) is assessed automatically at Insurance Unit level via Crop Cutting Experiments (CCEs).\n` +
        `3. **Kisan Credit Card (KCC):** Short-term crop working capital up to ₹3 Lakh at an **effective 4% annual interest rate conditional upon prompt repayment**. (Nominal bank loan rate is 9%; Government of India provides a 2% Interest Subvention (IS) bringing the base borrowing rate to 7%. An additional 3% Prompt Repayment Incentive (PRI) is granted if repaid on or before the due date within 1 year, resulting in an effective 4% rate. Delayed repayment forfeits the 3% PRI rebate). Collateral-free credit limit up to ₹1.60 Lakh.\n` +
        `4. **PMKSY (Per Drop More Crop):** 45%–55% subsidy on precision micro-irrigation (drip/sprinkler).\n\n` +
        `**3. Timing & Benefits:**\n` +
        `• PM-KISAN: ₹6,000 annually in 3 installments.\n` +
        `• KCC: Up to ₹3 Lakh @ 4% annual interest rate strictly conditional on prompt repayment.\n` +
        `• PMFBY: 1.5% Rabi / 2.0% Kharif farmer premium.\n\n` +
        `**4. Precautions & Safety:**\n` +
        `• Localized calamity and post-harvest unseasonal rain claims under PMFBY require individual notification within 72 hours.\n` +
        `• The 4% KCC interest rate is an incentive for timely repayment, not an unconditional entitlement; standard interest applies if delayed.\n` +
        `• Ensure bank accounts are Aadhaar-NPCI seeded for DBT.\n\n` +
        `**5. Why It Works (Simple Science):**\n` +
        `Subsidized credit eliminates informal debt traps, while parametric crop insurance shields against catastrophic climate events.\n\n` +
        `**6. Source & Expert Referral:**\n` +
        `• Sources: Ministry of Agriculture & Farmers Welfare, GoI, DBT Agriculture Portal.\n` +
        `• Action: Apply through the official government portal or visit your Block Agriculture Office.`;

    let finalReply = replyText;
    const sources = ['Ministry of Agriculture & Farmers Welfare, GoI', 'DBT Agriculture Portal'];
    if (integratedContext?.schemesSummary) {
      finalReply += isHindi
        ? `\n\n**सत्यापित योजना विवरण:**\n${integratedContext.schemesSummary}`
        : `\n\n**Verified Scheme Details:**\n${integratedContext.schemesSummary}`;
      sources.push('Krishi Setu Schemes Database');
    }

    return {
      mode: 'EXPERT_AGRONOMIC_ENGINE',
      category: 'GOVERNMENT_SUPPORT',
      reply: finalReply,
      response: finalReply,
      sources,
      suggestedQuestions: getSuggestedQuestions(isHindi),
      disclaimer: isHindi ? AGRI_DISCLAIMER_HI : AGRI_DISCLAIMER_EN,
    };
  }

  const hasSpecificCrop =
    crop ||
    q.includes('wheat') || q.includes('गेहूं') ||
    q.includes('soybean') || q.includes('सोयाबीन') ||
    q.includes('tomato') || q.includes('टमाटर') ||
    q.includes('rice') || q.includes('paddy') || q.includes('धान') ||
    q.includes('chilli') || q.includes('मिर्च') ||
    q.includes('mustard') || q.includes('सरसों') ||
    q.includes('gram') || q.includes('चना') ||
    q.includes('cotton') || q.includes('कपास') ||
    q.includes('maize') || q.includes('मक्का');

  // ── 9. Bina Fasal Bataye Khad/Poshan Mangne par Pehle Fasal Poochhna ─────────
  const isGenericFertilizer =
    (q.includes('fertilizer') || q.includes('खाद') || q.includes('उर्वरक') || q.includes('dap') || q.includes('urea') || q.includes('यूरिया')) &&
    !hasSpecificCrop;

  if (isGenericFertilizer) {
    const replyText = isHindi
      ? `**संतुलित पोषक तत्व प्रबंधन (4R सिद्धांत एवं मृदा स्वास्थ्य परीक्षण):**\n\n` +
        `**1. सीधा जवाब:**\n` +
        `किसी भी खेत के लिए खाद की मात्रा फसल के प्रकार, किस्म, सिंचित स्थिति और मिट्टी की वर्तमान उर्वरता पर निर्भर करती है। बिना फसल और मृदा परीक्षण (Soil Health Card) के किसी भी खेत में एकमुश्त (Blanket) रासायनिक खाद डालना वैज्ञानिक रूप से अनुचित व नुकसानदेह है।\n\n` +
        `**2. क्या करना चाहिए? (कदम-दर-कदम):**\n` +
        `1. **फसल का नाम बताएं:** कृपया बताएं कि आप कौन सी फसल (गेहूं, धान, सोयाबीन, चना, सरसों, मक्का आदि) बो रहे हैं। प्रत्येक फसल की पोषक तत्व आवश्यकता भिन्न होती है।\n` +
        `2. **मृदा परीक्षण (Soil Health Card):** अपने खेत की मिट्टी की जांच कराएं। मृदा कार्ड में उपलब्ध नाइट्रोजन (N), फॉस्फोरस (P), पोटाश (K), जैविक कार्बन और सूक्ष्म तत्वों (जिंक, सल्फर) के स्तर अनुसार ही संतुलित खाद की गणना करें।\n` +
        `3. **4R पोषक तत्व प्रबंधन अपनाएं:**\n` +
        `   • सही स्रोत (Right Source): मिट्टी के pH अनुसार उपयुक्त उर्वरक चुनें।\n` +
        `   • सही मात्रा (Right Rate): फसल की सिफारिश और मिट्टी परीक्षण अनुसार संतुलित मात्रा दें।\n` +
        `   • सही समय (Right Time): बेसल खाद (DAP/MOP) बुवाई पर दें, और नाइट्रोजन (यूरिया) को 2-3 किस्तों में बांटकर दें।\n` +
        `   • सही स्थान (Right Place): खाद को बीज के नीचे कतारों में डालें, खुला न छोड़ें।\n\n` +
        `**3. मात्रा निर्धारण का आधार:**\n` +
        `• जब तक फसल और खेत की स्थिति ज्ञात न हो, कोई निश्चित एकमुश्त खाद मात्रा नहीं डाली जानी चाहिए।\n` +
        `• कृषि सेतु का जिला मृदा डेटा एक कृषि-पारिस्थितिक मानक (ICAR-NBSS&LUP Benchmark) है, यह आपके व्यक्तिगत खेत की जांच का विकल्प नहीं है।\n\n` +
        `**4. मुख्य सावधानियां:**\n` +
        `• बिना जांच के अधिक यूरिया न डालें; इससे फसल गिरने (Lodging) की आशंका बढ़ती है और कीट-रोग का प्रकोप बढ़ता है।\n` +
        `• डीएपी (DAP) और जिंक सल्फेट को कभी भी एक साथ मिलाकर न डालें; इससे अघुलनशील जिंक फॉस्फेट बनता है।\n\n` +
        `**5. आसान भाषा में कारण:**\n` +
        `संतुलित और परीक्षण-आधारित खाद से पौधे की जरूरत पूरी होती है, लागत घटती है और मिट्टी की दीर्घकालिक उर्वरता बनी रहती है।\n\n` +
        `**6. स्रोत एवं KVK परामर्श:**\n` +
        `• स्रोत: ICAR-भारतीय मृदा विज्ञान संस्थान (IISS), भोपाल एवं सॉइल हेल्थ कार्ड योजना दिशानिर्देश।\n` +
        `• KVK सलाह: अपने खेत की मिट्टी का नमूना लेकर नजदीकी कृषि विज्ञान केंद्र (KVK) में जांच कराएं और फसल अनुसार संतुलित मात्रा जानें।`
      : `**Balanced Plant Nutrition & Soil Health Card Guidelines (4R Principles):**\n\n` +
        `**1. Direct Answer:**\n` +
        `Fertilizer requirements vary significantly depending on the specific crop, variety, irrigation status, and current soil fertility. Prescribing fixed blanket chemical fertilizer doses without establishing the crop and farm soil test values is scientifically unsound and wasteful.\n\n` +
        `**2. Recommended Action Plan:**\n` +
        `1. **Specify Your Crop:** Please state which crop you are cultivating (e.g. Wheat, Paddy, Soybean, Mustard, Gram, Maize). Nutrient uptake goals differ widely across crop species.\n` +
        `2. **Soil Health Card (SHC) Testing:** Base fertilizer application on individual farm laboratory test reports indicating available Nitrogen (N), Phosphorus (P), Potassium (K), and micronutrients (Zinc, Boron).\n` +
        `3. **Practice 4R Nutrient Stewardship:**\n` +
        `   • Right Source: Select fertilizers suited to soil pH (e.g., SSP/Gypsum in alkaline soils, Lime in acid soils).\n` +
        `   • Right Rate: Tailor doses to crop yield goals and soil test ratings rather than generic guesswork.\n` +
        `   • Right Time: Apply basal Phosphorus and Potash at sowing; split Nitrogen across critical vegetative stages.\n` +
        `   • Right Place: Place basal fertilizers below seed furrow depth.\n\n` +
        `**3. Dosing Principle & Benchmark Limits:**\n` +
        `• Definite per-acre chemical quantities cannot be recommended without knowing the specific crop and soil fertility baseline.\n` +
        `• Note: Krishi Setu's district soil intelligence represents an agro-ecological benchmark series (ICAR-NBSS&LUP) and does not substitute for an individual farm laboratory test.\n\n` +
        `**4. Precautions & Safety:**\n` +
        `• Avoid blanket urea broadcasting; excess nitrogen induces vegetative lodging and severe pest infestation.\n` +
        `• Never tank-mix Zinc Sulphate directly with DAP, as it precipitates into insoluble zinc phosphate.\n\n` +
        `**5. Why It Works (Simple Science):**\n` +
        `Balanced, soil-test-based nutrition prevents nutrient lock-in, protects groundwater from nitrate leaching, and maximizes nutrient use efficiency.\n\n` +
        `**6. Source & Expert Referral:**\n` +
        `• Sources: ICAR-Indian Institute of Soil Science (IISS), Bhopal; Soil Health Card Scheme Guidelines.\n` +
        `• Action: Take a composite soil sample to your nearest Krishi Vigyan Kendra (KVK) for laboratory testing.`;

    return {
      mode: 'EXPERT_AGRONOMIC_ENGINE',
      category: 'NUTRIENT_MANAGEMENT',
      reply: replyText,
      response: replyText,
      sources: isHindi
        ? ['ICAR-भारतीय मृदा विज्ञान संस्थान (IISS), भोपाल', 'सॉइल हेल्थ कार्ड योजना दिशानिर्देश']
        : ['ICAR-Indian Institute of Soil Science (IISS), Bhopal', 'Soil Health Card Scheme Guidelines'],
      suggestedQuestions: getSuggestedQuestions(isHindi),
      disclaimer: isHindi ? AGRI_DISCLAIMER_HI : AGRI_DISCLAIMER_EN,
    };
  }

  // ── 10. Mausam Savdhani (Pala/Frost, Loo/Heat Stress, Spray Weather) ────────
  const isWeatherQuery =
    q.includes('weather') ||
    q.includes('मौसम') ||
    q.includes(' rain') ||
    q.includes('rain ') ||
    q.includes('rainfall') ||
    q.includes('बारिश') ||
    q.includes('वर्षा') ||
    q.includes('frost') ||
    q.includes('पाला') ||
    q.includes('शीत लहर') ||
    q.includes('cold wave') ||
    q.includes('heat wave') ||
    q.includes('heat stress') ||
    q.includes('टर्मिनल हीट') ||
    (q.includes('spray') && !q.includes('wheat') && !q.includes('soybean') && !q.includes('tomato') && !q.includes('paddy'));

  if (isWeatherQuery) {
    const replyText = isHindi
      ? `**मौसम आधारित कृषि सावधानियां एवं सुरक्षा उपाय (IMD/ICAR दिशानिर्देश):**\n\n` +
        `**1. सीधा जवाब:**\n` +
        `मौसम के अनुसार कृषि कार्य करने से खाद-कीटनाशक का अपव्यय रुकता है और पाला, ओलावृष्टि व उच्च तापमान से फसल सुरक्षित रहती है।\n\n` +
        `**2. क्या करना चाहिए? (कदम-दर-कदम):**\n` +
        `1. **कीटनाशक छिड़काव के लिए आदर्श मौसम:** जब हवा की गति 15 किमी/घंटा से अधिक हो तो छिड़काव न करें (दवा उड़कर नष्ट होती है)। यदि अगले 6-12 घंटों में बारिश की संभावना हो तो छिड़काव रोक दें। छिड़काव हमेशा सुबह 8 से 11 बजे या शाम 3 से 5 बजे करें।\n` +
        `2. **पाला / शीत लहर से फसलों का बचाव (तापमान < 4°C):** शाम के समय हल्की सिंचाई करें (पानी की विशिष्ट ऊष्मा अधिक होने से खेत का तापमान 1-2°C बढ़ जाता है)। खेत की उत्तर-पश्चिमी मेड़ों पर घास-फूस जलाकर हल्का धुआं करें।\n` +
        `3. **गेहूं में उच्च तापमान (टर्मिनल हीट) से बचाव:** फरवरी-मार्च में तापमान 30°C से ऊपर जाने पर हल्की सिंचाई करें और पोटेशियम नाइट्रेट (13:0:45) @ 1% का छिड़काव करें।\n\n` +
        `**3. कब और कितना? (मात्रा व समय):**\n` +
        `• हवा की गति 15 किमी/घंटा से कम होने पर ही छिड़काव करें।\n` +
        `• पोटेशियम नाइट्रेट: 1% (10 ग्राम प्रति लीटर पानी) दाना भरते समय।\n\n` +
        `**4. मुख्य सावधानियां:**\n` +
        `• तेज धूप (दोपहर 12 से 3 बजे) में छिड़काव न करें।\n` +
        `• पाले की आशंका में अधिक गहरा पानी न भरें, केवल हल्की नमी दें।\n\n` +
        `**5. आसान भाषा में कारण:**\n` +
        `पानी की उच्च विशिष्ट ऊष्मा शाम की सिंचाई से खेत के तापमान को 1-2°C ऊंचा रखती है, जिससे पौधों के ऊतकों में बर्फ जमने से बचाव होता है।\n\n` +
        `**6. संदर्भ एवं KVK सलाह:**\n` +
        `• संदर्भ: भारत मौसम विज्ञान विभाग (IMD) - कृषि मौसम सेवा संभाग एवं ICAR-NICRA।\n` +
        `• KVK सलाह: मौसम अलर्ट के लिए 'मेघदूत' (Meghdoot) ऐप देखें।`
      : `**Agromet Advisory: Spray Weather, Frost & Heat Stress Mitigation (IMD/ICAR):**\n\n` +
        `**1. Direct Answer:**\n` +
        `Aligning agricultural interventions with weather forecasts prevents chemical drift, frost damage, and heat stress yield penalties.\n\n` +
        `**2. Recommended Action Plan:**\n` +
        `1. **Optimal Spray Conditions:** Wind speed must be below 15 km/h to prevent spray drift. Do not spray if rainfall is forecast within 6–12 hours. Spray during morning (8–11 AM) or late afternoon (3–5 PM).\n` +
        `2. **Frost & Cold Wave Protection (Night Temp < 4°C):** Provide light evening irrigation; high specific heat capacity of water elevates soil temperature by 1–2°C. Create smoke smudge screens on the windward field borders using damp agricultural waste.\n` +
        `3. **Heat Stress Mitigation in Wheat:** During terminal grain-filling heat (>30°C in late Feb/March), spray Potassium Nitrate (13:0:45) @ 1% (10 g/L) to maintain photosynthetic activity.\n\n` +
        `**3. Timing & Application Rate:**\n` +
        `• Spray strictly when wind speed is below 15 km/h.\n` +
        `• Potassium Nitrate: 10 g/L at terminal heat stages.\n\n` +
        `**4. Precautions & Safety:**\n` +
        `• Avoid spraying during midday heat to prevent phytotoxicity.\n\n` +
        `**5. Why It Works (Simple Science):**\n` +
        `Evening irrigation leverages water's high specific heat capacity to keep root zones 1–2°C warmer during freezing nocturnal conditions.\n\n` +
        `**6. Source & Expert Referral:**\n` +
        `• Sources: IMD Agromet Advisory Division, ICAR Climate Resilient Agriculture (NICRA).\n` +
        `• KVK Referral: Verify district weather alerts via the Meghdoot Portal.`;

    let finalReply = replyText;
    const sources = ['IMD Agromet Advisory Services', 'ICAR Climate Resilient Agriculture (NICRA)'];
    if (integratedContext?.weatherSummary) {
      finalReply += isHindi
        ? `\n\n**स्थानीय मौसम पूर्वानुमान (Open-Meteo):**\n${integratedContext.weatherSummary}`
        : `\n\n**Local Weather Context (Open-Meteo):**\n${integratedContext.weatherSummary}`;
      sources.push('Open-Meteo.com (CC BY 4.0)');
    }

    return {
      mode: 'EXPERT_AGRONOMIC_ENGINE',
      category: 'WEATHER_ADVISORY',
      reply: finalReply,
      response: finalReply,
      sources,
      suggestedQuestions: getSuggestedQuestions(isHindi),
      disclaimer: isHindi ? AGRI_DISCLAIMER_HI : AGRI_DISCLAIMER_EN,
    };
  }

  // ── 11. Adhuri Jankari ya Aspasht Lakshan hone par Clarification ─────────────
  const isSymptomClarificationQuery =
    q.includes('keeda') || q.includes('bimari') || q.includes('कीड़ा') || q.includes('कीड़े') || q.includes('कीड़े') ||
    q.includes('बीमारी') || q.includes('रोग') || q.includes('symptom') || q.includes('problem');

  if (
    !hasSpecificCrop &&
    (isSymptomClarificationQuery || resolved.isTreatmentOrSymptomQuery || hasDeicticReference(q))
  ) {
    const replyText = isHindi
      ? `**सटीक कृषि सलाह के लिए आवश्यक विवरण (ICAR निदान पद्धति):**\n\n` +
        `**1. सीधा जवाब:**\n` +
        `कृषि सेतु किसी भी फसल रोग या समस्या का अनुमान से गलत उपचार नहीं बताता। सही वैज्ञानिक निदान के लिए आवश्यक विवरण साझा करें।\n\n` +
        `**2. क्या विवरण चाहिए? (कदम-दर-कदम):**\n` +
        `1. **फसल का नाम:** (जैसे गेहूं, धान, सोयाबीन, टमाटर, मिर्च)\n` +
        `2. **फसल की अवस्था:** (बुवाई, कल्ले निकलना, फूल आना, या दाना भरना)\n` +
        `3. **पत्तियों या फल पर लक्षण:** (धब्बे किस रंग के हैं, क्या पत्ती मुड़ रही है, या पत्ती की निचली सतह पर फफूंद/कीट दिख रहे हैं?)\n` +
        `4. **आपका जिला/स्थान:** ताकि मौसम और मिट्टी का संदर्भ जोड़ा जा सके।\n\n` +
        `**3. आगे क्या करें?**\n` +
        `कृपया यह विवरण लिखकर भेजें, ताकि आपको ICAR प्रमाणित वैज्ञानिक उपचार उपलब्ध कराया जा सके।`
      : `**Information Required for Accurate Agronomic Diagnosis:**\n\n` +
        `**1. Direct Answer:**\n` +
        `To ensure scientific accuracy and prevent crop loss, specific diagnostic parameters are required before recommending treatment.\n\n` +
        `**2. Parameters Needed:**\n` +
        `1. **Crop Name:** (e.g. Wheat, Soybean, Tomato, Paddy, Chilli)\n` +
        `2. **Growth Stage:** (Vegetative, Flowering, Pod formation, or Grain filling)\n` +
        `3. **Exact Visible Symptoms:** (Spot colors, concentric rings, leaf curling, or presence of sucking pests on leaf undersides)\n` +
        `4. **Your District/State:** To correlate with current weather and soil benchmarks.\n\n` +
        `**3. Action:**\n` +
        `Once you provide these details, an ICAR-verified management protocol will be provided.`;

    return {
      mode: 'EXPERT_AGRONOMIC_ENGINE',
      category: 'CLARIFICATION_REQUIRED',
      reply: replyText,
      response: replyText,
      sources: ['ICAR Crop Pathology Diagnostic Manuals'],
      suggestedQuestions: getSuggestedQuestions(isHindi),
      disclaimer: isHindi ? AGRI_DISCLAIMER_HI : AGRI_DISCLAIMER_EN,
    };
  }

  // ── 12. Mandi Net Realization aur Stored Rate Guidance ──────────────────────
  if (q.includes('mandi') || q.includes('price') || q.includes('मंडी') || q.includes('भाव') || q.includes('transport') || q.includes('net realization')) {
    const replyText = isHindi
      ? `**स्मार्ट मंडी अर्थशास्त्र: शुद्ध प्राप्ति (Net Realization) गणना का सिद्धांत:**\n\n` +
        `**1. सीधा जवाब:**\n` +
        `केवल उच्चतम मंडी भाव देखकर निर्णय न लें। कृषि सेतु सूत्र का उपयोग कर वास्तविक शुद्ध लाभ (Net Realization) की गणना करें।\n\n` +
        `**2. क्या करना चाहिए? (कदम-दर-कदम):**\n` +
        `1. शुद्ध लाभ सूत्र:\n` +
        `$$\\text{शुद्ध प्राप्ति} = (\\text{मोडल भाव} \\times \\text{मात्रा}) - \\text{परिवहन खर्च} - \\text{पल्लेदारी व अन्य शुल्क}$$\n` +
        `2. मंडियों की तुलना: यदि दूर की मंडी में भाव ₹2,300/क्विंटल है लेकिन दूरी के कारण परिवहन खर्च अधिक है, तो पास की मंडी में बेचना अधिक शुद्ध लाभ दे सकता है।\n` +
        `3. तुलना टूल: 'Smart Mandi Engine' टैब में जाकर अपनी मात्रा और वास्तविक परिवहन लागत डालकर तुलना करें।\n` +
        `4. e-NAM व्यापार: पारदर्शी नीलामी और ऑनलाइन भुगतान के लिए e-NAM (enam.gov.in) पर पंजीकरण करें।\n\n` +
        `**3. कब और कितना? (मात्रा व उदाहरण):**\n` +
        `• यदि दूर की मंडी में ₹150/क्विंटल अधिक मिल रहा है पर भाड़ा ₹200/क्विंटल लग रहा है, तो पास की मंडी से ₹50/क्विंटल अधिक शुद्ध लाभ मिलेगा।\n\n` +
        `**4. मुख्य सावधानियां:**\n` +
        `• गाड़ी रवाना करने से पूर्व संबंधित मंडी में नीलामी चालू होने और छुट्टी की पुष्टि अवश्य कर लें।\n` +
        `• मंडी भाव पिछले दर्ज लेन-देन पर आधारित होते हैं, यह शेयर बाजार जैसा लाइव भाव नहीं है।\n\n` +
        `**5. आसान भाषा में कारण:**\n` +
        `लंबी दूरी के परिवहन में माल का वजन घटना (shrinkage) और भाड़ा अक्सर भाव के अंतर से अधिक हो जाता है।\n\n` +
        `**6. संदर्भ एवं KVK सलाह:**\n` +
        `• संदर्भ: Agmarknet APMC Modal Prices, Krishi Setu Smart Mandi Engine, e-NAM Portal.\n` +
        `• KVK सलाह: वेयरहाउस रसीद पर ऋण और FPO विपणन के लिए जिला कृषि विपणन अधिकारी से संपर्क करें।`
      : `**Smart Mandi Net Realization Principle:**\n\n` +
        `**1. Direct Answer:**\n` +
        `Do not decide solely based on the highest posted modal price. Always compute transparent net realization (take-home profit).\n\n` +
        `**2. Recommended Action Plan:**\n` +
        `1. Net Realization Formula:\n` +
        `$$\\text{Net Realization} = (\\text{Modal Price} \\times \\text{Quantity}) - \\text{Transport Cost} - \\text{Handling Costs}$$\n` +
        `2. Mandi Comparison: If a distant regional mandi offers ₹2,300/qtl but incurs higher transport, a nearby mandi may deliver higher take-home profit.\n` +
        `3. Comparison Tool: Open the **Smart Mandi Engine** tab to input your crop quantity and actual transport costs for comparison.\n` +
        `4. e-NAM Integration: Register lots on e-NAM (enam.gov.in) for transparent online trading.\n\n` +
        `**3. Timing & Rate Example:**\n` +
        `• If distant mandi offers ₹150/qtl more but transport is ₹200/qtl extra, local mandi generates ₹50/qtl higher net profit.\n\n` +
        `**4. Precautions & Safety:**\n` +
        `• Confirm mandi operational status and local holiday schedules before dispatching transport.\n\n` +
        `**5. Why It Works (Simple Science):**\n` +
        `Logistics freight and transit shrinkage can rapidly consume paper price differentials.\n\n` +
        `**6. Source & Expert Referral:**\n` +
        `• Sources: Agmarknet APMC Modal Prices, Krishi Setu Smart Mandi Engine.\n` +
        `• Action: Check local APMC arrivals and FPO aggregation benefits.`;

    let finalReply = replyText;
    const sources = ['Agmarknet APMC Modal Prices', 'Krishi Setu Smart Mandi Engine'];
    if (integratedContext?.mandiSummary) {
      finalReply += isHindi
        ? `\n\n**उपलब्ध मंडी भाव (Stored Records):**\n${integratedContext.mandiSummary}`
        : `\n\n**Available Mandi Prices (Stored Records):**\n${integratedContext.mandiSummary}`;
      sources.push('Agmarknet APMC Records');
    }

    return {
      mode: 'EXPERT_AGRONOMIC_ENGINE',
      category: 'MARKET_INTELLIGENCE',
      reply: finalReply,
      response: finalReply,
      sources,
      suggestedQuestions: getSuggestedQuestions(isHindi),
      disclaimer: isHindi ? AGRI_DISCLAIMER_HI : AGRI_DISCLAIMER_EN,
    };
  }

  // ── 13. Crop Opportunity Engine (Frozen Module Integration) ─────────────────
  if (
    integratedContext?.cropSuitabilitySummary &&
    (q.includes('recommend') || q.includes('suitable') || q.includes('crop') || q.includes('फसल चुनाव') || q.includes('कौन सी फसल') || q.includes('बुवाई'))
  ) {
    const replyText = isHindi
      ? `**फसल उपयुक्तता मूल्यांकन (क्रॉप अपॉर्चुनिटी इंजन):**\n\n${integratedContext.cropSuitabilitySummary}\n\n` +
        `यह मूल्यांकन क्षेत्रीय कृषि-जलवायु, मिट्टी और जल उपलब्धता के आधार पर आईसीएआर पैकेज ऑफ प्रैक्टिसेज के अनुसार तैयार किया गया है।`
      : `**Crop Suitability Evaluation (Crop Opportunity Engine):**\n\n${integratedContext.cropSuitabilitySummary}\n\n` +
        `This assessment is determined deterministically based on regional agro-climatic conditions and ICAR Package of Practices.`;

    return {
      mode: 'EXPERT_AGRONOMIC_ENGINE',
      category: 'CROP_RECOMMENDATION',
      reply: replyText,
      response: replyText,
      sources: ['Krishi Setu Crop Opportunity Engine', 'ICAR Benchmark Classification'],
      suggestedQuestions: getSuggestedQuestions(isHindi),
      disclaimer: isHindi ? AGRI_DISCLAIMER_HI : AGRI_DISCLAIMER_EN,
    };
  }

  // ── 14. Curated Agricultural Knowledge Base Match (Sabhi 15 Domains) ──────────
  const matchedDocs = findRelevantAgriKnowledge(q);
  if (matchedDocs.length > 0) {
    return formatAgriKnowledgeItem(matchedDocs[0], isHindi);
  }

  // ── 15. General Kheti Salah (Jab koi specific rule match na ho) ──────────────
  const replyText = isHindi
    ? `नमस्ते किसान साथी! मैं कृषि सेतु का संपूर्ण कृषि सलाहकार सहायक हूँ।\n\n` +
      `मैं आपकी निम्नलिखित सभी मुख्य कृषि विषयों में सहायता कर सकता हूँ:\n` +
      `• **फसल उत्पादन व बीज प्रबंधन:** गेहूं, धान, सोयाबीन, चना, सरसों, मक्का की खेती एवं बीज उपचार (FIR विधि)।\n` +
      `• **मृदा स्वास्थ्य एवं pH सुधार:** जिप्सम एवं चूना प्रयोग, संतुलित NPK (4R नियम), और जैविक कार्बन।\n` +
      `• **सिंचाई प्रबंधन:** धान में AWD तकनीक एवं गेहूं के 5 मुख्य सिंचाई चरण (CRI)।\n` +
      `• **सब्जी व उद्यानिकी:** टमाटर, मिर्च, प्याज के रोग (झुलसा, लीफ कर्ल, थ्रिप्स) एवं पोषण।\n` +
      `• **खरपतवार व कृषि यंत्र:** पेंडीमेथालिन, 2,4-D, हैप्पी सीडर एवं पराली प्रबंधन।\n` +
      `• **अनाज भंडारण:** PICS बैग एवं सुरक्षित नमी (< 12%) मानक।\n` +
      `• **जैविक खेती एवं पशुपालन:** जीवामृत, बीजामृत, संतुलित पशु आहार एवं थनेला रोग रोकथाम।\n` +
      `• **सरकारी योजनाएं व मंडी भाव:** पीएम-किसान, फसल बीमा (PMFBY), KCC एवं मंडी शुद्ध लाभ।\n\n` +
      `कृपया अपना प्रश्न पूछें अथवा नीचे दिए गए सुझावों में से चुनें।`
    : `Hello! I am Krishi Setu's Complete Agriculture Advisor.\n\n` +
      `I can assist you across all 15 core farming domains:\n` +
      `• **Crop Agronomy & Seed Care:** Wheat, Paddy, Soybean, Gram, and Mustard practices (FIR method).\n` +
      `• **Soil Health & pH Correction:** Gypsum for sodic soils, Lime for acid soils, and balanced NPK (4R rules).\n` +
      `• **Precision Water Management:** AWD in rice, critical CRI stages in wheat, and drip irrigation.\n` +
      `• **Plant Protection & IPM:** Differential diagnosis for Soybean yellowing, Tomato blights, and Chilli curl.\n` +
      `• **Weed & Machinery Management:** Pendimethalin herbicides, Happy Seeder, and zero-tillage stubble management.\n` +
      `• **Post-Harvest Storage:** Hermetic PICS bags and < 12% grain moisture benchmarks.\n` +
      `• **Organic Farming & Dairy:** Jeevamrit preparation, balanced livestock ration, and mastitis prevention.\n` +
      `• **Schemes & Mandi Economics:** PM-KISAN, PMFBY, KCC, and transparent Net Realization.\n\n` +
      `Please ask your question or select from the suggestions below.`;

  return {
    mode: 'EXPERT_AGRONOMIC_ENGINE',
    category: 'GENERAL_AGRICULTURE',
    reply: replyText,
    response: replyText,
    sources: ['ICAR Package of Practices', 'Krishi Setu Knowledge Base'],
    suggestedQuestions: getSuggestedQuestions(isHindi),
    disclaimer: isHindi ? AGRI_DISCLAIMER_HI : AGRI_DISCLAIMER_EN,
  };
}

export function getSuggestedQuestions(isHindi: boolean): string[] {
  if (isHindi) {
    return [
      'सोयाबीन में पत्तियों के पीलेपन का क्या कारण और उपचार है?',
      'टमाटर में मरोड़िया (Leaf Curl) और झुलसा रोग की पहचान कैसे करें?',
      'धान में AWD तकनीक से सिंचाई कैसे करें?',
      'क्षारीय या ऊसर मिट्टी में जिप्सम का प्रयोग कैसे किया जाता है?',
      'देसी गाय के गोबर से जीवामृत कैसे तैयार करें?',
      'दुधारू पशुओं में थनेला (Mastitis) रोग से बचाव के क्या उपाय हैं?',
    ];
  }
  return [
    'How do I distinguish YMV from Iron Chlorosis in soybean?',
    'How do I identify and manage early vs late blight in tomato?',
    'What is Alternate Wetting and Drying (AWD) in paddy irrigation?',
    'How is Gypsum applied to reclaim alkaline/sodic soils?',
    'How do I prepare Jeevamrit for 1 acre natural farming?',
    'What are the key prevention steps for mastitis in dairy cattle?',
  ];
}
