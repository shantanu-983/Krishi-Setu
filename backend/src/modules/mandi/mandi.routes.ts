/**
 * ============================================================================
 * MODULE: Smart Mandi Routes (`backend/src/modules/mandi/mandi.routes.ts`)
 * PURPOSE: Smart Mandi Decision Engine ke sabhi REST API endpoints handle karta hai:
 *   1. Crops & Mandis lookup (paginated, nearby GPS, LGD + OGD district merge)
 *   2. Mandi Prices (available commodities, latest per mandi, price trend history)
 *   3. Routing (`POST /routes/calculate`) & Transport Rates/Estimates
 *   4. Smart Mandi Decision Compare, Confirm & User History (`multi-user isolated`)
 *   5. Admin Data Sync (OGD API sync, sync logs, CSV import) & Legacy Aliases
 *
 * COMMUNICATES WITH: `mandi-decision.service`, `mandi.service`, `routing.service`,
 *   `transport.service`, `ogd.service`, `csv-import.service`, `mandi-location.helper`.
 * ============================================================================
 */

import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import { Crop } from '../../models/Crop';
import { Mandi, IMandi } from '../../models/Mandi';
import { MandiPrice } from '../../models/MandiPrice';
import { Village } from '../../models/Village';
import { TransportRate, VehicleType } from '../../models/TransportRate';
import { DecisionResult } from '../../models/DecisionResult';
import { ConfirmedDecision } from '../../models/ConfirmedDecision';
import { DataSyncLog } from '../../models/DataSyncLog';
import { compareMandis } from './mandi.service';
import { checkOgdStatus, syncOgdMandiPrices } from './ogd.service';
import { calculateRoute, haversineDistanceKm } from './routing.service';
import { getTransportRates, calculateTransportCost } from './transport.service';
import { executeSmartMandiDecision } from './mandi-decision.service';
import { importMandiPricesCsv } from './csv-import.service';
import {
  buildMandiFilter,
  escapeRegExp,
  resolveDistrictVariants,
  resolveStateVariants,
} from './mandi-location.helper';
import { administrativeService } from '../location/administrative.service';
import { successResponse } from '../../shared/errors';
import { paginationSchema } from '../../shared/validators';
import { requireAuth, requireAdmin, optionalAuth } from '../../shared/auth.middleware';
import { config } from '../../config/env';

export const mandiRouter = Router();

// ─── Admin Guard Helper (x-admin-key ya Admin Bearer JWT Check) ─────────────────
function adminGuard(req: Request, res: Response, next: NextFunction) {
  const adminKey = req.headers['x-admin-key'] || req.query.adminKey;
  if (adminKey && adminKey === config.ADMIN_API_KEY) {
    return next();
  }
  // Key nahi ho toh Bearer token Authentication + admin role verify karte hain
  return requireAuth(req, res, () => {
    return requireAdmin(req, res, next);
  });
}

// ─── 1. GET /crops (Reference Crop List with Season/Category Filters) ───────────
mandiRouter.get('/crops', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { page, limit } = paginationSchema.parse(req.query);
    const filter: Record<string, unknown> = { isActive: true };
    if (req.query.season) filter.seasons = req.query.season;
    if (req.query.category) filter.category = req.query.category;

    const [crops, total] = await Promise.all([
      Crop.find(filter)
        .skip((page - 1) * limit)
        .limit(limit)
        .select('-__v')
        .lean(),
      Crop.countDocuments(filter),
    ]);

    return successResponse(res, crops, 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    });
  } catch (e) {
    return next(e);
  }
});

// ─── 2. GET /crops/:id (Single Crop Details Fetch Karne Ke Liye) ─────────────────
mandiRouter.get('/crops/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_IDENTIFIER', message: 'Invalid crop identifier' },
      });
    }
    const crop = await Crop.findById(id).select('-__v').lean();
    if (!crop) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Crop not found' },
      });
    }
    return successResponse(res, crop);
  } catch (e) {
    return next(e);
  }
});

