/**
 * Soil Data Processing, Normalization & USDA Texture Classification Service
 * Yeh file sand/silt/clay fractions se USDA soil texture class nikalti hai aur
 * Govt. of India agronomic norms ke hisaab se N-P-K aur pH ratings evaluate karti hai.
 */

import { ValidationError } from '../../shared/errors';
import { SoilNutrientRating } from '../../models/SoilProfile';

export interface ParticleFractionInput {
  sand: number; // 0 - 100%
  silt: number; // 0 - 100%
  clay: number; // 0 - 100%
}

export type UsdaTextureClass =
  | 'Clay'
  | 'Silty Clay'
  | 'Sandy Clay'
  | 'Clay Loam'
  | 'Silty Clay Loam'
  | 'Sandy Clay Loam'
  | 'Loam'
  | 'Silt Loam'
  | 'Silt'
  | 'Sandy Loam'
  | 'Loamy Sand'
  | 'Sand';

/**
 * Sand %, Silt %, aur Clay % fractions ke aadhar par mitti ko 12 standard USDA
 * Texture Triangle classes mein se ek mein classify karta hai.
 */
export function classifyUsdaTexture(input: ParticleFractionInput): UsdaTextureClass {
  let { sand, silt, clay } = input;

  if (sand < 0 || silt < 0 || clay < 0) {
    throw new ValidationError('Particle size fractions cannot be negative');
  }

  const sum = sand + silt + clay;
  if (Math.abs(sum - 100.0) > 1.5) {
    throw new ValidationError(
      `Particle fractions must sum to 100% (+/- 1.5%). Provided sum: ${sum.toFixed(1)}% (Sand: ${sand}%, Silt: ${silt}%, Clay: ${clay}%)`
    );
  }

  // Agar rounding ke kaaran total thoda upar-neeche ho toh normalize karein
  if (sum !== 100.0) {
    sand = (sand / sum) * 100.0;
    silt = (silt / sum) * 100.0;
    clay = (clay / sum) * 100.0;
  }

  // USDA Texture Triangle ke standard boundary rules:
  // 1. Silt: Silt >= 80% aur Clay < 12%
  if (silt >= 80 && clay < 12) {
    return 'Silt';
  }

  // 2. Silt Loam: (Silt >= 50% aur 12% <= Clay < 27%) YA (50% <= Silt < 80% aur Clay < 12%)
  if ((silt >= 50 && clay >= 12 && clay < 27) || (silt >= 50 && silt < 80 && clay < 12)) {
    return 'Silt Loam';
  }

  // 3. Silty Clay: Clay >= 40% aur Silt >= 40%
  if (clay >= 40 && silt >= 40) {
    return 'Silty Clay';
  }

  // 4. Silty Clay Loam: 27% <= Clay < 40% aur Sand < 20%
  if (clay >= 27 && clay < 40 && sand < 20) {
    return 'Silty Clay Loam';
  }

  // 5. Clay: Clay >= 40%, Sand <= 45%, Silt < 40%
  if (clay >= 40 && sand <= 45 && silt < 40) {
    return 'Clay';
  }

  // 6. Sandy Clay: Clay >= 35% aur Sand >= 45%
  if (clay >= 35 && sand >= 45) {
    return 'Sandy Clay';
  }

  // 7. Clay Loam: 27% <= Clay < 40% aur 20% <= Sand <= 45%
  if (clay >= 27 && clay < 40 && sand >= 20 && sand <= 45) {
    return 'Clay Loam';
  }

  // 8. Sandy Clay Loam: 20% <= Clay < 35%, Silt < 28%, aur Sand >= 45%
  if (clay >= 20 && clay < 35 && silt < 28 && sand >= 45) {
    return 'Sandy Clay Loam';
  }

  // 9. Loam: 7% <= Clay < 27%, 28% <= Silt <= 50%, aur Sand <= 52%
  if (clay >= 7 && clay < 27 && silt >= 28 && silt <= 50 && sand <= 52) {
    return 'Loam';
  }

  // 10. Sand: Sand >= 85% aur Silt + 1.5 * Clay < 15%
  if (sand >= 85 && (silt + 1.5 * clay) < 15) {
    return 'Sand';
  }

  // 11. Loamy Sand: Sand 70% se 90% ke beech aur Sand + 1.5 * Clay >= 85%
  if (sand >= 70 && sand <= 90 && (sand + 1.5 * clay) >= 85) {
    return 'Loamy Sand';
  }

  // 12. Sandy Loam: Coarse region mein baaki sabhi combinations
  return 'Sandy Loam';
}

/**
 * Govt. of India standard agronomic guidelines ke hisaab se Available Nitrogen (kg/ha) rate karta hai
 */
export function rateNitrogen(nKgHa: number): SoilNutrientRating {
  if (nKgHa < 280) return 'LOW';
  if (nKgHa <= 560) return 'MEDIUM';
  return 'HIGH';
}

/**
 * Available Phosphorus (kg/ha) ki Low/Medium/High rating nikalta hai
 */
export function ratePhosphorus(pKgHa: number): SoilNutrientRating {
  if (pKgHa < 10) return 'LOW';
  if (pKgHa <= 25) return 'MEDIUM';
  return 'HIGH';
}

/**
 * Available Potassium (kg/ha) ki Low/Medium/High rating nikalta hai
 */
export function ratePotassium(kKgHa: number): SoilNutrientRating {
  if (kKgHa < 110) return 'LOW';
  if (kKgHa <= 280) return 'MEDIUM';
  return 'HIGH';
}

/**
 * Soil pH ki agronomic reaction category (Acidic / Neutral / Alkaline) evaluate karta hai
 */
export function describeSoilReaction(ph: number): {
  category: 'STRONGLY_ACIDIC' | 'MODERATELY_ACIDIC' | 'SLIGHTLY_ACIDIC' | 'NEUTRAL' | 'SLIGHTLY_ALKALINE' | 'MODERATELY_ALKALINE' | 'STRONGLY_ALKALINE';
  description: string;
} {
  if (ph < 5.0) return { category: 'STRONGLY_ACIDIC', description: 'Strongly acidic. High aluminium/manganese toxicity risk; liming recommended.' };
  if (ph < 6.0) return { category: 'MODERATELY_ACIDIC', description: 'Moderately acidic. Favorable for tea, potato; may require lime for pulses.' };
  if (ph < 6.5) return { category: 'SLIGHTLY_ACIDIC', description: 'Slightly acidic. Favorable for most cereals and oilseeds.' };
  if (ph <= 7.5) return { category: 'NEUTRAL', description: 'Neutral soil reaction. Optimal nutrient availability for most field crops.' };
  if (ph <= 8.2) return { category: 'SLIGHTLY_ALKALINE', description: 'Slightly alkaline / calcareous. Good for wheat, mustard, chickpea.' };
  if (ph <= 8.8) return { category: 'MODERATELY_ALKALINE', description: 'Moderately alkaline. Zinc and iron availability may be restricted.' };
  return { category: 'STRONGLY_ALKALINE', description: 'Strongly alkaline / sodic. Gypsum application and salt-tolerant varieties advised.' };
}
