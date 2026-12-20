/**
 * ============================================================================
 * MODEL: AdministrativeDivision (`administrativedivisions` collection)
 * PURPOSE: Bharat ke sabhi 36 States/UTs -> Districts -> Sub-Districts
 *          (Tehsil / Taluk / Mandal / Block) ki official GOI LGD hierarchy.
 *
 * KEY FIELDS & INDEXES:
 *   - `code`: Unique LGD/administrative code.
 *   - `type`: 'STATE' | 'UT' | 'DISTRICT' | 'SUB_DISTRICT'.
 *   - Compound indexes `{ type, state }`, `{ type, state, district }`, aur
 *     `{ name, state, district }` frontend ke cascading dropdowns ko fast banate hain.
 *
 * USED BY: `location/administrative.service.ts`, `crop`, `mandi`, `yantra`.
 * ============================================================================
 */
import { Schema, model, Document } from 'mongoose';

export type DivisionType = 'STATE' | 'UT' | 'DISTRICT' | 'SUB_DISTRICT';

export interface IAdministrativeDivision extends Document {
  code: string;                 // Standardized administrative / LGD code
  name: string;                 // Official entity name (e.g., "Uttar Pradesh", "Lucknow", "Bakshi Ka Talab")
  type: DivisionType;           // STATE, UT, DISTRICT, SUB_DISTRICT
  state: string;                // Parent State/UT name
  district?: string;            // Parent District name (for SUB_DISTRICT)
  subDistrictLabel?: string;    // Local administrative designation (Tehsil, Taluk, Mandal, Circle, Sub-District)
  source: string;               // e.g. "GOI_LGD" (Local Government Directory)
  lastUpdated: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const administrativeDivisionSchema = new Schema<IAdministrativeDivision>(
  {
    code: { type: String, required: true, unique: true, trim: true, index: true },
    name: { type: String, required: true, trim: true },
    type: {
      type: String,
      required: true,
      enum: ['STATE', 'UT', 'DISTRICT', 'SUB_DISTRICT'],
      index: true,
    },
    state: { type: String, required: true, trim: true, index: true },
    district: { type: String, trim: true, index: true },
    subDistrictLabel: { type: String, trim: true },
    source: { type: String, default: 'GOI_LGD' },
    lastUpdated: { type: Date, default: Date.now },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Compound indexes for rapid dependent dropdown queries and validation
administrativeDivisionSchema.index({ type: 1, state: 1 });
administrativeDivisionSchema.index({ type: 1, state: 1, district: 1 });
administrativeDivisionSchema.index({ name: 1, state: 1, district: 1 });

export const AdministrativeDivision = model<IAdministrativeDivision>(
  'AdministrativeDivision',
  administrativeDivisionSchema
);
