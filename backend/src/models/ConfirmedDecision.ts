/**
 * ============================================================================
 * MODEL: ConfirmedDecision (`confirmeddecisions` collection)
 * PURPOSE: Jab farmer Smart Mandi comparison ke baad apna bechne ka final
 *          decision confirm karta hai, uska historical record store hota hai.
 *
 * RELATIONSHIPS & INDEXES:
 *   - `userId -> User`, `decisionId -> DecisionResult`, `cropId -> Crop`, `mandiId -> Mandi`.
 *   - Indexes: `{ userId, confirmedAt: -1 }` aur `{ confirmedAt: -1 }` user-wise
 *     decision history fast fetch karne ke liye.
 * ============================================================================
 */
import { Schema, model, Document, Types } from 'mongoose';

export interface IConfirmedDecision extends Document {
  userId?: Types.ObjectId;
  decisionId?: Types.ObjectId;
  cropId?: Types.ObjectId;
  cropName: string;
  quantityQuintals: number;
  mandiId?: Types.ObjectId;
  mandiName: string;
  district?: string;
  state?: string;
  vehicleType: string;
  distanceKm: number | null;
  quotedPricePerQ: number;
  transportPerQ: number;
  netRealizationPerQ: number;
  netTotalInr: number;
  villageName: string;
  confirmedAt: Date;
  status: 'CONFIRMED' | 'DISPATCHED' | 'COMPLETED' | 'CANCELLED';
  createdAt: Date;
  updatedAt: Date;
}

const confirmedDecisionSchema = new Schema<IConfirmedDecision>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    decisionId: { type: Schema.Types.ObjectId, ref: 'DecisionResult', index: true },
    cropId: { type: Schema.Types.ObjectId, ref: 'Crop', index: true },
    cropName: { type: String, required: true },
    quantityQuintals: { type: Number, required: true },
    mandiId: { type: Schema.Types.ObjectId, ref: 'Mandi', index: true },
    mandiName: { type: String, required: true },
    district: { type: String, default: '' },
    state: { type: String, default: '' },
    vehicleType: { type: String, required: true },
    distanceKm: { type: Number, default: null },
    quotedPricePerQ: { type: Number, required: true },
    transportPerQ: { type: Number, required: true },
    netRealizationPerQ: { type: Number, required: true },
    netTotalInr: { type: Number, required: true },
    villageName: { type: String, default: 'Kukrail, Lucknow' },
    confirmedAt: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: ['CONFIRMED', 'DISPATCHED', 'COMPLETED', 'CANCELLED'],
      default: 'CONFIRMED',
    },
  },
  { timestamps: true }
);

confirmedDecisionSchema.index({ userId: 1, confirmedAt: -1 });
confirmedDecisionSchema.index({ confirmedAt: -1 });

export const ConfirmedDecision = model<IConfirmedDecision>(
  'ConfirmedDecision',
  confirmedDecisionSchema
);
