/**
 * ============================================================================
 * MODULE: Appointments & Unified Schedule Service (`appointments.service.ts`)
 * PURPOSE: Farmer ki Mandi/Expert visits (`Appointment` model) ke CRUD operations aur
 *          dashboard ke liye Tasks + Appointments + Yantra Bookings ka unified summary.
 *
 * COMMUNICATES WITH: `models/Appointment.ts`, `models/FarmTask.ts`,
 *   `models/MachineryBooking.ts`, `tasks.service.ts`, `tasks.routes.ts`.
 * ============================================================================
 */
import { Types } from 'mongoose';
import {
  Appointment,
  AppointmentStatus,
  AppointmentType,
} from '../../models/Appointment';
import { FarmTask } from '../../models/FarmTask';
import { MachineryBooking } from '../../models/MachineryBooking';
import { NotFoundError, ValidationError } from '../../shared/errors';
import {
  decorateTask,
  escapeRegex,
  getIstTodayStartUtc,
  validateOptionalTimeWindow,
} from './tasks.service';

export interface CreateAppointmentInput {
  title: string;
  appointmentType: AppointmentType;
  scheduledDate: string | Date;
  startTime?: string;
  endTime?: string;
  location?: string;
  relatedCrop?: string;
  notes?: string;
}

export interface UpdateAppointmentInput {
  title?: string;
  appointmentType?: AppointmentType;
  scheduledDate?: string | Date;
  startTime?: string;
  endTime?: string;
  location?: string;
  relatedCrop?: string;
  notes?: string;
  status?: AppointmentStatus;
}

export interface AppointmentFilters {
  status?: AppointmentStatus | 'ALL';
  appointmentType?: AppointmentType;
  date?: string;
  fromDate?: string;
  toDate?: string;
  search?: string;
  page?: number;
  limit?: number;
}

function assertValidUserId(userId: string): Types.ObjectId {
  if (!userId || !Types.ObjectId.isValid(userId)) {
    throw new ValidationError('Authenticated user ID is required');
  }
  return new Types.ObjectId(userId);
}

function assertValidAppointmentId(id: string): Types.ObjectId {
  if (!id || !Types.ObjectId.isValid(id)) {
    throw new ValidationError('Invalid appointment identifier');
  }
  return new Types.ObjectId(id);
}

/**
 * Logged-in farmer ke appointments status, type, date range aur keyword ke hisab se fetch karta hai.
 */
