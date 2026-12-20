/**
 * ============================================================================
 * MODULE: Soil Intelligence Routes (`backend/src/modules/soil/soil.routes.ts`)
 * PURPOSE: Mitti (Soil) profile lookup (GPS ya State/District), coverage map,
 *          national data sources, supported parameters dictionary, aur Soil Health
 *          Card (SHC) lab report submission ke REST APIs (`/api/v1/soil/*`).
 *
 * COMMUNICATES WITH: `soilProfileService`, `soilCoverageService`, `shared/errors.ts`.
 * ============================================================================
 */

import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { soilProfileService } from './soil-profile.service';
import { soilCoverageService } from './soil-coverage.service';
import { successResponse, ValidationError } from '../../shared/errors';

export const soilRouter = Router();

const coordinatesQuerySchema = z.object({
  lat: z.coerce.number().min(6).max(38),
  lon: z.coerce.number().min(65).max(100),
});

const adminQuerySchema = z.object({
  state: z.string().min(1),
  district: z.string().min(1),
  block: z.string().optional(),
  village: z.string().optional(),
});

const labReportSchema = z.object({
  farmerId: z.string().optional(),
  soilHealthCardNumber: z.string().optional(),
  laboratoryName: z.string().min(2),
  sampleDate: z.string().optional(),
  coordinates: z.tuple([z.number().min(65).max(100), z.number().min(6).max(38)]), // [lon, lat]
  state: z.string().min(2),
  district: z.string().min(2),
  block: z.string().optional(),
  village: z.string().optional(),
  ph: z.number().min(0).max(14),
  ecDsm: z.number().nonnegative().optional(),
  organicCarbonPercent: z.number().min(0).max(10),
  availableNitrogenKgHa: z.number().nonnegative().optional(),
  availablePhosphorusKgHa: z.number().nonnegative().optional(),
  availablePotassiumKgHa: z.number().nonnegative().optional(),
  sulphurPpm: z.number().nonnegative().optional(),
  zincPpm: z.number().nonnegative().optional(),
  ironPpm: z.number().nonnegative().optional(),
  sandPercent: z.number().min(0).max(100).optional(),
  siltPercent: z.number().min(0).max(100).optional(),
  clayPercent: z.number().min(0).max(100).optional(),
  soilType: z.string().optional(),
});

/**
 * GET /api/v1/soil/profile
 * GPS coordinates (?lat&lon) ya administrative location (?state&district) se soil profile deta hai.
 */
soilRouter.get('/profile', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { lat, lon, state, district, block, village } = req.query;

    if (lat !== undefined && lon !== undefined) {
      const parsedCoords = coordinatesQuerySchema.parse({ lat, lon });
      const profile = await soilProfileService.getProfileByCoordinates(
        parsedCoords.lon,
        parsedCoords.lat
      );
      return successResponse(res, profile);
    }

    if (state !== undefined && district !== undefined) {
      const parsedAdmin = adminQuerySchema.parse({ state, district, block, village });
      const profile = await soilProfileService.getProfileByAdmin(
        parsedAdmin.state,
        parsedAdmin.district,
        parsedAdmin.block,
        parsedAdmin.village
      );
      return successResponse(res, profile);
    }

    throw new ValidationError(
      'Must provide either coordinates (?lat={lat}&lon={lon}) or administrative location (?state={state}&district={district})'
    );
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/v1/soil/coverage
 * Bharat aur state-level soil data coverage summary return karta hai.
 */
soilRouter.get('/coverage', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const stateFilter = typeof req.query.state === 'string' ? req.query.state : undefined;
    const summary = await soilCoverageService.getCoverageSummary(stateFilter);
    return successResponse(res, summary);
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/v1/soil/sources
 * Connected national soil agencies aur datasets ki register list return karta hai.
 */
soilRouter.get('/sources', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const sources = await soilCoverageService.getDataSources();
    return successResponse(res, sources);
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/v1/soil/parameters
 * Supported soil parameters aur unki valid ranges ki dictionary return karta hai.
 */
soilRouter.get('/parameters', (_req: Request, res: Response) => {
  const parameters = soilCoverageService.getParametersCatalog();
  return successResponse(res, parameters);
});

/**
 * GET /api/v1/soil/profile/:id
 * MongoDB ID ke basis par ek saved soil profile fetch karta hai.
 */
soilRouter.get('/profile/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const profileId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const profile = await soilProfileService.getProfileById(profileId);
    return successResponse(res, profile);
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/v1/soil/lab-report
 * Certified Soil Health Card (SHC) lab report ko DB aur observations mein save karta hai.
 */
soilRouter.post('/lab-report', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = labReportSchema.parse(req.body);
    const profile = await soilProfileService.submitLabReport(input);
    return successResponse(res, profile, 201);
  } catch (err) {
    return next(err);
  }
});
