/**
 * Weather & Climate Risk Routes — Farmer-Facing Weather API Endpoints
 *
 * Yeh file `/api/v1/weather` (up to 16 days forecast + risk/guidance advisories)
 * aur `/api/v1/weather/historical` (Copernicus ERA5 historical observations) routes
 * define karti hai aur Zod se coordinates, dates aur optional crop context validate karti hai.
 */
import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import {
  fetchWeatherForecast,
  fetchWeatherHistorical,
  isValidCalendarDate,
  MAX_HISTORICAL_DAYS,
} from './weather.service';
import { successResponse } from '../../shared/errors';

export const weatherRouter = Router();

const weatherQuerySchema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  locationLabel: z.string().optional(),
  days: z.coerce.number().int().min(1).max(16).default(7),
  crop: z.string().trim().max(80).optional(),
  isIrrigated: z.enum(['true', 'false']).optional(),
  growthStage: z
    .enum([
      'SEEDLING',
      'VEGETATIVE',
      'FLOWERING',
      'GRAIN_FILLING',
      'MATURITY',
      'HARVEST_READY',
    ])
    .optional(),
});

const isoDateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format')
  .refine((val) => isValidCalendarDate(val), 'Invalid calendar date');

const weatherHistoricalSchema = z
  .object({
    latitude: z.coerce.number().min(-90).max(90),
    longitude: z.coerce.number().min(-180).max(180),
    startDate: isoDateString,
    endDate: isoDateString,
    locationLabel: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    const startMs = Date.parse(`${data.startDate}T00:00:00.000Z`);
    const endMs = Date.parse(`${data.endDate}T00:00:00.000Z`);
    if (startMs > endMs) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['startDate'],
        message: 'startDate must be less than or equal to endDate',
      });
      return;
    }
    const spanDays = Math.round((endMs - startMs) / (1000 * 60 * 60 * 24)) + 1;
    if (spanDays > MAX_HISTORICAL_DAYS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endDate'],
        message: `Historical date range cannot exceed ${MAX_HISTORICAL_DAYS} days`,
      });
    }
    const istToday = new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().split('T')[0];
    if (data.startDate > istToday) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['startDate'],
        message: 'startDate cannot be in the future for historical weather queries',
      });
    }
  });

// GET /weather — Forecast API (1 se 16 din tak ka forecast aur risk guidance)
weatherRouter.get(
  '/weather',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = weatherQuerySchema.parse(req.query);
      const result = await fetchWeatherForecast({
        latitude: parsed.latitude,
        longitude: parsed.longitude,
        locationLabel: parsed.locationLabel,
        days: parsed.days,
        crop: parsed.crop,
        isIrrigated:
          parsed.isIrrigated === 'true'
            ? true
            : parsed.isIrrigated === 'false'
            ? false
            : undefined,
        growthStage: parsed.growthStage,
      });
      return successResponse(res, result);
    } catch (e) { return next(e); }
  }
);

// GET /weather/historical — Historical weather observations (Copernicus ERA5 / Open-Meteo archive, max 90 din)
weatherRouter.get(
  '/weather/historical',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const params = weatherHistoricalSchema.parse(req.query);
      const result = await fetchWeatherHistorical(params);
      return successResponse(res, result);
    } catch (e) { return next(e); }
  }
);
