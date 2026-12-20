/**
 * ============================================================================
 * MODULE: Transport Rate & Cost Calculator (`transport.service.ts`)
 * PURPOSE: Fasalon ko mandi le jane ke liye vehicle selection aur multi-scenario
 *          (LOW / AVERAGE / HIGH) transport bhada compute karta hai.
 *
 * CONFIRMED BUSINESS FORMULA:
 *   - Vehicles: Mini Truck (<=20Q), Tractor Trolley (21–50Q),
 *               14 Feet Truck (51–80Q), 32 Feet Truck (81–150Q).
 *   - `Trips = CEIL(Quantity / MaxVehicleCapacity)`.
 *   - `TransportCost = (OneWayDistanceKm × RatePerKm × Trips) + (Quantity × 20) + (Quantity × 20)`
 *     (Loading ₹20/Q + Unloading ₹20/Q; ONE_WAY tariff mein return aur fuel shamil hai).
 * ============================================================================
 */

import { TransportRate, ITransportRate, VehicleType } from '../../models/TransportRate';
import { ValidationError } from '../../shared/errors';

export interface TransportScenarioCost {
  ratePerKm: number;
  loadingUnloadingCost: number;
  loadingCost: number;
  unloadingCost: number;
  distanceCost: number;
  totalCost: number;
  costPerQuintal: number;
}

export interface TransportCalculationResult {
  vehicleType: VehicleType;
  displayName: string;
  oneWayDistanceKm: number;
  roundTripDistanceKm: number;
  billableDistanceKm: number;
  quantityQuintals: number;
  capacityRange: { min: number; max: number };
  fitsQuantity: boolean;
  tripsNeeded: number;
  capacityUtilizationPercent: number;
  capacityWarning?: string;
  rateBasis: string;
  fuelIncluded: boolean;
  driverChargesIncluded: boolean;
  loadingCost: number;
  unloadingCost: number;
  isReturnTripIncluded: boolean;
  roundTripMultiplier: number;
  scenarios: {
    low: TransportScenarioCost;
    average: TransportScenarioCost;
    high: TransportScenarioCost;
  };
  sourceReference: string;
  isVerified: boolean;
  notes: string[];
}

export const DEFAULT_TRANSPORT_RATES = [
  {
    vehicleType: 'MINI_TRUCK' as VehicleType,
    displayName: 'Mini Truck',
    minCapacityQuintals: 1,
    maxCapacityQuintals: 20,
    ratePerKmMin: 20,
    ratePerKmMax: 30,
    ratePerKmAvg: 25,
    rateBasis: 'ONE_WAY' as const,
    fuelIncluded: true,
    driverChargesIncluded: true,
    loadingPerQuintal: 20,
    unloadingPerQuintal: 20,
    verificationStatus: 'USER_PROVIDED' as const,
    loadingUnloadingMin: 400,
    loadingUnloadingMax: 800,
    loadingUnloadingAvg: 600,
    isReturnTripIncluded: true,
    roundTripMultiplier: 1.0,
    isVerified: true,
    sourceReference: 'Confirmed User-Provided Transport Rate Configuration',
    applicableStates: [] as string[],
    notes: 'Optimal for harvests up to 20 quintals.',
    isActive: true,
  },
  {
    vehicleType: 'TRACTOR_TROLLEY' as VehicleType,
    displayName: 'Tractor Trolley',
    minCapacityQuintals: 21,
    maxCapacityQuintals: 50,
    ratePerKmMin: 25,
    ratePerKmMax: 40,
    ratePerKmAvg: 32.5,
    rateBasis: 'ONE_WAY' as const,
    fuelIncluded: true,
    driverChargesIncluded: true,
    loadingPerQuintal: 20,
    unloadingPerQuintal: 20,
    verificationStatus: 'USER_PROVIDED' as const,
    loadingUnloadingMin: 1000,
    loadingUnloadingMax: 2000,
    loadingUnloadingAvg: 1500,
    isReturnTripIncluded: true,
    roundTripMultiplier: 1.0,
    isVerified: true,
    sourceReference: 'Confirmed User-Provided Transport Rate Configuration',
    applicableStates: [] as string[],
    notes: 'Optimal for harvests above 20 up to 50 quintals.',
    isActive: true,
  },
  {
    vehicleType: 'TRUCK_14_FEET' as VehicleType,
    displayName: '14 Feet Truck',
    minCapacityQuintals: 51,
    maxCapacityQuintals: 80,
    ratePerKmMin: 30,
    ratePerKmMax: 42,
    ratePerKmAvg: 36,
    rateBasis: 'ONE_WAY' as const,
    fuelIncluded: true,
    driverChargesIncluded: true,
    loadingPerQuintal: 20,
    unloadingPerQuintal: 20,
    verificationStatus: 'USER_PROVIDED' as const,
    loadingUnloadingMin: 2200,
    loadingUnloadingMax: 3200,
    loadingUnloadingAvg: 2700,
    isReturnTripIncluded: true,
    roundTripMultiplier: 1.0,
    isVerified: true,
    sourceReference: 'Confirmed User-Provided Transport Rate Configuration',
    applicableStates: [] as string[],
    notes: 'Optimal for harvests above 50 up to 80 quintals.',
    isActive: true,
  },
  {
    vehicleType: 'TRUCK_32_FEET' as VehicleType,
    displayName: '32 Feet Truck',
    minCapacityQuintals: 81,
    maxCapacityQuintals: 150,
    ratePerKmMin: 55,
    ratePerKmMax: 90,
    ratePerKmAvg: 72.5,
    rateBasis: 'ONE_WAY' as const,
    fuelIncluded: true,
    driverChargesIncluded: true,
    loadingPerQuintal: 20,
    unloadingPerQuintal: 20,
    verificationStatus: 'USER_PROVIDED' as const,
    loadingUnloadingMin: 3600,
    loadingUnloadingMax: 6000,
    loadingUnloadingAvg: 4800,
    isReturnTripIncluded: true,
    roundTripMultiplier: 1.0,
    isVerified: true,
    sourceReference: 'Confirmed User-Provided Transport Rate Configuration',
    applicableStates: [] as string[],
    notes: 'Optimal for harvests above 80 up to 150 quintals. Multi-trip calculation for loads above 150 quintals.',
    isActive: true,
  },
];

