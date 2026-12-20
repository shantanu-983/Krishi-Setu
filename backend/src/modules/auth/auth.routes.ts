/**
 * ============================================================================
 * MODULE: Authentication Routes (`backend/src/modules/auth/auth.routes.ts`)
 * PURPOSE: Farmer aur Admin users ke liye Registration, Login, Admin Provisioning,
 *          aur Profile Get/Update API endpoints handle karta hai (`/api/v1/auth/*`).
 *
 * SECURITY FLOW:
 *   - `registerIpLimiter`, `loginIpLimiter`, `loginPhoneIpLimiter`, `adminProvisionIpLimiter`:
 *     Sliding-window rate limits brute-force attacks rokte hain.
 *   - Public `/register` hamesha `farmer` role enforce karta hai.
 *   - `/admin/provision` ke liye `requireAdminOrApiKey` mandatory hai.
 *   - `/me` endpoints `requireAuth` Bearer JWT verify karke user profile return/update karte hain.
 *
 * COMMUNICATES WITH: `auth.service.ts`, `shared/auth.middleware.ts`, `shared/rate-limit.ts`.
 * ============================================================================
 */
import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import {
  registerUser,
  provisionAdminUser,
  loginUser,
  getUserProfile,
  updateUserProfile,
} from './auth.service';
import { requireAuth, requireAdminOrApiKey } from '../../shared/auth.middleware';
import { successResponse } from '../../shared/errors';
import { createSlidingWindowRateLimiter } from '../../shared/rate-limit';

export const authRouter = Router();

const AUTH_WINDOW_MS = 15 * 60 * 1000;

export const loginIpLimiter = createSlidingWindowRateLimiter({
  windowMs: AUTH_WINDOW_MS,
  maxRequests: 30,
  keyPrefix: 'auth-login-ip',
  keyBuilder: (req) => req.ip || 'anonymous',
  respectTestOverride: true,
});

export const loginPhoneIpLimiter = createSlidingWindowRateLimiter({
  windowMs: AUTH_WINDOW_MS,
  maxRequests: 10,
  keyPrefix: 'auth-login-phone-ip',
  keyBuilder: (req) => {
    const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const normalizedPhone = rawPhone.replace(/\D/g, '').slice(-10) || 'invalid';
    return `${req.ip || 'anonymous'}:${normalizedPhone}`;
  },
  respectTestOverride: true,
});

export const registerIpLimiter = createSlidingWindowRateLimiter({
  windowMs: AUTH_WINDOW_MS,
  maxRequests: 15,
  keyPrefix: 'auth-register-ip',
  keyBuilder: (req) => req.ip || 'anonymous',
  respectTestOverride: true,
});

export const adminProvisionIpLimiter = createSlidingWindowRateLimiter({
  windowMs: AUTH_WINDOW_MS,
  maxRequests: 10,
  keyPrefix: 'auth-admin-provision-ip',
  keyBuilder: (req) => req.ip || 'anonymous',
  respectTestOverride: true,
});

export function clearAuthRateLimiters() {
  loginIpLimiter.clear();
  loginPhoneIpLimiter.clear();
  registerIpLimiter.clear();
  adminProvisionIpLimiter.clear();
}