// ─── 3. GET /mandis/nearby (/mandis/:id se PEHLE register hona zaroori hai) ─────
mandiRouter.get('/mandis/nearby', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const schema = z.object({
      latitude: z.coerce.number().min(-90).max(90).optional(),
      longitude: z.coerce.number().min(-180).max(180).optional(),
      villageId: z.string().optional(),
      maxDistanceKm: z.coerce.number().positive().default(50),
      limit: z.coerce.number().int().min(1).max(50).default(10),
    });

    const query = schema.parse(req.query);
    let targetLat = query.latitude;
    let targetLon = query.longitude;

    if (query.villageId) {
      if (!Types.ObjectId.isValid(query.villageId)) {
        return res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Invalid villageId format' },
        });
      }
      const village = await Village.findById(query.villageId).lean();
      if (!village) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Village not found' },
        });
      }
      targetLat = village.latitude;
      targetLon = village.longitude;
    }

    if (targetLat === undefined || targetLon === undefined) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Either latitude and longitude or villageId must be provided',
        },
      });
    }

    // Sabhi active mandis database se fetch karke distance calculate karte hain
    const mandis = await Mandi.find({ isActive: true }).select('-__v').lean();

    // Har mandi ke liye Haversine approximate distance (km) nikalte hain
    const mandisWithDistance = mandis
      .map((m) => {
        const distKm =
          m.latitude != null && m.longitude != null
            ? haversineDistanceKm(targetLat!, targetLon!, m.latitude, m.longitude)
            : 9999;
        return {
          ...m,
          calculatedDistanceKm: Math.round(distKm * 10) / 10,
        };
      })
      .filter((m) => m.calculatedDistanceKm <= query.maxDistanceKm)
      .sort((a, b) => a.calculatedDistanceKm - b.calculatedDistanceKm)
      .slice(0, query.limit);

    return successResponse(res, mandisWithDistance, 200, {
      origin: { latitude: targetLat, longitude: targetLon },
      maxDistanceKm: query.maxDistanceKm,
      totalNearby: mandisWithDistance.length,
    });
  } catch (e) {
    return next(e);
  }
});

// ─── 4a. GET /mandis/locations/districts (LGD + Mandi DB Districts Merge) ───────
mandiRouter.get(
  '/mandis/locations/districts',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const stateParam = typeof req.query.state === 'string' ? req.query.state.trim() : '';
      if (!stateParam) {
        return res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Query parameter "state" is required' },
        });
      }

      const { canonicalName } = resolveStateVariants(stateParam);
      const [lgdDistricts, mandiDistrictsRaw] = await Promise.all([
        administrativeService.getDistrictsByState(canonicalName),
        Mandi.distinct('district', buildMandiFilter({ state: stateParam })),
      ]);

      const mergedMap = new Map<string, { name: string; source: 'LGD' | 'MANDI_DATA' | 'BOTH' }>();
      for (const d of lgdDistricts) {
        const key = resolveDistrictVariants(d.name).canonicalName.toLowerCase();
        mergedMap.set(key, { name: d.name, source: 'LGD' });
      }
      for (const rawDist of mandiDistrictsRaw as string[]) {
        if (!rawDist || !String(rawDist).trim()) continue;
        const cleanDist = String(rawDist).trim();
        const key = resolveDistrictVariants(cleanDist).canonicalName.toLowerCase();
        const existing = mergedMap.get(key);
        if (existing) {
          existing.source = 'BOTH';
        } else {
          mergedMap.set(key, { name: cleanDist, source: 'MANDI_DATA' });
        }
      }

      const districts = Array.from(mergedMap.values()).sort((a, b) =>
        a.name.localeCompare(b.name)
      );

      return successResponse(res, {
        state: canonicalName,
        total: districts.length,
        districts,
      });
    } catch (e) {
      return next(e);
    }
  }
);

// ─── 4. GET /mandis (Normalized LGD/OGD Location Search ke Saath Paginated List) ─
mandiRouter.get('/mandis', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { page, limit } = paginationSchema.parse(req.query);
    const state = typeof req.query.state === 'string' ? req.query.state : undefined;
    const district = typeof req.query.district === 'string' ? req.query.district : undefined;
    const subDistrict =
      typeof req.query.subDistrict === 'string' ? req.query.subDistrict.trim() : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;

    const filter = buildMandiFilter({ state, district, market: search });

    const [mandis, total] = await Promise.all([
      Mandi.find(filter)
        .sort({ coordinatesVerified: -1, name: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .select('-__v')
        .lean(),
      Mandi.countDocuments(filter),
    ]);

    return successResponse(res, mandis, 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      ...(subDistrict
        ? {
            locationContext: {
              requestedState: state,
              requestedDistrict: district,
              requestedSubDistrict: subDistrict,
              effectiveLevel: district ? 'DISTRICT_FALLBACK' : 'STATE_FALLBACK',
              subDistrictSupportedInDataset: false,
            },
          }
        : {}),
    });
  } catch (e) {
    return next(e);
  }
});

// ─── 5. GET /mandis/:id (Single Mandi Ki Details) ───────────────────────────────
mandiRouter.get('/mandis/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_IDENTIFIER', message: 'Invalid mandi identifier' },
      });
    }
    const mandi = await Mandi.findById(id).select('-__v').lean();
    if (!mandi) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Mandi not found' },
      });
    }
    return successResponse(res, mandi);
  } catch (e) {
    return next(e);
  }
});

