/**
 * ============================================================================
 * MODULE: Crop Opportunity Engine Routes (`crop.routes.ts`)
 * PURPOSE: Farmer ki zameen, location (State/District/Sub-District ya GPS),
 *          water availability, aur season ke basis par ranked crop suitability
 *          evaluation API (`POST /api/v1/crop-assessments`) handle karta hai.
 *
 * VALIDATION & NORMALIZATION:
 *   - Zod schema `season` ko uppercase (`KHARIF`/`RABI`/`ZAID`), `landAreaUnit`
 *     ko `Acre`/`Hectare`, aur `'loam'` ko `'Loamy'` mein normalize karta hai.
 * COMMUNICATES WITH: `crop.service.ts` (`assessCropOpportunities`), `shared/errors.ts`.
 * ============================================================================
 */
import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { assessCropOpportunities } from './crop.service';
import { successResponse } from '../../shared/errors';

export const cropRouter = Router();

// Farmer ke input params ko validate aur normalize karne ke liye Zod schema
const assessmentSchema = z.object({
  season: z
    .string()
    .transform((s) => s.toUpperCase() as 'KHARIF' | 'RABI' | 'ZAID')
    .pipe(z.enum(['KHARIF', 'RABI', 'ZAID'])),
  landArea: z.number().positive().optional(),
  landAreaUnit: z
    .string()
    .transform((u) => (u.toLowerCase() === 'hectare' ? 'Hectare' : 'Acre'))
    .pipe(z.enum(['Acre', 'Hectare']))
    .optional(),
  waterSource: z
    .enum(['Rainfed', 'Canal', 'Borewell', 'Open Well', 'River', 'Other'])
    .optional(),
  waterAvailability: z
    .string()
    .optional(),
  soilType: z
    .string()
    .transform((st) => (st.toLowerCase() === 'loam' ? 'Loamy' : st))
    .pipe(
      z.enum(['Black Cotton', 'Alluvial', 'Red Laterite', 'Sandy', 'Sandy Loam', 'Clay', 'Loamy', 'Other'])
    )
    .optional(),
  soilPh: z.number().min(0).max(14).optional(),
  annualRainfallMm: z.number().nonnegative().optional(),
  state: z.string().optional(),
  district: z.string().optional(),
  subDistrict: z.string().optional(),
  tehsil: z.string().optional(),
  block: z.string().optional(),
  village: z.string().optional(),
  lat: z.number().min(6).max(38).optional(),
  lon: z.number().min(65).max(100).optional(),
  soilProfileId: z.string().optional(),
});

// POST /api/v1/crop-assessments — Fasal suitability rules aur soil profile ke basis par ranking nikalna
cropRouter.post(
  '/crop-assessments',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = assessmentSchema.parse(req.body);
      const result = await assessCropOpportunities(input as any);
      return successResponse(res, result);
    } catch (e) {
      return next(e);
    }
  }
);
