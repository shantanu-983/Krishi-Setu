/**
 * Baseline 22 Curated Government Schemes — Verified Taxonomy Metadata
 *
 * Yeh file 22 baseline sarkari yojanaon ke liye authoritative classification metadata
 * (programmeType, accessType, operationalStatus, evidenceLevel, parentUmbrella, aur
 * official documentary proof URLs) store karti hai.
 */
import {
  ProgrammeType,
  AccessType,
  BeneficiaryUnit,
  BenefitCategory,
  OperationalStatus,
  CanonicalAvailability,
  EvidenceLevel,
  AlternativeRoute,
} from '../../models/GovernmentScheme';

export interface BaselineTaxonomyMetadata {
  programmeType: ProgrammeType;
  accessType: AccessType;
  beneficiaryUnit: BeneficiaryUnit;
  benefitCategory: BenefitCategory;
  operationalStatus: OperationalStatus;
  canonicalAvailability: CanonicalAvailability;
  evidenceLevel: EvidenceLevel;
  parentUmbrella: string;
  publicationDate: string;
  documentUrl?: string;
  portalAvailabilityNote?: string;
  portalAvailabilityNoteHi?: string;
  alternativeRoutes?: AlternativeRoute[];
}

export const BASELINE_22_TAXONOMY_METADATA: Record<string, BaselineTaxonomyMetadata> = {
  'PM-KISAN': {
    programmeType: 'DIRECT_FARMER_SCHEME',
    accessType: 'DIRECT_APPLICATION',
    beneficiaryUnit: 'JOINT_FARMER_HOUSEHOLD',
    benefitCategory: 'CASH_TRANSFER',
    operationalStatus: 'ACTIVE_CONFIRMED',
    canonicalAvailability: 'OPEN_CONFIRMED',
    evidenceLevel: 'VERIFIED_OFFICIAL',
    parentUmbrella: 'STANDALONE',
    publicationDate: '2026-07-31',
    documentUrl: 'https://pib.gov.in/PressReleasePage.aspx?PRID=2292437',
    portalAvailabilityNote:
      'pmkisan.gov.in may trigger automated TLS chain warnings; Cabinet continuation PRID 2292437 confirmed through 2030–31.',
    portalAvailabilityNoteHi:
      'pmkisan.gov.in पर तकनीकी TLS चेतावनी दिख सकती है; कैबिनेट मंजूरी (PRID 2292437) के तहत योजना 2030–31 तक सक्रिय है।',
    alternativeRoutes: [
      {
        routeType: 'CSC',
        labelEn: 'Nearest Common Service Centre (CSC) / Patwari eKYC desk',
        labelHi: 'निकटतम कॉमन सर्विस सेंटर (CSC) या पटवारी eKYC केंद्र',
      },
      {
        routeType: 'DEPARTMENT',
        labelEn: 'District / Block Agriculture Officer (PM-KISAN Grievance Cell)',
        labelHi: 'जिला / ब्लॉक कृषि अधिकारी कार्यालय',
      },
    ],
  },
  PMFBY: {
    programmeType: 'DIRECT_FARMER_SCHEME',
    accessType: 'BANK_OR_INSTITUTION_MEDIATED',
    beneficiaryUnit: 'INDIVIDUAL_FARMER',
    benefitCategory: 'INSURANCE',
    operationalStatus: 'ACTIVE_CONFIRMED',
    canonicalAvailability: 'PERIODIC_OR_WINDOW_BASED',
    evidenceLevel: 'OFFICIAL_LISTING',
    parentUmbrella: 'STANDALONE',
    publicationDate: 'UNKNOWN',
    alternativeRoutes: [
      {
        routeType: 'BANK',
        labelEn: 'Crop-loan Financing Bank Branch / PACS (for KCC loanee farmers)',
        labelHi: 'ऋणी किसानों हेतु संबंधित बैंक शाखा / पैक्स समिति',
      },
      {
        routeType: 'CSC',
        labelEn: 'Common Service Centre (CSC) for non-loanee enrollment before seasonal cut-off',
        labelHi: 'गैर-ऋणी किसानों हेतु मौसम अंतिम तिथि से पूर्व CSC केंद्र',
      },
    ],
  },
  KCC: {
    programmeType: 'DIRECT_FARMER_SCHEME',
    accessType: 'BANK_OR_INSTITUTION_MEDIATED',
    beneficiaryUnit: 'INDIVIDUAL_FARMER',
    benefitCategory: 'CREDIT_OR_INTEREST_SUPPORT',
    operationalStatus: 'ACTIVE_CONFIRMED',
    canonicalAvailability: 'OPEN_CONFIRMED',
    evidenceLevel: 'OFFICIAL_LISTING',
    parentUmbrella: 'KCC_MISS_PAIR',
    publicationDate: 'UNKNOWN',
    alternativeRoutes: [
      {
        routeType: 'BANK',
        labelEn: 'Public Sector, RRB or Cooperative Bank Branch / PACS',
        labelHi: 'सार्वजनिक बैंक, क्षेत्रीय ग्रामीण बैंक या सहकारी समिति शाखा',
      },
      {
        routeType: 'CSC',
        labelEn: 'JanSamarth Portal or CSC-assisted KCC Saturation Camp',
        labelHi: 'जनसमर्थ पोर्टल या CSC किसान क्रेडिट कार्ड शिविर',
      },
    ],
  },
  SHC: {
    programmeType: 'OTHER',
    accessType: 'GOVERNMENT_IMPLEMENTED',
    beneficiaryUnit: 'INDIVIDUAL_FARMER',
    benefitCategory: 'TRAINING_OR_ADVISORY',
    operationalStatus: 'ACTIVE_CONFIRMED',
    canonicalAvailability: 'NOT_APPLICABLE',
    evidenceLevel: 'OFFICIAL_LISTING',
    parentUmbrella: 'PM-RKVY',
    publicationDate: 'UNKNOWN',
    portalAvailabilityNote:
      'Soil Health Card is a government-delivered soil testing & advisory service (not a cash subsidy portal).',
    portalAvailabilityNoteHi:
      'मृदा स्वास्थ्य कार्ड सरकारी मिट्टी जांच व सलाह सेवा है (सीधे नकद अनुदान का ऑनलाइन फॉर्म नहीं)।',
    alternativeRoutes: [
      {
        routeType: 'KVK',
        labelEn: 'District Soil Testing Lab / Krishi Vigyan Kendra (KVK)',
        labelHi: 'जिला मृदा परीक्षण प्रयोगशाला / कृषि विज्ञान केंद्र (KVK)',
      },
    ],
  },
  'PMKSY-PDMC': {
    programmeType: 'DIRECT_FARMER_SCHEME',
    accessType: 'DIRECT_APPLICATION',
    beneficiaryUnit: 'INDIVIDUAL_FARMER',
    benefitCategory: 'SUBSIDY',
    operationalStatus: 'ACTIVE_CONFIRMED',
    canonicalAvailability: 'PERIODIC_OR_WINDOW_BASED',
    evidenceLevel: 'OFFICIAL_LISTING',
    parentUmbrella: 'PM-RKVY',
    publicationDate: 'UNKNOWN',
    alternativeRoutes: [
      {
        routeType: 'STATE_PORTAL',
        labelEn: 'State Horticulture / Agriculture DBT Portal (e.g. MPFSTS, MahaDBT, i-Khedut, RajKisan)',
        labelHi: 'राज्य बागवानी / कृषि DBT पोर्टल (जैसे MPFSTS, MahaDBT, i-Khedut)',
      },
    ],
  },
  'PM-KUSUM': {
    programmeType: 'DIRECT_FARMER_SCHEME',
    accessType: 'BANK_OR_INSTITUTION_MEDIATED',
    beneficiaryUnit: 'INDIVIDUAL_FARMER',
    benefitCategory: 'SUBSIDY',
    operationalStatus: 'UNDER_VERIFICATION',
    canonicalAvailability: 'UNKNOWN',
    evidenceLevel: 'UNDER_VERIFICATION',
    parentUmbrella: 'PM-KUSUM (A/B/C)',
    publicationDate: 'UNKNOWN',
    portalAvailabilityNote:
      'MNRE timeline extension to 31.03.2027 applies to PPAs/NTPs issued on or before 31.12.2025. New farmer intake depends on active State Nodal Agency (SNA) / DISCOM notifications.',
    portalAvailabilityNoteHi:
      'MNRE का 31.03.2027 विस्तार मुख्यतः 31.12.2025 तक जारी PPA/NTP परियोजनाओं के लिए है; नए आवेदन की पुष्टि राज्य ऊर्जा एजेंसी (SNA/DISCOM) पोर्टल पर करें।',
    alternativeRoutes: [
      {
        routeType: 'DEPARTMENT',
        labelEn: 'State Renewable Energy Nodal Agency (SNA) / Electricity DISCOM Office',
        labelHi: 'राज्य अक्षय ऊर्जा विकास एजेंसी (SNA) / बिजली वितरण कंपनी (DISCOM)',
      },
    ],
  },
  SMAM: {
    programmeType: 'DIRECT_FARMER_SCHEME',
    accessType: 'DIRECT_APPLICATION',
    beneficiaryUnit: 'INDIVIDUAL_FARMER',
    benefitCategory: 'SUBSIDY',
    operationalStatus: 'ACTIVE_CONFIRMED',
    canonicalAvailability: 'PERIODIC_OR_WINDOW_BASED',
    evidenceLevel: 'OFFICIAL_LISTING',
    parentUmbrella: 'PM-RKVY',
    publicationDate: 'UNKNOWN',
    portalAvailabilityNote:
      'agrimachinery.nic.in can experience intermittent connection resets; check State Agriculture Engineering DBT portals for active lotteries.',
    portalAvailabilityNoteHi:
      'agrimachinery.nic.in पोर्टल कभी-कभी अस्थायी रूप से अनुपलब्ध रहता है; सक्रिय लॉटरी के लिए राज्य कृषि अभियांत्रिकी पोर्टल भी देखें।',
    alternativeRoutes: [
      {
        routeType: 'STATE_PORTAL',
        labelEn: 'State Farm Machinery DBT Portal (e.g. MP e-Krishi Yantra, UP Agri Darshan)',
        labelHi: 'राज्य कृषि यंत्र DBT पोर्टल (जैसे MP e-Krishi Yantra, UP Agri Darshan)',
      },
      {
        routeType: 'CSC',
        labelEn: 'CSC / Block Agriculture Machinery Desk',
        labelHi: 'CSC केंद्र या ब्लॉक कृषि कार्यालय',
      },
    ],
  },
  'SMSP-SEED': {
    programmeType: 'INFRASTRUCTURE_PROGRAMME',
    accessType: 'GOVERNMENT_IMPLEMENTED',
    beneficiaryUnit: 'COLLECTIVE_FPO_SHG',
    benefitCategory: 'INPUT_SUPPORT',
    operationalStatus: 'ACTIVE_CONFIRMED',
    canonicalAvailability: 'PERIODIC_OR_WINDOW_BASED',
    evidenceLevel: 'OFFICIAL_LISTING',
    parentUmbrella: 'KRISHONNATI_YOJANA',
    publicationDate: 'UNKNOWN',
    portalAvailabilityNote:
      'seednet.gov.in returned HTTP 503 during probes and has no individual online farmer application form; implemented via State Seed Agencies & KVKs.',
    portalAvailabilityNoteHi:
      'seednet.gov.in परीक्षण के समय अस्थायी रूप से बंद (HTTP 503) मिला और इसमें व्यक्तिगत ऑनलाइन आवेदन नहीं होता; राज्य बीज निगम / KVK से संपर्क करें।',
    alternativeRoutes: [
      {
        routeType: 'KVK',
        labelEn: 'District Agriculture Office / KVK / State Seeds Corporation',
        labelHi: 'जिला कृषि कार्यालय / कृषि विज्ञान केंद्र / राज्य बीज निगम',
      },
    ],
  },
  PKVY: {
    programmeType: 'INSTITUTIONAL_SUPPORT',
    accessType: 'FPO_OR_CLUSTER',
    beneficiaryUnit: 'COLLECTIVE_FPO_SHG',
    benefitCategory: 'SUBSIDY',
    operationalStatus: 'ACTIVE_CONFIRMED',
    canonicalAvailability: 'PERIODIC_OR_WINDOW_BASED',
    evidenceLevel: 'VERIFIED_OFFICIAL',
    parentUmbrella: 'PM-RKVY',
    publicationDate: '2022-02-01',
    documentUrl: 'https://agriwelfare.gov.in/Documents/Revised_PKVY_Guidelines_022-2023_PUB_1FEB2022.pdf',
    portalAvailabilityNote:
      'jaivikkheti.in showed an expired SSL certificate in technical checks; PKVY operates via 20-hectare farmer clusters & State Regional Councils, not solo online applications.',
    portalAvailabilityNoteHi:
      'jaivikkheti.in का SSL प्रमाणपत्र समाप्त मिला; PKVY में कम से कम 20 हेक्टेयर किसान क्लस्टर / क्षेत्रीय परिषद के माध्यम से नामांकन होता है, एकल ऑनलाइन आवेदन नहीं।',
    alternativeRoutes: [
      {
        routeType: 'DEPARTMENT',
        labelEn: 'PGS-India Portal (pgsindia-ncof.gov.in) & State Organic Regional Council',
        labelHi: 'PGS-India पोर्टल व राज्य जैविक क्षेत्रीय परिषद कार्यालय',
        url: 'https://pgsindia-ncof.gov.in/',
      },
    ],
  },
  NMNF: {
    programmeType: 'INSTITUTIONAL_SUPPORT',
    accessType: 'FPO_OR_CLUSTER',
    beneficiaryUnit: 'COLLECTIVE_FPO_SHG',
    benefitCategory: 'CASH_TRANSFER',
    operationalStatus: 'ACTIVE_CONFIRMED',
    canonicalAvailability: 'PERIODIC_OR_WINDOW_BASED',
    evidenceLevel: 'VERIFIED_OFFICIAL',
    parentUmbrella: 'STANDALONE',
    publicationDate: '2024-11-25',
    documentUrl: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2077094',
    alternativeRoutes: [
      {
        routeType: 'KVK',
        labelEn: 'Village Krishi Sakhi (CRP) / KVK Natural Farming Cluster',
        labelHi: 'ग्राम स्तर कृषि सखी (CRP) या KVK प्राकृतिक खेती क्लस्टर',
      },
    ],
  },
  'MIDH-NHB': {
    programmeType: 'DIRECT_FARMER_SCHEME',
    accessType: 'BANK_OR_INSTITUTION_MEDIATED',
    beneficiaryUnit: 'AGRIBUSINESS_ENTERPRISE',
    benefitCategory: 'SUBSIDY',
    operationalStatus: 'ACTIVE_CONFIRMED',
    canonicalAvailability: 'OPEN_CONFIRMED',
    evidenceLevel: 'OFFICIAL_LISTING',
    parentUmbrella: 'MIDH',
    publicationDate: 'UNKNOWN',
    alternativeRoutes: [
      {
        routeType: 'BANK',
        labelEn: 'Commercial Bank Term Loan + National Horticulture Board Regional Centre',
        labelHi: 'बैंक टर्म लोन मूल्यांकन व राष्ट्रीय बागवानी बोर्ड (NHB) क्षेत्रीय कार्यालय',
      },
    ],
  },
  NLM: {
    programmeType: 'DIRECT_FARMER_SCHEME',
    accessType: 'BANK_OR_INSTITUTION_MEDIATED',
    beneficiaryUnit: 'INDIVIDUAL_FARMER',
    benefitCategory: 'SUBSIDY',
    operationalStatus: 'ACTIVE_CONFIRMED',
    canonicalAvailability: 'OPEN_CONFIRMED',
    evidenceLevel: 'OFFICIAL_LISTING',
    parentUmbrella: 'DAHD_LIVESTOCK_DEVELOPMENT',
    publicationDate: 'UNKNOWN',
    alternativeRoutes: [
      {
        routeType: 'BANK',
        labelEn: 'State Implementing Agency (Animal Husbandry) & Lending Bank / SIDBI Appraisal',
        labelHi: 'राज्य पशुपालन विभाग (SIA) व बैंक / SIDBI परियोजना ऋण मूल्यांकन',
      },
    ],
  },
  PMMSY: {
    programmeType: 'DIRECT_FARMER_SCHEME',
    accessType: 'BANK_OR_INSTITUTION_MEDIATED',
    beneficiaryUnit: 'INDIVIDUAL_FARMER',
    benefitCategory: 'SUBSIDY',
    operationalStatus: 'ACTIVE_CONFIRMED',
    canonicalAvailability: 'PERIODIC_OR_WINDOW_BASED',
    evidenceLevel: 'OFFICIAL_LISTING',
    parentUmbrella: 'PMMSY',
    publicationDate: 'UNKNOWN',
    alternativeRoutes: [
      {
        routeType: 'DEPARTMENT',
        labelEn: 'District Fisheries Officer (DFO) DPR Submission & Bank Finance Desk',
        labelHi: 'जिला मत्स्य अधिकारी कार्यालय (DPR जमा) व बैंक ऋण शाखा',
      },
    ],
  },
  'FPO-10000': {
    programmeType: 'INSTITUTIONAL_SUPPORT',
    accessType: 'FPO_OR_CLUSTER',
    beneficiaryUnit: 'COLLECTIVE_FPO_SHG',
    benefitCategory: 'CREDIT_OR_INTEREST_SUPPORT',
    operationalStatus: 'UNDER_VERIFICATION',
    canonicalAvailability: 'NOT_OPEN',
    evidenceLevel: 'OFFICIAL_LISTING',
    parentUmbrella: 'STANDALONE',
    publicationDate: 'UNKNOWN',
    portalAvailabilityNote:
      'National target of registering 10,000 FPOs has been achieved; new FPO formation slots are not open for individual applications while existing FPOs receive 5-year support.',
    portalAvailabilityNoteHi:
      '10,000 FPO पंजीकरण लक्ष्य पूरा हो चुका है; नए FPO के लिए सामान्य आवेदन बंद हैं, जबकि पंजीकृत FPOs को 5 वर्षीय सहायता जारी है।',
    alternativeRoutes: [
      {
        routeType: 'DEPARTMENT',
        labelEn: 'SFAC / NCDC / NABARD Cluster-Based Business Organisation (CBBO)',
        labelHi: 'SFAC / NCDC / NABARD क्लस्टर-आधारित संगठन (CBBO)',
      },
    ],
  },
  AIF: {
    programmeType: 'INFRASTRUCTURE_PROGRAMME',
    accessType: 'BANK_OR_INSTITUTION_MEDIATED',
    beneficiaryUnit: 'AGRIBUSINESS_ENTERPRISE',
    benefitCategory: 'CREDIT_OR_INTEREST_SUPPORT',
    operationalStatus: 'UNDER_VERIFICATION',
    canonicalAvailability: 'UNKNOWN',
    evidenceLevel: 'UNDER_VERIFICATION',
    parentUmbrella: 'STANDALONE',
    publicationDate: 'UNKNOWN',
    portalAvailabilityNote:
      'Initial AIF loan-sanctioning facility ran through FY 2025–26 (31.03.2026); confirm active new-loan sanctioning with lending banks before applying.',
    portalAvailabilityNoteHi:
      'AIF की प्रारंभिक ऋण स्वीकृति अवधि FY 2025–26 (31.03.2026) तक थी; नए आवेदन से पहले बैंक व पोर्टल पर अद्यतन स्वीकृति स्थिति जांचें।',
    alternativeRoutes: [
      {
        routeType: 'BANK',
        labelEn: 'Scheduled Commercial Bank / Cooperative Bank / NABARD Desk',
        labelHi: 'वाणिज्यिक बैंक / सहकारी बैंक / नाबार्ड परियोजना डेस्क',
      },
    ],
  },
  ENAM: {
    programmeType: 'GOVERNMENT_PORTAL',
    accessType: 'DIRECT_APPLICATION',
    beneficiaryUnit: 'INDIVIDUAL_FARMER',
    benefitCategory: 'MARKET_LINKAGE',
    operationalStatus: 'ACTIVE_CONFIRMED',
    canonicalAvailability: 'OPEN_CONFIRMED',
    evidenceLevel: 'OFFICIAL_LISTING',
    parentUmbrella: 'KRISHONNATI_YOJANA',
    publicationDate: 'UNKNOWN',
    portalAvailabilityNote:
      'www.enam.gov.in failed live TLS verification (CERT_HAS_EXPIRED) during probe. Register in person at an integrated APMC mandi.',
    portalAvailabilityNoteHi:
      'www.enam.gov.in पर तकनीकी SSL प्रमाणपत्र त्रुटि (CERT_HAS_EXPIRED) मिली। पंजीकरण के लिए नजदीकी e-NAM मंडी (APMC) से संपर्क करें।',
    alternativeRoutes: [
      {
        routeType: 'DEPARTMENT',
        labelEn: 'Nearest Integrated APMC Mandi Helpdesk (State Agricultural Marketing Board)',
        labelHi: 'निकटतम एकीकृत APMC मंडी e-NAM सहायता डेस्क',
      },
    ],
  },
  'PM-KMY': {
    programmeType: 'DIRECT_FARMER_SCHEME',
    accessType: 'DIRECT_APPLICATION',
    beneficiaryUnit: 'INDIVIDUAL_FARMER',
    benefitCategory: 'OTHER',
    operationalStatus: 'ACTIVE_CONFIRMED',
    canonicalAvailability: 'OPEN_CONFIRMED',
    evidenceLevel: 'OFFICIAL_LISTING',
    parentUmbrella: 'STANDALONE',
    publicationDate: 'UNKNOWN',
    alternativeRoutes: [
      {
        routeType: 'CSC',
        labelEn: 'Common Service Centre (CSC) Aadhaar Biometric Enrollment (Age 18–40)',
        labelHi: 'कॉमन सर्विस सेंटर (CSC) पर बायोमेट्रिक पंजीकरण (आयु 18–40 वर्ष)',
      },
    ],
  },
  'MP-KALYAN': {
    programmeType: 'DIRECT_FARMER_SCHEME',
    accessType: 'DIRECT_APPLICATION',
    beneficiaryUnit: 'JOINT_FARMER_HOUSEHOLD',
    benefitCategory: 'CASH_TRANSFER',
    operationalStatus: 'ACTIVE_CONFIRMED',
    canonicalAvailability: 'OPEN_CONFIRMED',
    evidenceLevel: 'OFFICIAL_LISTING',
    parentUmbrella: 'PM-KISAN State Top-Up',
    publicationDate: 'UNKNOWN',
    alternativeRoutes: [
      {
        routeType: 'DEPARTMENT',
        labelEn: 'Local Patwari / Tehsil Revenue Office (Madhya Pradesh)',
        labelHi: 'स्थानीय पटवारी / तहसील राजस्व कार्यालय (मध्य प्रदेश)',
      },
    ],
  },
  'MP-EKRISHI-YANTRA': {
    programmeType: 'GOVERNMENT_PORTAL',
    accessType: 'DIRECT_APPLICATION',
    beneficiaryUnit: 'INDIVIDUAL_FARMER',
    benefitCategory: 'SUBSIDY',
    operationalStatus: 'ACTIVE_CONFIRMED',
    canonicalAvailability: 'PERIODIC_OR_WINDOW_BASED',
    evidenceLevel: 'OFFICIAL_LISTING',
    parentUmbrella: 'SMAM + State Agri Engg',
    publicationDate: 'UNKNOWN',
    alternativeRoutes: [
      {
        routeType: 'DEPARTMENT',
        labelEn: 'District Agricultural Engineering Office (MPDAGE)',
        labelHi: 'जिला कृषि अभियांत्रिकी कार्यालय (MP)',
      },
    ],
  },
  'UP-AGRIDARSHAN': {
    programmeType: 'GOVERNMENT_PORTAL',
    accessType: 'DIRECT_APPLICATION',
    beneficiaryUnit: 'INDIVIDUAL_FARMER',
    benefitCategory: 'SUBSIDY',
    operationalStatus: 'ACTIVE_CONFIRMED',
    canonicalAvailability: 'PERIODIC_OR_WINDOW_BASED',
    evidenceLevel: 'OFFICIAL_LISTING',
    parentUmbrella: 'PM-RKVY + UP Agri',
    publicationDate: 'UNKNOWN',
    alternativeRoutes: [
      {
        routeType: 'DEPARTMENT',
        labelEn: 'UP District Deputy Director of Agriculture / Kisan Kalyan Kendra',
        labelHi: 'जिला उप कृषि निदेशक / किसान कल्याण केंद्र (उत्तर प्रदेश)',
      },
    ],
  },
  'MH-MAHADBT': {
    programmeType: 'GOVERNMENT_PORTAL',
    accessType: 'DIRECT_APPLICATION',
    beneficiaryUnit: 'INDIVIDUAL_FARMER',
    benefitCategory: 'SUBSIDY',
    operationalStatus: 'UNDER_VERIFICATION',
    canonicalAvailability: 'UNKNOWN',
    evidenceLevel: 'UNDER_VERIFICATION',
    parentUmbrella: 'Maharashtra State/CSS Umbrella Portal',
    publicationDate: 'UNKNOWN',
    alternativeRoutes: [
      {
        routeType: 'CSC',
        labelEn: 'Aaple Sarkar Kendra / District Agriculture Office (Maharashtra)',
        labelHi: 'आपले सरकार सेवा केंद्र / तालुका कृषि अधिकारी कार्यालय (महाराष्ट्र)',
      },
    ],
  },
  RGM: {
    programmeType: 'INSTITUTIONAL_SUPPORT',
    accessType: 'BANK_OR_INSTITUTION_MEDIATED',
    beneficiaryUnit: 'STATE_OR_INSTITUTION',
    benefitCategory: 'INFRASTRUCTURE',
    operationalStatus: 'UNDER_VERIFICATION',
    canonicalAvailability: 'UNKNOWN',
    evidenceLevel: 'UNDER_VERIFICATION',
    parentUmbrella: 'DAHD_LIVESTOCK_DEVELOPMENT',
    publicationDate: 'UNKNOWN',
    alternativeRoutes: [
      {
        routeType: 'DEPARTMENT',
        labelEn: 'State Livestock Development Board / District Animal Husbandry Office',
        labelHi: 'राज्य पशुधन विकास बोर्ड / जिला पशुपालन अधिकारी',
      },
    ],
  },
};
