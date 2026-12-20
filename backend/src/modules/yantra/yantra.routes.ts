/**
 * Krishi Yantra Master API Router (`/api/v1/yantra/*`)
 *
 * Yeh file Agricultural Machinery Rental & Booking Marketplace ke sabhi REST endpoints
 * define aur validate karti hai (Zod schemas + `requireAuth` / `requireVerifiedProvider` / `requireAdminJwt`):
 *  - Public Reference Catalogue & Verified Farmer Machinery Search
 *  - Provider Onboarding, Private KYC Upload/Retrieval & Overview Dashboard
 *  - Provider Machinery Listings & Operator Management
 *  - Concurrency-Safe Booking Estimation, Lifecycle State Transitions, Reviews & Complaints
 *  - Admin Verification, Listing Approval, Catalogue CRUD, Moderation & Redacted Audit Logs
 */
import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { MACHINERY_CATEGORY_CODES } from '../../models/MachineryCategory';
import { PRICING_UNITS } from '../../models/MachineryCatalogueItem';
import { BOOKING_STATUSES } from '../../models/MachineryBooking';
import {
  optionalAuth,
  requireAdminJwt,
  requireAuth,
} from '../../shared/auth.middleware';
import { successResponse } from '../../shared/errors';
import {
  createYantraRateLimiter,
  requireVerifiedProvider,
  resolveProviderProfile,
} from './yantra.middleware';
import {
  YANTRA_MAX_UPLOAD_BYTES,
  YANTRA_MAX_LISTING_IMAGES,
  uploadKycDocumentMiddleware,
  uploadListingImagesMiddleware,
} from './storage.service';
import {
  adminCreateCatalogueItem,
  adminListAllCatalogue,
  adminToggleCategoryStatus,
  adminUpdateCatalogueItem,
  listPublicCatalogue,
} from './catalogue.service';
import {
  adminGetListingDetails,
  adminListListings,
  adminSetListingApproval,
  attachListingImages,
  createProviderListing,
  getApprovedListingById,
  listProviderOwnListings,
  removeProviderListingImage,
  resubmitRejectedListing,
  searchApprovedListings,
  toggleProviderListingAvailability,
  updateProviderListing,
} from './listing.service';
import {
  adminListAuditLogs,
  adminListComplaints,
  adminListReviews,
  adminModerateReview,
  adminUpdateComplaint,
  getAdminPlatformOverview,
} from './admin-moderation.service';
import {
  listFarmerOwnComplaints,
  listPublicListingReviews,
  submitFarmerComplaint,
  submitFarmerReview,
} from './feedback.service';
import {
  adminGetProviderApplicationDetails,
  adminListProviderApplications,
  adminSetProviderVerificationStatus,
  deleteOwnKycDocument,
  getOwnProviderProfile,
  getProviderOverviewSummary,
  listOwnKycDocuments,
  readAuthorizedKycDocument,
  registerProvider,
  resubmitRejectedProvider,
  updateOwnProviderProfile,
  uploadProviderKycDocument,
} from './provider.service';
import {
  createProviderOperator,
  getProviderOperatorById,
  listProviderOperators,
  updateProviderOperator,
  updateProviderOperatorAvailability,
} from './operator.service';
import {
  acceptBookingByProvider,
  adminListBookings,
  cancelBookingByActor,
  completeBookingByProvider,
  createBookingRequest,
  estimateBookingPrice,
  getAuthorizedBookingById,
  getListingAvailabilityForDate,
  listFarmerBookings,
  listProviderBookings,
  rejectBookingByProvider,
  startBookingByProvider,
} from './booking.service';

export const yantraRouter = Router();

const listingMutationLimiter = createYantraRateLimiter({
  windowMs: 60_000,
  maxRequests: 30,
  keyPrefix: 'yantra-listing',
});

const providerMutationLimiter = createYantraRateLimiter({
  windowMs: 60_000,
  maxRequests: 20,
  keyPrefix: 'yantra-provider',
});

const kycUploadLimiter = createYantraRateLimiter({
  windowMs: 60_000,
  maxRequests: 15,
  keyPrefix: 'yantra-kyc-upload',
});

const operatorMutationLimiter = createYantraRateLimiter({
  windowMs: 60_000,
  maxRequests: 30,
  keyPrefix: 'yantra-operator',
});

const bookingMutationLimiter = createYantraRateLimiter({
  windowMs: 60_000,
  maxRequests: 25,
  keyPrefix: 'yantra-booking',
});

// ─── Zod Validation Schemas (Sabhi Yantra APIs ke request input rules) ────────

const catalogueQuerySchema = z.object({
  category: z.enum(MACHINERY_CATEGORY_CODES).optional(),
  q: z.string().trim().max(100).optional(),
});