const extendedFarmerFieldsSchema = {
  age: z.number().int().min(14).max(120).optional(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']).optional(),
  socialCategory: z.enum(['GENERAL', 'OBC', 'SC', 'ST', 'OTHER']).optional(),
  farmerCategory: z.string().trim().max(50).optional(),
  landOwnershipStatus: z.enum(['OWNER', 'TENANT', 'SHARECROPPER', 'LEASED', 'LANDLESS']).optional(),
  isIrrigated: z.boolean().optional(),
  currentSeason: z.enum(['KHARIF', 'RABI', 'ZAID']).optional(),
  horticultureCrops: z.array(z.string().trim()).optional(),
  farmingType: z.enum(['CONVENTIONAL', 'ORGANIC', 'NATURAL', 'MIXED']).optional(),
  livestockOwnership: z.boolean().optional(),
  dairyActivity: z.boolean().optional(),
  fisheriesActivity: z.boolean().optional(),
  fpoMembership: z.boolean().optional(),
  equipmentOwned: z.array(z.string().trim()).optional(),
  hasBankAccount: z.boolean().optional(),
  kccStatus: z.enum(['ACTIVE', 'NONE', 'APPLIED']).optional(),
  pmKisanRegistered: z.boolean().optional(),
  soilHealthCardAvailable: z.boolean().optional(),
  hasElectricityConnection: z.boolean().optional(),
  isIncomeTaxPayer: z.boolean().optional(),
  isGovtOrExcludedCategory: z.boolean().optional(),
  hasSocialSecurityCoverage: z.boolean().optional(),
  landHeldBeforeFeb2019OrInherited: z.boolean().optional(),
  landHeldBeforeAug2019: z.boolean().optional(),
};

// Public registration kabhi client se role parameter accept nahi karta; backend hamesha 'farmer' set karta hai
const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  phone: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Please enter a valid 10-digit Indian mobile number'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  state: z.string().trim().optional(),
  district: z.string().trim().optional(),
  block: z.string().trim().optional(),
  villageId: z.string().trim().optional(),
  villageName: z.string().trim().optional(),
  preferredLanguage: z.enum(['en', 'hi']).optional(),
  farmSizeAcres: z.number().nonnegative().optional(),
  soilType: z.string().trim().optional(),
  soilPh: z.number().min(0).max(14).optional(),
  irrigationSource: z.string().trim().optional(),
  primaryCrops: z.array(z.string().trim()).optional(),
  ...extendedFarmerFieldsSchema,
});

const loginSchema = z.object({
  phone: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Please enter a valid 10-digit Indian mobile number'),
  password: z.string().min(1, 'Password is required'),
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  state: z.string().trim().optional(),
  district: z.string().trim().optional(),
  block: z.string().trim().optional(),
  villageId: z.string().trim().optional(),
  villageName: z.string().trim().optional(),
  preferredLanguage: z.enum(['en', 'hi']).optional(),
  farmSizeAcres: z.number().nonnegative().optional(),
  soilType: z.string().trim().optional(),
  soilPh: z.number().min(0).max(14).optional(),
  irrigationSource: z.string().trim().optional(),
  primaryCrops: z.array(z.string().trim()).optional(),
  ...extendedFarmerFieldsSchema,
});

// ─── POST /api/v1/auth/register (Naya Farmer Account Banane Ke Liye) ──────────
authRouter.post('/register', registerIpLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = registerSchema.parse(req.body);
    const result = await registerUser(input);
    return successResponse(res, result, 201);
  } catch (err) {
    return next(err);
  }
});

// ─── POST /api/v1/auth/admin/provision (Protected Admin Account Banane Ke Liye) ─
authRouter.post(
  '/admin/provision',
  adminProvisionIpLimiter,
  requireAdminOrApiKey,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = registerSchema.parse(req.body);
      const result = await provisionAdminUser(input);
      return successResponse(res, result, 201);
    } catch (err) {
      return next(err);
    }
  }
);

// ─── POST /api/v1/auth/login (Mobile Number + Password Verify Karke JWT Issue) ──
authRouter.post(
  '/login',
  loginIpLimiter,
  loginPhoneIpLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = loginSchema.parse(req.body);
    const result = await loginUser(input);
    return successResponse(res, result, 200);
  } catch (err) {
    return next(err);
  }
});

// ─── GET /api/v1/auth/me (Logged-in User Ki Profile Fetch Karne Ke Liye) ───────
authRouter.get('/me', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = String(req.user!._id);
    const profile = await getUserProfile(userId);
    return successResponse(res, profile, 200);
  } catch (err) {
    return next(err);
  }
});

// ─── PUT /api/v1/auth/me (Logged-in User Ki Profile Update Karne Ke Liye) ──────
authRouter.put('/me', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = String(req.user!._id);
    const updates = updateProfileSchema.parse(req.body);
    const profile = await updateUserProfile(userId, updates);
    return successResponse(res, profile, 200);
  } catch (err) {
    return next(err);
  }
});