/**
 * MongoDB mein default `TransportRate` records ensure/sync karta hai.
 */
export async function ensureDefaultTransportRates(): Promise<void> {
  const count = await TransportRate.countDocuments();
  if (count === 0) {
    await TransportRate.insertMany(DEFAULT_TRANSPORT_RATES);
  } else {
    for (const r of DEFAULT_TRANSPORT_RATES) {
      await TransportRate.updateOne(
        { vehicleType: r.vehicleType },
        {
          $set: {
            displayName: r.displayName,
            minCapacityQuintals: r.minCapacityQuintals,
            maxCapacityQuintals: r.maxCapacityQuintals,
            ratePerKmMin: r.ratePerKmMin,
            ratePerKmAvg: r.ratePerKmAvg,
            ratePerKmMax: r.ratePerKmMax,
            rateBasis: r.rateBasis,
            fuelIncluded: r.fuelIncluded,
            driverChargesIncluded: r.driverChargesIncluded,
            loadingPerQuintal: r.loadingPerQuintal,
            unloadingPerQuintal: r.unloadingPerQuintal,
            verificationStatus: r.verificationStatus,
            loadingUnloadingMin: r.loadingUnloadingMin,
            loadingUnloadingAvg: r.loadingUnloadingAvg,
            loadingUnloadingMax: r.loadingUnloadingMax,
            isReturnTripIncluded: r.isReturnTripIncluded,
            roundTripMultiplier: r.roundTripMultiplier,
            isVerified: r.isVerified,
            sourceReference: r.sourceReference,
          },
        }
      );
    }
  }
}

/**
 * Farmer ki quantity ke hisab se sabse chhota suitable vehicle auto-select karta hai:
 * <=20Q Mini Truck, <=50Q Tractor Trolley, <=80Q 14 Feet Truck, >80Q 32 Feet Truck.
 */
export function selectVehicleTypeForQuantity(quantityQuintals: number): VehicleType {
  if (quantityQuintals <= 20) {
    return 'MINI_TRUCK';
  } else if (quantityQuintals <= 50) {
    return 'TRACTOR_TROLLEY';
  } else if (quantityQuintals <= 80) {
    return 'TRUCK_14_FEET';
  } else {
    return 'TRUCK_32_FEET';
  }
}

/**
 * Database se active transport rates fetch karta hai (optional state filter ke saath).
 */
export async function getTransportRates(state?: string): Promise<ITransportRate[]> {
  await ensureDefaultTransportRates();
  const query: Record<string, unknown> = { isActive: true };
  if (state) {
    query.$or = [{ applicableStates: { $size: 0 } }, { applicableStates: state }];
  }
  return await TransportRate.find(query).sort({ maxCapacityQuintals: 1 });
}

export interface TransportCalculationOptions {
  distanceKm: number;
  quantityQuintals: number;
  vehicleType?: VehicleType;
  state?: string;
  roundTripMultiplier?: number;
}

/**
 * Diye gaye distance (km) aur quantity (quintals) ke liye sabhi eligible vehicles
 * ka detailed LOW / AVERAGE / HIGH bhada calculate karta hai.
 */
