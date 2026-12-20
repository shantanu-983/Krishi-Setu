/**
 * ============================================================================
 * MODULE: OpenStreetMap / OSRM Routing Service (`routing.service.ts`)
 * PURPOSE: Village aur Mandi (ya do GPS points) ke beech asli road distance (km),
 *          travel duration (minutes), aur GeoJSON geometry calculate karta hai.
 *
 * KEY FEATURES:
 *   - `RouteCache` (MongoDB TTL cache) se repeat API calls bachata hai.
 *   - OSRM fail ho toh bina permission geodesic distance fabricate nahi karta
 *     (`distanceKm: null`, `routeStatus: 'UNAVAILABLE'`).
 *   - Sirf tabhi `1.25x` Haversine fallback chalata hai jab caller explicitly allow kare.
 * ============================================================================
 */

import axios, { AxiosError } from 'axios';
import { Types } from 'mongoose';
import { RouteCache, IRouteCache } from '../../models/RouteCache';
import { config } from '../../config/env';
import { ValidationError } from '../../shared/errors';

export interface RouteCoordinates {
  latitude: number;
  longitude: number;
  label?: string;
  villageId?: Types.ObjectId;
  mandiId?: Types.ObjectId;
}

export interface RouteCalculationResult {
  origin: RouteCoordinates;
  destination: RouteCoordinates;
  distanceKm: number | null;
  durationMinutes: number | null;
  geometry?: {
    type: string;
    coordinates: number[][];
  };
  provider: 'osrm' | 'haversine_fallback' | 'route_unavailable';
  isCached: boolean;
  isFallback: boolean;
  fallbackReason?: string;
  routeStatus?: 'AVAILABLE' | 'UNAVAILABLE';
  cachedAt?: Date;
}

/**
 * Latitude/Longitude ko 4-decimal coordinate key (~11m precision) mein format karta hai.
 */
export function toCoordKey(lat: number, lon: number): string {
  return `${lat.toFixed(4)},${lon.toFixed(4)}`;
}

/**
 * Haversine formula se do points ke beech geodesic distance (km) nikalta hai (`1.25x` road winding factor ke saath).
 */
export function calculateHaversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371; // Dharti ka average radius (km)

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const rawDist = R * c;

  // Gramin sadkon ke ghumav ke liye 1.25x tortuosity multiplier apply karte hain
  return Math.round(rawDist * 1.25 * 10) / 10;
}

export { calculateHaversineDistanceKm as haversineDistanceKm };

/**
 * Origin aur destination coordinates ke beech road route calculate karta hai (Cache -> OSRM -> Honest Unavailable/Optional Fallback).
 */
