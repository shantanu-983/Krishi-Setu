/**
 * ============================================================================
 * MODULE: Tasks & Schedules Routes (`backend/src/modules/tasks/tasks.routes.ts`)
 * PURPOSE: Authenticated farmer ke Farming Tasks (`/api/v1/tasks*`),
 *          Appointments (`/api/v1/schedules/appointments*`), aur unified
 *          Schedule Summary (`/api/v1/schedules/summary`) handle karta hai.
 *
 * SECURITY: Sabhi routes par `requireAuth` lagu hai — har query logged-in
 *   farmer ke `req.user._id` se isolated rehti hai.
 * COMMUNICATES WITH: `tasks.service.ts`, `appointments.service.ts`, `shared/auth.middleware.ts`.
 * ============================================================================
 */
import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { TASK_CATEGORIES } from '../../models/FarmTask';
import { APPOINTMENT_STATUSES, APPOINTMENT_TYPES } from '../../models/Appointment';
import {
  getTasks,
  getTaskById,
  createTask,
  updateTask,
  deleteTask,
} from './tasks.service';
import {
  getAppointments,
  getAppointmentById,
  createAppointment,
  updateAppointment,
  deleteAppointment,
  getScheduleSummary,
} from './appointments.service';
import { requireAuth } from '../../shared/auth.middleware';
import { paginationMeta } from '../../shared/validators';
import { successResponse } from '../../shared/errors';

export const tasksRouter = Router();

// Sabhi schedule, task aur appointment operations par strict JWT protection lagu hai
tasksRouter.use(requireAuth);

const categoryEnum = z.enum(TASK_CATEGORIES);
const priorityEnum = z.enum(['LOW', 'MEDIUM', 'HIGH']);
const appointmentTypeEnum = z.enum(APPOINTMENT_TYPES);
const appointmentStatusEnum = z.enum(APPOINTMENT_STATUSES);

const createTaskSchema = z
  .object({
    title: z.string().trim().min(2, 'Task title must be at least 2 characters').max(200),
    cropName: z.string().trim().max(100).optional(),
    relatedCrop: z.string().trim().max(100).optional(),
    category: categoryEnum.optional(),
    scheduleType: categoryEnum.optional(),
    priority: priorityEnum.optional(),
    dueDate: z.string().min(1).optional(),
    scheduledDate: z.string().min(1).optional(),
    startTime: z.string().trim().max(10).optional(),
    endTime: z.string().trim().max(10).optional(),
    location: z.string().trim().max(200).optional(),
    notes: z.string().trim().max(1000).optional(),
    description: z.string().trim().max(1000).optional(),
  })
  .refine((d) => Boolean(d.dueDate || d.scheduledDate), {
    message: 'Due date is required',
    path: ['dueDate'],
  });

const updateTaskSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  cropName: z.string().trim().max(100).optional(),
  relatedCrop: z.string().trim().max(100).optional(),
  category: categoryEnum.optional(),
  scheduleType: categoryEnum.optional(),
  priority: priorityEnum.optional(),
  dueDate: z.string().optional(),
  scheduledDate: z.string().optional(),
  startTime: z.string().trim().max(10).optional(),
  endTime: z.string().trim().max(10).optional(),
  location: z.string().trim().max(200).optional(),
  completed: z.boolean().optional(),
  notes: z.string().trim().max(1000).optional(),
  description: z.string().trim().max(1000).optional(),
});

const listTasksQuerySchema = z.object({
  status: z.enum(['ALL', 'UPCOMING', 'OVERDUE', 'COMPLETED', 'PENDING']).optional(),
  category: categoryEnum.optional(),
  date: z.string().optional(),
  fromDate: z.string().optional(),
  toDate: z.string().optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

const createAppointmentSchema = z.object({
  title: z.string().trim().min(2, 'Appointment title must be at least 2 characters').max(200),
  appointmentType: appointmentTypeEnum.default('MANDI_VISIT'),
  scheduledDate: z.string().min(1, 'Scheduled date is required'),
  startTime: z.string().trim().max(10).optional(),
  endTime: z.string().trim().max(10).optional(),
  location: z.string().trim().max(200).optional(),
  relatedCrop: z.string().trim().max(100).optional(),
  notes: z.string().trim().max(1000).optional(),
});

const updateAppointmentSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  appointmentType: appointmentTypeEnum.optional(),
  scheduledDate: z.string().optional(),
  startTime: z.string().trim().max(10).optional(),
  endTime: z.string().trim().max(10).optional(),
  location: z.string().trim().max(200).optional(),
  relatedCrop: z.string().trim().max(100).optional(),
  notes: z.string().trim().max(1000).optional(),
  status: appointmentStatusEnum.optional(),
});

