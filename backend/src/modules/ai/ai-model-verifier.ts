/**
 * Krishi Setu — Gemini Model Verifier & Resolver
 *
 * Yeh helper Google Generative Language API ke saath check karta hai ki kaunsa Gemini model
 * configured API key ke saath active aur `generateContent` ke liye available hai.
 * Priority: `GEMINI_MODEL` env -> `gemini-3.8-flash` -> `gemini-3.5-flash-lite` -> stable fallbacks.
 * Model fail hone par AI service offline Expert Agronomic Engine par fallback karti hai.
 */

import axios from 'axios';

export interface ModelVerificationResult {
  selectedModel: string;
  verified: boolean;
  availableModels: string[];
  reason: string;
}

// Verified model ko in-memory cache karein taaki har query par Google models API call na karni pade
let cachedModelResult: {
  result: ModelVerificationResult;
  expiresAt: number;
} | null = null;

const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

export const CANDIDATE_MODELS = [
  'gemini-3.8-flash',      // Primary target model
  'gemini-3.5-flash-lite', // Cost-efficient alternative
  'gemini-2.5-flash',      // Proven stable GA model
  'gemini-2.0-flash',      // Fast secondary GA model
];

/**
 * Configured Gemini API key ke saath available models verify karke sabse best active model chunta hai
 */
export async function verifyAndSelectGeminiModel(
  apiKey: string,
  preferredModel?: string
): Promise<ModelVerificationResult> {
  const now = Date.now();
  if (cachedModelResult && now < cachedModelResult.expiresAt) {
    // Agar koi specific preferred model manga gaya ho aur cache se alag ho toh use check karein
    if (!preferredModel || preferredModel === cachedModelResult.result.selectedModel) {
      return cachedModelResult.result;
    }
  }

  // Agar env var `GEMINI_MODEL` mein koi model set ho toh pehle usko priority dein
  const configured = preferredModel || process.env.GEMINI_MODEL;

  try {
    const response = await axios.get(
      'https://generativelanguage.googleapis.com/v1beta/models',
      {
        headers: {
          'x-goog-api-key': apiKey,
        },
        timeout: 5000,
      }
    );

    const rawModels: Array<{ name?: string; supportedGenerationMethods?: string[] }> =
      response.data?.models || [];

    const availableNames = rawModels
      .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
      .map((m) => (m.name || '').replace(/^models\//, ''));

    // 1. Agar configured model active list mein hai toh wahi chunein
    if (configured && availableNames.includes(configured)) {
      const res: ModelVerificationResult = {
        selectedModel: configured,
        verified: true,
        availableModels: availableNames,
        reason: `Configured model '${configured}' verified and available via Gemini API.`,
      };
      cachedModelResult = { result: res, expiresAt: now + CACHE_TTL_MS };
      return res;
    }

    // 2. Priority order mein candidate models check karein: gemini-3.8-flash -> gemini-3.5-flash-lite -> 2.5-flash -> 2.0-flash
    for (const candidate of CANDIDATE_MODELS) {
      if (availableNames.includes(candidate)) {
        const res: ModelVerificationResult = {
          selectedModel: candidate,
          verified: true,
          availableModels: availableNames,
          reason: `Selected '${candidate}' from available Gemini API models.`,
        };
        cachedModelResult = { result: res, expiresAt: now + CACHE_TTL_MS };
        return res;
      }
    }

    // 3. Koi bhi available model jiske naam mein 'flash' ho uspe fallback karein
    const anyFlash = availableNames.find((name) => name.includes('flash'));
    if (anyFlash) {
      const res: ModelVerificationResult = {
        selectedModel: anyFlash,
        verified: true,
        availableModels: availableNames,
        reason: `Fallback to available flash model '${anyFlash}'.`,
      };
      cachedModelResult = { result: res, expiresAt: now + CACHE_TTL_MS };
      return res;
    }

    // 4. Agar koi flash model na mile toh pehla valid generateContent model chunein
    if (availableNames.length > 0) {
      const res: ModelVerificationResult = {
        selectedModel: availableNames[0],
        verified: true,
        availableModels: availableNames,
        reason: `Selected '${availableNames[0]}' from available Gemini models.`,
      };
      cachedModelResult = { result: res, expiresAt: now + CACHE_TTL_MS };
      return res;
    }
  } catch (err: any) {
    // Agar models list API fail ho (network error, restricted key, ya test mock), toh configured ya default model use karein
    const fallbackModel = configured || CANDIDATE_MODELS[0];
    const res: ModelVerificationResult = {
      selectedModel: fallbackModel,
      verified: false,
      availableModels: [],
      reason: `Could not query models endpoint (${err?.message || 'unknown error'}). Defaulting to '${fallbackModel}'.`,
    };
    return res;
  }

  const defaultModel = configured || CANDIDATE_MODELS[0];
  return {
    selectedModel: defaultModel,
    verified: false,
    availableModels: [],
    reason: `Defaulting to candidate model '${defaultModel}'.`,
  };
}

export function resetModelVerificationCache() {
  cachedModelResult = null;
}
