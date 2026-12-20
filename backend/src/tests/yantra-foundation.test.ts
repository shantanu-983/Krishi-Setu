import { describe, it, expect, beforeEach, afterAll, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../app';
import { User } from '../models/User';
import { MachineryCategory, MACHINERY_CATEGORY_CODES } from '../models/MachineryCategory';
import { MachineryCatalogueItem } from '../models/MachineryCatalogueItem';
import { MachineryProvider } from '../models/MachineryProvider';
import { MachineryListing } from '../models/MachineryListing';
import { MachineryBooking } from '../models/MachineryBooking';
import { BookingSlotLock } from '../models/BookingSlotLock';
import { YantraReview } from '../models/YantraReview';
import { YantraAuditLog } from '../models/YantraAuditLog';
import {
  acquireSlotLocksAtomically,
  cleanupOrphanedExpiredLocks,
  computePendingExpiresAt,
  expireStalePendingBookings,
  releaseSlotLocksForBooking,
} from '../modules/yantra/booking-hold.service';
import {
  LocalDiskStorageAdapter,
  safeResolveInside,
  validateMagicBytes,
  YANTRA_MAX_UPLOAD_BYTES,
} from '../modules/yantra/storage.service';
import {
  createYantraRateLimiter,
  requireVerifiedProvider,
} from '../modules/yantra/yantra.middleware';
import { recordYantraAuditLog } from '../modules/yantra/audit.service';

const app = createApp();

describe('Krishi Yantra — Prompt 1 Backend Foundation', () => {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'yantra-storage-test-'));

  afterAll(() => {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      MachineryCategory.deleteMany({}),
      MachineryCatalogueItem.deleteMany({}),
      MachineryProvider.deleteMany({}),
      MachineryListing.deleteMany({}),
      MachineryBooking.deleteMany({}),
      BookingSlotLock.deleteMany({}),
      YantraReview.deleteMany({}),
      YantraAuditLog.deleteMany({}),
    ]);
  });

  it('serves GET /api/v1/yantra/status and does NOT expose /uploads/yantra/kyc statically', async () => {
    const res = await request(app).get('/api/v1/yantra/status');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.module).toBe('KRISHI_YANTRA');
    expect(res.body.data.bookingMode).toBe('RENT_ONLY');
    expect(res.body.data.operatorMandatory).toBe(true);
    expect(res.body.data.settlementMode).toBe('OFFLINE_DIRECT');
    expect(res.body.data.categoriesCount).toBe(10);
    expect(res.body.data.categories).toEqual([...MACHINERY_CATEGORY_CODES]);
    expect(res.body.data.uploadPolicy.privateKycStaticServed).toBe(false);

    // Private KYC route must never be exposed statically
    const kycStaticRes = await request(app).get('/uploads/yantra/kyc/sample.pdf');
    expect(kycStaticRes.status).toBe(404);
  });

  it('enforces schema constraints: unique userId on provider, select:false KYC, 2dsphere index & [lon,lat], unique review per booking', async () => {
    const user = await User.create({
      name: 'Ramesh Verma',
      phone: '9876543210',
      passwordHash: 'hashed_pw',
      role: 'farmer',
    });

    const provider = await MachineryProvider.create({
      userId: user._id,
      providerType: 'INDIVIDUAL_OWNER',
      ownerOrBusinessName: 'Verma Agro Rentals',
      contactPhone: '9876543210',
      address: {
        line1: 'Main Road, Gram Seoni',
        state: 'Maharashtra',
        district: 'Nagpur',
        tehsil: 'Kamptee',
        pinCode: '441002',
      },
      latitude: 21.22,
      longitude: 79.19,
      coordinatesVerified: true,
      serviceRadiusKm: 30,
      kycDocuments: [
        {
          docId: 'doc-1',
          docType: 'IDENTITY_ID',
          fileKey: 'private-doc-1.pdf',
          originalName: 'id.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 1024,
        },
      ],
    });

    expect(provider.location?.type).toBe('Point');
    expect(provider.location?.coordinates).toEqual([79.19, 21.22]);

    // Default query must NOT return private kycDocuments
    const fetchedPublic = await MachineryProvider.findById(provider._id);
    expect(fetchedPublic?.kycDocuments).toBeUndefined();

    // Explicit +kycDocuments returns private docs when authorized
    const fetchedWithKyc = await MachineryProvider.findById(provider._id).select('+kycDocuments');
    expect(fetchedWithKyc?.kycDocuments).toHaveLength(1);

    // Duplicate provider for same userId rejected with E11000
    await expect(
      MachineryProvider.create({
        userId: user._id,
        providerType: 'RENTAL_BUSINESS',
        ownerOrBusinessName: 'Duplicate CHC',
        contactPhone: '9876543211',
        address: {
          line1: 'Road 2',
          state: 'Punjab',
          district: 'Ludhiana',
          pinCode: '141001',
        },
      })
    ).rejects.toMatchObject({ code: 11000 });

    // Verify 2dsphere index exists
    await MachineryProvider.syncIndexes();
    const indexes = await MachineryProvider.collection.indexes();
    expect(indexes.some((idx) => idx.key?.location === '2dsphere')).toBe(true);

    // Verify YantraReview enforces max 1 review per bookingId
    const fakeBookingId = new mongoose.Types.ObjectId();
    const fakeListingId = new mongoose.Types.ObjectId();
    await YantraReview.create({
      bookingId: fakeBookingId,
      farmerUserId: user._id,
      providerId: provider._id,
      listingId: fakeListingId,
      machineRating: 5,
      operatorRating: 5,
      overallRating: 5,
    });
    await expect(
      YantraReview.create({
        bookingId: fakeBookingId,
        farmerUserId: user._id,
        providerId: provider._id,
        listingId: fakeListingId,
        machineRating: 4,
        operatorRating: 4,
        overallRating: 4,
      })
    ).rejects.toMatchObject({ code: 11000 });
  });

  it('prevents concurrent overlapping locks atomically with clean rollback and releases expired PENDING holds', async () => {
    await BookingSlotLock.syncIndexes();

    const machineId = new mongoose.Types.ObjectId();
    const booking1Id = new mongoose.Types.ObjectId();
    const booking2Id = new mongoose.Types.ObjectId();
    const booking3Id = new mongoose.Types.ObjectId();

    // Pre-acquire [8, 9] for booking1, then race booking2 [7, 8, 9] vs booking3 [9, 10] simultaneously
    const baseLock = await acquireSlotLocksAtomically({
      bookingId: booking1Id,
      resourceType: 'MACHINE',
      resourceId: machineId,
      serviceDate: '2026-12-20',
      slotHours: [8, 9],
      lockState: 'HELD',
      expiresAt: new Date(Date.now() + 3600_000),
    });
    expect(baseLock.acquired).toBe(true);

    const [res2, res3] = await Promise.all([
      acquireSlotLocksAtomically({
        bookingId: booking2Id,
        resourceType: 'MACHINE',
        resourceId: machineId,
        serviceDate: '2026-12-20',
        slotHours: [7, 8, 9], // 7 succeeds initially, 8 collides -> must roll back 7 cleanly!
        lockState: 'HELD',
        expiresAt: new Date(Date.now() + 3600_000),
      }),
      acquireSlotLocksAtomically({
        bookingId: booking3Id,
        resourceType: 'MACHINE',
        resourceId: machineId,
        serviceDate: '2026-12-20',
        slotHours: [9, 10], // collides on 9 -> zero locks left
        lockState: 'HELD',
        expiresAt: new Date(Date.now() + 3600_000),
      }),
    ]);

    expect(res2.acquired).toBe(false);
    expect(res3.acquired).toBe(false);

    // Zero orphaned partial locks (hour 7 must have been rolled back; booking1's [8,9] intact)
    const locksB2 = await BookingSlotLock.find({ bookingId: booking2Id });
    const locksB3 = await BookingSlotLock.find({ bookingId: booking3Id });
    const locksB1 = await BookingSlotLock.find({ bookingId: booking1Id });
    expect(locksB2).toHaveLength(0);
    expect(locksB3).toHaveLength(0);
    expect(locksB1).toHaveLength(2);

    // Pending Hold Policy: earlier of 24h after creation OR IST serviceDate start
    const createdMorning = new Date('2026-12-19T06:00:00.000Z');
    const expFar = computePendingExpiresAt(createdMorning, '2026-12-25');
    expect(expFar.getTime()).toBe(createdMorning.getTime() + 24 * 60 * 60 * 1000);

    const expSameDayCutoff = computePendingExpiresAt(
      new Date('2026-12-19T12:00:00.000Z'),
      '2026-12-20' // 2026-12-20 00:00 IST is 2026-12-19T18:30:00.000Z (< 24h)
    );
    expect(expSameDayCutoff.toISOString()).toBe('2026-12-19T18:30:00.000Z');

    // Expiry cleanup transitions expired PENDING booking -> EXPIRED and deletes ONLY its locks
    const farmerId = new mongoose.Types.ObjectId();
    const providerId = new mongoose.Types.ObjectId();
    const expiredBooking = await MachineryBooking.create({
      bookingCode: 'KY-TEST-EXP1',
      farmerUserId: farmerId,
      providerId,
      listingId: machineId,
      serviceDate: '2026-12-20',
      startHour: 11,
      endHour: 13,
      durationHours: 2,
      requestedUnits: 2,
      farmLocation: {
        state: 'Bihar',
        district: 'Patna',
        pinCode: '800001',
      },
      priceSnapshot: {
        currency: 'INR',
        unit: 'HOUR',
        unitRateInr: 700,
        unitsBilled: 2,
        baseRentalInr: 1400,
        transportChargeInr: 200,
        operatorChargeInr: 0,
        otherChargeInr: 0,
        totalEstimatedInr: 1600,
        settlementMode: 'OFFLINE_DIRECT',
      },
      status: 'PENDING',
      expiresAt: new Date(Date.now() - 60_000), // already expired
    });
    await acquireSlotLocksAtomically({
      bookingId: expiredBooking._id as mongoose.Types.ObjectId,
      resourceType: 'MACHINE',
      resourceId: machineId,
      serviceDate: '2026-12-20',
      slotHours: [11, 12],
      lockState: 'HELD',
      expiresAt: expiredBooking.expiresAt,
    });

    const expiredCount = await expireStalePendingBookings();
    expect(expiredCount).toBe(1);
    const updatedExpBooking = await MachineryBooking.findById(expiredBooking._id);
    expect(updatedExpBooking?.status).toBe('EXPIRED');

    // Expired booking locks removed, active booking1 locks untouched
    expect(await BookingSlotLock.find({ bookingId: expiredBooking._id })).toHaveLength(0);
    expect(await BookingSlotLock.find({ bookingId: booking1Id })).toHaveLength(2);

    // Explicit release helper releases only targeted booking
    await releaseSlotLocksForBooking(booking1Id);
    expect(await BookingSlotLock.find({ bookingId: booking1Id })).toHaveLength(0);
  });

  it('validates magic bytes, rejects oversized/spoofed uploads & path traversal, and separates KYC storage', async () => {
    const publicDir = path.join(tempRoot, 'listings');
    const kycDir = path.join(tempRoot, 'kyc');
    const storage = new LocalDiskStorageAdapter(publicDir, kycDir);

    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
    const pdfHeader = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj');
    const fakeScript = Buffer.from('<script>alert(1)</script>');

    expect(validateMagicBytes(pngHeader, 'image/png')).toBe(true);
    expect(validateMagicBytes(pdfHeader, 'application/pdf')).toBe(true);
    expect(validateMagicBytes(fakeScript, 'image/jpeg')).toBe(false);
    expect(validateMagicBytes(fakeScript, 'application/pdf')).toBe(false);

    // Spoofed JPEG rejected
    await expect(
      storage.savePublicListingImage({
        fieldname: 'images',
        originalname: 'malicious.jpg',
        encoding: '7bit',
        mimetype: 'image/jpeg',
        buffer: fakeScript,
        size: fakeScript.length,
      } as Express.Multer.File)
    ).rejects.toThrow(/signature/i);

    // Valid PNG image saved to public listings directory
    const savedImg = await storage.savePublicListingImage({
      fieldname: 'images',
      originalname: 'tractor.png',
      encoding: '7bit',
      mimetype: 'image/png',
      buffer: pngHeader,
      size: pngHeader.length,
    } as Express.Multer.File);
    expect(savedImg.publicUrl).toBe(`/uploads/yantra/listings/${savedImg.fileKey}`);
    expect(fs.existsSync(path.join(publicDir, savedImg.fileKey))).toBe(true);

    // Valid PDF KYC saved to private directory with null publicUrl
    const savedKyc = await storage.savePrivateKycDocument({
      fieldname: 'document',
      originalname: 'rc.pdf',
      encoding: '7bit',
      mimetype: 'application/pdf',
      buffer: pdfHeader,
      size: pdfHeader.length,
    } as Express.Multer.File);
    expect(savedKyc.publicUrl).toBeNull();
    expect(fs.existsSync(path.join(kycDir, savedKyc.fileKey))).toBe(true);
    const readBack = await storage.readPrivateKycDocument(savedKyc.fileKey);
    expect(readBack.equals(pdfHeader)).toBe(true);

    // Oversized file > 2 MB rejected
    const oversized = Buffer.concat([pngHeader, Buffer.alloc(YANTRA_MAX_UPLOAD_BYTES + 10)]);
    await expect(
      storage.savePublicListingImage({
        fieldname: 'images',
        originalname: 'huge.png',
        encoding: '7bit',
        mimetype: 'image/png',
        buffer: oversized,
        size: oversized.length,
      } as Express.Multer.File)
    ).rejects.toThrow(/2 MB/i);

    // Path traversal blocked
    expect(() => safeResolveInside(kycDir, '../listings/secret.png')).toThrow(/traversal/i);
    expect(() => safeResolveInside(kycDir, '..\\secret.pdf')).toThrow(/traversal/i);
  });

  it('enforces requireVerifiedProvider, rate limiter, and Yantra audit logging', async () => {
    const user = await User.create({
      name: 'Sukhbir Singh',
      phone: '9876500001',
      passwordHash: 'hashed',
      role: 'farmer',
    });
    const provider = await MachineryProvider.create({
      userId: user._id,
      providerType: 'RENTAL_BUSINESS',
      ownerOrBusinessName: 'Punjab Farm CHC',
      contactPhone: '9876500001',
      address: {
        line1: 'NH-1',
        state: 'Punjab',
        district: 'Patiala',
        pinCode: '147001',
      },
      verificationStatus: 'PENDING',
    });

    // Pending provider rejected by requireVerifiedProvider
    const reqMock = { user } as any;
    let errCaptured: any;
    await requireVerifiedProvider(reqMock, {} as any, (e?: any) => {
      errCaptured = e;
    });
    expect(errCaptured?.statusCode).toBe(403);

    // Verified provider passes
    provider.verificationStatus = 'VERIFIED';
    await provider.save();
    let errVerified: any;
    await requireVerifiedProvider(reqMock, {} as any, (e?: any) => {
      errVerified = e;
    });
    expect(errVerified).toBeUndefined();
    expect(String(reqMock.provider._id)).toBe(String(provider._id));

    // Sliding-window rate limiter blocks excess requests with 429
    const limiter = createYantraRateLimiter({
      windowMs: 60_000,
      maxRequests: 2,
      keyPrefix: 'test-yantra',
      enableInTest: true,
    });
    const results: any[] = [];
    for (let i = 0; i < 3; i++) {
      limiter(reqMock, {} as any, (e?: any) => results.push(e ?? 'OK'));
    }
    expect(results[0]).toBe('OK');
    expect(results[1]).toBe('OK');
    expect(results[2]?.statusCode).toBe(429);

    // Audit log records structured event without storing secrets
    await recordYantraAuditLog({
      actorUserId: user._id,
      actorRole: 'admin',
      actionType: 'PROVIDER_VERIFY',
      targetCollection: 'MachineryProvider',
      targetId: provider._id as mongoose.Types.ObjectId,
      previousValue: { verificationStatus: 'PENDING' },
      newValue: { verificationStatus: 'VERIFIED' },
      reason: 'KYC verified in Prompt 1 test',
    });
    const logs = await YantraAuditLog.find({ targetId: String(provider._id) });
    expect(logs).toHaveLength(1);
    expect(logs[0].actionType).toBe('PROVIDER_VERIFY');
  });

  it('recovers idempotently when server interrupts between EXPIRED status update and BookingSlotLock deletion without affecting active bookings', async () => {
    await BookingSlotLock.syncIndexes();

    const machineId = new mongoose.Types.ObjectId();
    const farmerId = new mongoose.Types.ObjectId();
    const providerId = new mongoose.Types.ObjectId();

    const makeSnapshot = () => ({
      currency: 'INR' as const,
      unit: 'HOUR' as const,
      unitRateInr: 500,
      unitsBilled: 2,
      baseRentalInr: 1000,
      transportChargeInr: 100,
      operatorChargeInr: 0,
      otherChargeInr: 0,
      totalEstimatedInr: 1100,
      settlementMode: 'OFFLINE_DIRECT' as const,
    });

    // 1. Expired PENDING booking that will simulate a crash mid-cleanup
    const crashedExpired = await MachineryBooking.create({
      bookingCode: 'KY-CRASH-01',
      farmerUserId: farmerId,
      providerId,
      listingId: machineId,
      serviceDate: '2026-12-22',
      startHour: 10,
      endHour: 12,
      durationHours: 2,
      requestedUnits: 2,
      farmLocation: { state: 'Rajasthan', district: 'Jaipur', pinCode: '302001' },
      priceSnapshot: makeSnapshot(),
      status: 'PENDING',
      expiresAt: new Date(Date.now() - 120_000),
    });

    // 2. Unexpired PENDING booking (must NEVER be cleared)
    const activePending = await MachineryBooking.create({
      bookingCode: 'KY-HOLD-02',
      farmerUserId: farmerId,
      providerId,
      listingId: machineId,
      serviceDate: '2026-12-22',
      startHour: 14,
      endHour: 16,
      durationHours: 2,
      requestedUnits: 2,
      farmLocation: { state: 'Rajasthan', district: 'Jaipur', pinCode: '302001' },
      priceSnapshot: makeSnapshot(),
      status: 'PENDING',
      expiresAt: new Date(Date.now() + 3600_000),
    });

    // 3. Confirmed ACCEPTED booking (must NEVER be cleared)
    const activeAccepted = await MachineryBooking.create({
      bookingCode: 'KY-CONF-03',
      farmerUserId: farmerId,
      providerId,
      listingId: machineId,
      serviceDate: '2026-12-22',
      startHour: 17,
      endHour: 19,
      durationHours: 2,
      requestedUnits: 2,
      farmLocation: { state: 'Rajasthan', district: 'Jaipur', pinCode: '302001' },
      priceSnapshot: makeSnapshot(),
      status: 'ACCEPTED',
      expiresAt: new Date(Date.now() - 120_000), // irrelevant once ACCEPTED
    });

    await acquireSlotLocksAtomically({
      bookingId: crashedExpired._id as mongoose.Types.ObjectId,
      resourceType: 'MACHINE',
      resourceId: machineId,
      serviceDate: '2026-12-22',
      slotHours: [10, 11],
      lockState: 'HELD',
      expiresAt: crashedExpired.expiresAt,
    });
    await acquireSlotLocksAtomically({
      bookingId: activePending._id as mongoose.Types.ObjectId,
      resourceType: 'MACHINE',
      resourceId: machineId,
      serviceDate: '2026-12-22',
      slotHours: [14, 15],
      lockState: 'HELD',
      expiresAt: activePending.expiresAt,
    });
    await acquireSlotLocksAtomically({
      bookingId: activeAccepted._id as mongoose.Types.ObjectId,
      resourceType: 'MACHINE',
      resourceId: machineId,
      serviceDate: '2026-12-22',
      slotHours: [17, 18],
      lockState: 'CONFIRMED',
      expiresAt: null,
    });

    // Simulate interruption right after status updated to EXPIRED, before deleteMany executes
    const delSpy = vi
      .spyOn(BookingSlotLock, 'deleteMany')
      .mockRejectedValueOnce(new Error('Simulated server crash before lock deletion'));

    await expect(expireStalePendingBookings()).rejects.toThrow(/Simulated server crash/);
    delSpy.mockRestore();

    // Verify intermediate crash state: booking IS now EXPIRED, yet its [10, 11] locks remained orphaned!
    const crashedAfterCrash = await MachineryBooking.findById(crashedExpired._id);
    expect(crashedAfterCrash?.status).toBe('EXPIRED');
    expect(await BookingSlotLock.find({ bookingId: crashedExpired._id })).toHaveLength(2);

    // Subsequent expireStalePendingBookings() run detects the EXPIRED booking and recovers its locks!
    const secondRunExpiredCount = await expireStalePendingBookings();
    expect(secondRunExpiredCount).toBe(0); // already EXPIRED
    expect(await BookingSlotLock.find({ bookingId: crashedExpired._id })).toHaveLength(0);

    // Active PENDING [14, 15] and ACCEPTED [17, 18] locks remain untouched
    expect(await BookingSlotLock.find({ bookingId: activePending._id })).toHaveLength(2);
    expect(await BookingSlotLock.find({ bookingId: activeAccepted._id })).toHaveLength(2);

    // Slots [10, 11] are now freely reservable again
    const rebookId = new mongoose.Types.ObjectId();
    const rebook = await acquireSlotLocksAtomically({
      bookingId: rebookId,
      resourceType: 'MACHINE',
      resourceId: machineId,
      serviceDate: '2026-12-22',
      slotHours: [10, 11],
      lockState: 'HELD',
      expiresAt: new Date(Date.now() + 3600_000),
    });
    expect(rebook.acquired).toBe(true);

    // Repeated cleanup runs are completely safe and idempotent
    const repeat1 = await cleanupOrphanedExpiredLocks();
    const repeat2 = await cleanupOrphanedExpiredLocks();
    const repeat3 = await expireStalePendingBookings();
    expect(repeat1.releasedLocks).toBe(0);
    expect(repeat2.releasedLocks).toBe(0);
    expect(repeat3).toBe(0);

    // Active locks remain untouched after repeated cleanups
    expect(await BookingSlotLock.find({ bookingId: activePending._id })).toHaveLength(2);
    expect(await BookingSlotLock.find({ bookingId: activeAccepted._id })).toHaveLength(2);
    expect(await BookingSlotLock.find({ bookingId: rebookId })).toHaveLength(2);
  });
});
