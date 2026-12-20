/**
 * ============================================================================
 * MODULE: Village Hub Routes (`backend/src/modules/village/village.routes.ts`)
 * PURPOSE: Pilot villages ki list, individual village profile, aur multi-module
 *          Village Agriculture Dashboard API endpoints serve karta hai (`/api/v1/villages/*`).
 *
 * COMMUNICATES WITH: `models/Village.ts`, `village.service.ts`, `shared/validators.ts`.
 * ============================================================================
 */
import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Village } from '../../models/Village';
import { getVillageDashboard } from './village.service';
import { successResponse } from '../../shared/errors';
import { paginationSchema } from '../../shared/validators';

export const villageRouter = Router();

// GET /api/v1/villages — State/District filter ke saath paginated active villages list
villageRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { page, limit } = paginationSchema.parse(req.query);
    const filter: Record<string, unknown> = { isActive: true };
    if (req.query.state) filter.state = req.query.state;
    if (req.query.district) filter.district = req.query.district;

    const [villages, total] = await Promise.all([
      Village.find(filter)
        .skip((page - 1) * limit)
        .limit(limit)
        .select('-__v')
        .lean(),
      Village.countDocuments(filter),
    ]);

    return successResponse(res, villages, 200, {
      page, limit, total, totalPages: Math.ceil(total / limit),
    });
  } catch (e) { return next(e); }
});

// GET /api/v1/villages/:id — Specific village ki metadata fetch karna
villageRouter.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const village = await Village.findById(id).select('-__v').lean();
    if (!village) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Village not found' },
      });
    }
    return successResponse(res, village);
  } catch (e) { return next(e); }
});

// GET /api/v1/villages/:id/dashboard — Weather, Mandi, Crops aur Schemes ko aggregate karke dikhana
villageRouter.get(
  '/:id/dashboard',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const dashboard = await getVillageDashboard(id);
      return successResponse(res, dashboard);
    } catch (e) { return next(e); }
  }
);