export async function getAppointments(userId: string, filters: AppointmentFilters = {}) {
  const ownerId = assertValidUserId(userId);
  const query: Record<string, unknown> = { userId: ownerId };

  if (filters.status && filters.status !== 'ALL') {
    query.status = filters.status;
  }
  if (filters.appointmentType) {
    query.appointmentType = filters.appointmentType;
  }

  if (filters.date) {
    const start = new Date(`${filters.date.slice(0, 10)}T00:00:00.000Z`);
    const end = new Date(`${filters.date.slice(0, 10)}T23:59:59.999Z`);
    if (isNaN(start.getTime())) {
      throw new ValidationError('Invalid date filter format');
    }
    query.scheduledDate = { $gte: start, $lte: end };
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
    query.scheduledDate = range;
  }

  if (filters.search && filters.search.trim()) {
    const rx = new RegExp(escapeRegex(filters.search.trim()), 'i');
    query.$or = [{ title: rx }, { location: rx }, { relatedCrop: rx }, { notes: rx }];
  }

  const page = filters.page && filters.page > 0 ? filters.page : 1;
  const limit = filters.limit && filters.limit > 0 ? Math.min(200, filters.limit) : 100;

  const [appointments, total] = await Promise.all([
    Appointment.find(query)
      .sort({ scheduledDate: 1, startTime: 1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select('-__v')
      .lean(),
    Appointment.countDocuments(query),
  ]);

  return { appointments, total };
}

export async function getAppointmentById(appointmentId: string, userId: string) {
  const ownerId = assertValidUserId(userId);
  const id = assertValidAppointmentId(appointmentId);

  const doc = await Appointment.findOne({ _id: id, userId: ownerId }).select('-__v').lean();
  if (!doc) {
    throw new NotFoundError('Appointment');
  }
  return doc;
}

export async function createAppointment(userId: string, input: CreateAppointmentInput) {
  const ownerId = assertValidUserId(userId);
  const scheduledDate = new Date(input.scheduledDate);
  if (isNaN(scheduledDate.getTime())) {
    throw new ValidationError('Valid appointment date is required');
  }
  validateOptionalTimeWindow(input.startTime, input.endTime);

  const doc = await Appointment.create({
    userId: ownerId,
    title: input.title.trim(),
    appointmentType: input.appointmentType || 'MANDI_VISIT',
    scheduledDate,
    startTime: input.startTime?.trim() || undefined,
    endTime: input.endTime?.trim() || undefined,
    location: input.location?.trim() || undefined,
    relatedCrop: input.relatedCrop?.trim() || undefined,
    notes: input.notes?.trim() || undefined,
    status: 'SCHEDULED',
  });

  return doc.toObject();
}

export async function updateAppointment(
  appointmentId: string,
  userId: string,
  updates: UpdateAppointmentInput
) {
  const ownerId = assertValidUserId(userId);
  const id = assertValidAppointmentId(appointmentId);

  const doc = await Appointment.findOne({ _id: id, userId: ownerId });
  if (!doc) {
    throw new NotFoundError('Appointment');
  }

  const nextStart = updates.startTime !== undefined ? updates.startTime : doc.startTime;
  const nextEnd = updates.endTime !== undefined ? updates.endTime : doc.endTime;
  validateOptionalTimeWindow(nextStart, nextEnd);

  if (updates.title !== undefined) doc.title = updates.title.trim();
  if (updates.appointmentType !== undefined) doc.appointmentType = updates.appointmentType;
  if (updates.scheduledDate !== undefined) {
    const d = new Date(updates.scheduledDate);
    if (isNaN(d.getTime())) {
      throw new ValidationError('Valid appointment date is required');
    }
    doc.scheduledDate = d;
  }
  if (updates.startTime !== undefined) doc.startTime = updates.startTime.trim() || undefined;
  if (updates.endTime !== undefined) doc.endTime = updates.endTime.trim() || undefined;
  if (updates.location !== undefined) doc.location = updates.location.trim() || undefined;
  if (updates.relatedCrop !== undefined) doc.relatedCrop = updates.relatedCrop.trim() || undefined;
  if (updates.notes !== undefined) doc.notes = updates.notes.trim() || undefined;
  if (updates.status !== undefined) {
    doc.status = updates.status;
    doc.completedAt = updates.status === 'COMPLETED' ? new Date() : undefined;
  }

  await doc.save();
  return doc.toObject();
}

export async function deleteAppointment(appointmentId: string, userId: string): Promise<boolean> {
  const ownerId = assertValidUserId(userId);
  const id = assertValidAppointmentId(appointmentId);

  const res = await Appointment.deleteOne({ _id: id, userId: ownerId });
  if (res.deletedCount === 0) {
    throw new NotFoundError('Appointment');
  }
  return true;
}

/**
 * Authenticated farmer ke dashboard aur Schedule tab ke liye read-only summary banata hai:
 * - `FarmTask` se upcoming aur overdue kheti kaam
 * - `Appointment` se upcoming mandi/expert visits
 * - `MachineryBooking` se active/completed Krishi Yantra rental bookings
 */
export async function getScheduleSummary(userId: string) {
  const ownerId = assertValidUserId(userId);
  const todayStart = getIstTodayStartUtc();

  const [
    allTasks,
    upcomingAppointments,
    appointmentCounts,
    yantraBookings,
  ] = await Promise.all([
    FarmTask.find({ userId: ownerId })
      .sort({ dueDate: 1, startTime: 1 })
      .select('-__v')
      .lean(),
    Appointment.find({
      userId: ownerId,
      status: 'SCHEDULED',
      scheduledDate: { $gte: todayStart },
    })
      .sort({ scheduledDate: 1, startTime: 1 })
      .limit(5)
      .select('-__v')
      .lean(),
    Appointment.aggregate([
      { $match: { userId: ownerId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    MachineryBooking.find({
      farmerUserId: ownerId,
      status: { $in: ['PENDING', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED'] },
    })
      .populate('listingId', 'titleEn titleHi brand modelName serviceLocation')
      .sort({ serviceDate: 1, startHour: 1 })
      .limit(10)
      .select('bookingCode serviceDate startHour endHour durationHours status farmLocation priceSnapshot listingId createdAt')
      .lean(),
  ]);

  const decoratedTasks = allTasks.map((t) => decorateTask(t, todayStart));
  const upcomingTasks = decoratedTasks.filter((t) => t.scheduleStatus === 'UPCOMING').slice(0, 5);
  const overdueTasks = decoratedTasks.filter((t) => t.scheduleStatus === 'OVERDUE');
  const completedCount = decoratedTasks.filter((t) => t.scheduleStatus === 'COMPLETED').length;

  const apptMap = Object.fromEntries(appointmentCounts.map((c: any) => [c._id, c.count]));

  return {
    taskCounts: {
      total: decoratedTasks.length,
      upcoming: decoratedTasks.filter((t) => t.scheduleStatus === 'UPCOMING').length,
      overdue: overdueTasks.length,
      completed: completedCount,
    },
    upcomingTasks,
    overdueTasks: overdueTasks.slice(0, 5),
    appointmentCounts: {
      scheduled: apptMap.SCHEDULED || 0,
      completed: apptMap.COMPLETED || 0,
      cancelled: apptMap.CANCELLED || 0,
    },
    upcomingAppointments,
    yantraBookings: yantraBookings.map((b: any) => ({
      _id: String(b._id),
      bookingCode: b.bookingCode,
      title:
        b.listingId?.titleEn ||
        [b.listingId?.brand, b.listingId?.modelName].filter(Boolean).join(' ') ||
        'Machinery Booking',
      titleHi: b.listingId?.titleHi || undefined,
      serviceDate: b.serviceDate,
      startHour: b.startHour,
      endHour: b.endHour,
      durationHours: b.durationHours,
      status: b.status,
      district: b.farmLocation?.district || b.listingId?.serviceLocation?.district || '',
      state: b.farmLocation?.state || b.listingId?.serviceLocation?.state || '',
      totalEstimatedInr: b.priceSnapshot?.totalEstimatedInr ?? null,
    })),
  };
}
