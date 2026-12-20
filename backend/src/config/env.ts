/**
 * ============================================================================
 * FILE: backend/src/config/env.ts
 * PURPOSE: Pure backend ke environment variables (`.env`) ko load, validate,
 *          aur type-safe tarike se export karna using Zod (`envSchema`).
 *
 * IMPORTANT SECURITY CHECKS:
 *   - `resolveYantraUploadRoot()`: Production mein absolute writable `YANTRA_UPLOAD_DIR`
 *     mandatory karta hai; development/test mein `<cwd>/uploads/yantra` use karta hai.
 *   - `resolveTrustProxySetting()`: Blind `trust proxy: true` block karta hai.
 *   - `validateEnvConfig()`: Production mein default dev keys/secrets ya <32 char
 *     `JWT_SECRET` / `ADMIN_API_KEY` hone par server start hone se rok deta hai.
 *
 * NOTE: Is file ki Zod rules ya security checks ko change nahi karna hai.
 * ============================================================================
 */
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { z } from 'zod';

// Load .env from backend directory or project root
const envPaths = [
  path.resolve(process.cwd(), 'backend/.env'),
  path.resolve(process.cwd(), '.env'),
  path.resolve(__dirname, '../../.env'),
  path.resolve(__dirname, '../.env'),
];

for (const envPath of envPaths) {
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath });
    break;
  }
}
dotenv.config(); // fallback to default

export const DEFAULT_DEV_ADMIN_KEY = 'krishi_setu_admin_secret_key_2026';
export const DEFAULT_DEV_JWT_SECRET = 'krishi_setu_jwt_dev_secret_2026_change_in_prod';
export const MIN_PROD_SECRET_LENGTH = 32;

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  MONGODB_URI: z.string().default('mongodb://localhost:27017/krishi_setu'),
  CORS_ALLOWED_ORIGINS: z
    .string()
    .default(
      'http://localhost:3000,http://localhost:3001,http://localhost:5173,http://localhost:5174,http://localhost:5175,http://localhost:5176,http://127.0.0.1:3000,http://127.0.0.1:5173,http://127.0.0.1:5174,http://127.0.0.1:5175'
    ),
  TRUST_PROXY: z.string().trim().optional(),
  YANTRA_UPLOAD_DIR: z.string().trim().optional(),
  OGD_API_KEY: z.string().optional(),
  OGD_BASE_URL: z.string().default('https://api.data.gov.in/resource'),
  OGD_RESOURCE_ID: z.string().default('9ef84268-d588-465a-a308-a864a43d0070'),
  OSRM_BASE_URL: z.string().default('https://router.project-osrm.org'),
  ROUTING_PROVIDER: z.enum(['osrm', 'haversine']).default('osrm'),
  ADMIN_API_KEY: z.string().default(DEFAULT_DEV_ADMIN_KEY),
  EXTERNAL_API_TIMEOUT_MS: z.coerce.number().int().positive().default(10000),
  PRICE_STALE_AFTER_HOURS: z.coerce.number().int().positive().default(72),
  WEATHER_STALE_AFTER_HOURS: z.coerce.number().int().positive().default(6),
  JWT_SECRET: z.string().default(DEFAULT_DEV_JWT_SECRET),
  JWT_EXPIRES_IN: z.string().default('7d'),
  ALLOW_SEED: z
    .string()
    .default('false')
    .transform((v) => v === 'true'),
});

export type AppEnvConfig = z.infer<typeof envSchema>;

