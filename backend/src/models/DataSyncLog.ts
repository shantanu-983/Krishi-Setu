/**
 * ============================================================================
 * MODEL: DataSyncLog (`datasynclogs` collection)
 * PURPOSE: OGD API sync, CSV mandi price import, aur routing sync runs ka
 *          audit trail (fetched/inserted/updated/failed counts & timestamps).
 *
 * KEY INDEXES: `syncType`, `status`, `{ createdAt: -1 }`, `{ syncType, createdAt: -1 }`.
 * USED BY: `mandi/ogd.service.ts`, `mandi/csv-import.service.ts`, `mandi.routes.ts`.
 * ============================================================================
 */
import { Schema, model, Document } from 'mongoose';

export type SyncType = 'OGD_MANDI_PRICES' | 'CSV_IMPORT' | 'ROUTING_CACHE';
export type SyncStatus = 'SUCCESS' | 'FAILED' | 'PARTIAL';

export interface IDataSyncLog extends Document {
  syncType: SyncType;
  status: SyncStatus;
  recordsFetched: number;
  recordsInserted: number;
  recordsUpdated: number;
  recordsSkipped: number;
  recordsFailed: number;
  state?: string;
  sourceUrl?: string;
  startedAt: Date;
  completedAt: Date;
  durationMs: number;
  errorMessage?: string;
  triggeredBy: string;
  details?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const dataSyncLogSchema = new Schema<IDataSyncLog>(
  {
    syncType: {
      type: String,
      required: true,
      enum: ['OGD_MANDI_PRICES', 'CSV_IMPORT', 'ROUTING_CACHE'],
      index: true,
    },
    status: {
      type: String,
      required: true,
      enum: ['SUCCESS', 'FAILED', 'PARTIAL'],
      index: true,
    },
    recordsFetched: { type: Number, default: 0 },
    recordsInserted: { type: Number, default: 0 },
    recordsUpdated: { type: Number, default: 0 },
    recordsSkipped: { type: Number, default: 0 },
    recordsFailed: { type: Number, default: 0 },
    state: String,
    sourceUrl: String,
    startedAt: { type: Date, required: true },
    completedAt: { type: Date, required: true },
    durationMs: { type: Number, required: true },
    errorMessage: String,
    triggeredBy: { type: String, default: 'MANUAL_ADMIN' },
    details: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

dataSyncLogSchema.index({ createdAt: -1 });
dataSyncLogSchema.index({ syncType: 1, createdAt: -1 });

export const DataSyncLog = model<IDataSyncLog>('DataSyncLog', dataSyncLogSchema);
