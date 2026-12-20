export const DEV_DEFAULT_API_BASE_URL = 'http://localhost:3000/api/v1';

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '::1', '0.0.0.0']);

function stripTrailingSlashes(url) {
  return String(url || '').trim().replace(/\/+$/, '');
}

/**
 * Validates `VITE_API_BASE_URL` cleanly:
 * - In development / non-production builds, falls back to localhost:3000 when unset.
 * - In production builds (`isProductionBuild = true`), fails if missing, malformed,
 *   non-HTTPS, or pointing to localhost / 127.0.0.1 / loopback addresses.
 */
export function validateProductionApiBaseUrl(rawUrl, isProductionBuild = false) {
  const trimmed = stripTrailingSlashes(rawUrl);

  if (!isProductionBuild) {
    return trimmed || DEV_DEFAULT_API_BASE_URL;
  }

  if (!trimmed) {
    throw new Error(
      'Production frontend build blocked: VITE_API_BASE_URL must be set to your hosted HTTPS backend API base URL (e.g. https://api.example.com/api/v1).'
    );
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(
      `Production frontend build blocked: VITE_API_BASE_URL ("${trimmed}") is not a valid absolute URL.`
    );
  }

  if (parsed.protocol !== 'https:') {
    throw new Error(
      `Production frontend build blocked: VITE_API_BASE_URL must use HTTPS in production (received protocol "${parsed.protocol}").`
    );
  }

  const host = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (LOCAL_HOSTNAMES.has(host) || host.endsWith('.localhost')) {
    throw new Error(
      `Production frontend build blocked: VITE_API_BASE_URL must not point to localhost or loopback ("${parsed.hostname}").`
    );
  }

  return trimmed;
}

export function resolveApiBaseUrl(rawEnvUrl) {
  return stripTrailingSlashes(rawEnvUrl || DEV_DEFAULT_API_BASE_URL);
}
