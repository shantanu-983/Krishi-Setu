/**
 * Krishi Yantra Booking, Pricing, Operator Assignment & State-Machine Service
 *
 * Yeh file machinery rental ka poora lifecycle manage karti hai:
 *  - IST timezone ke aadhar par HOUR, DAY (24h), aur ACRE (`Math.max(2, Math.ceil(acres * hoursPerAcre))`) pricing & slots
 *  - Immutable `priceSnapshot` jisme `settlementMode: 'OFFLINE_DIRECT'` rehta hai (koi online payment gateway nahi)
 *  - Operator-aware date availability check (`getListingAvailabilityForDate`)
 *  - Concurrency-safe booking hold (`PENDING`) aur mandatory operator assignment ke saath `ACCEPTED` transition
 *  - Strict lifecycle state transitions (`PENDING` -> `ACCEPTED` -> `IN_PROGRESS` -> `COMPLETED` / `REJECTED` / `CANCELLED` / `EXPIRED`)
 *  - Suspended provider guard (sirf pre-suspension ACCEPTED bookings hi poori ki ja sakti hain)
 */
import crypto from 'crypto';
import mongoose, { Types } from 'mongoose';
import {
  BookingStatus,
  IMachineryBooking,
  IPriceSnapshot,
  MachineryBooking,
} from '../../models/MachineryBooking';
import { BookingSlotLock } from '../../models/BookingSlotLock';
import { MachineryCatalogueItem } from '../../models/MachineryCatalogueItem';
import { MachineryCategory } from '../../models/MachineryCategory';
import { IMachineryListing, MachineryListing } from '../../models/MachineryListing';
import { MachineryOperator } from '../../models/MachineryOperator';
import { IMachineryProvider, MachineryProvider } from '../../models/MachineryProvider';
import { YantraAuditLog } from '../../models/YantraAuditLog';
import { YantraReview } from '../../models/YantraReview';
import { administrativeService } from '../location/administrative.service';
import {
  AppError,
  AuthorizationError,
  NotFoundError,
  ValidationError,
} from '../../shared/errors';
import { recordYantraAuditLog } from './audit.service';
import {
  acquireSlotLocksAtomically,
  computePendingExpiresAt,
  expireStalePendingBookings,
  releaseSlotLocksForBooking,
} from './booking-hold.service';

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const MAX_ADVANCE_BOOKING_DAYS = 90;
const DAY_HOURS = Array.from({ length: 24 }, (_, idx) => idx);

export interface FarmLocationInput {
  state: string;
  district: string;
  tehsil?: string;
  village?: string;
  pinCode: string;
  landmark?: string;
  latitude?: number;
  longitude?: number;
}

export interface EstimateBookingInput {
  listingId: string;
  serviceDate: string;
  startHour?: number;
  requestedUnits: number;
}

export interface CreateBookingInput extends EstimateBookingInput {
  farmLocation: FarmLocationInput;
  farmerNotes?: string;
}

export interface BookingListFilter {
  status?: BookingStatus;
  serviceDate?: string;
  q?: string;
  providerId?: string;
  page?: number;
  limit?: number;
}

/**
 * Server ke local timezone par nirbhar kiye bina current IST calendar date (YYYY-MM-DD) aur hour (0..23) nikalta hai
 */
export function getCurrentIstDateAndHour(now: Date = new Date()): {
  dateIst: string;
  hourIst: number;
} {
  const shifted = new Date(now.getTime() + IST_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  return {
    dateIst: `${year}-${month}-${day}`,
    hourIst: shifted.getUTCHours(),
  };
}

function assertValidCalendarDateIst(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    throw new ValidationError(`Invalid serviceDate "${dateStr}". Expected YYYY-MM-DD in IST.`);
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() + 1 !== m ||
    dt.getUTCDate() !== d
  ) {
    throw new ValidationError(`Invalid calendar date "${dateStr}".`);
  }
  return dateStr;
}

function istDateAndHourToUtc(serviceDateIst: string, hourIst: number): Date {
  const baseMs = Date.parse(`${serviceDateIst}T00:00:00.000+05:30`);
  if (Number.isNaN(baseMs)) {
    throw new ValidationError(`Invalid IST serviceDate: ${serviceDateIst}`);
  }
  return new Date(baseMs + hourIst * 60 * 60 * 1000);
}

