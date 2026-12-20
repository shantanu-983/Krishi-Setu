/**
 * ============================================================================
 * FILE: backend/src/shared/validators.ts
 * PURPOSE: Backend routes ke liye common reusable Zod validation schemas
 *          aur pagination metadata helper.
 *
 * EXPORTS:
 *   - `paginationSchema` / `paginationMeta()`: `page` (default 1) aur `limit`
 *     (max 250) validate karke standard pagination meta object banata hai.
 *   - `MVP_STATES` / `stateSchema`: Pilot MP/UP check (jahan legacy endpoints
 *     use karte hain; Pan-India endpoints `administrativeService` use karte hain).
 *   - `coordinateSchema`, `nonNegativeNumber`, `positiveNumber`.
 *
 * COMMUNICATES WITH: `mandi.routes.ts`, `tasks.routes.ts`, `crop.routes.ts`.
 * ============================================================================
 */
import { z } from 'zod';

// ─── Common pagination ─────────────────────────────────────────────────────────

export const paginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(250).default(20),
});

export type Pagination = z.infer<typeof paginationSchema>;

export function paginationMeta(page: number, limit: number, total: number) {
  return {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };
}

// ─── State enum — restricted to MP and UP for MVP ─────────────────────────────

export const MVP_STATES = ['Madhya Pradesh', 'Uttar Pradesh'] as const;
export type MvpState = (typeof MVP_STATES)[number];

export const stateSchema = z
  .enum(MVP_STATES)
  .describe('State must be one of the MVP pilot states: Madhya Pradesh or Uttar Pradesh');

// ─── Coordinate validator ──────────────────────────────────────────────────────

export const coordinateSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

// ─── Non-negative number helper ────────────────────────────────────────────────

export const nonNegativeNumber = z.number().nonnegative('Value must be 0 or greater');

export const positiveNumber = z.number().positive('Value must be greater than 0');
