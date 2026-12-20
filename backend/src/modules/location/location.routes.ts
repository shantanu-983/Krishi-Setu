/**
 * ============================================================================
 * MODULE: Location Routes (`backend/src/modules/location/location.routes.ts`)
 * PURPOSE: Bharat ke sabhi 28 States aur 8 Union Territories (36 total) ke
 *          Districts aur Sub-Districts (Tehsil / Taluk / Mandal) ke cascading
 *          dropdowns aur hierarchy validation APIs provide karta hai (`/api/v1/locations/*`).
 *
 * COMMUNICATES WITH: `administrativeService`, `CropEngine`, `MandiEngine`,
 *   `YantraEngine`, `AuthModal`, `ProfileView`.
 * ============================================================================
 */
import { Router, Request, Response, NextFunction } from 'express';
import { administrativeService } from './administrative.service';
import { requireAdminOrApiKey } from '../../shared/auth.middleware';
import { successResponse, ValidationError } from '../../shared/errors';

export const locationRouter = Router();

/**
 * GET /api/v1/locations/states
 * Sabhi 28 Indian States aur 8 Union Territories (36 entities total) return karta hai.
 */
locationRouter.get('/states', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const states = await administrativeService.getAllStatesAndUTs();
    return successResponse(res, {
      total: states.length,
      states,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/v1/locations/districts?state=...
 * Selected State ya Union Territory ke saare official districts return karta hai.
 */
locationRouter.get('/districts', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const stateQuery = req.query.state as string;
    if (!stateQuery || !stateQuery.trim()) {
      throw new ValidationError('State query parameter is required.');
    }

    const stateObj = administrativeService.findStateInMemory(stateQuery);
    if (!stateObj) {
      throw new ValidationError(`State or Union Territory "${stateQuery}" is not recognized.`);
    }

    const districts = await administrativeService.getDistrictsByState(stateQuery);
    return successResponse(res, {
      state: stateObj.name,
      stateCode: stateObj.code,
      subDistrictLabel: stateObj.subDistrictLabel,
      total: districts.length,
      districts,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/v1/locations/sub-districts?state=...&district=...
 * Selected state aur district ke sub-districts / tehsils / taluks / mandals return karta hai.
 */
locationRouter.get('/sub-districts', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const stateQuery = req.query.state as string;
    const districtQuery = req.query.district as string;

    if (!stateQuery || !stateQuery.trim()) {
      throw new ValidationError('State query parameter is required.');
    }
    if (!districtQuery || !districtQuery.trim()) {
      throw new ValidationError('District query parameter is required.');
    }

    const validation = administrativeService.validateAdministrativeHierarchy(stateQuery, districtQuery);
    if (!validation.isValid) {
      throw new ValidationError(validation.error || 'Invalid state or district combination.');
    }

    const subDistricts = await administrativeService.getSubDistricts(stateQuery, districtQuery);
    return successResponse(res, {
      state: validation.normalizedState,
      district: validation.normalizedDistrict,
      subDistrictLabel: validation.subDistrictLabel,
      total: subDistricts.length,
      subDistricts,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/v1/locations/validate
 * State -> District -> Sub-District hierarchy valid hai ya nahi check karta hai.
 */
locationRouter.post('/validate', (req: Request, res: Response, next: NextFunction) => {
  try {
    const { state, district, subDistrict } = req.body;
    const result = administrativeService.validateAdministrativeHierarchy(state, district, subDistrict);
    return successResponse(res, result);
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/v1/locations/sync
 * AdministrativeDivisions collection ko idempotently populate / update karta hai.
 * Security: Sirf authenticated Admin JWT ya valid `x-admin-key` ke saath hi chalega.
 */
locationRouter.post(
  '/sync',
  requireAdminOrApiKey,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await administrativeService.syncLgdData();
      return successResponse(res, {
        message: 'Authoritative LGD administrative hierarchy synced successfully.',
        ...result,
      });
    } catch (err) {
      return next(err);
    }
  }
);