const createCatalogueSchema = z.object({
  code: z.string().trim().min(2).max(60),
  category: z.enum(MACHINERY_CATEGORY_CODES),
  nameEn: z.string().trim().min(2).max(120),
  nameHi: z.string().trim().min(2).max(120),
  descriptionEn: z.string().trim().min(5).max(600),
  descriptionHi: z.string().trim().min(5).max(600),
  supportedUnits: z.array(z.enum(PRICING_UNITS)).min(1),
  defaultHoursPerAcre: z.coerce.number().min(0.5).max(12).optional(),
  isActive: z.boolean().optional(),
});

const updateCatalogueSchema = createCatalogueSchema.omit({ code: true }).partial();

const updateCategorySchema = z
  .object({
    isActive: z.boolean().optional(),
    nameEn: z.string().trim().min(2).max(120).optional(),
    nameHi: z.string().trim().min(2).max(120).optional(),
    descriptionEn: z.string().trim().min(2).max(500).optional(),
    descriptionHi: z.string().trim().min(2).max(500).optional(),
    displayOrder: z.coerce.number().int().min(1).max(500).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one category field must be provided for update.',
  });

const indianPinSchema = z.string().trim().regex(/^[1-9]\d{5}$/, 'Valid 6-digit Indian PIN code required');
const indianPhoneSchema = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, 'Valid 10-digit Indian mobile number required');

const providerAddressSchema = z
  .object({
    line1: z.string().trim().min(3).max(250),
    state: z.string().trim().min(2).max(100),
    district: z.string().trim().min(2).max(100),
    tehsil: z.string().trim().max(100).optional(),
    village: z.string().trim().max(100).optional(),
    pinCode: indianPinSchema,
  })
  .strict();

const registerProviderSchema = z
  .object({
    providerType: z.enum(['INDIVIDUAL_OWNER', 'RENTAL_BUSINESS']),
    ownerOrBusinessName: z.string().trim().min(2).max(140),
    contactPhone: indianPhoneSchema,
    altPhone: indianPhoneSchema.optional(),
    address: providerAddressSchema,
    latitude: z.coerce.number().min(6).max(38).optional(),
    longitude: z.coerce.number().min(68).max(98).optional(),
    coordinatesVerified: z.boolean().optional(),
    serviceRadiusKm: z.coerce.number().min(1).max(150).optional(),
  })
  .strict();

const updateProviderSchema = registerProviderSchema
  .partial()
  .extend({
    address: providerAddressSchema.partial().optional(),
  })
  .strict();

const resubmitProviderSchema = z
  .object({
    note: z.string().trim().max(500).optional(),
  })
  .strict();

const kycUploadBodySchema = z
  .object({
    docType: z.enum(['IDENTITY_ID', 'MACHINERY_RC', 'CHC_REGISTRATION', 'ADDRESS_PROOF', 'OTHER']),
  })
  .strict();

const adminProvidersQuerySchema = z.object({
  verificationStatus: z.enum(['PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED']).optional(),
  providerType: z.enum(['INDIVIDUAL_OWNER', 'RENTAL_BUSINESS']).optional(),
  state: z.string().trim().max(100).optional(),
  district: z.string().trim().max(100).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const adminVerifyProviderSchema = z
  .object({
    verificationStatus: z.enum(['VERIFIED', 'REJECTED', 'SUSPENDED']),
    reason: z.string().trim().max(500).optional(),
  })
  .strict();

const blockedDateItemSchema = z
  .object({
    date: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
    reason: z.string().trim().max(200).optional(),
  })
  .strict();

const createOperatorSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120),
    phone: indianPhoneSchema,
    experienceYears: z.coerce.number().min(0).max(60).optional(),
    licenseNumber: z.string().trim().min(3).max(50).optional(),
    skilledCatalogueIds: z.array(z.string().trim()).max(30).optional(),
    skilledCategoryCodes: z.array(z.enum(MACHINERY_CATEGORY_CODES)).max(10).optional(),
    status: z.enum(['ACTIVE', 'ON_LEAVE', 'INACTIVE']).optional(),
    blockedDates: z.array(blockedDateItemSchema).max(90).optional(),
  })
  .strict();

const updateOperatorSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120).optional(),
    phone: indianPhoneSchema.optional(),
    experienceYears: z.coerce.number().min(0).max(60).optional(),
    licenseNumber: z.string().trim().min(3).max(50).optional(),
    skilledCatalogueIds: z.array(z.string().trim()).max(30).optional(),
    skilledCategoryCodes: z.array(z.enum(MACHINERY_CATEGORY_CODES)).max(10).optional(),
  })
  .strict();