const listAppointmentsQuerySchema = z.object({
  status: z.enum(['ALL', 'SCHEDULED', 'COMPLETED', 'CANCELLED']).optional(),
  appointmentType: appointmentTypeEnum.optional(),
  date: z.string().optional(),
  fromDate: z.string().optional(),
  toDate: z.string().optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

// ─── GET /api/v1/schedules/summary (Upcoming Tasks + Appointments + Read-Only Yantra Bookings) ───
tasksRouter.get('/summary', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const summary = await getScheduleSummary(String(req.user!._id));
    return successResponse(res, summary, 200);
  } catch (err) {
    return next(err);
  }
});

// ─── Appointments Sub-Routes (Mandi/Expert Visits Manage Karne Ke Liye) ─────────
tasksRouter.get('/appointments', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const query = listAppointmentsQuerySchema.parse(req.query);
    const { appointments, total } = await getAppointments(String(req.user!._id), query);
    return successResponse(
      res,
      appointments,
      200,
      paginationMeta(query.page, query.limit, total)
    );
  } catch (err) {
    return next(err);
  }
});

tasksRouter.post('/appointments', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = createAppointmentSchema.parse(req.body);
    const created = await createAppointment(String(req.user!._id), input);
    return successResponse(res, created, 201);
  } catch (err) {
    return next(err);
  }
});

tasksRouter.get('/appointments/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const item = await getAppointmentById(id, String(req.user!._id));
    return successResponse(res, item, 200);
  } catch (err) {
    return next(err);
  }
});

tasksRouter.patch('/appointments/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const updates = updateAppointmentSchema.parse(req.body);
    const updated = await updateAppointment(id, String(req.user!._id), updates);
    return successResponse(res, updated, 200);
  } catch (err) {
    return next(err);
  }
});

tasksRouter.delete('/appointments/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    await deleteAppointment(id, String(req.user!._id));
    return successResponse(res, { deleted: true, id }, 200);
  } catch (err) {
    return next(err);
  }
});

// ─── Farming Tasks / Schedules CRUD (/api/v1/tasks* aur /api/v1/schedules*) ────
tasksRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const query = listTasksQuerySchema.parse(req.query);
    const { tasks, total } = await getTasks(String(req.user!._id), query);
    return successResponse(
      res,
      tasks,
      200,
      paginationMeta(query.page, query.limit, total)
    );
  } catch (err) {
    return next(err);
  }
});

tasksRouter.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const task = await getTaskById(id, String(req.user!._id));
    return successResponse(res, task, 200);
  } catch (err) {
    return next(err);
  }
});

tasksRouter.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = createTaskSchema.parse(req.body);
    const task = await createTask(String(req.user!._id), {
      title: parsed.title,
      cropName: parsed.cropName ?? parsed.relatedCrop,
      category: parsed.category ?? parsed.scheduleType,
      priority: parsed.priority,
      dueDate: (parsed.dueDate || parsed.scheduledDate)!,
      startTime: parsed.startTime,
      endTime: parsed.endTime,
      location: parsed.location,
      notes: parsed.notes ?? parsed.description,
    });
    return successResponse(res, task, 201);
  } catch (err) {
    return next(err);
  }
});

tasksRouter.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const parsed = updateTaskSchema.parse(req.body);
    const task = await updateTask(id, String(req.user!._id), {
      title: parsed.title,
      cropName: parsed.cropName ?? parsed.relatedCrop,
      category: parsed.category ?? parsed.scheduleType,
      priority: parsed.priority,
      dueDate: parsed.dueDate ?? parsed.scheduledDate,
      startTime: parsed.startTime,
      endTime: parsed.endTime,
      location: parsed.location,
      completed: parsed.completed,
      notes: parsed.notes ?? parsed.description,
    });
    return successResponse(res, task, 200);
  } catch (err) {
    return next(err);
  }
});

tasksRouter.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    await deleteTask(id, String(req.user!._id));
    return successResponse(res, { deleted: true, id }, 200);
  } catch (err) {
    return next(err);
  }
});
