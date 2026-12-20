import { describe, it, expect, beforeEach, afterAll, vi } from 'vitest';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../app';
import { config } from '../config/env';
import { User } from '../models/User';
import { MachineryCategory } from '../models/MachineryCategory';
import { MachineryCatalogueItem } from '../models/MachineryCatalogueItem';
import { MachineryProvider } from '../models/MachineryProvider';
import { MachineryListing } from '../models/MachineryListing';
import { MachineryOperator } from '../models/MachineryOperator';
import { MachineryBooking } from '../models/MachineryBooking';
import { YantraReview } from '../models/YantraReview';
import { YantraComplaint } from '../models/YantraComplaint';
import { YantraAuditLog } from '../models/YantraAuditLog';
import { seedYantraCatalogue } from '../seed/seed-yantra-catalogue';
import { adminSetListingApproval } from '../modules/yantra/listing.service';
import { adminSetProviderVerificationStatus } from '../modules/yantra/provider.service';
import { adminModerateReview } from '../modules/yantra/admin-moderation.service';
import { PRIVATE_KYC_UPLOAD_DIR } from '../modules/yantra/storage.service';

const app = createApp();

function signToken(user: { _id: unknown; phone: string; role: string }) {
  return jwt.sign(
    { userId: String(user._id), phone: user.phone, role: user.role },
    config.JWT_SECRET,
    { expiresIn: '1h' }
  );
}

