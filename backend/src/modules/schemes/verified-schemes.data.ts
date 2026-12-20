/**
 * Curated Verified Agricultural Schemes Dataset (Seed Data)
 *
 * Yeh file 22 verified Central aur State farmer welfare schemes (PM-KISAN, PMFBY, KCC,
 * Soil Health Card, PMKSY, PM-KUSUM, SMAM, etc.) ka bilingual (English + Hindi) seed dataset
 * rakhti hai jisme eligibility rules, benefits, official links aur taxonomy attach ki jaati hai.
 */
import {
  GovernmentLevel,
  SchemeCategory,
  SchemeStatus,
  SourceType,
  StructuredBenefits,
  StructuredEligibilityRules,
  ApplicationAvailability,
  ProgrammeType,
  AccessType,
  BeneficiaryUnit,
  BenefitCategory,
  OperationalStatus,
  CanonicalAvailability,
  EvidenceLevel,
  AlternativeRoute,
} from '../../models/GovernmentScheme';
/**
 * Curated Verified Agricultural Schemes Dataset (Seed Data)
 *
 * Yeh file 22 verified Central aur State farmer welfare schemes (PM-KISAN, PMFBY, KCC,
 * Soil Health Card, PMKSY, PM-KUSUM, SMAM, etc.) ka bilingual (English + Hindi) seed dataset
 * rakhti hai jisme eligibility rules, benefits, official links aur taxonomy attach ki jaati hai.
 */
import { BASELINE_22_TAXONOMY_METADATA } from './scheme-taxonomy.metadata';

export interface CuratedSchemeSeedRecord {
  schemeCode: string;
  slug: string;
  schemeName: string;
  schemeNameHi: string;
  shortDescription: string;
  shortDescriptionHi: string;
  detailedDescription: string;
  detailedDescriptionHi: string;
  category: SchemeCategory;
  tags: string[];
  governmentLevel: GovernmentLevel;
  ministry: string;
  ministryHi: string;
  department?: string;
  departmentHi?: string;
  implementingAgency?: string;
  applicableStates: string[];
  applicableDistricts?: string[];
  applicableSeasons?: ('KHARIF' | 'RABI' | 'ZAID')[];
  applicableCrops?: string[];
  benefitType: string;
  benefitTypeHi: string;
  benefitDescription: string;
  benefitDescriptionHi: string;
  benefits: StructuredBenefits;
  eligibilitySummary: string;
  eligibilitySummaryHi: string;
  eligibilityDetails: string[];
  eligibilityDetailsHi: string[];
  exclusions: string[];
  exclusionsHi: string[];
  eligibilityRules: StructuredEligibilityRules;
  documentsRequired: string[];
  documentsRequiredHi: string[];
  applicationInstructions: string;
  applicationInstructionsHi: string;
  onlineApplicationSteps: string[];
  onlineApplicationStepsHi: string[];
  offlineApplicationSteps: string[];
  offlineApplicationStepsHi: string[];
  officialUrl: string;
  applicationUrl?: string;
  departmentContact?: string;
  applicationDeadline?: string;
  applicationDeadlineHi?: string;
  applicationAvailability: ApplicationAvailability;
  officialSourceName: string;
  sourceType: SourceType;
  sourceVerifiedAt: Date;
  lastVerifiedAt: Date;
  sourceVerifiedBy: string;
  verificationStatus: 'VERIFIED' | 'PENDING_VERIFICATION' | 'STALE' | 'UNVERIFIED';
  dataConfidence: 'HIGH' | 'MEDIUM' | 'LOW';
  status: SchemeStatus;
  notes?: string;
  isActive: boolean;
  programmeType?: ProgrammeType;
  accessType?: AccessType;
  beneficiaryUnit?: BeneficiaryUnit;
  benefitCategory?: BenefitCategory;
  operationalStatus?: OperationalStatus;
  canonicalAvailability?: CanonicalAvailability;
  evidenceLevel?: EvidenceLevel;
  parentUmbrella?: string;
  publicationDate?: string;
  documentUrl?: string;
  portalAvailabilityNote?: string;
  portalAvailabilityNoteHi?: string;
  alternativeRoutes?: AlternativeRoute[];
}

const VERIFIED_DATE = new Date('2026-12-01T00:00:00.000Z');