function addDaysToIstDate(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
    dt.getUTCDate()
  ).padStart(2, '0')}`;
}

function assertFutureSchedulableDate(serviceDateIst: string, now: Date = new Date()): string {
  const normalized = assertValidCalendarDateIst(serviceDateIst);
  const { dateIst: todayIst } = getCurrentIstDateAndHour(now);

  // Pending hold policy serviceDate 00:00 IST par expire hoti hai, isliye booking kam se kam 1 IST din aage ki honi chahiye
  if (normalized <= todayIst) {
    throw new ValidationError(
      `Bookings must be scheduled for a future IST date after ${todayIst}.`
    );
  }

  const maxDate = addDaysToIstDate(todayIst, MAX_ADVANCE_BOOKING_DAYS);
  if (normalized > maxDate) {
    throw new ValidationError(
      `Bookings cannot be scheduled more than ${MAX_ADVANCE_BOOKING_DAYS} days in advance (max ${maxDate} IST).`
    );
  }

  return normalized;
}

/**
 * Listing pricing unit aur requestedUnits ke hisaab se exact occupied slot hours [0..23] aur duration nikalta hai:
 *  - HOUR: startHour se exact integer ghante
 *  - DAY: poora 24-ghante IST din [0..23] (ek booking mein 1 din)
 *  - ACRE: Math.max(2, Math.ceil(acres * hoursPerAcre)) ghante startHour se
 */
export function resolveScheduleAndPricing(
  listing: IMachineryListing,
  input: { startHour?: number; requestedUnits: number },
  now: Date = new Date()
): {
  startHour: number;
  endHour: number;
  durationHours: number;
  slotHours: number[];
  priceSnapshot: IPriceSnapshot;
} {
  const { unit, rateInr, minBookingUnits, transportChargeInr, operatorChargeInr, otherChargeInr } =
    listing.pricing;
  const minUnits = minBookingUnits || 1;
  const requestedUnits = Number(input.requestedUnits);

  if (!Number.isFinite(requestedUnits) || requestedUnits <= 0) {
    throw new ValidationError('requestedUnits must be greater than zero.');
  }
  if (requestedUnits < minUnits) {
    throw new ValidationError(
      `Minimum booking quantity for this machine is ${minUnits} ${unit.toLowerCase()}(s).`
    );
  }

  let startHour: number;
  let durationHours: number;

  if (unit === 'HOUR') {
    if (!Number.isInteger(requestedUnits)) {
      throw new ValidationError('For HOUR pricing, requestedUnits must be a whole number of hours.');
    }
    if (input.startHour === undefined || !Number.isInteger(input.startHour)) {
      throw new ValidationError('startHour (0-23 IST) is required for HOUR rentals.');
    }
    startHour = input.startHour;
    durationHours = requestedUnits;
  } else if (unit === 'DAY') {
    if (requestedUnits !== 1) {
      throw new ValidationError(
        'For DAY pricing, each single-date booking covers 1 complete IST day (requestedUnits must be 1).'
      );
    }
    startHour = 0;
    durationHours = 24;
  } else {
    // ACRE
    if (input.startHour === undefined || !Number.isInteger(input.startHour)) {
      throw new ValidationError('startHour (0-23 IST) is required for ACRE rentals.');
    }
    startHour = input.startHour;
    const hoursPerAcre = listing.pricing.hoursPerAcre || 1.5;
    durationHours = Math.max(2, Math.ceil(requestedUnits * hoursPerAcre));
  }

  if (startHour < 0 || startHour > 23) {
    throw new ValidationError('startHour must be between 0 and 23 (IST).');
  }
  const endHour = startHour + durationHours;
  if (endHour > 24) {
    throw new ValidationError(
      `Requested duration (${durationHours} hour(s) starting at ${String(startHour).padStart(
        2,
        '0'
      )}:00 IST) exceeds the 24:00 IST boundary of the selected service date. Please pick an earlier startHour.`
    );
  }

  const slotHours: number[] = [];
  for (let h = startHour; h < endHour; h++) {
    slotHours.push(h);
  }

  const baseRentalInr = Math.round(rateInr * requestedUnits * 100) / 100;
  const transport = Math.round((transportChargeInr ?? 0) * 100) / 100;
  const operatorCharge = Math.round((operatorChargeInr ?? 0) * 100) / 100;
  const other = Math.round((otherChargeInr ?? 0) * 100) / 100;
  const totalEstimatedInr =
    Math.round((baseRentalInr + transport + operatorCharge + other) * 100) / 100;

  return {
    startHour,
    endHour,
    durationHours,
    slotHours,
    priceSnapshot: {
      currency: 'INR',
      unit,
      unitRateInr: rateInr,
      unitsBilled: requestedUnits,
      baseRentalInr,
      transportChargeInr: transport,
      operatorChargeInr: operatorCharge,
      otherChargeInr: other,
      totalEstimatedInr,
      settlementMode: 'OFFLINE_DIRECT',
      calculatedAt: now,
    },
  };
}

async function loadEligibleBookableListing(listingId: string) {
  if (!mongoose.isValidObjectId(listingId)) {
    throw new ValidationError('Invalid listingId.');
  }

  const listing = await MachineryListing.findById(listingId);
  if (!listing || listing.approvalStatus !== 'APPROVED' || !listing.isAvailableForBooking) {
    throw new NotFoundError('Available approved machinery listing');
  }

  const [provider, catalogueItem] = await Promise.all([
    MachineryProvider.findOne({ _id: listing.providerId, verificationStatus: 'VERIFIED' }),
    MachineryCatalogueItem.findOne({ _id: listing.catalogueItemId, isActive: true }).lean(),
  ]);

  if (!provider || !catalogueItem) {
    throw new NotFoundError('Available approved machinery listing');
  }

  const category = await MachineryCategory.findOne({
    code: catalogueItem.category,
    isActive: true,
  }).lean();
  if (!category) {
    throw new NotFoundError('Available approved machinery listing');
  }

  return { listing, provider, catalogueItem };
}

function validateAndNormalizeFarmLocation(loc: FarmLocationInput) {
  const hierarchy = administrativeService.validateAdministrativeHierarchy(
    loc.state,
    loc.district,
    loc.tehsil
  );
  if (!hierarchy.isValid) {
    throw new ValidationError(hierarchy.error || 'Invalid Indian farm location.');
  }
  const hasLat = loc.latitude !== undefined && loc.latitude !== null;
  const hasLon = loc.longitude !== undefined && loc.longitude !== null;
  if (hasLat !== hasLon) {
    throw new ValidationError('Both latitude and longitude must be provided together.');
  }

  return {
    state: hierarchy.normalizedState!,
    district: hierarchy.normalizedDistrict!,
    tehsil: hierarchy.normalizedSubDistrict || loc.tehsil?.trim() || undefined,
    village: loc.village?.trim() || undefined,
    pinCode: loc.pinCode.trim(),
    ...(loc.landmark?.trim() ? { landmark: loc.landmark.trim() } : {}),
    ...(hasLat && hasLon ? { latitude: loc.latitude, longitude: loc.longitude } : {}),
  };
}

function sanitizePopulatedBooking(bookingDoc: Record<string, any>) {
  const copy = { ...bookingDoc };
  if (copy.operatorId && typeof copy.operatorId === 'object') {
    const op = { ...copy.operatorId };
    delete op.licenseNumber;
    copy.operatorId = op;
  }
  if (copy.providerId && typeof copy.providerId === 'object') {
    const prov = { ...copy.providerId };
    delete prov.kycDocuments;
    copy.providerId = prov;
  }
  return copy;
}

function generateBookingCode(): string {
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  const ts = Date.now().toString(36).toUpperCase().slice(-4);
  return `KY-${ts}-${suffix}`;
}

/**
 * Kisi listing ke liye ek IST date (default kal IST) ki public service-availability dikhata hai.
 * Koi bhi hour tabhi available mana jata hai jab:
 *  - listing APPROVED & available ho, provider VERIFIED (non-suspended) ho, catalogue/category active ho
 *  - machine par us hour ka koi conflict lock na ho
 *  - kam se kam ek provider-owned operator ACTIVE ho, skilled ho, us din leave/blocked na ho, aur free ho
 */
export async function getListingAvailabilityForDate(
  listingId: string,
  requestedDate?: string
) {
  const now = new Date();
  await expireStalePendingBookings(now);

  const { listing, provider } = await loadEligibleBookableListing(listingId);
  const { dateIst: todayIst } = getCurrentIstDateAndHour(now);
  const serviceDate = requestedDate
    ? assertValidCalendarDateIst(requestedDate)
    : addDaysToIstDate(todayIst, 1);

  if (serviceDate <= todayIst) {
    throw new ValidationError(
      `Availability checks and bookings apply to future IST dates after ${todayIst}.`
    );
  }

  const [machineLocks, skilledOperators] = await Promise.all([
    BookingSlotLock.find({
      resourceType: 'MACHINE',
      resourceId: listing._id,
      serviceDate,
    })
      .select('slotHour lockState expiresAt')
      .sort({ slotHour: 1 })
      .lean(),
    MachineryOperator.find({
      providerId: provider._id,
      skilledCatalogueIds: listing.catalogueItemId,
    })
      .select('_id status blockedDates')
      .lean(),
  ]);

  const activeSkilledOps = skilledOperators.filter((op) => op.status === 'ACTIVE');
  const eligibleOnDateOps = activeSkilledOps.filter(
    (op) => !(op.blockedDates || []).some((entry) => entry.date === serviceDate)
  );

  const operatorBusyHours = new Map<string, Set<number>>();
  if (eligibleOnDateOps.length > 0) {
    const opLocks = await BookingSlotLock.find({
      resourceType: 'OPERATOR',
      resourceId: { $in: eligibleOnDateOps.map((op) => op._id) },
      serviceDate,
    })
      .select('resourceId slotHour')
      .lean();

    for (const l of opLocks) {
      const key = String(l.resourceId);
      const set = operatorBusyHours.get(key) ?? new Set<number>();
      set.add(l.slotHour);
      operatorBusyHours.set(key, set);
    }
  }

  const lockMap = new Map<number, { lockState: string; expiresAt: Date | null }>();
  for (const l of machineLocks) {
    lockMap.set(l.slotHour, { lockState: l.lockState, expiresAt: l.expiresAt });
  }

  const occupiedHours = Array.from(lockMap.keys()).sort((a, b) => a - b);
  const noOpReason =
    skilledOperators.length === 0
      ? 'NO_ELIGIBLE_OPERATOR'
      : activeSkilledOps.length === 0
        ? 'OPERATOR_UNAVAILABLE_OR_ON_LEAVE'
        : eligibleOnDateOps.length === 0
          ? 'OPERATOR_BLOCKED_ON_DATE'
          : 'OPERATOR_BUSY';

  const hourlySlots = DAY_HOURS.map((hour) => {
    const existing = lockMap.get(hour);
    const machineAvailable = !existing;
    const operatorAvailable =
      eligibleOnDateOps.length > 0 &&
      eligibleOnDateOps.some((op) => !operatorBusyHours.get(String(op._id))?.has(hour));
    const available = machineAvailable && operatorAvailable;

    return {
      hour,
      label: `${String(hour).padStart(2, '0')}:00 - ${String(hour + 1).padStart(2, '0')}:00 IST`,
      available,
      machineAvailable,
      operatorAvailable,
      lockState: existing?.lockState || null,
      unavailableReason: available
        ? null
        : !machineAvailable
          ? 'MACHINE_RESERVED'
          : noOpReason,
    };
  });

  const availableHours = hourlySlots.filter((s) => s.available).map((s) => s.hour);
  const operatorUnavailableHours = hourlySlots
    .filter((s) => !s.operatorAvailable)
    .map((s) => s.hour);

  return {
    listingId: listing._id,
    serviceDate,
    timezone: 'Asia/Kolkata',
    pricing: listing.pricing,
    occupiedHours,
    operatorUnavailableHours,
    availableHours,
    hasEligibleOperatorOnDate: eligibleOnDateOps.length > 0,
    eligibleOperatorsCount: eligibleOnDateOps.length,
    isFullDayAvailable: availableHours.length === 24,
    isFullDayBooked: availableHours.length === 0,
    hourlySlots,
  };
}

/**
 * Booking request submit karne se pehle server-side keemat ka anumaan (price breakdown) calculate karta hai
 */
export async function estimateBookingPrice(input: EstimateBookingInput) {
  const now = new Date();
  const serviceDate = assertFutureSchedulableDate(input.serviceDate, now);
  const { listing, catalogueItem } = await loadEligibleBookableListing(input.listingId);

  const schedule = resolveScheduleAndPricing(
    listing,
    { startHour: input.startHour, requestedUnits: input.requestedUnits },
    now
  );

  return {
    listingId: listing._id,
    catalogueItem: {
      _id: catalogueItem._id,
      code: catalogueItem.code,
      nameEn: catalogueItem.nameEn,
      nameHi: catalogueItem.nameHi,
    },
    serviceDate,
    timezone: 'Asia/Kolkata',
    startHour: schedule.startHour,
    endHour: schedule.endHour,
    durationHours: schedule.durationHours,
    slotHours: schedule.slotHours,
    priceSnapshot: schedule.priceSnapshot,
    operatorMandatoryNoticeEn:
      'An operator/driver will be assigned by the provider upon booking confirmation.',
    operatorMandatoryNoticeHi:
      'ऑपरेटर/चालक सेवा बुकिंग की पुष्टि पर प्रदाता द्वारा उपलब्ध कराई जाएगी।',
    settlementNoticeEn: 'Offline Direct Settlement with machinery provider.',
    settlementNoticeHi: 'भुगतान: मशीन सेवा प्रदाता को सीधे / Offline Direct Settlement.',
  };
}

/**
 * Concurrency-safe farmer booking creation flow:
 *  1. Pehle expired PENDING holds ko cleanup karta hai.
 *  2. Booking document create karne se PEHLE unique MACHINE `BookingSlotLock` lock lagata hai.
 *  3. Conflict (409) aane par sirf isi attempt ke partial locks turant rollback karta hai.
 */
export async function createBookingRequest(
  farmerUserId: Types.ObjectId | string,
  input: CreateBookingInput
) {
  const now = new Date();
  await expireStalePendingBookings(now);

  const serviceDate = assertFutureSchedulableDate(input.serviceDate, now);
  const { listing, provider } = await loadEligibleBookableListing(input.listingId);

  if (String(provider.userId) === String(farmerUserId)) {
    throw new AuthorizationError('You cannot book your own machinery listing.');
  }

  const farmLocation = validateAndNormalizeFarmLocation(input.farmLocation);
  const schedule = resolveScheduleAndPricing(
    listing,
    { startHour: input.startHour, requestedUnits: input.requestedUnits },
    now
  );

  const expiresAt = computePendingExpiresAt(now, serviceDate);
  const bookingId = new mongoose.Types.ObjectId();

  const lockResult = await acquireSlotLocksAtomically({
    bookingId,
    resourceType: 'MACHINE',
    resourceId: listing._id as Types.ObjectId,
    serviceDate,
    slotHours: schedule.slotHours,
    lockState: 'HELD',
    expiresAt,
  });

  if (!lockResult.acquired) {
    throw new AppError(
      409,
      'SLOT_CONFLICT',
      `Selected machine slot (${String(lockResult.conflictHour ?? schedule.startHour).padStart(
        2,
        '0'
      )}:00 IST on ${serviceDate}) is already reserved or booked.`
    );
  }

  try {
    const created = await MachineryBooking.create({
      _id: bookingId,
      bookingCode: generateBookingCode(),
      farmerUserId,
      providerId: provider._id,
      listingId: listing._id,
      operatorId: null,
      serviceDate,
      startHour: schedule.startHour,
      endHour: schedule.endHour,
      durationHours: schedule.durationHours,
      requestedUnits: input.requestedUnits,
      farmLocation,
      ...(input.farmerNotes?.trim() ? { farmerNotes: input.farmerNotes.trim() } : {}),
      priceSnapshot: schedule.priceSnapshot,
      status: 'PENDING',
      expiresAt,
      statusHistory: [
        {
          fromStatus: null,
          toStatus: 'PENDING',
          actorUserId: new mongoose.Types.ObjectId(String(farmerUserId)),
          actorRole: 'farmer',
          reason: 'Booking request submitted by farmer.',
          timestamp: now,
        },
      ],
    });

    await recordYantraAuditLog({
      actorUserId: farmerUserId,
      actorRole: 'farmer',
      actionType: 'BOOKING_TRANSITION',
      targetCollection: 'MachineryBooking',
      targetId: created._id as Types.ObjectId,
      previousValue: { status: null },
      newValue: {
        status: 'PENDING',
        bookingCode: created.bookingCode,
        serviceDate,
        totalEstimatedInr: schedule.priceSnapshot.totalEstimatedInr,
      },
    });

    return sanitizePopulatedBooking(created.toObject());
  } catch (err) {
    await releaseSlotLocksForBooking(bookingId, 'MACHINE');
    throw err;
  }
}

export async function listFarmerBookings(
  farmerUserId: Types.ObjectId | string,
  filter: BookingListFilter = {}
) {
  await expireStalePendingBookings();

  const query: Record<string, unknown> = { farmerUserId };
  if (filter.status) query.status = filter.status;
  if (filter.serviceDate) query.serviceDate = filter.serviceDate;

  const page = Math.max(1, filter.page || 1);
  const limit = Math.min(50, Math.max(1, filter.limit || 20));

  const [total, docs] = await Promise.all([
    MachineryBooking.countDocuments(query),
    MachineryBooking.find(query)
      .populate('listingId', 'titleEn titleHi brand modelName category pricing serviceLocation')
      .populate('providerId', 'ownerOrBusinessName providerType contactPhone address verificationStatus')
      .populate('operatorId', 'fullName phone experienceYears status')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  const bookingIds = docs.map((d) => d._id);
  const reviews =
    bookingIds.length > 0
      ? await YantraReview.find({ bookingId: { $in: bookingIds }, farmerUserId })
          .select('bookingId machineRating operatorRating overallRating comment createdAt')
          .lean()
      : [];
  const reviewMap = new Map(reviews.map((r) => [String(r.bookingId), r]));

  return {
    bookings: docs.map((d) => {
      const sanitized = sanitizePopulatedBooking(d as Record<string, any>);
      const existingReview = reviewMap.get(String(d._id));
      if (existingReview) {
        sanitized.myReview = {
          _id: existingReview._id,
          machineRating: existingReview.machineRating,
          operatorRating: existingReview.operatorRating,
          overallRating: existingReview.overallRating,
          ...(existingReview.comment ? { comment: existingReview.comment } : {}),
          createdAt: existingReview.createdAt,
        };
      }
      return sanitized;
    }),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function listProviderBookings(
  providerId: Types.ObjectId,
  filter: BookingListFilter = {}
) {
  await expireStalePendingBookings();

  const query: Record<string, unknown> = { providerId };
  if (filter.status) query.status = filter.status;
  if (filter.serviceDate) query.serviceDate = filter.serviceDate;

  const page = Math.max(1, filter.page || 1);
  const limit = Math.min(50, Math.max(1, filter.limit || 20));

  const [total, docs] = await Promise.all([
    MachineryBooking.countDocuments(query),
    MachineryBooking.find(query)
      .populate('farmerUserId', 'name phone state district')
      .populate('listingId', 'titleEn titleHi brand modelName category catalogueItemId pricing')
      .populate('operatorId', 'fullName phone experienceYears status')
      .sort({ serviceDate: 1, startHour: 1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  return {
    bookings: docs.map((d) => sanitizePopulatedBooking(d as Record<string, any>)),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function adminListBookings(filter: BookingListFilter = {}) {
  await expireStalePendingBookings();

  const query: Record<string, unknown> = {};
  if (filter.status) query.status = filter.status;
  if (filter.serviceDate) query.serviceDate = filter.serviceDate;
  if (filter.providerId) {
    if (!mongoose.isValidObjectId(filter.providerId)) {
      throw new ValidationError('Invalid providerId filter.');
    }
    query.providerId = new Types.ObjectId(filter.providerId);
  }
  if (filter.q && filter.q.trim()) {
    const escaped = filter.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query.bookingCode = new RegExp(escaped, 'i');
  }

  const page = Math.max(1, filter.page || 1);
  const limit = Math.min(50, Math.max(1, filter.limit || 20));

  const [total, docs] = await Promise.all([
    MachineryBooking.countDocuments(query),
    MachineryBooking.find(query)
      .populate('farmerUserId', 'name phone state district')
      .populate('providerId', 'ownerOrBusinessName providerType verificationStatus contactPhone')
      .populate('listingId', 'titleEn titleHi brand modelName category pricing')
      .populate('operatorId', 'fullName phone experienceYears status')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  return {
    bookings: docs.map((d) => sanitizePopulatedBooking(d as Record<string, any>)),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function getAuthorizedBookingById(params: {
  bookingId: string;
  actorUserId?: Types.ObjectId | string;
  actorRole: 'farmer' | 'admin' | 'system';
}) {
  if (!mongoose.isValidObjectId(params.bookingId)) {
    throw new ValidationError('Invalid booking ID.');
  }

  await expireStalePendingBookings();

  const booking = await MachineryBooking.findById(params.bookingId)
    .populate('farmerUserId', 'name phone state district')
    .populate('listingId', 'titleEn titleHi brand modelName category catalogueItemId pricing serviceLocation')
    .populate('providerId', 'userId ownerOrBusinessName providerType contactPhone address verificationStatus')
    .populate('operatorId', 'fullName phone experienceYears status')
    .lean();

  if (!booking) {
    throw new NotFoundError('Machinery booking');
  }

  const isAdmin = params.actorRole === 'admin';
  const farmerObj = booking.farmerUserId as unknown as { _id?: Types.ObjectId } | Types.ObjectId;
  const farmerIdStr = String((farmerObj as any)?._id ?? farmerObj);
  const providerObj = booking.providerId as unknown as { userId?: Types.ObjectId };
  const isFarmerOwner =
    Boolean(params.actorUserId) && farmerIdStr === String(params.actorUserId);
  const isProviderOwner =
    Boolean(params.actorUserId) &&
    Boolean(providerObj?.userId) &&
    String(providerObj.userId) === String(params.actorUserId);

  if (!isAdmin && !isFarmerOwner && !isProviderOwner) {
    throw new AuthorizationError('You do not have permission to view this booking.');
  }

  const sanitized = sanitizePopulatedBooking(booking as Record<string, any>);
  if (isFarmerOwner && booking.status === 'COMPLETED') {
    const existingReview = await YantraReview.findOne({ bookingId: booking._id })
      .select('machineRating operatorRating overallRating comment createdAt')
      .lean();
    if (existingReview) {
      sanitized.myReview = {
        _id: existingReview._id,
        machineRating: existingReview.machineRating,
        operatorRating: existingReview.operatorRating,
        overallRating: existingReview.overallRating,
        ...(existingReview.comment ? { comment: existingReview.comment } : {}),
        createdAt: existingReview.createdAt,
      };
    }
  }
  return sanitized;
}

async function fetchProviderOwnedBookingOrThrow(
  providerId: Types.ObjectId,
  bookingId: string
): Promise<IMachineryBooking> {
  if (!mongoose.isValidObjectId(bookingId)) {
    throw new ValidationError('Invalid booking ID.');
  }
  const booking = await MachineryBooking.findById(bookingId);
  if (!booking) {
    throw new NotFoundError('Machinery booking');
  }
  if (String(booking.providerId) !== String(providerId)) {
    throw new AuthorizationError('You do not have permission to manage another provider’s booking.');
  }
  return booking;
}

/**
 * Provider dwara PENDING booking ko mandatory verified/active/skilled/free operator assign karke ACCEPT karta hai.
 * Concurrency-safe: PENDING -> ACCEPTED atomic update se pehle unique OPERATOR slot locks acquire karta hai.
 */
export async function acceptBookingByProvider(
  provider: IMachineryProvider,
  actorUserId: Types.ObjectId | string,
  bookingId: string,
  operatorId: string
) {
  if (provider.verificationStatus !== 'VERIFIED') {
    throw new AuthorizationError('Only verified providers can accept bookings.');
  }
  if (!operatorId || !mongoose.isValidObjectId(operatorId)) {
    throw new ValidationError('A valid operatorId is mandatory to accept a booking.');
  }

  const now = new Date();
  await expireStalePendingBookings(now);

  const booking = await fetchProviderOwnedBookingOrThrow(provider._id as Types.ObjectId, bookingId);
  if (booking.status !== 'PENDING') {
    throw new AppError(
      409,
      'INVALID_STATE_TRANSITION',
      `Cannot accept booking because current status is ${booking.status}.`
    );
  }
  if (booking.expiresAt.getTime() <= now.getTime()) {
    await expireStalePendingBookings(now);
    throw new AppError(
      409,
      'BOOKING_EXPIRED',
      'Cannot accept booking because its hold period has expired.'
    );
  }

  const listing = await MachineryListing.findById(booking.listingId).lean();
  if (!listing) {
    throw new NotFoundError('Machinery listing');
  }

  // Mandatory 5-step operator eligibility aur availability validation
  const operator = await MachineryOperator.findById(operatorId).lean();
  if (!operator) {
    throw new NotFoundError('Assigned machinery operator');
  }
  if (String(operator.providerId) !== String(provider._id)) {
    throw new AuthorizationError(
      'Assigned operator does not belong to your provider account.'
    );
  }
  if (operator.status !== 'ACTIVE') {
    throw new ValidationError(
      `Operator "${operator.fullName}" is currently ${operator.status} and cannot be assigned.`
    );
  }
  const hasRequiredSkill = (operator.skilledCatalogueIds || []).some(
    (id) => String(id) === String(listing.catalogueItemId)
  );
  if (!hasRequiredSkill) {
    throw new ValidationError(
      `Operator "${operator.fullName}" does not hold the required machinery skill for this listing.`
    );
  }
  const isBlockedOnDate = (operator.blockedDates || []).some(
    (entry) => entry.date === booking.serviceDate
  );
  if (isBlockedOnDate) {
    throw new ValidationError(
      `Operator "${operator.fullName}" is unavailable/on leave on ${booking.serviceDate}.`
    );
  }

  const slotHours: number[] = [];
  for (let h = booking.startHour; h < booking.endHour; h++) {
    slotHours.push(h);
  }

  // ACCEPTED commit karne se pehle poore booking time span ke liye exclusive OPERATOR locks acquire karein
  const opLockResult = await acquireSlotLocksAtomically({
    bookingId: booking._id as Types.ObjectId,
    resourceType: 'OPERATOR',
    resourceId: operator._id as Types.ObjectId,
    serviceDate: booking.serviceDate,
    slotHours,
    lockState: 'CONFIRMED',
    expiresAt: null,
  });

  if (!opLockResult.acquired) {
    throw new AppError(
      409,
      'OPERATOR_CONFLICT',
      `Operator "${operator.fullName}" already has a conflicting accepted booking at ${String(
        opLockResult.conflictHour ?? booking.startHour
      ).padStart(2, '0')}:00 IST on ${booking.serviceDate}.`
    );
  }

  // Atomic guarded transition PENDING -> ACCEPTED (double-accept ya stale hold race se bachne ke liye)
  const updated = await MachineryBooking.findOneAndUpdate(
    {
      _id: booking._id,
      providerId: provider._id,
      status: 'PENDING',
      expiresAt: { $gt: now },
    },
    {
      $set: {
        status: 'ACCEPTED',
        operatorId: operator._id,
      },
      $push: {
        statusHistory: {
          fromStatus: 'PENDING',
          toStatus: 'ACCEPTED',
          actorUserId: new mongoose.Types.ObjectId(String(actorUserId)),
          actorRole: 'provider',
          reason: `Accepted by provider with assigned operator ${operator.fullName}.`,
          timestamp: now,
        },
      },
    },
    { returnDocument: 'after' }
  );

  if (!updated) {
    // Kisi doosri concurrent request ne is booking ko pehle hi cancel, reject, expire ya accept kar diya hai
    await releaseSlotLocksForBooking(booking._id as Types.ObjectId, 'OPERATOR');
    throw new AppError(
      409,
      'INVALID_STATE_TRANSITION',
      'Booking is no longer PENDING and could not be accepted.'
    );
  }

  // Machine locks ko HELD se CONFIRMED par upgrade karein (accept hone ke baad koi expiry nahi)
  await BookingSlotLock.updateMany(
    { bookingId: updated._id, resourceType: 'MACHINE' },
    { $set: { lockState: 'CONFIRMED', expiresAt: null } }
  );

  await recordYantraAuditLog({
    actorUserId,
    actorRole: 'provider',
    actionType: 'BOOKING_TRANSITION',
    targetCollection: 'MachineryBooking',
    targetId: updated._id as Types.ObjectId,
    previousValue: { status: 'PENDING' },
    newValue: { status: 'ACCEPTED', operatorId: String(operator._id) },
  });

  const populated = await MachineryBooking.findById(updated._id)
    .populate('operatorId', 'fullName phone experienceYears status')
    .lean();

  return sanitizePopulatedBooking((populated || updated.toObject()) as Record<string, any>);
}

export async function rejectBookingByProvider(
  provider: IMachineryProvider,
  actorUserId: Types.ObjectId | string,
  bookingId: string,
  reason: string
) {
  if (!reason?.trim()) {
    throw new ValidationError('A rejection reason is required.');
  }

  const now = new Date();
  await expireStalePendingBookings(now);

  const booking = await fetchProviderOwnedBookingOrThrow(provider._id as Types.ObjectId, bookingId);
  const updated = await MachineryBooking.findOneAndUpdate(
    { _id: booking._id, providerId: provider._id, status: 'PENDING' },
    {
      $set: {
        status: 'REJECTED',
        rejectionReason: reason.trim(),
      },
      $push: {
        statusHistory: {
          fromStatus: 'PENDING',
          toStatus: 'REJECTED',
          actorUserId: new mongoose.Types.ObjectId(String(actorUserId)),
          actorRole: 'provider',
          reason: reason.trim(),
          timestamp: now,
        },
      },
    },
    { returnDocument: 'after' }
  );

  if (!updated) {
    throw new AppError(
      409,
      'INVALID_STATE_TRANSITION',
      `Only PENDING bookings can be rejected (current status: ${booking.status}).`
    );
  }

  await releaseSlotLocksForBooking(updated._id as Types.ObjectId);

  await recordYantraAuditLog({
    actorUserId,
    actorRole: 'provider',
    actionType: 'BOOKING_TRANSITION',
    targetCollection: 'MachineryBooking',
    targetId: updated._id as Types.ObjectId,
    previousValue: { status: 'PENDING' },
    newValue: { status: 'REJECTED' },
    reason: reason.trim(),
  });

  return sanitizePopulatedBooking(updated.toObject());
}

/**
 * Check karta hai ki provider ko booking start ya complete karne ki anumati hai ya nahi:
 *  - VERIFIED providers apni sabhi valid ACCEPTED/IN_PROGRESS bookings poori kar sakte hain.
 *  - SUSPENDED providers SIRF wahi bookings poori kar sakte hain jo suspension se PEHLE accept ho chuki thin.
 *  - PENDING ya REJECTED providers ke liye poori tarah blocked.
 */
async function assertProviderCanFulfillPreSuspensionBooking(
  provider: IMachineryProvider,
  booking: IMachineryBooking,
  action: 'start' | 'complete'
) {
  if (provider.verificationStatus === 'VERIFIED') {
    return;
  }

  if (provider.verificationStatus !== 'SUSPENDED') {
    throw new AuthorizationError(
      `Only verified providers can ${action} a booking (current status: ${provider.verificationStatus}).`
    );
  }

  const acceptedEntry = (booking.statusHistory || []).find((h) => h.toStatus === 'ACCEPTED');
  if (!acceptedEntry) {
    throw new AuthorizationError(
      `Suspended providers can only ${action} bookings that have a verified prior acceptance record.`
    );
  }

  let effectiveSuspendedAt = provider.suspendedAt ? new Date(provider.suspendedAt) : null;
  if (!effectiveSuspendedAt) {
    const latestSuspendLog = await YantraAuditLog.findOne({
      targetCollection: 'MachineryProvider',
      targetId: String(provider._id),
      actionType: 'PROVIDER_SUSPEND',
    })
      .sort({ timestamp: -1 })
      .select('timestamp')
      .lean();
    if (latestSuspendLog?.timestamp) {
      effectiveSuspendedAt = new Date(latestSuspendLog.timestamp);
    }
  }

  if (!effectiveSuspendedAt) {
    throw new AuthorizationError(
      `Cannot verify suspension cutoff timestamp to permit ${action} on suspended provider booking.`
    );
  }

  const cutoffMs = effectiveSuspendedAt.getTime();
  const createdMs = booking.createdAt ? new Date(booking.createdAt).getTime() : Number.POSITIVE_INFINITY;
  const acceptedMs = acceptedEntry.timestamp
    ? new Date(acceptedEntry.timestamp).getTime()
    : Number.POSITIVE_INFINITY;

  if (createdMs > cutoffMs || acceptedMs > cutoffMs) {
    throw new AuthorizationError(
      `Suspended providers cannot ${action} bookings created or accepted after account suspension.`
    );
  }
}

export async function startBookingByProvider(
  provider: IMachineryProvider,
  actorUserId: Types.ObjectId | string,
  bookingId: string
) {
  const now = new Date();
  const booking = await fetchProviderOwnedBookingOrThrow(provider._id as Types.ObjectId, bookingId);

  if (booking.status !== 'ACCEPTED') {
    throw new AppError(
      409,
      'INVALID_STATE_TRANSITION',
      `Only ACCEPTED bookings can transition to IN_PROGRESS (current status: ${booking.status}).`
    );
  }
  await assertProviderCanFulfillPreSuspensionBooking(provider, booking, 'start');

  if (!booking.operatorId) {
    throw new AppError(
      409,
      'OPERATOR_REQUIRED',
      'Cannot start service without an assigned operator.'
    );
  }

  const updated = await MachineryBooking.findOneAndUpdate(
    { _id: booking._id, providerId: provider._id, status: 'ACCEPTED' },
    {
      $set: { status: 'IN_PROGRESS' },
      $push: {
        statusHistory: {
          fromStatus: 'ACCEPTED',
          toStatus: 'IN_PROGRESS',
          actorUserId: new mongoose.Types.ObjectId(String(actorUserId)),
          actorRole: 'provider',
          reason:
            provider.verificationStatus === 'SUSPENDED'
              ? 'Pre-suspension accepted booking started by provider.'
              : 'Machinery service started by provider.',
          timestamp: now,
        },
      },
    },
    { returnDocument: 'after' }
  );

  if (!updated) {
    throw new AppError(
      409,
      'INVALID_STATE_TRANSITION',
      `Only ACCEPTED bookings can transition to IN_PROGRESS (current status: ${booking.status}).`
    );
  }

  await recordYantraAuditLog({
    actorUserId,
    actorRole: 'provider',
    actionType: 'BOOKING_TRANSITION',
    targetCollection: 'MachineryBooking',
    targetId: updated._id as Types.ObjectId,
    previousValue: { status: 'ACCEPTED' },
    newValue: { status: 'IN_PROGRESS' },
  });

  return sanitizePopulatedBooking(updated.toObject());
}

export async function completeBookingByProvider(
  provider: IMachineryProvider,
  actorUserId: Types.ObjectId | string,
  bookingId: string,
  completionNote?: string
) {
  const now = new Date();
  const booking = await fetchProviderOwnedBookingOrThrow(provider._id as Types.ObjectId, bookingId);

  if (booking.status !== 'ACCEPTED' && booking.status !== 'IN_PROGRESS') {
    throw new AppError(
      409,
      'INVALID_STATE_TRANSITION',
      `Only ACCEPTED or IN_PROGRESS bookings can be completed (current status: ${booking.status}).`
    );
  }
  await assertProviderCanFulfillPreSuspensionBooking(provider, booking, 'complete');

  if (!booking.operatorId) {
    throw new AppError(
      409,
      'OPERATOR_REQUIRED',
      'Booking cannot be completed without an assigned operator.'
    );
  }

  const fromStatus = booking.status;
  const updated = await MachineryBooking.findOneAndUpdate(
    { _id: booking._id, providerId: provider._id, status: fromStatus },
    {
      $set: { status: 'COMPLETED' },
      $push: {
        statusHistory: {
          fromStatus,
          toStatus: 'COMPLETED',
          actorUserId: new mongoose.Types.ObjectId(String(actorUserId)),
          actorRole: 'provider',
          reason: completionNote?.trim() || 'Machinery rental service completed.',
          timestamp: now,
        },
      },
    },
    { returnDocument: 'after' }
  );

  if (!updated) {
    throw new AppError(
      409,
      'INVALID_STATE_TRANSITION',
      'Booking status changed concurrently and could not be completed.'
    );
  }

  // Is booking ke malikana haq wale dono MACHINE aur OPERATOR locks release karein
  // (agar is line se pehle server ruk gaya toh cleanupOrphanedExpiredLocks idempotently recover karega)
  await releaseSlotLocksForBooking(updated._id as Types.ObjectId);

  await recordYantraAuditLog({
    actorUserId,
    actorRole: 'provider',
    actionType: 'BOOKING_TRANSITION',
    targetCollection: 'MachineryBooking',
    targetId: updated._id as Types.ObjectId,
    previousValue: { status: fromStatus },
    newValue: { status: 'COMPLETED' },
    reason: completionNote?.trim(),
  });

  return sanitizePopulatedBooking(updated.toObject());
}

export async function cancelBookingByActor(params: {
  bookingId: string;
  actorUserId?: Types.ObjectId | string;
  actorRole: 'farmer' | 'admin';
  reason?: string;
}) {
  if (!mongoose.isValidObjectId(params.bookingId)) {
    throw new ValidationError('Invalid booking ID.');
  }

  const now = new Date();
  await expireStalePendingBookings(now);

  const booking = await MachineryBooking.findById(params.bookingId);
  if (!booking) {
    throw new NotFoundError('Machinery booking');
  }

  const provider = await MachineryProvider.findById(booking.providerId).lean();
  const isAdmin = params.actorRole === 'admin';
  const isFarmerOwner =
    Boolean(params.actorUserId) && String(booking.farmerUserId) === String(params.actorUserId);
  const isProviderOwner =
    Boolean(params.actorUserId) &&
    Boolean(provider?.userId) &&
    String(provider!.userId) === String(params.actorUserId);

  if (!isAdmin && !isFarmerOwner && !isProviderOwner) {
    throw new AuthorizationError('You do not have permission to cancel this booking.');
  }

  if (booking.status !== 'PENDING' && booking.status !== 'ACCEPTED') {
    throw new AppError(
      409,
      'INVALID_STATE_TRANSITION',
      `Bookings in ${booking.status} state cannot be cancelled.`
    );
  }

  const effectiveRole: 'farmer' | 'provider' | 'admin' = isAdmin
    ? 'admin'
    : isProviderOwner
      ? 'provider'
      : 'farmer';

  // Provider ya admin dwara ACCEPTED booking cancel karne par explicit reason zaroori hai
  if (
    booking.status === 'ACCEPTED' &&
    (effectiveRole === 'provider' || effectiveRole === 'admin') &&
    !params.reason?.trim()
  ) {
    throw new ValidationError(
      `A cancellation reason is required when ${effectiveRole} cancels an ACCEPTED booking.`
    );
  }

  // Farmer cancellation rule: PENDING booking expiry se pehle kabhi bhi, aur ACCEPTED booking service start time se pehle cancel ho sakti hai
  if (effectiveRole === 'farmer' && booking.status === 'ACCEPTED') {
    const scheduledStartUtc = istDateAndHourToUtc(booking.serviceDate, booking.startHour);
    if (now.getTime() >= scheduledStartUtc.getTime()) {
      throw new AppError(
        409,
        'CANCELLATION_WINDOW_CLOSED',
        'Farmers cannot self-cancel an ACCEPTED booking once the scheduled IST service time has started.'
      );
    }
  }

  const fromStatus = booking.status;
  const finalReason = params.reason?.trim() || `Cancelled by ${effectiveRole}.`;

  const updated = await MachineryBooking.findOneAndUpdate(
    { _id: booking._id, status: fromStatus },
    {
      $set: {
        status: 'CANCELLED',
        cancelledBy: effectiveRole,
        cancellationReason: finalReason,
      },
      $push: {
        statusHistory: {
          fromStatus,
          toStatus: 'CANCELLED',
          ...(params.actorUserId && mongoose.isValidObjectId(params.actorUserId)
            ? { actorUserId: new mongoose.Types.ObjectId(String(params.actorUserId)) }
            : {}),
          actorRole: effectiveRole,
          reason: finalReason,
          timestamp: now,
        },
      },
    },
    { returnDocument: 'after' }
  );

  if (!updated) {
    throw new AppError(
      409,
      'INVALID_STATE_TRANSITION',
      'Booking transitioned concurrently and could not be cancelled.'
    );
  }

  // Is booking ke dono MACHINE aur OPERATOR locks release karein
  await releaseSlotLocksForBooking(updated._id as Types.ObjectId);

  await recordYantraAuditLog({
    actorUserId:
      params.actorUserId && mongoose.isValidObjectId(params.actorUserId)
        ? params.actorUserId
        : undefined,
    actorRole: effectiveRole,
    actionType: 'BOOKING_TRANSITION',
    targetCollection: 'MachineryBooking',
    targetId: updated._id as Types.ObjectId,
    previousValue: { status: fromStatus },
    newValue: { status: 'CANCELLED', cancelledBy: effectiveRole },
    reason: finalReason,
  });

  return sanitizePopulatedBooking(updated.toObject());
}
