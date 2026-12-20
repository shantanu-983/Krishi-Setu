/**
 * ============================================================================
 * MODULE: Smart Mandi Location Helper (`backend/src/modules/mandi/mandi-location.helper.ts`)
 * PURPOSE: GOI LGD State/District names (`/api/v1/locations/*`) aur MongoDB mein
 *          stored OGD/Agmarknet spellings (jaise Prayagraj/Allahabad, Odisha/Orissa)
 *          ko normalize karke reliable Mandi queries banana bina LGD data duplicate kiye.
 *
 * COMMUNICATES WITH: `administrativeService` (`location` module), `mandi.routes.ts`.
 * ============================================================================
 */

import { administrativeService } from '../location/administrative.service';

/**
 * Regex special characters ko escape karta hai taaki dynamic RegExp safe rahe.
 */
export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const STATE_ALIAS_GROUPS: string[][] = [
  ['Chhattisgarh', 'Chattisgarh'],
  ['Kerala', 'Keralam'],
  ['Delhi', 'NCT of Delhi', 'New Delhi'],
  ['Andaman and Nicobar Islands', 'Andaman and Nicobar', 'Andaman & Nicobar Islands', 'Andaman & Nicobar'],
  ['Odisha', 'Orissa'],
  ['Uttarakhand', 'Uttaranchal'],
  ['Jammu and Kashmir', 'Jammu & Kashmir'],
  ['Dadra and Nagar Haveli and Daman and Diu', 'Dadra and Nagar Haveli', 'Daman and Diu'],
  ['Puducherry', 'Pondicherry'],
  ['Telangana', 'Telengana'],
];

const DISTRICT_ALIAS_GROUPS: string[][] = [
  ['Bathinda', 'Bhatinda'],
  ['Ferozepur', 'Ferozpur'],
  ['Yamunanagar', 'Yamuna Nagar'],
  ['Chittoor', 'Chittor'],
  ['Tiruppur', 'Thiruppur'],
  ['Tiruchirappalli', 'Thiruchirappalli', 'Trichy'],
  ['Tiruvannamalai', 'Thiruvannamalai'],
  ['Kasaragod', 'Kasargod'],
  ['Palakkad', 'Palakad'],
  ['Balangir', 'Bolangir'],
  ['Tirupati', 'Tirupathi'],
  ['Ananthapuramu', 'Anantapur', 'Anantapuramu'],
  ['Kozhikode', 'Kozhikode(Calicut)', 'Calicut'],
  ['Prayagraj', 'Allahabad'],
  ['Ayodhya', 'Faizabad'],
  ['Narmadapuram', 'Hoshangabad'],
  ['Ahilyanagar', 'Ahmednagar'],
  ['Chhatrapati Sambhajinagar', 'Aurangabad'],
  ['Gurugram', 'Gurgaon'],
  ['Kalaburagi', 'Gulbarga'],
  ['Mysuru', 'Mysore'],
  ['Belagavi', 'Belgaum'],
  ['Bengaluru Urban', 'Bangalore', 'Bengaluru'],
  ['Bengaluru Rural', 'Bangalore Rural'],
  ['Purba Bardhaman', 'Bardhaman', 'Burdwan'],
  ['Kamrup Metropolitan', 'Kamrup'],
  ['Kanpur Nagar', 'Kanpur'],
  ['Puducherry', 'Pondicherry'],
  ['S.A.S Nagar', 'Mohali', 'Sahibzada Ajit Singh Nagar'],
  ['Ballari', 'Bellary'],
  ['Vijayapura', 'Bijapur'],
  ['Shivamogga', 'Shimoga'],
  ['Tumakuru', 'Tumkur'],
  ['Mangaluru', 'Dakshin Kannada', 'Dakshina Kannada'],
];

const stateLookup = new Map<string, string[]>();
for (const group of STATE_ALIAS_GROUPS) {
  for (const name of group) {
    stateLookup.set(name.toLowerCase(), group);
  }
}

const districtLookup = new Map<string, string[]>();
for (const group of DISTRICT_ALIAS_GROUPS) {
  for (const name of group) {
    districtLookup.set(name.toLowerCase(), group);
  }
}

