/**
 * ============================================================================
 * MODEL: WeatherRecord (`weatherrecords` collection)
 * PURPOSE: Open-Meteo se fetch kiya gaya daily weather cache (`FORECAST` vs
 *          `HISTORICAL` ERA5), jisme `currentConditions` snapshot aur source metadata hota hai.
 *
 * KEY DESIGN & INDEXES:
 *   - Null rainfall/humidity kabhi 0 ya 60% mein convert nahi ki jati.
 *   - Unique `{ latitude, longitude, date, recordType }` canonical coordinates ke
 *     saath duplicate cache records rokta hai; `retrievedAt: -1` freshness check karta hai.
 * ============================================================================
 */
import { Schema, model, Document } from 'mongoose';

// ─── WeatherRecord Model ───────────────────────────────────────────────────────
// Stores weather data fetched from Open-Meteo.
// FORECAST and HISTORICAL records are stored separately and clearly labelled.

export type WeatherRecordType = 'FORECAST' | 'HISTORICAL';

export interface ICachedCurrentConditions {
  temperatureC?: number | null;
  relativeHumidityPercent?: number | null;
  apparentTemperatureC?: number | null;
  precipitationMm?: number | null;
  weatherCode?: number | null;
  windspeedKmh?: number | null;
  isDay?: boolean | null;
  observedAt?: string | null;
}

export interface IWeatherRecord extends Document {
  latitude: number;
  longitude: number;
  requestedLatitude?: number;
  requestedLongitude?: number;
  locationLabel?: string;    // Human-readable label, e.g. "Bhopal, MP"
  recordType: WeatherRecordType;
  date: Date;                // The date this observation/forecast is FOR
  // Daily variables (from Open-Meteo daily API)
  maxTempC?: number | null;
  minTempC?: number | null;
  precipitationSumMm?: number | null;
  et0FaoEvapotranspirationMm?: number | null;
  weatherCode?: number | null;      // WMO weather code
  windspeedMaxKmh?: number | null;
  // Last observed live current snapshot (when returned by Open-Meteo forecast API)
  currentConditions?: ICachedCurrentConditions | null;
  // Source provenance
  sourceName: string;        // "Open-Meteo Forecast API" or "Open-Meteo Historical API"
  sourceUrl: string;
  retrievedAt: Date;
  modelUsed?: string;        // e.g. "best_match", "era5"
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const currentConditionsSchema = new Schema<ICachedCurrentConditions>(
  {
    temperatureC: { type: Number, default: null },
    relativeHumidityPercent: { type: Number, default: null },
    apparentTemperatureC: { type: Number, default: null },
    precipitationMm: { type: Number, default: null },
    weatherCode: { type: Number, default: null },
    windspeedKmh: { type: Number, default: null },
    isDay: { type: Boolean, default: null },
    observedAt: { type: String, default: null },
  },
  { _id: false }
);

const weatherRecordSchema = new Schema<IWeatherRecord>(
  {
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true },
    requestedLatitude: Number,
    requestedLongitude: Number,
    locationLabel: String,
    recordType: { type: String, required: true, enum: ['FORECAST', 'HISTORICAL'] },
    date: { type: Date, required: true },
    maxTempC: Number,
    minTempC: Number,
    precipitationSumMm: { type: Number, min: 0 },
    et0FaoEvapotranspirationMm: Number,
    weatherCode: Number,
    windspeedMaxKmh: { type: Number, min: 0 },
    currentConditions: { type: currentConditionsSchema, default: undefined },
    sourceName: { type: String, required: true },
    sourceUrl: { type: String, required: true },
    retrievedAt: { type: Date, required: true, default: Date.now },
    modelUsed: String,
    notes: String,
  },
  { timestamps: true }
);

// Unique: (lat, lon, date, recordType) — no duplicate entries
weatherRecordSchema.index(
  { latitude: 1, longitude: 1, date: 1, recordType: 1 },
  { unique: true }
);
weatherRecordSchema.index({ date: -1 });
weatherRecordSchema.index({ retrievedAt: -1 });

export const WeatherRecord = model<IWeatherRecord>('WeatherRecord', weatherRecordSchema);
