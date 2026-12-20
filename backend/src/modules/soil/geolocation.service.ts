/**
 * GeoLocation & Administrative Boundary Resolution Service
 * Coordinates ([lon, lat]) aur State/District/Village ke beech mapping karta hai.
 */

import { Village, IVillage } from '../../models/Village';
import { ICAR_BENCHMARK_PROFILES, BenchmarkSoilSeries } from './icar-baselines';

export interface AdminLocation {
  state: string;
  district: string;
  block?: string;
  village?: string;
  coordinates: [number, number]; // [lon, lat]
  confidence: number;
}

/**
 * Do geographic coordinates ke beech ki straight-line Haversine distance (km mein) calculate karta hai
 */
export function calculateHaversineDistanceKm(
  lon1: number,
  lat1: number,
  lon2: number,
  lat2: number
): number {
  const R = 6371; // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Diye gaye coordinates [lon, lat] ke sabse kareeb ka administrative location (State/District/Village) nikalta hai
 */
export async function resolveLocationFromCoordinates(
  lon: number,
  lat: number
): Promise<AdminLocation> {
  // 1. Pehle MongoDB mein sabse nazdeeki village match karne ki koshish karein
  try {
    const nearestVillage = await Village.findOne({
      location: {
        $near: {
          $geometry: { type: 'Point', coordinates: [lon, lat] },
          $maxDistance: 50000, // 50 km
        },
      },
    }).lean();

    if (nearestVillage && nearestVillage.location?.coordinates) {
      return {
        state: nearestVillage.state,
        district: nearestVillage.district,
        block: nearestVillage.block,
        village: nearestVillage.name,
        coordinates: [lon, lat],
        confidence: 0.9,
      };
    }
  } catch {
    // Memory DB mein ya query error hone par 2dsphere index unavailable ho sakta hai
  }

  // 2. Village na milne par sabse kareeb ke ICAR benchmark point par fallback karein
  let closestBenchmark: BenchmarkSoilSeries = ICAR_BENCHMARK_PROFILES[0];
  let minDistance = Infinity;

  for (const b of ICAR_BENCHMARK_PROFILES) {
    const dist = calculateHaversineDistanceKm(
      lon,
      lat,
      b.representativeLocation[0],
      b.representativeLocation[1]
    );
    if (dist < minDistance) {
      minDistance = dist;
      closestBenchmark = b;
    }
  }

  return {
    state: closestBenchmark.state,
    district: closestBenchmark.representativeDistrict,
    block: closestBenchmark.typicalBlock,
    village: closestBenchmark.typicalVillage,
    coordinates: [lon, lat],
    confidence: minDistance < 100 ? 0.85 : 0.7,
  };
}

/**
 * State, district aur village/sub-district ke naam se approximate coordinates [lon, lat] nikalta hai
 */
export async function resolveCoordinatesFromAdmin(
  state: string,
  district: string,
  villageName?: string
): Promise<{ coordinates: [number, number]; confidence: number }> {
  // 1. Village collection mein search karein
  const query: any = {
    state: new RegExp(`^${state.trim()}$`, 'i'),
    district: new RegExp(`^${district.trim()}$`, 'i'),
  };
  if (villageName) {
    query.name = new RegExp(`^${villageName.trim()}$`, 'i');
  }

  const foundVillage = await Village.findOne(query).lean();
  if (foundVillage?.longitude != null && foundVillage?.latitude != null) {
    return {
      coordinates: [foundVillage.longitude, foundVillage.latitude],
      confidence: foundVillage.coordinatesVerified ? 0.95 : 0.8,
    };
  }

  // 2. Benchmark soil profiles mein state/district search karein
  const matchingBenchmark = ICAR_BENCHMARK_PROFILES.find(
    (b) =>
      b.state.toLowerCase() === state.trim().toLowerCase() ||
      b.representativeDistrict.toLowerCase() === district.trim().toLowerCase()
  );

  if (matchingBenchmark) {
    return {
      coordinates: matchingBenchmark.representativeLocation,
      confidence: 0.8,
    };
  }

  // 3. Kuch na milne par India ka national centroid [lon, lat] return karein
  return {
    coordinates: [78.9629, 20.5937],
    confidence: 0.5,
  };
}
