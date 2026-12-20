/**
 * ============================================================================
 * MODULE: Farming Tasks Service (`backend/src/modules/tasks/tasks.service.ts`)
 * PURPOSE: Farmer ki daily kheti worklist (`FarmTask` model) ke CRUD operations,
 *          IST date-based UPCOMING/OVERDUE/COMPLETED status calculation, aur filtering.
 *
 * SECURITY: Har query `userId` verify karke sirf usi kisan ke tasks padhti/likhti hai.
 * COMMUNICATES WITH: `models/FarmTask.ts`, `tasks.routes.ts`, `appointments.service.ts`.
 * ============================================================================
 */
import { Types } from 'mongoose';
import { FarmTask, IFarmTask, TaskCategory, TaskPriority } from '../../models/FarmTask';
import { NotFoundError, ValidationError } from '../../shared/errors';

export interface CreateTaskInput {
  title: string;
  cropName?: string;
  category?: TaskCategory;
  priority?: TaskPriority;
  dueDate: string | Date;
  startTime?: string;
  endTime?: string;
  location?: string;
  notes?: string;
}

export interface UpdateTaskInput {
  title?: string;
  cropName?: string;
  category?: TaskCategory;
  priority?: TaskPriority;
  dueDate?: string | Date;
  startTime?: string;
  endTime?: string;
  location?: string;
  completed?: boolean;
  notes?: string;
}

export interface TaskListFilters {
  status?: 'ALL' | 'UPCOMING' | 'OVERDUE' | 'COMPLETED' | 'PENDING';
  category?: TaskCategory;
  date?: string;
  fromDate?: string;
  toDate?: string;
  search?: string;
  page?: number;
  limit?: number;
}

const TIME_RX = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Indian Standard Time (Asia/Kolkata) ke mutabik aaj ki 00:00 UTC boundary return karta hai.
 */
export function getIstTodayStartUtc(): Date {
  const istDateStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  return new Date(`${istDateStr}T00:00:00.000Z`);
}

/**
 * Optional startTime aur endTime ko HH:MM 24-hour format aur valid range mein check karta hai.
 */
