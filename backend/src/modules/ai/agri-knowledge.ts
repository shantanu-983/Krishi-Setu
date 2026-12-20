/**
 * Krishi Setu — Curated Agricultural Knowledge Base (Offline ICAR Knowledge Repository)
 *
 * Yeh file 15 mukhya krishi vishayon (Wheat, Paddy, Soybean, Tomato, Soil pH, Organic Farming,
 * Dairy, Schemes, Seeds, 4R Nutrition, IWM, Machinery, Post-Harvest, Chilli, Mandi Economics)
 * ka verified ICAR / SAU / KVK / CIBRC knowledge store karti hai jo dono GEMINI_LIVE aur offline
 * EXPERT_AGRONOMIC_ENGINE ko ground karta hai.
 */

export interface AgriKnowledgeItem {
  id: string;
  domain: string;
  keywords: string[];
  title: string;
  titleHi: string;
  summary: string;
  summaryHi: string;
  steps: string[];
  stepsHi: string[];
  precautions: string[];
  precautionsHi: string[];
  sources: string[];
  kvkAdvisory: string;
  kvkAdvisoryHi: string;
}

export const AGRI_KNOWLEDGE_BASE: AgriKnowledgeItem[] = [
  // ── 1. Wheat Cultivation & Management ──────────────────────────────────────
  {
    id: 'crop-wheat-cultivation',
    domain: 'CROP_CULTIVATION',
    keywords: ['wheat', 'गेहूं', 'gehu', 'irrigation', 'सिंचाई', 'cri', 'sowing', 'बुवाई'],
    title: 'ICAR Package of Practices for Wheat (Triticum aestivum)',
    titleHi: 'गेहूं की उन्नत खेती एवं 5 मुख्य सिंचाई चरण (ICAR दिशानिर्देश)',
    summary:
      'Wheat requires cool climate, well-drained loam to clay loam soil (pH 6.5-7.5), and timely sowing between Nov 1-25. Irrigation at critical stages is essential for high yield.',
    summaryHi:
      'गेहूं के लिए ठंडी जलवायु और अच्छी जल निकासी वाली दोमट/काली मिट्टी (pH 6.5-7.5) सर्वोत्तम है। 1 से 25 नवंबर के बीच बुवाई और ताज जड़ (CRI) जैसी मुख्य अवस्थाओं पर सिंचाई अनिवार्य है।',
    steps: [
      'Sowing Time: Optimum Nov 1–20 for timely sown irrigated wheat; seed rate 100 kg/ha (40 kg/acre).',
      'Seed Treatment: Treat seed with Trichoderma viride @ 4-5 g/kg or Carboxin+Thiram @ 2 g/kg followed by Azotobacter and PSB @ 10 g/kg seed.',
      'Critical Irrigation Stages: 1. CRI stage (20–25 DAS - most critical), 2. Tillering (40–45 DAS), 3. Jointing (60–65 DAS), 4. Flowering (80–85 DAS), 5. Milking/Dough (100–105 DAS).',
      'Fertilizer (per Acre): 50 kg DAP + 15 kg MOP + 20 kg Urea as basal dose. Top-dress with 35 kg Neem-coated Urea + 5 kg Zinc Sulphate (21%) at CRI stage.',
    ],
    stepsHi: [
      'बुवाई समय: 1 से 20 नवंबर सर्वोत्तम; सामान्य बुवाई में बीज दर 40 किग्रा प्रति एकड़।',
      'बीज उपचार: ट्राइकोडर्मा विरिडी 4-5 ग्राम प्रति किग्रा अथवा कार्बेन्डाजिम 2 ग्राम/किग्रा बीज, फिर एजोटोबैक्टर व पीएसबी संवर्धन।',
      'सिंचाई के 5 मुख्य चरण: 1. ताज जड़ (CRI) 20-25 दिन बाद (सर्वाधिक महत्वपूर्ण), 2. कल्ले फूटना 40-45 दिन, 3. गांठ बनना 60-65 दिन, 4. फूल आना 80-85 दिन, 5. दाना भरना 100-105 दिन।',
      'खाद प्रबंधन (प्रति एकड़): बुवाई पर 1 बैग DAP + 15 किग्रा पोटाश + 20 किग्रा यूरिया आधार खाद। पहली सिंचाई पर 35 किग्रा नीम-लेपित यूरिया व 5 किग्रा जिंक सल्फेट (21%)।',
    ],
    precautions: [
      'Avoid irrigating during strong or gusty wind conditions, especially during heading, flowering, and grain filling when the crop canopy is heavy and susceptible to lodging; irrigate during calm periods (early morning or late evening).',
      'Avoid urea broadcasting in dry fields without adequate moisture.',
    ],
    precautionsHi: [
      'तेज या झोंके वाली हवा के समय सिंचाई करने से बचें, विशेषकर बालियां निकलने और दाना भरने की अवस्था में जब फसल भारी होकर गिरने (lodging) की प्रबल आशंका होती है; शांत मौसम (सुबह या शाम) में हल्की सिंचाई करें।',
      'सूखी जमीन में यूरिया न छिड़कें; हमेशा पर्याप्त नमी होने पर ही प्रयोग करें।',
    ],
    sources: ['ICAR-IIWBR Karnal', 'Package of Practices for Rabi Crops'],
    kvkAdvisory: 'Consult local KVK if terminal heat stress (>32°C in Feb/March) occurs.',
    kvkAdvisoryHi: 'फरवरी-मार्च में अधिक तापमान की स्थिति में पोटाशियम नाइट्रेट (1%) स्प्रे हेतु नजदीकी KVK से सलाह लें।',
  },

  // ── 2. Paddy / Rice Irrigation (Alternate Wetting and Drying) ──────────────
  {
    id: 'crop-paddy-irrigation-awd',
    domain: 'IRRIGATION_MANAGEMENT',
    keywords: ['paddy', 'rice', 'धान', 'dhan', 'irrigation', 'awd', 'सिंचाई', 'water'],
    title: 'Paddy Water Management & Alternate Wetting and Drying (AWD)',
    titleHi: 'धान में जल प्रबंधन एवं बारी-बारी से भिगोना व सुखाना (AWD तकनीक)',
    summary:
      'Continuous deep flooding in paddy wastes water and causes root suffocation. ICAR recommends Alternate Wetting and Drying (AWD) to save 25–30% water without reducing yield.',
    summaryHi:
      'धान में लगातार पानी भरकर रखने से पानी की बर्बादी होती है और जड़ें कमजोर होती हैं। आईसीएआर द्वारा अनुशंसित AWD तकनीक से 25-30% पानी की बचत होती है।',
    steps: [
      'Transplanting to 10 Days: Keep 2–3 cm shallow standing water to ensure seedling establishment.',
      'Vegetative Tillering Stage: Follow AWD; allow surface water to naturally recede until hairline cracks appear, then irrigate to 3-5 cm depth.',
      'Flowering and Panicle Initiation: Maintain continuous 3-5 cm standing water during panicle emergence and flowering (moisture stress here causes unfilled grains).',
      'Pre-Harvest Drainage: Drain standing water completely 10–12 days before anticipated harvest for uniform maturity and ease of combine harvesting.',
    ],
    stepsHi: [
      'रोपाई से 10 दिन तक: पौधों की जड़ें जमने तक खेत में 2-3 सेमी उथला पानी रखें।',
      'कल्ले निकलने की अवस्था: खेत में पानी सूखने के बाद (जमीन में बाल जैसी दरारें दिखने पर) ही 3-5 सेमी पानी लगाएं (AWD)।',
      'गाभा एवं बालियां निकलने पर: इस अवस्था में पानी की कमी न होने दें, 3-5 सेमी पानी बनाए रखें।',
      'कटाई से 10-12 दिन पूर्व: खेत का सारा पानी निकाल दें ताकि फसल एक समान पके।',
    ],
    precautions: [
      'Do not allow moisture stress during panicle emergence and flowering.',
      'Install a simple perforated field water tube (PVC pipe) to observe root-zone water depth.',
    ],
    precautionsHi: [
      'बालियां निकलने और दाना भरने की अवस्था में खेत में सूखा न पड़ने दें।',
      'जल स्तर मापने के लिए खेत में 15 सेमी गहरा छिद्रित पीवीसी पाइप (Pani Pipe) लगाएं।',
    ],
    sources: ['ICAR-NRRI Cuttack (National Rice Research Institute)', 'IRRI Water Management Guidelines'],
    kvkAdvisory: 'For local canal water release schedules or saline tube-well water checks, consult your Block Agriculture Officer.',
    kvkAdvisoryHi: 'नहरी पानी की उपलब्धता या खारे पानी के उपयोग के लिए अपने प्रखंड कृषि अधिकारी से संपर्क करें।',
  },

  // ── 3. Soybean Yellowing & Diagnosis ──────────────────────────────────────
  {
    id: 'crop-soybean-yellowing-diagnosis',
    domain: 'DISEASE_DIAGNOSIS',
    keywords: ['soybean', 'सोयाबीन', 'yellowing', 'पीला', 'yellow', 'chlorosis', 'mosaic', 'ymv', 'whitefly'],
    title: 'Diagnostic Protocol for Soybean Leaf Yellowing (YMV vs Iron Chlorosis)',
    titleHi: 'सोयाबीन में पत्तियों का पीलापन: कारण, पहचान एवं उपचार (YMV बनाम लौह तत्व कमी)',
    summary:
      'Soybean leaf yellowing is primarily caused by either Yellow Mosaic Virus (YMV) transmitted by whiteflies or Iron Deficiency Chlorosis in high pH calcareous soils. Correct symptom differentiation is essential before applying any treatment.',
    summaryHi:
      'सोयाबीन में पीलापन दो प्रमुख कारणों से होता है: सफेद मक्खी द्वारा फैलने वाला पीला मोजेक वायरस (YMV) अथवा क्षारीय/चूनेदार मिट्टी में लोहे (Iron) की कमी। उपचार से पहले लक्षण पहचानना जरूरी है।',
    steps: [
      'Step 1 - Symptom Inspection: If yellowing shows irregular bright yellow and green mosaic patches with leaf curling, it is Yellow Mosaic Virus (YMV). If the youngest upper leaves show yellow interveinal tissue while veins remain dark green, it is Iron Chlorosis.',
      'Step 2 - Vector Management (for YMV): YMV cannot be cured once inside the plant; control the whitefly vector. Install yellow sticky traps (15–20/acre). Spray Neem oil (10,000 ppm) @ 2-3 ml/L or Thiamethoxam 25% WG @ 80 g/acre at early vector threshold.',
      'Step 3 - Remediation (for Iron Chlorosis): Spray Ferrous Sulphate (FeSO4 19%) @ 0.5% (5 g/L) + Citric Acid (1 g/L) during morning hours. Repeat after 10 days if needed.',
    ],
    stepsHi: [
      'चरण 1 - लक्षण पहचान: यदि पत्तियों पर हरे और गहरे पीले धब्बे (मोजेक) दिखें तो यह सफेद मक्खी जनित YMV है। यदि ऊपरी नई पत्तियों की नसें हरी रहें और बीच का भाग पीला पड़े तो यह आयरन (लोहा) की कमी है।',
      'चरण 2 - YMV उपचार (सफेद मक्खी नियंत्रण): 15-20 पीले चिपचिपे ट्रैप प्रति एकड़ लगाएं। सफेद मक्खी दिखने पर नीम का तेल (10,000 ppm) 2-3 मिली/लीटर अथवा थायमेथॉक्सम 25% WG 80 ग्राम/एकड़ का छिड़काव करें।',
      'चरण 3 - आयरन कमी उपचार: फेरस सल्फेट (19%) 5 ग्राम + साइट्रिक एसिड (नींबू का सत्त) 1 ग्राम प्रति लीटर पानी में मिलाकर सुबह के समय छिड़काव करें।',
    ],
    precautions: [
      'Do not apply excessive urea; soybean fixes its own nitrogen through Rhizobium root nodules.',
      'Uproot and bury severely infected YMV plants to prevent field-wide vector spread.',
    ],
    precautionsHi: [
      'सोयाबीन में अधिक यूरिया न डालें; यह दलहनी/तिलहनी फसल स्वयं वायुमंडलीय नत्रजन स्थिर करती है।',
      'शुरुआती अवस्था में YMV से ग्रसित पौधों को उखाड़कर जमीन में दबा दें ताकि रोग आगे न फैले।',
    ],
    sources: ['ICAR-IISR Indore (Indian Institute of Soybean Research)', 'KVK Malwa Agricultural Advisories'],
    kvkAdvisory: 'If symptoms appear over large contiguous acreage, take a leaf sample to your nearest KVK plant pathology lab for definitive testing.',
    kvkAdvisoryHi: 'यदि खेत में पीलापन तेजी से फैल रहा हो तो पत्ती का नमूना नजदीकी KVK पादप रोग विशेषज्ञ को दिखाएं।',
  },

  // ── 4. Tomato Leaf Diseases (Blight vs Leaf Curl Virus) ────────────────────
  {
    id: 'crop-tomato-leaf-diseases',
    domain: 'HORTICULTURE_PROTECTION',
    keywords: [
      'tomato', 'tomatoes', 'टमाटर', 'blight', 'leaf curl', 'झुलसा', 'मरोड़िया', 'curling', 'spot', 'spots',
      'leaf', 'leaves', 'yellow', 'yellowing', 'पत्ता', 'पत्ते', 'पत्ती', 'पत्तियां', 'पत्तियों', 'पीला', 'पीली', 'पीले', 'पीलापन',
    ],
    title: 'Differential Diagnosis of Tomato Leaf Diseases (Early Blight, Late Blight, Leaf Curl)',
    titleHi: 'टमाटर की प्रमुख पत्ती बीमारियों की पहचान व एकीकृत प्रबंधन',
    summary:
      'Tomato foliage is vulnerable to viral leaf curl (ToLCV) and fungal blights (Early and Late Blight). Diagnosis requires examining spot patterns, lesion textures, and leaf curvature.',
    summaryHi:
      'टमाटर में मुख्य रूप से तीन रोग आते हैं: मरोड़िया रोग (लीफ कर्ल वायरस), अगेती झुलसा (टारगेट बोर्ड धब्बे), और पछेती झुलसा (पानीदार काले धब्बे)।',
    steps: [
      'Tomato Leaf Curl Virus (ToLCV): Upward curling, crinkling, stunted bushy growth. Vector: Whitefly. Manage vector using yellow sticky traps and barrier crops (maize/sorghum borders). Spray Neem seed kernel extract (NSKE 5%).',
      'Early Blight (Alternaria solani): Concentric brown rings ("target-board" spots) on older lower leaves. Management: Remove lower infected leaves; spray Mancozeb 75% WP @ 2.5 g/L or Azoxystrobin @ 1 ml/L.',
      'Late Blight (Phytophthora infestans): Rapid water-soaked greasy lesions with white fungal down on leaf underside during cool humid weather. Management: Spray Copper Oxychloride 50% WP @ 2.5 g/L or Cymoxanil+Mancozeb @ 2 g/L.',
    ],
    stepsHi: [
      'मरोड़िया रोग (Leaf Curl): पत्तियां ऊपर की ओर मुड़ना व पौधा बौना होना। वाहक सफेद मक्खी है। 15-20 पीले ट्रैप लगाएं और नीम का काढ़ा (NSKE 5%) स्प्रे करें।',
      'अगेती झुलसा (Early Blight): निचली पत्तियों पर गोल छल्लेदार (टारगेट जैसे) भूरे धब्बे। मैंकोजेब 75% WP 2.5 ग्राम प्रति लीटर पानी का छिड़काव करें।',
      'पछेती झुलसा (Late Blight): ठंड व नमी में पत्तियों पर पानीदार काले धब्बे। कॉपर ऑक्सीक्लोराइड 50% WP 2.5 ग्राम प्रति लीटर का छिड़काव करें।',
    ],
    precautions: [
      'Strictly observe Pre-Harvest Interval (PHI) of 3–5 days before picking tomatoes after fungicide application.',
      'Avoid overhead sprinkler irrigation on tomato plants; use drip to keep leaves dry.',
    ],
    precautionsHi: [
      'दवा छिड़काव के बाद 3-5 दिन तक टमाटर की तुड़ाई न करें (PHI अवधि का पालन करें)।',
      'टमाटर पर फव्वारा सिंचाई से बचें; ड्रिप सिंचाई का प्रयोग करें ताकि पत्तियों पर नमी न ठहरे।',
    ],
    sources: ['ICAR-IIHR Bengaluru (Indian Institute of Horticultural Research)', 'ICAR-IIVR Varanasi'],
    kvkAdvisory: 'For exact chemical dosage and safety waiting periods, verify with your Block Horticulture Officer.',
    kvkAdvisoryHi: 'सटीक दवा व सुरक्षित तुड़ाई अवधि हेतु अपने ब्लॉक उद्यान अधिकारी या KVK से संपर्क करें।',
  },

  // ── 5. Soil pH Correction & Nutrient Management ───────────────────────────
  {
    id: 'soil-ph-correction-management',
    domain: 'SOIL_HEALTH',
    keywords: ['soil', 'ph', 'मिट्टी', 'alkaline', 'acidic', 'gypsum', 'जिप्सम', 'lime', 'चूना', 'उर्वरक'],
    title: 'Soil pH Rectification Protocols (Alkaline/Sodic vs Acid Soils)',
    titleHi: 'मृदा pH सुधार एवं पोषक तत्व उपलब्धता (क्षारीय व अम्लीय भूमि उपचार)',
    summary:
      'Nutrient uptake is optimal between pH 6.5 and 7.5. Acid soils (pH < 6.0) lock up Phosphorus and Calcium, while Alkaline/Sodic soils (pH > 8.5) cause micronutrient deficiencies and sodium toxicity.',
    summaryHi:
      'फसलों के लिए मिट्टी का आदर्श pH 6.5 से 7.5 होता है। अम्लीय मिट्टी (pH < 6.0) में चूना और क्षारीय/ऊसर मिट्टी (pH > 8.5) में जिप्सम डालकर सुधार किया जाता है।',
    steps: [
      'For Alkaline / Sodic Soil (pH > 8.5): Apply Agricultural Gypsum based on soil test Gypsum Requirement (GR). Broadcast gypsum in summer, incorporate in top 10 cm, impound water for 10-15 days for sodium leaching. Grow Dhaincha (Sesbania) as green manure.',
      'For Acid Soil (pH < 6.0): Apply Agricultural Lime (Calcium Carbonate / Dolomite) @ 1–2 tonnes/acre 3 weeks before sowing. Use Rock Phosphate instead of single superphosphate.',
      'For Neutral Soils with Low Organic Carbon (<0.5%): Incorporate 5–10 tonnes/acre well-decomposed FYM or compost annually to build soil buffering capacity.',
    ],
    stepsHi: [
      'क्षारीय / ऊसर भूमि सुधार (pH > 8.5): सॉइल टेस्ट के आधार पर जिप्सम डालें। खेत की जुताई कर 10-15 दिन पानी भरकर रखें ताकि अतिरिक्त सोडियम नीचे बैठ जाए। ढैंचा हरी खाद लें।',
      'अम्लीय भूमि सुधार (pH < 6.0): बुवाई से 3 सप्ताह पूर्व 1-2 टन प्रति एकड़ कृषि चूना (लाइम) खेत में मिलाएं।',
      'जैविक कार्बन बढ़ाने हेतु (<0.5%): प्रति वर्ष प्रति एकड़ 5-10 टन गोबर की सड़ी खाद (FYM) या 2 टन वर्मीकम्पोस्ट का प्रयोग करें।',
    ],
    precautions: [
      'Never apply Gypsum to saline soils with high EC without ensuring underground drainage.',
      'Always test soil at a registered district soil laboratory before calculating bulk lime or gypsum tonnage.',
    ],
    precautionsHi: [
      'बिना मिट्टी जांच और जल निकास व्यवस्था के अधिक मात्रा में जिप्सम न डालें।',
      'हमेशा अपने ब्लॉक या जिले की अधिकृत प्रयोगशाला से सॉइल हेल्थ कार्ड बनवाएं।',
    ],
    sources: ['ICAR-CSSRI Karnal (Central Soil Salinity Research Institute)', 'ICAR-NBSS&LUP Nagpur'],
    kvkAdvisory: 'Submit an composite soil sample (0-15 cm depth) to your nearest KVK or Soil Testing Laboratory.',
    kvkAdvisoryHi: 'सटीक जिप्सम आवश्यकता (GR) जांच के लिए अपने नजदीकी KVK या मिट्टी परीक्षण केंद्र पर नमूना भेजें।',
  },

  // ── 6. Organic and Natural Farming Practices ──────────────────────────────
  {
    id: 'organic-natural-farming-practices',
    domain: 'ORGANIC_FARMING',
    keywords: ['organic', 'natural', 'जैविक', 'जीवामृत', 'jeevamrit', 'beejamrit', 'neemastra', 'deshi'],
    title: 'Natural Farming Formulations (Jeevamrit, Beejamrit & Bio-Pesticides)',
    titleHi: 'प्राकृतिक खेती: जीवामृत, बीजामृत एवं जैविक कीट नियंत्रक बनाने की विधि',
    summary:
      'Zero-budget natural farming and organic farming revitalize beneficial soil microorganisms using indigenous cow dung, urine, and botanical extracts without synthetic chemicals.',
    summaryHi:
      'देसी गाय के गोबर, गोमूत्र, बेसन व गुड़ से तैयार जीवामृत और बीजामृत भूमि के सूक्ष्म जीवाणुओं को सक्रिय कर फसल को प्राकृतिक पोषण प्रदान करते हैं।',
    steps: [
      'Jeevamrit Preparation (for 1 Acre): In a 200L plastic drum, mix 10 kg fresh desi cow dung, 5–10 L desi cow urine, 2 kg jaggery, 2 kg pulse flour (besan), and a handful of fertile farm bund soil. Stir clockwise twice daily. Ready in 48–72 hours. Apply with irrigation water or spray @ 10% dilution.',
      'Beejamrit (Seed Treatment): Mix 5 kg cow dung, 5 L cow urine, 50 g slaked lime (chuna) in 20 L water. Soak seeds for 10-15 minutes, shade dry, and sow.',
      'Neemastra (Sucking Pest Control): Crush 5 kg neem leaves, 5 L cow urine, 2 kg cow dung in 100 L water. Ferment for 48 hours. Filter and spray directly against aphids, jassids, and whiteflies.',
    ],
    stepsHi: [
      'जीवामृत निर्माण (1 एकड़ हेतु): 200 लीटर पानी के ड्रम में 10 किग्रा देसी गाय का गोबर, 5-10 लीटर गोमूत्र, 2 किग्रा गुड़, 2 किग्रा बेसन और मेड़ की मिट्टी मिलाएं। 48-72 घंटे छाया में रखें। सिंचाई के साथ दें या 10% घोल का छिड़काव करें।',
      'बीजामृत (बीज शोधन): 5 किग्रा गोबर, 5 लीटर गोमूत्र, 50 ग्राम चूना 20 लीटर पानी में मिलाएं। बीजों को 15 मिनट उपचारित कर छाया में सुखाएं।',
      'नीमास्त्र (कीट नियंत्रण): 5 किग्रा नीम के पत्ते, 5 लीटर गोमूत्र, 2 किग्रा गोबर 100 लीटर पानी में 48 घंटे रखें। छानकर माहू, थ्रिप्स व मक्खी पर छिड़कें।',
    ],
    precautions: [
      'Do not expose Jeevamrit drum to direct sunlight; keep under shade.',
      'Use plastic or cement containers, never metallic copper or iron drums.',
    ],
    precautionsHi: [
      'जीवामृत के ड्रम को सीधी धूप से बचाएं; हमेशा पेड़ की छाया में रखें।',
      'लोहे या तांबे के बर्तनों का प्रयोग न करें; केवल प्लास्टिक या मिट्टी के पात्र का उपयोग करें।',
    ],
    sources: ['ICAR National Institute of Organic Farming (NCOF)', 'Subhash Palekar Natural Farming Protocols'],
    kvkAdvisory: 'Contact your district KVK for PGS-India organic certification guidance and organic cluster registration.',
    kvkAdvisoryHi: 'जैविक प्रमाणीकरण (PGS-India) और सहायता योजनाओं के लिए नजदीकी KVK या कृषि विभाग से संपर्क करें।',
  },

  // ── 7. Dairy, Cattle Care & Livestock Management ──────────────────────────
  {
    id: 'dairy-cattle-livestock-management',
    domain: 'LIVESTOCK_DAIRY',
    keywords: ['dairy', 'cow', 'buffalo', 'गाय', 'भैंस', 'पशुपालन', 'दूध', 'milk', 'fodder', 'mastitis'],
    title: 'Scientific Dairy Herd Management, Nutrition & Mastitis Prevention',
    titleHi: 'वैज्ञानिक दुग्ध उत्पादन, संतुलित पशु आहार एवं थनेला (Mastitis) रोकथाम',
    summary:
      'Dairy profitability depends on balanced ration (green fodder + dry roughage + concentrate), daily mineral mixture supplementation, clean milking hygiene, and timely vaccinations.',
    summaryHi:
      'सफल डेयरी व्यवसाय के लिए 60:40 अनुपात में सूखा व हरा चारा, दाना मिश्रण, 50 ग्राम दैनिक खनिज मिश्रण और थनेला रोग से बचाव के नियम अपनाना आवश्यक है।',
    steps: [
      'Balanced Nutrition (Adult Milch Cow): Provide 15–20 kg green fodder (Napier/Berseem), 4–5 kg dry straw, and 1 kg concentrate feed per 2.5–3 kg milk produced + 1.5 kg maintenance feed.',
      'Mineral Mixture Supplementation: Add 40–50 grams of ISI-certified area-specific chelated mineral mixture and 30 g common salt daily to feed to prevent anestrus, repeat breeding, and milk fever.',
      'Mastitis (थन का रोग) Prevention: Wash udders with potassium permanganate (KMnO4 0.01%) before milking. Practice complete hand milking (knuckling causes tissue damage). Apply post-milking teat dip in 0.5% povidone-iodine. Keep animal standing for 30 minutes after milking.',
      'Vaccination Calendar: FMD (Foot and Mouth Disease) every 6 months; HS (गलघोंटू) & BQ (लंगड़ा बुखार) in May–June before monsoon onset.',
    ],
    stepsHi: [
      'संतुलित आहार: 15-20 किग्रा हरा चारा, 4-5 किग्रा सूखा भूसा, और प्रति 2.5-3 लीटर दूध पर 1 किग्रा दाना मिश्रण + 1.5 किग्रा रख-रखाव दाना।',
      'खनिज मिश्रण (Mineral Mixture): प्रतिदिन 40-50 ग्राम खनिज मिश्रण और 30 ग्राम नमक अवश्य खिलाएं ताकि बांझपन और कमजोरी न हो।',
      'थनेला रोग रोकथाम: दुहने से पूर्व थनों को साफ करें। अंगूठा दबाकर न दुहें (पूरी हथेली से दुहें)। दुहने के बाद 30 मिनट तक गाय को बैठने न दें ताकि थन का छिद्र बंद हो सके।',
      'टीकाकरण: खुरपका-मुंहपका (FMD) वर्ष में दो बार, और गलघोंटू (HS) व लंगड़ा बुखार (BQ) बारिश से पूर्व मई-जून में लगवाएं।',
    ],
    precautions: [
      'Never feed moldy or damp straw which causes mycotoxin poisoning and sudden milk drop.',
      'Colostrum feeding to newborn calf within 1 hour of birth is essential for passive immunity.',
    ],
    precautionsHi: [
      'फफूंद लगा हुआ या भीगा हुआ दाना-भूसा कभी न खिलाएं; इससे पशु बीमार पड़ सकता है।',
      'नवजात बछड़े को जन्म के 1 घंटे के भीतर मां का पहला दूध (खीस/कोलोस्ट्रम) जरूर पिलाएं।',
    ],
    sources: ['ICAR-NDRI Karnal (National Dairy Research Institute)', 'ICAR-IVRI Izatnagar'],
    kvkAdvisory: 'For artificial insemination (AI) schedules, pregnancy diagnosis, and subsidized silage bags, consult your local Veterinary Hospital or KVK livestock scientist.',
    kvkAdvisoryHi: 'कृत्रिम गर्भाधान और टीकाकरण के लिए नजदीकी राजकीय पशु चिकित्सालय या KVK से संपर्क करें।',
  },

  // ── 8. Government Agricultural Schemes ────────────────────────────────────
  {
    id: 'govt-schemes-support',
    domain: 'GOVERNMENT_SCHEMES',
    keywords: ['scheme', 'yojana', 'योजना', 'pm kisan', 'pmfby', 'kcc', 'subsidy', 'बीमा', 'लोन', 'loan'],
    title: 'Major Central Government Agriculture Schemes (PM-KISAN, PMFBY, KCC, PMKSY)',
    titleHi: 'प्रमुख सरकारी कृषि योजनाएं: पात्रता, लाभ एवं आवेदन प्रक्रिया',
    summary:
      'Verified guidance on major farmer welfare schemes administered by the Ministry of Agriculture & Farmers Welfare, Government of India.',
    summaryHi:
      'भारत सरकार के कृषि एवं किसान कल्याण मंत्रालय द्वारा संचालित पीएम-किसान, फसल बीमा (PMFBY), किसान क्रेडिट कार्ड (KCC) और सिंचाई सब्सिडी की प्रामाणिक जानकारी।',
    steps: [
      'PM-KISAN: ₹6,000 annually in 3 equal installments of ₹2,000 directly transferred to Aadhaar-linked bank accounts via DBT. Mandatory prerequisites: e-KYC, land-seeding, and Aadhaar-NPCI mapped bank account on pmkisan.gov.in.',
      'PMFBY (Pradhan Mantri Fasal Bima Yojana): Crop insurance at minimal farmer premium (1.5% for Rabi, 2.0% for Kharif, 5% for annual commercial/horticultural crops). Mandatory 72-hour individual loss notification applies strictly to Localized Calamities (hailstorm, landslide, inundation, cloudburst, natural fire) and Post-Harvest losses (cyclone/unseasonal rains within 14 days of harvest while drying in field) via Crop Insurance App, toll-free 14447, or bank. Widespread yield losses are determined at Insurance Unit level via Crop Cutting Experiments (CCEs).',
      'Kisan Credit Card (KCC): Short-term institutional crop loan up to ₹3 Lakh at an effective 4% annual interest rate conditional upon prompt repayment (9% nominal rate minus 2% GoI Interest Subvention = 7% base rate, minus 3% Prompt Repayment Incentive rebate for timely repayment within 1 year; delayed repayment forfeits the 3% rebate). Collateral-free limit up to ₹1.60 Lakh.',
      'PMKSY (Per Drop More Crop): 45%–55% subsidy on drip and micro-sprinkler irrigation systems for water conservation.',
    ],
    stepsHi: [
      'पीएम-किसान सम्मान निधि: प्रति वर्ष ₹6,000 (₹2,000 की तीन किस्तें) सीधे बैंक खाते में (डीबीटी)। आवश्यक शर्तें: ई-केवाईसी (e-KYC), आधार-बैंक लिंकिंग (NPCI मैपिंग) और भू-अभिलेख सत्यापन (Land Seeding)।',
      'प्रधानमंत्री फसल बीमा योजना (PMFBY): रबी फसलों पर मात्र 1.5% और खरीफ पर 2.0% प्रीमियम। ध्यान दें: 72 घंटे के भीतर व्यक्तिगत सूचना की शर्त केवल स्थानीयकृत आपदाओं (ओलावृष्टि, जलभराव, बादल फटना, भूस्खलन) और कटाई उपरांत खेत में सुखाते समय हुए नुकसान (14 दिन तक) पर लागू होती है (Crop Insurance App या टोल-फ्री 14447 पर)। व्यापक मौसमी सूखा/नुकसान फसल कटाई प्रयोगों (CCE) द्वारा ग्राम पंचायत स्तर पर तय होता है।',
      'किसान क्रेडिट कार्ड (KCC): ₹3 लाख तक का अल्पावधि फसल ऋण; समय पर चुकता करने (Prompt Repayment) की शर्त पर मात्र 4% प्रभावी वार्षिक ब्याज दर (मूल दर 9% में 2% केंद्र सरकार की ब्याज छूट = 7%, तथा नियत समय के भीतर भुगतान पर 3% अतिरिक्त प्रोत्साहन छूट = 4%; देरी से भुगतान करने पर 3% की छूट समाप्त हो जाती है)। ₹1.60 लाख तक बिना बंधक ऋण।',
      'पीएम कृषि सिंचाई योजना (PMKSY): ड्रिप व स्प्रिंकलर सिस्टम लगाने पर 45% से 55% तक सरकारी अनुदान।',
    ],
    precautions: [
      'Beware of unauthorized portals or fraudulent agents charging fees for PM-KISAN registration; official government portals (.gov.in) are free.',
      'Ensure bank accounts are NPCI mapped and Aadhaar enabled for DBT transfers.',
    ],
    precautionsHi: [
      'पीएम-किसान के नाम पर फर्जी वेबसाइटों या दलालों से बचें; केवल आधिकारिक सरकारी पोर्टल (pmkisan.gov.in) का प्रयोग करें।',
      'बैंक खाते में डीबीटी पाने के लिए आधार कार्ड और एनपीसीआई (NPCI) मैपिंग अवश्य कराएं।',
    ],
    sources: ['Ministry of Agriculture & Farmers Welfare, GoI', 'National Portal of India'],
    kvkAdvisory: 'Visit your District Agriculture Office, Block Development Office, or nearest Common Service Center (CSC) for official scheme enrollment.',
    kvkAdvisoryHi: 'योजनाओं में नाम दर्ज कराने हेतु अपने प्रखंड कृषि कार्यालय या नजदीकी सीएससी (CSC) केंद्र से संपर्क करें।',
  },

  // ── 9. Seed Selection, Testing & Treatment (FIR Method) ───────────────────
  {
    id: 'seed-selection-testing-treatment',
    domain: 'SEED_MANAGEMENT',
    keywords: ['seed', 'बीज', 'germination', 'अंकुरण', 'treatment', 'उपचार', 'trichoderma', 'rhizobium', 'fir'],
    title: 'Seed Germination Testing & Scientific Seed Treatment Protocols (FIR Method)',
    titleHi: 'बीज अंकुरण परीक्षण एवं वैज्ञानिक बीज उपचार विधि (FIR तकनीक)',
    summary:
      'High crop productivity begins with verified certified seed of >85% germination and systematic seed treatment following the Fungicide -> Insecticide -> Rhizobium/Biofertilizer (FIR) sequence.',
    summaryHi:
      'उच्च पैदावार के लिए 85% से अधिक अंकुरण क्षमता वाले प्रमाणित बीज और फफूंदनाशी -> कीटनाशी -> राइजोबियम (FIR) क्रम में बीज शोधन अनिवार्य है।',
    steps: [
      'Germination Testing: Test 100 seeds in moist gunny bags or paper towel method; discard seed lots showing below 85% germination rate.',
      'Step F (Fungicide): Treat seed with Trichoderma viride @ 5–10 g/kg seed or Carbendazim 2 g/kg seed to prevent seed-borne and soil-borne fungal damping-off.',
      'Step I (Insecticide): If subterranean pests (termites, white grubs) occur, treat seed with Imidacloprid 600 FS @ 3–5 ml/kg seed.',
      'Step R (Rhizobium/Bio-culture): For pulses/oilseeds, inoculate with crop-specific Rhizobium and PSB culture @ 10–20 g/kg seed mixed with cooled 10% jaggery solution.',
    ],
    stepsHi: [
      'अंकुरण परीक्षण: 100 बीजों को गीली बोरी में रखकर जांचें; 85% से कम अंकुरण वाले बीजों की बुवाई न करें।',
      'फफूंदनाशी (F): ट्राइकोडर्मा विरिडी 5-10 ग्राम/किग्रा बीज या कार्बेन्डाजिम 2 ग्राम/किग्रा बीज से उपचारित करें।',
      'कीटनाशी (I): दीमक या सफेद लट प्रभावित क्षेत्रों में इमिडाक्लोप्रिड 600 FS 3-5 मिली/किग्रा बीज लगाएं।',
      'जैव उर्वरक (R): दलहनी फसलों में राइजोबियम व पीएसबी कल्चर (10-20 ग्राम/किग्रा) को हल्के गुड़ के घोल में मिलाकर छाया में सुखाएं।',
    ],
    precautions: [
      'Never mix biological agents (Trichoderma, Rhizobium) simultaneously with chemical fungicides; apply chemical first, let dry, then apply biofertilizer.',
      'Always shade-dry treated seeds for 30–60 minutes before sowing; direct sunlight kills beneficial bacterial and fungal spores.',
    ],
    precautionsHi: [
      'रासायनिक फफूंदनाशी और जैविक कल्चर (राइजोबियम) को एक साथ न मिलाएं; पहले रसायन से उपचार कर सुखाएं, फिर कल्चर लगाएं।',
      'उपचारित बीज को हमेशा छाया में सुखाएं; तेज धूप से जीवाणु नष्ट हो जाते हैं।',
    ],
    sources: ['ICAR-Indian Institute of Seed Science (IISS), Mau', 'NSC Certified Seed Guidelines'],
    kvkAdvisory: 'Verify batch germination test report or visit your district KVK seed testing laboratory before bulk sowing.',
    kvkAdvisoryHi: 'बीज प्रमाणन और अंकुरण प्रतिशत जांच के लिए अपने जिला KVK या बीज प्रमाणीकरण केंद्र से संपर्क करें।',
  },

  // ── 10. Balanced Plant Nutrition & 4R Stewardship ─────────────────────────
  {
    id: 'balanced-plant-nutrition-4r',
    domain: 'PLANT_NUTRITION',
    keywords: ['fertilizer', 'उर्वरक', 'खाद', 'npk', 'zinc', 'जिंक', 'boron', 'बोरॉन', 'nutrition', 'पोषण', 'dap', 'urea'],
    title: '4R Nutrient Stewardship & Micronutrient Management (Zinc and Boron)',
    titleHi: 'संतुलित पोषक तत्व प्रबंधन (4R सिद्धांत) एवं सूक्ष्म पोषक तत्व (जिंक व बोरॉन)',
    summary:
      'Balanced plant nutrition follows the 4R framework (Right Source, Right Rate, Right Time, Right Place). Correcting micronutrient deficiencies like Zinc and Boron is essential for grain formation.',
    summaryHi:
      'उचित स्रोत, सही मात्रा, सही समय और सही स्थान (4R नियम) से खाद का प्रयोग करें। जिंक और बोरॉन जैसे सूक्ष्म तत्व दानों के भराव के लिए अत्यंत आवश्यक हैं।',
    steps: [
      'Soil Health Card Testing: Obtain a composite soil test for available N, P, K, Organic Carbon, and micronutrients before applying chemical fertilizers. Avoid unverified blanket application.',
      '4R Nutrient Principles: Right Source (select fertilizer suited to soil pH), Right Rate (tailored to crop yield goal and soil ratings), Right Time (basal P & K at sowing, split N across growth stages), Right Place (furrow placement below seed depth).',
      'Targeted Micronutrients: Apply Zinc Sulphate (21%) or Boron only if soil testing confirms deficiency or crops display verified deficiency symptoms (e.g. Khaira in rice or fruit cracking in vegetables).',
    ],
    stepsHi: [
      'मृदा परीक्षण (Soil Health Card): रासायनिक खाद डालने से पहले खेत की मिट्टी की जांच कराएं। उपलब्ध नाइट्रोजन, फॉस्फोरस, पोटाश और सूक्ष्म तत्वों के स्तर अनुसार ही संतुलित खाद दें; बिना जांच के एकमुश्त रासायनिक खाद न डालें।',
      '4R पोषक तत्व सिद्धांत: सही स्रोत (मिट्टी के pH अनुसार), सही मात्रा (फसल की जरूरत अनुसार), सही समय (बेसल खाद बुवाई पर, यूरिया 2-3 किस्तों में), और सही स्थान (बीज के नीचे कतारों में)।',
      'लक्षित सूक्ष्म पोषक तत्व: जिंक या बोरॉन का प्रयोग केवल तभी करें जब मृदा जांच में इनकी कमी पाई जाए अथवा फसल में स्पष्ट लक्षण दिखें।',
    ],
    precautions: [
      'Never mix Zinc Sulphate directly with DAP or SSP in the same spray tank; they react to form insoluble Zinc Phosphate.',
      'Follow Soil Health Card recommendations; excessive nitrogen increases susceptibility to sucking pests and crop lodging.',
    ],
    precautionsHi: [
      'जिंक सल्फेट और डीएपी (DAP) को कभी एक साथ मिलाकर स्प्रे न करें; इससे अघुलनशील जिंक फॉस्फेट बन जाता है।',
      'सॉइल हेल्थ कार्ड की रिपोर्ट के अनुसार ही खाद डालें; अधिक यूरिया से फसल गिरती है और कीट बढ़ते हैं।',
    ],
    sources: ['ICAR-Indian Institute of Soil Science (IISS), Bhopal', 'Soil Health Card Scheme Guidelines'],
    kvkAdvisory: 'Base your NPK and micronutrient dosage strictly on your district Soil Health Card lab report.',
    kvkAdvisoryHi: 'सटीक खाद मात्रा के लिए अपने नजदीकी KVK में सॉइल हेल्थ कार्ड की जांच कराएं।',
  },

  // ── 11. Integrated Weed Management (IWM) & Herbicides ─────────────────────
  {
    id: 'integrated-weed-management-iwm',
    domain: 'WEED_MANAGEMENT',
    keywords: ['weed', 'खरपतवार', 'herbicide', 'शाकनाशी', 'pendimethalin', 'पेंडीमेथालिन', 'निराई', 'गुड़ाई'],
    title: 'Integrated Weed Management (IWM) & Safe Herbicide Spraying Protocols',
    titleHi: 'एकीकृत खरपतवार प्रबंधन एवं सुरक्षित शाकनाशी छिड़काव दिशानिर्देश',
    summary:
      'Weed competition during the first 30–45 days after sowing causes 20–40% crop yield loss. Combining mechanical intercultivation with timed pre-emergence and post-emergence herbicides prevents herbicide resistance.',
    summaryHi:
      'बुवाई के शुरुआती 30 से 45 दिन खरपतवार नियंत्रण के लिए अत्यंत संवेदनशील होते हैं। सही समय पर निराई-गुड़ाई और उपयुक्त शाकनाशी से पैदावार सुरक्षित रहती है।',
    steps: [
      'Critical Weed-Free Period: Maintain fields weed-free between 15 and 45 days after sowing (DAS).',
      'Pre-Emergence Spraying: Apply Pendimethalin 30% EC @ 1.0–1.25 kg a.i./ha (3.0–3.3 L/ha in 500 L water) within 0–48 hours of sowing on moist, well-pulverized soil.',
      'Post-Emergence Timing: Apply targeted post-emergence herbicides (e.g., Clodinafop for narrow-leaf weeds in wheat, Imazethapyr for soybean) only when weeds are at 2–3 leaf stage.',
      'Equipment & Nozzle: Use knapsack sprayer fitted with Flat-Fan or Flood-Jet nozzle at 30–40 psi pressure; never use hollow-cone nozzles for herbicide application.',
    ],
    stepsHi: [
      'महत्वपूर्ण अवधि: बुवाई के 15 से 45 दिनों के बीच खेत को खरपतवार मुक्त रखें।',
      'अंकुरण-पूर्व (Pre-emergence): बुवाई के 48 घंटे के भीतर पर्याप्त नमी होने पर पेंडीमेथालिन 30% EC 1 से 1.25 लीटर प्रति एकड़ 200 लीटर पानी में छिड़कें।',
      'अंकुरण-पश्चात: चौड़ी व संकरी पत्ती के खरपतवार 2-3 पत्ती की अवस्था में हों तभी अनुशंसित शाकनाशी का प्रयोग करें।',
      'नोजल का चयन: खरपतवारनाशी छिड़काव के लिए हमेशा कट नोजल (Flat Fan) का उपयोग करें, गोल फव्वारा (Hollow cone) नोजल न लगाएं।',
    ],
    precautions: [
      'Never spray pre-emergence herbicides on dry cloddy soil; moisture is mandatory for herbicide chemical barrier formation.',
      'Avoid spraying when wind speed exceeds 10–12 km/h to prevent spray drift to neighboring sensitive broadleaf crops.',
    ],
    precautionsHi: [
      'सूखी मिट्टी में अंकुरण-पूर्व खरपतवारनाशी न छिड़कें; दवा की परत बनने के लिए जमीन में नमी अनिवार्य है।',
      'हवा तेज होने पर छिड़काव न करें ताकि दवा उड़कर पड़ोसी खेत की फसल को नुकसान न पहुंचाए।',
    ],
    sources: ['ICAR-Directorate of Weed Research (DWR), Jabalpur', 'PAU Weed Control Recommendations'],
    kvkAdvisory: 'Consult your district KVK agronomist to select the exact herbicide molecule and prevent Phalaris minor resistance.',
    kvkAdvisoryHi: 'गुल्ली-डंडा (मंडूसी) के प्रतिरोध और नई दवाओं की जानकारी के लिए KVK खरपतवार विशेषज्ञ से संपर्क करें।',
  },

  // ── 12. Farm Machinery, Calibration & Stubble Management ──────────────────
  {
    id: 'farm-machinery-implements-calibration',
    domain: 'FARM_MACHINERY',
    keywords: ['machinery', 'यंत्र', 'happy seeder', 'हैप्पी सीडर', 'super seeder', 'super seeder', 'laser land leveler', 'समतल', 'sprayer', 'ड्रिल'],
    title: 'Modern Farm Machinery: Calibration, Happy Seeder & Sprayer Maintenance',
    titleHi: 'आधुनिक कृषि यंत्र: हैप्पी सीडर, जीरो-टिल ड्रिल एवं स्प्रेयर का सही उपयोग',
    summary:
      'Mechanization improves input-use efficiency and timely field operations. Zero-till drills and Happy Seeders enable direct sowing into paddy residues, conserving soil moisture and eliminating crop residue burning.',
    summaryHi:
      'जीरो-टिल ड्रिल और हैप्पी सीडर से बिना पराली जलाए गेहूं की सीधी बुवाई की जा सकती है, जिससे समय, डीजल और 20% पानी की बचत होती है।',
    steps: [
      'In-situ Stubble Sowing: Use Happy Seeder / Super Seeder directly into combine-harvested paddy stubble; ensures uniform residue mulch, suppressing weeds and conserving moisture.',
      'Seed-cum-Fertilizer Drill Calibration: Calibrate fluted roller metering mechanism before sowing to ensure exact seed rate (40 kg/acre for timely wheat) and 5 cm vertical separation between seed and fertilizer.',
      'Laser Land Leveling: Precision leveling creates uniform slope, saving 20–25% irrigation water and improving crop stand uniformity.',
      'Knapsack Sprayer Maintenance: Inspect and clean nozzle filters; calibrate discharge rate using water test; replace worn nozzles showing >10% variation from nominal flow.',
    ],
    stepsHi: [
      'पराली प्रबंधन: सुपर सीडर या हैप्पी सीडर से धान की कटाई के तुरंत बाद गेहूं बोएं; इससे पराली जलाने की आवश्यकता नहीं होती।',
      'सीड-कम-फर्टिलाइजर ड्रिल: बुवाई से पहले बीज दर (40 किग्रा/एकड़) की जांच करें और खाद व बीज को अलग-अलग पाइप में रखें।',
      'लेजर लैंड लेवलर: खेत को समतल कराने से 20-25% पानी की बचत होती है और फसल एक समान बढ़ती है।',
      'स्प्रेयर का रखरखाव: छिड़काव से पहले पानी डालकर नोजल की जांच करें; लीक होने वाले पंप का प्रयोग न करें।',
    ],
    precautions: [
      'Ensure paddy combine harvester is equipped with Super-SMS (Straw Management System) for uniform residue spreading before Happy Seeder operation.',
      'Do not operate heavy tractor machinery when field is excessively wet to prevent deep subsoil compaction.',
    ],
    precautionsHi: [
      'हैप्पी सीडर चलाने से पहले खेत में पराली एक समान फैली होनी चाहिए।',
      'अधिक गीले खेत में भारी ट्रैक्टर न चलाएं ताकि मिट्टी दबकर सख्त न हो।',
    ],
    sources: ['ICAR-Central Institute of Agricultural Engineering (CIAE), Bhopal', 'PAU Farm Machinery Manual'],
    kvkAdvisory: 'Access subsidized farm machinery through Sub-Mission on Agricultural Mechanization (SMAM) and Custom Hiring Centers (CHCs).',
    kvkAdvisoryHi: 'कृषि यंत्रों पर सरकारी अनुदान (SMAM योजना) और कस्टम हायरिंग सेंटर की जानकारी के लिए ब्लॉक कृषि कार्यालय से संपर्क करें।',
  },

  // ── 13. Post-Harvest Grain Moisture & Safe Storage ────────────────────────
  {
    id: 'post-harvest-storage-grain-moisture',
    domain: 'POST_HARVEST_STORAGE',
    keywords: ['storage', 'भंडारण', 'moisture', 'नमी', 'grain', 'अनाज', 'drying', 'सुखाना', 'pics bag'],
    title: 'Post-Harvest Grain Drying, Moisture Standards & Safe Storage Protocols',
    titleHi: 'कटाई उपरांत अनाज सुखाना, सुरक्षित नमी मानक एवं कीट-मुक्त भंडारण',
    summary:
      'Safe post-harvest storage prevents 10–15% losses caused by storage pests (Sitophilus, Rhyzopertha) and fungal mycotoxins. Moisture content must be reduced below crop-specific safe thresholds before airtight storage.',
    summaryHi:
      'अनाज को सुरक्षित रखने के लिए सुरक्षित नमी स्तर तक सुखाना सबसे महत्वपूर्ण है। अधिक नमी से घुन, कीट और फफूंद (एफ्लाटॉक्सिन) का प्रकोप होता है।',
    steps: [
      'Safe Moisture Thresholds for Storage: Cereals (Wheat, Paddy, Maize) < 12%; Pulses (Gram, Pigeonpea) < 10%; Oilseeds (Mustard, Soybean) < 8–9%.',
      'Sun Drying & Grading: Sun-dry grains on clean tarpaulins in thin 5 cm layers for 2–3 days; clean chaff, broken seeds, and foreign matter.',
      'Storage Containers: Clean and sun-dry GI bins or use hermetic multi-layer storage bags (PICS bags) which naturally deplete oxygen and kill insect larvae.',
      'Preventive Hygiene: Clean storage rooms thoroughly; seal rat burrows and crevices; mix dried neem leaves @ 1–2 kg per 100 kg grain for domestic seed storage.',
    ],
    stepsHi: [
      'सुरक्षित नमी मानक: अनाज (गेहूं, धान, मक्का) में 12% से कम; दलहन (चना, अरहर) में 10% से कम; तिलहन (सरसों, सोयाबीन) में 8-9% नमी होनी चाहिए।',
      'धूप में सुखाना: पक्के फर्श या तिरपाल पर 5 सेमी पतली परत में 2-3 दिन धूप दिखाएं ताकि दाना दांत से दबाने पर कट्ट की आवाज करे।',
      'भंडारण पात्र: लोहे की कोठी (GI Bin) या एयरटाइट बैग (PICS Bag) का प्रयोग करें।',
      'प्राकृतिक सुरक्षा: घरेलू भंडारण में प्रति क्विंटल 1-2 किग्रा सूखी नीम की पत्तियां मिलाएं।',
    ],
    precautions: [
      'Never store grain with >13% moisture; wet grain undergoes self-heating and produces toxic aflatoxin contamination.',
      'Never apply synthetic insecticides directly to food grains intended for human or animal consumption.',
    ],
    precautionsHi: [
      'गीले अनाज को कभी बंद कोठी में न रखें; इससे फफूंद और जहर (एफ्लाटॉक्सिन) बन सकता है।',
      'सीधे खाने वाले अनाज में रासायनिक कीटनाशक दवाएं न मिलाएं।',
    ],
    sources: ['ICAR-Central Institute of Post-Harvest Engineering & Technology (CIPHET), Ludhiana', 'FCI Storage Standards'],
    kvkAdvisory: 'Check grain moisture using moisture meters at your local Mandi or KVK post-harvest center before bagging.',
    kvkAdvisoryHi: 'अनाज की नमी नापने के लिए मंडी या KVK के मॉइस्चर मीटर की सहायता लें।',
  },

  // ── 14. Horticulture Protection: Chilli Murda Complex ──────────────────────
  {
    id: 'horticulture-chilli-pest-disease',
    domain: 'HORTICULTURE_CROPS',
    keywords: ['chilli', 'मिर्च', 'mirch', 'thrips', 'थ्रिप्स', 'mite', 'माइट', 'murda', 'मरोड़िया', 'curling'],
    title: 'Chilli Pest & Disease Management (Murda Complex: Thrips, Mites & Anthracnose)',
    titleHi: 'मिर्च की खेती: मरोड़िया रोग (थ्रिप्स व माइट) एवं फल सड़न का एकीकृत उपचार',
    summary:
      'Chilli Murda complex (leaf curling) is caused by sucking pests (thrips and yellow mites), while Fruit Rot (Anthracnose) causes circular sunken lesions. Accurate diagnosis differentiates mite damage from thrips damage.',
    summaryHi:
      'मिर्च में पत्तियों का मुड़ना (मरोड़िया) थ्रिप्स और माइट (मकड़ी) के कारण होता है। फल सड़न (एंथ्रेक्नोज) से पके फलों पर धब्बे पड़ते हैं।',
    steps: [
      'Symptom Differentiation: Thrips cause upward cup-shaped leaf curling with brittle margins; Yellow Mites cause downward inverted boat-shaped leaf curling and elongated petioles.',
      'Vector & Sucking Pest Management: Install 15–20 blue sticky traps/acre for thrips, and yellow traps for whiteflies. Spray Neem oil (10,000 ppm) @ 2–3 ml/L. For yellow mites, spray wettable sulphur 80% WDG @ 3 g/L.',
      'Fruit Rot / Anthracnose Control: Spray Azoxystrobin 23% SC @ 1 ml/L or Copper Oxychloride 50% WP @ 2.5 g/L at early flowering and fruit development.',
      'Staking & Pruning: Provide bamboo stake support to indeterminate chilli plants; prune lower leaves touching soil to avoid soil-borne inocula.',
    ],
    stepsHi: [
      'लक्षण पहचान: थ्रिप्स से पत्तियां ऊपर की ओर (कटोरीनुमा) मुड़ती हैं; बारीक मकड़ी (माइट) से पत्तियां नीचे की ओर (उल्टी नाव जैसी) मुड़ती हैं।',
      'कीट नियंत्रण: प्रति एकड़ 15-20 नीले व पीले चिपचिपे ट्रैप लगाएं। नीम का तेल (10,000 ppm) 2-3 मिली/लीटर अथवा घुलनशील सल्फर 80% WDG 3 ग्राम/लीटर का छिड़काव करें।',
      'फल सड़न (एंथ्रेक्नोज): कॉपर ऑक्सीक्लोराइड 50% WP 2.5 ग्राम/लीटर या एजोक्सीस्ट्रोबिन 1 मिली/लीटर का छिड़काव करें।',
      'सहारा देना: पौधों को बांस की खपच्चियों का सहारा दें और जमीन छूती निचली पत्तियों को हटा दें।',
    ],
    precautions: [
      'Observe a strict 5–7 day Pre-Harvest Interval (PHI) after fungicide/insecticide sprays before picking green chillies.',
      'Avoid overhead sprinkler irrigation on chilli canopy to reduce humidity-driven fungal sporulation.',
    ],
    precautionsHi: [
      'दवा छिड़काव के 5 से 7 दिन बाद ही हरी मिर्च की तुड़ाई करें (PHI सुरक्षा अवधि)।',
      'मिर्च पर ऊपर से पानी छिड़कने से बचें ताकि फफूंद न फैले।',
    ],
    sources: ['ICAR-Indian Institute of Horticultural Research (IIHR), Bengaluru', 'TNAU Agritech Portal'],
    kvkAdvisory: 'Submit leaf samples showing suspected geminivirus to your district KVK horticulture lab for viral identification.',
    kvkAdvisoryHi: 'गंभीर मरोड़िया रोग के सटीक उपचार के लिए KVK उद्यान विशेषज्ञ से संपर्क करें।',
  },

  // ── 15. Agricultural Economics & Mandi Net Realization ────────────────────
  {
    id: 'mandi-economics-net-realization',
    domain: 'AGRICULTURAL_ECONOMICS',
    keywords: ['mandi', 'मंडी', 'price', 'भाव', 'net realization', 'शुद्ध प्राप्ति', 'transport', 'किराया', 'enam', 'ईनाम'],
    title: 'Smart Mandi Economics: Net Realization Principle & e-NAM Trading',
    titleHi: 'स्मार्ट मंडी अर्थशास्त्र: शुद्ध प्राप्ति (Net Realization) एवं e-NAM व्यापार',
    summary:
      'Farmers should base marketing decisions on Net Realization (Take-Home Profit), not just the highest posted APMC modal price. Freight, transit shrinkage, loading/unloading, and cess determine the most profitable market.',
    summaryHi:
      'केवल उच्चतम मंडी भाव देखकर माल न बेचें; परिवहन खर्च, लोडिंग-अनलोडिंग और वजन कटौती घटाकर मिलने वाले "शुद्ध लाभ" की गणना करें।',
    steps: [
      'Net Realization Formula: Net Realization (₹) = (Mandi Modal Price × Quantity in Quintals) − Total Road Transport Freight − Loading/Unloading Costs − APMC Mandi Cess/Weighment Charges.',
      'Distant vs Local Mandi Comparison: If a distant regional mandi offers ₹150/qtl higher price but transport costs ₹200/qtl extra, selling at the local mandi yields ₹50/qtl more net take-home profit.',
      'Electronic National Agriculture Market (e-NAM): Register lots on e-NAM (enam.gov.in) with electronic assaying to access pan-India competitive bidding directly from primary market yards.',
      'Collective Aggregation: Smallholders should aggregate produce through local Farmer Producer Organizations (FPOs) to negotiate bulk transport rates and reduce per-quintal logistics overhead by 30–40%.',
    ],
    stepsHi: [
      'शुद्ध लाभ सूत्र: शुद्ध प्राप्ति = (मोडल भाव × मात्रा) − कुल परिवहन किराया − हम्माली व तुलाई खर्च।',
      'मंडियों की तुलना: यदि दूर की मंडी में भाव ₹150/क्विंटल अधिक है लेकिन भाड़ा ₹200/क्विंटल लग रहा है, तो पास की मंडी में बेचना ही अधिक लाभदायक है।',
      'e-NAM पोर्टल: पारदर्शी बोली और ऑनलाइन भुगतान के लिए e-NAM (enam.gov.in) पर अपनी फसल दर्ज कराएं।',
      'सामूहिक परिवहन: छोटे किसान FPO या समूह बनाकर एक साथ गाड़ी भेजें जिससे प्रति क्विंटल भाड़ा कम हो।',
    ],
    precautions: [
      'Stored APMC prices reflect past recorded arrival transactions, not live continuous stock ticker quotations.',
      'Always confirm market operational status, arrival volume, and local holiday schedules before dispatching loaded transport.',
    ],
    precautionsHi: [
      'मंडी पोर्टल के भाव पिछले दर्ज लेन-देन पर आधारित होते हैं, यह शेयर बाजार जैसा लाइव भाव नहीं है।',
      'गाड़ी रवाना करने से पहले संबंधित मंडी में नीलामी चालू होने और छुट्टी की पुष्टि अवश्य कर लें।',
    ],
    sources: ['Directorate of Marketing & Inspection (DMI), GoI', 'Agmarknet APMC Guidelines', 'e-NAM Portal'],
    kvkAdvisory: 'Consult your district Krishi Vigyan Kendra or District Marketing Officer for FPO aggregation benefits and warehouse receipt financing.',
    kvkAdvisoryHi: 'वेयरहाउस रसीद पर ऋण (e-NWR) और FPO की जानकारी के लिए अपने जिला कृषि विपणन अधिकारी से संपर्क करें।',
  },
];

/**
 * User ke sawal ko keyword score se verified ICAR knowledge items ke saath match karta hai
 */
export function findRelevantAgriKnowledge(query: string): AgriKnowledgeItem[] {
  const q = query.toLowerCase();
  const matched: Array<{ item: AgriKnowledgeItem; score: number }> = [];

  for (const item of AGRI_KNOWLEDGE_BASE) {
    // Tomato aur Soybean ke cross-crop mismatch se bachne ke liye check
    if ((q.includes('tomato') || q.includes('tomatoes') || q.includes('टमाटर')) && item.id.includes('soybean')) {
      continue;
    }
    if ((q.includes('soybean') || q.includes('सोयाबीन')) && item.id.includes('tomato')) {
      continue;
    }

    let score = 0;
    for (const kw of item.keywords) {
      if (q.includes(kw.toLowerCase())) {
        score += 2;
      }
    }
    if (q.includes(item.domain.toLowerCase())) {
      score += 1;
    }
    if (score > 0) {
      matched.push({ item, score });
    }
  }

  matched.sort((a, b) => b.score - a.score);
  return matched.slice(0, 2).map((m) => m.item);
}
