/**
 * ============================================================================
 * MODULE: Smart Mandi Decision Engine (`mandi-decision.service.ts`)
 * PURPOSE: Farmer ki bechne ki fasal ke liye sabse zyada net kamai (Net Realization)
 *          dene wali mandis compare karke transparently rank karta hai.
 *
 * END-TO-END WORKFLOW:
 *   1. Validation (quantity > 0, scenario, maxDistanceKm).
 *   2. Crop resolve (`Crop` model se ID ya naam ke base par).
 *   3. Origin resolve (Village coordinates / GPS / District centroid — bina fake GPS ke).
 *   4. Candidate Mandis filter (`LOCAL` district -> state fallback vs `ALL_INDIA`).
 *   5. Har mandi par latest `MandiPrice` + `calculateRoute` (OSRM) + `calculateTransportCost`
 *      aur formula: `Net Realization = (ModalPrice * Quantity) - Transport - OtherCosts`.
 *   6. Deterministic ranking + `dataQualityScore` & disclosures.
 *   7. Result persistence in `DecisionResult` collection.
 * ============================================================================
 */

import { Types } from 'mongoose';
import { Mandi, IMandi } from '../../models/Mandi';
import { Crop, ICrop } from '../../models/Crop';
import { Village } from '../../models/Village';
import { MandiPrice } from '../../models/MandiPrice';
import { DecisionResult, IDecisionResult, DecisionMandiBreakdown } from '../../models/DecisionResult';
import { calculateRoute } from './routing.service';
import { calculateTransportCost } from './transport.service';
import { buildMandiFilter, escapeRegExp } from './mandi-location.helper';
import { checkFreshness } from '../../shared/provenance';
import { ValidationError, NotFoundError } from '../../shared/errors';
import { VehicleType } from '../../models/TransportRate';
import { config } from '../../config/env';

export interface SmartMandiDecisionInput {
  origin?: {
    latitude: number;
    longitude: number;
    label?: string;
  };
  villageId?: string;
  state?: string;
  district?: string;
  subDistrict?: string;
  villageName?: string;
  searchScope?: 'LOCAL' | 'ALL_INDIA';
  cropId: string;
  variety?: string;
  quantityQuintals: number;
  maxDistanceKm?: number;
  scenario?: 'LOW' | 'AVERAGE' | 'HIGH';
  vehicleType?: VehicleType;
  otherCostsPerQuintal?: number;
  allowSynthetic?: boolean;
  userId?: string;
}

export interface SmartMandiLocationContext {
  searchScope: 'LOCAL' | 'ALL_INDIA';
  requestedState?: string;
  requestedDistrict?: string;
  requestedSubDistrict?: string;
  villageName?: string;
  effectiveLevel: 'SUB_DISTRICT' | 'DISTRICT' | 'STATE_FALLBACK' | 'ALL_INDIA' | 'ORIGIN_RADIUS';
  subDistrictSupportedInDataset: boolean;
  hasOriginCoordinates: boolean;
  disclosure?: string;
}

export interface SmartMandiDecisionOutput {
  decisionId: string;
  origin: {
    latitude: number | null;
    longitude: number | null;
    villageName: string;
    villageId?: string;
  };
  crop: {
    id: string;
    name: string;
    variety?: string;
  };
  quantityQuintals: number;
  scenario: 'LOW' | 'AVERAGE' | 'HIGH';
  locationContext?: SmartMandiLocationContext;
  recommendedMandi: {
    mandiId: string;
    mandiName: string;
    district: string;
    distanceKm: number | null;
    estimatedNetRealizationInr: number | null;
    netRealizationPerQuintalInr: number | null;
  } | null;
  mandis: DecisionMandiBreakdown[];
  disclaimer: string;
  generatedAt: string;
}

/**
 * Smart Mandi Decision Engine run karta hai aur har eligible mandi ke liye price,
 * OSRM road route, vehicle transport cost aur net realization compute karta hai.
 */