// ─── 5a. GET /mandi-prices/commodities (Priced Crops List Without Truncation) ──
mandiRouter.get(
  '/mandi-prices/commodities',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const schema = z.object({
        state: z.string().optional(),
        district: z.string().optional(),
        search: z.string().optional(),
        includeSynthetic: z.enum(['true', 'false']).default('true'),
      });
      const params = schema.parse(req.query);

      const priceMatch: Record<string, unknown> = {
        modalPriceInr: { $gt: 0 },
      };
      if (params.includeSynthetic === 'false') {
        priceMatch.dataType = { $ne: 'SYNTHETIC_DEMO' };
      }

      if (params.state || params.district) {
        const matchedMandis = await Mandi.find(
          buildMandiFilter({ state: params.state, district: params.district })
        )
          .select('_id')
          .lean();
        priceMatch.mandiId = { $in: matchedMandis.map((m) => m._id) };
      }

      const pipeline: any[] = [
        { $match: priceMatch },
        {
          $lookup: {
            from: 'crops',
            localField: 'cropId',
            foreignField: '_id',
            as: 'crop',
          },
        },
        { $unwind: '$crop' },
        { $match: { 'crop.isActive': true } },
      ];

      if (params.search && params.search.trim()) {
        const searchRx = new RegExp(escapeRegExp(params.search.trim()), 'i');
        pipeline.push({
          $match: {
            $or: [{ 'crop.name': searchRx }, { 'crop.localName': searchRx }],
          },
        });
      }

      pipeline.push(
        {
          $lookup: {
            from: 'mandis',
            localField: 'mandiId',
            foreignField: '_id',
            as: 'mandi',
          },
        },
        {
          $group: {
            _id: '$cropId',
            name: { $first: '$crop.name' },
            localName: { $first: '$crop.localName' },
            category: { $first: '$crop.category' },
            totalRecords: { $sum: 1 },
            officialRecords: {
              $sum: { $cond: [{ $ne: ['$dataType', 'SYNTHETIC_DEMO'] }, 1, 0] },
            },
            syntheticRecords: {
              $sum: { $cond: [{ $eq: ['$dataType', 'SYNTHETIC_DEMO'] }, 1, 0] },
            },
            markets: { $addToSet: '$mandiId' },
            states: { $addToSet: { $arrayElemAt: ['$mandi.state', 0] } },
            districts: {
              $addToSet: {
                $concat: [
                  { $ifNull: [{ $arrayElemAt: ['$mandi.state', 0] }, ''] },
                  '::',
                  { $ifNull: [{ $arrayElemAt: ['$mandi.district', 0] }, ''] },
                ],
              },
            },
            minModalPriceInr: { $min: '$modalPriceInr' },
            maxModalPriceInr: { $max: '$modalPriceInr' },
            latestObservationDate: { $max: '$observationDate' },
          },
        },
        {
          $project: {
            _id: 0,
            cropId: { $toString: '$_id' },
            name: 1,
            localName: 1,
            category: 1,
            totalRecords: 1,
            officialRecords: 1,
            syntheticRecords: 1,
            marketCount: { $size: '$markets' },
            stateCount: {
              $size: {
                $filter: { input: '$states', as: 's', cond: { $ne: ['$$s', null] } },
              },
            },
            districtCount: {
              $size: {
                $filter: { input: '$districts', as: 'd', cond: { $ne: ['$$d', '::'] } },
              },
            },
            minModalPriceInr: 1,
            maxModalPriceInr: 1,
            latestObservationDate: 1,
          },
        },
        { $sort: { name: 1 } }
      );

      const commodities = await MandiPrice.aggregate(pipeline);
      return successResponse(res, {
        total: commodities.length,
        commodities,
      });
    } catch (e) {
      return next(e);
    }
  }
);