export function validateOptionalTimeWindow(startTime?: string, endTime?: string) {
  const s = startTime?.trim();
  const e = endTime?.trim();
  if (s && !TIME_RX.test(s)) {
    throw new ValidationError('startTime must be in HH:MM 24-hour format (e.g. 07:30)');
  }
  if (e && !TIME_RX.test(e)) {
    throw new ValidationError('endTime must be in HH:MM 24-hour format (e.g. 09:00)');
  }
  if (s && e && s > e) {
    throw new ValidationError('endTime must be later than or equal to startTime');
  }
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function assertValidUserId(userId: string): Types.ObjectId {
  if (!userId || !Types.ObjectId.isValid(userId)) {
    throw new ValidationError('Authenticated user ID is required');
  }
  return new Types.ObjectId(userId);
}

function assertValidTaskId(taskId: string): Types.ObjectId {
  if (!taskId || !Types.ObjectId.isValid(taskId)) {
    throw new ValidationError('Invalid task identifier');
  }
  return new Types.ObjectId(taskId);
}

/**
 * Raw task document par computed `isOverdue` aur `scheduleStatus` flags attach karta hai.
 */
export function decorateTask(task: any, todayStartUtc = getIstTodayStartUtc()) {
  const due = new Date(task.dueDate);
  const completed = Boolean(task.completed);
  const isOverdue = !completed && !isNaN(due.getTime()) && due < todayStartUtc;
  const scheduleStatus = completed ? 'COMPLETED' : isOverdue ? 'OVERDUE' : 'UPCOMING';
  return {
    ...task,
    isOverdue,
    scheduleStatus,
  };
}

/**
 * Logged-in farmer ke filtered aur paginated tasks fetch karta hai (`UPCOMING`/`OVERDUE`/`COMPLETED`).
 */
export async function getTasks(
  userId: string,
  filters: TaskListFilters = {}
): Promise<{ tasks: any[]; total: number }> {
  const ownerId = assertValidUserId(userId);
  const query: Record<string, unknown> = { userId: ownerId };
  const todayStart = getIstTodayStartUtc();

  if (filters.category) {
    query.category = filters.category;
  }

  if (filters.status === 'COMPLETED') {
    query.completed = true;
  } else if (filters.status === 'PENDING') {
    query.completed = false;
  } else if (filters.status === 'UPCOMING') {
    query.completed = false;
    query.dueDate = { $gte: todayStart };
  } else if (filters.status === 'OVERDUE') {
    query.completed = false;
    query.dueDate = { $lt: todayStart };
  }

  if (filters.date) {
    const start = new Date(`${filters.date.slice(0, 10)}T00:00:00.000Z`);
    const end = new Date(`${filters.date.slice(0, 10)}T23:59:59.999Z`);
    if (isNaN(start.getTime())) {
      throw new ValidationError('Invalid date filter format');
    }
    query.dueDate = { $gte: start, $lte: end };
  } else if (filters.fromDate || filters.toDate) {
    const range: Record<string, Date> = {};
    if (filters.fromDate) {
      const f = new Date(filters.fromDate);
      if (isNaN(f.getTime())) throw new ValidationError('Invalid fromDate');
      range.$gte = f;
    }
    if (filters.toDate) {
      const t = new Date(
        filters.toDate.length === 10 ? `${filters.toDate}T23:59:59.999Z` : filters.toDate
      );
      if (isNaN(t.getTime())) throw new ValidationError('Invalid toDate');
      range.$lte = t;
    }
    if (query.dueDate && typeof query.dueDate === 'object') {
      Object.assign(range, query.dueDate);
    }
    query.dueDate = range;
  }

  if (filters.search && filters.search.trim()) {
    const rx = new RegExp(escapeRegex(filters.search.trim()), 'i');
    query.$or = [{ title: rx }, { cropName: rx }, { notes: rx }, { location: rx }];
  }

  const page = filters.page && filters.page > 0 ? filters.page : 1;
  const limit = filters.limit && filters.limit > 0 ? Math.min(200, filters.limit) : 100;

  const [rawTasks, total] = await Promise.all([
    FarmTask.find(query)
      .sort({ dueDate: 1, startTime: 1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select('-__v')
      .lean(),
    FarmTask.countDocuments(query),
  ]);

  return {
    tasks: rawTasks.map((t) => decorateTask(t, todayStart)),
    total,
  };
}

export async function getTaskById(taskId: string, userId: string) {
  const ownerId = assertValidUserId(userId);
  const id = assertValidTaskId(taskId);

  const task = await FarmTask.findOne({ _id: id, userId: ownerId }).select('-__v').lean();
  if (!task) {
    throw new NotFoundError('Farm task');
  }
  return decorateTask(task);
}

/**
 * Naya `FarmTask` record banata hai (ownership hamesha authenticated `userId` se bind hoti hai).
 */
export async function createTask(userId: string, input: CreateTaskInput): Promise<IFarmTask> {
  const ownerId = assertValidUserId(userId);
  const dueDate = new Date(input.dueDate);
  if (isNaN(dueDate.getTime())) {
    throw new ValidationError('Valid due date is required');
  }
  validateOptionalTimeWindow(input.startTime, input.endTime);

  const task = await FarmTask.create({
    userId: ownerId,
    title: input.title.trim(),
    cropName: input.cropName?.trim() || undefined,
    category: input.category || 'GENERAL',
    priority: input.priority || 'MEDIUM',
    dueDate,
    startTime: input.startTime?.trim() || undefined,
    endTime: input.endTime?.trim() || undefined,
    location: input.location?.trim() || undefined,
    completed: false,
    notes: input.notes?.trim() || undefined,
  });

  return decorateTask(task.toObject()) as unknown as IFarmTask;
}

export async function updateTask(
  taskId: string,
  userId: string,
  updates: UpdateTaskInput
): Promise<IFarmTask> {
  const ownerId = assertValidUserId(userId);
  const id = assertValidTaskId(taskId);

  const task = await FarmTask.findOne({ _id: id, userId: ownerId });
  if (!task) {
    throw new NotFoundError('Farm task');
  }

  const nextStart = updates.startTime !== undefined ? updates.startTime : task.startTime;
  const nextEnd = updates.endTime !== undefined ? updates.endTime : task.endTime;
  validateOptionalTimeWindow(nextStart, nextEnd);

  if (updates.title !== undefined) task.title = updates.title.trim();
  if (updates.cropName !== undefined) task.cropName = updates.cropName.trim() || undefined;
  if (updates.category !== undefined) task.category = updates.category;
  if (updates.priority !== undefined) task.priority = updates.priority;
  if (updates.dueDate !== undefined) {
    const d = new Date(updates.dueDate);
    if (isNaN(d.getTime())) {
      throw new ValidationError('Valid due date is required');
    }
    task.dueDate = d;
  }
  if (updates.startTime !== undefined) task.startTime = updates.startTime.trim() || undefined;
  if (updates.endTime !== undefined) task.endTime = updates.endTime.trim() || undefined;
  if (updates.location !== undefined) task.location = updates.location.trim() || undefined;
  if (updates.notes !== undefined) task.notes = updates.notes.trim() || undefined;

  if (updates.completed !== undefined) {
    task.completed = updates.completed;
    task.completedAt = updates.completed ? new Date() : undefined;
  }

  await task.save();
  return decorateTask(task.toObject()) as unknown as IFarmTask;
}

export async function deleteTask(taskId: string, userId: string): Promise<boolean> {
  const ownerId = assertValidUserId(userId);
  const id = assertValidTaskId(taskId);

  const res = await FarmTask.deleteOne({ _id: id, userId: ownerId });
  if (res.deletedCount === 0) {
    throw new NotFoundError('Farm task');
  }
  return true;
}
