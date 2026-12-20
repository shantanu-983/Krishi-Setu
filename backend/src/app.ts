/**
 * ============================================================================
 * FILE: backend/src/app.ts
 * PURPOSE: Express Application Factory (`createApp`) — saari middleware aur API
 *          routes ko ek jagah jodta hai.
 *
 * COMMUNICATES WITH:
 *   - Security & Middleware: `helmet` (HTTP headers), `cors` (allowed frontend
 *     origins), `express.json` (1 MB payload limit), `morgan` (HTTP logs).
 *   - 12 Feature Modules (`/api/v1/*`): mandi, crop, weather, schemes, villages,
 *     auth, tasks/schedules, ai, notifications, soil, locations, yantra.
 *   - Infrastructure Routes: `healthRouter`, `docsRouter`.
 *   - Error Handling: JSON 404 fallback + `globalErrorHandler` (`shared/errors.ts`).
 *
 * NOTE: Sirf public machinery photos (`/uploads/yantra/listings`) static serve
 *       hoti hain; private KYC documents kabhi public static URL se nahi khulte.
 * ============================================================================
 */
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import {
  config,
  parseCorsOrigins,
  resolveTrustProxySetting,
} from './config/env';
import { AppError, globalErrorHandler } from './shared/errors';
import { healthRouter } from './routes/health.routes';
import { docsRouter } from './routes/docs.routes';
import { mandiRouter } from './modules/mandi/mandi.routes';
import { cropRouter } from './modules/crop/crop.routes';
import { weatherRouter } from './modules/weather/weather.routes';
import { schemesRouter } from './modules/schemes/schemes.routes';
import { villageRouter } from './modules/village/village.routes';
import { authRouter } from './modules/auth/auth.routes';
import { tasksRouter } from './modules/tasks/tasks.routes';
import { aiRouter } from './modules/ai/ai.routes';
import { notificationsRouter } from './modules/notifications/notifications.routes';
import { soilRouter } from './modules/soil/soil.routes';
import { locationRouter } from './modules/location/location.routes';
import { yantraRouter } from './modules/yantra/yantra.routes';
import { PUBLIC_LISTINGS_UPLOAD_DIR } from './modules/yantra/storage.service';

export interface CreateAppOptions {
  nodeEnv?: 'development' | 'test' | 'production';
  corsAllowedOrigins?: string;
  trustProxy?: boolean | number | string;
}

export function createApp(options: CreateAppOptions = {}) {
  const app = express();
  const effectiveEnv =
    options.nodeEnv ||
    (process.env.NODE_ENV as 'development' | 'test' | 'production' | undefined) ||
    config.NODE_ENV;
  const effectiveAllowedOrigins = parseCorsOrigins(
    options.corsAllowedOrigins ?? process.env.CORS_ALLOWED_ORIGINS ?? config.CORS_ALLOWED_ORIGINS
  );
  const trustProxySetting =
    options.trustProxy !== undefined
      ? options.trustProxy
      : resolveTrustProxySetting(process.env.TRUST_PROXY ?? config.TRUST_PROXY, effectiveEnv);

  app.set('trust proxy', trustProxySetting);

  // ── Security & Middleware ────────────────────────────────────────────────────
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (e.g. mobile apps, curl, server-to-server)
        if (!origin) return callback(null, true);

        const normalizedOrigin = origin.trim().replace(/\/+$/, '');

        // Allow any localhost / 127.0.0.1 port ONLY outside production
        if (effectiveEnv !== 'production') {
          if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(normalizedOrigin)) {
            return callback(null, true);
          }
        }

        // Allow explicitly configured normalized origins
        if (effectiveAllowedOrigins.includes(normalizedOrigin)) {
          return callback(null, true);
        }

        return callback(
          new AppError(403, 'CORS_ORIGIN_DENIED', `Origin ${normalizedOrigin} not allowed by CORS`)
        );
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  if (process.env.NODE_ENV !== 'test') {
    app.use(morgan('dev'));
  }

  // ── API Routes ───────────────────────────────────────────────────────────────
  const api = '/api/v1';

  app.use(api, healthRouter);
  app.use(api, docsRouter);
  app.use(api, mandiRouter);
  app.use(api, cropRouter);
  app.use(api, weatherRouter);
  app.use(`${api}/schemes`, schemesRouter);
  app.use(`${api}/villages`, villageRouter);
  app.use(`${api}/auth`, authRouter);
  app.use(`${api}/tasks`, tasksRouter);
  app.use(`${api}/schedules`, tasksRouter);
  app.use(`${api}/ai`, aiRouter);
  app.use(`${api}/notifications`, notificationsRouter);
  // Public read-only static serving ONLY for listing machinery photos (NEVER mount private KYC uploads)
  app.use(
    '/uploads/yantra/listings',
    (_req, res, next) => {
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      next();
    },
    express.static(PUBLIC_LISTINGS_UPLOAD_DIR, {
      dotfiles: 'deny',
      index: false,
      fallthrough: true,
    })
  );

  app.use(`${api}/soil`, soilRouter);
  app.use(`${api}/locations`, locationRouter);
  app.use(`${api}/yantra`, yantraRouter);

  // ── 404 Handler ──────────────────────────────────────────────────────────────
  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Route not found' },
    });
  });

  // ── Global Error Handler ─────────────────────────────────────────────────────
  app.use(globalErrorHandler);

  return app;
}