const operatorAvailabilitySchema = z
  .object({
    status: z.enum(['ACTIVE', 'ON_LEAVE', 'INACTIVE']).optional(),
    blockedDates: z.array(blockedDateItemSchema).max(90).optional(),
    addBlockedDates: z.array(blockedDateItemSchema).max(30).optional(),
    removeBlockedDates: z
      .array(z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'))
      .max(30)
      .optional(),
  })
  .strict();

const serviceLocationSchema = z
  .object({
    state: z.string().trim().min(2).max(100),
    district: z.string().trim().min(2).max(100),
    tehsil: z.string().trim().max(100).optional(),
    village: z.string().trim().max(100).optional(),
    pinCode: indianPinSchema,
    latitude: z.coerce.number().min(6).max(38).optional(),
    longitude: z.coerce.number().min(68).max(98).optional(),
    coordinatesVerified: z.boolean().optional(),
    serviceRadiusKm: z.coerce.number().min(1).max(150).optional(),
  })
  .strict();

const pricingSchema = z
  .object({
    unit: z.enum(PRICING_UNITS),
    rateInr: z.coerce.number().positive().max(1_000_000),
    minBookingUnits: z.coerce.number().int().min(1).max(30).optional(),
    transportChargeInr: z.coerce.number().min(0).max(100_000).optional(),
    operatorChargeInr: z.coerce.number().min(0).max(50_000).optional(),
    otherChargeInr: z.coerce.number().min(0).max(50_000).optional(),
    otherChargeNote: z.string().trim().max(200).optional(),
    hoursPerAcre: z.coerce.number().min(0.5).max(12).optional(),
  })
  .strict();

const createListingSchema = z
  .object({
    catalogueItemId: z.string().trim().min(1),
    titleEn: z.string().trim().min(3).max(150),
    titleHi: z.string().trim().max(150).optional(),
    brand: z.string().trim().min(2).max(80),
    modelName: z.string().trim().min(1).max(80),
    manufacturingYear: z.coerce.number().int().min(1980).max(2030),
    condition: z.enum(['EXCELLENT', 'GOOD', 'FAIR']),
    descriptionEn: z.string().trim().max(800).optional(),
    descriptionHi: z.string().trim().max(800).optional(),
    pricing: pricingSchema,
    serviceArrangementNoteEn: z.string().trim().max(400).optional(),
    serviceArrangementNoteHi: z.string().trim().max(400).optional(),
    serviceLocation: serviceLocationSchema,
    assignedOperatorIds: z.array(z.string().trim()).max(20).optional(),
    isAvailableForBooking: z.boolean().optional(),
  })
  .strict();

const updateListingSchema = createListingSchema
  .partial()
  .extend({
    serviceLocation: serviceLocationSchema.partial().optional(),
    pricing: pricingSchema.partial().optional(),
  })
  .strict();

const toggleListingAvailabilitySchema = z
  .object({
    isAvailableForBooking: z.boolean(),
  })
  .strict();

const adminApproveListingSchema = z
  .object({
    approvalStatus: z.enum(['APPROVED', 'REJECTED', 'SUSPENDED']),
    reason: z.string().trim().max(500).optional(),
  })
  .strict();

const searchListingsQuerySchema = z.object({
  state: z.string().trim().max(100).optional(),
  district: z.string().trim().max(100).optional(),
  tehsil: z.string().trim().max(100).optional(),
  village: z.string().trim().max(100).optional(),
  pinCode: indianPinSchema.optional(),
  latitude: z.coerce.number().min(6).max(38).optional(),
  longitude: z.coerce.number().min(68).max(98).optional(),
  radiusKm: z.coerce.number().min(1).max(150).optional(),
  category: z.enum(MACHINERY_CATEGORY_CODES).optional(),
  catalogueItemId: z.string().trim().optional(),
  q: z.string().trim().max(100).optional(),
  pricingUnit: z.enum(PRICING_UNITS).optional(),
  maxRateInr: z.coerce.number().positive().optional(),
  availableDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD').optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const listingAvailabilityQuerySchema = z.object({
  date: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD').optional(),
});

const farmLocationSchema = z
  .object({
    state: z.string().trim().min(2).max(100),
    district: z.string().trim().min(2).max(100),
    tehsil: z.string().trim().max(100).optional(),
    village: z.string().trim().max(100).optional(),
    pinCode: indianPinSchema,
    landmark: z.string().trim().max(200).optional(),
    latitude: z.coerce.number().min(6).max(38).optional(),
    longitude: z.coerce.number().min(68).max(98).optional(),
  })
  .strict();

const bookingEstimateSchema = z
  .object({
    listingId: z.string().trim().min(1),
    serviceDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Service date must be YYYY-MM-DD'),
    startHour: z.coerce.number().int().min(0).max(23).optional(),
    requestedUnits: z.coerce.number().positive().max(100),
  })
  .strict();

const createBookingSchema = bookingEstimateSchema
  .extend({
    farmLocation: farmLocationSchema,
    farmerNotes: z.string().trim().max(500).optional(),
  })
  .strict();

const bookingListQuerySchema = z.object({
  status: z.enum(BOOKING_STATUSES).optional(),
  serviceDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD').optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const adminBookingListQuerySchema = bookingListQuerySchema.extend({
  q: z.string().trim().max(60).optional(),
  providerId: z.string().trim().max(64).optional(),
});

const adminListingListQuerySchema = z.object({
  approvalStatus: z.enum(['PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'SUSPENDED']).optional(),
  category: z.enum(MACHINERY_CATEGORY_CODES).optional(),
  state: z.string().trim().max(100).optional(),
  district: z.string().trim().max(100).optional(),
  providerId: z.string().trim().max(64).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const adminReviewListQuerySchema = z.object({
  moderationStatus: z.enum(['VISIBLE', 'HIDDEN_BY_ADMIN']).optional(),
  providerId: z.string().trim().max(64).optional(),
  listingId: z.string().trim().max(64).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const adminModerateReviewSchema = z
  .object({
    moderationStatus: z.enum(['VISIBLE', 'HIDDEN_BY_ADMIN']),
    moderationReason: z.string().trim().max(500).optional(),
  })
  .strict();

const adminComplaintListQuerySchema = z.object({
  status: z.enum(['OPEN', 'UNDER_REVIEW', 'RESOLVED']).optional(),
  category: z
    .enum([
      'MACHINE_CONDITION',
      'OPERATOR_NO_SHOW',
      'OVERCHARGING',
      'SERVICE_DELAY',
      'MISCONDUCT',
      'OTHER',
    ])
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const adminUpdateComplaintSchema = z
  .object({
    status: z.enum(['OPEN', 'UNDER_REVIEW', 'RESOLVED']),
    adminNotes: z.string().trim().max(1000).optional(),
  })
  .strict();

const YANTRA_AUDIT_ACTIONS = [
  'CATALOGUE_CREATE',
  'CATALOGUE_UPDATE',
  'CATALOGUE_STATUS',
  'PROVIDER_REGISTER',
  'PROVIDER_UPDATE',
  'PROVIDER_RESUBMIT',
  'PROVIDER_VERIFY',
  'PROVIDER_REJECT',
  'PROVIDER_SUSPEND',
  'LISTING_CREATE',
  'LISTING_IMAGE_DELETE',
  'LISTING_RESUBMIT',
  'LISTING_APPROVE',
  'LISTING_REJECT',
  'LISTING_SUSPEND',
  'BOOKING_TRANSITION',
  'COMPLAINT_UPDATE',
  'REVIEW_MODERATE',
  'KYC_UPLOAD',
  'KYC_ACCESS',
  'KYC_DELETE',
  'OPERATOR_CREATE',
  'OPERATOR_UPDATE',
  'OPERATOR_STATUS',
] as const;

const adminAuditLogQuerySchema = z.object({
  actorRole: z.enum(['farmer', 'provider', 'admin', 'system']).optional(),
  actionType: z.enum(YANTRA_AUDIT_ACTIONS).optional(),
  targetCollection: z.string().trim().max(60).optional(),
  targetId: z.string().trim().max(64).optional(),
  fromDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'fromDate must be YYYY-MM-DD').optional(),
  toDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'toDate must be YYYY-MM-DD').optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const createReviewSchema = z
  .object({
    machineRating: z.coerce.number().int().min(1).max(5),
    operatorRating: z.coerce.number().int().min(1).max(5),
    overallRating: z.coerce.number().int().min(1).max(5),
    comment: z.string().trim().max(800).optional(),
  })
  .strict();

const publicReviewListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

const createComplaintSchema = z
  .object({
    bookingId: z.string().trim().min(1, 'bookingId is required.'),
    category: z.enum([
      'MACHINE_CONDITION',
      'OPERATOR_NO_SHOW',
      'OVERCHARGING',
      'SERVICE_DELAY',
      'MISCONDUCT',
      'OTHER',
    ]),
    description: z
      .string()
      .trim()
      .min(10, 'Description must be at least 10 characters.')
      .max(1200, 'Description cannot exceed 1200 characters.'),
  })
  .strict();

const farmerComplaintListQuerySchema = z.object({
  status: z.enum(['OPEN', 'UNDER_REVIEW', 'RESOLVED']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

const acceptBookingSchema = z
  .object({
    operatorId: z.string().trim().min(1, 'operatorId is mandatory to accept a booking.'),
  })
  .strict();

const rejectBookingSchema = z
  .object({
    reason: z.string().trim().min(3).max(400),
  })
  .strict();

const completeBookingSchema = z
  .object({
    completionNote: z.string().trim().max(400).optional(),
  })
  .strict();

const cancelBookingSchema = z
  .object({
    reason: z.string().trim().max(400).optional(),
  })
  .strict();

function getAdminActor(req: Request): { userId?: string; role: 'admin' | 'system' } {
  return {
    userId: req.user?._id ? String(req.user._id) : undefined,
    role: 'admin',
  };
}

// ─── Foundation Health Status Route ───────────────────────────────────────────

/**
 * GET /api/v1/yantra/status
 */
yantraRouter.get('/status', (_req: Request, res: Response, next: NextFunction) => {
  try {
    return successResponse(res, {
      module: 'KRISHI_YANTRA',
      phase: 'BOOKING_PRICING_AND_AVAILABILITY',
      bookingMode: 'RENT_ONLY',
      operatorMandatory: true,
      settlementMode: 'OFFLINE_DIRECT',
      categoriesCount: MACHINERY_CATEGORY_CODES.length,
      categories: MACHINERY_CATEGORY_CODES,
      supportedGeography: 'ALL_INDIA_36_STATES_UTS',
      uploadPolicy: {
        maxFileBytes: YANTRA_MAX_UPLOAD_BYTES,
        maxListingImages: YANTRA_MAX_LISTING_IMAGES,
        privateKycStaticServed: false,
      },
      pendingHoldPolicy: {
        maxHoldHours: 24,
        cutOffAtServiceDateStartIst: true,
      },
    });
  } catch (err) {
    return next(err);
  }
});

// ─── Public Reference Catalogue Routes (Sirf templates, asli inventory nahi) ────

/**
 * GET /api/v1/yantra/catalogue
 * Active reference categories aur machinery templates return karta hai (real rental inventory NAHI).
 */
yantraRouter.get('/catalogue', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = catalogueQuerySchema.parse(req.query);
    const data = await listPublicCatalogue(parsed);
    return successResponse(res, data);
  } catch (err) {
    return next(err);
  }
});

// ─── Admin Catalogue, Listing Approval, Reviews, Complaints & Audit Routes ────

yantraRouter.get(
  '/admin/catalogue',
  requireAdminJwt,
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await adminListAllCatalogue();
      return successResponse(res, data);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.post(
  '/admin/catalogue',
  requireAdminJwt,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = createCatalogueSchema.parse(req.body);
      const created = await adminCreateCatalogueItem(getAdminActor(req), body);
      return successResponse(res, created, 201);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.patch(
  '/admin/catalogue/:id',
  requireAdminJwt,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const patch = updateCatalogueSchema.parse(req.body);
      const updated = await adminUpdateCatalogueItem(
        getAdminActor(req),
        String(req.params.id),
        patch
      );
      return successResponse(res, updated);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.get(
  '/admin/overview',
  requireAdminJwt,
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const overview = await getAdminPlatformOverview();
      return successResponse(res, overview);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.patch(
  '/admin/categories/:id',
  requireAdminJwt,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = updateCategorySchema.parse(req.body);
      const updated = await adminToggleCategoryStatus(
        getAdminActor(req),
        String(req.params.id),
        body
      );
      return successResponse(res, updated);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.get(
  '/admin/listings',
  requireAdminJwt,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = adminListingListQuerySchema.parse(req.query);
      const data = await adminListListings(query);
      return successResponse(res, data, 200, data.meta);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.get(
  '/admin/listings/:id',
  requireAdminJwt,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const listing = await adminGetListingDetails(String(req.params.id));
      return successResponse(res, listing);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.patch(
  '/admin/listings/:id/approve',
  requireAdminJwt,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = adminApproveListingSchema.parse(req.body);
      const updated = await adminSetListingApproval(
        getAdminActor(req),
        String(req.params.id),
        body.approvalStatus,
        body.reason
      );
      return successResponse(res, updated);
    } catch (err) {
      return next(err);
    }
  }
);

// ─── Provider Overview & Listing Management Routes (Add/Edit/Images/Resubmit) ─

yantraRouter.get(
  '/provider/overview',
  requireAuth,
  resolveProviderProfile,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const overview = await getProviderOverviewSummary(req.provider!._id as any);
      return successResponse(res, overview);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.get(
  '/provider/listings',
  requireAuth,
  resolveProviderProfile,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const listings = await listProviderOwnListings(req.provider!._id as any);
      return successResponse(res, { total: listings.length, listings });
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.post(
  '/provider/listings',
  requireAuth,
  requireVerifiedProvider,
  listingMutationLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = createListingSchema.parse(req.body);
      const created = await createProviderListing(
        req.provider!,
        String(req.user!._id),
        body
      );
      return successResponse(res, created, 201);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.put(
  '/provider/listings/:id',
  requireAuth,
  requireVerifiedProvider,
  listingMutationLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const patch = updateListingSchema.parse(req.body);
      const updated = await updateProviderListing(
        req.provider!,
        String(req.params.id),
        patch
      );
      return successResponse(res, updated);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.patch(
  '/provider/listings/:id/availability',
  requireAuth,
  requireVerifiedProvider,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = toggleListingAvailabilitySchema.parse(req.body);
      const updated = await toggleProviderListingAvailability(
        req.provider!,
        String(req.params.id),
        body.isAvailableForBooking
      );
      return successResponse(res, updated);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.post(
  '/provider/listings/:id/images',
  requireAuth,
  requireVerifiedProvider,
  listingMutationLimiter,
  uploadListingImagesMiddleware,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const files = (req.files as Express.Multer.File[]) || [];
      const caption = typeof req.body?.caption === 'string' ? req.body.caption : undefined;
      const updated = await attachListingImages(
        req.provider!,
        String(req.params.id),
        files,
        caption
      );
      return successResponse(res, updated);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.delete(
  '/provider/listings/:id/images/:fileKey',
  requireAuth,
  requireVerifiedProvider,
  listingMutationLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await removeProviderListingImage(
        req.provider!,
        String(req.user!._id),
        String(req.params.id),
        String(req.params.fileKey)
      );
      return successResponse(res, updated);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.post(
  '/provider/listings/:id/resubmit',
  requireAuth,
  requireVerifiedProvider,
  listingMutationLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = resubmitProviderSchema.parse(req.body || {});
      const updated = await resubmitRejectedListing(
        req.provider!,
        String(req.user!._id),
        String(req.params.id),
        body.note
      );
      return successResponse(res, updated);
    } catch (err) {
      return next(err);
    }
  }
);

// ─── Public Farmer Search & Approved Listing Details Routes ──────────────────

yantraRouter.get('/listings/search', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = searchListingsQuerySchema.parse(req.query);
    const data = await searchApprovedListings(parsed);
    return successResponse(res, data, 200, data.meta);
  } catch (err) {
    return next(err);
  }
});

yantraRouter.get('/listings/:id/availability', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = listingAvailabilityQuerySchema.parse(req.query);
    const data = await getListingAvailabilityForDate(String(req.params.id), parsed.date);
    return successResponse(res, data);
  } catch (err) {
    return next(err);
  }
});

yantraRouter.get('/listings/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const item = await getApprovedListingById(String(req.params.id));
    return successResponse(res, item);
  } catch (err) {
    return next(err);
  }
});

// ─── Provider Registration, Profile & Private KYC Routes (Ownership Protected) ─

function sendPrivateKycBuffer(
  res: Response,
  file: { buffer: Buffer; mimeType: string; originalName: string }
) {
  const safeName = file.originalName.replace(/["\r\n\\]/g, '_');
  res.setHeader('Content-Type', file.mimeType);
  res.setHeader('Content-Disposition', `inline; filename="${safeName}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).send(file.buffer);
}

yantraRouter.post(
  '/providers/register',
  requireAuth,
  providerMutationLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = registerProviderSchema.parse(req.body);
      const created = await registerProvider(req.user!._id, body);
      return successResponse(res, created, 201);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.get(
  '/providers/me',
  requireAuth,
  resolveProviderProfile,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profile = await getOwnProviderProfile(req.provider!._id as any);
      return successResponse(res, profile);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.put(
  '/providers/me',
  requireAuth,
  resolveProviderProfile,
  providerMutationLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const patch = updateProviderSchema.parse(req.body);
      const updated = await updateOwnProviderProfile(req.provider!, req.user!._id, patch);
      return successResponse(res, updated);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.post(
  '/providers/me/resubmit',
  requireAuth,
  resolveProviderProfile,
  providerMutationLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = resubmitProviderSchema.parse(req.body || {});
      const updated = await resubmitRejectedProvider(
        req.provider!._id as any,
        req.user!._id,
        body.note
      );
      return successResponse(res, updated);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.get(
  '/providers/me/documents',
  requireAuth,
  resolveProviderProfile,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await listOwnKycDocuments(req.provider!._id as any);
      return successResponse(res, data);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.post(
  '/providers/me/documents',
  requireAuth,
  resolveProviderProfile,
  kycUploadLimiter,
  uploadKycDocumentMiddleware,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = kycUploadBodySchema.parse({ ...req.body });
      const created = await uploadProviderKycDocument(
        req.provider!._id as any,
        req.user!._id,
        body.docType,
        req.file
      );
      return successResponse(res, created, 201);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.delete(
  '/providers/me/documents/:docId',
  requireAuth,
  resolveProviderProfile,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await deleteOwnKycDocument(
        req.provider!._id as any,
        req.user!._id,
        String(req.params.docId)
      );
      return successResponse(res, result);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.get(
  '/providers/me/documents/:docId',
  requireAuth,
  resolveProviderProfile,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const file = await readAuthorizedKycDocument({
        providerId: String(req.provider!._id),
        docId: String(req.params.docId),
        actorUserId: req.user!._id,
        actorRole: req.user!.role,
      });
      return sendPrivateKycBuffer(res, file);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.get(
  '/providers/:providerId/documents/:docId',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const file = await readAuthorizedKycDocument({
        providerId: String(req.params.providerId),
        docId: String(req.params.docId),
        actorUserId: req.user!._id,
        actorRole: req.user!.role,
      });
      return sendPrivateKycBuffer(res, file);
    } catch (err) {
      return next(err);
    }
  }
);

// ─── Admin Provider Verification & Private KYC Jaanch Routes ──────────────────

yantraRouter.get(
  '/admin/providers',
  requireAdminJwt,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = adminProvidersQuerySchema.parse(req.query);
      const data = await adminListProviderApplications(parsed);
      return successResponse(res, data, 200, data.meta);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.get(
  '/admin/providers/:id',
  requireAdminJwt,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const details = await adminGetProviderApplicationDetails(String(req.params.id));
      return successResponse(res, details);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.get(
  '/admin/providers/:id/documents/:docId',
  requireAdminJwt,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const file = await readAuthorizedKycDocument({
        providerId: String(req.params.id),
        docId: String(req.params.docId),
        actorUserId: req.user?._id,
        actorRole: 'admin',
      });
      return sendPrivateKycBuffer(res, file);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.patch(
  '/admin/providers/:id/verify',
  requireAdminJwt,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = adminVerifyProviderSchema.parse(req.body);
      const updated = await adminSetProviderVerificationStatus(
        getAdminActor(req),
        String(req.params.id),
        body.verificationStatus,
        body.reason
      );
      return successResponse(res, updated);
    } catch (err) {
      return next(err);
    }
  }
);

// ─── Provider-Owned Operator Management Routes (Skills & Leave/Blocked Dates) ──

yantraRouter.get(
  '/operators',
  requireAuth,
  resolveProviderProfile,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const operators = await listProviderOperators(req.provider!._id as any);
      return successResponse(res, { total: operators.length, operators });
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.post(
  '/operators',
  requireAuth,
  resolveProviderProfile,
  operatorMutationLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = createOperatorSchema.parse(req.body);
      const created = await createProviderOperator(req.provider!, req.user!._id, body);
      return successResponse(res, created, 201);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.get(
  '/operators/:id',
  requireAuth,
  resolveProviderProfile,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const operator = await getProviderOperatorById(
        req.provider!._id as any,
        String(req.params.id)
      );
      return successResponse(res, operator);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.put(
  '/operators/:id',
  requireAuth,
  resolveProviderProfile,
  operatorMutationLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const patch = updateOperatorSchema.parse(req.body);
      const updated = await updateProviderOperator(
        req.provider!,
        req.user!._id,
        String(req.params.id),
        patch
      );
      return successResponse(res, updated);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.patch(
  '/operators/:id/availability',
  requireAuth,
  resolveProviderProfile,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = operatorAvailabilitySchema.parse(req.body);
      const updated = await updateProviderOperatorAvailability(
        req.provider!,
        req.user!._id,
        String(req.params.id),
        body
      );
      return successResponse(res, updated);
    } catch (err) {
      return next(err);
    }
  }
);

// ─── Booking Estimation, Creation, Lifecycle & Slot Concurrency Routes ────────

yantraRouter.post(
  '/bookings/estimate',
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = bookingEstimateSchema.parse(req.body);
      const estimate = await estimateBookingPrice(body);
      return successResponse(res, estimate);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.post(
  '/bookings',
  requireAuth,
  bookingMutationLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = createBookingSchema.parse(req.body);
      const created = await createBookingRequest(req.user!._id, body);
      return successResponse(res, created, 201);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.get(
  '/bookings/my',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = bookingListQuerySchema.parse(req.query);
      const result = await listFarmerBookings(req.user!._id, query);
      return successResponse(res, result, 200, result.meta);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.get(
  '/bookings/:id',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const booking = await getAuthorizedBookingById({
        bookingId: String(req.params.id),
        actorUserId: req.user!._id,
        actorRole: req.user!.role,
      });
      return successResponse(res, booking);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.patch(
  '/bookings/:id/cancel',
  requireAuth,
  bookingMutationLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = cancelBookingSchema.parse(req.body || {});
      const updated = await cancelBookingByActor({
        bookingId: String(req.params.id),
        actorUserId: req.user!._id,
        actorRole: req.user!.role,
        reason: body.reason,
      });
      return successResponse(res, updated);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.get(
  '/provider/bookings',
  requireAuth,
  resolveProviderProfile,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = bookingListQuerySchema.parse(req.query);
      const result = await listProviderBookings(req.provider!._id as any, query);
      return successResponse(res, result, 200, result.meta);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.patch(
  '/provider/bookings/:id/accept',
  requireAuth,
  requireVerifiedProvider,
  bookingMutationLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = acceptBookingSchema.parse(req.body);
      const updated = await acceptBookingByProvider(
        req.provider!,
        req.user!._id,
        String(req.params.id),
        body.operatorId
      );
      return successResponse(res, updated);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.patch(
  '/provider/bookings/:id/reject',
  requireAuth,
  resolveProviderProfile,
  bookingMutationLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = rejectBookingSchema.parse(req.body);
      const updated = await rejectBookingByProvider(
        req.provider!,
        req.user!._id,
        String(req.params.id),
        body.reason
      );
      return successResponse(res, updated);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.patch(
  '/provider/bookings/:id/start',
  requireAuth,
  resolveProviderProfile,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await startBookingByProvider(
        req.provider!,
        req.user!._id,
        String(req.params.id)
      );
      return successResponse(res, updated);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.patch(
  '/provider/bookings/:id/complete',
  requireAuth,
  resolveProviderProfile,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = completeBookingSchema.parse(req.body || {});
      const updated = await completeBookingByProvider(
        req.provider!,
        req.user!._id,
        String(req.params.id),
        body.completionNote
      );
      return successResponse(res, updated);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.get(
  '/admin/bookings',
  requireAdminJwt,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = adminBookingListQuerySchema.parse(req.query);
      const result = await adminListBookings(query);
      return successResponse(res, result, 200, result.meta);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.get(
  '/admin/reviews',
  requireAdminJwt,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = adminReviewListQuerySchema.parse(req.query);
      const result = await adminListReviews(query);
      return successResponse(res, result, 200, result.meta);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.patch(
  '/admin/reviews/:id/moderate',
  requireAdminJwt,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = adminModerateReviewSchema.parse(req.body);
      const updated = await adminModerateReview(getAdminActor(req), String(req.params.id), body);
      return successResponse(res, updated);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.get(
  '/admin/complaints',
  requireAdminJwt,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = adminComplaintListQuerySchema.parse(req.query);
      const result = await adminListComplaints(query);
      return successResponse(res, result, 200, result.meta);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.patch(
  '/admin/complaints/:id',
  requireAdminJwt,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = adminUpdateComplaintSchema.parse(req.body);
      const updated = await adminUpdateComplaint(getAdminActor(req), String(req.params.id), body);
      return successResponse(res, updated);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.get(
  '/admin/audit-logs',
  requireAdminJwt,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = adminAuditLogQuerySchema.parse(req.query);
      const result = await adminListAuditLogs(query);
      return successResponse(res, result, 200, result.meta);
    } catch (err) {
      return next(err);
    }
  }
);

// ─── Farmer Reviews & Complaints Routes (Sirf verified bookings par) ──────────

yantraRouter.post(
  '/bookings/:id/reviews',
  requireAuth,
  bookingMutationLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = createReviewSchema.parse(req.body);
      const review = await submitFarmerReview({
        farmerUserId: req.user!._id,
        bookingId: String(req.params.id),
        machineRating: body.machineRating,
        operatorRating: body.operatorRating,
        overallRating: body.overallRating,
        comment: body.comment,
      });
      return successResponse(res, review, 201);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.get(
  '/listings/:id/reviews',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = publicReviewListQuerySchema.parse(req.query);
      const result = await listPublicListingReviews(String(req.params.id), query);
      return successResponse(res, result, 200, result.meta);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.post(
  '/complaints',
  requireAuth,
  bookingMutationLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = createComplaintSchema.parse(req.body);
      const complaint = await submitFarmerComplaint({
        farmerUserId: req.user!._id,
        bookingId: body.bookingId,
        category: body.category,
        description: body.description,
      });
      return successResponse(res, complaint, 201);
    } catch (err) {
      return next(err);
    }
  }
);

yantraRouter.get(
  '/complaints/my',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = farmerComplaintListQuerySchema.parse(req.query);
      const result = await listFarmerOwnComplaints(req.user!._id, query);
      return successResponse(res, result, 200, result.meta);
    } catch (err) {
      return next(err);
    }
  }
);