export async function calculateTransportCost(
  options: TransportCalculationOptions
): Promise<{
  recommended: TransportCalculationResult;
  allEligibleVehicles: TransportCalculationResult[];
}> {
  const { distanceKm, quantityQuintals, vehicleType, state } = options;

  if (distanceKm <= 0) {
    throw new ValidationError('Distance must be greater than 0 km.');
  }
  if (quantityQuintals <= 0) {
    throw new ValidationError('Quantity must be greater than 0 quintals.');
  }

  const rates = await getTransportRates(state);
  if (rates.length === 0) {
    throw new ValidationError('No active transport rates found in database.');
  }

  // Agar client ne vehicle specify nahi kiya toh quantity ke mutabik auto-select karte hain
  const targetVehicleType = vehicleType || selectVehicleTypeForQuantity(quantityQuintals);

  // Har vehicle rate ke liye trips, loading/unloading aur cost scenarios calculate karte hain
  const calculatedVehicles: TransportCalculationResult[] = rates.map((rate) => {
    const isOneWay = rate.rateBasis === 'ONE_WAY' || !rate.rateBasis;
    const roundTripMultiplier = options.roundTripMultiplier ?? (isOneWay ? 1.0 : (rate.roundTripMultiplier ?? 1.0));
    const effectiveDistance = Math.round(distanceKm * roundTripMultiplier * 10) / 10;

    const tripsNeeded = Math.max(1, Math.ceil(quantityQuintals / rate.maxCapacityQuintals));
    const fitsQuantity = quantityQuintals <= rate.maxCapacityQuintals;
    const utilization = Math.min(100, Math.round((quantityQuintals / (rate.maxCapacityQuintals * tripsNeeded)) * 100));

    let capacityWarning: string | undefined;
    if (quantityQuintals > rate.maxCapacityQuintals) {
      capacityWarning = `Load (${quantityQuintals}Q) exceeds vehicle max capacity (${rate.maxCapacityQuintals}Q). Requires ${tripsNeeded} trips.`;
    }

    const loadingPerQ = rate.loadingPerQuintal ?? 20;
    const unloadingPerQ = rate.unloadingPerQuintal ?? 20;
    const loadingCost = Math.round(quantityQuintals * loadingPerQ);
    const unloadingCost = Math.round(quantityQuintals * unloadingPerQ);
    const totalLoadingUnloading = loadingCost + unloadingCost; // (Quantity * 20) + (Quantity * 20)

    const calcScenario = (ratePerKm: number): TransportScenarioCost => {
      // (OneWayDistanceKm * RatePerKm * Trips) + (Quantity * 20) + (Quantity * 20)
      const distanceCost = Math.round(effectiveDistance * ratePerKm * tripsNeeded);
      const totalCost = distanceCost + totalLoadingUnloading;
      const costPerQuintal = Math.round((totalCost / quantityQuintals) * 10) / 10;
      return {
        ratePerKm,
        loadingUnloadingCost: totalLoadingUnloading,
        loadingCost,
        unloadingCost,
        distanceCost,
        totalCost,
        costPerQuintal,
      };
    };

    const physicalRoundTripKm = Math.round(distanceKm * 2 * 10) / 10;

    return {
      vehicleType: rate.vehicleType,
      displayName: rate.displayName,
      oneWayDistanceKm: distanceKm,
      roundTripDistanceKm: physicalRoundTripKm,
      billableDistanceKm: effectiveDistance,
      quantityQuintals,
      capacityRange: { min: rate.minCapacityQuintals, max: rate.maxCapacityQuintals },
      fitsQuantity,
      tripsNeeded,
      capacityUtilizationPercent: utilization,
      capacityWarning,
      rateBasis: rate.rateBasis || 'ONE_WAY',
      fuelIncluded: rate.fuelIncluded ?? true,
      driverChargesIncluded: rate.driverChargesIncluded ?? true,
      loadingCost,
      unloadingCost,
      isReturnTripIncluded: rate.isReturnTripIncluded ?? true,
      roundTripMultiplier,
      scenarios: {
        low: calcScenario(rate.ratePerKmMin),
        average: calcScenario(rate.ratePerKmAvg),
        high: calcScenario(rate.ratePerKmMax),
      },
      sourceReference: rate.sourceReference,
      isVerified: rate.isVerified,
      notes: [
        'Rate basis: ONE_WAY. Billing is based strictly on one-way distance.',
        `Distance: ${distanceKm} km one-way (${physicalRoundTripKm} km physical round-trip). Billable multiplier: ${roundTripMultiplier}x (${effectiveDistance} km billed).`,
        'Return trip: Transporter empty return run is included in the one-way per-km tariff without separate return charges.',
        'Fuel & Driver: Fuel and driver wages are included in per-km rates.',
        'Handling: Loading ₹20/Q, Unloading ₹20/Q.',
        rate.isVerified ? 'Verified transport rate (USER_PROVIDED).' : 'Indicative market survey estimate (unverified).',
      ],
    };
  });

  // Recommended vehicle pick karte hain; match na mile toh sabse pehla eligible vehicle dete hain
  let recommended = calculatedVehicles.find((v) => v.vehicleType === targetVehicleType);
  if (!recommended) {
    recommended = calculatedVehicles[0];
  }

  return {
    recommended,
    allEligibleVehicles: calculatedVehicles,
  };
}
