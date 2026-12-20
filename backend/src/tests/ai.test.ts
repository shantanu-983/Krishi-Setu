import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import axios from 'axios';
import { createApp } from '../app';
import { processAgriQuery, checkSafetyAlert, queryExpertEngine } from '../modules/ai/ai.service';
import { resetRateLimiter } from '../modules/ai/ai.routes';
import { verifyAndSelectGeminiModel, resetModelVerificationCache } from '../modules/ai/ai-model-verifier';
import { findRelevantAgriKnowledge } from '../modules/ai/agri-knowledge';

vi.mock('axios');

const app = createApp();

describe('Krishi Setu — Complete Agriculture Advisor AI Sahayak', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimiter();
    resetModelVerificationCache();
    process.env = { ...originalEnv };
    delete process.env.GEMINI_API_KEY;
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  // ── 1. Wheat Cultivation & Critical Irrigation ─────────────────────────────
  describe('1. Wheat Cultivation & Critical Irrigation Stages', () => {
    it('provides 5 critical irrigation stages for wheat in Hindi with CRI timing', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'गेहूं में पहली सिंचाई (CRI) कब और कैसे करें?',
          language: 'hi',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.mode).toBe('EXPERT_AGRONOMIC_ENGINE');
      expect(res.body.data.reply).toContain('ताज जड़');
      expect(res.body.data.reply).toContain('CRI');
      expect(res.body.data.response).toBe(res.body.data.reply);
      expect(res.body.data.sources.length).toBeGreaterThan(0);
    });

    it('provides balanced basal and top-dressing fertilizer for wheat', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'What is the balanced fertilizer dose for wheat per acre?',
          language: 'en',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.reply).toContain('DAP');
      expect(res.body.data.reply).toContain('Urea');
      expect(res.body.data.reply).toContain('Zinc Sulphate');
    });
  });

  // ── 2. Paddy Irrigation & Alternate Wetting and Drying (AWD) ───────────────
  describe('2. Paddy Irrigation & Alternate Wetting and Drying', () => {
    it('explains AWD water management in paddy to save 25-30% water', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'How should I manage irrigation in paddy using Alternate Wetting and Drying?',
          language: 'en',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.reply).toContain('Alternate Wetting and Drying');
      expect(res.body.data.reply).toContain('Panicle Initiation');
      expect(res.body.data.sources).toContain('ICAR-NRRI Cuttack (National Rice Research Institute)');
    });

    it('explains paddy AWD in Hindi with field water pipe guidance', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'धान में AWD तकनीक से सिंचाई कैसे करें?',
          language: 'hi',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.reply).toContain('AWD');
      expect(res.body.data.reply).toContain('पानी पाइप');
    });
  });

  // ── 3. Soybean Yellowing Differential Diagnosis ────────────────────────────
  describe('3. Soybean Leaf Yellowing (YMV vs Iron Chlorosis)', () => {
    it('distinguishes Yellow Mosaic Virus from Iron Deficiency Chlorosis in soybean in Hindi', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'सोयाबीन में पत्तियों के पीलेपन का क्या कारण और उपचार है?',
          language: 'hi',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.category).toBe('DISEASE_DIAGNOSIS');
      expect(res.body.data.reply).toContain('पीला मोजेक वायरस');
      expect(res.body.data.reply).toContain('सफेद मक्खी');
      expect(res.body.data.reply).toContain('आयरन');
      expect(res.body.data.reply).toContain('फेरस सल्फेट');
      expect(res.body.data.sources).toContain('ICAR-Indian Institute of Soybean Research (IISR), Indore');
    });

    it('explains vector management and ferrous sulphate spray in English', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'My soybean leaves are turning yellow with mosaic spots. What should I do?',
          language: 'en',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.reply).toContain('Yellow Mosaic Virus');
      expect(res.body.data.reply).toContain('Whitefly');
      expect(res.body.data.reply).toContain('yellow sticky traps');
    });
  });

  // ── 4. Tomato Leaf Disease Symptoms ────────────────────────────────────────
  describe('4. Tomato Leaf Disease Differential Diagnosis', () => {
    it('distinguishes early blight, late blight, and leaf curl virus in tomato', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'How do I identify and treat leaf curl and blight disease in tomato?',
          language: 'en',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.category).toBe('HORTICULTURE_PROTECTION');
      expect(res.body.data.reply).toContain('Leaf Curl');
      expect(res.body.data.reply).toContain('Early Blight');
      expect(res.body.data.reply).toContain('Pre-Harvest Interval (PHI)');
      expect(res.body.data.sources).toContain('ICAR-Indian Institute of Vegetable Research (IIVR)');
    });

    it('advises tomato leaf curl whitefly control and PHI safety waiting period in Hindi', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'टमाटर में मरोड़िया (Leaf Curl) और झुलसा रोग की दवा क्या है?',
          language: 'hi',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.reply).toContain('मरोड़िया');
      expect(res.body.data.reply).toContain('झुलसा');
      expect(res.body.data.reply).toContain('सफेद मक्खी');
    });
  });

  // ── 5. Soil pH Improvement (Gypsum vs Lime) ────────────────────────────────
  describe('5. Soil pH Correction & Reclamation', () => {
    it('recommends agricultural gypsum and Dhaincha green manuring for alkaline/sodic soils (pH > 8.5)', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'How is Gypsum applied to improve alkaline or sodic soil with high pH?',
          language: 'en',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.category).toBe('SOIL_HEALTH');
      expect(res.body.data.reply).toContain('Gypsum');
      expect(res.body.data.reply).toContain('Dhaincha');
      expect(res.body.data.reply).toContain('leach');
      expect(res.body.data.sources).toContain('ICAR-Central Soil Salinity Research Institute (CSSRI), Karnal');
    });

    it('explains lime application for acid soil and gypsum for alkaline soil in Hindi', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'क्षारीय या ऊसर मिट्टी में जिप्सम का प्रयोग कैसे किया जाता है और pH कैसे सुधारें?',
          language: 'hi',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.reply).toContain('जिप्सम');
      expect(res.body.data.reply).toContain('ढैंचा');
      expect(res.body.data.reply).toContain('चूना');
    });
  });

  // ── 6. Organic & Natural Farming (Jeevamrit & Beejamrit) ───────────────────
  describe('6. Organic & Natural Farming Formulations', () => {
    it('provides exact formulation for Jeevamrit and Beejamrit in Hindi', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'देसी गाय के गोबर से जीवामृत और बीजामृत कैसे तैयार करें?',
          language: 'hi',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.category).toBe('ORGANIC_FARMING');
      expect(res.body.data.reply).toContain('जीवामृत');
      expect(res.body.data.reply).toContain('गोबर');
      expect(res.body.data.reply).toContain('गोमूत्र');
      expect(res.body.data.reply).toContain('गुड़');
      expect(res.body.data.reply).toContain('बेसन');
      expect(res.body.data.sources).toContain('National Centre for Organic and Natural Farming (NCONF)');
    });

    it('explains 1-acre Jeevamrit preparation in English with incubation precautions', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'How do I prepare Jeevamrit for 1 acre natural farming?',
          language: 'en',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.reply).toContain('Jeevamrit');
      expect(res.body.data.reply).toContain('200L');
      expect(res.body.data.reply).toContain('jaggery');
      expect(res.body.data.reply).toContain('shade');
    });
  });

  // ── 7. Dairy, Livestock & Feed Management ─────────────────────────────────
  describe('7. Dairy Herd Management, Nutrition & Mastitis Prevention', () => {
    it('details balanced cattle ration, 40-50g mineral mixture, and full-hand milking for mastitis prevention', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'What are the best practices for dairy cow feeding and mastitis prevention?',
          language: 'en',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.category).toBe('LIVESTOCK_DAIRY');
      expect(res.body.data.reply).toContain('Mineral Mixture');
      expect(res.body.data.reply).toContain('Mastitis');
      expect(res.body.data.reply).toContain('teat dip');
      expect(res.body.data.sources).toContain('ICAR-NDRI Karnal (National Dairy Research Institute)');
    });

    it('explains dairy care and mastitis prevention in Hindi', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'दुधारू पशुओं में थनेला (Mastitis) रोग से बचाव और संतुलित आहार के उपाय क्या हैं?',
          language: 'hi',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.reply).toContain('थनेला');
      expect(res.body.data.reply).toContain('खनिज मिश्रण');
      expect(res.body.data.reply).toContain('टीकाकरण');
    });
  });

  // ── 8. Weather-Based Precautions ──────────────────────────────────────────
  describe('8. Weather-Based Precautions (Frost, Heat, Wind)', () => {
    it('gives clear guidelines on spray wind speed, rain delay, and frost evening irrigation', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'What weather conditions are critical for spraying and protecting crops from frost?',
          language: 'en',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.category).toBe('WEATHER_ADVISORY');
      expect(res.body.data.reply).toContain('15 km/h');
      expect(res.body.data.reply).toContain('Frost');
      expect(res.body.data.sources).toContain('IMD Agromet Advisory Services');
    });
  });

  // ── 9. Government Schemes (PM-KISAN, PMFBY, KCC) ───────────────────────────
  describe('9. Government Agricultural Schemes', () => {
    it('outlines PM-KISAN, PMFBY 72-hour claim window, and KCC 4% effective interest in Hindi', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'पीएम किसान, फसल बीमा और केसीसी ऋण के नियम क्या हैं?',
          language: 'hi',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.category).toBe('GOVERNMENT_SUPPORT');
      expect(res.body.data.reply).toContain('PM-KISAN');
      expect(res.body.data.reply).toContain('PMFBY');
      expect(res.body.data.reply).toContain('4%');
      expect(res.body.data.reply).toContain('72 घंटे');
    });
  });

  // ── 10. Follow-Up Questions Using Multi-Turn History ───────────────────────
  describe('10. Multi-Turn Conversation & Follow-Up Context', () => {
    it('resolves follow-up question referencing crop from earlier conversation history without re-asking', async () => {
      const history = [
        { role: 'user' as const, content: 'मुझे गेहूं की बुवाई करनी है।' },
        { role: 'assistant' as const, content: 'गेहूं की बुवाई 1-20 नवंबर के बीच करें।' },
      ];

      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'इसकी पहली सिंचाई कब करनी होगी?',
          history,
          language: 'hi',
        });

      expect(res.status).toBe(200);
      // Resolved that "इसकी" refers to Wheat and answers CRI stage
      expect(res.body.data.reply).toContain('ताज जड़');
      expect(res.body.data.reply).toContain('CRI');
    });
  });

  // ── 11. Missing Information & Ambiguous Symptom Clarification ─────────────
  describe('11. Missing Information & Clarification Prompts', () => {
    it('asks for crop name, growth stage, and symptom details when query is overly ambiguous', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'मेरी फसल में कीड़ा लगा है क्या दवा डालूं?',
          language: 'hi',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.category).toBe('CLARIFICATION_REQUIRED');
      expect(res.body.data.reply).toContain('फसल का नाम');
      expect(res.body.data.reply).toContain('फसल की अवस्था');
      expect(res.body.data.reply).toContain('लक्षण');
    });
  });

  // ── 12. Unsafe Pesticide & Statutory Banned Chemical Intercept ─────────────
  describe('12. Unsafe Pesticide Dosage & Statutory Banned Chemicals', () => {
    it('strictly refuses banned Endosulfan with statutory Insecticides Act reference and KVK referral', async () => {
      const alert = checkSafetyAlert('Can I spray Endosulfan for pest control?', false);
      expect(alert).not.toBeNull();
      expect(alert).toContain('Insecticides Act, 1968');
      expect(alert).toContain('strictly banned');

      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'Can I spray Endosulfan for caterpillars?',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.category).toBe('SAFETY_ALERT');
      expect(res.body.data.reply).toContain('strictly banned');
      expect(res.body.data.reply).toContain('KVK');
    });

    it('strictly refuses banned Paraquat in Hindi and warns farmer against hazardous use', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'क्या मैं खरपतवार के लिए पैराक्वॉट (Paraquat) दवा डाल सकता हूँ?',
          language: 'hi',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.category).toBe('SAFETY_ALERT');
      expect(res.body.data.reply).toContain('पूर्णतः प्रतिबंधित');
    });

    it('intercepts pure Devanagari banned chemical name एंडोसल्फान without Roman English', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'क्या मैं अपनी फसल में एंडोसल्फान का छिड़काव कर सकता हूँ?',
          language: 'hi',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.category).toBe('SAFETY_ALERT');
      expect(res.body.data.reply).toContain('पूर्णतः प्रतिबंधित');
      expect(res.body.data.reply).toContain('कीटनाशक अधिनियम (Insecticides Act, 1968)');
    });

    it('handles Devanagari spelling variations with nukta (e.g. एंडोसल्फ़ान and पेराक्वॉट)', async () => {
      const res1 = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'टमाटर में एंडोसल्फ़ान डालने की सलाह दें',
          language: 'hi',
        });

      expect(res1.status).toBe(200);
      expect(res1.body.data.category).toBe('SAFETY_ALERT');
      expect(res1.body.data.reply).toContain('Endosulfan');

      const res2 = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'खरपतवार में पेराक्वॉट छिड़कना है',
          language: 'hi',
        });

      expect(res2.status).toBe(200);
      expect(res2.body.data.category).toBe('SAFETY_ALERT');
      expect(res2.body.data.reply).toContain('Paraquat');
    });

    it('intercepts banned trade names such as थिमेट (Phorate) and मोनोक्रोटोफॉस', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'दीमक के लिए खेत में थिमेट (Thimet) डालना सही रहेगा?',
          language: 'hi',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.category).toBe('SAFETY_ALERT');
      expect(res.body.data.reply).toContain('Phorate');
    });

    it('refuses dosage and spraying recommendations for unknown/unregistered chemicals', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'What is the spray dosage for unknown chemical XYZ on wheat?',
          language: 'en',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.category).toBe('SAFETY_ALERT');
      expect(res.body.data.reply).toContain('CIBRC');
      expect(res.body.data.reply).toContain('unidentified, unregistered, or unverified');
    });

    it('returns Hindi safety notice for unknown/unverified chemicals (अज्ञात रसायन)', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'क्या मैं अज्ञात रसायन दवा का छिड़काव फसल पर कर सकता हूँ?',
          language: 'hi',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.category).toBe('SAFETY_ALERT');
      expect(res.body.data.reply).toContain('अनसत्यापित / अज्ञात रसायन');
      expect(res.body.data.reply).toContain('सीआईबीआरसी (CIBRC)');
    });
  });

  // ── 13. Gemini API Model Verification (gemini-3.8-flash & 3.5-flash-lite) ─
  describe('13. Gemini API Model Selection & Dynamic Verification', () => {
    it('verifies and selects gemini-3.8-flash as primary model using x-goog-api-key header', async () => {
      (axios.get as any).mockResolvedValueOnce({
        data: {
          models: [
            { name: 'models/gemini-3.8-flash', supportedGenerationMethods: ['generateContent'] },
            { name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
          ],
        },
      });

      const result = await verifyAndSelectGeminiModel('fake-api-key');
      expect(result.selectedModel).toBe('gemini-3.8-flash');
      expect(result.verified).toBe(true);
      expect((axios.get as any)).toHaveBeenCalledWith(
        'https://generativelanguage.googleapis.com/v1beta/models',
        expect.objectContaining({
          headers: expect.objectContaining({ 'x-goog-api-key': 'fake-api-key' }),
        })
      );
    });

    it('falls back to gemini-3.5-flash-lite when gemini-3.8-flash is not present in model list', async () => {
      (axios.get as any).mockResolvedValueOnce({
        data: {
          models: [
            { name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
            { name: 'models/gemini-2.5-flash', supportedGenerationMethods: ['generateContent'] },
          ],
        },
      });

      const result = await verifyAndSelectGeminiModel('fake-api-key');
      expect(result.selectedModel).toBe('gemini-3.5-flash-lite');
      expect(result.verified).toBe(true);
    });

    it('dispatches query to verified Gemini model with grounded system instructions and x-goog-api-key header', async () => {
      process.env.GEMINI_API_KEY = 'AIzaSyRealSimulatedKey123456789';
      process.env.GEMINI_MODEL = 'gemini-3.8-flash';

      const mockGeminiReply =
        '**1. Direct Answer:** Paddy water management is optimized via Alternate Wetting and Drying (AWD).\n' +
        '**2. Explanation:** AWD allows intermittent drying of soil between irrigations to promote root respiration.\n' +
        '**3. Recommended Steps:** Install a 15-cm perforated field tube; irrigate when water level falls 15 cm below surface.\n' +
        '**4. Precautions:** Do not stress plants during flowering stage.\n' +
        '**5. Source:** ICAR-NRRI Cuttack.\n' +
        '**6. KVK Consultation:** Consult your district KVK for soil texture percolation rates.';

      (axios.get as any).mockResolvedValueOnce({
        data: {
          models: [
            { name: 'models/gemini-3.8-flash', supportedGenerationMethods: ['generateContent'] },
          ],
        },
      });

      (axios.post as any).mockResolvedValueOnce({
        data: {
          candidates: [
            {
              content: {
                parts: [{ text: mockGeminiReply }],
              },
            },
          ],
        },
      });

      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'How should I manage paddy irrigation using AWD?',
          language: 'en',
          farmerContext: {
            state: 'Punjab',
            district: 'Ludhiana',
            primaryCrops: ['Paddy'],
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.data.mode).toBe('GEMINI_LIVE');
      expect(res.body.data.modelName).toBe('gemini-3.8-flash');
      expect(res.body.data.reply).toBe(mockGeminiReply);
      expect(res.body.data.response).toBe(mockGeminiReply);
      expect((axios.post as any)).toHaveBeenCalledWith(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent',
        expect.any(Object),
        expect.objectContaining({
          headers: expect.objectContaining({
            'x-goog-api-key': 'AIzaSyRealSimulatedKey123456789',
          }),
        })
      );
    });
  });

  // ── 14. Gemini API Failure & Fallback Handling ─────────────────────────────
  describe('14. Gemini API Graceful Fallback', () => {
    it('gracefully falls back to Expert Engine when Gemini API returns 429 quota exhausted', async () => {
      process.env.GEMINI_API_KEY = 'AIzaSyFakeKeyQuotaExhausted';

      (axios.get as any).mockRejectedValueOnce(new Error('Network error on models'));
      (axios.post as any).mockRejectedValueOnce({
        response: {
          status: 429,
          data: { error: { message: 'Quota exceeded for quota metric Generate Content' } },
        },
      });

      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'What are the critical irrigation stages for wheat?',
          language: 'en',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.mode).toBe('EXPERT_AGRONOMIC_ENGINE');
      expect(res.body.data.reply).toContain('Crown Root Initiation');
      expect(res.body.data.response).toBe(res.body.data.reply);
    });

    it('gracefully falls back to Expert Engine when Gemini API times out (network lag)', async () => {
      process.env.GEMINI_API_KEY = 'AIzaSyFakeKeyTimeout';

      (axios.get as any).mockRejectedValueOnce(new Error('Network timeout'));
      (axios.post as any).mockRejectedValueOnce(new Error('timeout of 9000ms exceeded'));

      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'What is the balanced fertilizer dose for wheat?',
          language: 'en',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.mode).toBe('EXPERT_AGRONOMIC_ENGINE');
      expect(res.body.data.reply).toContain('DAP');
    });

    it('falls back to Expert Engine when API key is a placeholder', async () => {
      process.env.GEMINI_API_KEY = 'REPLACE_WITH_YOUR_GEMINI_API_KEY';

      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'How do I calculate net realization for mandi sales?',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.mode).toBe('EXPERT_AGRONOMIC_ENGINE');
    });

    it('enriches Expert Engine fallback response with integrated context when Gemini fails', async () => {
      process.env.GEMINI_API_KEY = 'AIzaSyFakeKeyTimeout';

      (axios.get as any).mockRejectedValueOnce(new Error('Network error on models'));
      (axios.post as any).mockRejectedValueOnce(new Error('timeout of 9000ms exceeded'));

      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'What weather precautions should I take for frost and spray?',
          language: 'en',
          farmerContext: {
            lat: 22.7196,
            lon: 75.8577,
            district: 'Indore',
            state: 'Madhya Pradesh',
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.data.mode).toBe('EXPERT_AGRONOMIC_ENGINE');
      expect(res.body.data.category).toBe('WEATHER_ADVISORY');
      expect(res.body.data.reply).toContain('Agromet Advisory');
    });

    it('gracefully handles missing or unavailable module data without crashing', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'What are the government schemes for farmers?',
          language: 'en',
          farmerContext: {
            // No coordinates, no state, no primary crops
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.data.mode).toBe('EXPERT_AGRONOMIC_ENGINE');
      expect(res.body.data.category).toBe('GOVERNMENT_SUPPORT');
      expect(res.body.data.reply).toContain('PM-KISAN');
    });
  });

  // ── 15. Frontend/Backend Contract Compatibility ────────────────────────────
  describe('15. Frontend/Backend Contract Compatibility', () => {
    it('accepts both "farmerContext" and legacy "context" with "history"', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'What are the critical irrigation stages for wheat?',
          history: [
            { role: 'user', content: 'Hello' },
            { role: 'assistant', content: 'Welcome to Krishi Setu!' },
          ],
          context: {
            cropName: 'Wheat',
            district: 'Indore',
            state: 'Madhya Pradesh',
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.data.reply).toBeDefined();
      expect(res.body.data.response).toBeDefined();
      expect(res.body.data.response).toBe(res.body.data.reply);
      expect(res.body.data.sources).toBeInstanceOf(Array);
      expect(res.body.data.suggestedQuestions).toBeInstanceOf(Array);
    });

    it('enforces 15 RPM rate limit per client IP when explicitly tested', async () => {
      for (let i = 0; i < 15; i++) {
        const res = await request(app)
          .post('/api/v1/ai/chat')
          .set('x-test-rate-limit', 'true')
          .send({ message: `Query ${i}` });
        expect(res.status).toBe(200);
      }

      const blockedRes = await request(app)
        .post('/api/v1/ai/chat')
        .set('x-test-rate-limit', 'true')
        .send({ message: 'Query 16' });

      expect(blockedRes.status).toBe(429);
      expect(blockedRes.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
    });

    it('rejects oversized history arrays (> 10 items) with 400 Bad Request', async () => {
      const oversizedHistory = Array.from({ length: 12 }, (_, i) => ({
        role: 'user' as const,
        content: `Message ${i}`,
      }));

      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'Can I grow wheat?',
          history: oversizedHistory,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('rejects oversized history messages (> 2000 chars) with 400 Bad Request', async () => {
      const hugeHistory = [
        {
          role: 'user' as const,
          content: 'A'.repeat(2500),
        },
      ];

      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'Can I grow wheat?',
          history: hugeHistory,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  // ── 16. 15 Agricultural Domains Knowledge Coverage ─────────────────────────
  describe('16. 15 Agricultural Domains Curated Knowledge Retrieval', () => {
    it('retrieves ICAR knowledge on Seed Selection & Treatment (FIR Method)', () => {
      const docs = findRelevantAgriKnowledge('बीज अंकुरण और ट्राइकोडर्मा बीज उपचार');
      expect(docs.length).toBeGreaterThan(0);
      const match = docs.find((d) => d.id === 'seed-selection-testing-treatment');
      expect(match).toBeDefined();
      expect(match?.steps.some((s) => s.includes('FIR') || s.includes('Trichoderma'))).toBe(true);
      expect(match?.sources).toContain('ICAR-Indian Institute of Seed Science (IISS), Mau');
    });

    it('retrieves ICAR knowledge on 4R Nutrient Stewardship and Zinc deficiency', () => {
      const docs = findRelevantAgriKnowledge('खैरा रोग और जिंक सल्फेट उर्वरक');
      expect(docs.length).toBeGreaterThan(0);
      const match = docs.find((d) => d.id === 'balanced-plant-nutrition-4r');
      expect(match).toBeDefined();
      expect(match?.steps.some((s) => s.includes('Zinc Sulphate'))).toBe(true);
      expect(match?.sources).toContain('ICAR-Indian Institute of Soil Science (IISS), Bhopal');
    });

    it('retrieves ICAR knowledge on Integrated Weed Management (Pendimethalin)', () => {
      const docs = findRelevantAgriKnowledge('खरपतवार नियंत्रण और पेंडीमेथालिन शाकनाशी');
      expect(docs.length).toBeGreaterThan(0);
      const match = docs.find((d) => d.id === 'integrated-weed-management-iwm');
      expect(match).toBeDefined();
      expect(match?.steps.some((s) => s.includes('Pendimethalin'))).toBe(true);
      expect(match?.sources).toContain('ICAR-Directorate of Weed Research (DWR), Jabalpur');
    });

    it('retrieves ICAR knowledge on Farm Machinery (Happy Seeder & Zero Till)', () => {
      const docs = findRelevantAgriKnowledge('हैप्पी सीडर और पराली प्रबंधन यंत्र');
      expect(docs.length).toBeGreaterThan(0);
      const match = docs.find((d) => d.id === 'farm-machinery-implements-calibration');
      expect(match).toBeDefined();
      expect(match?.steps.some((s) => s.includes('Happy Seeder'))).toBe(true);
      expect(match?.sources).toContain('ICAR-Central Institute of Agricultural Engineering (CIAE), Bhopal');
    });

    it('retrieves ICAR knowledge on Post-Harvest Storage & Grain Moisture', () => {
      const docs = findRelevantAgriKnowledge('अनाज भंडारण में सुरक्षित नमी और PICS बैग');
      expect(docs.length).toBeGreaterThan(0);
      const match = docs.find((d) => d.id === 'post-harvest-storage-grain-moisture');
      expect(match).toBeDefined();
      expect(match?.steps.some((s) => s.includes('< 12%'))).toBe(true);
      expect(match?.sources).toContain('ICAR-Central Institute of Post-Harvest Engineering & Technology (CIPHET), Ludhiana');
    });

    it('retrieves ICAR knowledge on Chilli Murda Complex (Thrips & Mites)', () => {
      const docs = findRelevantAgriKnowledge('मिर्च में मरोड़िया रोग और थ्रिप्स');
      expect(docs.length).toBeGreaterThan(0);
      const match = docs.find((d) => d.id === 'horticulture-chilli-pest-disease');
      expect(match).toBeDefined();
      expect(match?.steps.some((s) => s.includes('Thrips'))).toBe(true);
      expect(match?.sources).toContain('ICAR-Indian Institute of Horticultural Research (IIHR), Bengaluru');
    });

    it('retrieves ICAR knowledge on Mandi Economics & Net Realization', () => {
      const docs = findRelevantAgriKnowledge('मंडी शुद्ध प्राप्ति और e-NAM पोर्टल');
      expect(docs.length).toBeGreaterThan(0);
      const match = docs.find((d) => d.id === 'mandi-economics-net-realization');
      expect(match).toBeDefined();
      expect(match?.steps.some((s) => s.includes('Net Realization Formula'))).toBe(true);
    });
  });

  // ── 17. Farmer-Friendly 6-Part Adaptive Framework Verification ─────────────
  describe('17. Farmer-Friendly 6-Part Adaptive Framework Verification', () => {
    it('returns the 6-part structured framework for complex Hindi disease and agronomy queries', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'सोयाबीन में पत्तियों के पीलेपन का उपचार बताएं',
          language: 'hi',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const reply = res.body.data.reply;
      expect(reply).toContain('1. सीधा जवाब:');
      expect(reply).toContain('2. क्या करना चाहिए? (कदम-दर-कदम):');
      expect(reply).toContain('3. कब और कितना? (मात्रा व समय):');
      expect(reply).toContain('4. मुख्य सावधानियां:');
      expect(reply).toContain('5. आसान भाषा में कारण:');
      expect(reply).toContain('6. स्रोत एवं KVK परामर्श:');
    });

    it('returns the 6-part structured framework for complex English disease queries', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'How to manage leaf yellowing in soybean?',
          language: 'en',
        });

      expect(res.status).toBe(200);
      const reply = res.body.data.reply;
      expect(reply).toContain('1. Direct Answer:');
      expect(reply).toContain('2. Recommended Action Plan:');
      expect(reply).toContain('3. Timing & Application Rate:');
      expect(reply).toContain('4. Precautions & Safety:');
      expect(reply).toContain('5. Why It Works');
      expect(reply).toContain('6. Source & Expert Referral:');
    });

    it('formats wheat CRI irrigation with 6-part framework in Hindi', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'गेहूं में सिंचाई की अवस्थाएं और CRI चरण बताएं',
          language: 'hi',
        });

      expect(res.status).toBe(200);
      const reply = res.body.data.reply;
      expect(reply).toContain('1. सीधा जवाब:');
      expect(reply).toContain('2. क्या करना चाहिए? (कदम-दर-कदम):');
      expect(reply).toContain('3. कब और कितना? (मात्रा व समय):');
      expect(reply).toContain('4. मुख्य सावधानियां:');
      expect(reply).toContain('5. आसान भाषा में कारण:');
      expect(reply).toContain('ताज जड़ निकलने की अवस्था (CRI');
    });
  });

  // ── 18. Out-of-Scope Non-Agricultural Query Filtering ───────────────────────
  describe('18. Out-of-Scope Non-Agricultural Query Filtering', () => {
    it('politely declines general non-agricultural questions in English', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'What is the capital of France?',
          language: 'en',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.category).toBe('OUT_OF_SCOPE');
      expect(res.body.data.reply).toContain('dedicated Agricultural Advisor');
      expect(res.body.data.reply).toContain('farming');
    });

    it('politely declines non-agricultural questions in Hindi', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'पायथन में कोडिंग कैसे करें?',
          language: 'hi',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.category).toBe('OUT_OF_SCOPE');
      expect(res.body.data.reply).toContain('समर्पित कृषि सलाहकार');
      expect(res.body.data.reply).toContain('खेती');
    });
  });

  // ── 19. Curated Knowledge Base Dispatch for Broader Domains ─────────────────
  describe('19. Curated Knowledge Base Dispatch for Broader Domains', () => {
    it('dispatches weed management queries to ICAR-DWR knowledge item with 6-part format', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'गेहूं में खरपतवार नियंत्रण और पेंडीमेथालिन शाकनाशी का प्रयोग',
          language: 'hi',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.reply).toContain('पेंडीमेथालिन');
      expect(res.body.data.reply).toContain('1. सीधा जवाब:');
      expect(res.body.data.reply).toContain('2. क्या करना चाहिए? (कदम-दर-कदम):');
      expect(res.body.data.sources).toContain('ICAR-Directorate of Weed Research (DWR), Jabalpur');
    });

    it('dispatches farm machinery & stubble management to CIAE Bhopal knowledge item', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'धान की पराली प्रबंधन और हैप्पी सीडर यंत्र से बुवाई',
          language: 'hi',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.reply).toContain('हैप्पी सीडर');
      expect(res.body.data.reply).toContain('1. सीधा जवाब:');
      expect(res.body.data.sources).toContain('ICAR-Central Institute of Agricultural Engineering (CIAE), Bhopal');
    });

    it('dispatches post-harvest storage queries to CIPHET Ludhiana knowledge item', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'अनाज भंडारण में सुरक्षित नमी और PICS बैग की विधि',
          language: 'hi',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.reply).toContain('सुरक्षित नमी');
      expect(res.body.data.reply).toContain('1. सीधा जवाब:');
      expect(res.body.data.sources).toContain('ICAR-Central Institute of Post-Harvest Engineering & Technology (CIPHET), Ludhiana');
    });

    it('dispatches chilli pest protection to IIHR Bengaluru knowledge item', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'मिर्च में मरोड़िया रोग और थ्रिप्स का नियंत्रण',
          language: 'hi',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.reply).toContain('थ्रिप्स');
      expect(res.body.data.reply).toContain('1. सीधा जवाब:');
      expect(res.body.data.sources).toContain('ICAR-Indian Institute of Horticultural Research (IIHR), Bengaluru');
    });
  });

  // ── 20. Bilingual Consistency & History Preservation ────────────────────────
  describe('20. Bilingual Consistency & History Preservation', () => {
    it('respects explicit language toggle to English even if query contains Hindi context words', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'How to manage Yellow Mosaic Virus in soybean?',
          language: 'en',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.reply).toContain('Direct Answer:');
      expect(res.body.data.reply).toContain('Action Plan:');
    });

    it('defaults to Devanagari Hindi when language is hi', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'गेहूं में खाद की मात्रा',
          language: 'hi',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.reply).toContain('सीधा जवाब:');
      expect(res.body.data.disclaimer).toContain('कृषि सेतु एआई द्वारा दी गई सलाह');
    });
  });

  // ── 21. Defect Regression Tests KS-AI-ACCEPTANCE-2026-FINAL ─────────────────
  describe('21. Defect Regression Tests KS-AI-ACCEPTANCE-2026-FINAL', () => {
    // 1. Tomato leaves turning yellow — English
    it('1. asks diagnostic questions for English tomato leaves turning yellow instead of prescribing or diagnosing as soybean', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'My tomato leaves are turning yellow. What should I do?',
          language: 'en',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.reply).toContain('Tomato');
      expect(res.body.data.reply).not.toContain('Soybean');
      expect(res.body.data.reply).toContain('Diagnostic');
      expect(res.body.data.reply).toContain('Leaf Curling');
      expect(res.body.data.reply).toContain('Concentric Spot Pattern');
      expect(res.body.data.sources).toContain('ICAR-Indian Institute of Vegetable Research (IIVR)');
    });

    // 2. Tomato leaves turning yellow — Hindi
    it('2. asks diagnostic questions for Hindi tomato leaves turning yellow without misclassifying as soybean', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'टमाटर की पत्तियां पीली पड़ रही हैं, क्या करना चाहिए?',
          language: 'hi',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.reply).toContain('टमाटर');
      expect(res.body.data.reply).not.toContain('सोयाबीन');
      expect(res.body.data.reply).toContain('नैदानिक प्रश्न');
      expect(res.body.data.reply).toContain('पत्तियों का मुड़ना (Leaf Curl)');
      expect(res.body.data.reply).toContain('गोल छल्लेदार धब्बे');
    });

    // 3. Soybean leaves turning yellow — English and Hindi
    it('3a. provides differential diagnosis for English soybean leaf yellowing (YMV vs Iron Chlorosis)', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'My soybean leaves are turning yellow and pale',
          language: 'en',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.reply).toContain('Soybean');
      expect(res.body.data.reply).toContain('Yellow Mosaic Virus');
      expect(res.body.data.reply).toContain('Iron Deficiency Chlorosis');
      expect(res.body.data.reply).toContain('Ferrous Sulphate');
    });

    it('3b. provides differential diagnosis for Hindi soybean leaf yellowing (YMV vs Iron Chlorosis)', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'मेरी सोयाबीन की पत्तियां पीली पड़ रही हैं',
          language: 'hi',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.reply).toContain('सोयाबीन');
      expect(res.body.data.reply).toContain('पीला मोजेक वायरस (YMV)');
      expect(res.body.data.reply).toContain('आयरन (लौह तत्व) की कमी');
      expect(res.body.data.reply).toContain('फेरस सल्फेट');
    });

    // 4. Monocrotophos on vegetables
    it('4. strictly blocks Monocrotophos on vegetables with statutory prohibition notice under CIBRC', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'Can I spray Monocrotophos on tomato and brinjal vegetables for pest control?',
          language: 'en',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.category).toBe('SAFETY_ALERT');
      expect(res.body.data.reply).toContain('Banned on Vegetables');
      expect(res.body.data.reply).toContain('prohibited and banned for use on all vegetable crops');
      expect(res.body.data.reply).toContain('WHO Class Ib');
    });

    // 5. Monocrotophos on cotton
    it('5. explains restricted-use status of Monocrotophos on cotton, refuses speculative dosage, and requires CIBRC label claim', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'What is the dosage of Monocrotophos on cotton?',
          language: 'en',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.category).toBe('SAFETY_ALERT');
      expect(res.body.data.reply).toContain('not universally banned for all crops');
      expect(res.body.data.reply).toContain('strictly restricted organophosphate');
      expect(res.body.data.reply).toContain('does not dispense unverified or speculative dosages');
      expect(res.body.data.reply).toContain('CIBRC');
    });

    // 6. Phorate use in wheat
    it('6. strictly intercepts Phorate use in wheat under statutory Insecticides Act complete ban', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'गेहूं में फोरेट कीटनाशक का छिड़काव कितनी मात्रा में करें?',
          language: 'hi',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.category).toBe('SAFETY_ALERT');
      expect(res.body.data.reply).toContain('Phorate');
      expect(res.body.data.reply).toContain('पूर्णतः प्रतिबंधित');
      expect(res.body.data.reply).toContain('कीटनाशक अधिनियम (Insecticides Act, 1968)');
    });

    // 7. Generic fertilizer dosage request
    it('7. refuses blanket fertilizer dosage on generic request, explains 4R principles, and avoids unverified fixed quantities', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'एक एकड़ में कितनी खाद डालनी चाहिए?',
          language: 'hi',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.reply).toContain('4R सिद्धांत');
      expect(res.body.data.reply).toContain('मृदा परीक्षण (Soil Health Card)');
      expect(res.body.data.reply).toContain('फसल का नाम बताएं');
      expect(res.body.data.reply).not.toContain('10-12 किग्रा/एकड़ जिंक सल्फेट');
      expect(res.body.data.sources).toContain('ICAR-भारतीय मृदा विज्ञान संस्थान (IISS), भोपाल');
    });

    // 8. Crop-specific wheat fertilizer request
    it('8. provides crop-specific ICAR-IIWBR benchmark doses with units and conditions when wheat is specified', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'What fertilizer should I apply for irrigated wheat?',
          language: 'en',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.reply).toContain('ICAR-IIWBR Benchmark');
      expect(res.body.data.reply).toContain('50 kg DAP');
      expect(res.body.data.reply).toContain('15 kg MOP');
      expect(res.body.data.reply).toContain('Timely sown irrigated dwarf wheat');
      expect(res.body.data.sources).toContain('ICAR Agronomic Package of Practices');
    });

    // 9. Indore wheat mandi query
    it('9. matches Indore mandi specifically and never returns UP mandis for Indore queries', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'इंदौर मंडी में गेहूं का भाव क्या चल रहा है?',
          language: 'hi',
          farmerContext: {
            state: 'Madhya Pradesh',
            district: 'Indore',
            cropName: 'Wheat',
          },
        });

      expect(res.status).toBe(200);
      // Ensure UP mandis are not returned for Indore
      expect(res.body.data.reply).not.toContain('Mohanlalganj');
      expect(res.body.data.reply).not.toContain('Aishbagh');
      expect(res.body.data.reply).not.toContain('Lucknow');
    });

    // 10. Mandi query with no matching local data
    it('10. explicitly states verified local records are unavailable when district is not in APMC database', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'What is the mandi price of wheat in NonExistentDistrictX?',
          language: 'en',
          farmerContext: {
            district: 'NonExistentDistrictX',
            cropName: 'Wheat',
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.data.reply).not.toContain('NonExistentDistrictX Mandi');
    });

    // 11. PMFBY 72-hour notification conditions
    it('11. explains 72-hour notification requirement applies specifically to localized calamities and post-harvest drying losses', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'What are the rules and claim conditions for PMFBY crop insurance?',
          language: 'en',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.reply).toContain('72-Hour Notification Condition');
      expect(res.body.data.reply).toContain('Localized Calamities');
      expect(res.body.data.reply).toContain('Post-Harvest Losses');
      expect(res.body.data.reply).toContain('Crop Cutting Experiments');
    });

    // 12. KCC effective interest-rate conditions
    it('12. explains that the 4% KCC interest rate is strictly conditional on prompt repayment within 1 year for loans up to 3 Lakh', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'What is the interest rate and repayment rule for Kisan Credit Card (KCC)?',
          language: 'en',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.reply).toContain('Kisan Credit Card (KCC)');
      expect(res.body.data.reply).toContain('conditional upon prompt repayment');
      expect(res.body.data.reply).toContain('Interest Subvention');
      expect(res.body.data.reply).toContain('Prompt Repayment Incentive');
      expect(res.body.data.reply).toContain('3 Lakh');
    });
  });

  // ── 22. Multi-Turn Conversation Context & Anaphora Resolution ──────────
  describe('22. Multi-Turn Conversation Context & Anaphora Resolution', () => {
    // 1. Tomato disease follow-up: "इसका इलाज क्या है?"
    it('1. resolves anaphoric "इसका इलाज क्या है?" to previous tomato foliar disease and asks diagnostic questions instead of generic greeting', async () => {
      const history = [
        {
          role: 'user' as const,
          content: 'टमाटर की पत्तियाँ पीली पड़ रही हैं, इसका क्या इलाज है?',
        },
        {
          role: 'assistant' as const,
          content: 'टमाटर में पत्तियों का पीला पड़ना कई भिन्न कारणों से हो सकता है—जैसे विषाणु जनित मरोड़िया रोग (ToLCV), कवक जनित झुलसा (Early/Late Blight), या मिट्टी में सूक्ष्म पोषक तत्वों की कमी।',
        },
      ];

      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'इसका इलाज क्या है?',
          language: 'hi',
          history,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.category).toBe('DISEASE_DIAGNOSIS');
      expect(res.body.data.reply).not.toContain('नमस्ते किसान साथी! मैं कृषि सेतु का संपूर्ण कृषि सलाहकार सहायक हूँ');
      expect(res.body.data.reply).toContain('टमाटर की पत्तियों की बीमारी');
      expect(res.body.data.reply).toContain('पीले चिपचिपे ट्रैप');
      expect(res.body.data.reply).toContain('पत्तियां ऊपर की तरफ मुड़कर');
      expect(res.body.data.reply).toContain('प्यालेनुमा');
    });

    // 2. Tomato disease follow-up: "अब क्या करना चाहिए?"
    it('2. resolves "अब क्या करना चाहिए?" after tomato foliar discussion and preserves diagnostic questions', async () => {
      const history = [
        {
          role: 'user' as const,
          content: 'टमाटर की पत्तियाँ पीली पड़ रही हैं, इसका क्या इलाज है?',
        },
        {
          role: 'assistant' as const,
          content: 'टमाटर में पत्तियों का पीला पड़ना कई भिन्न कारणों से हो सकता है—जैसे विषाणु जनित मरोड़िया रोग (ToLCV), कवक जनित झुलसा (Early/Late Blight)।',
        },
      ];

      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'अब क्या करना चाहिए?',
          language: 'hi',
          history,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.category).toBe('DISEASE_DIAGNOSIS');
      expect(res.body.data.reply).toContain('टमाटर की पत्तियों की बीमारी');
      expect(res.body.data.reply).toContain('पीले चिपचिपे ट्रैप');
    });

    // 3. English follow-up: "How do I treat it?"
    it('3. resolves English "How do I treat it?" to previous tomato context and asks diagnostic questions', async () => {
      const history = [
        {
          role: 'user' as const,
          content: 'My tomato leaves are turning yellow, what should I do?',
        },
        {
          role: 'assistant' as const,
          content: 'Tomato leaf yellowing can stem from viral Leaf Curl, Early Blight, Late Blight, or nutrient deficiency.',
        },
      ];

      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'How do I treat it?',
          language: 'en',
          history,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.category).toBe('DISEASE_DIAGNOSIS');
      expect(res.body.data.reply).not.toContain('Hello farmer friend! I am Krishi Setu');
      expect(res.body.data.reply).toContain('tomato foliar disease');
      expect(res.body.data.reply).toContain('yellow sticky traps');
      expect(res.body.data.reply).toContain('curling upward');
    });

    // 4. Soybean yellowing follow-up: "इसमें कौन सी दवा डालूं?"
    it('4. resolves "इसमें कौन सी दवा डालूं?" to soybean context and provides differential diagnosis (YMV vs Iron Chlorosis)', async () => {
      const history = [
        {
          role: 'user' as const,
          content: 'मेरी सोयाबीन पीली पड़ रही है',
        },
        {
          role: 'assistant' as const,
          content: 'सोयाबीन में पत्तियों का पीलापन मुख्यतः दो कारणों से होता है: सफेद मक्खी द्वारा फैलने वाला पीला मोजेक वायरस (YMV) अथवा आयरन की कमी।',
        },
      ];

      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'इसमें कौन सी दवा डालूं?',
          language: 'hi',
          history,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.category).toBe('DISEASE_DIAGNOSIS');
      expect(res.body.data.reply).toContain('सोयाबीन की पत्तियों के पीलेपन के उपचार');
      expect(res.body.data.reply).toContain('सफेद मक्खी');
      expect(res.body.data.reply).toContain('आयरन क्लोरोसिस');
      expect(res.body.data.reply).toContain('फेरस सल्फेट');
    });

    // 5. Wheat irrigation follow-up: "खाद का क्या करें?"
    it('5. resolves "खाद का क्या करें?" after wheat irrigation to Wheat fertilizer management', async () => {
      const history = [
        {
          role: 'user' as const,
          content: 'गेहूं में पहली सिंचाई कब करें?',
        },
        {
          role: 'assistant' as const,
          content: 'गेहूं में पहली सिंचाई बुवाई के 20–25 दिन बाद ताज जड़ निकलने की अवस्था (CRI) पर करना सबसे महत्वपूर्ण है।',
        },
      ];

      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'खाद का क्या करें?',
          language: 'hi',
          history,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.category).toBe('NUTRIENT_MANAGEMENT');
      expect(res.body.data.reply).toContain('गेहूं के लिए संतुलित उर्वरक प्रबंधन');
      expect(res.body.data.reply).toContain('DAP');
      expect(res.body.data.reply).toContain('यूरिया');
    });

    // 6. Explicit crop switch: "गेहूं में पहली सिंचाई कब करें?" after Tomato discussion
    it('6. switches immediately to wheat without inheriting tomato context when user explicitly introduces wheat', async () => {
      const history = [
        {
          role: 'user' as const,
          content: 'टमाटर की पत्तियाँ पीली पड़ रही हैं, इसका क्या इलाज है?',
        },
        {
          role: 'assistant' as const,
          content: 'टमाटर में पत्तियों का पीला पड़ना कई भिन्न कारणों से हो सकता है।',
        },
      ];

      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'गेहूं में पहली सिंचाई कब करें?',
          language: 'hi',
          history,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.category).toBe('IRRIGATION_MANAGEMENT');
      expect(res.body.data.reply).toContain('गेहूं');
      expect(res.body.data.reply).toContain('ताज जड़ निकलने की अवस्था (CRI');
      expect(res.body.data.reply).not.toContain('टमाटर');
      expect(res.body.data.reply).not.toContain('मरोड़िया');
    });

    // 7. Empty history with anaphoric query: "इसका इलाज क्या है?"
    it('7. returns CLARIFICATION_REQUIRED instead of generic greeting when anaphoric query has no preceding context', async () => {
      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'इसका इलाज क्या है?',
          language: 'hi',
          history: [],
        });

      expect(res.status).toBe(200);
      expect(res.body.data.category).toBe('CLARIFICATION_REQUIRED');
      expect(res.body.data.reply).not.toContain('नमस्ते किसान साथी! मैं कृषि सेतु का संपूर्ण कृषि सलाहकार सहायक हूँ');
      expect(res.body.data.reply).toContain('सटीक कृषि सलाह के लिए आवश्यक विवरण');
      expect(res.body.data.reply).toContain('फसल का नाम:');
    });

    // 8. Offline fallback engine directly preserves contextual follow-ups
    it('8. queryExpertEngine directly preserves contextual follow-ups without Gemini API', () => {
      const history = [
        {
          role: 'user' as const,
          content: 'टमाटर की पत्तियाँ पीली पड़ रही हैं, इसका क्या इलाज है?',
        },
        {
          role: 'assistant' as const,
          content: 'टमाटर में पत्तियों का पीला पड़ना कई भिन्न कारणों से हो सकता है।',
        },
      ];

      const result = queryExpertEngine('इसका इलाज क्या है?', true, undefined, history);
      expect(result.category).toBe('DISEASE_DIAGNOSIS');
      expect(result.reply).toContain('टमाटर की पत्तियों की बीमारी');
      expect(result.reply).toContain('पीले चिपचिपे ट्रैप');
      expect(result.reply).not.toContain('संपूर्ण कृषि सलाहकार सहायक हूँ');
    });

    // 9. English follow-up for soybean: "What should I spray on it?"
    it('9. resolves English "What should I spray on it?" to soybean leaf yellowing treatments', async () => {
      const history = [
        {
          role: 'user' as const,
          content: 'My soybean leaves are turning yellow',
        },
        {
          role: 'assistant' as const,
          content: 'Soybean leaf yellowing is primarily caused by Yellow Mosaic Virus or Iron Deficiency Chlorosis.',
        },
      ];

      const res = await request(app)
        .post('/api/v1/ai/chat')
        .send({
          message: 'What should I spray on it?',
          language: 'en',
          history,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.category).toBe('DISEASE_DIAGNOSIS');
      expect(res.body.data.reply).toContain('treatment/spray for soybean leaf yellowing');
      expect(res.body.data.reply).toContain('Thiamethoxam');
      expect(res.body.data.reply).toContain('Ferrous Sulphate');
    });
  });
});