// ─── 6. GET /mandi-prices/latest (Har Mandi Ka Latest Bhav + Freshness Check) ───
mandiRouter.get(
  '/mandi-prices/latest',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const schema = z.object({
        cropId: z.string().min(1, 'cropId is required'),
        mandiId: z.string().optional(),
        state: z.string().optional(),
        district: z.string().optional(),
        subDistrict: z.string().optional(),
        market: z.string().optional(),
        includeSynthetic: z.enum(['true', 'false']).default('true'),
        fallbackToState: z.enum(['true', 'false']).default('false'),
        limit: z.coerce.number().int().min(1).max(250).optional(),
      });

      const params = schema.parse(req.query);
      let targetCropId: Types.ObjectId;
      let targetCropName: string | undefined;

      if (Types.ObjectId.isValid(params.cropId)) {
        targetCropId = new Types.ObjectId(params.cropId);
        const foundCrop = await Crop.findById(targetCropId).select('name').lean();
        targetCropName = foundCrop?.name;
      } else {
        const crop = await Crop.findOne({
          name: { $regex: new RegExp(`^${escapeRegExp(params.cropId.trim())}$`, 'i') },
        });
        if (!crop) {
          return res.status(404).json({
            success: false,
            error: { code: 'NOT_FOUND', message: 'Crop not found' },
          });
        }
        targetCropId = crop._id as Types.ObjectId;
        targetCropName = crop.name;
      }

      if (params.mandiId) {
        if (!Types.ObjectId.isValid(params.mandiId)) {
          return res.status(400).json({
            success: false,
            error: { code: 'VALIDATION_ERROR', message: 'Invalid mandiId format' },
          });
        }
        const priceQuery: Record<string, unknown> = {
          mandiId: new Types.ObjectId(params.mandiId),
          cropId: targetCropId,
        };
        if (params.includeSynthetic === 'false') {
          priceQuery.dataType = { $ne: 'SYNTHETIC_DEMO' };
        }
        const price = await MandiPrice.findOne(priceQuery)
          .sort({ observationDate: -1 })
          .populate('mandiId', 'name district state coordinatesVerified')
          .populate('cropId', 'name')
          .select('-__v')
          .lean();

        if (!price) {
          return res.status(404).json({
            success: false,
            error: {
              code: 'NOT_FOUND',
              message: 'No price observation found for this crop and mandi',
            },
          });
        }
        return successResponse(res, price);
      }

      const aggregateLatest = async (mandiFilter: Record<string, unknown>) => {
        const activeMandis = await Mandi.find(mandiFilter)
          .select('_id name district state coordinatesVerified latitude longitude')
          .lean();
        const mandiIds = activeMandis.map((m) => m._id);
        if (mandiIds.length === 0) return [];

        const matchStage: Record<string, unknown> = {
          mandiId: { $in: mandiIds },
          cropId: targetCropId,
        };
        if (params.includeSynthetic === 'false') {
          matchStage.dataType = { $ne: 'SYNTHETIC_DEMO' };
        }

        const pipeline: any[] = [
          { $match: matchStage },
          { $sort: { observationDate: -1 } },
          {
            $group: {
              _id: '$mandiId',
              latestPriceId: { $first: '$_id' },
              modalPriceInr: { $first: '$modalPriceInr' },
              minPriceInr: { $first: '$minPriceInr' },
              maxPriceInr: { $first: '$maxPriceInr' },
              observationDate: { $first: '$observationDate' },
              variety: { $first: '$variety' },
              grade: { $first: '$grade' },
              dataType: { $first: '$dataType' },
              sourceName: { $first: '$sourceName' },
            },
          },
          { $sort: { observationDate: -1, modalPriceInr: -1 } },
        ];
        if (params.limit) {
          pipeline.push({ $limit: params.limit });
        }

        const latestPrices = await MandiPrice.aggregate(pipeline);
        const mandiMap = new Map(activeMandis.map((m) => [String(m._id), m]));

        return latestPrices.map((lp) => {
          const matchedMandi = mandiMap.get(String(lp._id));
          return {
            mandiId: lp._id,
            mandiName: matchedMandi?.name || 'Unknown',
            district: matchedMandi?.district || 'Unknown',
            state: matchedMandi?.state || 'Unknown',
            coordinatesVerified: Boolean(matchedMandi?.coordinatesVerified),
            cropName: targetCropName,
            modalPriceInr: lp.modalPriceInr,
            minPriceInr: lp.minPriceInr,
            maxPriceInr: lp.maxPriceInr,
            observationDate: lp.observationDate,
            variety: lp.variety,
            grade: lp.grade,
            dataType: lp.dataType,
            sourceName: lp.sourceName,
          };
        });
      };

      let effectiveLevel = params.district ? 'DISTRICT' : params.state ? 'STATE' : 'ALL_INDIA';
      let enriched = await aggregateLatest(
        buildMandiFilter({ state: params.state, district: params.district, market: params.market })
      );

      if (
        enriched.length === 0 &&
        params.fallbackToState === 'true' &&
        params.district &&
        params.state
      ) {
        enriched = await aggregateLatest(
          buildMandiFilter({ state: params.state, market: params.market })
        );
        if (enriched.length > 0) {
          effectiveLevel = 'STATE_FALLBACK';
        }
      }

      return successResponse(res, enriched, 200, {
        total: enriched.length,
        locationContext: {
          requestedState: params.state,
          requestedDistrict: params.district,
          requestedSubDistrict: params.subDistrict,
          effectiveLevel,
          subDistrictSupportedInDataset: false,
        },
      });
    } catch (e) {
      return next(e);
    }
  }
);