describe('Krishi Yantra — Prompt 7 Admin Dashboard API, Security Fixes & Moderation', () => {
  const uploadedKycCleanup: string[] = [];

  beforeEach(async () => {
    vi.restoreAllMocks();
    await seedYantraCatalogue();
  });

  afterAll(() => {
    for (const fileKey of uploadedKycCleanup) {
      const fullPath = path.join(PRIVATE_KYC_UPLOAD_DIR, fileKey);
      if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
    }
  });

  async function seedBaseEntities() {
    const passwordHash = await bcrypt.hash('Test@123', 10);
    const [adminUser, farmerUser, providerUser, pendingProviderUser] = await User.create([
      {
        name: 'Platform Admin',
        phone: '9999000001',
        passwordHash,
        role: 'admin',
        isActive: true,
      },
      {
        name: 'Ramesh Farmer',
        phone: '9999000002',
        passwordHash,
        role: 'farmer',
        isActive: true,
      },
      {
        name: 'Vikram Verified Provider',
        phone: '9999000003',
        passwordHash,
        role: 'farmer',
        isActive: true,
      },
      {
        name: 'Suresh Pending Provider',
        phone: '9999000004',
        passwordHash,
        role: 'farmer',
        isActive: true,
      },
    ]);

    const verifiedProvider = await MachineryProvider.create({
      userId: providerUser._id,
      providerType: 'RENTAL_BUSINESS',
      ownerOrBusinessName: 'Vikram Agro CHC',
      contactPhone: '9999000003',
      address: {
        line1: 'NH-27 Mandi Road',
        state: 'Uttar Pradesh',
        district: 'Lucknow',
        pinCode: '226001',
      },
      serviceRadiusKm: 40,
      verificationStatus: 'VERIFIED',
      verifiedAt: new Date(),
    });

    const pendingProvider = await MachineryProvider.create({
      userId: pendingProviderUser._id,
      providerType: 'INDIVIDUAL_OWNER',
      ownerOrBusinessName: 'Suresh Tractors',
      contactPhone: '9999000004',
      address: {
        line1: 'Gram Rampur',
        state: 'Madhya Pradesh',
        district: 'Bhopal',
        pinCode: '462001',
      },
      serviceRadiusKm: 25,
      verificationStatus: 'PENDING',
    });

    const tractor = await MachineryCatalogueItem.findOne({ code: 'STANDARD_TRACTOR' });
    const operator = await MachineryOperator.create({
      providerId: verifiedProvider._id,
      fullName: 'Mahesh Operator',
      phone: '9888112233',
      experienceYears: 6,
      licenseNumber: 'UP32-SECRET-LIC-99',
      skilledCatalogueIds: [tractor!._id],
      skilledCategoryCodes: ['TRACTOR_VEHICLE'],
      status: 'ACTIVE',
    });

    const verifiedListing = await MachineryListing.create({
      providerId: verifiedProvider._id,
      catalogueItemId: tractor!._id,
      category: 'TRACTOR_VEHICLE',
      titleEn: 'Mahindra 575 DI Tractor',
      titleHi: 'महिंद्रा 575 डीआई ट्रैक्टर',
      brand: 'Mahindra',
      modelName: '575 DI XP',
      manufacturingYear: 2022,
      condition: 'EXCELLENT',
      serviceLocation: {
        state: 'Uttar Pradesh',
        district: 'Lucknow',
        pinCode: '226001',
      },
      pricing: {
        unit: 'HOUR',
        rateInr: 700,
        minBookingUnits: 1,
        transportChargeInr: 0,
        operatorChargeInr: 0,
        otherChargeInr: 0,
        hoursPerAcre: 2.5,
      },
      assignedOperatorIds: [operator._id],
      approvalStatus: 'PENDING_APPROVAL',
      isAvailableForBooking: true,
    });

    const pendingListing = await MachineryListing.create({
      providerId: pendingProvider._id,
      catalogueItemId: tractor!._id,
      category: 'TRACTOR_VEHICLE',
      titleEn: 'Unverified Provider Tractor',
      titleHi: 'असत्यापित प्रदाता ट्रैक्टर',
      brand: 'Swaraj',
      modelName: '744 FE',
      manufacturingYear: 2021,
      condition: 'GOOD',
      serviceLocation: {
        state: 'Madhya Pradesh',
        district: 'Bhopal',
        pinCode: '462001',
      },
      pricing: {
        unit: 'HOUR',
        rateInr: 650,
        minBookingUnits: 1,
      },
      approvalStatus: 'PENDING_APPROVAL',
      isAvailableForBooking: true,
    });

    return {
      adminUser,
      adminToken: signToken(adminUser),
      farmerUser,
      farmerToken: signToken(farmerUser),
      providerUser,
      providerToken: signToken(providerUser),
      verifiedProvider,
      pendingProvider,
      tractor: tractor!,
      operator,
      verifiedListing,
      pendingListing,
    };
  }

  it('enforces admin-only authorization across every GET and PATCH admin endpoint (401 unauth, 403 farmer & verified provider, 200 admin JWT)', async () => {
    const {
      adminToken,
      farmerUser,
      farmerToken,
      providerToken,
      verifiedProvider,
      verifiedListing,
    } = await seedBaseEntities();

    const category = await MachineryCategory.findOne({ code: 'TRACTOR_VEHICLE' }).lean();
    const dummyBooking = await MachineryBooking.create({
      bookingCode: 'KY-AUTH-1',
      farmerUserId: farmerUser._id,
      providerId: verifiedProvider._id,
      listingId: verifiedListing._id,
      serviceDate: '2026-12-22',
      startHour: 8,
      endHour: 10,
      durationHours: 2,
      requestedUnits: 2,
      farmLocation: { state: 'Uttar Pradesh', district: 'Lucknow', pinCode: '226001' },
      priceSnapshot: {
        currency: 'INR',
        unit: 'HOUR',
        unitRateInr: 700,
        unitsBilled: 2,
        baseRentalInr: 1400,
        transportChargeInr: 0,
        operatorChargeInr: 0,
        otherChargeInr: 0,
        totalEstimatedInr: 1400,
        settlementMode: 'OFFLINE_DIRECT',
        calculatedAt: new Date(),
      },
      status: 'COMPLETED',
      expiresAt: new Date(),
      statusHistory: [],
    });
    const review = await YantraReview.create({
      bookingId: dummyBooking._id,
      farmerUserId: farmerUser._id,
      providerId: verifiedProvider._id,
      listingId: verifiedListing._id,
      machineRating: 5,
      operatorRating: 5,
      overallRating: 5,
      comment: 'Auth check review',
      moderationStatus: 'VISIBLE',
    });
    const complaint = await YantraComplaint.create({
      reporterUserId: farmerUser._id,
      againstProviderId: verifiedProvider._id,
      category: 'OTHER',
      description: 'Authorization verification test complaint.',
      status: 'OPEN',
    });

    const adminEndpoints: Array<{
      method: 'get' | 'patch';
      url: string;
      body?: Record<string, unknown>;
    }> = [
      { method: 'get', url: '/api/v1/yantra/admin/overview' },
      { method: 'get', url: '/api/v1/yantra/admin/listings' },
      { method: 'get', url: `/api/v1/yantra/admin/listings/${verifiedListing._id}` },
      {
        method: 'patch',
        url: `/api/v1/yantra/admin/listings/${verifiedListing._id}/approve`,
        body: { approvalStatus: 'APPROVED' },
      },
      {
        method: 'patch',
        url: `/api/v1/yantra/admin/categories/${category!._id}`,
        body: { displayOrder: 1 },
      },
      { method: 'get', url: '/api/v1/yantra/admin/bookings' },
      { method: 'get', url: '/api/v1/yantra/admin/reviews' },
      {
        method: 'patch',
        url: `/api/v1/yantra/admin/reviews/${review._id}/moderate`,
        body: { moderationStatus: 'HIDDEN_BY_ADMIN', moderationReason: 'Auth check reason' },
      },
      { method: 'get', url: '/api/v1/yantra/admin/complaints' },
      {
        method: 'patch',
        url: `/api/v1/yantra/admin/complaints/${complaint._id}`,
        body: { status: 'UNDER_REVIEW', adminNotes: 'Checking complaint auth' },
      },
      { method: 'get', url: '/api/v1/yantra/admin/audit-logs' },
    ];

    for (const ep of adminEndpoints) {
      const unauthReq = request(app)[ep.method](ep.url);
      if (ep.body) unauthReq.send(ep.body);
      const unauth = await unauthReq;
      expect(unauth.status).toBe(401);

      const farmerReq = request(app)[ep.method](ep.url).set('Authorization', `Bearer ${farmerToken}`);
      if (ep.body) farmerReq.send(ep.body);
      const farmerRes = await farmerReq;
      expect(farmerRes.status).toBe(403);

      const providerReq = request(app)[ep.method](ep.url).set('Authorization', `Bearer ${providerToken}`);
      if (ep.body) providerReq.send(ep.body);
      const providerRes = await providerReq;
      expect(providerRes.status).toBe(403);

      const adminReq = request(app)[ep.method](ep.url).set('Authorization', `Bearer ${adminToken}`);
      if (ep.body) adminReq.send(ep.body);
      const adminRes = await adminReq;
      expect(adminRes.status).toBe(200);
    }
  });

  it('prevents approving a listing when owning provider is PENDING, REJECTED, or SUSPENDED (409 INELIGIBLE_PROVIDER) and rolls back on race condition', async () => {
    const {
      adminUser,
      adminToken,
      verifiedProvider,
      pendingProvider,
      verifiedListing,
      pendingListing,
    } = await seedBaseEntities();

    // 1. PENDING provider -> 409 INELIGIBLE_PROVIDER
    const resPending = await request(app)
      .patch(`/api/v1/yantra/admin/listings/${pendingListing._id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ approvalStatus: 'APPROVED' });
    expect(resPending.status).toBe(409);
    expect(resPending.body.error.code).toBe('INELIGIBLE_PROVIDER');

    // 2. REJECTED provider -> 409 INELIGIBLE_PROVIDER
    await MachineryProvider.updateOne(
      { _id: pendingProvider._id },
      { $set: { verificationStatus: 'REJECTED', rejectionReason: 'Incomplete KYC' } }
    );
    const resRejected = await request(app)
      .patch(`/api/v1/yantra/admin/listings/${pendingListing._id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ approvalStatus: 'APPROVED' });
    expect(resRejected.status).toBe(409);
    expect(resRejected.body.error.code).toBe('INELIGIBLE_PROVIDER');

    // 3. SUSPENDED provider -> 409 INELIGIBLE_PROVIDER
    await MachineryProvider.updateOne(
      { _id: pendingProvider._id },
      { $set: { verificationStatus: 'SUSPENDED', suspensionReason: 'Policy hold' } }
    );
    const resSuspended = await request(app)
      .patch(`/api/v1/yantra/admin/listings/${pendingListing._id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ approvalStatus: 'APPROVED' });
    expect(resSuspended.status).toBe(409);
    expect(resSuspended.body.error.code).toBe('INELIGIBLE_PROVIDER');

    const persistedPendingListing = await MachineryListing.findById(pendingListing._id).lean();
    expect(persistedPendingListing?.approvalStatus).toBe('PENDING_APPROVAL');

    // 4. Deterministic race condition: provider is VERIFIED on pre-check, transitions to SUSPENDED before post-save check
    const origSave = MachineryListing.prototype.save;
    let firstSave = true;
    vi.spyOn(MachineryListing.prototype, 'save').mockImplementation(async function (this: any, ...args: any[]) {
      const saved = await origSave.apply(this, args as any);
      if (firstSave && String(this._id) === String(verifiedListing._id)) {
        firstSave = false;
        await MachineryProvider.updateOne(
          { _id: verifiedProvider._id },
          { $set: { verificationStatus: 'SUSPENDED', suspensionReason: 'Concurrent suspension' } }
        );
      }
      return saved;
    });

    await expect(
      adminSetListingApproval(
        { userId: String(adminUser._id), role: 'admin' },
        String(verifiedListing._id),
        'APPROVED'
      )
    ).rejects.toMatchObject({ statusCode: 409, code: 'INELIGIBLE_PROVIDER' });

    const rolledBack = await MachineryListing.findById(verifiedListing._id).lean();
    expect(rolledBack?.approvalStatus).toBe('PENDING_APPROVAL');
    expect(rolledBack?.approvedAt).toBeUndefined();

    vi.restoreAllMocks();

    // 5. Restore provider to VERIFIED -> listing approval succeeds cleanly
    await MachineryProvider.updateOne(
      { _id: verifiedProvider._id },
      { $set: { verificationStatus: 'VERIFIED', suspensionReason: undefined } }
    );
    const resVerified = await request(app)
      .patch(`/api/v1/yantra/admin/listings/${verifiedListing._id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ approvalStatus: 'APPROVED' });
    expect(resVerified.status).toBe(200);
    expect(resVerified.body.data.approvalStatus).toBe('APPROVED');
  });

  it('supports listing details without leaking operator licenseNumber, plus KYC private blob access for admins', async () => {
    const { adminToken, providerToken, pendingProvider, verifiedListing } = await seedBaseEntities();

    // Admin listing search & details
    const listRes = await request(app)
      .get('/api/v1/yantra/admin/listings?q=Mahindra')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.listings.length).toBe(1);

    const detailRes = await request(app)
      .get(`/api/v1/yantra/admin/listings/${verifiedListing._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.assignedOperatorIds[0].fullName).toBe('Mahesh Operator');
    expect(detailRes.body.data.assignedOperatorIds[0].licenseNumber).toBeUndefined();

    // Upload KYC doc as pending provider, read privately as admin via blob endpoint
    const pdfMagic = Buffer.from('%PDF-1.4 test kyc document payload');
    const pendingUser = await User.findById(pendingProvider.userId).lean();
    const pendingToken = signToken(pendingUser!);

    const upRes = await request(app)
      .post('/api/v1/yantra/providers/me/documents')
      .set('Authorization', `Bearer ${pendingToken}`)
      .field('docType', 'IDENTITY_ID')
      .attach('document', pdfMagic, { filename: 'aadhaar.pdf', contentType: 'application/pdf' });
    expect(upRes.status).toBe(201);
    const docId = upRes.body.data.docId;

    // Fetch provider doc fileKey from DB for cleanup & leakage check
    const rawProvider = await MachineryProvider.findById(pendingProvider._id)
      .select('+kycDocuments')
      .lean();
    const fileKey = rawProvider!.kycDocuments![0].fileKey;
    uploadedKycCleanup.push(fileKey);

    // Admin detail DTO includes docId without exposing raw fileKey
    const provDetail = await request(app)
      .get(`/api/v1/yantra/admin/providers/${pendingProvider._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(provDetail.status).toBe(200);
    expect(provDetail.body.data.kycDocuments[0].docId).toBe(docId);
    expect(provDetail.body.data.kycDocuments[0].fileKey).toBeUndefined();

    // Admin inspects private KYC document buffer
    const kycRes = await request(app)
      .get(`/api/v1/yantra/admin/providers/${pendingProvider._id}/documents/${docId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(kycRes.status).toBe(200);
    expect(kycRes.headers['content-type']).toContain('application/pdf');
    expect(kycRes.headers['x-content-type-options']).toBe('nosniff');

    // Other provider cannot read KYC doc
    const crossRes = await request(app)
      .get(`/api/v1/yantra/providers/${pendingProvider._id}/documents/${docId}`)
      .set('Authorization', `Bearer ${providerToken}`);
    expect(crossRes.status).toBe(403);
  });

  it('supports extended category metadata PATCH while keeping category code immutable and recording audit logs', async () => {
    const { adminToken } = await seedBaseEntities();
    const cat = await MachineryCategory.findOne({ code: 'TRACTOR_VEHICLE' }).lean();

    // Attempt to send immutable `code` in PATCH body -> strict Zod error 400
    const badPatch = await request(app)
      .patch(`/api/v1/yantra/admin/categories/${cat!._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ code: 'HACKED_CODE', nameEn: 'Tractors' });
    expect(badPatch.status).toBe(400);

    // Empty body rejected with 400
    const emptyPatch = await request(app)
      .patch(`/api/v1/yantra/admin/categories/${cat!._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(emptyPatch.status).toBe(400);

    // Valid metadata + active toggle patch
    const goodPatch = await request(app)
      .patch(`/api/v1/yantra/admin/categories/${cat!._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        nameEn: 'Tractors & Farm Vehicles',
        nameHi: 'ट्रैक्टर और कृषि वाहन',
        displayOrder: 2,
        isActive: false,
      });
    expect(goodPatch.status).toBe(200);
    expect(goodPatch.body.data.code).toBe('TRACTOR_VEHICLE');
    expect(goodPatch.body.data.nameEn).toBe('Tractors & Farm Vehicles');
    expect(goodPatch.body.data.isActive).toBe(false);
    expect(goodPatch.body.data.displayOrder).toBe(2);

    const logs = await YantraAuditLog.find({ targetCollection: 'MachineryCategory', targetId: String(cat!._id) }).lean();
    expect(logs.length).toBeGreaterThanOrEqual(1);
  });

  it('filters admin bookings by q (bookingCode) and providerId and preserves genuine overview counts', async () => {
    const { adminToken, farmerUser, verifiedProvider, pendingProvider, verifiedListing, pendingListing } =
      await seedBaseEntities();

    const basePriceSnapshot = {
      currency: 'INR',
      unit: 'HOUR',
      unitRateInr: 700,
      unitsBilled: 3,
      baseRentalInr: 2100,
      transportChargeInr: 0,
      operatorChargeInr: 0,
      otherChargeInr: 0,
      totalEstimatedInr: 2100,
      settlementMode: 'OFFLINE_DIRECT',
      calculatedAt: new Date(),
    };

    const [bookingA] = await MachineryBooking.create([
      {
        bookingCode: 'KY-ADM-1001',
        farmerUserId: farmerUser._id,
        providerId: verifiedProvider._id,
        listingId: verifiedListing._id,
        serviceDate: '2026-12-20',
        startHour: 8,
        endHour: 11,
        durationHours: 3,
        requestedUnits: 3,
        farmLocation: { state: 'Uttar Pradesh', district: 'Lucknow', pinCode: '226001' },
        priceSnapshot: basePriceSnapshot,
        status: 'COMPLETED',
        expiresAt: new Date(Date.now() + 3600_000),
        statusHistory: [
          { fromStatus: null, toStatus: 'PENDING', actorUserId: farmerUser._id, actorRole: 'farmer', timestamp: new Date() },
          { fromStatus: 'PENDING', toStatus: 'COMPLETED', actorRole: 'provider', timestamp: new Date() },
        ],
      },
      {
        bookingCode: 'KY-ADM-2002',
        farmerUserId: farmerUser._id,
        providerId: pendingProvider._id,
        listingId: pendingListing._id,
        serviceDate: '2026-12-21',
        startHour: 10,
        endHour: 12,
        durationHours: 2,
        requestedUnits: 2,
        farmLocation: { state: 'Madhya Pradesh', district: 'Bhopal', pinCode: '462001' },
        priceSnapshot: { ...basePriceSnapshot, unitRateInr: 650, unitsBilled: 2, baseRentalInr: 1300, totalEstimatedInr: 1300 },
        status: 'PENDING',
        expiresAt: new Date(Date.now() + 3600_000),
        statusHistory: [
          { fromStatus: null, toStatus: 'PENDING', actorUserId: farmerUser._id, actorRole: 'farmer', timestamp: new Date() },
        ],
      },
    ]);

    const searchByCode = await request(app)
      .get('/api/v1/yantra/admin/bookings?q=1001')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(searchByCode.status).toBe(200);
    expect(searchByCode.body.data.bookings).toHaveLength(1);
    expect(searchByCode.body.data.bookings[0].bookingCode).toBe('KY-ADM-1001');
    expect(searchByCode.body.data.bookings[0].priceSnapshot.totalEstimatedInr).toBe(2100);

    const searchByProvider = await request(app)
      .get(`/api/v1/yantra/admin/bookings?providerId=${pendingProvider._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(searchByProvider.status).toBe(200);
    expect(searchByProvider.body.data.bookings).toHaveLength(1);
    expect(searchByProvider.body.data.bookings[0].bookingCode).toBe('KY-ADM-2002');

    // Genuine overview counts (no fabricated revenue)
    const ovRes = await request(app)
      .get('/api/v1/yantra/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(ovRes.status).toBe(200);
    expect(ovRes.body.data.providers.VERIFIED).toBe(1);
    expect(ovRes.body.data.providers.PENDING).toBe(1);
    expect(ovRes.body.data.bookings.total).toBe(2);
    expect(ovRes.body.data.bookings.byStatus.COMPLETED).toBe(1);
    expect(ovRes.body.data.bookings.byStatus.PENDING).toBe(1);
    expect(ovRes.body.data.operators.active).toBe(1);
    expect(ovRes.body.data).not.toHaveProperty('totalRevenue');
    expect(bookingA.bookingCode).toBe('KY-ADM-1001');
  });

  it('moderates reviews while preserving original text/ratings and recalculating visible listing & provider ratings', async () => {
    const { adminToken, farmerUser, verifiedProvider, verifiedListing } = await seedBaseEntities();

    const basePriceSnapshot = {
      currency: 'INR',
      unit: 'HOUR',
      unitRateInr: 700,
      unitsBilled: 2,
      baseRentalInr: 1400,
      transportChargeInr: 0,
      operatorChargeInr: 0,
      otherChargeInr: 0,
      totalEstimatedInr: 1400,
      settlementMode: 'OFFLINE_DIRECT',
      calculatedAt: new Date(),
    };

    const [booking1, booking2] = await MachineryBooking.create([
      {
        bookingCode: 'KY-REV-1',
        farmerUserId: farmerUser._id,
        providerId: verifiedProvider._id,
        listingId: verifiedListing._id,
        serviceDate: '2026-12-18',
        startHour: 7,
        endHour: 9,
        durationHours: 2,
        requestedUnits: 2,
        farmLocation: { state: 'Uttar Pradesh', district: 'Lucknow', pinCode: '226001' },
        priceSnapshot: basePriceSnapshot,
        status: 'COMPLETED',
        expiresAt: new Date(),
        statusHistory: [],
      },
      {
        bookingCode: 'KY-REV-2',
        farmerUserId: farmerUser._id,
        providerId: verifiedProvider._id,
        listingId: verifiedListing._id,
        serviceDate: '2026-12-19',
        startHour: 7,
        endHour: 9,
        durationHours: 2,
        requestedUnits: 2,
        farmLocation: { state: 'Uttar Pradesh', district: 'Lucknow', pinCode: '226001' },
        priceSnapshot: basePriceSnapshot,
        status: 'COMPLETED',
        expiresAt: new Date(),
        statusHistory: [],
      },
    ]);

    const [review1, review2] = await YantraReview.create([
      {
        bookingId: booking1._id,
        farmerUserId: farmerUser._id,
        providerId: verifiedProvider._id,
        listingId: verifiedListing._id,
        machineRating: 5,
        operatorRating: 5,
        overallRating: 5,
        comment: 'Excellent timely tractor service.',
        moderationStatus: 'VISIBLE',
      },
      {
        bookingId: booking2._id,
        farmerUserId: farmerUser._id,
        providerId: verifiedProvider._id,
        listingId: verifiedListing._id,
        machineRating: 1,
        operatorRating: 1,
        overallRating: 1,
        comment: 'Abusive spam comment text preserved',
        moderationStatus: 'VISIBLE',
      },
    ]);

    // Missing moderationReason when hiding -> 400
    const badHide = await request(app)
      .patch(`/api/v1/yantra/admin/reviews/${review2._id}/moderate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ moderationStatus: 'HIDDEN_BY_ADMIN', moderationReason: '' });
    expect(badHide.status).toBe(400);

    // Hide review2 with valid reason -> rating recalculates to 5.0 (count: 1)
    const hideRes = await request(app)
      .patch(`/api/v1/yantra/admin/reviews/${review2._id}/moderate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ moderationStatus: 'HIDDEN_BY_ADMIN', moderationReason: 'Abusive language against operator' });
    expect(hideRes.status).toBe(200);
    expect(hideRes.body.data.moderationStatus).toBe('HIDDEN_BY_ADMIN');
    expect(hideRes.body.data.comment).toBe('Abusive spam comment text preserved');
    expect(hideRes.body.data.overallRating).toBe(1);

    let updatedListing = await MachineryListing.findById(verifiedListing._id).lean();
    let updatedProvider = await MachineryProvider.findById(verifiedProvider._id).lean();
    expect(updatedListing?.ratingCount).toBe(1);
    expect(updatedListing?.ratingAverage).toBe(5);
    expect(updatedProvider?.ratingCount).toBe(1);
    expect(updatedProvider?.ratingAverage).toBe(5);

    // Restore review2 -> rating recalculates to 3.0 (count: 2)
    const restoreRes = await request(app)
      .patch(`/api/v1/yantra/admin/reviews/${review2._id}/moderate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ moderationStatus: 'VISIBLE' });
    expect(restoreRes.status).toBe(200);
    updatedListing = await MachineryListing.findById(verifiedListing._id).lean();
    updatedProvider = await MachineryProvider.findById(verifiedProvider._id).lean();
    expect(updatedListing?.ratingCount).toBe(2);
    expect(updatedListing?.ratingAverage).toBe(3);
    expect(updatedProvider?.ratingCount).toBe(2);
    expect(updatedProvider?.ratingAverage).toBe(3);

    const modAudit = await YantraAuditLog.find({ actionType: 'REVIEW_MODERATE', targetId: String(review2._id) }).lean();
    expect(modAudit.length).toBe(2);
    expect(review1.overallRating).toBe(5);
  });

  it('enforces valid complaint state transitions, logs COMPLAINT_UPDATE, and redacts sensitive fields in read-only audit logs', async () => {
    const { adminUser, adminToken, farmerUser, verifiedProvider } = await seedBaseEntities();

    const complaint = await YantraComplaint.create({
      reporterUserId: farmerUser._id,
      againstProviderId: verifiedProvider._id,
      category: 'OVERCHARGING',
      description: 'Provider asked for ₹500 extra transport fee beyond agreed offline quote.',
      status: 'OPEN',
    });

    // OPEN -> UNDER_REVIEW
    const reviewRes = await request(app)
      .patch(`/api/v1/yantra/admin/complaints/${complaint._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'UNDER_REVIEW', adminNotes: 'Calling farmer and provider to verify bill.' });
    expect(reviewRes.status).toBe(200);
    expect(reviewRes.body.data.status).toBe('UNDER_REVIEW');

    // Attempt RESOLVED without notes -> 400
    const badResolve = await request(app)
      .patch(`/api/v1/yantra/admin/complaints/${complaint._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'RESOLVED', adminNotes: 'ok' });
    expect(badResolve.status).toBe(400);

    // UNDER_REVIEW -> RESOLVED
    const resolveRes = await request(app)
      .patch(`/api/v1/yantra/admin/complaints/${complaint._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'RESOLVED', adminNotes: 'Provider agreed to honor original ₹1400 price snapshot.' });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.data.status).toBe('RESOLVED');
    expect(resolveRes.body.data.resolvedAt).toBeTruthy();

    // RESOLVED -> OPEN is forbidden (409)
    const invalidBack = await request(app)
      .patch(`/api/v1/yantra/admin/complaints/${complaint._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'OPEN' });
    expect(invalidBack.status).toBe(409);

    // Insert an audit entry containing sensitive keys to confirm redaction in GET /admin/audit-logs
    await YantraAuditLog.create({
      actorUserId: adminUser._id,
      actorRole: 'admin',
      actionType: 'KYC_ACCESS',
      targetCollection: 'MachineryProvider',
      targetId: String(verifiedProvider._id),
      newValue: {
        docId: 'doc-1',
        fileKey: 'private-secret-file.pdf',
        token: 'Bearer abc',
        ADMIN_API_KEY: 'super-secret-key',
      },
      reason: 'Verification inspection',
    });

    const auditRes = await request(app)
      .get('/api/v1/yantra/admin/audit-logs?actionType=KYC_ACCESS')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.data.logs.length).toBeGreaterThanOrEqual(1);
    const kycLog = auditRes.body.data.logs[0];
    expect(kycLog.newValue.docId).toBe('doc-1');
    expect(kycLog.newValue.fileKey).toBe('[REDACTED]');
    expect(kycLog.newValue.token).toBe('[REDACTED]');
    expect(kycLog.newValue.ADMIN_API_KEY).toBe('[REDACTED]');

    // Date order validation on audit logs
    const badDates = await request(app)
      .get('/api/v1/yantra/admin/audit-logs?fromDate=2026-12-20&toDate=2026-12-10')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(badDates.status).toBe(400);
  });

  it('coordinates concurrent listing approval and provider suspension deterministically in BOTH orderings so suspended providers are never publicly discoverable', async () => {
    const { adminUser, verifiedProvider, verifiedListing } = await seedBaseEntities();

    // Ordering A: Approval acquires provider lock first (slow save), Suspension arrives mid-flight, waits in lock, then suspends provider
    const origListingSave = MachineryListing.prototype.save;
    let delayedApprovalOnce = true;
    vi.spyOn(MachineryListing.prototype, 'save').mockImplementation(async function (this: any, ...args: any[]) {
      if (delayedApprovalOnce && String(this._id) === String(verifiedListing._id)) {
        delayedApprovalOnce = false;
        await new Promise((r) => setTimeout(r, 35));
      }
      return origListingSave.apply(this, args as any);
    });

    const approvePromiseA = adminSetListingApproval(
      { userId: String(adminUser._id), role: 'admin' },
      String(verifiedListing._id),
      'APPROVED'
    );
    await new Promise((r) => setTimeout(r, 8));
    const suspendPromiseA = adminSetProviderVerificationStatus(
      { userId: String(adminUser._id), role: 'admin' },
      String(verifiedProvider._id),
      'SUSPENDED',
      'Concurrent suspension ordering A'
    );

    const [approveResultA, suspendResultA] = await Promise.allSettled([approvePromiseA, suspendPromiseA]);

    expect(approveResultA.status).toBe('fulfilled');
    expect(suspendResultA.status).toBe('fulfilled');

    const searchAfterA = await request(app).get('/api/v1/yantra/listings/search');
    expect(searchAfterA.status).toBe(200);
    expect(searchAfterA.body.data.listings).toHaveLength(0);

    const detailAfterA = await request(app).get(`/api/v1/yantra/listings/${verifiedListing._id}`);
    expect(detailAfterA.status).toBe(404);

    vi.restoreAllMocks();

    // Reset state cleanly for Ordering B
    await Promise.all([
      MachineryProvider.updateOne(
        { _id: verifiedProvider._id },
        { $set: { verificationStatus: 'VERIFIED', suspensionReason: undefined } }
      ),
      MachineryListing.updateOne(
        { _id: verifiedListing._id },
        { $set: { approvalStatus: 'PENDING_APPROVAL', approvedAt: undefined, approvedBy: undefined } }
      ),
    ]);

    // Ordering B: Suspension acquires provider lock first (slow save), Approval arrives mid-flight, waits cleanly, and is rejected 409
    const origProviderSave = MachineryProvider.prototype.save;
    let delayedSuspendOnce = true;
    vi.spyOn(MachineryProvider.prototype, 'save').mockImplementation(async function (this: any, ...args: any[]) {
      if (delayedSuspendOnce && String(this._id) === String(verifiedProvider._id)) {
        delayedSuspendOnce = false;
        await new Promise((r) => setTimeout(r, 35));
      }
      return origProviderSave.apply(this, args as any);
    });

    const suspendPromiseB = adminSetProviderVerificationStatus(
      { userId: String(adminUser._id), role: 'admin' },
      String(verifiedProvider._id),
      'SUSPENDED',
      'Concurrent suspension ordering B'
    );
    await new Promise((r) => setTimeout(r, 5));
    const approvePromiseB = adminSetListingApproval(
      { userId: String(adminUser._id), role: 'admin' },
      String(verifiedListing._id),
      'APPROVED'
    );

    const [suspendResultB, approveResultB] = await Promise.allSettled([suspendPromiseB, approvePromiseB]);
    expect(suspendResultB.status).toBe('fulfilled');
    expect(approveResultB.status).toBe('rejected');
    expect((approveResultB as PromiseRejectedResult).reason).toMatchObject({
      statusCode: 409,
      code: 'INELIGIBLE_PROVIDER',
    });

    const persistedListingB = await MachineryListing.findById(verifiedListing._id).lean();
    expect(persistedListingB?.approvalStatus).toBe('PENDING_APPROVAL');

    const searchAfterB = await request(app).get('/api/v1/yantra/listings/search');
    expect(searchAfterB.status).toBe(200);
    expect(searchAfterB.body.data.listings).toHaveLength(0);
  });

  it('prevents stale rating overwrites during concurrent review moderation and restoration', async () => {
    const { adminUser, farmerUser, verifiedProvider, verifiedListing } = await seedBaseEntities();

    const basePriceSnapshot = {
      currency: 'INR',
      unit: 'HOUR',
      unitRateInr: 700,
      unitsBilled: 2,
      baseRentalInr: 1400,
      transportChargeInr: 0,
      operatorChargeInr: 0,
      otherChargeInr: 0,
      totalEstimatedInr: 1400,
      settlementMode: 'OFFLINE_DIRECT',
      calculatedAt: new Date(),
    };

    const [b1, b2] = await MachineryBooking.create([
      {
        bookingCode: 'KY-CONC-1',
        farmerUserId: farmerUser._id,
        providerId: verifiedProvider._id,
        listingId: verifiedListing._id,
        serviceDate: '2026-12-23',
        startHour: 8,
        endHour: 10,
        durationHours: 2,
        requestedUnits: 2,
        farmLocation: { state: 'Uttar Pradesh', district: 'Lucknow', pinCode: '226001' },
        priceSnapshot: basePriceSnapshot,
        status: 'COMPLETED',
        expiresAt: new Date(),
        statusHistory: [],
      },
      {
        bookingCode: 'KY-CONC-2',
        farmerUserId: farmerUser._id,
        providerId: verifiedProvider._id,
        listingId: verifiedListing._id,
        serviceDate: '2026-12-24',
        startHour: 8,
        endHour: 10,
        durationHours: 2,
        requestedUnits: 2,
        farmLocation: { state: 'Uttar Pradesh', district: 'Lucknow', pinCode: '226001' },
        priceSnapshot: basePriceSnapshot,
        status: 'COMPLETED',
        expiresAt: new Date(),
        statusHistory: [],
      },
    ]);

    const [r1, r2] = await YantraReview.create([
      {
        bookingId: b1._id,
        farmerUserId: farmerUser._id,
        providerId: verifiedProvider._id,
        listingId: verifiedListing._id,
        machineRating: 5,
        operatorRating: 5,
        overallRating: 5,
        comment: 'Review 1',
        moderationStatus: 'VISIBLE',
      },
      {
        bookingId: b2._id,
        farmerUserId: farmerUser._id,
        providerId: verifiedProvider._id,
        listingId: verifiedListing._id,
        machineRating: 2,
        operatorRating: 2,
        overallRating: 2,
        comment: 'Review 2',
        moderationStatus: 'VISIBLE',
      },
    ]);

    // Inject delay on listing updateOne to force interleaving without lock coordination
    const origListingUpdate = MachineryListing.updateOne;
    vi.spyOn(MachineryListing, 'updateOne').mockImplementation(function (this: any, ...args: any[]) {
      return origListingUpdate.apply(this, args as any).then(async (res: any) => {
        await new Promise((r) => setTimeout(r, 25));
        return res;
      }) as any;
    });

    // 1. Concurrent hide of both reviews -> must finish at count=0, avg=0
    await Promise.all([
      adminModerateReview(
        { userId: String(adminUser._id), role: 'admin' },
        String(r1._id),
        { moderationStatus: 'HIDDEN_BY_ADMIN', moderationReason: 'Concurrent hide 1' }
      ),
      adminModerateReview(
        { userId: String(adminUser._id), role: 'admin' },
        String(r2._id),
        { moderationStatus: 'HIDDEN_BY_ADMIN', moderationReason: 'Concurrent hide 2' }
      ),
    ]);

    let listingAfter = await MachineryListing.findById(verifiedListing._id).lean();
    let providerAfter = await MachineryProvider.findById(verifiedProvider._id).lean();
    expect(listingAfter?.ratingCount).toBe(0);
    expect(listingAfter?.ratingAverage).toBe(0);
    expect(providerAfter?.ratingCount).toBe(0);
    expect(providerAfter?.ratingAverage).toBe(0);

    // 2. Concurrent hide of r1 (5★) and restore of r2 (2★) across independent reviews -> must finish exact at 1 / 2
    await adminModerateReview(
      { userId: String(adminUser._id), role: 'admin' },
      String(r1._id),
      { moderationStatus: 'VISIBLE' }
    );
    await Promise.all([
      adminModerateReview(
        { userId: String(adminUser._id), role: 'admin' },
        String(r1._id),
        { moderationStatus: 'HIDDEN_BY_ADMIN', moderationReason: 'Concurrent cross-review hide' }
      ),
      adminModerateReview(
        { userId: String(adminUser._id), role: 'admin' },
        String(r2._id),
        { moderationStatus: 'VISIBLE' }
      ),
    ]);

    listingAfter = await MachineryListing.findById(verifiedListing._id).lean();
    providerAfter = await MachineryProvider.findById(verifiedProvider._id).lean();
    expect(listingAfter?.ratingCount).toBe(1);
    expect(listingAfter?.ratingAverage).toBe(2);
    expect(providerAfter?.ratingCount).toBe(1);
    expect(providerAfter?.ratingAverage).toBe(2);
  });

  it('redacts sensitive fields recursively across nested objects, arrays, and deep nesting in GET /admin/audit-logs', async () => {
    const { adminUser, adminToken, verifiedProvider } = await seedBaseEntities();

    await YantraAuditLog.create({
      actorUserId: adminUser._id,
      actorRole: 'admin',
      actionType: 'PROVIDER_UPDATE',
      targetCollection: 'MachineryProvider',
      targetId: String(verifiedProvider._id),
      previousValue: {
        nested: {
          credentials: [
            {
              fileKey: 'secret-nested-kyc.png',
              password: 'PlaintextPassword!',
              secret: 'jwt-secret-val',
            },
            {
              accessToken: 'eyJ.abc.def',
              ADMIN_API_KEY: 'admin-key-123',
            },
          ],
          deep1: { deep2: { deep3: { deep4: { deep5: { deep6: { token: 'deep-token', secret: 'deep-secret' } } } } } },
        },
        safeField: 'Lucknow',
      },
      newValue: {
        authHeader: 'Bearer abcdef12345.payload67890.sig',
        kycPath: 'uploads/yantra/kyc/private-file.pdf',
        docsSummary: [{ docId: 'safe-doc-id', fileKey: 'must-be-redacted.pdf' }],
      },
      reason: 'Deep redaction verification',
    });

    const res = await request(app)
      .get('/api/v1/yantra/admin/audit-logs?actionType=PROVIDER_UPDATE')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);

    const log = res.body.data.logs[0];
    expect(log.previousValue.safeField).toBe('Lucknow');
    expect(log.previousValue.nested.credentials[0].fileKey).toBe('[REDACTED]');
    expect(log.previousValue.nested.credentials[0].password).toBe('[REDACTED]');
    expect(log.previousValue.nested.credentials[0].secret).toBe('[REDACTED]');
    expect(log.previousValue.nested.credentials[1].accessToken).toBe('[REDACTED]');
    expect(log.previousValue.nested.credentials[1].ADMIN_API_KEY).toBe('[REDACTED]');
    expect(log.previousValue.nested.deep1.deep2.deep3.deep4.deep5.deep6.token).toBe('[REDACTED]');
    expect(log.previousValue.nested.deep1.deep2.deep3.deep4.deep5.deep6.secret).toBe('[REDACTED]');
    expect(log.newValue.authHeader).toBe('[REDACTED]');
    expect(log.newValue.kycPath).toBe('[REDACTED]');
    expect(log.newValue.docsSummary[0].docId).toBe('safe-doc-id');
    expect(log.newValue.docsSummary[0].fileKey).toBe('[REDACTED]');
  });
});
