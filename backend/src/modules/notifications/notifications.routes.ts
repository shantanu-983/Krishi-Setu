/**
 * ============================================================================
 * MODULE: Notifications Routes (`backend/src/modules/notifications/notifications.routes.ts`)
 * PURPOSE: Farmer ko dikhne wale TASK, WEATHER, SCHEME, aur MANDI alerts ko fetch
 *          karne aur read mark karne ke API endpoints (`/api/v1/notifications/*`).
 *
 * AUTH FLOW: Optional Bearer JWT support (`getOptionalUserId`) — logged-in user ko
 *   apne personal + global alerts milte hain; guest sirf global alerts dekhta hai.
 * COMMUNICATES WITH: `notifications.service.ts`, `config/env.ts`, `shared/errors.ts`.
 * ============================================================================
 */
import { Router, Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../../config/env';
import {
  syncAndGetNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} from './notifications.service';
import { successResponse, errorResponse } from '../../shared/errors';

export const notificationsRouter = Router();

/**
 * Authorization header mein Bearer token valid ho toh `userId` nikalta hai, warna undefined deta hai.
 */
function getOptionalUserId(req: Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      const payload = jwt.verify(token, config.JWT_SECRET) as { userId: string };
      return payload.userId;
    } catch {
      // Invalid ya expired token ko silently ignore karke guest view allow karte hain
    }
  }
  return undefined;
}

// GET /api/v1/notifications — Alerts sync karke latest 20 notifications fetch karna
notificationsRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = getOptionalUserId(req);
    const notifications = await syncAndGetNotifications(userId);
    return successResponse(res, notifications, 200);
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/v1/notifications/:id/read — Single notification ko read mark karna
notificationsRouter.patch('/:id/read', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const userId = getOptionalUserId(req);
    const updated = await markNotificationAsRead(id, userId);
    return successResponse(res, { success: updated, id });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/notifications/mark-all-read — Sabhi unread notifications ko read mark karna
notificationsRouter.post('/mark-all-read', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = getOptionalUserId(req);
    const count = await markAllNotificationsAsRead(userId);
    return successResponse(res, { success: true, count });
  } catch (err) {
    return next(err);
  }
});
