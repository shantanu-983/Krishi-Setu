/**
 * ============================================================================
 * MODULE: Administrative Location Service (`backend/src/modules/location/administrative.service.ts`)
 * PURPOSE: Pan-India (36 States/UTs) LGD hierarchy ko MongoDB (`AdministrativeDivision`)
 *          aur fast in-memory fallback (`LGD_ADMINISTRATIVE_DATA`) se serve aur validate karta hai.
 *
 * HOW IT WORKS:
 *   - Constructor startup par State/District lookup maps build karta hai.
 *   - `getAllStatesAndUTs`, `getDistrictsByState`, `getSubDistricts`: Pehle DB query
 *     karta hai; agar DB khali ya offline ho toh ground-truth `lgd-data.ts` se fallback deta hai.
 *   - `validateAdministrativeHierarchy`: Crop, Mandi, aur Yantra APIs ke liye location validate karta hai.
 * ============================================================================
 */
import { AdministrativeDivision, IAdministrativeDivision } from '../../models/AdministrativeDivision';
import { LGD_ADMINISTRATIVE_DATA, LGDState, LGDDistrict, LGDSubDistrict } from './lgd-data';

export interface StateUTSummary {
  code: string;
  name: string;
  type: 'STATE' | 'UT';
  subDistrictLabel: string;
}

export interface DistrictSummary {
  code: string;
  name: string;
  state: string;
  subDistrictLabel: string;
}

export interface SubDistrictSummary {
  code: string;
  name: string;
  district: string;
  state: string;
  subDistrictLabel: string;
}

export interface HierarchyValidationResult {
  isValid: boolean;
  normalizedState?: string;
  normalizedDistrict?: string;
  normalizedSubDistrict?: string;
  subDistrictLabel?: string;
  error?: string;
}

class AdministrativeService {
  private inMemoryStates: Map<string, LGDState> = new Map();
  private inMemoryDistricts: Map<string, { state: LGDState; district: LGDDistrict }> = new Map();

  constructor() {
    this.initInMemoryLookup();
  }

  private initInMemoryLookup() {
    for (const state of LGD_ADMINISTRATIVE_DATA) {
      const lowerName = state.name.toLowerCase();
      this.inMemoryStates.set(lowerName, state);
      this.inMemoryStates.set(lowerName.replace(/ and /g, ' & '), state);
      this.inMemoryStates.set(lowerName.replace(/ & /g, ' and '), state);
      this.inMemoryStates.set(state.code.toLowerCase(), state);
      for (const dist of state.districts) {
        const key = `${lowerName}::${dist.name.toLowerCase()}`;
        this.inMemoryDistricts.set(key, { state, district: dist });
      }
    }
  }

  /**
   * LGD dataset ko MongoDB (`AdministrativeDivision`) mein 500-record batches ke saath idempotently sync karta hai.
   */
  async syncLgdData(): Promise<{ states: number; districts: number; subDistricts: number }> {
    const operations: any[] = [];
    let stateCount = 0;
    let districtCount = 0;
    let subDistrictCount = 0;

    for (const st of LGD_ADMINISTRATIVE_DATA) {
      stateCount++;
      operations.push({
        updateOne: {
          filter: { code: st.code },
          update: {
            $set: {
              code: st.code,
              name: st.name,
              type: st.type,
              state: st.name,
              subDistrictLabel: st.subDistrictLabel,
              source: 'GOI_LGD',
              isActive: true,
              lastUpdated: new Date(),
            },
          },
          upsert: true,
        },
      });

      for (const dist of st.districts) {
        districtCount++;
        operations.push({
          updateOne: {
            filter: { code: dist.code },
            update: {
              $set: {
                code: dist.code,
                name: dist.name,
                type: 'DISTRICT',
                state: st.name,
                subDistrictLabel: st.subDistrictLabel,
                source: 'GOI_LGD',
                isActive: true,
                lastUpdated: new Date(),
              },
            },
            upsert: true,
          },
        });

        for (const sub of dist.subDistricts) {
          subDistrictCount++;
          operations.push({
            updateOne: {
              filter: { code: sub.code },
              update: {
                $set: {
                  code: sub.code,
                  name: sub.name,
                  type: 'SUB_DISTRICT',
                  state: st.name,
                  district: dist.name,
                  subDistrictLabel: st.subDistrictLabel,
                  source: 'GOI_LGD',
                  isActive: true,
                  lastUpdated: new Date(),
                },
              },
              upsert: true,
            },
          });
        }
      }
    }

    // Fast MongoDB write speed ke liye 500 operations ke batches mein bulkWrite karte hain
    const batchSize = 500;
    for (let i = 0; i < operations.length; i += batchSize) {
      const batch = operations.slice(i, i + batchSize);
      await AdministrativeDivision.bulkWrite(batch, { ordered: false });
    }

    return { states: stateCount, districts: districtCount, subDistricts: subDistrictCount };
  }

  /**
   * Alphabetical order mein sabhi 28 States aur 8 Union Territories (36 total) return karta hai.
   */
  async getAllStatesAndUTs(): Promise<StateUTSummary[]> {
    try {
      const docs = await AdministrativeDivision.find(
        { type: { $in: ['STATE', 'UT'] }, isActive: true },
        'code name type subDistrictLabel'
      )
        .sort({ name: 1 })
        .lean();

      if (docs.length >= 36) {
        return docs.map((d) => ({
          code: d.code,
          name: d.name,
          type: d.type as 'STATE' | 'UT',
          subDistrictLabel: d.subDistrictLabel || 'Sub-District',
        }));
      }
    } catch {
      // MongoDB offline ya disconnected test mein in-memory LGD dataset par fallback
    }

    // Ground-truth in-memory fallback
    return LGD_ADMINISTRATIVE_DATA.map((st) => ({
      code: st.code,
      name: st.name,
      type: st.type,
      subDistrictLabel: st.subDistrictLabel,
    })).sort((a, b) => a.name.localeCompare(b.name));
  }