// ─── 7. GET /mandi-prices/history (Time-Series Bhav & Trend Summary) ─────────────
mandiRouter.get(
  '/mandi-prices/history',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const schema = z.object({
        cropId: z.string().min(1, 'cropId is required'),
        mandiId: z.string().min(1, 'mandiId is required'),
        days: z.coerce.number().int().min(1).max(365).default(30),
        variety: z.string().optional(),
      });

      const params = schema.parse(req.query);

      if (!Types.ObjectId.isValid(params.cropId) || !Types.ObjectId.isValid(params.mandiId)) {
        return res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Invalid cropId or mandiId format' },
        });
      }

      const sinceDate = new Date(Date.now() - params.days * 24 * 60 * 60 * 1000);
      const filter: Record<string, unknown> = {
        cropId: new Types.ObjectId(params.cropId),
        mandiId: new Types.ObjectId(params.mandiId),
        observationDate: { $gte: sinceDate },
      };
      if (params.variety) {
        filter.variety = params.variety;
      }

      const history = await MandiPrice.find(filter)
        .sort({ observationDate: 1 })
        .select('observationDate modalPriceInr minPriceInr maxPriceInr variety grade dataType sourceName')
        .lean();

      // Min, Max, Average aur RISING/FALLING/STABLE trend statistics compute karte hain
      let minPrice = Infinity;
      let maxPrice = -Infinity;
      let sumModal = 0;
      let validCount = 0;

      for (const item of history) {
        if (typeof item.modalPriceInr === 'number' && item.modalPriceInr > 0) {
          minPrice = Math.min(minPrice, item.modalPriceInr);
          maxPrice = Math.max(maxPrice, item.modalPriceInr);
          sumModal += item.modalPriceInr;
          validCount++;
        }
      }

      let priceTrend: 'RISING' | 'FALLING' | 'STABLE' = 'STABLE';
      if (history.length >= 2) {
        const first = history[0].modalPriceInr || 0;
        const last = history[history.length - 1].modalPriceInr || 0;
        if (first > 0) {
          const changePct = ((last - first) / first) * 100;
          if (changePct >= 2) priceTrend = 'RISING';
          else if (changePct <= -2) priceTrend = 'FALLING';
        }
      }

      return successResponse(res, {
        summary: {
          cropId: params.cropId,
          mandiId: params.mandiId,
          daysRequested: params.days,
          recordCount: history.length,
          minPriceInr: validCount > 0 ? minPrice : null,
          maxPriceInr: validCount > 0 ? maxPrice : null,
          avgModalPriceInr: validCount > 0 ? Math.round(sumModal / validCount) : null,
          latestPriceInr: history.length > 0 ? history[history.length - 1].modalPriceInr : null,
          priceTrend,
        },
        timeSeries: history,
      });
    } catch (e) {
      return next(e);
    }
  }
);

// ─── 8. GET /mandi-prices (aur Legacy Alias /prices) ───────────────────────────
const handleMandiPrices = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const dateParser = z
      .string()
      .refine((val) => !isNaN(Date.parse(val)), {
        message: 'Invalid date format. Expected YYYY-MM-DD or ISO 8601 string.',
      })
      .optional();

    const schema = z.object({
      mandiId: z.string().optional(),
      cropId: z.string().optional(),
      commodity: z.string().optional(),
      crop: z.string().optional(),
      state: z.string().optional(),
      district: z.string().optional(),
      subDistrict: z.string().optional(),
      market: z.string().optional(),
      variety: z.string().optional(),
      includeSynthetic: z.enum(['true', 'false']).default('true'),
      sortBy: z.enum(['latest', 'price_desc', 'price_asc']).default('latest'),
      from: dateParser,
      to: dateParser,
      page: z.coerce.number().int().positive().default(1),
      limit: z.coerce.number().int().min(1).max(250).default(20),
    });
    const params = schema.parse(req.query);

    const filter: Record<string, unknown> = {};
    const rawCropParam = params.cropId || params.commodity || params.crop;
    if (rawCropParam && rawCropParam.trim()) {
      if (Types.ObjectId.isValid(rawCropParam.trim())) {
        filter.cropId = new Types.ObjectId(rawCropParam.trim());
      } else {
        const matchedCrop = await Crop.findOne({
          name: { $regex: new RegExp(`^${escapeRegExp(rawCropParam.trim())}$`, 'i') },
        })
          .select('_id')
          .lean();
        if (matchedCrop) {
          filter.cropId = matchedCrop._id;
        } else {
          // Agar naam se crop database mein na mile toh khali result dikhane ke liye zero ObjectId lagate hain
          filter.cropId = new Types.ObjectId('000000000000000000000000');
        }
      }
    }

    if (params.variety) {
      filter.variety = { $regex: new RegExp(escapeRegExp(params.variety.trim()), 'i') };
    }
    if (params.includeSynthetic === 'false') {
      filter.dataType = { $ne: 'SYNTHETIC_DEMO' };
    }

    let matchedMandisCount: number | undefined;
    if (params.mandiId && Types.ObjectId.isValid(params.mandiId)) {
      filter.mandiId = new Types.ObjectId(params.mandiId);
    } else if (params.state || params.district || params.market) {
      const mandiFilter = buildMandiFilter({
        state: params.state,
        district: params.district,
        market: params.market,
      });
      const matchingMandis = await Mandi.find(mandiFilter).select('_id').lean();
      matchedMandisCount = matchingMandis.length;
      filter.mandiId = { $in: matchingMandis.map((m) => m._id) };
    }

    if (params.from || params.to) {
      filter.observationDate = {};
      if (params.from) (filter.observationDate as Record<string, unknown>).$gte = new Date(params.from);
      if (params.to) {
        const toDate = new Date(params.to);
        if (params.to.length === 10) toDate.setUTCHours(23, 59, 59, 999);
        (filter.observationDate as Record<string, unknown>).$lte = toDate;
      }
    }

    const sortSpec: Record<string, 1 | -1> =
      params.sortBy === 'price_desc'
        ? { modalPriceInr: -1, observationDate: -1 }
        : params.sortBy === 'price_asc'
        ? { modalPriceInr: 1, observationDate: -1 }
        : { observationDate: -1, modalPriceInr: -1 };

    const skip = (params.page - 1) * params.limit;
    const [prices, total] = await Promise.all([
      MandiPrice.find(filter)
        .sort(sortSpec)
        .skip(skip)
        .limit(params.limit)
        .populate('mandiId', 'name district state coordinatesVerified')
        .populate('cropId', 'name localName category')
        .select('-__v')
        .lean(),
      MandiPrice.countDocuments(filter),
    ]);

    return successResponse(res, prices, 200, {
      page: params.page,
      limit: params.limit,
      total,
      totalPages: Math.ceil(total / params.limit),
      locationContext: {
        requestedState: params.state,
        requestedDistrict: params.district,
        requestedSubDistrict: params.subDistrict,
        matchedMandisCount,
        subDistrictSupportedInDataset: false,
      },
      note: 'Prices include dataType field. SYNTHETIC_DEMO records are sample data, not official prices.',
    });
  } catch (e) {
    return next(e);
  }
};

