/**
 * Krishi Yantra Middleware — Rate Limiter & Provider Profile Resolution
 *
 * Yeh file Yantra routes ke liye rate limiting aur provider access guards provide karti hai:
 *  - `resolveProviderProfile`: Authenticated user ka 1:1 `MachineryProvider` profile attach karta hai (onboarding/KYC ke liye)
 *  - `requireVerifiedProvider`: Sirf VERIFIED (non-suspended) providers ko active operations allow karta hai
 */
import { Request, Response, NextFunction } from 'express';
import { MachineryProvider, IMachineryProvider } from '../../models/MachineryProvider';
import { AuthenticationError, AuthorizationError, NotFoundError } from '../../shared/errors';
import { createSlidingWindowRateLimiter, RateLimitError } from '../../shared/rate-limit';

export { RateLimitError };

declare global {
  namespace Express {
    interface Request {
      provider?: IMachineryProvider;
    }
  }
}

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
  enableInTest?: boolean;
}

/**
 * High-risk POST routes (bookings, complaints, provider registration) ke liye lightweight
 * sliding-window rate limiter. `NODE_ENV=test` mein skipped rehta hai jab tak `enableInTest: true` na ho.
 */
export function createYantraRateLimiter(options: RateLimiterOptions) {
  return createSlidingWindowRateLimiter(options);
}

/**
 * Authenticated user ka linked `MachineryProvider` record `req.provider` par attach karta hai.
 * Isme verification zaroori nahi hai — yeh profile dekhne aur KYC upload onboarding routes ke liye use hota hai.
 */
export async function resolveProviderProfile(
  req: Request,
  _res: Response,
  next: NextFunction
) {
  try {
    if (!req.user) {
      throw new AuthenticationError('Authentication required.');
    }
    const provider = await MachineryProvider.findOne({ userId: req.user._id });
    if (!provider) {
      throw new NotFoundError('Machinery provider profile');
    }
    req.provider = provider;
    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Sunishchit karta hai ki authenticated user ek VERIFIED `MachineryProvider` ho.
 * Suspended, rejected, ya pending providers ko listing/operator/booking actions se rokta hai.
 */
export async function requireVerifiedProvider(
  req: Request,
  res: Response,
  next: NextFunction
) {
  await resolveProviderProfile(req, res, (err?: unknown) => {
    if (err) return next(err);
    if (!req.provider) {
      return next(new NotFoundError('Machinery provider profile'));
    }
    if (req.provider.verificationStatus !== 'VERIFIED') {
      return next(
        new AuthorizationError(
          `Provider account is currently ${req.provider.verificationStatus}. Admin verification is required for this operation.`
        )
      );
    }
    return next();
  });
}