  /**
   * Naam ya LGD code ke base par in-memory State/UT lookup karta hai.
   */
  findStateInMemory(stateQuery: string): LGDState | undefined {
    const q = stateQuery.trim().toLowerCase();
    return this.inMemoryStates.get(q);
  }

  /**
   * Diye gaye State ya Union Territory ke saare districts return karta hai.
   */
  async getDistrictsByState(stateQuery: string): Promise<DistrictSummary[]> {
    const stateObj = this.findStateInMemory(stateQuery);
    if (!stateObj) {
      return [];
    }

    try {
      const docs = await AdministrativeDivision.find(
        { type: 'DISTRICT', state: stateObj.name, isActive: true },
        'code name state subDistrictLabel'
      )
        .sort({ name: 1 })
        .lean();

      if (docs.length > 0) {
        return docs.map((d) => ({
          code: d.code,
          name: d.name,
          state: d.state,
          subDistrictLabel: d.subDistrictLabel || stateObj.subDistrictLabel,
        }));
      }
    } catch {
      // Fallback
    }

    return stateObj.districts
      .map((d) => ({
        code: d.code,
        name: d.name,
        state: stateObj.name,
        subDistrictLabel: stateObj.subDistrictLabel,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  /**
   * Diye gaye State aur District ke saare sub-districts / tehsils / taluks return karta hai.
   */
  async getSubDistricts(stateQuery: string, districtQuery: string): Promise<SubDistrictSummary[]> {
    const stateObj = this.findStateInMemory(stateQuery);
    if (!stateObj) {
      return [];
    }

    const distObj = stateObj.districts.find(
      (d) =>
        d.name.toLowerCase() === districtQuery.trim().toLowerCase() ||
        d.code.toLowerCase() === districtQuery.trim().toLowerCase()
    );

    if (!distObj) {
      return [];
    }

    try {
      const docs = await AdministrativeDivision.find(
        {
          type: 'SUB_DISTRICT',
          state: stateObj.name,
          district: distObj.name,
          isActive: true,
        },
        'code name state district subDistrictLabel'
      )
        .sort({ name: 1 })
        .lean();

      if (docs.length > 0) {
        return docs.map((d) => ({
          code: d.code,
          name: d.name,
          district: d.district!,
          state: d.state,
          subDistrictLabel: d.subDistrictLabel || stateObj.subDistrictLabel,
        }));
      }
    } catch {
      // Fallback
    }

    return distObj.subDistricts
      .map((s) => ({
        code: s.code,
        name: s.name,
        district: distObj.name,
        state: stateObj.name,
        subDistrictLabel: stateObj.subDistrictLabel,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  /**
   * Check karta hai ki state valid hai, district usi state ka hissa hai, aur subDistrict usi district mein aata hai.
   */
  validateAdministrativeHierarchy(
    state?: string,
    district?: string,
    subDistrict?: string
  ): HierarchyValidationResult {
    if (!state && !district) {
      return { isValid: true };
    }

    if (!state && district) {
      return {
        isValid: false,
        error: `District "${district}" was provided without specifying its parent State/Union Territory.`,
      };
    }

    const stateObj = this.findStateInMemory(state!);
    if (!stateObj) {
      return {
        isValid: false,
        error: `State or Union Territory "${state}" is not recognized as an official administrative division of India.`,
      };
    }

    if (!district) {
      return {
        isValid: true,
        normalizedState: stateObj.name,
        subDistrictLabel: stateObj.subDistrictLabel,
      };
    }

    const distObj = stateObj.districts.find(
      (d) =>
        d.name.toLowerCase() === district.trim().toLowerCase() ||
        d.code.toLowerCase() === district.trim().toLowerCase()
    );

    if (!distObj) {
      return {
        isValid: false,
        error: `District "${district}" does not belong to State "${stateObj.name}". Please select a valid district for ${stateObj.name}.`,
      };
    }

    if (subDistrict && subDistrict.trim()) {
      const subMatch = distObj.subDistricts.find(
        (s) =>
          s.name.toLowerCase() === subDistrict.trim().toLowerCase() ||
          s.code.toLowerCase() === subDistrict.trim().toLowerCase()
      );

      // Agar is district ke sub-districts catalogued hain aur user input match nahi hua toh error return karein
      if (distObj.subDistricts.length > 0 && !subMatch) {
        return {
          isValid: false,
          error: `${stateObj.subDistrictLabel} "${subDistrict}" was not found in District "${distObj.name}".`,
        };
      }

      return {
        isValid: true,
        normalizedState: stateObj.name,
        normalizedDistrict: distObj.name,
        normalizedSubDistrict: subMatch ? subMatch.name : subDistrict.trim(),
        subDistrictLabel: stateObj.subDistrictLabel,
      };
    }

    return {
      isValid: true,
      normalizedState: stateObj.name,
      normalizedDistrict: distObj.name,
      subDistrictLabel: stateObj.subDistrictLabel,
    };
  }
}

export const administrativeService = new AdministrativeService();