mandiRouter.get('/mandi-prices', handleMandiPrices);
mandiRouter.get('/prices', handleMandiPrices);

// ─── 9. POST /routes/calculate (OSRM Road Distance & Cache) ────────────────────
mandiRouter.post(
  '/routes/calculate',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const schema = z.object({
        origin: z
          .object({
            latitude: z.number().min(-90).max(90),
            longitude: z.number().min(-180).max(180),
            label: z.string().optional(),
          })
          .optional(),
        destination: z
          .object({
            latitude: z.number().min(-90).max(90),
            longitude: z.number().min(-180).max(180),
            label: z.string().optional(),
          })
          .optional(),
        villageId: z.string().optional(),
        mandiId: z.string().optional(),
        forceFresh: z.boolean().optional(),
      });

      const body = schema.parse(req.body);

      // Origin GPS coordinates (direct ya Village ID se) resolve karte hain
      let originLat = body.origin?.latitude;
      let originLon = body.origin?.longitude;
      let originLabel = body.origin?.label;

      if (body.villageId) {
        if (!Types.ObjectId.isValid(body.villageId)) {
          return res.status(400).json({
            success: false,
            error: { code: 'VALIDATION_ERROR', message: 'Invalid villageId' },
          });
        }
        const v = await Village.findById(body.villageId).lean();
        if (!v) {
          return res.status(404).json({
            success: false,
            error: { code: 'NOT_FOUND', message: 'Village not found' },
          });
        }
        originLat = v.latitude;
        originLon = v.longitude;
        originLabel = `${v.name}, ${v.district}`;
      }

      // Destination GPS coordinates (direct ya Mandi ID se) resolve karte hain
      let destLat = body.destination?.latitude;
      let destLon = body.destination?.longitude;
      let destLabel = body.destination?.label;

      if (body.mandiId) {
        if (!Types.ObjectId.isValid(body.mandiId)) {
          return res.status(400).json({
            success: false,
            error: { code: 'VALIDATION_ERROR', message: 'Invalid mandiId' },
          });
        }
        const m = await Mandi.findById(body.mandiId).lean();
        if (!m) {
          return res.status(404).json({
            success: false,
            error: { code: 'NOT_FOUND', message: 'Mandi not found' },
          });
        }
        destLat = m.latitude;
        destLon = m.longitude;
        destLabel = m.name;
      }

      if (
        originLat === undefined ||
        originLon === undefined ||
        destLat === undefined ||
        destLon === undefined
      ) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Both origin and destination coordinates (or IDs) must be supplied',
          },
        });
      }

      const routeResult = await calculateRoute(
        { latitude: originLat, longitude: originLon, label: originLabel },
        { latitude: destLat, longitude: destLon, label: destLabel },
        { bypassCache: body.forceFresh }
      );

      return successResponse(res, routeResult);
    } catch (e) {
      return next(e);
    }
  }
);

// ─── 10. GET /transport/rates (Active Vehicle Freight Rates List) ──────────────
mandiRouter.get(
  '/transport/rates',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const state = req.query.state ? String(req.query.state) : undefined;
      const rates = await getTransportRates(state);
      return successResponse(res, rates);
    } catch (e) {
      return next(e);
    }
  }
);