export function parseCorsOrigins(raw: string): string[] {
  return String(raw || '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

/**
 * Resolves a safe reverse-proxy trust setting without allowing blind `trust proxy: true`.
 */
export function resolveTrustProxySetting(
  rawTrustProxy?: string,
  nodeEnv: 'development' | 'test' | 'production' = 'development'
): boolean | number | string {
  const trimmed = (rawTrustProxy ?? '').trim();
  if (!trimmed) {
    // In production behind a standard single reverse proxy (Render/Railway/Nginx), default to 1 immediate hop
    return nodeEnv === 'production' ? 1 : false;
  }
  const lower = trimmed.toLowerCase();
  if (lower === 'false' || lower === '0' || lower === 'off') {
    return false;
  }
  if (lower === 'true' || lower === '*') {
    throw new Error(
      'Unsafe TRUST_PROXY configuration: blind wildcard "true" is disallowed; specify a hop count (e.g. "1") or trusted subnet.'
    );
  }
  if (/^\d+$/.test(trimmed)) {
    const hops = Number(trimmed);
    if (hops < 1 || hops > 10) {
      throw new Error('Invalid TRUST_PROXY hop count: must be between 1 and 10 (or "false").');
    }
    return hops;
  }
  if (['loopback', 'linklocal', 'uniquelocal'].includes(lower)) {
    return lower;
  }
  throw new Error(
    'Invalid TRUST_PROXY value: use "false", hop count "1".."10", "loopback", "linklocal", or "uniquelocal".'
  );
}

/**
 * Resolves the Krishi Yantra upload root directory.
 * Preserves the default `<cwd>/uploads/yantra` when unset; requires an absolute path when explicitly configured.
 */
export function resolveYantraUploadRoot(
  customDir?: string,
  nodeEnv: 'development' | 'test' | 'production' = 'development'
): string {
  const trimmed = (customDir ?? '').trim();
  if (!trimmed) {
    if (nodeEnv === 'production') {
      throw new Error(
        'Refusing to start in production: YANTRA_UPLOAD_DIR must be configured to an absolute writable persistent directory.'
      );
    }
    return path.resolve(process.cwd(), 'uploads/yantra');
  }
  if (trimmed.includes('\0') || /[\u0000-\u001f\u007f]/.test(trimmed)) {
    throw new Error('Invalid YANTRA_UPLOAD_DIR: contains control characters or null bytes.');
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)) {
    throw new Error('Invalid YANTRA_UPLOAD_DIR: URL schemes are not permitted; provide a local filesystem path.');
  }
  if (!path.isAbsolute(trimmed)) {
    throw new Error(
      'Invalid YANTRA_UPLOAD_DIR: custom upload directory must be an absolute path.'
    );
  }
  return path.resolve(trimmed);
}

export function validateEnvConfig(rawEnv: NodeJS.ProcessEnv): AppEnvConfig {
  const result = envSchema.safeParse(rawEnv);
  if (!result.success) {
    const issueSummary = result.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${issueSummary}`);
  }

  const data = result.data;

  // Reject missing (production), relative, or malformed YANTRA_UPLOAD_DIR and unsafe TRUST_PROXY
  resolveYantraUploadRoot(data.YANTRA_UPLOAD_DIR, data.NODE_ENV);
  resolveTrustProxySetting(data.TRUST_PROXY, data.NODE_ENV);

  if (data.NODE_ENV === 'production') {
    if (
      data.ADMIN_API_KEY === DEFAULT_DEV_ADMIN_KEY ||
      data.JWT_SECRET === DEFAULT_DEV_JWT_SECRET
    ) {
      throw new Error(
        'Refusing to start in production with default JWT_SECRET or ADMIN_API_KEY.'
      );
    }
    if (data.JWT_SECRET.trim().length < MIN_PROD_SECRET_LENGTH) {
      throw new Error(
        `Refusing to start in production: JWT_SECRET must be at least ${MIN_PROD_SECRET_LENGTH} characters.`
      );
    }
    if (data.ADMIN_API_KEY.trim().length < MIN_PROD_SECRET_LENGTH) {
      throw new Error(
        `Refusing to start in production: ADMIN_API_KEY must be at least ${MIN_PROD_SECRET_LENGTH} characters.`
      );
    }
  }

  return data;
}

function loadConfig() {
  try {
    return validateEnvConfig(process.env);
  } catch (err) {
    console.error(`❌  ${(err as Error).message}`);
    process.exit(1);
  }
}

export const config = loadConfig();

export const corsOrigins = parseCorsOrigins(config.CORS_ALLOWED_ORIGINS);
