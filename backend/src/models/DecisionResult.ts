/**
 * ============================================================================
 * MODEL: DecisionResult (`decisionresults` collection)
 * PURPOSE: Smart Mandi Decision Engine ke har comparison run ka complete snapshot
 *          save karta hai — ranked mandis, vehicle recommendation, net realization.
 *
 * RELATIONSHIPS & INDEXES:
 *   - `userId -> User`, `villageId -> Village`, `cropId -> Crop`,
 *     `recommendedMandiId -> Mandi`, `mandis[].mandiId -> Mandi`.
 *   - Indexes: `{ createdAt: -1 }`, `{ cropId, createdAt: -1 }`, `{ villageId, createdAt: -1 }`.
 * ============================================================================
 */
import { Schema, model, Document, Types } from 'mongoose';

export interface DecisionMandiBreakdown {
  mandiId: Types.ObjectId;
  mandiName: string;
  district: string;
  state: string;
  distanceKm: number | null;
  durationMinutes: number | null;
  routingProvider: string;
  coordinatesVerified: boolean;
  isRouteApproximate: boolean;
  dataQualityScore: number;
  reliabilityIndicator: 'HIGH' | 'MEDIUM' | 'LOW' | 'INSUFFICIENT_DATA';
  qualityDisclosures: string[];
  confidenceScore: number; // Backwards-compatible alias for dataQualityScore
  modalPriceInr: number | null;
  minPriceInr?: number | null;
  maxPriceInr?: number | null;
  priceObservationDate: Date | null;
  priceDataType: string;
  isPriceStale: boolean;
  priceAgeHours: number | null;
  vehicleRecommendation: {
    vehicleType: string;
    displayName: string;
    capacityRange: string;
    fitsQuantity: boolean;
    tripsNeeded: number;
    scenario: 'LOW' | 'AVERAGE' | 'HIGH';
    ratePerKm: number;
    loadingCharges: number;
    unloadingCharges: number;
    totalTransportCostInr: number;
    costPerQuintalInr: number;
  };
  grossSaleValueInr: number | null;
  totalTransportCostInr: number | null;
  otherSellingCostsInr: number | null;
  estimatedNetRealizationInr: number | null;
  netRealizationPerQuintalInr: number | null;
  rank: number;
  status: 'COMPLETE' | 'INCOMPLETE' | 'NO_PRICE_DATA' | 'ROUTE_UNAVAILABLE';
  missingFields: string[];
}

export interface IDecisionResult extends Document {
  userId?: Types.ObjectId;
  villageId?: Types.ObjectId;
  villageName: string;
  originCoordinates: {
    latitude: number;
    longitude: number;
  };
  cropId: Types.ObjectId;
  cropName: string;
  variety?: string;
  quantityQuintals: number;
  recommendedMandiId?: Types.ObjectId;
  recommendedMandiName?: string;
  bestEstimatedNetRealizationInr?: number;
  bestNetRealizationPerQuintal?: number;
  mandis: DecisionMandiBreakdown[];
  disclaimer: string;
  generatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const decisionMandiBreakdownSchema = new Schema(
  {
    mandiId: { type: Schema.Types.ObjectId, ref: 'Mandi', required: true },
    mandiName: { type: String, required: true },
    district: { type: String, required: true },
    state: { type: String, required: true },
    distanceKm: { type: Number, default: null },
    durationMinutes: { type: Number, default: null },
    routingProvider: { type: String, default: 'osrm' },
    coordinatesVerified: { type: Boolean, default: false },
    isRouteApproximate: { type: Boolean, default: false },
    dataQualityScore: { type: Number, default: 50 },
    reliabilityIndicator: {
      type: String,
      enum: ['HIGH', 'MEDIUM', 'LOW', 'INSUFFICIENT_DATA'],
      default: 'MEDIUM',
    },
    qualityDisclosures: { type: [String], default: [] },
    confidenceScore: { type: Number, default: 50 },
    modalPriceInr: { type: Number, default: null },
    minPriceInr: { type: Number, default: null },
    maxPriceInr: { type: Number, default: null },
    priceObservationDate: { type: Date, default: null },
    priceDataType: { type: String, default: 'SYNTHETIC_DEMO' },
    isPriceStale: { type: Boolean, default: false },
    priceAgeHours: { type: Number, default: null },
    vehicleRecommendation: {
      vehicleType: String,
      displayName: String,
      capacityRange: String,
      fitsQuantity: Boolean,
      tripsNeeded: { type: Number, default: 1 },
      scenario: { type: String, enum: ['LOW', 'AVERAGE', 'HIGH'], default: 'AVERAGE' },
      ratePerKm: Number,
      loadingCharges: Number,
      unloadingCharges: Number,
      totalTransportCostInr: Number,
      costPerQuintalInr: Number,
    },
    grossSaleValueInr: { type: Number, default: null },
    totalTransportCostInr: { type: Number, default: null },
    otherSellingCostsInr: { type: Number, default: null },
    estimatedNetRealizationInr: { type: Number, default: null },
    netRealizationPerQuintalInr: { type: Number, default: null },
    rank: { type: Number, default: 1 },
    status: { type: String, enum: ['COMPLETE', 'INCOMPLETE', 'NO_PRICE_DATA', 'ROUTE_UNAVAILABLE'], default: 'COMPLETE' },
    missingFields: [String],
  },
  { _id: false }
);

const decisionResultSchema = new Schema<IDecisionResult>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    villageId: { type: Schema.Types.ObjectId, ref: 'Village', index: true },
    villageName: { type: String, required: true },
    originCoordinates: {
      latitude: { type: Number, required: true },
      longitude: { type: Number, required: true },
    },
    cropId: { type: Schema.Types.ObjectId, ref: 'Crop', required: true, index: true },
    cropName: { type: String, required: true },
    variety: String,
    quantityQuintals: { type: Number, required: true, min: 0.1 },
    recommendedMandiId: { type: Schema.Types.ObjectId, ref: 'Mandi' },
    recommendedMandiName: String,
    bestEstimatedNetRealizationInr: Number,
    bestNetRealizationPerQuintal: Number,
    mandis: [decisionMandiBreakdownSchema],
    disclaimer: { type: String, required: true },
    generatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

decisionResultSchema.index({ createdAt: -1 });
decisionResultSchema.index({ cropId: 1, createdAt: -1 });
decisionResultSchema.index({ villageId: 1, createdAt: -1 });

export const DecisionResult = model<IDecisionResult>('DecisionResult', decisionResultSchema);
