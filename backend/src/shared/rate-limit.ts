/**
 * ============================================================================
 * FILE: backend/src/shared/rate-limit.ts
 * PURPOSE: API abuse aur brute-force login rokne ke liye in-memory
 *          Sliding-Window Rate Limiter middleware.
 *
 * HOW IT WORKS:
 *   - Har request par timestamps array track hota hai (`keyPrefix:identity`).
 *   - Agar `maxRequests` within `windowMs` paar ho jaye toh HTTP 429
 *     (`RateLimitError` + `Retry-After` header) return hota hai.
 *   - `NODE_ENV=test` mein by default skip hota hai jab tak `enableInTest` ya
 *     `setAuthRateLimitTestOverride(true)` na set ho.
 *
 * COMMUNICATES WITH: `auth.routes.ts`, `ai.routes.ts`, `yantra.middleware.ts`.
 * ============================================================================
 */
import { Request, Response, NextFunction } from 'express';
import { AppError } from './errors';

export class RateLimitError extends AppError {
  constructor(retryAfterSeconds: number) {
    super(
      429,
      'RATE_LIMITED',
      `Too many requests. Please try again in ${retryAfterSeconds} second(s).`,
      { retryAfterSeconds }
    );
    this.name = 'RateLimitError';
  }
}

export interface SlidingWindowRateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
  keyBuilder?: (req: Request) => string;
  enableInTest?: boolean;
  respectTestOverride?: boolean;
}

let testOverrideEnabled = false;

/**
 * Allows targeted security regression tests to exercise rate-limiting middleware
 * during `NODE_ENV=test` without affecting unrelated test suites.
 */
export function setAuthRateLimitTestOverride(enabled: boolean) {
  testOverrideEnabled = enabled;
}

export function createSlidingWindowRateLimiter(options: SlidingWindowRateLimiterOptions) {
  const hits = new Map<string, number[]>();

  const middleware = (req: Request, res: Response, next: NextFunction) => {
    const isTest = process.env.NODE_ENV === 'test';
    const enabledInTest =
      options.enableInTest || (options.respectTestOverride && testOverrideEnabled);

    if (isTest && !enabledInTest) {
      return next();
    }

    const identity = options.keyBuilder
      ? options.keyBuilder(req)
      : req.user?._id
        ? String(req.user._id)
        : req.ip || 'anonymous';
    const key = `${options.keyPrefix}:${identity}`;
    const now = Date.now();
    const windowStart = now - options.windowMs;

    const existing = (hits.get(key) || []).filter((ts) => ts > windowStart);
    if (existing.length >= options.maxRequests) {
      const oldest = existing[0] || now;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
      if (typeof res?.setHeader === 'function') {
        res.setHeader('Retry-After', String(retryAfterSeconds));
      }
      return next(new RateLimitError(retryAfterSeconds));
    }

    existing.push(now);
    hits.set(key, existing);

    if (hits.size > 1000) {
      for (const [k, list] of hits.entries()) {
        if (list.every((ts) => ts <= windowStart)) hits.delete(k);
      }
    }

    return next();
  };

  middleware.clear = () => hits.clear();
  return middleware;
}