// ─── 11. POST /transport/estimate (Multi-Scenario Bhada Estimation) ─────────────
mandiRouter.post(
  '/transport/estimate',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const schema = z.object({
        distanceKm: z.number().positive('Distance must be > 0'),
        quantityQuintals: z.number().positive('Quantity must be > 0'),
        vehicleType: z
          .enum(['MINI_TRUCK', 'TRACTOR_TROLLEY', 'TRUCK_14_FEET', 'TRUCK_32_FEET', 'OTHER'])
          .optional(),
        state: z.string().optional(),
        roundTripMultiplier: z.number().positive().default(1.0),
      });

      const body = schema.parse(req.body);
      const calculation = await calculateTransportCost({
        distanceKm: body.distanceKm,
        quantityQuintals: body.quantityQuintals,
        vehicleType: body.vehicleType as VehicleType,
        state: body.state,
        roundTripMultiplier: body.roundTripMultiplier,
      });

      return successResponse(res, calculation);
    } catch (e) {
      return next(e);
    }
  }
);

// ─── 12. POST /mandi-decision/compare (Smart Mandi Decision Engine Run) ──────────
mandiRouter.post(
  '/mandi-decision/compare',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const schema = z.object({
        origin: z
          .object({
            latitude: z.number().min(-90).max(90),
            longitude: z.number().min(-180).max(180),
            label: z.string().optional(),
          })
          .optional(),
        villageId: z.string().optional(),
        state: z.string().optional(),
        district: z.string().optional(),
        subDistrict: z.string().optional(),
        villageName: z.string().optional(),
        searchScope: z.enum(['LOCAL', 'ALL_INDIA']).optional(),
        cropId: z.string().min(1, 'cropId is required'),
        variety: z.string().optional(),
        quantityQuintals: z.number().positive('Quantity must be > 0'),
        maxDistanceKm: z.number().positive().optional(),
        scenario: z.enum(['LOW', 'AVERAGE', 'HIGH']).default('AVERAGE'),
        vehicleType: z
          .enum(['MINI_TRUCK', 'TRACTOR_TROLLEY', 'TRUCK_14_FEET', 'TRUCK_32_FEET', 'OTHER'])
          .optional(),
        otherCostsPerQuintal: z.number().nonnegative().optional(),
        allowSynthetic: z.boolean().default(false),
      });

      const body = schema.parse(req.body);
      const decision = await executeSmartMandiDecision({
        ...body,
        vehicleType: body.vehicleType as VehicleType,
        userId: req.user ? String(req.user._id) : undefined,
      });

      return successResponse(res, decision);
    } catch (e) {
      return next(e);
    }
  }
);

// ─── 13. POST /mandi-decision/confirm (Farmer Ka Chosen Mandi Decision Save) ───
mandiRouter.post(
  '/mandi-decision/confirm',
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const schema = z.object({
        decisionId: z.string().optional(),
        cropId: z.string().optional(),
        cropName: z.string().min(1, 'cropName is required'),
        quantityQuintals: z.number().positive('Quantity must be > 0'),
        mandiId: z.string().optional(),
        mandiName: z.string().min(1, 'mandiName is required'),
        district: z.string().optional(),
        state: z.string().optional(),
        vehicleType: z.string().default('Mini Truck'),
        distanceKm: z.number().nullable().optional(),
        quotedPricePerQ: z.number().positive('Mandi price must be positive'),
        transportPerQ: z.number().nonnegative('Transport cost cannot be negative'),
        netRealizationPerQ: z.number(),
        netTotalInr: z.number(),
        villageName: z.string().optional(),
      });

      const body = schema.parse(req.body);

      const confirmed = await ConfirmedDecision.create({
        userId: req.user ? new Types.ObjectId(req.user._id) : undefined,
        decisionId: body.decisionId && Types.ObjectId.isValid(body.decisionId)
          ? new Types.ObjectId(body.decisionId)
          : undefined,
        cropId: body.cropId && Types.ObjectId.isValid(body.cropId)
          ? new Types.ObjectId(body.cropId)
          : undefined,
        cropName: body.cropName,
        quantityQuintals: body.quantityQuintals,
        mandiId: body.mandiId && Types.ObjectId.isValid(body.mandiId)
          ? new Types.ObjectId(body.mandiId)
          : undefined,
        mandiName: body.mandiName,
        district: body.district || '',
        state: body.state || '',
        vehicleType: body.vehicleType,
        distanceKm: body.distanceKm ?? null,
        quotedPricePerQ: body.quotedPricePerQ,
        transportPerQ: body.transportPerQ,
        netRealizationPerQ: body.netRealizationPerQ,
        netTotalInr: body.netTotalInr,
        villageName: body.villageName || 'Kukrail, Lucknow',
        confirmedAt: new Date(),
        status: 'CONFIRMED',
      });

      return successResponse(res, confirmed, 201);
    } catch (e) {
      return next(e);
    }
  }
);