export async function calculateRoute(
  origin: RouteCoordinates,
  destination: RouteCoordinates,
  options?: { bypassCache?: boolean; allowGeodesicFallback?: boolean }
): Promise<RouteCalculationResult> {
  // Coordinates ki valid range check karte hain
  if (
    origin.latitude < -90 || origin.latitude > 90 ||
    origin.longitude < -180 || origin.longitude > 180 ||
    destination.latitude < -90 || destination.latitude > 90 ||
    destination.longitude < -180 || destination.longitude > 180
  ) {
    throw new ValidationError('Invalid latitude or longitude coordinates.');
  }

  // Origin aur destination lagbhag ek hi jagah par hon toh minimum nominal route return karte hain
  if (
    Math.abs(origin.latitude - destination.latitude) < 0.0001 &&
    Math.abs(origin.longitude - destination.longitude) < 0.0001
  ) {
    return {
      origin,
      destination,
      distanceKm: 0.5, // nominal local minimum
      durationMinutes: 2,
      provider: 'osrm',
      isCached: false,
      isFallback: false,
    };
  }

  const originKey = toCoordKey(origin.latitude, origin.longitude);
  const destKey = toCoordKey(destination.latitude, destination.longitude);

  // 1. Pehle MongoDB `RouteCache` check karte hain
  if (!options?.bypassCache) {
    try {
      const cached = await RouteCache.findOne({
        originCoordKey: originKey,
        destinationCoordKey: destKey,
      }).lean();

      if (cached && cached.expiresAt > new Date()) {
        return {
          origin,
          destination,
          distanceKm: cached.distanceKm,
          durationMinutes: cached.durationMinutes,
          geometry: cached.geometry as any,
          provider: cached.provider,
          isCached: true,
          isFallback: cached.provider === 'haversine_fallback',
          cachedAt: cached.cachedAt,
        };
      }
    } catch (cacheErr) {
      console.debug('RouteCache lookup notice:', cacheErr);
    }
  }

  // 2. Agar provider 'osrm' hai toh live OSRM driving API call karte hain
  if (config.ROUTING_PROVIDER === 'osrm') {
    try {
      const osrmUrl = `${config.OSRM_BASE_URL.replace(/\/+$/, '')}/route/v1/driving/${origin.longitude},${origin.latitude};${destination.longitude},${destination.latitude}?overview=full&geometries=geojson`;

      const response = await axios.get(osrmUrl, {
        timeout: config.EXTERNAL_API_TIMEOUT_MS,
      });

      if (response.status === 200 && response.data?.code === 'Ok' && response.data.routes?.length > 0) {
        const route = response.data.routes[0];
        const distanceKm = Math.round((route.distance / 1000) * 10) / 10;
        const durationMinutes = Math.max(1, Math.round(route.duration / 60));
        const geometry = route.geometry;

        // Naya route 30 dino ke liye `RouteCache` mein save karte hain
        try {
          await RouteCache.findOneAndUpdate(
            { originCoordKey: originKey, destinationCoordKey: destKey, provider: 'osrm' },
            {
              $set: {
                origin: { latitude: origin.latitude, longitude: origin.longitude, label: origin.label },
                destination: { latitude: destination.latitude, longitude: destination.longitude, label: destination.label },
                distanceKm,
                durationMinutes,
                geometry,
                provider: 'osrm',
                cachedAt: new Date(),
                expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
              },
            },
            { upsert: true }
          );
        } catch (saveErr) {
          console.debug('RouteCache save notice:', saveErr);
        }

        return {
          origin,
          destination,
          distanceKm,
          durationMinutes,
          geometry,
          provider: 'osrm',
          isCached: false,
          isFallback: false,
        };
      }
    } catch (osrmErr: any) {
      const msg = osrmErr instanceof AxiosError
        ? `OSRM returned ${osrmErr.response?.status || 'network error'}: ${osrmErr.message}`
        : String(osrmErr);
      console.warn(`⚠️ OSRM routing unavailable (${msg}). Marking road route unavailable.`);

      if (!options?.allowGeodesicFallback) {
        return {
          origin,
          destination,
          distanceKm: null,
          durationMinutes: null,
          provider: 'route_unavailable',
          isCached: false,
          isFallback: true,
          routeStatus: 'UNAVAILABLE',
          fallbackReason: `OSRM routing server unavailable or timed out (${msg}). Actual road distance cannot be reliably computed.`,
        };
      }
    }
  }

  // 3. Geodesic Fallback: sirf tab jab caller explicitly allowGeodesicFallback: true bheje
  if (options?.allowGeodesicFallback) {
    const fallbackDistanceKm = calculateHaversineDistanceKm(
      origin.latitude,
      origin.longitude,
      destination.latitude,
      destination.longitude
    );

    const fallbackDurationMinutes = Math.max(5, Math.round((fallbackDistanceKm / 35) * 60));

    return {
      origin,
      destination,
      distanceKm: fallbackDistanceKm,
      durationMinutes: fallbackDurationMinutes,
      provider: 'haversine_fallback',
      isCached: false,
      isFallback: true,
      routeStatus: 'AVAILABLE',
      fallbackReason: 'OSRM routing server unavailable. Road distance estimated using geodesic formula with 1.25x rural road tortuosity factor.',
    };
  }

  return {
    origin,
    destination,
    distanceKm: null,
    durationMinutes: null,
    provider: 'route_unavailable',
    isCached: false,
    isFallback: true,
    routeStatus: 'UNAVAILABLE',
    fallbackReason: 'Routing service unavailable. Actual road route cannot be determined.',
  };
}
