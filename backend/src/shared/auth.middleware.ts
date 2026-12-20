/**
 * ============================================================================
 * FILE: backend/src/shared/auth.middleware.ts
 * PURPOSE: Authentication (kaun login hai) aur Authorization (kisko kis API
 *          ki permission hai) check karne wale Express middlewares.
 *
 * EXPORTS & ROLE IN FLOW:
 *   - `requireAuth`: Header se `Bearer <JWT>` verify karta hai aur DB se active
 *     `User` load karke `req.user` par attach karta hai (missing/expired -> 401).
 *   - `optionalAuth`: Token ho toh user attach karta hai, na ho toh guest allow karta hai.
 *   - `requireAdmin`: Check karta hai ki `req.user.role === 'admin'` ho (403 otherwise).
 *   - `requireAdminJwt`: Interactive admin panels (e.g. Yantra KYC/moderation) ke liye
 *     strict Bearer Admin JWT force karta hai (x-admin-key reject karta hai).
 *   - `requireAdminOrApiKey`: Timing-safe `x-admin-key` ya Admin JWT allow karta hai
 *     server scripts / provisioning / schemes / OGD sync routes ke liye.
 *
 * COMMUNICATES WITH: `models/User.ts`, `config/env.ts`, aur protected module routes.
 * ============================================================================
 */
import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/env';
import { User, IUser } from '../models/User';
import { AuthenticationError, AuthorizationError } from './errors';

export interface AuthJwtPayload {
  userId: string;
  phone: string;
  role: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: IUser;
    }
  }
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AuthenticationError('Authentication required. Missing Bearer token.');
    }

    const token = authHeader.split(' ')[1];
    let payload: AuthJwtPayload;
    try {
      payload = jwt.verify(token, config.JWT_SECRET) as AuthJwtPayload;
    } catch (jwtErr: any) {
      if (jwtErr.name === 'TokenExpiredError') {
        throw new AuthenticationError('Session expired. Please log in again.');
      }
      throw new AuthenticationError('Invalid authentication token.');
    }

    const user = await User.findById(payload.userId);
    if (!user || !user.isActive) {
      throw new AuthenticationError('User account not found or inactive.');
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  if (!req.user || req.user.role !== 'admin') {
    return next(new AuthorizationError('Admin access required for this operation.'));
  }
  return next();
}

/**
 * Enforces Bearer JWT authentication with `user.role === 'admin'`.
 * Rejects `x-admin-key`-only requests (401/403) so interactive admin console actions
 * and sensitive KYC/provider endpoints remain attributable to an authenticated admin user.
 */
export function requireAdminJwt(req: Request, res: Response, next: NextFunction) {
  return requireAuth(req, res, (err?: unknown) => {
    if (err) return next(err);
    return requireAdmin(req, res, next);
  });
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next();
    }

    const token = authHeader.split(' ')[1];
    let payload: AuthJwtPayload;
    try {
      payload = jwt.verify(token, config.JWT_SECRET) as AuthJwtPayload;
    } catch {
      return next();
    }

    const user = await User.findById(payload.userId);
    if (user && user.isActive) {
      req.user = user;
    }

    return next();
  } catch (err) {
    return next(err);
  }
}

export function isValidAdminApiKey(headerValue: string | string[] | undefined): boolean {
  if (!headerValue || Array.isArray(headerValue) || typeof headerValue !== 'string') {
    return false;
  }
  const supplied = headerValue.trim();
  const expected = config.ADMIN_API_KEY;
  if (!supplied || !expected) return false;

  // Hash both values with SHA-256 to fixed 32-byte digests so timingSafeEqual never leaks key length
  const suppliedDigest = crypto.createHash('sha256').update(supplied, 'utf8').digest();
  const expectedDigest = crypto.createHash('sha256').update(expected, 'utf8').digest();
  return crypto.timingSafeEqual(suppliedDigest, expectedDigest);
}

/**
 * Allows either an authenticated admin JWT or a valid `x-admin-key` header.
 * Restricted to explicitly justified machine/provisioning routes (`/auth/admin/provision`,
 * `/schemes/admin/*`, and `/admin/data-sync/*`). Never accepts keys via query parameters.
 */
export function requireAdminOrApiKey(req: Request, res: Response, next: NextFunction) {
  const adminKeyHeader = req.headers['x-admin-key'];
  if (adminKeyHeader !== undefined) {
    if (isValidAdminApiKey(adminKeyHeader)) {
      return next();
    }
    return next(new AuthorizationError('Invalid admin API key.'));
  }
  return requireAuth(req, res, (err?: unknown) => {
    if (err) return next(err);
    return requireAdmin(req, res, next);
  });
}