// ─── 14. GET /mandi-decision/confirmed (Logged-In User Ka Latest Decision) ─────
mandiRouter.get(
  '/mandi-decision/confirmed',
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      // Multi-user isolation: bina login kisi bhi doosre farmer ka decision return nahi hoga
      if (!req.user) {
        return successResponse(res, null);
      }

      // Logged-in farmer ko sirf uska apna latest confirmed decision dikhta hai
      const confirmed = await ConfirmedDecision.findOne({ userId: req.user._id })
        .sort({ confirmedAt: -1 })
        .select('-__v')
        .lean();

      return successResponse(res, confirmed || null);
    } catch (e) {
      return next(e);
    }
  }
);

// ─── 15. GET /mandi-decision/:id (Saved Comparison Evaluation Fetch) ────────────
mandiRouter.get(
  '/mandi-decision/:id',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      if (!Types.ObjectId.isValid(id)) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Decision not found' },
        });
      }
      const doc = await DecisionResult.findById(id).select('-__v').lean();
      if (!doc) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Decision result not found' },
        });
      }
      return successResponse(res, doc);
    } catch (e) {
      return next(e);
    }
  }
);

// ─── 16. POST /admin/data-sync/mandi-prices (Admin OGD API Sync Trigger) ───────
mandiRouter.post(
  '/admin/data-sync/mandi-prices',
  adminGuard,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const state = req.body.state || 'Uttar Pradesh';
      const limit = Number(req.body.limit) || 50;
      const offset = Number(req.body.offset) || 0;
      const result = await syncOgdMandiPrices(state, limit, {
        offset,
        triggeredBy: req.user ? `USER_${req.user._id}` : 'ADMIN_API_KEY',
      });
      return successResponse(res, result, 200);
    } catch (e) {
      return next(e);
    }
  }
);

// ─── 17. GET /admin/data-sync/logs (Admin Data Sync Audit Logs) ─────────────────
mandiRouter.get(
  '/admin/data-sync/logs',
  adminGuard,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { page, limit } = paginationSchema.parse(req.query);
      const filter: Record<string, unknown> = {};
      if (req.query.syncType) filter.syncType = req.query.syncType;
      if (req.query.status) filter.status = req.query.status;

      const [logs, total] = await Promise.all([
        DataSyncLog.find(filter)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .select('-__v')
          .lean(),
        DataSyncLog.countDocuments(filter),
      ]);

      return successResponse(res, logs, 200, {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      });
    } catch (e) {
      return next(e);
    }
  }
);

// ─── 18. POST /admin/data-sync/csv-import (Admin CSV Bulk Price Import) ─────────
mandiRouter.post(
  '/admin/data-sync/csv-import',
  adminGuard,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const csvContent = req.body.csvContent;
      if (!csvContent || typeof csvContent !== 'string') {
        return res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'csvContent string is required' },
        });
      }

      const result = await importMandiPricesCsv(csvContent, {
        sourceName: req.body.sourceName || 'Admin CSV Import',
        triggeredBy: req.user ? `USER_${req.user._id}` : 'ADMIN_API_KEY',
      });

      return successResponse(res, result, 200);
    } catch (e) {
      return next(e);
    }
  }
);

// ─── 19. POST /mandi-comparison (Legacy Manual Cost Comparison Route) ───────────
const comparisonSchema = z.object({
  cropId: z.string().min(1),
  quantityQuintals: z.number().positive('Quantity must be greater than 0'),
  mandiEntries: z
    .array(
      z.object({
        mandiId: z.string().min(1),
        transportCostInr: z.number().nonnegative('Transport cost cannot be negative').nullable(),
        otherCostsInr: z.number().nonnegative('Other costs cannot be negative').nullable(),
      })
    )
    .min(1, 'At least one mandi entry is required')
    .max(10, 'At most 10 mandis can be compared'),
});

mandiRouter.post(
  '/mandi-comparison',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = comparisonSchema.parse(req.body);
      const result = await compareMandis(input);
      return successResponse(res, result);
    } catch (e) {
      return next(e);
    }
  }
);

// ─── 20. GET /mandi/ogd-status (Legacy OGD Gateway Health Check) ───────────────
mandiRouter.get(
  '/mandi/ogd-status',
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const status = await checkOgdStatus();
      return successResponse(res, status, 200);
    } catch (e) {
      return next(e);
    }
  }
);

// ─── 21. POST /mandi/ogd-sync (Legacy OGD Sync Route) ────────────────────────────
mandiRouter.post(
  '/mandi/ogd-sync',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const state = req.body.state || 'Madhya Pradesh';
      const limit = Number(req.body.limit) || 20;
      const result = await syncOgdMandiPrices(state, limit);
      return successResponse(res, result, 200);
    } catch (e) {
      return next(e);
    }
  }
);
