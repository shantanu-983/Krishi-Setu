/**
 * AI Sahayak Routes — Farmer Query Chat Endpoint
 *
 * Endpoint: `POST /api/v1/ai/chat`
 * Yeh router conversation stateless rakhta hai (request body mein optional `history` array max 10 turns
 * aur `farmerContext` aata hai; MongoDB mein chat history store nahi hoti).
 * Gemini Free Tier protect karne ke liye 15 req/min per-IP sliding rate limiter lagaya gaya hai.
 */
import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { processAgriQuery } from './ai.service';
import { successResponse, errorResponse } from '../../shared/errors';

export const aiRouter = Router();

// In-memory sliding rate limiter: har IP se max 15 requests per minute (Gemini Free Tier bachane ke liye)
interface RateLimitEntry {
  count: number;
  resetAt: number;
}
const rateLimitStore = new Map<string, RateLimitEntry>();
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 15;

export function aiRateLimiter(req: Request, res: Response, next: NextFunction) {
  // Test suites ko rate limit bypass karne ki chhoot (jab tak x-test-rate-limit header true na ho)
  if (process.env.NODE_ENV === 'test' && req.headers['x-test-rate-limit'] !== 'true') {
    return next();
  }

  const ip = req.ip || req.socket.remoteAddress || 'client-ip';
  const now = Date.now();
  const entry = rateLimitStore.get(ip);

  if (!entry || now > entry.resetAt) {
    rateLimitStore.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return next();
  }

  if (entry.count >= MAX_REQUESTS_PER_WINDOW) {
    return errorResponse(
      res,
      429,
      'RATE_LIMIT_EXCEEDED',
      'Too many AI requests. Please wait a moment before sending another query.'
    );
  }

  entry.count += 1;
  return next();
}

export function resetRateLimiter() {
  rateLimitStore.clear();
}

const contextSchema = z.object({
  name: z.string().optional(),
  state: z.string().optional(),
  district: z.string().optional(),
  farmSizeAcres: z.number().optional(),
  primaryCrops: z.array(z.string()).optional(),
  soilType: z.string().optional(),
  cropName: z.string().optional(),
  preferredLanguage: z.string().optional(),
});

const historyItemSchema = z.object({
  role: z.enum(['user', 'assistant', 'model', 'system']),
  content: z.string().trim().min(1, 'History content cannot be empty').max(2000, 'History content is too long (max 2000 chars)'),
});

const chatRequestSchema = z.object({
  message: z.string().trim().min(1, 'Message cannot be empty').max(1000, 'Message is too long (max 1000 chars)'),
  language: z.enum(['en', 'hi']).optional(),
  history: z.array(historyItemSchema).max(10, 'History cannot exceed 10 messages').optional(),
  farmerContext: contextSchema.optional(),
  context: contextSchema.optional(),
});

aiRouter.post('/chat', aiRateLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = chatRequestSchema.parse(req.body);
    const mergedContext = input.farmerContext || input.context;

    if (
      mergedContext &&
      mergedContext.cropName &&
      (!mergedContext.primaryCrops || mergedContext.primaryCrops.length === 0)
    ) {
      mergedContext.primaryCrops = [mergedContext.cropName];
    }

    const lang = (input.language ||
      (mergedContext?.preferredLanguage === 'hi' ? 'hi' : 'en')) as 'en' | 'hi';

    const result = await processAgriQuery(input.message, lang, mergedContext, input.history);
    return successResponse(res, result, 200);
  } catch (err) {
    return next(err);
  }
});