export async function executeSmartMandiDecision(
  input: SmartMandiDecisionInput
): Promise<SmartMandiDecisionOutput> {
  // 1. Basic input validation aur default search settings set karte hain
  if (!input.quantityQuintals || input.quantityQuintals <= 0) {
    throw new ValidationError('Quantity must be greater than 0 quintals');
  }

  const scenario = input.scenario || 'AVERAGE';
  const otherCostsPerQuintal = Math.max(0, input.otherCostsPerQuintal || 0);
  const maxDistanceKm = input.maxDistanceKm && input.maxDistanceKm > 0 ? input.maxDistanceKm : 150;
  const searchScope: 'LOCAL' | 'ALL_INDIA' =
    input.searchScope || (input.state || input.district ? 'LOCAL' : 'ALL_INDIA');

  // 2. Crop resolve karte hain (ObjectId se ya crop name case-insensitive search se)
  let crop: ICrop | null = null;
  if (Types.ObjectId.isValid(input.cropId)) {
    crop = await Crop.findById(input.cropId);
  } else {
    crop = await Crop.findOne({
      name: { $regex: new RegExp(`^${escapeRegExp(input.cropId.trim())}$`, 'i') },
    });
  }

  if (!crop) {
    throw new NotFoundError('Crop');
  }

  // 3. Farmer ka Origin resolve karte hain (Village ID, GPS, ya Administrative District)
  let originLat: number | null = null;
  let originLon: number | null = null;
  let originVillageName = 'Regional Farm Center, Lucknow';
  let resolvedVillageId: Types.ObjectId | undefined = undefined;
  let preferredMandiIds: Types.ObjectId[] = [];
  let hasOriginCoordinates = false;

  if (input.villageId) {
    if (!Types.ObjectId.isValid(input.villageId)) {
      throw new ValidationError('Invalid villageId format');
    }
    const village = await Village.findById(input.villageId);
    if (!village) {
      throw new NotFoundError('Village');
    }
    originLat = village.latitude ?? 26.8467;
    originLon = village.longitude ?? 80.9462;
    originVillageName = `${village.name}, ${village.district}`;
    resolvedVillageId = village._id as Types.ObjectId;
    hasOriginCoordinates = true;
    if (Array.isArray(village.nearbyMandiIds) && village.nearbyMandiIds.length > 0) {
      preferredMandiIds = village.nearbyMandiIds
        .filter((id) => Types.ObjectId.isValid(id))
        .map((id) => new Types.ObjectId(id));
    }
  } else if (input.origin) {
    if (typeof input.origin.latitude !== 'number' || typeof input.origin.longitude !== 'number') {
      throw new ValidationError('Origin latitude and longitude must be valid numbers');
    }
    originLat = input.origin.latitude;
    originLon = input.origin.longitude;
    originVillageName = input.origin.label || `${originLat.toFixed(4)}, ${originLon.toFixed(4)}`;
    hasOriginCoordinates = true;
  } else if (input.state || input.district || input.villageName) {
    const labelParts = [
      input.villageName?.trim(),
      input.subDistrict?.trim(),
      input.district?.trim(),
      input.state?.trim(),
    ].filter(Boolean);
    originVillageName = labelParts.join(', ') || 'Selected Location';

    // Selected district/state mein verified Village ya verified Mandi se real GPS coordinates resolve karne ki koshish karte hain
    if (input.district) {
      const localFilter = buildMandiFilter({ state: input.state, district: input.district });
      const [localVillage, localVerifiedMandi] = await Promise.all([
        Village.findOne({ ...localFilter, latitude: { $ne: null }, longitude: { $ne: null } }).lean(),
        Mandi.findOne({
          ...localFilter,
          coordinatesVerified: true,
          latitude: { $ne: null },
          longitude: { $ne: null },
        }).lean(),
      ]);
      if (localVillage?.latitude != null && localVillage?.longitude != null) {
        originLat = localVillage.latitude;
        originLon = localVillage.longitude;
        hasOriginCoordinates = true;
      } else if (localVerifiedMandi?.latitude != null && localVerifiedMandi?.longitude != null) {
        originLat = localVerifiedMandi.latitude;
        originLon = localVerifiedMandi.longitude;
        hasOriginCoordinates = true;
      }
    }
  } else {
    // Legacy callers jo origin, villageId aur location dono nahi bhejte unke liye default regional coordinates
    originLat = 26.8467;
    originLon = 80.9462;
    hasOriginCoordinates = true;
  }

  // 4. Candidate Mandis identify karte hain (LOCAL vs ALL_INDIA)
  let candidateMandis: IMandi[] = [];
  let effectiveLevel: SmartMandiLocationContext['effectiveLevel'] =
    searchScope === 'ALL_INDIA' ? 'ALL_INDIA' : input.district ? 'DISTRICT' : 'STATE_FALLBACK';
  let locationDisclosure: string | undefined;

  if (preferredMandiIds.length > 0 && searchScope !== 'ALL_INDIA') {
    candidateMandis = await Mandi.find({
      _id: { $in: preferredMandiIds },
      isActive: true,
    }).lean();
  }

  // 4b. Un sabhi mandis ki IDs nikalte hain jahan is crop ka price record maujood hai
  const priceFilterForCandidates: Record<string, unknown> = {
    cropId: crop._id,
  };
  if (!input.allowSynthetic) {
    priceFilterForCandidates.dataType = { $ne: 'SYNTHETIC_DEMO' };
  }
  const pricedMandiIds = await MandiPrice.find(priceFilterForCandidates).distinct('mandiId');

  const isLocalFilteredSearch = Boolean(
    searchScope === 'LOCAL' && (input.state?.trim() || input.district?.trim())
  );

  if (isLocalFilteredSearch && pricedMandiIds.length > 0) {
    // Pehle exact selected State + District mein LGD/OGD aliases normalize karke mandis dhoondhte hain
    const primaryFilter = buildMandiFilter({
      state: input.state,
      district: input.district,
    });
    const localVerified = await Mandi.find({
      ...primaryFilter,
      _id: { $in: pricedMandiIds },
      coordinatesVerified: true,
    })
      .limit(12)
      .lean();
    const localUnverified = await Mandi.find({
      ...primaryFilter,
      _id: { $in: pricedMandiIds, $nin: localVerified.map((m) => m._id) },
    })
      .limit(18)
      .lean();
    candidateMandis = [...localVerified, ...localUnverified];

    if (input.subDistrict?.trim()) {
      const subRx = new RegExp(escapeRegExp(input.subDistrict.trim()), 'i');
      const hasSubMatch = candidateMandis.some((m) => subRx.test(m.name));
      if (hasSubMatch) {
        candidateMandis.sort((a, b) => Number(subRx.test(b.name)) - Number(subRx.test(a.name)));
      }
      locationDisclosure =
        'Mandi records index State and District (no separate sub-district/tehsil field); showing available markets for your selected District.';
    }

    // Agar District mein 0 priced mandis mile aur State diya gaya hai toh transparently State level par fallback karte hain
    if (candidateMandis.length === 0 && input.district?.trim() && input.state?.trim()) {
      const stateFilter = buildMandiFilter({ state: input.state });
      const stateVerified = await Mandi.find({
        ...stateFilter,
        _id: { $in: pricedMandiIds },
        coordinatesVerified: true,
      })
        .limit(12)
        .lean();
      const stateUnverified = await Mandi.find({
        ...stateFilter,
        _id: { $in: pricedMandiIds, $nin: stateVerified.map((m) => m._id) },
      })
        .limit(18)
        .lean();
      candidateMandis = [...stateVerified, ...stateUnverified];
      effectiveLevel = 'STATE_FALLBACK';
      if (candidateMandis.length > 0) {
        locationDisclosure = `No mandi price records found for ${crop.name} in ${input.district}; showing available markets across ${input.state}.`;
      } else {
        locationDisclosure = `No mandi price records found for ${crop.name} in ${input.state}.`;
      }
    }
  } else {
    if (pricedMandiIds.length > 0) {
      // Pehle verified-coordinate mandis, phir unverified priced mandis taaki sabhi crops visible rahein
      const verifiedPriced = await Mandi.find({
        _id: { $in: pricedMandiIds, $nin: candidateMandis.map((m) => m._id) },
        isActive: true,
        coordinatesVerified: true,
      })
        .limit(12)
        .lean();
      candidateMandis = [...candidateMandis, ...verifiedPriced];

      if (candidateMandis.length < 24) {
        const unverifiedPriced = await Mandi.find({
          _id: { $in: pricedMandiIds, $nin: candidateMandis.map((m) => m._id) },
          isActive: true,
        })
          .limit(24 - candidateMandis.length)
          .lean();
        candidateMandis = [...candidateMandis, ...unverifiedPriced];
      }
    }

    // Sirf tab nearby radius fallback lagayein jab State/District filter na ho aur kam mandis mili hon
    if (!isLocalFilteredSearch && candidateMandis.length < 5 && hasOriginCoordinates && originLat != null && originLon != null) {
      const deltaDeg = Math.min(2.5, Math.max(0.8, (maxDistanceKm * 1.3) / 111));
      const nearbyMandis = await Mandi.find({
        _id: { $nin: candidateMandis.map((m) => m._id) },
        isActive: true,
        coordinatesVerified: true,
        latitude: { $gte: originLat - deltaDeg, $lte: originLat + deltaDeg },
        longitude: { $gte: originLon - deltaDeg, $lte: originLon + deltaDeg },
      })
        .limit(6)
        .lean();

      candidateMandis = [...candidateMandis, ...nearbyMandis];
    }

    if (!isLocalFilteredSearch && candidateMandis.length < 3 && pricedMandiIds.length === 0) {
      const additional = await Mandi.find({
        _id: { $nin: candidateMandis.map((m) => m._id) },
        isActive: true,
      })
        .limit(5)
        .lean();

      candidateMandis = [...candidateMandis, ...additional];
    }
  }

  if (candidateMandis.length === 0 && !isLocalFilteredSearch && pricedMandiIds.length === 0) {
    throw new ValidationError('No active mandis found in region for evaluation');
  }

  const locationContext: SmartMandiLocationContext = {
    searchScope,
    requestedState: input.state?.trim() || undefined,
    requestedDistrict: input.district?.trim() || undefined,
    requestedSubDistrict: input.subDistrict?.trim() || undefined,
    villageName: input.villageName?.trim() || undefined,
    effectiveLevel:
      isLocalFilteredSearch
        ? effectiveLevel
        : input.origin || input.villageId
        ? searchScope === 'ALL_INDIA'
          ? 'ALL_INDIA'
          : 'ORIGIN_RADIUS'
        : 'ALL_INDIA',
    subDistrictSupportedInDataset: false,
    hasOriginCoordinates,
    disclosure: locationDisclosure,
  };

  if (candidateMandis.length === 0) {
    const emptyDisclaimer =
      'Estimated Net Realization represents estimated take-home sale proceeds (gross market realization minus transport and marketing costs). Always verify live arrivals directly before dispatch.';
    const decisionDoc = await DecisionResult.create({
      userId: input.userId ? new Types.ObjectId(input.userId) : undefined,
      villageId: resolvedVillageId,
      villageName: originVillageName,
      originCoordinates: {
        latitude: originLat ?? 0,
        longitude: originLon ?? 0,
      },
      cropId: crop._id as Types.ObjectId,
      cropName: crop.name,
      variety: input.variety,
      quantityQuintals: input.quantityQuintals,
      mandis: [],
      disclaimer: emptyDisclaimer,
      generatedAt: new Date(),
    });
    return {
      decisionId: decisionDoc._id.toString(),
      origin: {
        latitude: originLat,
        longitude: originLon,
        villageName: originVillageName,
        villageId: resolvedVillageId?.toString(),
      },
      crop: {
        id: (crop._id as Types.ObjectId).toString(),
        name: crop.name,
        variety: input.variety,
      },
      quantityQuintals: input.quantityQuintals,
      scenario,
      locationContext,
      recommendedMandi: null,
      mandis: [],
      disclaimer: emptyDisclaimer,
      generatedAt: decisionDoc.generatedAt.toISOString(),
    };
  }

  // 5. Har candidate mandi ko Promise.all se concurrently evaluate karte hain (fast latency)
  const candidateResults = await Promise.all(
    candidateMandis.map(async (mandi): Promise<DecisionMandiBreakdown | null> => {
      // Coordinate verification: kabhi fallback Lucknow centroid ya unverified GPS par route na chalayein
      const isLucknowCentroid =
        typeof mandi.latitude === 'number' &&
        typeof mandi.longitude === 'number' &&
        Math.abs(mandi.latitude - 26.8467) < 0.001 &&
        Math.abs(mandi.longitude - 80.9462) < 0.001;
      const isNonLucknowCentroid = isLucknowCentroid && mandi.district !== 'Lucknow';

      const hasValidCoords =
        typeof mandi.latitude === 'number' &&
        typeof mandi.longitude === 'number' &&
        mandi.latitude >= 8 &&
        mandi.latitude <= 37 &&
        mandi.longitude >= 68 &&
        mandi.longitude <= 97 &&
        mandi.coordinatesVerified === true &&
        !isNonLucknowCentroid;

      // Is crop aur mandi ke liye latest `MandiPrice` check karte hain
      const priceFilter: Record<string, unknown> = {
        mandiId: mandi._id,
        cropId: crop!._id,
      };
      if (!input.allowSynthetic) {
        priceFilter.dataType = { $ne: 'SYNTHETIC_DEMO' };
      }
      if (input.variety) {
        priceFilter.variety = input.variety;
      }

      let price = await MandiPrice.findOne(priceFilter)
        .sort({ observationDate: -1 })
        .lean();

      // Agar specific variety nahi mili toh usi crop/mandi ki kisi bhi variety par fallback karein
      if (!price && input.variety) {
        const fallbackFilter: Record<string, unknown> = {
          mandiId: mandi._id,
          cropId: crop!._id,
        };
        if (!input.allowSynthetic) {
          fallbackFilter.dataType = { $ne: 'SYNTHETIC_DEMO' };
        }
        price = await MandiPrice.findOne(fallbackFilter)
          .sort({ observationDate: -1 })
          .lean();
      }

      let modalPriceInr: number | null = null;
      let minPriceInr: number | null = null;
      let maxPriceInr: number | null = null;
      let priceObservationDate: Date | null = null;
      let priceDataType = 'NO_DATA';
      let isPriceStale = false;
      let priceAgeHours: number | null = null;

      if (price && typeof price.modalPriceInr === 'number' && price.modalPriceInr > 0) {
        modalPriceInr = price.modalPriceInr;
        minPriceInr = price.minPriceInr ?? price.modalPriceInr;
        maxPriceInr = price.maxPriceInr ?? price.modalPriceInr;
        priceObservationDate = price.observationDate;
        priceDataType = price.dataType;
        const freshness = checkFreshness(price.observationDate, config.PRICE_STALE_AFTER_HOURS);
        isPriceStale = freshness.isStale;
        priceAgeHours = freshness.ageHours;
      }

      // Agar mandi ya origin GPS missing/unverified ho toh `distanceKm: null` rakhte hain — fake distance kabhi nahi banate
      if (!hasValidCoords || !hasOriginCoordinates || originLat === null || originLon === null) {
        return {
          mandiId: mandi._id as Types.ObjectId,
          mandiName: mandi.name,
          district: mandi.district,
          state: mandi.state,
          distanceKm: null,
          durationMinutes: null,
          routingProvider: hasValidCoords ? 'origin_unverified' : 'unverified_coordinates',
          coordinatesVerified: hasValidCoords,
          isRouteApproximate: true,
          dataQualityScore: 0,
          reliabilityIndicator: 'INSUFFICIENT_DATA',
          qualityDisclosures: [
            hasValidCoords
              ? 'Origin Coordinates: Origin location coordinates unavailable. Showing reported mandi price without transport deduction.'
              : 'Coordinates: Physical coordinates unverified or missing. Road route cannot be computed.',
          ],
          confidenceScore: 0,
          modalPriceInr,
          minPriceInr,
          maxPriceInr,
          priceObservationDate,
          priceDataType,
          isPriceStale,
          priceAgeHours,
          vehicleRecommendation: {
            vehicleType: 'NONE',
            displayName: 'No Vehicle Assigned',
            capacityRange: 'N/A',
            fitsQuantity: false,
            tripsNeeded: 0,
            scenario,
            ratePerKm: 0,
            loadingCharges: 0,
            unloadingCharges: 0,
            totalTransportCostInr: 0,
            costPerQuintalInr: 0,
          },
          grossSaleValueInr: modalPriceInr ? Math.round(modalPriceInr * input.quantityQuintals) : null,
          totalTransportCostInr: null,
          otherSellingCostsInr: null,
          estimatedNetRealizationInr: null,
          netRealizationPerQuintalInr: null,
          rank: 999,
          status: 'INCOMPLETE',
          missingFields: ['coordinates'],
        };
      }

      // Verified physical GPS coordinates ke beech road route calculate karte hain
      const route = await calculateRoute(
        {
          latitude: originLat,
          longitude: originLon,
          label: originVillageName,
          villageId: resolvedVillageId,
        },
        {
          latitude: mandi.latitude as number,
          longitude: mandi.longitude as number,
          label: mandi.name,
          mandiId: mandi._id as Types.ObjectId,
        }
      );

      // Routing Fallback Policy:
      // Smart Mandi recommendation sirf asli OSRM road distance use karta hai.
      // Agar OSRM fail ho ya road distance na mile toh `distanceKm: null` aur
      // `ROUTE_UNAVAILABLE` mark karte hain — transport cost mein fake distance nahi dalte.
      if (route.distanceKm === null || route.provider === 'route_unavailable') {
        return {
          mandiId: mandi._id as Types.ObjectId,
          mandiName: mandi.name,
          district: mandi.district,
          state: mandi.state,
          distanceKm: null,
          durationMinutes: null,
          routingProvider: 'route_unavailable',
          coordinatesVerified: mandi.coordinatesVerified ?? true,
          isRouteApproximate: true,
          dataQualityScore: 0,
          reliabilityIndicator: 'INSUFFICIENT_DATA',
          qualityDisclosures: [
            'Route: Road routing service unavailable. Transport cost cannot be reliably computed without real road routing.',
          ],
          confidenceScore: 0,
          modalPriceInr,
          minPriceInr,
          maxPriceInr,
          priceObservationDate,
          priceDataType,
          isPriceStale,
          priceAgeHours,
          vehicleRecommendation: {
            vehicleType: 'NONE',
            displayName: 'No Vehicle Assigned',
            capacityRange: 'N/A',
            fitsQuantity: false,
            tripsNeeded: 0,
            scenario,
            ratePerKm: 0,
            loadingCharges: 0,
            unloadingCharges: 0,
            totalTransportCostInr: 0,
            costPerQuintalInr: 0,
          },
          grossSaleValueInr: modalPriceInr ? Math.round(modalPriceInr * input.quantityQuintals) : null,
          totalTransportCostInr: null,
          otherSellingCostsInr: null,
          estimatedNetRealizationInr: null,
          netRealizationPerQuintalInr: null,
          rank: 999,
          status: 'ROUTE_UNAVAILABLE',
          missingFields: ['route'],
        };
      }

      // Jab radius filter active ho aur distance maxDistanceKm se zyada ho toh skip karte hain
      const shouldApplyDistanceCap =
        input.maxDistanceKm != null ||
        (searchScope === 'LOCAL' && !input.state && !input.district);
      if (shouldApplyDistanceCap && route.distanceKm > maxDistanceKm && candidateMandis.length > 1) {
        return null;
      }

      // Selected scenario ke mutabik vehicle transport bhada compute karte hain
      const transportCalc = await calculateTransportCost({
        distanceKm: route.distanceKm,
        quantityQuintals: input.quantityQuintals,
        vehicleType: input.vehicleType,
        state: mandi.state,
      });
      const rec = transportCalc.recommended;
      const scenarioKey = scenario.toLowerCase() as 'low' | 'average' | 'high';
      const scCost = rec.scenarios[scenarioKey];

      // Gross Value aur Net Realization arithmetic calculate karte hain
      const missingFields: string[] = [];
      let grossSaleValueInr: number | null = null;
      let estimatedNetRealizationInr: number | null = null;
      let netRealizationPerQuintalInr: number | null = null;
      const totalTransportCostInr = scCost.totalCost;
      const otherSellingCostsInr = Math.round(otherCostsPerQuintal * input.quantityQuintals);

      if (modalPriceInr !== null) {
        grossSaleValueInr = Math.round(modalPriceInr * input.quantityQuintals);
        estimatedNetRealizationInr = Math.round(
          grossSaleValueInr - totalTransportCostInr - otherSellingCostsInr
        );
        netRealizationPerQuintalInr =
          Math.round((estimatedNetRealizationInr / input.quantityQuintals) * 100) / 100;
      } else {
        missingFields.push('modalPrice');
      }

      const status = modalPriceInr === null ? 'NO_PRICE_DATA' : 'COMPLETE';
      const isRouteApproximate = route.provider !== 'osrm';

      // Recommendation Reliability Indicator aur Data Quality Score (0 se 100)
      const qualityDisclosures: string[] = [];
      let dataQualityScore = 100;

      if (route.provider !== 'osrm') {
        dataQualityScore -= 25;
        qualityDisclosures.push('Route: Geodesic Haversine road estimate (1.25x tortuosity)');
      }
      if (isPriceStale) {
        dataQualityScore -= 20;
        qualityDisclosures.push(
          `Price Freshness: Observation is stale (${priceAgeHours ?? 'N/A'} hrs old > ${config.PRICE_STALE_AFTER_HOURS} hr threshold)`
        );
      }
      if (priceDataType === 'SYNTHETIC_DEMO') {
        dataQualityScore -= 30;
        qualityDisclosures.push('Price Provenance: Synthetic demonstration fixture (not verified official)');
      }
      if (status === 'NO_PRICE_DATA') {
        dataQualityScore = 0;
        qualityDisclosures.push('Price Data: No active price reported for this commodity');
      }

      dataQualityScore = Math.max(0, Math.min(100, dataQualityScore));

      let reliabilityIndicator: 'HIGH' | 'MEDIUM' | 'LOW' | 'INSUFFICIENT_DATA';
      if (status === 'NO_PRICE_DATA') {
        reliabilityIndicator = 'INSUFFICIENT_DATA';
      } else if (dataQualityScore >= 85) {
        reliabilityIndicator = 'HIGH';
      } else if (dataQualityScore >= 65) {
        reliabilityIndicator = 'MEDIUM';
      } else {
        reliabilityIndicator = 'LOW';
      }

      return {
        mandiId: mandi._id as Types.ObjectId,
        mandiName: mandi.name,
        district: mandi.district,
        state: mandi.state,
        distanceKm: route.distanceKm,
        durationMinutes: route.durationMinutes,
        routingProvider: route.provider,
        coordinatesVerified: true,
        isRouteApproximate,
        dataQualityScore,
        reliabilityIndicator,
        qualityDisclosures,
        confidenceScore: dataQualityScore,
        modalPriceInr,
        minPriceInr,
        maxPriceInr,
        priceObservationDate,
        priceDataType,
        isPriceStale,
        priceAgeHours,
        vehicleRecommendation: {
          vehicleType: rec.vehicleType,
          displayName: rec.displayName,
          capacityRange: `${rec.capacityRange.min}–${rec.capacityRange.max}Q`,
          fitsQuantity: rec.fitsQuantity,
          tripsNeeded: rec.tripsNeeded,
          scenario,
          ratePerKm: scCost.ratePerKm,
          loadingCharges: Math.round(scCost.loadingUnloadingCost / 2),
          unloadingCharges: Math.round(scCost.loadingUnloadingCost / 2),
          totalTransportCostInr: scCost.totalCost,
          costPerQuintalInr: scCost.costPerQuintal,
        },
        grossSaleValueInr,
        totalTransportCostInr,
        otherSellingCostsInr,
        estimatedNetRealizationInr,
        netRealizationPerQuintalInr,
        rank: 1,
        status,
        missingFields,
      };
    })
  );

  const breakdowns: DecisionMandiBreakdown[] = candidateResults.filter(
    (b): b is DecisionMandiBreakdown => b !== null
  );

  // 6. Deterministic Ranking
  // Sabse zyada `estimatedNetRealizationInr` upar rakhte hain; unrouted mandis mein `modalPriceInr` se sort hota hai
  breakdowns.sort((a, b) => {
    if (a.estimatedNetRealizationInr === null && b.estimatedNetRealizationInr === null) {
      return (b.modalPriceInr ?? -1) - (a.modalPriceInr ?? -1);
    }
    if (a.estimatedNetRealizationInr === null) return 1;
    if (b.estimatedNetRealizationInr === null) return -1;
    return b.estimatedNetRealizationInr - a.estimatedNetRealizationInr;
  });

  // Final rank numbers (1, 2, 3...) assign karte hain
  breakdowns.forEach((item, index) => {
    item.rank = index + 1;
  });

  const bestMandi = breakdowns.find((b) => b.estimatedNetRealizationInr !== null) || null;

  const disclaimer =
    'Estimated Net Realization represents estimated take-home sale proceeds (gross market realization minus transport and marketing costs). ' +
    'It does not represent net agricultural profit as crop cultivation, seed, fertilizer, and farm labor costs are not deducted. ' +
    'Coordinates not verified by surveyor GPS are approximate regional centroids. ' +
    'Actual mandi prices, weighing charges, commission, and transporter negotiations may vary on arrival. ' +
    'Always verify live arrivals and quotes directly before dispatch.';

  // 7. Complete comparison result ko `DecisionResult` collection mein audit/history ke liye save karte hain
  const decisionDoc = await DecisionResult.create({
    userId: input.userId ? new Types.ObjectId(input.userId) : undefined,
    villageId: resolvedVillageId,
    villageName: originVillageName,
    originCoordinates: {
      latitude: originLat ?? 0,
      longitude: originLon ?? 0,
    },
    cropId: crop._id as Types.ObjectId,
    cropName: crop.name,
    variety: input.variety,
    quantityQuintals: input.quantityQuintals,
    recommendedMandiId: bestMandi ? bestMandi.mandiId : undefined,
    recommendedMandiName: bestMandi ? bestMandi.mandiName : undefined,
    bestEstimatedNetRealizationInr: bestMandi?.estimatedNetRealizationInr ?? undefined,
    bestNetRealizationPerQuintal: bestMandi?.netRealizationPerQuintalInr ?? undefined,
    mandis: breakdowns,
    disclaimer,
    generatedAt: new Date(),
  });

  return {
    decisionId: decisionDoc._id.toString(),
    origin: {
      latitude: originLat,
      longitude: originLon,
      villageName: originVillageName,
      villageId: resolvedVillageId?.toString(),
    },
    crop: {
      id: (crop._id as Types.ObjectId).toString(),
      name: crop.name,
      variety: input.variety,
    },
    quantityQuintals: input.quantityQuintals,
    scenario,
    locationContext,
    recommendedMandi: bestMandi
      ? {
          mandiId: bestMandi.mandiId.toString(),
          mandiName: bestMandi.mandiName,
          district: bestMandi.district,
          distanceKm: bestMandi.distanceKm,
          estimatedNetRealizationInr: bestMandi.estimatedNetRealizationInr,
          netRealizationPerQuintalInr: bestMandi.netRealizationPerQuintalInr,
        }
      : null,
    mandis: breakdowns,
    disclaimer,
    generatedAt: decisionDoc.generatedAt.toISOString(),
  };
}