/**
 * State/UT query (LGD code, LGD naam, ya purani OGD spelling) ko sabhi known
 * variants aur canonical LGD naam mein convert karta hai.
 */
export function resolveStateVariants(stateQuery: string): {
  canonicalName: string;
  variants: string[];
  regexList: RegExp[];
} {
  const trimmed = stateQuery.trim();
  const lgdMatch = administrativeService.findStateInMemory(trimmed);
  const canonicalName = lgdMatch ? lgdMatch.name : trimmed;

  const variantSet = new Set<string>([trimmed, canonicalName]);
  const groupFromInput = stateLookup.get(trimmed.toLowerCase());
  const groupFromCanonical = stateLookup.get(canonicalName.toLowerCase());
  for (const v of [...(groupFromInput || []), ...(groupFromCanonical || [])]) {
    variantSet.add(v);
  }

  // `and` aur `&` dono spelling combinations shamil karte hain
  for (const v of Array.from(variantSet)) {
    if (/\sand\s/i.test(v)) variantSet.add(v.replace(/\sand\s/gi, ' & '));
    if (/\s&\s/i.test(v)) variantSet.add(v.replace(/\s&\s/gi, ' and '));
  }

  const variants = Array.from(variantSet);
  const regexList = variants.map((v) => new RegExp(`^${escapeRegExp(v)}$`, 'i'));
  return { canonicalName, variants, regexList };
}

/**
 * OGD/Mandi ke raw state naam ko canonical LGD naam mein normalize karta hai.
 */
export function toCanonicalStateName(rawState: string): string {
  const trimmed = String(rawState || '').trim();
  if (!trimmed) return '';
  const direct = administrativeService.findStateInMemory(trimmed);
  if (direct) return direct.name;

  const group = stateLookup.get(trimmed.toLowerCase());
  if (group) {
    for (const candidate of group) {
      const matched = administrativeService.findStateInMemory(candidate);
      if (matched) return matched.name;
    }
    return group[0];
  }
  return trimmed;
}

/**
 * District string ke Agmarknet <-> LGD aliases (jaise Allahabad <-> Prayagraj) resolve karta hai.
 */
export function resolveDistrictVariants(districtQuery: string): {
  canonicalName: string;
  variants: string[];
  regexList: RegExp[];
} {
  const trimmed = districtQuery.trim();
  const withoutParens = trimmed.replace(/\s*\([^)]*\)\s*/g, ' ').trim();

  const variantSet = new Set<string>([trimmed]);
  if (withoutParens) variantSet.add(withoutParens);

  const g1 = districtLookup.get(trimmed.toLowerCase());
  const g2 = withoutParens ? districtLookup.get(withoutParens.toLowerCase()) : undefined;
  for (const v of [...(g1 || []), ...(g2 || [])]) {
    variantSet.add(v);
  }

  const variants = Array.from(variantSet);
  // Optional OGD brackets suffix match karein (jaise "Kozhikode" se "Kozhikode(Calicut)" match ho)
  const regexList = variants.map(
    (v) => new RegExp(`^${escapeRegExp(v)}(?:\\s*\\([^)]*\\))?$`, 'i')
  );
  return {
    canonicalName: g1?.[0] || g2?.[0] || trimmed,
    variants,
    regexList,
  };
}

/**
 * Normalized state/district aliases aur market search ke saath MongoDB `Mandi` query filter banata hai.
 */
export function buildMandiFilter(params: {
  state?: string;
  district?: string;
  market?: string;
  includeInactive?: boolean;
}): Record<string, unknown> {
  const filter: Record<string, unknown> = params.includeInactive ? {} : { isActive: true };

  if (params.state && params.state.trim()) {
    const { regexList } = resolveStateVariants(params.state);
    filter.state = regexList.length === 1 ? regexList[0] : { $in: regexList };
  }

  if (params.district && params.district.trim()) {
    const { regexList } = resolveDistrictVariants(params.district);
    filter.district = regexList.length === 1 ? regexList[0] : { $in: regexList };
  }

  if (params.market && params.market.trim()) {
    const mRegex = new RegExp(escapeRegExp(params.market.trim()), 'i');
    filter.$or = [{ name: mRegex }, { ogdMarketName: mRegex }];
  }

  return filter;
}