const RAW_VERIFIED_SCHEMES_DATASET: CuratedSchemeSeedRecord[] = [
  // 1. INCOME_SUPPORT — PM-KISAN (Central)
  {
    schemeCode: 'PM-KISAN',
    slug: 'pm-kisan-samman-nidhi',
    schemeName: 'Pradhan Mantri Kisan Samman Nidhi (PM-KISAN)',
    schemeNameHi: 'प्रधानमंत्री किसान सम्मान निधि (पीएम-किसान)',
    shortDescription:
      'Direct income support of ₹6,000 per year in 3 equal instalments to all eligible landholding farmer families.',
    shortDescriptionHi:
      'सभी पात्र भू-धारक किसान परिवारों को प्रति वर्ष ₹6,000 (₹2,000 की 3 बराबर किस्तों में) की सीधी आर्थिक सहायता।',
    detailedDescription:
      'PM-KISAN is a Central Sector scheme providing direct income support to all landholding farmer families across India (subject to exclusion criteria) to supplement financial needs for procuring farm inputs.',
    detailedDescriptionHi:
      'पीएम-किसान एक केंद्रीय योजना है जिसके तहत देश के सभी पात्र भू-धारक किसान परिवारों (अपवाद शर्तों के अधीन) को खेती से जुड़े खर्चों के लिए सीधे बैंक खाते में ₹6,000 प्रति वर्ष दिए जाते हैं।',
    category: 'INCOME_SUPPORT',
    tags: ['income support', 'dbt', 'landholder', 'central'],
    governmentLevel: 'CENTRAL',
    ministry: 'Ministry of Agriculture & Farmers Welfare',
    ministryHi: 'कृषि एवं किसान कल्याण मंत्रालय, भारत सरकार',
    department: 'Department of Agriculture & Farmers Welfare',
    departmentHi: 'कृषि एवं किसान कल्याण विभाग',
    applicableStates: [],
    benefitType: 'Direct Income Support (Cash Transfer)',
    benefitTypeHi: 'प्रत्यक्ष आय सहायता (डीबीटी)',
    benefitDescription:
      '₹6,000 per year transferred via DBT in three equal 4-monthly instalments of ₹2,000 each.',
    benefitDescriptionHi:
      'डीबीटी के माध्यम से प्रति वर्ष ₹6,000 (हर 4 महीने में ₹2,000 की तीन समान किस्तें) सीधे बैंक खाते में।',
    benefits: {
      amountText: '₹6,000 per year',
      amountTextHi: '₹6,000 प्रति वर्ष',
      financialAssistanceMinInr: 6000,
      financialAssistanceMaxInr: 6000,
      installments: '3 equal instalments of ₹2,000 every 4 months',
      installmentsHi: 'हर 4 महीने में ₹2,000 की 3 बराबर किस्तें',
    },
    eligibilitySummary:
      'All landholding farmer families (husband, wife, minor children) owning cultivable land as per state/UT revenue records, subject to official exclusions and mandatory eKYC.',
    eligibilitySummaryHi:
      'राज्य/केंद्र शासित प्रदेश के भू-अभिलेखों के अनुसार कृषि योग्य भूमि रखने वाले सभी किसान परिवार (पति, पत्नी व नाबालिग बच्चे), आधिकारिक अपवादों और अनिवार्य eKYC के अधीन।',
    eligibilityDetails: [
      'Farmer family must own cultivable land as per State/UT land records as of 01.02.2019 (post-cutoff fresh purchases are ineligible for 5 years unless acquired through succession/inheritance).',
      'Covers all landholding sizes (not restricted to small/marginal farmers).',
      'One benefit per farmer family unit.',
      'eKYC and Aadhaar-seeded (NPCI DBT) bank account are mandatory for instalment release.',
    ],
    eligibilityDetailsHi: [
      'किसान परिवार के नाम राज्य भू-अभिलेख में 01.02.2019 को या उससे पहले कृषि योग्य भूमि दर्ज होनी चाहिए (01.02.2019 के बाद खरीदी भूमि 5 वर्ष तक अपात्र, जब तक विरासत से प्राप्त न हो)।',
      'सभी भूमि आकार के भू-धारक किसान पात्र हैं (केवल छोटे किसानों तक सीमित नहीं)।',
      'एक किसान परिवार इकाई (पति, पत्नी, नाबालिग बच्चे) को एक ही लाभ मिलता है।',
      'किस्त प्राप्त करने के लिए eKYC और बैंक खाते का आधार/NPCI से लिंक होना अनिवार्य है।',
    ],
    exclusions: [
      'Institutional landholders.',
      'Land purchased after 01.02.2019 (except via succession/inheritance, subject to 5-year bar).',
      'Income tax payers in the last assessment year.',
      'Former/present constitutional post holders, MPs, MLAs, MLCs, Mayors, Zila Panchayat Chairpersons.',
      'Serving/retired Group A/B/C government & PSU employees (Multi-Tasking Staff / Group D exempt).',
      'Retired pensioners drawing ₹10,000 or more monthly pension (MTS/Group D exempt).',
      'Registered practising doctors, engineers, lawyers, CAs, and architects.',
    ],
    exclusionsHi: [
      'संस्थागत भूमिधारक।',
      '01.02.2019 के बाद खरीदी गई भूमि (उत्तराधिकार/विरासत के मामलों को छोड़कर, 5 वर्ष की अवधि तक अपात्र)।',
      'पिछले कर निर्धारण वर्ष में आयकर भरने वाले व्यक्ति।',
      'वर्तमान या पूर्व संवैधानिक पद धारक, सांसद, विधायक, महापौर व जिला पंचायत अध्यक्ष।',
      'केंद्र/राज्य सरकार व पीएसयू के सेवारत या सेवानिवृत्त कर्मचारी (चतुर्थ श्रेणी/MTS को छोड़कर)।',
      '₹10,000 या उससे अधिक मासिक पेंशन पाने वाले सेवानिवृत्त पेंशनभोगी (MTS को छोड़कर)।',
      'पंजीकृत चिकित्सक, इंजीनियर, वकील, चार्टर्ड अकाउंटेंट व आर्किटेक्ट।',
    ],
    eligibilityRules: {
      ruleVersion: '1.1.0',
      mandatoryAll: [
        {
          id: 'pmkisan-land-owner',
          field: 'landOwnershipStatus',
          operator: 'EQ',
          value: 'OWNER',
          requiredForCertainty: true,
          labelEn: 'Owns cultivable agricultural land in own/family name',
          labelHi: 'स्वयं/परिवार के नाम पर कृषि योग्य भूमि का स्वामित्व है',
        },
        {
          id: 'pmkisan-cutoff-2019',
          field: 'landHeldBeforeFeb2019OrInherited',
          operator: 'IS_TRUE',
          requiredForCertainty: true,
          labelEn: 'Land held on/before 01.02.2019 (or acquired via inheritance)',
          labelHi: 'भूमि 01.02.2019 से पूर्व स्वामित्व में है (या विरासत से प्राप्त है)',
        },
        {
          id: 'pmkisan-bank',
          field: 'hasBankAccount',
          operator: 'IS_TRUE',
          requiredForCertainty: true,
          labelEn: 'Has active bank account for DBT transfer',
          labelHi: 'डीबीटी के लिए सक्रिय बैंक खाता उपलब्ध है',
        },
      ],
      exclusionRules: [
        {
          id: 'pmkisan-ex-tax',
          field: 'isIncomeTaxPayer',
          operator: 'IS_TRUE',
          requiredForCertainty: false,
          labelEn: 'Income tax payer in last assessment year',
          labelHi: 'आयकर दाता (पिछले निर्धारण वर्ष में)',
        },
        {
          id: 'pmkisan-ex-govt-category',
          field: 'isGovtOrExcludedCategory',
          operator: 'IS_TRUE',
          requiredForCertainty: false,
          labelEn:
            'Institutional landholder, Govt/PSU employee (above Group D), ₹10,000+ pensioner, MP/MLA/constitutional post, or registered CA/doctor/engineer/lawyer/architect',
          labelHi:
            'संस्थागत भूमिधारक, सरकारी/PSU कर्मचारी (Group D को छोड़कर), ₹10,000+ पेंशनभोगी, जनप्रतिनिधि या पंजीकृत डॉक्टर/इंजीनियर/वकील/CA/आर्किटेक्ट',
        },
      ],
      requiredFields: [
        'landOwnershipStatus',
        'landHeldBeforeFeb2019OrInherited',
        'hasBankAccount',
        'isIncomeTaxPayer',
        'isGovtOrExcludedCategory',
      ],
    },
    documentsRequired: [
      'Land ownership record (Khatauni / ROR / Jamabandi)',
      'Aadhaar verification for eKYC (done on official portal/CSC)',
      'Bank account linked with Aadhaar (NPCI DBT enabled)',
      'Active mobile number for OTP verification',
    ],
    documentsRequiredHi: [
      'भूमि स्वामित्व अभिलेख (खसरा / खतौनी / आरओआर)',
      'eKYC हेतु आधार सत्यापन (आधिकारिक पोर्टल या CSC पर)',
      'आधार से लिंक (NPCI DBT सक्रिय) बैंक खाता',
      'OTP सत्यापन हेतु सक्रिय मोबाइल नंबर',
    ],
    applicationInstructions:
      'Register online on pmkisan.gov.in under Farmers Corner or visit the nearest Common Service Centre (CSC) / State nodal office.',
    applicationInstructionsHi:
      'pmkisan.gov.in पर Farmers Corner में पंजीकरण करें अथवा नजदीकी जन सेवा केंद्र (CSC) / कृषि कार्यालय में आवेदन करें।',
    onlineApplicationSteps: [
      'Visit https://pmkisan.gov.in/ and open Farmers Corner → New Farmer Registration.',
      'Verify mobile and land details as per state revenue records.',
      'Complete eKYC via OTP or CSC biometric authentication.',
    ],
    onlineApplicationStepsHi: [
      'आधिकारिक पोर्टल https://pmkisan.gov.in/ पर जाएं और "New Farmer Registration" चुनें।',
      'मोबाइल नंबर और भूमि अभिलेख विवरण दर्ज कर सत्यापित करें।',
      'पोर्टल या CSC के माध्यम से eKYC पूरा करें।',
    ],
    offlineApplicationSteps: [
      'Visit local Patwari / Revenue Officer or Common Service Centre (CSC) with land records.',
    ],
    offlineApplicationStepsHi: [
      'भूमि दस्तावेजों के साथ नजदीकी CSC केंद्र या तहसील/कृषि कार्यालय में संपर्क करें।',
    ],
    officialUrl: 'https://pmkisan.gov.in/',
    applicationUrl: 'https://pmkisan.gov.in/RegistrationFormupdated.aspx',
    departmentContact: 'PM-KISAN Helpline: 155261 / 011-24300606',
    applicationAvailability: 'OPEN',
    officialSourceName: 'PM-KISAN Official Portal (Ministry of Agriculture & Farmers Welfare)',
    sourceType: 'CENTRAL_PORTAL',
    sourceVerifiedAt: VERIFIED_DATE,
    lastVerifiedAt: VERIFIED_DATE,
    sourceVerifiedBy: 'Krishi Setu Verification Team',
    verificationStatus: 'VERIFIED',
    dataConfidence: 'HIGH',
    status: 'ACTIVE',
    isActive: true,
  },

  // 2. CROP_INSURANCE — PMFBY (Central)
  {
    schemeCode: 'PMFBY',
    slug: 'pradhan-mantri-fasal-bima-yojana',
    schemeName: 'Pradhan Mantri Fasal Bima Yojana (PMFBY)',
    schemeNameHi: 'प्रधानमंत्री फसल बीमा योजना (पीएमएफबीवाई)',
    shortDescription:
      'Comprehensive crop insurance covering yield losses from natural calamities, pests, and post-harvest risks at nominal farmer premiums.',
    shortDescriptionHi:
      'प्राकृतिक आपदा, कीट-रोग और कटाई के बाद के नुकसान से फसल सुरक्षा — खरीफ के लिए अधिकतम 2% और रबी के लिए 1.5% किसान प्रीमियम।',
    detailedDescription:
      'PMFBY provides affordable financial protection to farmers growing notified crops in notified areas against non-preventable natural risks from pre-sowing to post-harvest. Enrollment is voluntary for both loanee and non-loanee farmers.',
    detailedDescriptionHi:
      'पीएमएफबीवाई अधिसूचित क्षेत्रों में अधिसूचित फसलें उगाने वाले किसानों को बुवाई से लेकर कटाई के बाद तक होने वाले प्राकृतिक नुकसान से बीमा सुरक्षा देती है। ऋणी और गैर-ऋणी दोनों किसानों के लिए नामांकन स्वैच्छिक है।',
    category: 'CROP_INSURANCE',
    tags: ['crop insurance', 'pmfby', 'weather loss', 'tenant eligible'],
    governmentLevel: 'CENTRAL',
    ministry: 'Ministry of Agriculture & Farmers Welfare',
    ministryHi: 'कृषि एवं किसान कल्याण मंत्रालय, भारत सरकार',
    department: 'Department of Agriculture & Farmers Welfare',
    departmentHi: 'कृषि एवं किसान कल्याण विभाग',
    applicableStates: [],
    applicableSeasons: ['KHARIF', 'RABI'],
    benefitType: 'Crop Insurance',
    benefitTypeHi: 'फसल बीमा सुरक्षा',
    benefitDescription:
      'Subsidized crop insurance up to Sum Insured: Farmer pays max 2.0% for Kharif, 1.5% for Rabi, and 5.0% for Commercial/Horticultural crops; balance premium is subsidized by Central & State Governments.',
    benefitDescriptionHi:
      'बीमित राशि पर फसल क्षति सुरक्षा: किसान प्रीमियम खरीफ में अधिकतम 2.0%, रबी में 1.5% और बागवानी/वाणिज्यिक फसलों में 5.0%; शेष प्रीमियम केंद्र व राज्य सरकार वहन करती है।',
    benefits: {
      amountText: 'Farmer Premium: 1.5% (Rabi), 2.0% (Kharif), 5.0% (Commercial/Horticulture)',
      amountTextHi: 'किसान प्रीमियम: 1.5% (रबी), 2.0% (खरीफ), 5.0% (बागवानी/वाणिज्यिक)',
      insuranceCoverage:
        'Covers prevented sowing, standing crop yield losses, localized calamities (hailstorm, inundation), and post-harvest losses (up to 14 days).',
      insuranceCoverageHi:
        'बुवाई न हो पाने, खड़ी फसल में नुकसान, ओलावृष्टि/जलभराव (72 घंटे में सूचना), और कटाई के 14 दिन बाद तक के नुकसान का बीमा।',
    },
    eligibilitySummary:
      'All farmers (owner-cultivators, tenant farmers, and sharecroppers) growing state-notified crops in notified areas. Voluntary for both loanee and non-loanee farmers.',
    eligibilitySummaryHi:
      'अधिसूचित क्षेत्रों में राज्य द्वारा अधिसूचित फसलें उगाने वाले सभी किसान (भूमि मालिक, बंटाईदार और पट्टेदार किसान)। ऋणी एवं गैर-ऋणी सभी के लिए स्वैच्छिक।',
    eligibilityDetails: [
      'Open to landholders, tenant farmers, and sharecroppers.',
      'Crop and block/gram panchayat must be notified by the respective State Government for the target season.',
      'Enrollment must occur before the state-notified seasonal cut-off deadline.',
      'Voluntary for loanee farmers (can opt out at bank before cut-off) and non-loanee farmers.',
      '72-hour intimation applies to localized calamities (hailstorm, landslide, inundation, cloudburst, natural fire) and post-harvest cut-and-spread losses (up to 14 days); standing-crop yield losses use CCE.',
    ],
    eligibilityDetailsHi: [
      'स्वयं की भूमि वाले किसान, बंटाईदार और पट्टेदार किसान सभी पात्र हैं।',
      'संबंधित राज्य सरकार द्वारा उस सीजन में फसल और क्षेत्र (जिला/ब्लॉक) अधिसूचित होना चाहिए।',
      'राज्य द्वारा निर्धारित अंतिम तिथि (Cut-off Date) से पहले नामांकन आवश्यक है।',
      'बैंक से फसल ऋण लेने वाले (ऋणी) और गैर-ऋणी दोनों किसानों के लिए स्वैच्छिक है।',
      'ओलावृष्टि/जलभराव/भूस्खलन जैसी स्थानीय आपदा या कटाई के बाद 14 दिन तक के नुकसान की सूचना 72 घंटे में 14447 पर देना आवश्यक है; सामान्य उपज क्षति आकलन CCE से होता है।',
    ],
    exclusions: [
      'Crops or regions not notified by the State Government for the season.',
      'War, nuclear risks, or malicious/preventable damage.',
    ],
    exclusionsHi: [
      'संबंधित सीजन में राज्य सरकार द्वारा अधिसूचित न की गई फसलें या क्षेत्र।',
      'युद्ध या रोके जा सकने वाली लापरवाही से हुआ नुकसान।',
    ],
    eligibilityRules: {
      ruleVersion: '1.1.0',
      mandatoryAll: [
        {
          id: 'pmfby-cultivator',
          field: 'landOwnershipStatus',
          operator: 'IN',
          value: ['OWNER', 'TENANT', 'SHARECROPPER', 'LEASED'],
          requiredForCertainty: true,
          labelEn: 'Active cultivator (owner, tenant, leased, or sharecropper)',
          labelHi: 'सक्रिय कृषक (भूमि मालिक, पट्टेदार या बंटाईदार)',
        },
        {
          id: 'pmfby-crops',
          field: 'primaryCrops',
          operator: 'IS_PRESENT',
          requiredForCertainty: true,
          labelEn: 'Cultivates seasonal crops (subject to state crop notification)',
          labelHi: 'मौसमी फसलें उगाते हैं (राज्य अधिसूचना के अधीन)',
        },
        {
          id: 'pmfby-state',
          field: 'state',
          operator: 'IS_PRESENT',
          requiredForCertainty: true,
          labelEn: 'State specified for checking notified areas and deadlines',
          labelHi: 'अधिसूचित क्षेत्र व अंतिम तिथि जांचने हेतु राज्य दर्ज है',
        },
        {
          id: 'pmfby-district',
          field: 'district',
          operator: 'IS_PRESENT',
          requiredForCertainty: true,
          labelEn: 'District specified for checking state-notified crop/area list',
          labelHi: 'अधिसूचित जिला/फसल सूची जांचने हेतु जिला दर्ज है',
        },
      ],
      requiredFields: ['state', 'district', 'landOwnershipStatus', 'primaryCrops', 'currentSeason'],
      externalVerificationRequired: {
        reasonEn:
          'Cultivator, crop, district, and season inputs match preliminary criteria, but PMFBY coverage requires verifying State Government crop-and-district notification and open enrollment window for the season on pmfby.gov.in.',
        reasonHi:
          'कृषक, फसल, जिला और मौसम की प्रारंभिक शर्तें पूरी हैं, लेकिन PMFBY पात्रता की पुष्टि के लिए संबंधित राज्य सरकार की फसल/जिला अधिसूचना और सक्रिय नामांकन अंतिम तिथि को pmfby.gov.in पर सत्यापित करना आवश्यक है।',
        nextStepEn: 'Check State Notified Crops & Cut-off Date on https://pmfby.gov.in/ before applying.',
        nextStepHi: 'आवेदन से पहले https://pmfby.gov.in/ पर अपने जिले की अधिसूचित फसल व अंतिम तिथि अवश्य जांचें।',
      },
    },
    documentsRequired: [
      'Land record / Khasra-Khatauni or valid tenancy/sharecropping agreement',
      'Crop sowing certificate (from Patwari / Gram Sevak / self-declaration as per state norm)',
      'Bank passbook for premium debit & claim credit',
      'Identity document (for CSC/portal enrollment)',
    ],
    documentsRequiredHi: [
      'भूमि अभिलेख (खसरा-खतौनी) या वैध बंटाई/पट्टा प्रमाण पत्र',
      'फसल बुवाई प्रमाण पत्र (पटवारी / ग्राम सेवक या राज्य नियम अनुसार स्व-घोषणा)',
      'बैंक पासबुक विवरण',
      'पहचान प्रमाण (पोर्टल या CSC नामांकन हेतु)',
    ],
    applicationInstructions:
      'Apply online on pmfby.gov.in (Farmer Corner), through your crop-loan bank branch, or via CSC before seasonal cut-off dates.',
    applicationInstructionsHi:
      'सीजन की अंतिम तिथि से पहले pmfby.gov.in (Farmer Corner), अपनी बैंक शाखा, या नजदीकी CSC केंद्र से आवेदन करें।',
    onlineApplicationSteps: [
      'Visit https://pmfby.gov.in/ → Farmer Corner → Apply for Crop Insurance yourself.',
      'Select State, Season, Crop, and land details to calculate farmer premium.',
      'Submit application and retain receipt for claim tracking.',
    ],
    onlineApplicationStepsHi: [
      'https://pmfby.gov.in/ पर जाएं → Farmer Corner चुनें।',
      'अपना राज्य, सीजन, फसल और रकबा भरकर प्रीमियम की गणना करें।',
      'ऑनलाइन प्रीमियम जमा कर रसीद सुरक्षित रखें।',
    ],
    offlineApplicationSteps: [
      'Apply at your KCC/crop-loan bank branch or nearest Common Service Centre (CSC).',
    ],
    offlineApplicationStepsHi: [
      'अपनी बैंक शाखा (जहां से फसल ऋण है) या नजदीकी जन सेवा केंद्र (CSC) पर जाकर बीमा कराएं।',
    ],
    officialUrl: 'https://pmfby.gov.in/',
    applicationUrl: 'https://pmfby.gov.in/',
    departmentContact: 'Krishi Rakshak Helpline: 14447',
    applicationDeadline: 'Seasonal cut-off dates notified per state on pmfby.gov.in',
    applicationDeadlineHi: 'प्रत्येक सीजन की अंतिम तिथि राज्य सरकार द्वारा pmfby.gov.in पर घोषित होती है',
    applicationAvailability: 'SEASONAL_WINDOW',
    officialSourceName: 'Pradhan Mantri Fasal Bima Yojana Official Portal',
    sourceType: 'CENTRAL_PORTAL',
    sourceVerifiedAt: VERIFIED_DATE,
    lastVerifiedAt: VERIFIED_DATE,
    sourceVerifiedBy: 'Krishi Setu Verification Team',
    verificationStatus: 'VERIFIED',
    dataConfidence: 'HIGH',
    status: 'ACTIVE',
    isActive: true,
  },

  // 3. CREDIT_FINANCE — Kisan Credit Card (KCC) & MISS (Central)
  {
    schemeCode: 'KCC',
    slug: 'kisan-credit-card-miss',
    schemeName: 'Kisan Credit Card (KCC) & Modified Interest Subvention Scheme',
    schemeNameHi: 'किसान क्रेडिट कार्ड (केसीसी) व ब्याज अनुदान योजना',
    shortDescription:
      'Concessional farm & allied credit with 4% effective interest on prompt repayment (up to ₹3 lakh for crops; capped at ₹2 lakh for standalone animal husbandry/dairy/fisheries); collateral-free up to ₹2 lakh.',
    shortDescriptionHi:
      'खेती, पशुपालन व मत्स्य पालन हेतु सस्ता ऋण: समय पर भुगतान पर फसल के लिए ₹3 लाख तक और केवल पशुपालन/डेयरी/मत्स्य हेतु ₹2 लाख तक 4% प्रभावी ब्याज; ₹2 लाख तक बिना गारंटी।',
    detailedDescription:
      'KCC provides timely short-term credit to farmers for cultivation, post-harvest expenses, and working capital needs of dairy, livestock, and fisheries. Under the Modified Interest Subvention Scheme (MISS, FY 2025–26 Cabinet approval), farmers get a 7% base rate with an extra 3% Prompt Repayment Incentive (4% effective p.a.) up to ₹3.00 lakh for crop cultivation, and capped at ₹2.00 lakh for loans exclusively for animal husbandry, dairy, or fisheries.',
    detailedDescriptionHi:
      'केसीसी के तहत किसानों को फसल, कटाई खर्च, डेयरी, पशुपालन और मछली पालन हेतु सस्ता ऋण मिलता है। संशोधित ब्याज अनुदान योजना (MISS, FY 2025–26) के तहत 1 वर्ष में समय पर भुगतान पर 4% प्रभावी ब्याज दर फसल ऋण के लिए ₹3.00 लाख तक तथा केवल पशुपालन/डेयरी/मत्स्य पालन ऋण के लिए ₹2.00 लाख तक लागू होती है।',
    category: 'CREDIT_FINANCE',
    tags: ['kcc', 'credit', 'loan', 'interest subvention', 'dairy', 'fisheries'],
    governmentLevel: 'CENTRAL',
    ministry: 'Ministry of Agriculture & Farmers Welfare / Ministry of Finance',
    ministryHi: 'कृषि मंत्रालय एवं वित्त मंत्रालय, भारत सरकार',
    department: 'NABARD / Commercial Banks / RRBs / Cooperative Banks',
    departmentHi: 'नाबार्ड / वाणिज्यिक बैंक / क्षेत्रीय ग्रामीण व सहकारी बैंक',
    applicableStates: [],
    benefitType: 'Credit & Interest Subvention Facility',
    benefitTypeHi: 'सस्ता कृषि ऋण व ब्याज छूट',
    benefitDescription:
      '7% base rate reduced to 4% effective annual interest on prompt repayment within 1 year: up to ₹3.00 lakh for crop KCC (capped at ₹2.00 lakh for standalone animal husbandry/dairy/fisheries KCC), subject to annual GOI MISS extension. Mandatory collateral-free limit ₹2.00 lakh (₹3.00 lakh with tie-up).',
    benefitDescriptionHi:
      '7% आधार ब्याज दर, समय पर (1 वर्ष में) भुगतान पर 4% प्रभावी दर: फसल केसीसी हेतु ₹3.00 लाख तक तथा केवल पशुपालन/डेयरी/मत्स्य पालन केसीसी हेतु ₹2.00 लाख तक (वार्षिक सरकारी MISS नवीनीकरण के अधीन)। ₹2.00 लाख तक बिना गारंटी ऋण।',
    benefits: {
      amountText:
        'Collateral-free up to ₹2.00 lakh; 4% effective interest up to ₹3.00 lakh (Crop) / ₹2.00 lakh cap (Allied-only)',
      amountTextHi:
        '₹2.00 लाख तक बिना गारंटी; समय पर भुगतान पर ₹3.00 लाख (फसल) व ₹2.00 लाख सीमा (पशुपालन/डेयरी/मत्स्य) पर 4% प्रभावी ब्याज',
      financialAssistanceMaxInr: 300000,
    },
    eligibilitySummary:
      'All cultivating farmers (owner, tenant, sharecropper), SHGs/JLGs, and farmers engaged in animal husbandry, dairy, or fisheries with bank KYC eligibility.',
    eligibilitySummaryHi:
      'सभी कृषक (स्वयं की भूमि, पट्टेदार, बंटाईदार), स्वयं सहायता समूह, तथा बैंक KYC पात्र पशुपालन, डेयरी या मत्स्य पालन किसान।',
    eligibilityDetails: [
      'Owner-cultivators, tenant farmers, oral lessees, and sharecroppers.',
      'Animal Husbandry, Dairy, and Fisheries farmers qualify (4% MISS subvention cap is ₹2.00 lakh for standalone allied-sector KCC).',
      'Mandatory collateral-free KCC limit is ₹2.00 lakh (₹3.00 lakh only with tie-up arrangement).',
      'Prompt repayment within due date (max 1 year) required to avail 4% effective rate; MISS extension applies per fiscal year (approved for FY 2025–26).',
    ],
    eligibilityDetailsHi: [
      'भूमि स्वामी, पट्टेदार, मौखिक किरायेदार और बंटाईदार किसान।',
      'पशुपालन, डेयरी व मत्स्य पालन किसान पात्र हैं (केवल संबद्ध-क्षेत्र केसीसी के लिए 4% ब्याज छूट सीमा ₹2.00 लाख है)।',
      '₹2.00 लाख तक बिना किसी गारंटी/संपार्श्विक के ऋण सीमा लागू है।',
      '4% प्रभावी ब्याज दर केवल समय पर (अधिकतम 1 वर्ष में) पूर्ण भुगतान पर व सरकारी MISS अवधि के अनुसार लागू होती है।',
    ],
    exclusions: [
      'Borrowers with unresolved willful default / existing NPA accounts are subject to bank credit norms.',
    ],
    exclusionsHi: [
      'बकाया चूककर्ता (NPA) खातों वाले आवेदकों पर बैंक के ऋण नियम लागू होते हैं।',
    ],
    eligibilityRules: {
      ruleVersion: '1.1.0',
      mandatoryAll: [
        {
          id: 'kcc-bank',
          field: 'hasBankAccount',
          operator: 'IS_TRUE',
          requiredForCertainty: true,
          labelEn: 'Active bank account / banking KYC eligibility',
          labelHi: 'बैंक केवाईसी / सक्रिय बैंक खाता उपलब्ध है',
        },
      ],
      anyOfGroups: [
        {
          id: 'kcc-activity-or',
          labelEn: 'Engaged in crop cultivation, dairy, livestock, or fisheries',
          labelHi: 'खेती, डेयरी, पशुपालन या मत्स्य पालन में संलग्न हैं',
          conditions: [
            {
              id: 'kcc-cultivator',
              field: 'landOwnershipStatus',
              operator: 'IN',
              value: ['OWNER', 'TENANT', 'SHARECROPPER', 'LEASED'],
              labelEn: 'Cultivates owned or leased agricultural land',
              labelHi: 'स्वयं या पट्टे/बंटाई पर खेती करते हैं',
            },
            {
              id: 'kcc-dairy',
              field: 'dairyActivity',
              operator: 'IS_TRUE',
              labelEn: 'Engaged in dairy farming',
              labelHi: 'डेयरी व्यवसाय से जुड़े हैं',
            },
            {
              id: 'kcc-livestock',
              field: 'livestockOwnership',
              operator: 'IS_TRUE',
              labelEn: 'Engaged in livestock rearing',
              labelHi: 'पशुपालन करते हैं',
            },
            {
              id: 'kcc-fisheries',
              field: 'fisheriesActivity',
              operator: 'IS_TRUE',
              labelEn: 'Engaged in fisheries/aquaculture',
              labelHi: 'मत्स्य पालन करते हैं',
            },
          ],
        },
      ],
      requiredFields: ['hasBankAccount'],
    },
    documentsRequired: [
      'Identity proof & Address proof',
      'Land records (Khatauni) or tenancy proof / Animal Husbandry / Fisheries registration proof',
      'Passport-size photographs',
      'Filled KCC application form at bank / JanSamarth / CSC',
    ],
    documentsRequiredHi: [
      'पहचान और पता प्रमाण पत्र',
      'भूमि अभिलेख (खतौनी) या पट्टा प्रमाण / पशुपालन-मत्स्य पालन प्रमाण',
      'पासपोर्ट साइज फोटो',
      'बैंक / जनसमर्थ पोर्टल / CSC आवेदन पत्र',
    ],
    applicationInstructions:
      'Apply at your nearest Commercial Bank, Regional Rural Bank (RRB), Cooperative Bank, CSC, or via PM-KISAN / JanSamarth KCC portal.',
    applicationInstructionsHi:
      'नजदीकी बैंक शाखा, क्षेत्रीय ग्रामीण बैंक, सहकारी बैंक, CSC केंद्र अथवा JanSamarth पोर्टल के माध्यम से आवेदन करें।',
    onlineApplicationSteps: [
      'Visit https://www.jansamarth.in/ or pmkisan.gov.in (KCC Form) or apply via bank branch.',
    ],
    onlineApplicationStepsHi: [
      'https://www.jansamarth.in/ या बैंक शाखा में केसीसी आवेदन फॉर्म जमा करें।',
    ],
    offlineApplicationSteps: [
      'Submit filled KCC application with land/activity documents to your local bank branch.',
    ],
    offlineApplicationStepsHi: [
      'भूमि या पशुपालन दस्तावेजों के साथ अपनी नजदीकी बैंक शाखा में KCC फॉर्म जमा करें।',
    ],
    officialUrl: 'https://www.nabard.org/content.aspx?id=572&catid=23&mid=530',
    applicationUrl: 'https://www.jansamarth.in/',
    applicationAvailability: 'OPEN',
    officialSourceName: 'NABARD & Reserve Bank of India KCC / MISS Guidelines',
    sourceType: 'RBI_NABARD_CIRCULAR',
    sourceVerifiedAt: VERIFIED_DATE,
    lastVerifiedAt: VERIFIED_DATE,
    sourceVerifiedBy: 'Krishi Setu Verification Team',
    verificationStatus: 'VERIFIED',
    dataConfidence: 'HIGH',
    status: 'ACTIVE',
    isActive: true,
  },

  // 4. SOIL_HEALTH — Soil Health Card Scheme (Central)
  {
    schemeCode: 'SHC',
    slug: 'soil-health-card-scheme',
    schemeName: 'Soil Health Card (SHC) Scheme',
    schemeNameHi: 'मृदा स्वास्थ्य कार्ड योजना',
    shortDescription:
      'Free/subsidized laboratory testing of 12 soil parameters and crop-wise fertilizer recommendations every 2 years.',
    shortDescriptionHi:
      'खेत की मिट्टी के 12 पोषक तत्वों की जांच और फसल-वार संतुलित खाद की सिफारिश वाला मृदा स्वास्थ्य कार्ड।',
    detailedDescription:
      'Under the Soil Health Card scheme, State Agriculture Departments collect soil samples from farmers fields, test macro- and micro-nutrients in labs, and issue crop-wise nutrient recommendations.',
    detailedDescriptionHi:
      'इस योजना के तहत राज्य कृषि विभाग द्वारा खेत की मिट्टी के नमूने लेकर प्रयोगशाला में 12 तत्वों (N, P, K, S, Zn, pH आदि) की जांच की जाती है और किसान को खाद की सही मात्रा की सिफारिश दी जाती है।',
    category: 'SOIL_HEALTH',
    tags: ['soil testing', 'fertilizer recommendation', 'npk', 'soil health'],
    governmentLevel: 'CENTRAL',
    ministry: 'Ministry of Agriculture & Farmers Welfare',
    ministryHi: 'कृषि एवं किसान कल्याण मंत्रालय, भारत सरकार',
    department: 'Department of Agriculture & Farmers Welfare',
    departmentHi: 'कृषि एवं किसान कल्याण विभाग',
    applicableStates: [],
    benefitType: 'Soil Testing & Nutrient Advisory',
    benefitTypeHi: 'मृदा परीक्षण एवं पोषण परामर्श',
    benefitDescription:
      'Diagnostic report of 12 soil health parameters (N, P, K, S, Zn, Fe, Cu, Mn, Bo, pH, EC, OC) with tailored fertilizer and soil amendment recommendations.',
    benefitDescriptionHi:
      'मिट्टी के 12 मापदंडों की वैज्ञानिक जांच रिपोर्ट और फसल अनुसार यूरिया, डीएपी, पोटाश, जिंक व जिप्सम/चूना की सटीक सलाह।',
    benefits: {
      amountText: 'Soil testing & crop-wise fertilizer report (no commercial fee via govt labs)',
      amountTextHi: 'सरकारी प्रयोगशालाओं द्वारा मिट्टी जांच व फसल-वार उर्वरक सिफारिश',
    },
    eligibilitySummary: 'All resident farmers across India with cultivable agricultural land.',
    eligibilitySummaryHi: 'भारत के सभी कृषि योग्य भूमि पर खेती करने वाले किसान पात्र हैं।',
    eligibilityDetails: [
      'Available to all farmers across all States and UTs.',
      'Cards are issued periodically through State Soil Testing Laboratories and KVKs.',
    ],
    eligibilityDetailsHi: [
      'सभी राज्यों व केंद्र शासित प्रदेशों के किसानों के लिए उपलब्ध।',
      'मृदा परीक्षण प्रयोगशालाओं और कृषि विज्ञान केंद्रों (KVK) के माध्यम से कार्ड जारी होता है।',
    ],
    exclusions: ['Non-agricultural / urban non-farming plots are outside farm soil survey priority.'],
    exclusionsHi: ['गैर-कृषि भूखंड इस योजना के अंतर्गत नहीं आते।'],
    eligibilityRules: {
      ruleVersion: '1.1.0',
      mandatoryAll: [
        {
          id: 'shc-cultivator',
          field: 'landOwnershipStatus',
          operator: 'IN',
          value: ['OWNER', 'TENANT', 'SHARECROPPER', 'LEASED'],
          requiredForCertainty: true,
          labelEn: 'Cultivates agricultural land',
          labelHi: 'कृषि भूमि पर खेती करते हैं',
        },
      ],
      anyOfGroups: [
        {
          id: 'shc-crop-check',
          labelEn: 'Grows agricultural or horticulture crops on cultivable soil',
          labelHi: 'खेती या बागवानी फसलें उगाते हैं',
          conditions: [
            {
              id: 'shc-primary-crops',
              field: 'primaryCrops',
              operator: 'IS_PRESENT',
              labelEn: 'Primary crops listed on profile',
              labelHi: 'मुख्य फसलें दर्ज हैं',
            },
            {
              id: 'shc-horti-crops',
              field: 'horticultureCrops',
              operator: 'IS_PRESENT',
              labelEn: 'Horticulture crops listed on profile',
              labelHi: 'बागवानी फसलें दर्ज हैं',
            },
          ],
        },
      ],
      requiredFields: ['landOwnershipStatus'],
    },
    documentsRequired: [
      'Farmer name, village, and Khasra/plot number',
      'Composite soil sample from field (collected by extension worker or farmer)',
    ],
    documentsRequiredHi: [
      'किसान का नाम, गांव और खसरा/गाटा संख्या',
      'खेत से लिया गया मिट्टी का नमूना (कृषि विस्तार अधिकारी या स्वयं द्वारा)',
    ],
    applicationInstructions:
      'Check existing cards or register sample details at soilhealth.dac.gov.in or contact your village agricultural extension officer / nearest KVK.',
    applicationInstructionsHi:
      'soilhealth.dac.gov.in पर अपना कार्ड देखें या मिट्टी जांच के लिए नजदीकी कृषि विज्ञान केंद्र (KVK) / कृषि कार्यालय में संपर्क करें।',
    onlineApplicationSteps: [
      'Visit https://soilhealth.dac.gov.in/ to locate Soil Testing Labs and download issued cards.',
    ],
    onlineApplicationStepsHi: [
      'https://soilhealth.dac.gov.in/ पर जाकर नजदीकी मृदा परीक्षण प्रयोगशाला खोजें या जारी कार्ड डाउनलोड करें।',
    ],
    offlineApplicationSteps: [
      'Submit soil sample with Khasra details at your Block Agriculture Office or KVK.',
    ],
    offlineApplicationStepsHi: [
      'खसरा विवरण के साथ मिट्टी का नमूना ब्लॉक कृषि कार्यालय या KVK में जमा करें।',
    ],
    officialUrl: 'https://soilhealth.dac.gov.in/',
    applicationUrl: 'https://soilhealth.dac.gov.in/',
    applicationAvailability: 'OPEN',
    officialSourceName: 'Soil Health Card National Portal (DA&FW)',
    sourceType: 'CENTRAL_PORTAL',
    sourceVerifiedAt: VERIFIED_DATE,
    lastVerifiedAt: VERIFIED_DATE,
    sourceVerifiedBy: 'Krishi Setu Verification Team',
    verificationStatus: 'VERIFIED',
    dataConfidence: 'HIGH',
    status: 'ACTIVE',
    isActive: true,
  },

  // 5. IRRIGATION_WATER — PMKSY Per Drop More Crop (Central)
  {
    schemeCode: 'PMKSY-PDMC',
    slug: 'pmksy-per-drop-more-crop',
    schemeName: 'PMKSY — Per Drop More Crop (Micro Irrigation)',
    schemeNameHi: 'पीएम कृषि सिंचाई योजना — प्रति बूंद अधिक फसल (ड्रिप/स्प्रिंकलर)',
    shortDescription:
      'Financial assistance/subsidy for installing drip and sprinkler micro-irrigation systems to save water and boost yield.',
    shortDescriptionHi:
      'ड्रिप (टपक) और स्प्रिंकलर (फव्वारा) सिंचाई प्रणाली लगाने पर सरकारी अनुदान, जिससे पानी की बचत और उपज में वृद्धि होती है।',
    detailedDescription:
      'Per Drop More Crop (PDMC), implemented under Rashtriya Krishi Vikas Yojana (RKVY / PM-RKVY) by DA&FW, promotes precision micro-irrigation (Drip & Sprinkler systems) at farm level through State Agriculture / Horticulture Departments.',
    detailedDescriptionHi:
      'प्रति बूंद अधिक फसल (PDMC - वर्तमान में RKVY/PM-RKVY के अंतर्गत संचालित) किसानों को अपने खेतों में ड्रिप और स्प्रिंकलर सिंचाई संयंत्र लगाने पर राज्य कृषि/उद्यानिकी विभाग के माध्यम से वित्तीय अनुदान देती है।',
    category: 'IRRIGATION_WATER',
    tags: ['drip', 'sprinkler', 'micro irrigation', 'water saving', 'pmksy', 'rkvy'],
    governmentLevel: 'CENTRAL',
    ministry: 'Ministry of Agriculture & Farmers Welfare',
    ministryHi: 'कृषि एवं किसान कल्याण मंत्रालय, भारत सरकार',
    department: 'Department of Agriculture & Farmers Welfare (State Nodal Agencies)',
    departmentHi: 'कृषि विभाग / राज्य उद्यानिकी विभाग',
    applicableStates: [],
    benefitType: 'Irrigation Equipment Subsidy',
    benefitTypeHi: 'सूक्ष्म सिंचाई संयंत्र अनुदान',
    benefitDescription:
      '55% central pattern assistance for Small & Marginal farmers and 45% for Other farmers on approved drip/sprinkler unit costs (up to 5 hectares per beneficiary, subject to state top-ups and norms).',
    benefitDescriptionHi:
      'लघु एवं सीमांत किसानों के लिए 55% और अन्य किसानों के लिए 45% मानक अनुदान दर (अधिकतम 5 हेक्टेयर तक, राज्य अतिरिक्त टॉप-अप सहित)।',
    benefits: {
      amountText: '55% (Small/Marginal) / 45% (Others) baseline subsidy up to 5 ha (+ state top-up)',
      amountTextHi: '55% (लघु/सीमांत) / 45% (अन्य) मानक अनुदान, अधिकतम 5 हेक्टेयर तक (+ राज्य टॉप-अप)',
      subsidyPercentMin: 45,
      subsidyPercentMax: 55,
      equipmentOrInputSupport: 'Drip irrigation, micro-sprinkler, mini-sprinkler, portable sprinkler sets.',
      equipmentOrInputSupportHi: 'ड्रिप सिंचाई, मिनी स्प्रिंकलर और पोर्टेबल स्प्रिंकलर सेट।',
    },
    eligibilitySummary:
      'Farmers owning cultivable agricultural land with a dependable water/irrigation source. Apply through respective State Agriculture/Horticulture DBT portals.',
    eligibilitySummaryHi:
      'खेती योग्य भूमि और सिंचाई जल स्रोत (बोरवेल, कुआं, तालाब आदि) रखने वाले किसान अपने राज्य के पोर्टल के माध्यम से पात्र हैं।',
    eligibilityDetails: [
      'Must own agricultural land (or hold eligible long-term lease per state norms).',
      'Availability of water source (borewell, open well, pond, or canal lift) is required.',
      'Farmer category (Small/Marginal vs Others) determines subsidy percentage.',
    ],
    eligibilityDetailsHi: [
      'कृषि भूमि का स्वामित्व होना चाहिए।',
      'खेत पर सिंचाई का जल स्रोत (बोरवेल, कुआं, तालाब आदि) उपलब्ध होना आवश्यक है।',
      'किसान श्रेणी (लघु/सीमांत बनाम अन्य) के आधार पर अनुदान प्रतिशत तय होता है।',
    ],
    exclusions: [
      'Duplicate subsidy within the prescribed lock-in period on the same land parcel.',
    ],
    exclusionsHi: [
      'एक ही भूमि पर निर्धारित लॉक-इन अवधि के भीतर दोबारा अनुदान देय नहीं होता।',
    ],
    eligibilityRules: {
      ruleVersion: '1.1.0',
      mandatoryAll: [
        {
          id: 'pdmc-owner',
          field: 'landOwnershipStatus',
          operator: 'IN',
          value: ['OWNER', 'LEASED'],
          requiredForCertainty: true,
          labelEn: 'Owns cultivable agricultural land (or holds eligible lease)',
          labelHi: 'कृषि योग्य भूमि का स्वामित्व या वैध पट्टा है',
        },
        {
          id: 'pdmc-water',
          field: 'irrigationSource',
          operator: 'NEQ',
          value: 'Rainfed',
          requiredForCertainty: true,
          labelEn: 'Has an irrigation / water source (not purely rainfed without storage)',
          labelHi: 'खेत पर जल/सिंचाई स्रोत (बोरवेल/कुआं/तालाब) उपलब्ध है',
        },
      ],
      requiredFields: ['landOwnershipStatus', 'irrigationSource', 'farmerCategory'],
    },
    documentsRequired: [
      'Land record (Khatauni / Khasra)',
      'Identity proof & Bank passbook',
      'Water source declaration / certificate',
      'Quotation from registered micro-irrigation supplier (as per state portal)',
    ],
    documentsRequiredHi: [
      'भूमि अभिलेख (खसरा-खतौनी)',
      'पहचान पत्र व बैंक पासबुक',
      'जल स्रोत प्रमाण / घोषणा पत्र',
      'पंजीकृत सिंचाई कंपनी का कोटेशन (राज्य पोर्टल नियम अनुसार)',
    ],
    applicationInstructions:
      'Refer to pmksy.gov.in for national framework and apply through your State Agriculture/Horticulture DBT portal (e.g., MP mpdage, UP upagriculture, MH MahaDBT).',
    applicationInstructionsHi:
      'राष्ट्रीय दिशानिर्देशों के लिए pmksy.gov.in देखें और आवेदन अपने राज्य के कृषि/उद्यानिकी DBT पोर्टल पर करें।',
    onlineApplicationSteps: [
      'Check state portal link via pmksy.gov.in or state horticulture/agriculture department website.',
    ],
    onlineApplicationStepsHi: [
      'अपने राज्य के कृषि/उद्यानिकी DBT पोर्टल पर पंजीकरण कर ड्रिप/स्प्रिंकलर के लिए आवेदन करें।',
    ],
    offlineApplicationSteps: [
      'Contact District Horticulture Officer or Block Agriculture Office for target availability.',
    ],
    offlineApplicationStepsHi: [
      'लक्ष्य उपलब्धता जानने के लिए जिला उद्यानिकी अधिकारी या ब्लॉक कृषि कार्यालय में संपर्क करें।',
    ],
    officialUrl: 'https://pmksy.gov.in/',
    applicationUrl: 'https://pmksy.gov.in/',
    applicationAvailability: 'STATE_NOTIFIED',
    officialSourceName: 'PMKSY Official Portal (Department of Agriculture & Farmers Welfare)',
    sourceType: 'CENTRAL_PORTAL',
    sourceVerifiedAt: VERIFIED_DATE,
    lastVerifiedAt: VERIFIED_DATE,
    sourceVerifiedBy: 'Krishi Setu Verification Team',
    verificationStatus: 'VERIFIED',
    dataConfidence: 'HIGH',
    status: 'ACTIVE',
    isActive: true,
  },

  // 6. AGRICULTURAL_SUBSIDY — PM-KUSUM (Central / MNRE)
  {
    schemeCode: 'PM-KUSUM',
    slug: 'pm-kusum-solar-pump-scheme',
    schemeName: 'PM-KUSUM (Solar Agricultural Pumps & Feeder Solarisation)',
    schemeNameHi: 'पीएम-कुसुम योजना (सोलर कृषि पंप सब्सिडी)',
    shortDescription:
      'Central + State subsidy (typically 60% combined) for installing standalone solar pumps up to 7.5 HP or solarising existing grid pumps.',
    shortDescriptionHi:
      '7.5 HP तक के सोलर कृषि पंप लगाने (केंद्र + राज्य मिलाकर सामान्यतः 60% सब्सिडी) और मौजूदा पंप के सौरीकरण हेतु सहायता।',
    detailedDescription:
      'Pradhan Mantri Kisan Urja Suraksha evam Utthaan Mahabhiyaan (PM-KUSUM) administered by MNRE supports farmers with Component A (solar plants), Component B (standalone off-grid solar pumps up to 7.5 HP), and Component C (solarisation of grid-connected pumps).',
    detailedDescriptionHi:
      'नवीन एवं नवीकरणीय ऊर्जा मंत्रालय (MNRE) की पीएम-कुसुम योजना किसानों को डीजल/बिजली पंपों से मुक्ति दिलाकर सौर पंप (घटक B) और ग्रिड पंप सौरीकरण (घटक C) पर भारी सब्सिडी देती है।',
    category: 'AGRICULTURAL_SUBSIDY',
    tags: ['solar pump', 'irrigation', 'subsidy', 'mnre', 'kusum'],
    governmentLevel: 'CENTRAL',
    ministry: 'Ministry of New and Renewable Energy (MNRE)',
    ministryHi: 'नवीन एवं नवीकरणीय ऊर्जा मंत्रालय (MNRE), भारत सरकार',
    department: 'State Nodal Agencies (SNA) / Renewable Energy & Agriculture Depts',
    departmentHi: 'राज्य ऊर्जा विकास / कृषि नोडल एजेंसी',
    applicableStates: [],
    benefitType: 'Capital Subsidy (Solar Energy & Irrigation)',
    benefitTypeHi: 'सोलर पंप पूंजीगत सब्सिडी',
    benefitDescription:
      'For Component B standalone solar pumps (up to 7.5 HP): typically 30% Central Financial Assistance + 30% State subsidy (60% total; up to 50% CFA in North-East/Hill States/UTs).',
    benefitDescriptionHi:
      'घटक B (7.5 HP तक सोलर पंप) में सामान्यतः 30% केंद्रीय + 30% राज्य सब्सिडी (कुल 60%; विशेष/पहाड़ी राज्यों में 50% तक केंद्रीय सहायता)।',
    benefits: {
      amountText: '30% Central + 30% State subsidy (60% combined in general states; up to 50% CFA in special states)',
      amountTextHi: 'सामान्य राज्यों में कुल 60% सब्सिडी (30% केंद्र + 30% राज्य)',
      subsidyPercentMin: 30,
      subsidyPercentMax: 60,
    },
    eligibilitySummary:
      'Individual farmers, farmer groups, FPOs, WUAs, and cooperatives owning cultivable land with a water source. Always apply strictly via official .gov.in state portals.',
    eligibilitySummaryHi:
      'खेती योग्य भूमि और जल स्रोत रखने वाले किसान, किसान समूह, FPO व सहकारी समितियां पात्र हैं। आवेदन केवल आधिकारिक राज्य .gov.in पोर्टल से ही करें।',
    eligibilityDetails: [
      'Component A covers decentralized 500 kW–2 MW solar plants (or land leasing) on barren, fallow, pasture, or cultivable/rainfed land within 5 km of a DISCOM sub-station (subject to state feeder tender).',
      'Component B prioritizes off-grid farms replacing diesel pumps (where reliable grid power is absent) and requires an agricultural water source.',
      'Component C requires an existing grid-connected agricultural electricity pump and functional water source.',
      'Beware of fake websites; MNRE warns applicants to use only official .gov.in state portals.',
    ],
    eligibilityDetailsHi: [
      'घटक A के अंतर्गत DISCOM सब-स्टेशन के 5 किमी दायरे में बंजर, परती या असिंचित/कृषि भूमि पर 500 kW–2 MW सोलर प्लांट (या भूमि लीज) राज्य टेंडर के अधीन अनुमन्य है।',
      'घटक B मुख्यतः बिना बिजली कनेक्शन वाले खेतों (डीजल पंप के स्थान पर) के लिए है और इसमें कृषि जल स्रोत आवश्यक है।',
      'घटक C के लिए खेत पर पहले से ग्रिड बिजली पंप कनेक्शन व जल स्रोत होना आवश्यक है।',
      'केवल आधिकारिक .gov.in राज्य पोर्टल का ही उपयोग करें — फर्जी वेबसाइटों से सावधान रहें।',
    ],
    exclusions: ['Unofficial private/third-party sites are unauthorized; subsidies depend on state allocation quotas.'],
    exclusionsHi: ['अनधिकृत निजी पोर्टलों से आवेदन मान्य नहीं है; राज्य के कोटे के अनुसार आवंटन होता है।'],
    eligibilityRules: {
      ruleVersion: '1.1.0',
      mandatoryAll: [
        {
          id: 'kusum-land',
          field: 'landOwnershipStatus',
          operator: 'EQ',
          value: 'OWNER',
          requiredForCertainty: true,
          labelEn: 'Owns agricultural land',
          labelHi: 'कृषि भूमि का स्वामित्व है',
        },
        {
          id: 'kusum-water',
          field: 'irrigationSource',
          operator: 'NEQ',
          value: 'Rainfed',
          requiredForCertainty: true,
          labelEn: 'Has dependable water/irrigation source for solar pump (not purely rainfed)',
          labelHi: 'सोलर पंप हेतु जल/सिंचाई स्रोत उपलब्ध है (केवल वर्षा आधारित नहीं)',
        },
      ],
      requiredFields: ['landOwnershipStatus', 'irrigationSource', 'hasElectricityConnection'],
    },
    documentsRequired: [
      'Land ownership records (Khasra-Khatauni)',
      'Bank account details',
      'Electricity bill (for Component C) or declaration of off-grid status (for Component B)',
    ],
    documentsRequiredHi: [
      'भूमि अभिलेख (खसरा-खतौनी)',
      'बैंक खाता विवरण',
      'बिजली बिल (घटक C हेतु) या गैर-बिजली पंप घोषणा पत्र (घटक B हेतु)',
    ],
    applicationInstructions:
      'Consult pmkusum.mnre.gov.in for your State Nodal Agency link and apply only when your state opens an official .gov.in batch.',
    applicationInstructionsHi:
      'pmkusum.mnre.gov.in से अपने राज्य की नोडल एजेंसी (जैसे MP ऊर्जा विकास, UP कृषि) का आधिकारिक पोर्टल देखें और वहीं आवेदन करें।',
    onlineApplicationSteps: [
      'Visit https://pmkusum.mnre.gov.in/ → Check State Nodal Agencies directory → Apply on official state portal.',
    ],
    onlineApplicationStepsHi: [
      'https://pmkusum.mnre.gov.in/ पर जाकर अपने राज्य की नोडल एजेंसी के आधिकारिक पोर्टल पर आवेदन करें।',
    ],
    offlineApplicationSteps: [
      'Verify open tender/application batches with your District Agriculture or Renewable Energy office.',
    ],
    offlineApplicationStepsHi: [
      'जिला कृषि या अक्षय ऊर्जा कार्यालय से आवेदन बैच की तिथि पता करें।',
    ],
    officialUrl: 'https://pmkusum.mnre.gov.in/',
    applicationUrl: 'https://pmkusum.mnre.gov.in/',
    applicationAvailability: 'STATE_NOTIFIED',
    officialSourceName: 'PM-KUSUM Portal (Ministry of New & Renewable Energy)',
    sourceType: 'CENTRAL_PORTAL',
    sourceVerifiedAt: VERIFIED_DATE,
    lastVerifiedAt: VERIFIED_DATE,
    sourceVerifiedBy: 'Krishi Setu Verification Team',
    verificationStatus: 'VERIFIED',
    dataConfidence: 'HIGH',
    status: 'ACTIVE',
    isActive: true,
  },

  // 7. FARM_MACHINERY — SMAM (Central)
  {
    schemeCode: 'SMAM',
    slug: 'sub-mission-agricultural-mechanization',
    schemeName: 'Sub-Mission on Agricultural Mechanization (SMAM)',
    schemeNameHi: 'कृषि यंत्रीकरण पर उप-मिशन (SMAM)',
    shortDescription:
      'DBT subsidy on agricultural machinery, implements, and Custom Hiring Centers (CHCs) via agrimachinery.nic.in.',
    shortDescriptionHi:
      'ट्रैक्टर, रोटावेटर, सीड ड्रिल, थ्रेशर और कस्टम हायरिंग सेंटर के लिए DBT मशीनरी सब्सिडी।',
    detailedDescription:
      'SMAM promotes farm mechanization across India by providing financial assistance through DBT for purchasing farm equipment and establishing Custom Hiring Centres (CHCs) and Farm Machinery Banks.',
    detailedDescriptionHi:
      'SMAM योजना के तहत किसानों और किसान समूहों को आधुनिक कृषि यंत्र खरीदने तथा कस्टम हायरिंग सेंटर (CHC) स्थापित करने हेतु प्रत्यक्ष लाभ अंतरण (DBT) के जरिए अनुदान दिया जाता है।',
    category: 'FARM_MACHINERY',
    tags: ['machinery', 'tractor', 'rotavator', 'chc', 'smam', 'dbt'],
    governmentLevel: 'CENTRAL',
    ministry: 'Ministry of Agriculture & Farmers Welfare',
    ministryHi: 'कृषि एवं किसान कल्याण मंत्रालय, भारत सरकार',
    department: 'Mechanization & Technology Division',
    departmentHi: 'कृषि यांत्रिकी प्रभाग',
    applicableStates: [],
    benefitType: 'Farm Machinery DBT Subsidy',
    benefitTypeHi: 'कृषि यंत्र सब्सिडी (DBT)',
    benefitDescription:
      'Financial subsidy for procuring approved agricultural implements/machines (typically 40% General; 50% Small/Marginal/SC/ST/Women/NE for individuals; 40% CHCs; up to 80% up to ₹30 lakh for FPO/SHG Farm Machinery Banks).',
    benefitDescriptionHi:
      'अनुमोदित कृषि यंत्रों पर 40% (सामान्य) व 50% (लघु/सीमांत/SC/ST/महिला) अनुदान, CHC पर 40% तथा FPO/SHG फार्म मशीनरी बैंक (₹30 लाख तक) हेतु 80% तक अनुदान।',
    benefits: {
      amountText: '40%–50% individual subsidy; up to 80% for FPO/SHG Machinery Banks (≤₹30L)',
      amountTextHi: 'व्यक्तिगत 40%–50%; FPO/SHG फार्म मशीनरी बैंक (₹30 लाख तक) पर 80% तक अनुदान',
      subsidyPercentMin: 40,
      subsidyPercentMax: 80,
    },
    eligibilitySummary:
      'Individual farmers, SHGs, cooperatives, and FPOs cultivating agricultural land. Subsidy slab depends on farmer category and existing equipment ownership.',
    eligibilitySummaryHi:
      'खेती करने वाले किसान, FPO और किसान समूह पात्र हैं। सटीक अनुदान प्रतिशत किसान श्रेणी और मौजूदा यंत्र स्वामित्व पर निर्भर करता है।',
    eligibilityDetails: [
      'Individual farmers can apply for subsidized farm implements via the national/state DBT machinery portal.',
      'FPOs and Rural Entrepreneurs can apply for Custom Hiring Centres (CHCs).',
      'Equipment purchased must meet tested BIS / approved manufacturer specifications.',
    ],
    eligibilityDetailsHi: [
      'व्यक्तिगत किसान राष्ट्रीय या राज्य कृषि यंत्र DBT पोर्टल पर आवेदन कर सकते हैं।',
      'FPO व ग्रामीण समूह कस्टम हायरिंग सेंटर (CHC) के लिए आवेदन कर सकते हैं।',
      'क्रय किया गया यंत्र अनुमोदित एवं परीक्षण-प्रमाणित निर्माता का होना आवश्यक है।',
    ],
    exclusions: ['Prior subsidy availed on the identical implement within the state lock-in period.'],
    exclusionsHi: ['निर्धारित अवधि में उसी यंत्र पर पहले ही सब्सिडी प्राप्त करने वाले किसान।'],
    eligibilityRules: {
      ruleVersion: '1.0.0',
      mandatoryAll: [],
      anyOfGroups: [
        {
          id: 'smam-farmer-or-fpo',
          labelEn: 'Cultivating farmer or FPO member',
          labelHi: 'कृषक अथवा FPO सदस्य हैं',
          conditions: [
            {
              id: 'smam-land',
              field: 'landOwnershipStatus',
              operator: 'IN',
              value: ['OWNER', 'LEASED', 'TENANT'],
              labelEn: 'Owns or leases agricultural land',
              labelHi: 'कृषि भूमि स्वामित्व या पट्टा है',
            },
            {
              id: 'smam-fpo',
              field: 'fpoMembership',
              operator: 'IS_TRUE',
              labelEn: 'Member of an FPO / cooperative',
              labelHi: 'FPO या सहकारी समिति के सदस्य हैं',
            },
          ],
        },
      ],
      requiredFields: ['farmerCategory'],
    },
    documentsRequired: [
      'Land records (Khatauni / ROR)',
      'Bank passbook & Identity proof',
      'Caste / Category certificate (if claiming higher SC/ST subsidy slab)',
    ],
    documentsRequiredHi: [
      'भूमि अभिलेख (खसरा-खतौनी)',
      'बैंक पासबुक व पहचान प्रमाण',
      'जाति/श्रेणी प्रमाण पत्र (यदि आरक्षित श्रेणी अनुदान का दावा हो)',
    ],
    applicationInstructions:
      'Register as a farmer on agrimachinery.nic.in (or your State Agriculture Engineering portal like mpdage / upagriculture) to select approved implements.',
    applicationInstructionsHi:
      'agrimachinery.nic.in अथवा अपने राज्य के कृषि अभियांत्रिकी/DBT पोर्टल पर पंजीकरण करके यंत्र का चयन करें।',
    onlineApplicationSteps: [
      'Visit https://www.agrimachinery.nic.in/ → Registration → Farmer → Fill state, district, and machine selection.',
    ],
    onlineApplicationStepsHi: [
      'https://www.agrimachinery.nic.in/ पर जाकर Farmer Registration करें और आवश्यक यंत्र चुनें।',
    ],
    offlineApplicationSteps: [
      'Contact District Agricultural Engineer / Block Agriculture Office for lottery & verification dates.',
    ],
    offlineApplicationStepsHi: [
      'जिला कृषि अभियांत्रिकी कार्यालय से लॉटरी एवं भौतिक सत्यापन तिथि की जानकारी लें।',
    ],
    officialUrl: 'https://www.agrimachinery.nic.in/',
    applicationUrl: 'https://www.agrimachinery.nic.in/',
    applicationAvailability: 'STATE_NOTIFIED',
    officialSourceName: 'SMAM Direct Benefit Transfer Portal (agrimachinery.nic.in)',
    sourceType: 'CENTRAL_PORTAL',
    sourceVerifiedAt: VERIFIED_DATE,
    lastVerifiedAt: VERIFIED_DATE,
    sourceVerifiedBy: 'Krishi Setu Verification Team',
    verificationStatus: 'VERIFIED',
    dataConfidence: 'HIGH',
    status: 'ACTIVE',
    isActive: true,
  },

  // 8. SEEDS_FERTILIZERS — SMSP / Seed Village Programme (Central)
  {
    schemeCode: 'SMSP-SEED',
    slug: 'sub-mission-seed-planting-material',
    schemeName: 'Sub-Mission on Seed and Planting Material (Seed Village Programme)',
    schemeNameHi: 'बीज एवं रोपण सामग्री उप-मिशन (बीज ग्राम कार्यक्रम)',
    shortDescription:
      'Certified seed subsidies, Seed Village training, and seed storage bin support to boost Seed Replacement Rate (SRR).',
    shortDescriptionHi:
      'गुणवत्तापूर्ण प्रमाणित बीज उत्पादन, बीज ग्राम प्रशिक्षण और बीज भंडारण कोठी पर सरकारी सहायता।',
    detailedDescription:
      'Implemented under RKVY / Krishonnati Yojana to enhance certified seed production, upgrade farm-saved seeds, and distribute quality seeds of cereals, pulses, oilseeds, and fodder through Seed Villages.',
    detailedDescriptionHi:
      'कृषोन्नति/आरकेवीवाई के अंतर्गत किसानों को उन्नत एवं प्रमाणित बीजों की उपलब्धता बढ़ाने, बीज प्रतिस्थापन दर सुधारने और गांव स्तर पर बीज उत्पादन को बढ़ावा देने की योजना।',
    category: 'SEEDS_FERTILIZERS',
    tags: ['seeds', 'seed village', 'pulses', 'oilseeds', 'cereals'],
    governmentLevel: 'CENTRAL',
    ministry: 'Ministry of Agriculture & Farmers Welfare',
    ministryHi: 'कृषि एवं किसान कल्याण मंत्रालय, भारत सरकार',
    department: 'Seeds Division, DA&FW',
    departmentHi: 'बीज प्रभाग, कृषि एवं किसान कल्याण विभाग',
    applicableStates: [],
    benefitType: 'Seed & Input Support',
    benefitTypeHi: 'प्रमाणित बीज व कृषि आदान सहायता',
    benefitDescription:
      'Subsidized foundation/certified seeds, farmer training on seed production, and financial support for seed storage bins under Seed Village clusters.',
    benefitDescriptionHi:
      'बीज ग्राम क्लस्टर में अनुदानित आधार/प्रमाणित बीज, बीज उत्पादन प्रशिक्षण तथा बीज भंडारण बिन पर सहायता।',
    benefits: {
      amountText: 'Subsidized foundation/certified seeds & seed storage assistance via State Seed Agencies',
      amountTextHi: 'राज्य बीज निगम व कृषि विभाग के माध्यम से अनुदानित बीज एवं भंडारण सहायता',
    },
    eligibilitySummary:
      'Cultivating farmers growing cereals, pulses, oilseeds, or fodder crops participating via State Agriculture Department or KVK Seed Village clusters.',
    eligibilitySummaryHi:
      'अनाज, दलहन, तिलहन या चारा फसल उगाने वाले किसान जो राज्य कृषि विभाग या KVK के बीज ग्राम कार्यक्रम से जुड़ते हैं।',
    eligibilityDetails: [
      'Implemented through State Agriculture Departments, SAUs, and KVKs.',
      'Focuses on pulses, oilseeds, cereals, and green manure crops.',
    ],
    eligibilityDetailsHi: [
      'राज्य कृषि विभागों, कृषि विश्वविद्यालयों और KVK के माध्यम से क्रियान्वित।',
      'दलहन, तिलहन, अनाज व हरी खाद की फसलों पर विशेष ध्यान।',
    ],
    exclusions: ['Commercial seed corporations outside notified cluster allocations.'],
    exclusionsHi: ['अधिसूचित क्लस्टर आवंटन से बाहर वाणिज्यिक बीज कंपनियां।'],
    eligibilityRules: {
      ruleVersion: '1.0.0',
      mandatoryAll: [
        {
          id: 'smsp-cultivator',
          field: 'landOwnershipStatus',
          operator: 'IN',
          value: ['OWNER', 'TENANT', 'SHARECROPPER', 'LEASED'],
          requiredForCertainty: true,
          labelEn: 'Active crop cultivator',
          labelHi: 'सक्रिय फसल उत्पादक किसान',
        },
        {
          id: 'smsp-crops',
          field: 'primaryCrops',
          operator: 'IS_PRESENT',
          requiredForCertainty: true,
          labelEn: 'Primary crops listed on profile',
          labelHi: 'प्रोफाइल में मुख्य फसलें दर्ज हैं',
        },
      ],
      requiredFields: ['landOwnershipStatus', 'primaryCrops'],
    },
    documentsRequired: [
      'Farmer registration / land holding details',
      'Crop sowing intention declaration at State Seed Agency / Block office',
    ],
    documentsRequiredHi: [
      'किसान पंजीकरण व भूमि जोत विवरण',
      'ब्लॉक कृषि कार्यालय / राज्य बीज निगम में फसल विवरण',
    ],
    applicationInstructions:
      'Contact your Block Agriculture Officer, State Seed Corporation outlet, or district KVK before Kharif/Rabi sowing to join Seed Village clusters.',
    applicationInstructionsHi:
      'खरीफ/रबी बुवाई से पहले अपने ब्लॉक कृषि अधिकारी, राज्य बीज निगम केंद्र या KVK से संपर्क करें।',
    onlineApplicationSteps: [
      'Check https://seednet.gov.in/, state agriculture portal, or https://agriwelfare.gov.in/ for Seeds Division advisories.',
    ],
    onlineApplicationStepsHi: [
      'https://seednet.gov.in/ या https://agriwelfare.gov.in/ अथवा राज्य कृषि पोर्टल पर बीज वितरण की सूचना देखें।',
    ],
    offlineApplicationSteps: [
      'Apply at your nearest KVK or Block Agriculture Office prior to sowing season.',
    ],
    offlineApplicationStepsHi: [
      'बुवाई से पूर्व नजदीकी KVK या ब्लॉक कृषि कार्यालय में बीज ग्राम पंजीकरण कराएं।',
    ],
    officialUrl: 'https://seednet.gov.in/',
    applicationAvailability: 'SEASONAL_WINDOW',
    officialSourceName: 'Ministry of Agriculture & Farmers Welfare (Seeds Division)',
    sourceType: 'MINISTRY_GUIDELINE',
    sourceVerifiedAt: VERIFIED_DATE,
    lastVerifiedAt: VERIFIED_DATE,
    sourceVerifiedBy: 'Krishi Setu Verification Team',
    verificationStatus: 'VERIFIED',
    dataConfidence: 'HIGH',
    status: 'ACTIVE',
    isActive: true,
  },

  // 9. HORTICULTURE_ORGANIC — PKVY (Central Organic Farming)
  {
    schemeCode: 'PKVY',
    slug: 'paramparagat-krishi-vikas-yojana',
    schemeName: 'Paramparagat Krishi Vikas Yojana (PKVY)',
    schemeNameHi: 'परंपरागत कृषि विकास योजना (पीकेवीवाई - जैविक खेती)',
    shortDescription:
      'Cluster-based DBT financial assistance for chemical-free organic farming, PGS-India certification, and market linkage.',
    shortDescriptionHi:
      'क्लस्टर आधारित जैविक खेती अपनाने वाले किसानों को जैविक आदान, PGS-India प्रमाणन और विपणन के लिए DBT सहायता।',
    detailedDescription:
      'PKVY promotes commercial organic production through certified cluster-based farming (typically 20-hectare clusters), extending DBT support for organic inputs, PGS certification, and organic produce branding on Jaivik Kheti.',
    detailedDescriptionHi:
      'पीकेवीवाई योजना समूह/क्लस्टर पद्धति से रासायनिक-मुक्त जैविक खेती को बढ़ावा देती है और जैविक खाद, बीज, पीजीएस प्रमाणीकरण तथा जैविक खेती पोर्टल पर विपणन में सहायता देती है।',
    category: 'HORTICULTURE_ORGANIC',
    tags: ['organic', 'pkvy', 'pgs certification', 'jaivik kheti'],
    governmentLevel: 'CENTRAL',
    ministry: 'Ministry of Agriculture & Farmers Welfare',
    ministryHi: 'कृषि एवं किसान कल्याण मंत्रालय, भारत सरकार',
    department: 'Integrated Nutrient Management / State Organic Agencies',
    departmentHi: 'जैविक खेती प्रभाग / राज्य नोडल एजेंसी',
    applicableStates: [],
    benefitType: 'Organic Farming Input & Certification Support',
    benefitTypeHi: 'जैविक खेती आदान एवं प्रमाणन सहायता',
    benefitDescription:
      '₹31,500 per hectare over 3 years for organic clusters (including ₹15,000/ha direct DBT for organic inputs; max 2 hectares per farmer) plus PGS-India certification and Jaivik Kheti market linkage.',
    benefitDescriptionHi:
      '3 वर्षों में ₹31,500 प्रति हेक्टेयर तक सहायता (जिसमें किसानों को ₹15,000/हेक्टेयर सीधे DBT द्वारा जैविक आदान हेतु, अधिकतम 2 हेक्टेयर प्रति किसान) व PGS-India प्रमाणन।',
    benefits: {
      amountText: '₹31,500/ha over 3 yrs (₹15,000/ha direct DBT inputs; max 2 ha/farmer)',
      amountTextHi: '3 वर्ष में ₹31,500/हेक्टेयर (₹15,000/हेक्टेयर DBT; अधिकतम 2 हेक्टेयर)',
      financialAssistanceMaxInr: 31500,
    },
    eligibilitySummary:
      'Farmers practicing or willing to adopt organic farming in cluster groups through state agencies and Regional Councils.',
    eligibilitySummaryHi:
      'जैविक खेती करने वाले या क्लस्टर समूह बनाकर जैविक खेती अपनाने के इच्छुक सभी किसान पात्र हैं।',
    eligibilityDetails: [
      'Operates via farmer groups/clusters registered under PGS-India.',
      'Open to farmers transitioning to certified chemical-free farming.',
    ],
    eligibilityDetailsHi: [
      'PGS-India के अंतर्गत पंजीकृत किसान समूहों/क्लस्टरों के माध्यम से संचालित।',
      'रासायनिक-मुक्त प्रमाणित खेती की ओर बढ़ने वाले सभी किसान पात्र हैं।',
    ],
    exclusions: ['Synthetic chemical pesticide/fertilizer application on enrolled organic plots.'],
    exclusionsHi: ['नामांकित जैविक भूखंड पर रासायनिक कीटनाशक या यूरिया का प्रयोग वर्जित है।'],
    eligibilityRules: {
      ruleVersion: '1.0.0',
      mandatoryAll: [
        {
          id: 'pkvy-land',
          field: 'landOwnershipStatus',
          operator: 'IN',
          value: ['OWNER', 'LEASED'],
          requiredForCertainty: true,
          labelEn: 'Owns or holds leased agricultural land',
          labelHi: 'कृषि भूमि का स्वामित्व या पट्टा है',
        },
        {
          id: 'pkvy-farming-type',
          field: 'farmingType',
          operator: 'IN',
          value: ['ORGANIC', 'NATURAL', 'MIXED'],
          requiredForCertainty: true,
          labelEn: 'Practices or is transitioning to Organic / Natural farming',
          labelHi: 'जैविक या प्राकृतिक खेती कर रहे हैं या अपनाना चाहते हैं',
        },
      ],
      requiredFields: ['landOwnershipStatus', 'farmingType'],
    },
    documentsRequired: [
      'Land holding details (Khasra)',
      'Cluster / Group membership registration under PGS-India',
      'Bank account for DBT',
    ],
    documentsRequiredHi: [
      'भूमि विवरण (खसरा)',
      'PGS-India क्लस्टर/समूह पंजीकरण',
      'डीबीटी हेतु बैंक खाता विवरण',
    ],
    applicationInstructions:
      'Register on jaivikkheti.in or contact your District Agriculture Office / Regional Council to join an active PKVY cluster.',
    applicationInstructionsHi:
      'jaivikkheti.in पर पंजीकरण करें या जिला कृषि कार्यालय से सक्रिय PKVY क्लस्टर की जानकारी लें।',
    onlineApplicationSteps: [
      'Visit https://pgsindia-ncof.gov.in/ for PGS-India certification and https://jaivikkheti.in/ for organic cluster market linkage.',
    ],
    onlineApplicationStepsHi: [
      'PGS-India प्रमाणन हेतु https://pgsindia-ncof.gov.in/ और विपणन हेतु https://jaivikkheti.in/ देखें।',
    ],
    offlineApplicationSteps: [
      'Join a local 20-hectare organic cluster via Block Agriculture Office or KVK.',
    ],
    offlineApplicationStepsHi: [
      'ब्लॉक कृषि कार्यालय या KVK के माध्यम से स्थानीय जैविक क्लस्टर में शामिल हों।',
    ],
    officialUrl: 'https://pgsindia-ncof.gov.in/',
    applicationUrl: 'https://jaivikkheti.in/',
    applicationAvailability: 'STATE_NOTIFIED',
    officialSourceName: 'Jaivik Kheti / Ministry of Agriculture (PKVY)',
    sourceType: 'CENTRAL_PORTAL',
    sourceVerifiedAt: VERIFIED_DATE,
    lastVerifiedAt: VERIFIED_DATE,
    sourceVerifiedBy: 'Krishi Setu Verification Team',
    verificationStatus: 'VERIFIED',
    dataConfidence: 'HIGH',
    status: 'ACTIVE',
    isActive: true,
  },

  // 10. HORTICULTURE_ORGANIC — NMNF (Natural Farming)
  {
    schemeCode: 'NMNF',
    slug: 'national-mission-natural-farming',
    schemeName: 'National Mission on Natural Farming (NMNF)',
    schemeNameHi: 'राष्ट्रीय प्राकृतिक खेती मिशन (NMNF)',
    shortDescription:
      'Supports chemical-free natural farming using indigenous cow-based bio-inputs (Jeevamrit, Beejamrit) and Bio-input Resource Centres.',
    shortDescriptionHi:
      'देसी गाय आधारित प्राकृतिक खेती (जीवामृत, बीजामृत) व बायो-इनपुट रिसोर्स सेंटर स्थापना हेतु राष्ट्रीय मिशन।',
    detailedDescription:
      'NMNF is a standalone Centrally Sponsored Scheme promoting ecosystem-based chemical-free natural farming integrated with livestock, establishing 10,000 Bio-input Resource Centres across clusters.',
    detailedDescriptionHi:
      'यह केंद्रीय प्रायोजित योजना पशुपालन आधारित रसायन-मुक्त प्राकृतिक खेती को बढ़ावा देती है और क्लस्टरों में बायो-इनपुट संसाधन केंद्र स्थापित करती है।',
    category: 'HORTICULTURE_ORGANIC',
    tags: ['natural farming', 'jeevamrit', 'beejamrit', 'nmnf', 'cow based'],
    governmentLevel: 'CENTRAL',
    ministry: 'Ministry of Agriculture & Farmers Welfare',
    ministryHi: 'कृषि एवं किसान कल्याण मंत्रालय, भारत सरकार',
    applicableStates: [],
    benefitType: 'Natural Farming Training & Cluster Support',
    benefitTypeHi: 'प्राकृतिक खेती प्रशिक्षण एवं आदान सहायता',
    benefitDescription:
      '₹4,000 per acre per year output-based incentive for 2 years (capped up to 1 acre per farmer), plus cluster handholding, Krishi Sakhis, and Bio-input Resource Centres (BRCs) in willing Gram Panchayats.',
    benefitDescriptionHi:
      '2 वर्षों तक प्रति वर्ष ₹4,000 प्रति एकड़ (अधिकतम 1 एकड़ प्रति किसान) प्रोत्साहन, साथ ही क्लस्टर में कृषि सखी मार्गदर्शन व बायो-इनपुट संसाधन केंद्र (BRC)।',
    benefits: {
      amountText: '₹4,000/acre/yr (for 2 yrs, up to 1 acre) + BRC bio-inputs & training',
      amountTextHi: '₹4,000/एकड़/वर्ष (2 वर्ष तक, अधिकतम 1 एकड़) + BRC व प्रशिक्षण',
      financialAssistanceMaxInr: 4000,
    },
    eligibilitySummary:
      'Farmers adopting natural farming practices, especially those integrating indigenous livestock/cattle on their farms.',
    eligibilitySummaryHi:
      'प्राकृतिक खेती अपनाने वाले किसान, विशेषकर जिनके पास देसी गोवंश या पशुपालन उपलब्ध है।',
    eligibilityDetails: [
      'Prioritizes farmers avoiding synthetic fertilizers and pesticides.',
      'Encourages livestock integration for on-farm Jeevamrit/Beejamrit preparation.',
    ],
    eligibilityDetailsHi: [
      'रासायनिक खाद व कीटनाशकों से मुक्त खेती करने वाले किसान।',
      'जीवामृत व बीजामृत बनाने के लिए देसी गाय/पशुपालन एकीकृत करने को प्राथमिकता।',
    ],
    exclusions: ['Use of synthetic chemical inputs on registered natural farming plots.'],
    exclusionsHi: ['पंजीकृत प्राकृतिक खेती भूमि पर रासायनिक खाद/दवाओं का उपयोग।'],
    eligibilityRules: {
      ruleVersion: '1.0.0',
      mandatoryAll: [
        {
          id: 'nmnf-land',
          field: 'landOwnershipStatus',
          operator: 'IN',
          value: ['OWNER', 'TENANT', 'LEASED', 'SHARECROPPER'],
          requiredForCertainty: true,
          labelEn: 'Active cultivator',
          labelHi: 'सक्रिय कृषक हैं',
        },
      ],
      anyOfGroups: [
        {
          id: 'nmnf-farming-or-livestock',
          labelEn: 'Practices natural/organic farming or owns livestock',
          labelHi: 'प्राकृतिक/जैविक खेती करते हैं अथवा पशुपालन करते हैं',
          conditions: [
            {
              id: 'nmnf-farming',
              field: 'farmingType',
              operator: 'IN',
              value: ['NATURAL', 'ORGANIC'],
              labelEn: 'Natural or Organic farming type',
              labelHi: 'प्राकृतिक या जैविक खेती',
            },
            {
              id: 'nmnf-livestock',
              field: 'livestockOwnership',
              operator: 'IS_TRUE',
              labelEn: 'Owns livestock for on-farm bio-inputs',
              labelHi: 'बायो-इनपुट हेतु पशुपालन उपलब्ध है',
            },
          ],
        },
      ],
      requiredFields: ['farmingType', 'livestockOwnership'],
    },
    documentsRequired: [
      'Farmer cluster enrollment via State Nodal Agency / KVK',
      'Land plot reference',
    ],
    documentsRequiredHi: [
      'राज्य नोडल एजेंसी / KVK में क्लस्टर नामांकन',
      'खेत का खसरा/विवरण',
    ],
    applicationInstructions:
      'Visit naturalfarming.dac.gov.in or enroll through your Gram Panchayat / Block Krishi Sakhi & KVK.',
    applicationInstructionsHi:
      'naturalfarming.dac.gov.in देखें या अपने ग्राम पंचायत / KVK में क्लस्टर पंजीकरण कराएं।',
    onlineApplicationSteps: [
      'Access guidelines and cluster registration portals on https://naturalfarming.dac.gov.in/.',
    ],
    onlineApplicationStepsHi: [
      'https://naturalfarming.dac.gov.in/ पर जाकर दिशानिर्देश और क्लस्टर पंजीकरण की जानकारी देखें।',
    ],
    offlineApplicationSteps: ['Enroll via local KVK or District Agriculture Technology Management Agency (ATMA).'],
    offlineApplicationStepsHi: ['नजदीकी KVK या आत्मा (ATMA) परियोजना कार्यालय से जुड़ें।'],
    officialUrl: 'https://naturalfarming.dac.gov.in/',
    applicationUrl: 'https://naturalfarming.dac.gov.in/',
    applicationAvailability: 'OPEN',
    officialSourceName: 'National Mission on Natural Farming Portal (DA&FW)',
    sourceType: 'CENTRAL_PORTAL',
    sourceVerifiedAt: VERIFIED_DATE,
    lastVerifiedAt: VERIFIED_DATE,
    sourceVerifiedBy: 'Krishi Setu Verification Team',
    verificationStatus: 'VERIFIED',
    dataConfidence: 'HIGH',
    status: 'ACTIVE',
    isActive: true,
  },

  // 11. HORTICULTURE_ORGANIC — MIDH / NHB Commercial Horticulture
  {
    schemeCode: 'MIDH-NHB',
    slug: 'midh-nhb-commercial-horticulture',
    schemeName: 'MIDH / National Horticulture Board (Commercial Horticulture & Cold Storage)',
    schemeNameHi: 'एकीकृत बागवानी विकास मिशन / राष्ट्रीय बागवानी बोर्ड (MIDH / NHB)',
    shortDescription:
      'Credit-linked back-ended subsidy (35%–45%) for commercial orchards, polyhouses, shade nets, and cold storage infrastructure.',
    shortDescriptionHi:
      'व्यावसायिक बागवानी, पॉलीहाउस, शेडनेट और कोल्ड स्टोरेज के लिए बैंक ऋण से जुड़ी 35% से 45% तक पूंजीगत सब्सिडी।',
    detailedDescription:
      'National Horticulture Board under MIDH provides credit-linked back-ended subsidies for commercial open-field horticulture, protected cultivation (polyhouses/shade nets), and post-harvest cold storage/ripening chambers.',
    detailedDescriptionHi:
      'राष्ट्रीय बागवानी बोर्ड (NHB) और MIDH योजना के अंतर्गत फलों के बगीचे, पॉलीहाउस/ग्रीनहाउस खेती, और कोल्ड स्टोरेज निर्माण पर बैंक लोन से जुड़ी बैक-एंडेड सब्सिडी मिलती है।',
    category: 'HORTICULTURE_ORGANIC',
    tags: ['horticulture', 'nhb', 'midh', 'polyhouse', 'cold storage', 'fruits'],
    governmentLevel: 'CENTRAL',
    ministry: 'Ministry of Agriculture & Farmers Welfare',
    ministryHi: 'कृषि एवं किसान कल्याण मंत्रालय, भारत सरकार',
    department: 'National Horticulture Board (NHB)',
    departmentHi: 'राष्ट्रीय बागवानी बोर्ड (NHB)',
    applicableStates: [],
    benefitType: 'Credit-Linked Back-Ended Subsidy',
    benefitTypeHi: 'बैंक ऋण आधारित बागवानी सब्सिडी',
    benefitDescription:
      'Credit-linked back-ended subsidy generally at 35% of eligible project cost in general areas and up to 45% in NE, Himalayan, scheduled areas, and specified UTs.',
    benefitDescriptionHi:
      'सामान्य क्षेत्रों में परियोजना लागत का लगभग 35% और पूर्वोत्तर/पहाड़ी/अनुसूचित क्षेत्रों में 45% तक बैक-एंडेड सब्सिडी।',
    benefits: {
      amountText: '35% subsidy (General areas) / 45% subsidy (NE/Himalayan/Scheduled areas), credit-linked',
      amountTextHi: 'सामान्य क्षेत्रों में 35% और विशेष/पहाड़ी क्षेत्रों में 45% ऋण-आधारित सब्सिडी',
      subsidyPercentMin: 35,
      subsidyPercentMax: 45,
    },
    eligibilitySummary:
      'Farmers, FPOs, cooperatives, and agri-entrepreneurs establishing commercial horticulture or protected cultivation with sanctioned bank term loan.',
    eligibilitySummaryHi:
      'बागवानी फसलें उगाने वाले किसान, FPO और उद्यमी जिनके पास बैंक से स्वीकृत टर्म लोन व भूमि/लीज उपलब्ध हो (सरकारी कर्मचारियों/सांसदों/विधायकों को छोड़कर)।',
    eligibilityDetails: [
      'Strictly governed by "One Family – One Subsidy" norm.',
      'Requires Detailed Project Report (DPR) and bank term loan sanction.',
      'Excludes MPs, MLAs, government employees (above MTS/Group-D), and pensioners drawing ≥ ₹10,000/month.',
    ],
    eligibilityDetailsHi: [
      '"एक परिवार - एक सब्सिडी" नियम लागू होता है।',
      'विस्तृत परियोजना रिपोर्ट (DPR) और बैंक से टर्म लोन की स्वीकृति आवश्यक है।',
      'सांसद, विधायक, सरकारी कर्मचारी (MTS को छोड़कर) और ₹10,000+ पेंशनभोगी अपात्र हैं।',
    ],
    exclusions: [
      'Constitutional post holders, MPs/MLAs, serving government/PSU employees (except MTS/Group D).',
      'Retired pensioners drawing ₹10,000/month or more (except Group D).',
      'Family members who have already availed NHB subsidy.',
    ],
    exclusionsHi: [
      'संवैधानिक पद धारक, सांसद/विधायक व सेवारत सरकारी कर्मचारी (चतुर्थ श्रेणी को छोड़कर)।',
      '₹10,000 या अधिक मासिक पेंशन पाने वाले सेवानिवृत्त कर्मचारी।',
      'जिनके परिवार में पहले ही NHB सब्सिडी ली जा चुकी हो।',
    ],
    eligibilityRules: {
      ruleVersion: '1.0.0',
      mandatoryAll: [
        {
          id: 'nhb-land',
          field: 'landOwnershipStatus',
          operator: 'IN',
          value: ['OWNER', 'LEASED'],
          requiredForCertainty: true,
          labelEn: 'Clear land ownership or registered lease deed',
          labelHi: 'भूमि स्वामित्व या पंजीकृत लीज दस्तावेज है',
        },
        {
          id: 'nhb-horti',
          field: 'horticultureCrops',
          operator: 'IS_PRESENT',
          requiredForCertainty: true,
          labelEn: 'Horticulture crops (fruits, vegetables, flowers) specified',
          labelHi: 'बागवानी फसलें (फल, सब्जी, फूल) दर्ज हैं',
        },
      ],
      exclusionRules: [
        {
          id: 'nhb-ex-govt',
          field: 'isGovtOrExcludedCategory',
          operator: 'IS_TRUE',
          requiredForCertainty: false,
          labelEn:
            'Constitutional post holder, MP/MLA, serving govt/PSU employee (above Group D), or ≥₹10,000/mo pensioner',
          labelHi:
            'संवैधानिक पद धारक, सांसद/विधायक, सरकारी कर्मचारी (Group D को छोड़कर) या ₹10,000+ पेंशनभोगी',
        },
      ],
      requiredFields: ['landOwnershipStatus', 'horticultureCrops', 'hasBankAccount'],
    },
    documentsRequired: [
      'Detailed Project Report (DPR)',
      'Land Record of Rights / Registered Lease Deed',
      'Bank term loan sanction letter',
    ],
    documentsRequiredHi: [
      'विस्तृत परियोजना रिपोर्ट (DPR)',
      'भूमि स्वामित्व अभिलेख या पंजीकृत लीज डीड',
      'बैंक टर्म लोन स्वीकृति पत्र',
    ],
    applicationInstructions:
      'Apply online at nhb.gov.in under "Apply Online" after obtaining bank term loan sanction.',
    applicationInstructionsHi:
      'बैंक से टर्म लोन स्वीकृत होने के बाद https://nhb.gov.in/ पर ऑनलाइन आवेदन करें।',
    onlineApplicationSteps: [
      'Prepare DPR → Obtain Bank Loan Sanction → Register & Apply Online at https://nhb.gov.in/.',
    ],
    onlineApplicationStepsHi: [
      'DPR तैयार करें → बैंक लोन स्वीकृति लें → https://nhb.gov.in/ पर ऑनलाइन आवेदन करें।',
    ],
    offlineApplicationSteps: ['Consult State NHB Centre or District Horticulture Officer.'],
    offlineApplicationStepsHi: ['राज्य NHB केंद्र या जिला उद्यानिकी कार्यालय से मार्गदर्शन लें।'],
    officialUrl: 'https://nhb.gov.in/',
    applicationUrl: 'https://nhb.gov.in/',
    applicationAvailability: 'OPEN',
    officialSourceName: 'National Horticulture Board (nhb.gov.in)',
    sourceType: 'CENTRAL_PORTAL',
    sourceVerifiedAt: VERIFIED_DATE,
    lastVerifiedAt: VERIFIED_DATE,
    sourceVerifiedBy: 'Krishi Setu Verification Team',
    verificationStatus: 'VERIFIED',
    dataConfidence: 'HIGH',
    status: 'ACTIVE',
    isActive: true,
  },

  // 12. DAIRY_LIVESTOCK — National Livestock Mission (NLM)
  {
    schemeCode: 'NLM',
    slug: 'national-livestock-mission',
    schemeName: 'National Livestock Mission (NLM) — Entrepreneurship Development',
    schemeNameHi: 'राष्ट्रीय पशुधन मिशन (NLM — पशुपालन उद्यमिता)',
    shortDescription:
      'Up to 50% back-ended capital subsidy for poultry, sheep/goat, piggery breeding farms and feed/fodder entrepreneurship.',
    shortDescriptionHi:
      'मुर्गी पालन, बकरी/भेड़ पालन, सुअर पालन और चारा/फीड इकाई लगाने पर 50% तक पूंजीगत सब्सिडी।',
    detailedDescription:
      'Implemented by the Department of Animal Husbandry & Dairying (DAHD) via nlm.udyamimitra.in to generate rural employment and entrepreneurship in livestock breeding and fodder units.',
    detailedDescriptionHi:
      'पशुपालन एवं डेयरी विभाग (DAHD) द्वारा संचालित इस योजना में बकरी, भेड़, मुर्गी पालन और चारा प्रसंस्करण इकाई स्थापित करने पर परियोजना लागत की 50% तक सब्सिडी मिलती है।',
    category: 'DAIRY_LIVESTOCK',
    tags: ['livestock', 'goat', 'poultry', 'fodder', 'subsidy', 'nlm'],
    governmentLevel: 'CENTRAL',
    ministry: 'Ministry of Fisheries, Animal Husbandry & Dairying',
    ministryHi: 'मत्स्यपालन, पशुपालन एवं डेयरी मंत्रालय, भारत सरकार',
    department: 'Department of Animal Husbandry & Dairying (DAHD)',
    departmentHi: 'पशुपालन एवं डेयरी विभाग',
    applicableStates: [],
    benefitType: 'Capital Subsidy (Livestock Entrepreneurship)',
    benefitTypeHi: 'पशुपालन पूंजीगत सब्सिडी',
    benefitDescription:
      'Up to 50% back-ended capital subsidy on eligible project costs for rural poultry, sheep/goat, piggery breeding farms, and fodder seed/silage units.',
    benefitDescriptionHi:
      'बकरी/भेड़, मुर्गी, सुअर पालन व साइलेज/चारा इकाई की परियोजना लागत पर 50% तक बैक-एंडेड पूंजीगत सब्सिडी।',
    benefits: {
      amountText: 'Up to 50% capital subsidy (back-ended, project-based)',
      amountTextHi: 'परियोजना लागत पर 50% तक पूंजीगत सब्सिडी',
      subsidyPercentMax: 50,
    },
    eligibilitySummary:
      'Individuals, SHGs, FPOs, JLGs, and cooperatives with owned or 10-year registered leased land and bank loan/equity arrangement.',
    eligibilitySummaryHi:
      'पशुपालन में रुचि रखने वाले किसान, SHG, FPO जिनके पास स्वयं की या कम से कम 10 वर्ष की पंजीकृत लीज भूमि हो।',
    eligibilityDetails: [
      'Applicant must hold owned land or registered lease (minimum 10 years).',
      'Requires project DPR, 10% margin equity, and bank loan sanction or self-financing proof as per guidelines.',
    ],
    eligibilityDetailsHi: [
      'स्वयं की भूमि या कम से कम 10 वर्ष की पंजीकृत लीज होना आवश्यक है।',
      'परियोजना रिपोर्ट (DPR) व बैंक ऋण स्वीकृति (या निर्धारित मानक अनुसार स्व-वित्तपोषण) आवश्यक है।',
    ],
    exclusions: ['Projects without required land tenure or state animal husbandry endorsement.'],
    exclusionsHi: ['आवश्यक भूमि अवधि या राज्य पशुपालन विभाग के अनुमोदन के बिना परियोजनाएं।'],
    eligibilityRules: {
      ruleVersion: '1.0.0',
      mandatoryAll: [
        {
          id: 'nlm-land',
          field: 'landOwnershipStatus',
          operator: 'IN',
          value: ['OWNER', 'LEASED'],
          requiredForCertainty: true,
          labelEn: 'Owns land or holds long-term registered lease',
          labelHi: 'स्वयं की भूमि या पंजीकृत लीज भूमि उपलब्ध है',
        },
      ],
      anyOfGroups: [
        {
          id: 'nlm-activity',
          labelEn: 'Engaged in livestock or dairy activity',
          labelHi: 'पशुपालन या डेयरी गतिविधि करते हैं',
          conditions: [
            {
              id: 'nlm-livestock',
              field: 'livestockOwnership',
              operator: 'IS_TRUE',
              labelEn: 'Engaged in livestock farming',
              labelHi: 'पशुपालन करते हैं',
            },
            {
              id: 'nlm-dairy',
              field: 'dairyActivity',
              operator: 'IS_TRUE',
              labelEn: 'Engaged in dairy/fodder farming',
              labelHi: 'डेयरी/चारा उत्पादन से जुड़े हैं',
            },
          ],
        },
      ],
      requiredFields: ['landOwnershipStatus', 'livestockOwnership'],
    },
    documentsRequired: [
      'Project DPR & Cost estimate',
      'Land ownership / 10-year registered lease deed',
      'Bank sanction / margin proof & identity documents',
    ],
    documentsRequiredHi: [
      'परियोजना रिपोर्ट (DPR)',
      'भूमि अभिलेख या 10-वर्षीय पंजीकृत लीज डीड',
      'बैंक ऋण स्वीकृति व पहचान दस्तावेज',
    ],
    applicationInstructions:
      'Apply online at https://nlm.udyamimitra.in/Home through State Implementing Agency screening.',
    applicationInstructionsHi:
      'https://nlm.udyamimitra.in/Home पोर्टल पर ऑनलाइन परियोजना प्रस्ताव जमा करें।',
    onlineApplicationSteps: [
      'Visit https://nlm.udyamimitra.in/Home → Select NLM Scheme → Submit project details for State Implementing Agency evaluation.',
    ],
    onlineApplicationStepsHi: [
      'https://nlm.udyamimitra.in/Home पर जाकर NLM आवेदन फॉर्म और DPR अपलोड करें।',
    ],
    offlineApplicationSteps: ['Contact District Veterinary / Animal Husbandry Officer for state screening schedule.'],
    offlineApplicationStepsHi: ['जिला पशुपालन अधिकारी से राज्य स्तरीय जांच प्रक्रिया की जानकारी लें।'],
    officialUrl: 'https://nlm.udyamimitra.in/Home',
    applicationUrl: 'https://nlm.udyamimitra.in/Home',
    applicationAvailability: 'OPEN',
    officialSourceName: 'NLM Udyamimitra Portal (DAHD)',
    sourceType: 'CENTRAL_PORTAL',
    sourceVerifiedAt: VERIFIED_DATE,
    lastVerifiedAt: VERIFIED_DATE,
    sourceVerifiedBy: 'Krishi Setu Verification Team',
    verificationStatus: 'VERIFIED',
    dataConfidence: 'HIGH',
    status: 'ACTIVE',
    isActive: true,
  },

  // 13. FISHERIES — PMMSY (Central Fisheries)
  {
    schemeCode: 'PMMSY',
    slug: 'pradhan-mantri-matsya-sampada-yojana',
    schemeName: 'Pradhan Mantri Matsya Sampada Yojana (PMMSY)',
    schemeNameHi: 'प्रधानमंत्री मत्स्य संपदा योजना (PMMSY)',
    shortDescription:
      'Financial assistance for fish farming ponds, biofloc/RAS aquaculture units, hatcheries, and fisheries cold-chain infrastructure.',
    shortDescriptionHi:
      'तालाब निर्माण, बायोफ्लॉक/RAS मछली पालन, हैचरी, और मत्स्य कोल्ड-चेन के लिए सरकारी वित्तीय सहायता।',
    detailedDescription:
      'PMMSY under the Department of Fisheries supports inland & marine fisheries, pond development, modern aquaculture (RAS/Biofloc), ice plants, and fisher livelihood support.',
    detailedDescriptionHi:
      'केंद्रीय मत्स्यपालन विभाग की इस योजना के अंतर्गत मछली पालन तालाब, बायोफ्लॉक इकाई, मत्स्य बीज हैचरी और शीत श्रृंखला अवसंरचना के लिए अनुदान दिया जाता है।',
    category: 'FISHERIES',
    tags: ['fisheries', 'aquaculture', 'pmmsy', 'biofloc', 'pond'],
    governmentLevel: 'CENTRAL',
    ministry: 'Ministry of Fisheries, Animal Husbandry & Dairying',
    ministryHi: 'मत्स्यपालन, पशुपालन एवं डेयरी मंत्रालय, भारत सरकार',
    department: 'Department of Fisheries',
    departmentHi: 'मत्स्यपालन विभाग',
    applicableStates: [],
    benefitType: 'Fisheries & Aquaculture Subsidy',
    benefitTypeHi: 'मत्स्य पालन वित्तीय सहायता',
    benefitDescription:
      'Unit-cost subsidy up to 40% for General category and up to 60% for SC, ST, and Women beneficiaries on approved fisheries & aquaculture projects per PMMSY operational norms.',
    benefitDescriptionHi:
      'स्वीकृत मत्स्य पालन परियोजना लागत पर सामान्य वर्ग को 40% तक तथा SC, ST एवं महिला लाभार्थियों को 60% तक अनुदान।',
    benefits: {
      amountText: 'Up to 40% (General) / 60% (SC/ST/Women) unit-cost subsidy',
      amountTextHi: 'सामान्य वर्ग को 40% तक / SC-ST-महिला को 60% तक इकाई-लागत अनुदान',
      subsidyPercentMin: 40,
      subsidyPercentMax: 60,
    },
    eligibilitySummary:
      'Fishers, fish farmers, fish vendors, SHGs, JLGs, and fisheries cooperatives owning or leasing eligible water bodies/land with functional bank accounts.',
    eligibilitySummaryHi:
      'मछुआरे, मत्स्य पालक किसान, SHG व सहकारी समितियां जिनके पास तालाब/जल क्षेत्र का स्वामित्व या वैध पट्टा तथा बैंक खाता हो।',
    eligibilityDetails: [
      'Must practice fisheries / aquaculture or propose an approved fisheries project.',
      'Must possess land/water-body ownership or valid lease rights.',
    ],
    eligibilityDetailsHi: [
      'मत्स्य पालन या जलीय कृषि से जुड़े होना आवश्यक है।',
      'तालाब/भूमि का स्वामित्व या वैध पट्टा (लीज) होना जरूरी है।',
    ],
    exclusions: ['Applicants lacking valid water-body tenure or state fisheries clearance.'],
    exclusionsHi: ['वैध जल-क्षेत्र पट्टा या राज्य मत्स्य विभाग की स्वीकृति न होने पर अपात्र।'],
    eligibilityRules: {
      ruleVersion: '1.0.0',
      mandatoryAll: [
        {
          id: 'pmmsy-fisheries',
          field: 'fisheriesActivity',
          operator: 'IS_TRUE',
          requiredForCertainty: true,
          labelEn: 'Engaged in fisheries / aquaculture',
          labelHi: 'मत्स्य पालन गतिविधि करते हैं',
        },
        {
          id: 'pmmsy-land',
          field: 'landOwnershipStatus',
          operator: 'IN',
          value: ['OWNER', 'LEASED'],
          requiredForCertainty: true,
          labelEn: 'Owns or holds lease on pond/aquaculture land',
          labelHi: 'तालाब/जल क्षेत्र का स्वामित्व या लीज है',
        },
        {
          id: 'pmmsy-bank',
          field: 'hasBankAccount',
          operator: 'IS_TRUE',
          requiredForCertainty: true,
          labelEn: 'Active bank account available',
          labelHi: 'सक्रिय बैंक खाता उपलब्ध है',
        },
      ],
      requiredFields: ['fisheriesActivity', 'landOwnershipStatus', 'hasBankAccount'],
    },
    documentsRequired: [
      'Pond / Water body ownership or lease deed',
      'DPR / Project proposal (via District Fisheries Office)',
      'Bank passbook & Identity proof',
    ],
    documentsRequiredHi: [
      'तालाब/जल क्षेत्र स्वामित्व या लीज दस्तावेज',
      'परियोजना प्रस्ताव (जिला मत्स्य अधिकारी के माध्यम से)',
      'बैंक पासबुक व पहचान पत्र',
    ],
    applicationInstructions:
      'Apply through pmmsy.dof.gov.in / National Fisheries Digital Platform (NFDP) or District Fisheries Office.',
    applicationInstructionsHi:
      'pmmsy.dof.gov.in या जिला मत्स्य पालन कार्यालय के माध्यम से आवेदन करें।',
    onlineApplicationSteps: [
      'Visit https://pmmsy.dof.gov.in/ for component guidelines and NFDP registration.',
    ],
    onlineApplicationStepsHi: [
      'https://pmmsy.dof.gov.in/ पर जाकर योजना के घटक देखें और NFDP पर पंजीकरण करें।',
    ],
    offlineApplicationSteps: ['Submit project DPR to the District Fisheries Development Officer.'],
    offlineApplicationStepsHi: ['जिला मत्स्य विकास अधिकारी को परियोजना प्रस्ताव जमा करें।'],
    officialUrl: 'https://pmmsy.dof.gov.in/',
    applicationUrl: 'https://pmmsy.dof.gov.in/',
    applicationAvailability: 'STATE_NOTIFIED',
    officialSourceName: 'PMMSY Portal (Department of Fisheries, Govt. of India)',
    sourceType: 'CENTRAL_PORTAL',
    sourceVerifiedAt: VERIFIED_DATE,
    lastVerifiedAt: VERIFIED_DATE,
    sourceVerifiedBy: 'Krishi Setu Verification Team',
    verificationStatus: 'VERIFIED',
    dataConfidence: 'HIGH',
    status: 'ACTIVE',
    isActive: true,
  },

  // 14. FPO_COOPERATIVES — Formation & Promotion of 10,000 FPOs (Central)
  {
    schemeCode: 'FPO-10000',
    slug: 'formation-promotion-10000-fpos',
    schemeName: 'Formation and Promotion of 10,000 Farmer Producer Organizations (FPOs)',
    schemeNameHi: '10,000 किसान उत्पादक संगठन (FPO) गठन एवं संवर्धन योजना',
    shortDescription:
      'Financial handholding up to ₹18 lakh management cost per FPO, equity grant up to ₹15 lakh, and credit guarantee up to ₹2 crore.',
    shortDescriptionHi:
      'नए किसान उत्पादक संगठनों (FPO) को ₹18 लाख तक प्रबंधन सहायता, ₹15 लाख तक इक्विटी ग्रांट और ₹2 करोड़ तक ऋण गारंटी।',
    detailedDescription:
      'Central Sector scheme enabling small and marginal farmers to collectivize into FPOs supported for 5 years by Cluster-Based Business Organizations (CBBOs) via SFAC, NABARD, and NCDC.',
    detailedDescriptionHi:
      'यह केंद्रीय योजना किसानों को FPO के रूप में संगठित होकर सामूहिक खरीद, प्रसंस्करण और बेहतर मंडी बिक्री करने हेतु 5 वर्षों तक तकनीकी और वित्तीय मदद देती है।',
    category: 'FPO_COOPERATIVES',
    tags: ['fpo', 'cooperative', 'equity grant', 'sfac', 'collective'],
    governmentLevel: 'CENTRAL',
    ministry: 'Ministry of Agriculture & Farmers Welfare',
    ministryHi: 'कृषि एवं किसान कल्याण मंत्रालय, भारत सरकार',
    department: 'SFAC / NABARD / NCDC',
    departmentHi: 'लघु कृषक कृषि व्यापार संघ (SFAC) / नाबार्ड / NCDC',
    applicableStates: [],
    benefitType: 'FPO Equity Grant, Management Support & Credit Guarantee',
    benefitTypeHi: 'FPO प्रबंधन, इक्विटी ग्रांट एवं ऋण गारंटी सहायता',
    benefitDescription:
      'Management cost support up to ₹18 lakh per FPO (over 3 years), matching equity grant up to ₹2,000/farmer member (max ₹15 lakh/FPO), and credit guarantee cover up to ₹2 crore.',
    benefitDescriptionHi:
      'प्रति FPO ₹18 लाख तक प्रबंधन लागत (3 वर्ष में), ₹2,000 प्रति सदस्य तक इक्विटी अनुदान (अधिकतम ₹15 लाख/FPO) और ₹2 करोड़ तक क्रेडिट गारंटी।',
    benefits: {
      amountText: 'Up to ₹18L management + ₹15L equity grant + ₹2 Cr credit guarantee per FPO',
      amountTextHi: 'प्रति FPO ₹18 लाख प्रबंधन सहायता + ₹15 लाख इक्विटी ग्रांट + ₹2 करोड़ ऋण गारंटी',
      financialAssistanceMaxInr: 1800000,
    },
    eligibilitySummary:
      'Farmer groups / collectives (minimum 300 members in plains, 100 in NE/hilly areas) registered as FPO/FPC or farmers joining an FPO.',
    eligibilitySummaryHi:
      'FPO सदस्य किसान अथवा समूह बनाने के इच्छुक किसान (मैदानी क्षेत्रों में न्यूनतम 300, पहाड़ी/पूर्वोत्तर में 100 किसान)।',
    eligibilityDetails: [
      'Operates through registered FPOs/FPCs supported by CBBOs.',
      'Individual farmers benefit by becoming shareholder members of local FPOs.',
    ],
    eligibilityDetailsHi: [
      'CBBO द्वारा समर्थित पंजीकृत FPO/FPC के माध्यम से संचालित।',
      'व्यक्तिगत किसान अपने क्षेत्र के FPO के सदस्य बनकर सामूहिक लाभ प्राप्त कर सकते हैं।',
    ],
    exclusions: ['Individual commercial businesses not organized as farmer collectives.'],
    exclusionsHi: ['व्यक्तिगत निजी कंपनियां जो किसान उत्पादक संगठन के रूप में पंजीकृत नहीं हैं।'],
    eligibilityRules: {
      ruleVersion: '1.0.0',
      mandatoryAll: [
        {
          id: 'fpo-membership',
          field: 'fpoMembership',
          operator: 'IS_TRUE',
          requiredForCertainty: true,
          labelEn: 'Member of an FPO or agricultural cooperative',
          labelHi: 'किसी FPO या कृषि सहकारी समिति के सदस्य हैं',
        },
      ],
      requiredFields: ['fpoMembership'],
    },
    documentsRequired: [
      'FPO registration certificate (Companies Act / Cooperative Act)',
      'Farmer shareholder list & CBBO endorsement',
    ],
    documentsRequiredHi: [
      'FPO पंजीकरण प्रमाण पत्र',
      'किसान सदस्य सूची एवं CBBO अनुमोदन',
    ],
    applicationInstructions:
      'Connect with SFAC (sfacindia.com), NABARD District Development Manager, or your block CBBO.',
    applicationInstructionsHi:
      'sfacindia.com देखें या अपने जिले के NABARD विकास प्रबंधक (DDM) / स्थानीय CBBO से संपर्क करें।',
    onlineApplicationSteps: ['Visit https://sfacindia.com/ for FPO registration and equity grant guidelines.'],
    onlineApplicationStepsHi: ['https://sfacindia.com/ पर जाकर FPO गठन और इक्विटी ग्रांट के नियम देखें।'],
    offlineApplicationSteps: ['Meet your district NABARD DDM or KVK to locate active FPOs in your block.'],
    offlineApplicationStepsHi: ['अपने जिले के नाबार्ड अधिकारी (DDM) या KVK से ब्लॉक के सक्रिय FPO की जानकारी लें।'],
    officialUrl: 'https://sfacindia.com/',
    applicationUrl: 'https://sfacindia.com/',
    applicationAvailability: 'OPEN',
    officialSourceName: 'Small Farmers Agribusiness Consortium (SFAC) / PIB',
    sourceType: 'MINISTRY_GUIDELINE',
    sourceVerifiedAt: VERIFIED_DATE,
    lastVerifiedAt: VERIFIED_DATE,
    sourceVerifiedBy: 'Krishi Setu Verification Team',
    verificationStatus: 'VERIFIED',
    dataConfidence: 'HIGH',
    status: 'ACTIVE',
    isActive: true,
  },

  // 15. AGRI_INFRASTRUCTURE — Agriculture Infrastructure Fund (AIF)
  {
    schemeCode: 'AIF',
    slug: 'agriculture-infrastructure-fund',
    schemeName: 'Agriculture Infrastructure Fund (AIF)',
    schemeNameHi: 'कृषि अवसंरचना कोष (Agriculture Infrastructure Fund)',
    shortDescription:
      '3% interest subvention & credit guarantee up to ₹2 crore loan for warehouses, cold storages, sorting/grading, and custom hiring units.',
    shortDescriptionHi:
      'गोदाम, कोल्ड स्टोरेज, ग्रेडिंग यूनिट और कस्टम हायरिंग सेंटर के लिए ₹2 करोड़ तक के लोन पर 3% ब्याज छूट व ऋण गारंटी।',
    detailedDescription:
      'AIF is a medium-to-long term debt financing facility for investment in viable post-harvest management projects and community farming assets across India.',
    detailedDescriptionHi:
      'एआईएफ योजना फसल कटाई के बाद के बुनियादी ढांचे (गोदाम, शीतगृह, पैक हाउस, प्रोसेसिंग यूनिट) और सामुदायिक कृषि परिसंपत्तियों के निर्माण हेतु सस्ता दीर्घकालिक ऋण प्रदान करती है।',
    category: 'AGRI_INFRASTRUCTURE',
    tags: ['warehouse', 'cold chain', 'aif', 'interest subvention', 'post harvest'],
    governmentLevel: 'CENTRAL',
    ministry: 'Ministry of Agriculture & Farmers Welfare',
    ministryHi: 'कृषि एवं किसान कल्याण मंत्रालय, भारत सरकार',
    department: 'Department of Agriculture & Farmers Welfare',
    departmentHi: 'कृषि एवं किसान कल्याण विभाग',
    applicableStates: [],
    benefitType: 'Debt Financing Interest Subvention & Credit Guarantee',
    benefitTypeHi: 'कृषि अवसंरचना ऋण ब्याज छूट (3%)',
    benefitDescription:
      '3% per annum interest subvention on term loans up to ₹2 crore (max 7 years) plus CGTMSE credit guarantee fee reimbursement.',
    benefitDescriptionHi:
      '₹2 करोड़ तक के टर्म लोन पर 3% वार्षिक ब्याज अनुदान (अधिकतम 7 वर्ष तक) एवं CGTMSE क्रेडिट गारंटी सहायता।',
    benefits: {
      amountText: '3% p.a. interest subvention up to ₹2 crore loan + credit guarantee coverage',
      amountTextHi: '₹2 करोड़ तक ऋण पर 3% सालाना ब्याज छूट + क्रेडिट गारंटी',
      financialAssistanceMaxInr: 20000000,
    },
    eligibilitySummary:
      'Farmers, FPOs, PACS, Marketing Cooperatives, SHGs, JLGs, and Agri-Entrepreneurs setting up viable post-harvest or community farm infrastructure.',
    eligibilitySummaryHi:
      'किसान, FPO, PACS, SHG और कृषि उद्यमी जो कटाई-उपरांत भंडारण, प्रसंस्करण या कस्टम हायरिंग अवसंरचना बना रहे हैं।',
    eligibilityDetails: [
      'Interest subvention capped at 3% per annum for loans up to ₹2 crore (interest rate post-subvention capped per RBI/scheme norms).',
      'Eligible projects include warehouses, silos, cold storages, sorting/grading units, e-marketing points, and primary processing.',
    ],
    eligibilityDetailsHi: [
      '₹2 करोड़ तक के ऋण पर प्रति वर्ष 3% ब्याज छूट (अधिकतम 7 वर्षों के लिए)।',
      'पात्र परियोजनाओं में गोदाम, कोल्ड स्टोरेज, ग्रेडिंग/सॉर्टिंग यूनिट, पैक हाउस और प्राथमिक प्रसंस्करण केंद्र शामिल हैं।',
    ],
    exclusions: ['Non-agricultural real estate or working capital trading without asset creation.'],
    exclusionsHi: ['बिना कृषि परिसंपत्ति निर्माण के सामान्य कार्यशील पूंजी या गैर-कृषि निर्माण।'],
    eligibilityRules: {
      ruleVersion: '1.0.0',
      mandatoryAll: [
        {
          id: 'aif-bank',
          field: 'hasBankAccount',
          operator: 'IS_TRUE',
          requiredForCertainty: true,
          labelEn: 'Active bank account for term loan processing',
          labelHi: 'बैंक ऋण प्रक्रिया हेतु सक्रिय बैंक खाता है',
        },
      ],
      anyOfGroups: [
        {
          id: 'aif-entity',
          labelEn: 'Farmer landowner, lessee, or FPO/cooperative member',
          labelHi: 'कृषक भूमिस्वामी/पट्टेदार अथवा FPO/सहकारी सदस्य',
          conditions: [
            {
              id: 'aif-land',
              field: 'landOwnershipStatus',
              operator: 'IN',
              value: ['OWNER', 'LEASED'],
              labelEn: 'Owns or leases project land',
              labelHi: 'परियोजना हेतु भूमि स्वामित्व या पट्टा है',
            },
            {
              id: 'aif-fpo',
              field: 'fpoMembership',
              operator: 'IS_TRUE',
              labelEn: 'Part of an FPO / cooperative / PACS',
              labelHi: 'FPO / सहकारी समिति के सदस्य हैं',
            },
          ],
        },
      ],
      requiredFields: ['landOwnershipStatus', 'hasBankAccount'],
      externalVerificationRequired: {
        reasonEn:
          'Preliminary entity/land and bank criteria match, but AIF (3% interest subvention up to ₹2 crore) cannot be confirmed without verifying an eligible post-harvest/community infrastructure project, a Detailed Project Report (DPR), and lending bank appraisal on agriinfra.dac.gov.in.',
        reasonHi:
          'भूमि/FPO और बैंक खाते की प्रारंभिक शर्तें पूरी हैं, लेकिन AIF (₹2 करोड़ तक ऋण पर 3% ब्याज छूट) की पात्रता हेतु कटाई-उपरांत या सामुदायिक कृषि अवसंरचना परियोजना, DPR और बैंक मूल्यांकन का सत्यापन agriinfra.dac.gov.in पर आवश्यक है।',
        nextStepEn:
          'Prepare an eligible post-harvest/infrastructure DPR and verify bank sanctionability on https://agriinfra.dac.gov.in/.',
        nextStepHi:
          'पात्र कृषि अवसंरचना परियोजना की DPR तैयार करें और https://agriinfra.dac.gov.in/ पर बैंक स्वीकृति की जांच करें।',
      },
    },
    documentsRequired: [
      'Detailed Project Report (DPR)',
      'Project site land ownership / registered lease document',
      'KYC and Bank appraisal submission on agriinfra.dac.gov.in',
    ],
    documentsRequiredHi: [
      'विस्तृत परियोजना रिपोर्ट (DPR)',
      'परियोजना स्थल के भूमि दस्तावेज या लीज डीड',
      'बैंक केवाईसी एवं पोर्टल आवेदन विवरण',
    ],
    applicationInstructions:
      'Register and submit your project DPR online on agriinfra.dac.gov.in for bank appraisal and Ministry verification.',
    applicationInstructionsHi:
      'https://agriinfra.dac.gov.in/ पर पंजीकरण कर परियोजना रिपोर्ट (DPR) अपलोड करें और बैंक से मूल्यांकन कराएं।',
    onlineApplicationSteps: [
      'Visit https://agriinfra.dac.gov.in/ → Beneficiary Registration → Submit DPR and select lending bank.',
    ],
    onlineApplicationStepsHi: [
      'https://agriinfra.dac.gov.in/ पर जाएं → Beneficiary Registration करें → DPR व बैंक चुनें।',
    ],
    offlineApplicationSteps: ['Discuss project viability with your lending bank Agriculture/MSME branch.'],
    offlineApplicationStepsHi: ['अपने बैंक की कृषि ऋण शाखा से परियोजना मूल्यांकन पर चर्चा करें।'],
    officialUrl: 'https://agriinfra.dac.gov.in/',
    applicationUrl: 'https://agriinfra.dac.gov.in/',
    applicationAvailability: 'OPEN',
    officialSourceName: 'Agriculture Infrastructure Fund Portal (DA&FW)',
    sourceType: 'CENTRAL_PORTAL',
    sourceVerifiedAt: VERIFIED_DATE,
    lastVerifiedAt: VERIFIED_DATE,
    sourceVerifiedBy: 'Krishi Setu Verification Team',
    verificationStatus: 'VERIFIED',
    dataConfidence: 'HIGH',
    status: 'ACTIVE',
    isActive: true,
  },

  // 16. AGRI_INFRASTRUCTURE / Market Access — e-NAM (Central)
  {
    schemeCode: 'ENAM',
    slug: 'enam-national-agriculture-market',
    schemeName: 'National Agriculture Market (e-NAM)',
    schemeNameHi: 'राष्ट्रीय कृषि बाजार (ई-नाम / e-NAM)',
    shortDescription:
      'Pan-India electronic mandi trading network offering transparent auction pricing and direct online bank payments across linked APMCs.',
    shortDescriptionHi:
      'देश भर की मंडियों को जोड़ने वाला ऑनलाइन ट्रेडिंग पोर्टल — पारदर्शी बोली और सीधे बैंक खाते में भुगतान।',
    detailedDescription:
      'e-NAM networks physical APMC mandis across India onto a unified digital platform for transparent price discovery, quality assaying, and online payment settlement to farmers.',
    detailedDescriptionHi:
      'ई-नाम (e-NAM) भारत की प्रमुख कृषि उपज मंडियों को जोड़ने वाला राष्ट्रीय इलेक्ट्रॉनिक बाजार है, जहां किसान अपनी उपज की गुणवत्ता जांच के साथ पारदर्शी ऑनलाइन बोली द्वारा देश भर के खरीदारों को बेच सकते हैं।',
    category: 'AGRI_INFRASTRUCTURE',
    tags: ['enam', 'mandi', 'online trading', 'price discovery'],
    governmentLevel: 'CENTRAL',
    ministry: 'Ministry of Agriculture & Farmers Welfare',
    ministryHi: 'कृषि एवं किसान कल्याण मंत्रालय, भारत सरकार',
    department: 'SFAC (Lead Implementing Agency)',
    departmentHi: 'लघु कृषक कृषि व्यापार संघ (SFAC)',
    applicableStates: [],
    benefitType: 'Digital Market Access & Transparent Payment',
    benefitTypeHi: 'ई-मंडी विपणन व पारदर्शी भुगतान सुविधा',
    benefitDescription:
      'Access to competitive inter-state/intra-state electronic bidding across integrated APMC mandis with direct online bank payment settlement.',
    benefitDescriptionHi:
      'एकीकृत मंडियों में प्रतिस्पर्धी ई-नीलामी तक पहुंच और फसल बिक्री का सीधा ऑनलाइन बैंक भुगतान।',
    benefits: {
      amountText: 'Transparent e-auction price discovery + direct online payment at e-NAM APMCs',
      amountTextHi: 'पारदर्शी ई-नीलामी मूल्य खोज और सीधे बैंक में ऑनलाइन भुगतान',
    },
    eligibilitySummary:
      'Any farmer with an active bank account selling agricultural produce at an e-NAM integrated APMC mandi.',
    eligibilitySummaryHi:
      'सक्रिय बैंक खाते वाला कोई भी किसान जो e-NAM से जुड़ी मंडी में अपनी उपज बेचता है।',
    eligibilityDetails: [
      'Farmer registration is free on enam.gov.in or at the APMC mandi gate.',
      'Quality assaying facilities available at participating mandis.',
    ],
    eligibilityDetailsHi: [
      'enam.gov.in या मंडी गेट पर किसान पंजीकरण निःशुल्क है।',
      'जुड़ी हुई मंडियों में उपज की गुणवत्ता जांच (Assaying) की सुविधा उपलब्ध होती है।',
    ],
    exclusions: ['APMCs not yet integrated on the e-NAM network.'],
    exclusionsHi: ['वे स्थानीय मंडियां जो अभी e-NAM नेटवर्क से नहीं जुड़ी हैं।'],
    eligibilityRules: {
      ruleVersion: '1.1.0',
      mandatoryAll: [
        {
          id: 'enam-cultivator',
          field: 'landOwnershipStatus',
          operator: 'IN',
          value: ['OWNER', 'TENANT', 'SHARECROPPER', 'LEASED'],
          requiredForCertainty: true,
          labelEn: 'Cultivates agricultural produce for mandi sale',
          labelHi: 'कृषि उपज उत्पादक किसान हैं',
        },
        {
          id: 'enam-bank',
          field: 'hasBankAccount',
          operator: 'IS_TRUE',
          requiredForCertainty: true,
          labelEn: 'Active bank account for direct payment settlement',
          labelHi: 'सीधे मंडी भुगतान के लिए बैंक खाता उपलब्ध है',
        },
      ],
      anyOfGroups: [
        {
          id: 'enam-crop-check',
          labelEn: 'Produces agricultural or horticulture crops for mandi sale',
          labelHi: 'मंडी बिक्री हेतु कृषि या बागवानी फसलें उगाते हैं',
          conditions: [
            {
              id: 'enam-primary-crops',
              field: 'primaryCrops',
              operator: 'IS_PRESENT',
              labelEn: 'Primary crops listed on profile',
              labelHi: 'मुख्य फसलें दर्ज हैं',
            },
            {
              id: 'enam-horti-crops',
              field: 'horticultureCrops',
              operator: 'IS_PRESENT',
              labelEn: 'Horticulture crops listed on profile',
              labelHi: 'बागवानी फसलें दर्ज हैं',
            },
          ],
        },
      ],
      requiredFields: ['landOwnershipStatus', 'hasBankAccount'],
    },
    documentsRequired: [
      'Bank account passbook (IFSC details)',
      'Identity proof & mobile number for mandi gate registration',
    ],
    documentsRequiredHi: [
      'बैंक पासबुक (IFSC सहित)',
      'पहचान पत्र व मोबाइल नंबर (मंडी गेट पंजीकरण हेतु)',
    ],
    applicationInstructions:
      'Register online at enam.gov.in (Farmer Registration) or at your nearest e-NAM enabled APMC mandi.',
    applicationInstructionsHi:
      'https://www.enam.gov.in/ पर ऑनलाइन पंजीकरण करें अथवा मंडी प्रवेश द्वार पर नाम दर्ज कराएं।',
    onlineApplicationSteps: [
      'Visit https://www.enam.gov.in/ → Registration → Farmer → Select your nearest e-NAM APMC.',
    ],
    onlineApplicationStepsHi: [
      'https://www.enam.gov.in/ पर जाकर Farmer Registration चुनें और अपनी मंडी का चयन करें।',
    ],
    offlineApplicationSteps: ['Register directly at the e-NAM helpdesk of your local APMC mandi.'],
    offlineApplicationStepsHi: ['अपनी स्थानीय APMC मंडी के e-NAM हेल्पडेस्क पर पंजीकरण कराएं।'],
    officialUrl: 'https://www.enam.gov.in/',
    applicationUrl: 'https://www.enam.gov.in/',
    applicationAvailability: 'OPEN',
    officialSourceName: 'National Agriculture Market (e-NAM) Official Portal',
    sourceType: 'CENTRAL_PORTAL',
    sourceVerifiedAt: VERIFIED_DATE,
    lastVerifiedAt: VERIFIED_DATE,
    sourceVerifiedBy: 'Krishi Setu Verification Team',
    verificationStatus: 'VERIFIED',
    dataConfidence: 'HIGH',
    status: 'ACTIVE',
    isActive: true,
  },

  // 17. WELFARE_PENSION — PM Kisan Maandhan Yojana (PM-KMY)
  {
    schemeCode: 'PM-KMY',
    slug: 'pm-kisan-maandhan-yojana',
    schemeName: 'Pradhan Mantri Kisan Maandhan Yojana (PM-KMY)',
    schemeNameHi: 'प्रधानमंत्री किसान मानधन योजना (किसान पेंशन योजना)',
    shortDescription:
      'Assured ₹3,000/month pension after age 60 for Small & Marginal Farmers (up to 2 hectares) entering between ages 18 and 40.',
    shortDescriptionHi:
      '18 से 40 वर्ष की आयु के लघु एवं सीमांत किसानों (2 हेक्टेयर तक भूमि) को 60 वर्ष की उम्र के बाद ₹3,000 मासिक पेंशन।',
    detailedDescription:
      'PM-KMY is a voluntary, contributory old-age social security pension scheme for Small and Marginal Farmers (cultivable land up to 2 hectares), offering ₹3,000 monthly pension after attaining 60 years of age.',
    detailedDescriptionHi:
      'पीएम-केएमवाई 2 हेक्टेयर तक कृषि भूमि वाले छोटे व सीमांत किसानों के लिए स्वैच्छिक पेंशन योजना है, जिसमें 18-40 वर्ष के बीच जुड़ने पर 60 वर्ष की आयु पूरी होने पर ₹3,000/माह पेंशन मिलती है।',
    category: 'WELFARE_PENSION',
    tags: ['pension', 'social security', 'pmkmy', 'age 18-40', 'small farmer'],
    governmentLevel: 'CENTRAL',
    ministry: 'Ministry of Agriculture & Farmers Welfare',
    ministryHi: 'कृषि एवं किसान कल्याण मंत्रालय, भारत सरकार',
    department: 'Department of Agriculture & Farmers Welfare (with LIC)',
    departmentHi: 'कृषि विभाग (LIC के सहयोग से)',
    applicableStates: [],
    benefitType: 'Old-Age Contributory Pension',
    benefitTypeHi: 'किसान वृद्धावस्था पेंशन',
    benefitDescription:
      'Minimum assured ₹3,000/month pension after age 60 (plus 50% family pension to spouse); farmer monthly contribution (₹55–₹200 based on entry age) matched equally by Central Government.',
    benefitDescriptionHi:
      '60 वर्ष की आयु के बाद ₹3,000/माह निश्चित पेंशन (मृत्यु के बाद जीवनसाथी को 50% पारिवारिक पेंशन); मासिक अंशदान ₹55–₹200 और बराबर सरकारी योगदान।',
    benefits: {
      amountText: '₹3,000/month pension from age 60; ₹55–₹200/month matched contribution',
      amountTextHi: '60 वर्ष बाद ₹3,000/माह पेंशन (प्रवेश आयु अनुसार ₹55–₹200 मासिक अंशदान)',
      financialAssistanceMinInr: 3000,
      financialAssistanceMaxInr: 3000,
    },
    eligibilitySummary:
      'Small and Marginal Farmers (cultivable land up to 2 hectares / ~4.94 acres) aged 18 to 40 years who are not covered under NPS, ESIC, EPFO, or PM-KISAN exclusion categories.',
    eligibilitySummaryHi:
      '18 से 40 वर्ष की आयु के लघु एवं सीमांत किसान (2 हेक्टेयर / ~4.94 एकड़ तक कृषि भूमि), जो NPS/EPFO/ESIC या आयकर के दायरे में न हों।',
    eligibilityDetails: [
      'Entry age strictly between 18 and 40 years.',
      'Cultivable landholding up to 2 hectares (~4.94 acres) as per state/UT land records as on 01.08.2019.',
      'PM-KISAN beneficiaries can opt to pay contribution directly from PM-KISAN instalments.',
    ],
    eligibilityDetailsHi: [
      'प्रवेश आयु 18 से 40 वर्ष के बीच होनी चाहिए।',
      '01.08.2019 के राज्य भू-अभिलेखों के अनुसार अधिकतम 2 हेक्टेयर (~4.94 एकड़) तक कृषि योग्य भूमि।',
      'पीएम-किसान लाभार्थी अपनी किस्त से सीधे मासिक अंशदान कटवाने का विकल्प चुन सकते हैं।',
    ],
    exclusions: [
      'Farmers above 40 years of age or below 18 years of age.',
      'Farmers holding more than 2 hectares (> 4.94 acres) of cultivable land as of 01.08.2019.',
      'Members covered by NPS, ESIC, EPFO, PM-SYM, or Income Tax payers and statutory PM-KISAN exclusion categories.',
    ],
    exclusionsHi: [
      '40 वर्ष से अधिक या 18 वर्ष से कम आयु के व्यक्ति।',
      '01.08.2019 को 2 हेक्टेयर (~4.94 एकड़) से अधिक कृषि भूमि रखने वाले किसान।',
      'NPS, ESIC, EPFO, PM-SYM के सदस्य, आयकर दाता या पीएम-किसान अपवाद श्रेणी के अंतर्गत आने वाले व्यक्ति।',
    ],
    eligibilityRules: {
      ruleVersion: '1.1.0',
      ageMin: 18,
      ageMax: 40,
      landholdingMinAcres: 0.01,
      landholdingMaxAcres: 4.94,
      mandatoryAll: [
        {
          id: 'pmkmy-owner',
          field: 'landOwnershipStatus',
          operator: 'EQ',
          value: 'OWNER',
          requiredForCertainty: true,
          labelEn: 'Landholder farmer (up to 2 hectares)',
          labelHi: 'भू-धारक किसान (अधिकतम 2 हेक्टेयर)',
        },
        {
          id: 'pmkmy-cutoff-aug2019',
          field: 'landHeldBeforeAug2019',
          operator: 'IS_TRUE',
          requiredForCertainty: true,
          labelEn: 'Cultivable landholding recorded as on 01.08.2019',
          labelHi: '01.08.2019 तक के राज्य भू-अभिलेखों में भूमि दर्ज है',
        },
        {
          id: 'pmkmy-bank',
          field: 'hasBankAccount',
          operator: 'IS_TRUE',
          requiredForCertainty: true,
          labelEn: 'Savings bank account for auto-debit & pension',
          labelHi: 'पेंशन व अंशदान हेतु बचत बैंक खाता है',
        },
      ],
      exclusionRules: [
        {
          id: 'pmkmy-ex-tax',
          field: 'isIncomeTaxPayer',
          operator: 'IS_TRUE',
          requiredForCertainty: false,
          labelEn: 'Income tax payer',
          labelHi: 'आयकर दाता',
        },
        {
          id: 'pmkmy-ex-social-sec',
          field: 'hasSocialSecurityCoverage',
          operator: 'IS_TRUE',
          requiredForCertainty: false,
          labelEn: 'Already covered under NPS, ESIC, EPFO, or PM-SYM',
          labelHi: 'NPS, ESIC, EPFO या PM-SYM के अंतर्गत पहले से शामिल',
        },
        {
          id: 'pmkmy-ex-govt',
          field: 'isGovtOrExcludedCategory',
          operator: 'IS_TRUE',
          requiredForCertainty: false,
          labelEn: 'Institutional landholder, Govt/PSU employee, or PM-KISAN statutory exclusion category',
          labelHi: 'संस्थागत भूमिधारक, सरकारी कर्मचारी या पीएम-किसान अपवाद श्रेणी',
        },
      ],
      requiredFields: [
        'age',
        'farmSizeAcres',
        'landOwnershipStatus',
        'landHeldBeforeAug2019',
        'hasBankAccount',
        'isIncomeTaxPayer',
        'hasSocialSecurityCoverage',
      ],
    },
    documentsRequired: [
      'Land records (up to 2 hectares)',
      'Savings Bank / Jan Dhan Account details',
      'Identity proof & mobile number at CSC / Maandhan portal',
    ],
    documentsRequiredHi: [
      'भूमि अभिलेख (2 हेक्टेयर तक)',
      'बचत बैंक खाता विवरण',
      'पहचान पत्र व मोबाइल नंबर (CSC या मानधन पोर्टल पर)',
    ],
    applicationInstructions:
      'Self-enroll online at maandhan.in or visit your nearest Common Service Centre (CSC) for biometric enrollment.',
    applicationInstructionsHi:
      'https://maandhan.in/ पर ऑनलाइन आवेदन करें अथवा नजदीकी CSC केंद्र पर जाकर पंजीकरण कराएं।',
    onlineApplicationSteps: [
      'Visit https://maandhan.in/ → Click Services → New Enrollment → Self Enrollment.',
    ],
    onlineApplicationStepsHi: [
      'https://maandhan.in/ पर जाएं → Self Enrollment चुनें और विवरण दर्ज करें।',
    ],
    offlineApplicationSteps: ['Visit any CSC (Common Service Centre) with bank passbook and land record.'],
    offlineApplicationStepsHi: ['बैंक पासबुक और खतौनी लेकर नजदीकी जन सेवा केंद्र (CSC) पर जाएं।'],
    officialUrl: 'https://maandhan.in/',
    applicationUrl: 'https://maandhan.in/',
    applicationAvailability: 'OPEN',
    officialSourceName: 'PM-Kisan Maandhan Official Portal (maandhan.in / pmkisan.gov.in)',
    sourceType: 'CENTRAL_PORTAL',
    sourceVerifiedAt: VERIFIED_DATE,
    lastVerifiedAt: VERIFIED_DATE,
    sourceVerifiedBy: 'Krishi Setu Verification Team',
    verificationStatus: 'VERIFIED',
    dataConfidence: 'HIGH',
    status: 'ACTIVE',
    isActive: true,
  },

  // 18. STATE_ASSISTANCE — Madhya Pradesh Mukhyamantri Kisan Kalyan Yojana
  {
    schemeCode: 'MP-KALYAN',
    slug: 'mp-mukhyamantri-kisan-kalyan-yojana',
    schemeName: 'Mukhyamantri Kisan Kalyan Yojana (Madhya Pradesh)',
    schemeNameHi: 'मुख्यमंत्री किसान कल्याण योजना (मध्य प्रदेश)',
    shortDescription:
      'Additional ₹6,000 per year (3 instalments of ₹2,000) to PM-KISAN beneficiary farmers in Madhya Pradesh.',
    shortDescriptionHi:
      'मध्य प्रदेश के पीएम-किसान लाभार्थी किसानों को राज्य सरकार की ओर से प्रति वर्ष ₹6,000 अतिरिक्त सहायता (₹2,000 की 3 किस्तें)।',
    detailedDescription:
      'Implemented by the Government of Madhya Pradesh as a state top-up to PM-KISAN. Eligible farmers verified under PM-KISAN in MP receive ₹6,000/year from the state in addition to PM-KISAN ₹6,000 (total ₹12,000/year).',
    detailedDescriptionHi:
      'मध्य प्रदेश सरकार द्वारा पीएम-किसान के पूरक के रूप में यह योजना चलाई जा रही है। इसके अंतर्गत मध्य प्रदेश के पीएम-किसान लाभार्थी किसानों को ₹6,000 वार्षिक राज्य सहायता मिलती है (कुल ₹12,000 प्रति वर्ष)।',
    category: 'STATE_ASSISTANCE',
    tags: ['madhya pradesh', 'income support', 'kisan kalyan', 'saara'],
    governmentLevel: 'STATE',
    ministry: 'Government of Madhya Pradesh — Revenue & Agriculture Department',
    ministryHi: 'मध्य प्रदेश शासन — राजस्व एवं कृषि विभाग',
    department: 'MP Revenue Department (SAARA Portal)',
    departmentHi: 'मध्य प्रदेश राजस्व विभाग (सारा पोर्टल)',
    applicableStates: ['Madhya Pradesh'],
    benefitType: 'State Top-Up Income Support',
    benefitTypeHi: 'राज्य अतिरिक्त आय सहायता (DBT)',
    benefitDescription:
      'Additional ₹6,000 per year in 3 equal instalments of ₹2,000 each via DBT to eligible PM-KISAN beneficiaries residing in Madhya Pradesh.',
    benefitDescriptionHi:
      'मध्य प्रदेश के पात्र पीएम-किसान लाभार्थियों को ₹2,000 की 3 बराबर किस्तों में ₹6,000 वार्षिक अतिरिक्त सहायता।',
    benefits: {
      amountText: '₹6,000 per year (₹2,000 × 3 instalments) in addition to PM-KISAN',
      amountTextHi: '₹6,000 प्रति वर्ष (₹2,000 की 3 किस्तें), पीएम-किसान के अतिरिक्त',
      financialAssistanceMinInr: 6000,
      financialAssistanceMaxInr: 6000,
    },
    eligibilitySummary:
      'Permanent resident farmers of Madhya Pradesh who are verified active beneficiaries under PM-KISAN.',
    eligibilitySummaryHi:
      'मध्य प्रदेश के मूल निवासी किसान जो केंद्र सरकार की पीएम-किसान सम्मान निधि के सक्रिय लाभार्थी हों।',
    eligibilityDetails: [
      'Must be a resident farmer with cultivable land in Madhya Pradesh.',
      'Must have an active, verified PM-KISAN beneficiary registration.',
    ],
    eligibilityDetailsHi: [
      'मध्य प्रदेश राज्य का निवासी और कृषि भूमि स्वामी होना अनिवार्य है।',
      'पीएम-किसान सम्मान निधि में सक्रिय एवं सत्यापित पंजीकरण होना आवश्यक है।',
    ],
    exclusions: [
      'Non-Madhya Pradesh residents.',
      'Farmers excluded or inactive under PM-KISAN.',
      'Income tax payers, serving/retired govt/PSU employees (except Group D/MTS), pensioners drawing ≥ ₹10,000/month, constitutional/elected post holders, and registered practicing professionals.',
    ],
    exclusionsHi: [
      'अन्य राज्यों के निवासी।',
      'पीएम-किसान से अपात्र या निष्क्रिय किए गए किसान।',
      'आयकर दाता, सरकारी/PSU कर्मचारी (Group D को छोड़कर), ₹10,000+ पेंशनभोगी, जनप्रतिनिधि व पंजीकृत पेशेवर।',
    ],
    eligibilityRules: {
      ruleVersion: '1.1.0',
      mandatoryAll: [
        {
          id: 'mpkalyan-owner',
          field: 'landOwnershipStatus',
          operator: 'EQ',
          value: 'OWNER',
          requiredForCertainty: true,
          labelEn: 'Owns cultivable agricultural land in Madhya Pradesh',
          labelHi: 'मध्य प्रदेश में कृषि भूमि का स्वामित्व है',
        },
        {
          id: 'mpkalyan-pmkisan',
          field: 'pmKisanRegistered',
          operator: 'IS_TRUE',
          requiredForCertainty: true,
          labelEn: 'Registered active beneficiary under PM-KISAN',
          labelHi: 'पीएम-किसान योजना में सक्रिय पंजीकृत लाभार्थी हैं',
        },
      ],
      exclusionRules: [
        {
          id: 'mpkalyan-ex-tax',
          field: 'isIncomeTaxPayer',
          operator: 'IS_TRUE',
          requiredForCertainty: false,
          labelEn: 'Income tax payer (excluded under PM-KISAN / MP Kisan Kalyan norms)',
          labelHi: 'आयकर दाता (योजना अपवाद नियम के तहत अपात्र)',
        },
        {
          id: 'mpkalyan-ex-govt',
          field: 'isGovtOrExcludedCategory',
          operator: 'IS_TRUE',
          requiredForCertainty: false,
          labelEn:
            'Govt/PSU employee (above Group D), ₹10,000+ pensioner, public representative, registered professional, or institutional landholder',
          labelHi:
            'सरकारी/PSU कर्मचारी (Group D को छोड़कर), ₹10,000+ पेंशनभोगी, जनप्रतिनिधि, पेशेवर या संस्थागत भूमिधारक',
        },
      ],
      requiredFields: [
        'state',
        'landOwnershipStatus',
        'pmKisanRegistered',
        'isIncomeTaxPayer',
        'isGovtOrExcludedCategory',
      ],
    },
    documentsRequired: [
      'PM-KISAN Registration ID',
      'MP Samagra ID & Land Record (Bhu-Abhilekh / Khasra)',
      'DBT-enabled Bank Account',
    ],
    documentsRequiredHi: [
      'पीएम-किसान पंजीकरण संख्या',
      'म.प्र. समग्र आईडी व भूमि अभिलेख (खसरा)',
      'डीबीटी सक्रिय बैंक खाता',
    ],
    applicationInstructions:
      'Patwari / Gram Panchayat verifies PM-KISAN beneficiary lists; check payment and beneficiary status on https://saara.mp.gov.in/.',
    applicationInstructionsHi:
      'पात्र पीएम-किसान लाभार्थियों का सत्यापन पटवारी द्वारा किया जाता है; भुगतान स्थिति https://saara.mp.gov.in/ पर देखें।',
    onlineApplicationSteps: [
      'Visit https://saara.mp.gov.in/ → Mukhyamantri Kisan Kalyan Yojana → Check beneficiary/payment status.',
    ],
    onlineApplicationStepsHi: [
      'https://saara.mp.gov.in/ पर जाकर अपनी हितग्राही व किस्त की स्थिति जांचें।',
    ],
    offlineApplicationSteps: ['Contact your Halka Patwari or Tehsil office for MP PM-KISAN sync & Samagra linking.'],
    offlineApplicationStepsHi: ['हल्का पटवारी या तहसील कार्यालय से समग्र आईडी और पीएम-किसान लिंकिंग कराएं।'],
    officialUrl: 'https://saara.mp.gov.in/',
    applicationUrl: 'https://saara.mp.gov.in/',
    applicationAvailability: 'OPEN',
    officialSourceName: 'SAARA Portal, Government of Madhya Pradesh',
    sourceType: 'STATE_PORTAL',
    sourceVerifiedAt: VERIFIED_DATE,
    lastVerifiedAt: VERIFIED_DATE,
    sourceVerifiedBy: 'Krishi Setu Verification Team',
    verificationStatus: 'VERIFIED',
    dataConfidence: 'HIGH',
    status: 'ACTIVE',
    isActive: true,
  },

  // 19. FARM_MACHINERY (State) — MP e-Krishi Yantra Anudan
  {
    schemeCode: 'MP-EKRISHI-YANTRA',
    slug: 'mp-e-krishi-yantra-anudan',
    schemeName: 'Madhya Pradesh e-Krishi Yantra Anudan Portal',
    schemeNameHi: 'ई-कृषि यंत्र अनुदान योजना (मध्य प्रदेश)',
    shortDescription:
      'Online DBT lottery-based subsidy for tractors, rotavators, seed drills, threshers, and irrigation equipment in Madhya Pradesh.',
    shortDescriptionHi:
      'मध्य प्रदेश के किसानों को ट्रैक्टर, रोटावेटर, सीड ड्रिल, थ्रेशर व सिंचाई यंत्रों पर ऑनलाइन लॉटरी द्वारा DBT अनुदान।',
    detailedDescription:
      'Operated by Directorate of Agricultural Engineering, Madhya Pradesh, providing transparent DBT subsidies on farm machinery and irrigation implements via online application and district lottery draw.',
    detailedDescriptionHi:
      'कृषि अभियांत्रिकी संचालनालय, मध्य प्रदेश द्वारा संचालित इस पोर्टल से किसान कृषि यंत्रों व सिंचाई उपकरणों पर अनुदान के लिए ऑनलाइन आवेदन कर सकते हैं।',
    category: 'FARM_MACHINERY',
    tags: ['madhya pradesh', 'mpdage', 'tractor', 'machinery', 'irrigation'],
    governmentLevel: 'STATE',
    ministry: 'Farmer Welfare & Agriculture Development Department, Govt. of MP',
    ministryHi: 'किसान कल्याण एवं कृषि विकास विभाग, मध्य प्रदेश शासन',
    department: 'Directorate of Agricultural Engineering, Madhya Pradesh',
    departmentHi: 'कृषि अभियांत्रिकी संचालनालय, मध्य प्रदेश',
    applicableStates: ['Madhya Pradesh'],
    benefitType: 'State Machinery & Irrigation DBT Subsidy',
    benefitTypeHi: 'कृषि यंत्र एवं सिंचाई अनुदान (मध्य प्रदेश)',
    benefitDescription:
      'Online DBT subsidy on approved agricultural machinery, tractors, and sprinkler/drip sets as per category and target lotteries announced by MPDAGE.',
    benefitDescriptionHi:
      'MPDAGE द्वारा घोषित लक्ष्यों व श्रेणी अनुसार ट्रैक्टर, कृषि यंत्र और स्प्रिंकलर/ड्रिप पर सीधा DBT अनुदान।',
    benefits: {
      amountText: 'State DBT subsidy slab on farm machinery & irrigation equipment (lottery-based)',
      amountTextHi: 'घोषित लक्ष्यों के अनुसार कृषि यंत्रों पर श्रेणी-वार DBT अनुदान',
    },
    eligibilitySummary:
      'Landholding farmers of Madhya Pradesh (certain tractor-mounted implements require proof of tractor ownership; category determines subsidy slab).',
    eligibilitySummaryHi:
      'मध्य प्रदेश के भू-धारक किसान (ट्रैक्टर चालित यंत्रों के लिए ट्रैक्टर आरसी व अनुदान दर हेतु किसान श्रेणी/वर्ग आवश्यक)।',
    eligibilityDetails: [
      'Farmer must reside and own agricultural land in Madhya Pradesh.',
      'Requires demand draft / security deposit as notified for specific high-value implements during active batches.',
    ],
    eligibilityDetailsHi: [
      'आवेदक मध्य प्रदेश का भू-धारक किसान होना चाहिए।',
      'चयनित बड़े यंत्रों के लिए पोर्टल सूचना अनुसार धरोहर राशि (DD) आवश्यक हो सकती है।',
    ],
    exclusions: ['Farmers outside Madhya Pradesh.', 'Implements already subsidized within state lock-in period.'],
    exclusionsHi: ['मध्य प्रदेश से बाहर के किसान।', 'लॉक-इन अवधि में पहले ही अनुदान ले चुके आवेदक।'],
    eligibilityRules: {
      ruleVersion: '1.0.0',
      mandatoryAll: [
        {
          id: 'mp-yantra-owner',
          field: 'landOwnershipStatus',
          operator: 'EQ',
          value: 'OWNER',
          requiredForCertainty: true,
          labelEn: 'Owns agricultural land in Madhya Pradesh',
          labelHi: 'मध्य प्रदेश में कृषि भूमि का स्वामित्व है',
        },
      ],
      requiredFields: ['state', 'landOwnershipStatus', 'farmerCategory'],
    },
    documentsRequired: [
      'MP Land Record (B-1 / Khatauni)',
      'Bank Passbook & Category Certificate (SC/ST if applicable)',
      'Tractor Registration Certificate (for tractor-operated implements)',
    ],
    documentsRequiredHi: [
      'भूमि अभिलेख (B-1 / खतौनी)',
      'बैंक पासबुक व जाति प्रमाण पत्र (यदि लागू हो)',
      'ट्रैक्टर आरसी (ट्रैक्टर चालित यंत्रों के लिए)',
    ],
    applicationInstructions:
      'Apply during open demand windows at dbt.mpdage.mp.gov.in and monitor lottery results on farmer.mpdage.mp.gov.in.',
    applicationInstructionsHi:
      'आवेदन खुलने पर https://dbt.mpdage.mp.gov.in/ पर ऑनलाइन आवेदन करें और लॉटरी सूची farmer.mpdage.mp.gov.in पर देखें।',
    onlineApplicationSteps: [
      'Visit https://dbt.mpdage.mp.gov.in/ → Select machine & dealer → Complete biometric/OTP submission.',
    ],
    onlineApplicationStepsHi: [
      'https://dbt.mpdage.mp.gov.in/ पर जाकर यंत्र चुनें और आवेदन सबमिट करें।',
    ],
    offlineApplicationSteps: ['Visit MP Online kiosk or District Agricultural Engineering office for assistance.'],
    offlineApplicationStepsHi: ['नजदीकी MP Online केंद्र या जिला कृषि अभियांत्रिकी कार्यालय से सहायता लें।'],
    officialUrl: 'https://farmer.mpdage.mp.gov.in/',
    applicationUrl: 'https://dbt.mpdage.mp.gov.in/',
    applicationAvailability: 'STATE_NOTIFIED',
    officialSourceName: 'Directorate of Agricultural Engineering, MP (farmer.mpdage.mp.gov.in)',
    sourceType: 'STATE_PORTAL',
    sourceVerifiedAt: VERIFIED_DATE,
    lastVerifiedAt: VERIFIED_DATE,
    sourceVerifiedBy: 'Krishi Setu Verification Team',
    verificationStatus: 'VERIFIED',
    dataConfidence: 'HIGH',
    status: 'ACTIVE',
    isActive: true,
  },

  // 20. STATE_ASSISTANCE — Uttar Pradesh Agri Darshan / UP Agriculture DBT
  {
    schemeCode: 'UP-AGRIDARSHAN',
    slug: 'up-agri-darshan-dbt-schemes',
    schemeName: 'Uttar Pradesh Agri Darshan / UP Agriculture DBT Portal',
    schemeNameHi: 'उत्तर प्रदेश कृषि दर्शन / यूपी कृषि अनुदान पोर्टल',
    shortDescription:
      'Unified Uttar Pradesh Agriculture DBT portal for farm machinery tokens, certified seeds, solar pumps, and state input subsidies.',
    shortDescriptionHi:
      'उत्तर प्रदेश के पंजीकृत किसानों को कृषि यंत्र टोकन, प्रमाणित बीज, सोलर पंप और राज्य अनुदान हेतु एकीकृत DBT पोर्टल।',
    detailedDescription:
      'Managed by the Department of Agriculture, Government of Uttar Pradesh (agridarshan.up.gov.in / upagriculture.com), enabling farmer registration, machinery token generation, and DBT subsidy tracking.',
    detailedDescriptionHi:
      'उत्तर प्रदेश कृषि विभाग द्वारा संचालित पोर्टल, जिसके माध्यम से किसान पंजीकरण कर बीज, कृषि यंत्र और सोलर पंप पर अनुदान (DBT) प्राप्त कर सकते हैं।',
    category: 'STATE_ASSISTANCE',
    tags: ['uttar pradesh', 'agridarshan', 'upagriculture', 'dbt', 'token'],
    governmentLevel: 'STATE',
    ministry: 'Department of Agriculture, Government of Uttar Pradesh',
    ministryHi: 'कृषि विभाग, उत्तर प्रदेश सरकार',
    department: 'UP Agriculture DBT Cell',
    departmentHi: 'यूपी कृषि पारदर्शी किसान सेवा योजना',
    applicableStates: ['Uttar Pradesh'],
    benefitType: 'State Input, Machinery & Solar Subsidy DBT',
    benefitTypeHi: 'यूपी राज्य कृषि अनुदान (DBT)',
    benefitDescription:
      'Direct Benefit Transfer subsidies across certified seeds, agricultural machinery (token/e-lottery), and state solar/irrigation components subject to UP annual allocations.',
    benefitDescriptionHi:
      'यूपी राज्य के आवंटन अनुसार प्रमाणित बीज, कृषि यंत्र टोकन व सिंचाई उपकरणों पर सीधे बैंक खाते में DBT अनुदान।',
    benefits: {
      amountText: 'State-notified DBT subsidies on seeds, farm machinery & irrigation in UP',
      amountTextHi: 'यूपी कृषि विभाग द्वारा अधिसूचित बीज, यंत्र व सिंचाई सब्सिडी (DBT)',
    },
    eligibilitySummary:
      'Farmers registered on the UP Agriculture / Agri Darshan portal owning cultivable land in Uttar Pradesh.',
    eligibilitySummaryHi:
      'उत्तर प्रदेश में कृषि भूमि रखने वाले और यूपी कृषि/एग्री दर्शन पोर्टल पर पंजीकृत किसान।',
    eligibilityDetails: [
      'Farmer must have landholding in Uttar Pradesh.',
      'UP Agriculture Farmer Registration Number is mandatory prior to generating machinery tokens or claiming seed DBT.',
    ],
    eligibilityDetailsHi: [
      'उत्तर प्रदेश राज्य में कृषि भूमि होना अनिवार्य है।',
      'कृषि यंत्र टोकन या बीज अनुदान लेने से पहले यूपी किसान पंजीकरण संख्या आवश्यक है।',
    ],
    exclusions: ['Farmers outside Uttar Pradesh.'],
    exclusionsHi: ['उत्तर प्रदेश राज्य से बाहर के किसान।'],
    eligibilityRules: {
      ruleVersion: '1.0.0',
      mandatoryAll: [
        {
          id: 'up-owner',
          field: 'landOwnershipStatus',
          operator: 'EQ',
          value: 'OWNER',
          requiredForCertainty: true,
          labelEn: 'Owns agricultural land in Uttar Pradesh',
          labelHi: 'उत्तर प्रदेश में कृषि भूमि का स्वामित्व है',
        },
        {
          id: 'up-bank',
          field: 'hasBankAccount',
          operator: 'IS_TRUE',
          requiredForCertainty: true,
          labelEn: 'Active bank account for UP DBT transfer',
          labelHi: 'डीबीटी हेतु सक्रिय बैंक खाता उपलब्ध है',
        },
      ],
      requiredFields: ['state', 'landOwnershipStatus', 'hasBankAccount'],
    },
    documentsRequired: [
      'UP Khatauni (Land Record)',
      'Bank Passbook & Identity proof for farmer registration',
    ],
    documentsRequiredHi: [
      'यूपी खतौनी (भूमि अभिलेख)',
      'बैंक पासबुक व किसान पंजीकरण विवरण',
    ],
    applicationInstructions:
      'Complete farmer registration and track DBT tokens/subsidies at agridarshan.up.gov.in or upagriculture.com.',
    applicationInstructionsHi:
      'https://agridarshan.up.gov.in/ या upagriculture.com पर किसान पंजीकरण करें और योजना टोकन प्राप्त करें।',
    onlineApplicationSteps: [
      'Visit https://agridarshan.up.gov.in/ → Farmer Registration → Select scheme/token under open windows.',
    ],
    onlineApplicationStepsHi: [
      'https://agridarshan.up.gov.in/ पर जाएं → किसान पंजीकरण कर सक्रिय योजनाओं हेतु आवेदन करें।',
    ],
    offlineApplicationSteps: ['Visit District Agriculture Officer / Block Rajkiya Beej Bhandar for registration help.'],
    offlineApplicationStepsHi: ['ब्लॉक राजकीय बीज भंडार या जिला कृषि कार्यालय से पंजीकरण सहायता लें।'],
    officialUrl: 'https://agridarshan.up.gov.in/',
    applicationUrl: 'https://agridarshan.up.gov.in/',
    applicationAvailability: 'STATE_NOTIFIED',
    officialSourceName: 'UP Agri Darshan Portal (Government of Uttar Pradesh)',
    sourceType: 'STATE_PORTAL',
    sourceVerifiedAt: VERIFIED_DATE,
    lastVerifiedAt: VERIFIED_DATE,
    sourceVerifiedBy: 'Krishi Setu Verification Team',
    verificationStatus: 'VERIFIED',
    dataConfidence: 'HIGH',
    status: 'ACTIVE',
    isActive: true,
  },

  // 21. STATE_ASSISTANCE — Maharashtra MahaDBT (UNDER_VERIFICATION example for component specifics)
  {
    schemeCode: 'MH-MAHADBT',
    slug: 'maharashtra-mahadbt-farmer-schemes',
    schemeName: 'Maharashtra MahaDBT Farmer Schemes (Aaple Sarkar DBT)',
    schemeNameHi: 'महाराष्ट्र महाडीबीटी शेतकरी योजना (MahaDBT)',
    shortDescription:
      'Unified Maharashtra DBT portal for Agricultural Mechanization, Micro-Irrigation (PMKSY), and Horticulture schemes.',
    shortDescriptionHi:
      'महाराष्ट्र के किसानों के लिए कृषि यंत्रीकरण, सूक्ष्म सिंचाई व बागवानी अनुदान हेतु एकीकृत महाडीबीटी पोर्टल।',
    detailedDescription:
      'MahaDBT allows Maharashtra farmers to apply across Agricultural Engineering, Horticulture, and Micro-Irrigation components. Specific component subsidy limits and district lottery rules require seasonal state circular verification.',
    detailedDescriptionHi:
      'महाराष्ट्र सरकार के महाडीबीटी पोर्टल के माध्यम से किसान सूक्ष्म सिंचाई, कृषि यंत्र और फलोद्यान योजनाओं में आवेदन कर सकते हैं। जिला-वार लॉटरी व घटक दरें राज्य परिपत्र के अधीन हैं।',
    category: 'STATE_ASSISTANCE',
    tags: ['maharashtra', 'mahadbt', 'irrigation', 'mechanization'],
    governmentLevel: 'STATE',
    ministry: 'Department of Agriculture, Government of Maharashtra',
    ministryHi: 'कृषि विभाग, महाराष्ट्र शासन',
    applicableStates: ['Maharashtra'],
    benefitType: 'Multi-Component State Agricultural DBT',
    benefitTypeHi: 'राज्य बहु-घटक कृषि अनुदान (DBT)',
    benefitDescription:
      'Single-window DBT subsidies for micro-irrigation, farm mechanization, and fruit orchard plantation in Maharashtra (exact component norms subject to active MahaDBT circular verification).',
    benefitDescriptionHi:
      'महाराष्ट्र में सूक्ष्म सिंचाई, कृषि यंत्र व फलोद्यान पर अनुदान (विशिष्ट घटक शर्तें वर्तमान परिपत्र सत्यापन के अधीन)।',
    benefits: {
      amountText: 'Component-specific DBT subsidies on mahadbt.maharashtra.gov.in (verify current state circular)',
      amountTextHi: 'mahadbt.maharashtra.gov.in पर घटक-वार अनुदान (नवीनतम राज्य परिपत्र जांचें)',
    },
    eligibilitySummary:
      'Farmers holding 7/12 (Satbara) and 8-A land records in Maharashtra. Component-specific rules are under periodic state-level verification.',
    eligibilitySummaryHi:
      'महाराष्ट्र में 7/12 (सातबारा) व 8-अ भूमि अभिलेख रखने वाले किसान। घटक-वार नियम वर्तमान में सत्यापन के अधीन हैं।',
    eligibilityDetails: [
      'Applicable exclusively to landholding farmers in Maharashtra.',
      'Requires 7/12 extract and 8-A certificate.',
    ],
    eligibilityDetailsHi: [
      'केवल महाराष्ट्र राज्य के भू-धारक किसानों के लिए लागू।',
      '7/12 उतारा और 8-अ प्रमाण पत्र आवश्यक है।',
    ],
    exclusions: ['Non-Maharashtra farmers.'],
    exclusionsHi: ['महाराष्ट्र से बाहर के किसान।'],
    eligibilityRules: {
      ruleVersion: '1.0.0',
      mandatoryAll: [
        {
          id: 'mh-owner',
          field: 'landOwnershipStatus',
          operator: 'EQ',
          value: 'OWNER',
          requiredForCertainty: true,
          labelEn: 'Owns agricultural land in Maharashtra',
          labelHi: 'महाराष्ट्र में कृषि भूमि का स्वामित्व है',
        },
      ],
      requiredFields: ['state', 'landOwnershipStatus'],
    },
    documentsRequired: [
      '7/12 Extract & 8-A Certificate',
      'Bank Account details & Caste Certificate (if applicable)',
    ],
    documentsRequiredHi: [
      '7/12 उतारा व 8-अ प्रमाण पत्र',
      'बैंक खाता व जाति प्रमाण पत्र (यदि लागू हो)',
    ],
    applicationInstructions:
      'Apply on mahadbt.maharashtra.gov.in under Farmer Schemes and check active district circulars.',
    applicationInstructionsHi:
      'https://mahadbt.maharashtra.gov.in/ पर Farmer Schemes के अंतर्गत आवेदन और वर्तमान परिपत्र देखें।',
    onlineApplicationSteps: ['Visit https://mahadbt.maharashtra.gov.in/ → Farmer Login → Select component.'],
    onlineApplicationStepsHi: ['https://mahadbt.maharashtra.gov.in/ पर जाकर घटक चुनें व आवेदन करें।'],
    offlineApplicationSteps: ['Contact Taluka Krishi Adhikari (Taluka Agriculture Office).'],
    offlineApplicationStepsHi: ['तालुका कृषि अधिकारी कार्यालय से सहायता प्राप्त करें।'],
    officialUrl: 'https://mahadbt.maharashtra.gov.in/',
    applicationUrl: 'https://mahadbt.maharashtra.gov.in/',
    applicationAvailability: 'CHECK_PORTAL',
    officialSourceName: 'MahaDBT Portal, Government of Maharashtra',
    sourceType: 'STATE_PORTAL',
    sourceVerifiedAt: VERIFIED_DATE,
    lastVerifiedAt: VERIFIED_DATE,
    sourceVerifiedBy: 'Krishi Setu Verification Team',
    verificationStatus: 'PENDING_VERIFICATION',
    dataConfidence: 'MEDIUM',
    status: 'UNDER_VERIFICATION',
    notes: 'Component-specific subsidy slabs, First-Come-First-Served processing & AgriStack Farmer ID requirements require state circular confirmation.',
    isActive: true,
  },

  // 22. DAIRY_LIVESTOCK — Rashtriya Gokul Mission (UNDER_VERIFICATION for individual state channels)
  {
    schemeCode: 'RGM',
    slug: 'rashtriya-gokul-mission',
    schemeName: 'Rashtriya Gokul Mission (RGM) — Indigenous Bovine & Dairy Support',
    schemeNameHi: 'राष्ट्रीय गोकुल मिशन (स्वदेशी गोवंश एवं डेयरी विकास)',
    shortDescription:
      'Supports breed improvement of indigenous cattle/buffaloes, AI services, and grants for breed multiplication farms via State Livestock Boards.',
    shortDescriptionHi:
      'देसी गाय-भैंस नस्ल सुधार, कृत्रिम गर्भाधान सेवा और ब्रीड मल्टीप्लिकेशन फार्म स्थापना हेतु सहायता।',
    detailedDescription:
      'Implemented by DAHD to conserve indigenous bovine breeds and boost milk productivity. Individual farmer sub-component access depends on State Livestock Development Board channels.',
    detailedDescriptionHi:
      'पशुपालन एवं डेयरी विभाग द्वारा स्वदेशी गोवंश के संरक्षण और दूध उत्पादन बढ़ाने हेतु संचालित। व्यक्तिगत किसान उप-घटकों के नियम राज्य पशुधन बोर्ड के माध्यम से सत्यापित किए जाते हैं।',
    category: 'DAIRY_LIVESTOCK',
    tags: ['dairy', 'indigenous cow', 'rgm', 'breed improvement'],
    governmentLevel: 'CENTRAL',
    ministry: 'Ministry of Fisheries, Animal Husbandry & Dairying',
    ministryHi: 'मत्स्यपालन, पशुपालन एवं डेयरी मंत्रालय, भारत सरकार',
    department: 'Department of Animal Husbandry & Dairying (DAHD)',
    departmentHi: 'पशुपालन एवं डेयरी विभाग',
    applicableStates: [],
    benefitType: 'Dairy & Breed Improvement Grants',
    benefitTypeHi: 'डेयरी एवं नस्ल सुधार अनुदान',
    benefitDescription:
      'Support for indigenous bovine breed multiplication farms, sex-sorted semen / IVF services, and dairy infrastructure through State Livestock Development Boards.',
    benefitDescriptionHi:
      'राज्य पशुधन विकास बोर्ड के माध्यम से देसी नस्ल संवर्धन फार्म व कृत्रिम गर्भाधान सुविधाओं हेतु सहायता।',
    benefits: {
      amountText: 'Breed multiplication grants & subsidized AI services via State Livestock Boards',
      amountTextHi: 'राज्य पशुधन विकास बोर्ड के माध्यम से नस्ल सुधार व अनुदान सहायता',
    },
    eligibilitySummary:
      'Dairy farmers, cooperative societies, and breeders; state-specific individual application pathways are marked for periodic verification.',
    eligibilitySummaryHi:
      'डेयरी किसान व सहकारी समितियां; राज्य-स्तरीय व्यक्तिगत आवेदन प्रक्रिया सत्यापन के अधीन है।',
    eligibilityDetails: [
      'Routed through State Implementing Agencies (Livestock Development Boards).',
    ],
    eligibilityDetailsHi: [
      'राज्य पशुधन विकास बोर्ड (Implementing Agency) के माध्यम से संचालित।',
    ],
    exclusions: ['Commercial exotic-only operations outside indigenous breed norms.'],
    exclusionsHi: ['स्वदेशी नस्ल संवर्धन मानदंडों से बाहर की इकाइयां।'],
    eligibilityRules: {
      ruleVersion: '1.0.0',
      mandatoryAll: [],
      anyOfGroups: [
        {
          id: 'rgm-dairy-or-livestock',
          labelEn: 'Engaged in dairy or cattle rearing',
          labelHi: 'डेयरी या गोवंश पशुपालन से जुड़े हैं',
          conditions: [
            {
              id: 'rgm-dairy',
              field: 'dairyActivity',
              operator: 'IS_TRUE',
              labelEn: 'Dairy farming activity',
              labelHi: 'डेयरी व्यवसाय',
            },
            {
              id: 'rgm-livestock',
              field: 'livestockOwnership',
              operator: 'IS_TRUE',
              labelEn: 'Livestock ownership',
              labelHi: 'पशुपालन स्वामित्व',
            },
          ],
        },
      ],
      requiredFields: ['dairyActivity', 'livestockOwnership'],
    },
    documentsRequired: [
      'State Livestock Board application & livestock ownership details',
      'Land/shed details for breed multiplication farm proposals',
    ],
    documentsRequiredHi: [
      'राज्य पशुधन बोर्ड आवेदन व पशु विवरण',
      'ब्रीड फार्म प्रस्ताव हेतु भूमि/शेड विवरण',
    ],
    applicationInstructions:
      'Check dahd.gov.in and your State Animal Husbandry / Livestock Development Board for active RGM beneficiary components.',
    applicationInstructionsHi:
      'https://dahd.gov.in/ और अपने राज्य के पशुपालन/पशुधन विकास बोर्ड से सक्रिय घटकों की पुष्टि करें।',
    onlineApplicationSteps: ['Check https://dahd.gov.in/ for RGM operational guidelines and state contacts.'],
    onlineApplicationStepsHi: ['https://dahd.gov.in/ पर जाकर RGM दिशानिर्देश व राज्य नोडल संपर्क देखें।'],
    offlineApplicationSteps: ['Contact District Veterinary Officer / State Livestock Development Board.'],
    offlineApplicationStepsHi: ['जिला पशु चिकित्सा अधिकारी या राज्य पशुधन विकास बोर्ड से संपर्क करें।'],
    officialUrl: 'https://dahd.gov.in/',
    applicationUrl: 'https://dahd.gov.in/',
    applicationAvailability: 'CHECK_PORTAL',
    officialSourceName: 'Department of Animal Husbandry & Dairying (dahd.gov.in)',
    sourceType: 'MINISTRY_GUIDELINE',
    sourceVerifiedAt: VERIFIED_DATE,
    lastVerifiedAt: VERIFIED_DATE,
    sourceVerifiedBy: 'Krishi Setu Verification Team',
    verificationStatus: 'PENDING_VERIFICATION',
    dataConfidence: 'MEDIUM',
    status: 'UNDER_VERIFICATION',
    notes: 'Breed Multiplication Farm sub-component underwent phase-out/restructuring toward AHIDF; state-specific active RGM beneficiary channels require verification per state.',
    isActive: true,
  },
];

export const VERIFIED_SCHEMES_DATASET: CuratedSchemeSeedRecord[] = RAW_VERIFIED_SCHEMES_DATASET.map(
  (item) => {
    const meta = BASELINE_22_TAXONOMY_METADATA[item.schemeCode];
    return meta ? { ...item, ...meta } : item;
  }
);
