/**
 * ============================================================================
 * FILE: backend/src/shared/errors.ts
 * PURPOSE: Pure API ke standard JSON response format aur central error handler.
 *
 * STANDARD ENVELOPE FORMAT:
 *   - Success: `{ success: true, data, meta? }` -> `successResponse()`
 *   - Error  : `{ success: false, error: { code, message, details? } }` -> `errorResponse()`
 *
 * ERROR CLASSES:
 *   - `AppError` (base), `ValidationError` (400), `NotFoundError` (404),
 *     `AuthenticationError` (401), `AuthorizationError` (403), `ExternalApiError` (502).
 *
 * `globalErrorHandler()`: Express ka aakhri middleware jo AppError, malformed JSON,
 * Mongoose ValidationError/CastError, aur Zod errors ko safe JSON response mein
 * badalta hai bina stack traces leak kiye.
 * ============================================================================
 */
import { Request, Response, NextFunction } from 'express';

// ─── Standard API response envelope ───────────────────────────────────────────

export interface ApiSuccess<T = unknown> {
  success: true;
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiError {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export function successResponse<T>(
  res: Response,
  data: T,
  statusCode = 200,
  meta?: Record<string, unknown>
) {
  const body: ApiSuccess<T> = { success: true, data };
  if (meta) body.meta = meta;
  return res.status(statusCode).json(body);
}

export function errorResponse(
  res: Response,
  statusCode: number,
  code: string,
  message: string,
  details?: unknown
) {
  const body: ApiError = { success: false, error: { code, message } };
  if (details !== undefined) body.error.details = details;
  return res.status(statusCode).json(body);
}

// ─── Custom error classes ──────────────────────────────────────────────────────

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super(400, 'VALIDATION_ERROR', message, details);
    this.name = 'ValidationError';
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string) {
    super(404, 'NOT_FOUND', `${resource} not found`);
    this.name = 'NotFoundError';
  }
}

export class AuthenticationError extends AppError {
  constructor(message: string, details?: unknown) {
    super(401, 'AUTHENTICATION_REQUIRED', message, details);
    this.name = 'AuthenticationError';
  }
}

export class AuthorizationError extends AppError {
  constructor(message: string, details?: unknown) {
    super(403, 'FORBIDDEN', message, details);
    this.name = 'AuthorizationError';
  }
}

export class ExternalApiError extends AppError {
  constructor(provider: string, message: string) {
    super(502, 'EXTERNAL_API_ERROR', `${provider}: ${message}`);
    this.name = 'ExternalApiError';
  }
}

// ─── Global error handler middleware ──────────────────────────────────────────

export function globalErrorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction
) {
  const isProd = process.env.NODE_ENV === 'production';
  const isDev = process.env.NODE_ENV === 'development';

  if (err instanceof AppError) {
    return errorResponse(res, err.statusCode, err.code, err.message, err.details);
  }

  // Malformed JSON payload from express.json() body-parser
  if (
    err instanceof SyntaxError &&
    'status' in err &&
    (err as { status?: number; type?: string }).status === 400 &&
    ((err as { type?: string }).type === 'entity.parse.failed' || 'body' in err)
  ) {
    return errorResponse(res, 400, 'INVALID_JSON', 'Malformed JSON request payload.');
  }

  // Mongoose validation errors — return sanitized field issues without raw internal objects
  if (
    err &&
    typeof err === 'object' &&
    'name' in err &&
    (err as { name: string }).name === 'ValidationError'
  ) {
    const rawErrors = (err as { errors?: Record<string, { message?: string }> }).errors;
    const sanitizedFields =
      rawErrors && typeof rawErrors === 'object'
        ? Object.entries(rawErrors).map(([field, detail]) => ({
            field,
            message: detail?.message || 'Invalid value',
          }))
        : undefined;
    return errorResponse(
      res,
      400,
      'DB_VALIDATION_ERROR',
      'Database validation failed',
      isProd ? undefined : sanitizedFields
    );
  }

  // Mongoose CastError (e.g. invalid ObjectId)
  if (
    err &&
    typeof err === 'object' &&
    'name' in err &&
    (err as { name: string }).name === 'CastError'
  ) {
    return errorResponse(res, 400, 'INVALID_IDENTIFIER', 'Invalid resource identifier format');
  }

  // Zod validation errors — return sanitized path/message list (never raw stack/Error object)
  if (
    err &&
    typeof err === 'object' &&
    'issues' in err &&
    Array.isArray((err as { issues?: unknown[] }).issues)
  ) {
    const rawIssues = (err as { issues: Array<{ path?: unknown[]; message?: string; code?: string }> }).issues;
    const sanitizedIssues = rawIssues.map((issue) => ({
      path: Array.isArray(issue.path) ? issue.path.map(String).join('.') : '',
      message: String(issue.message || 'Validation failed'),
      ...(issue.code ? { code: String(issue.code) } : {}),
    }));
    return errorResponse(res, 400, 'VALIDATION_ERROR', 'Request validation failed', {
      issues: sanitizedIssues,
    });
  }

  // Unknown errors — never leak internal stack traces or filesystem paths
  const safeMsg = err instanceof Error ? err.message : 'An unexpected error occurred';
  console.error('Unhandled error:', isDev ? err : safeMsg);
  return errorResponse(
    res,
    500,
    'INTERNAL_ERROR',
    isDev ? safeMsg : 'An unexpected error occurred'
  );
}
