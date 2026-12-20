import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../app';
import { config } from '../config/env';
import { User } from '../models/User';
import { MachineryCatalogueItem } from '../models/MachineryCatalogueItem';
import { MachineryProvider } from '../models/MachineryProvider';
import { MachineryListing } from '../models/MachineryListing';
import { MachineryOperator } from '../models/MachineryOperator';
import { MachineryBooking } from '../models/MachineryBooking';
import { YantraAuditLog } from '../models/YantraAuditLog';
import { seedYantraCatalogue } from '../seed/seed-yantra-catalogue';
import { PUBLIC_LISTINGS_UPLOAD_DIR } from '../modules/yantra/storage.service';

const app = createApp();

function signToken(user: { _id: unknown; phone: string; role: string }) {
  return jwt.sign(
    { userId: String(user._id), phone: user.phone, role: user.role },
    config.JWT_SECRET,
    { expiresIn: '1h' }
  );
}

describe('Krishi Yantra — Prompt 6 Provider Dashboard Backend Enhancements (G1, G2, G3, S1)', () => {
  const uploadedFilesToCleanup: string[] = [];

  beforeEach(async () => {
    await seedYantraCatalogue();
  });

  afterAll(() => {
    for (const fileKey of uploadedFilesToCleanup) {
      const fullPath = path.join(PUBLIC_LISTINGS_UPLOAD_DIR, fileKey);
      if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
    }
  });

  it('S1: prevents client spoofing of coordinatesVerified across provider registration, profile edits, and listing creation/edits', async () => {
    const passwordHash = await bcrypt.hash('Test@123', 10);
    const userA = await User.create({
      name: 'Provider Spoof Check',
      phone: '9888000001',
      passwordHash,
      role: 'farmer',
      isActive: true,
    });
    const tokenA = signToken(userA);
    const tractor = await MachineryCatalogueItem.findOne({ code: 'STANDARD_TRACTOR' });

    // 1. Register provider attempting to pass coordinatesVerified: true
    const regRes = await request(app)
      .post('/api/v1/yantra/providers/register')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        providerType: 'INDIVIDUAL_OWNER',
        ownerOrBusinessName: 'Suresh Tractor Rental',
        contactPhone: '9888000001',
        address: {
          line1: 'Near Panchayat Bhawan',
          state: 'Uttar Pradesh',
          district: 'Lucknow',
          pinCode: '226001',
        },
        latitude: 26.85,
        longitude: 80.94,
        coordinatesVerified: true,
        serviceRadiusKm: 35,
      });

    expect(regRes.status).toBe(201);
    expect(regRes.body.data.coordinatesVerified).toBe(false);
    expect(regRes.body.data.locationLabel).toBe('ADMINISTRATIVE_AREA_ONLY');

    // 2. Profile PUT attempting to set coordinatesVerified: true must still stay false
    const putProfileRes = await request(app)
      .put('/api/v1/yantra/providers/me')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        latitude: 26.86,
        longitude: 80.95,
        coordinatesVerified: true,
      });
    expect(putProfileRes.status).toBe(200);
    expect(putProfileRes.body.data.coordinatesVerified).toBe(false);

    // Promote provider via DB for listing test
    const providerDoc = await MachineryProvider.findByIdAndUpdate(
      regRes.body.data._id,
      { $set: { verificationStatus: 'VERIFIED', verifiedAt: new Date() } },
      { returnDocument: 'after' }
    );

    // 3. Listing POST attempting to pass coordinatesVerified: true stays false
    const createListingRes = await request(app)
      .post('/api/v1/yantra/provider/listings')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        catalogueItemId: String(tractor!._id),
        titleEn: 'Mahindra 575 DI Tractor',
        brand: 'Mahindra',
        modelName: '575 DI',
        manufacturingYear: 2023,
        condition: 'EXCELLENT',
        pricing: { unit: 'HOUR', rateInr: 650 },
        serviceLocation: {
          state: 'Uttar Pradesh',
          district: 'Lucknow',
          pinCode: '226001',
          latitude: 26.86,
          longitude: 80.95,
          coordinatesVerified: true,
        },
      });
    expect(createListingRes.status).toBe(201);
    expect(createListingRes.body.data.serviceLocation.coordinatesVerified).toBe(false);
    const listingId = createListingRes.body.data._id;

    // 4. Listing PUT attempting to flip coordinatesVerified: true must stay false
    const putListingRes = await request(app)
      .put(`/api/v1/yantra/provider/listings/${listingId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        serviceLocation: {
          latitude: 26.87,
          longitude: 80.96,
          coordinatesVerified: true,
        },
      });
    expect(putListingRes.status).toBe(200);
    expect(putListingRes.body.data.serviceLocation.coordinatesVerified).toBe(false);

    // 5. Even if previously trusted-verified in DB, editing coordinates resets coordinatesVerified to false
    await MachineryListing.updateOne(
      { _id: providerDoc ? listingId : null },
      { $set: { 'serviceLocation.coordinatesVerified': true } }
    );
    const moveCoordsRes = await request(app)
      .put(`/api/v1/yantra/provider/listings/${listingId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        serviceLocation: {
          latitude: 26.9,
          longitude: 81.0,
          coordinatesVerified: true,
        },
      });
    expect(moveCoordsRes.status).toBe(200);
    expect(moveCoordsRes.body.data.serviceLocation.coordinatesVerified).toBe(false);
  });

  it('G1 & G2: supports owned listing image removal (with path/ownership checks) and REJECTED listing resubmission', async () => {
    const passwordHash = await bcrypt.hash('Test@123', 10);
    const [userA, userB, adminUser] = await Promise.all([
      User.create({
        name: 'Provider Alpha',
        phone: '9888000011',
        passwordHash,
        role: 'farmer',
        isActive: true,
      }),
      User.create({
        name: 'Provider Beta',
        phone: '9888000012',
        passwordHash,
        role: 'farmer',
        isActive: true,
      }),
      User.create({
        name: 'Admin Reviewer',
        phone: '9888000099',
        passwordHash,
        role: 'admin',
        isActive: true,
      }),
    ]);

    const [provA] = await Promise.all([
      MachineryProvider.create({
        userId: userA._id,
        providerType: 'INDIVIDUAL_OWNER',
        ownerOrBusinessName: 'Alpha Tractors',
        contactPhone: '9888000011',
        address: {
          line1: 'Main Road',
          state: 'Punjab',
          district: 'Bathinda',
          pinCode: '151001',
        },
        verificationStatus: 'VERIFIED',
      }),
      MachineryProvider.create({
        userId: userB._id,
        providerType: 'INDIVIDUAL_OWNER',
        ownerOrBusinessName: 'Beta Implements',
        contactPhone: '9888000012',
        address: {
          line1: 'Station Road',
          state: 'Punjab',
          district: 'Ludhiana',
          pinCode: '141001',
        },
        verificationStatus: 'VERIFIED',
      }),
    ]);

    const tokenA = signToken(userA);
    const tokenB = signToken(userB);
    const adminToken = signToken(adminUser);
    const rotavator = await MachineryCatalogueItem.findOne({ code: 'ROTAVATOR' });

    const listingA = await MachineryListing.create({
      providerId: provA._id,
      catalogueItemId: rotavator!._id,
      category: rotavator!.category,
      titleEn: 'Alpha Rotavator',
      brand: 'Shaktiman',
      modelName: 'SRT-6',
      manufacturingYear: 2023,
      condition: 'GOOD',
      pricing: { unit: 'ACRE', rateInr: 1200 },
      serviceLocation: {
        state: 'Punjab',
        district: 'Bathinda',
        pinCode: '151001',
        coordinatesVerified: false,
        serviceRadiusKm: 25,
      },
      approvalStatus: 'PENDING_APPROVAL',
    });

    // Upload image via multipart POST
    const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01]);
    const uploadRes = await request(app)
      .post(`/api/v1/yantra/provider/listings/${listingA._id}/images`)
      .set('Authorization', `Bearer ${tokenA}`)
      .attach('images', pngBuf, { filename: 'machine.png', contentType: 'image/png' });
    expect(uploadRes.status).toBe(200);
    expect(uploadRes.body.data.images).toHaveLength(1);
    const fileKey = uploadRes.body.data.images[0].fileKey;
    uploadedFilesToCleanup.push(fileKey);
    expect(fs.existsSync(path.join(PUBLIC_LISTINGS_UPLOAD_DIR, fileKey))).toBe(true);

    // G1 cross-provider image removal denied (403)
    const crossDel = await request(app)
      .delete(`/api/v1/yantra/provider/listings/${listingA._id}/images/${fileKey}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(crossDel.status).toBe(403);

    // G1 path traversal / non-owned key rejected
    const traversalDel = await request(app)
      .delete(`/api/v1/yantra/provider/listings/${listingA._id}/images/..%2Fsecret.png`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(traversalDel.status).toBe(400);

    // G1 owner removes own image cleanly + file deleted + audit logged
    const delRes = await request(app)
      .delete(`/api/v1/yantra/provider/listings/${listingA._id}/images/${fileKey}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.images).toHaveLength(0);
    expect(fs.existsSync(path.join(PUBLIC_LISTINGS_UPLOAD_DIR, fileKey))).toBe(false);

    const imgDelAudit = await YantraAuditLog.findOne({
      actionType: 'LISTING_IMAGE_DELETE',
      targetId: String(listingA._id),
    });
    expect(imgDelAudit).toBeTruthy();

    // G2 resubmit non-rejected listing -> 400
    const badResubmit = await request(app)
      .post(`/api/v1/yantra/provider/listings/${listingA._id}/resubmit`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ note: 'Please check' });
    expect(badResubmit.status).toBe(400);

    // Admin rejects Listing A -> Provider A edits & resubmits -> PENDING_APPROVAL + cleared reason
    const rejectRes = await request(app)
      .patch(`/api/v1/yantra/admin/listings/${listingA._id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ approvalStatus: 'REJECTED', reason: 'Add real machinery photo.' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.approvalStatus).toBe('REJECTED');

    // Cross-provider resubmit denied
    const crossResubmit = await request(app)
      .post(`/api/v1/yantra/provider/listings/${listingA._id}/resubmit`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({});
    expect(crossResubmit.status).toBe(403);

    // Owner resubmits cleanly
    const resubmitRes = await request(app)
      .post(`/api/v1/yantra/provider/listings/${listingA._id}/resubmit`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ note: 'Updated machine details and ready for review.' });
    expect(resubmitRes.status).toBe(200);
    expect(resubmitRes.body.data.approvalStatus).toBe('PENDING_APPROVAL');
    expect(resubmitRes.body.data.rejectionReason).toBeUndefined();

    const resubmitAudit = await YantraAuditLog.findOne({
      actionType: 'LISTING_RESUBMIT',
      targetId: String(listingA._id),
    });
    expect(resubmitAudit).toBeTruthy();
  });

  it('G3: provides DB-derived overview counts & read-only listings for PENDING/REJECTED/SUSPENDED while blocking mutations', async () => {
    const passwordHash = await bcrypt.hash('Test@123', 10);
    const [providerUser, farmerUser] = await Promise.all([
      User.create({
        name: 'Overview Owner',
        phone: '9888000021',
        passwordHash,
        role: 'farmer',
        isActive: true,
      }),
      User.create({
        name: 'Farmer Client',
        phone: '9888000022',
        passwordHash,
        role: 'farmer',
        isActive: true,
      }),
    ]);

    const provider = await MachineryProvider.create({
      userId: providerUser._id,
      providerType: 'RENTAL_BUSINESS',
      ownerOrBusinessName: 'Bathinda Kisan CHC',
      contactPhone: '9888000021',
      address: {
        line1: 'Mandi Road',
        state: 'Punjab',
        district: 'Bathinda',
        pinCode: '151001',
      },
      verificationStatus: 'VERIFIED',
    });

    const token = signToken(providerUser);
    const tractor = await MachineryCatalogueItem.findOne({ code: 'STANDARD_TRACTOR' });

    const op = await MachineryOperator.create({
      providerId: provider._id,
      fullName: 'Gurpreet Singh',
      phone: '9888000029',
      experienceYears: 5,
      licenseNumber: 'PB03-SECRET-009',
      skilledCatalogueIds: [tractor!._id],
      status: 'ACTIVE',
    });

    const [lApprovedAvail, lApprovedHidden, lRejected] = await MachineryListing.create([
      {
        providerId: provider._id,
        catalogueItemId: tractor!._id,
        category: tractor!.category,
        titleEn: 'Tractor 1',
        brand: 'Swaraj',
        modelName: '855 FE',
        manufacturingYear: 2024,
        condition: 'EXCELLENT',
        pricing: { unit: 'HOUR', rateInr: 750 },
        serviceLocation: { state: 'Punjab', district: 'Bathinda', pinCode: '151001' },
        isAvailableForBooking: true,
        approvalStatus: 'APPROVED',
      },
      {
        providerId: provider._id,
        catalogueItemId: tractor!._id,
        category: tractor!.category,
        titleEn: 'Tractor 2',
        brand: 'Sonalika',
        modelName: 'DI 750',
        manufacturingYear: 2023,
        condition: 'GOOD',
        pricing: { unit: 'HOUR', rateInr: 700 },
        serviceLocation: { state: 'Punjab', district: 'Bathinda', pinCode: '151001' },
        isAvailableForBooking: false,
        approvalStatus: 'APPROVED',
      },
      {
        providerId: provider._id,
        catalogueItemId: tractor!._id,
        category: tractor!.category,
        titleEn: 'Tractor 3',
        brand: 'Escorts',
        modelName: 'FT 60',
        manufacturingYear: 2021,
        condition: 'FAIR',
        pricing: { unit: 'HOUR', rateInr: 600 },
        serviceLocation: { state: 'Punjab', district: 'Bathinda', pinCode: '151001' },
        isAvailableForBooking: true,
        approvalStatus: 'REJECTED',
        rejectionReason: 'Clearer details required',
      },
    ]);

    const snapshot = {
      currency: 'INR' as const,
      unit: 'HOUR' as const,
      unitRateInr: 750,
      unitsBilled: 2,
      baseRentalInr: 1500,
      transportChargeInr: 0,
      operatorChargeInr: 0,
      otherChargeInr: 0,
      totalEstimatedInr: 1500,
      settlementMode: 'OFFLINE_DIRECT' as const,
      calculatedAt: new Date(),
    };

    const statuses = [
      'PENDING',
      'ACCEPTED',
      'IN_PROGRESS',
      'COMPLETED',
      'REJECTED',
      'CANCELLED',
      'EXPIRED',
    ] as const;

    const futureExpiry = new Date(Date.now() + 12 * 60 * 60 * 1000);
    for (let i = 0; i < statuses.length; i++) {
      await MachineryBooking.create({
        bookingCode: `KY-OVR-${i}`,
        farmerUserId: farmerUser._id,
        providerId: provider._id,
        listingId: i % 2 === 0 ? lApprovedAvail._id : lApprovedHidden._id,
        operatorId: statuses[i] === 'ACCEPTED' || statuses[i] === 'IN_PROGRESS' ? op._id : null,
        serviceDate: '2026-12-29',
        startHour: 8 + i,
        endHour: 10 + i,
        durationHours: 2,
        requestedUnits: 2,
        farmLocation: { state: 'Punjab', district: 'Bathinda', pinCode: '151001' },
        priceSnapshot: snapshot,
        status: statuses[i],
        expiresAt: futureExpiry,
      });
    }

    const overviewRes = await request(app)
      .get('/api/v1/yantra/provider/overview')
      .set('Authorization', `Bearer ${token}`);

    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.data.listings).toEqual({
      total: 3,
      approved: 2,
      available: 1,
      enabledForBooking: 2,
      pendingApproval: 0,
      rejected: 1,
      suspended: 0,
    });
    expect(overviewRes.body.data.operators).toEqual({
      total: 1,
      active: 1,
      onLeave: 0,
      inactive: 0,
    });
    expect(overviewRes.body.data.bookings).toEqual({
      total: 7,
      byStatus: {
        PENDING: 1,
        ACCEPTED: 1,
        IN_PROGRESS: 1,
        COMPLETED: 1,
        REJECTED: 1,
        CANCELLED: 1,
        EXPIRED: 1,
      },
    });
    expect(overviewRes.body.data.recentBookings).toHaveLength(5);
    expect(JSON.stringify(overviewRes.body.data)).not.toContain('PB03-SECRET-009');
    expect(overviewRes.body.data.revenue).toBeUndefined();

    // Suspend provider -> GET /overview and GET /provider/listings still allowed read-only,
    // while mutations remain blocked with 403
    await MachineryProvider.updateOne(
      { _id: provider._id },
      { $set: { verificationStatus: 'SUSPENDED', suspensionReason: 'Compliance review' } }
    );

    const suspOverview = await request(app)
      .get('/api/v1/yantra/provider/overview')
      .set('Authorization', `Bearer ${token}`);
    expect(suspOverview.status).toBe(200);
    expect(suspOverview.body.data.provider.verificationStatus).toBe('SUSPENDED');

    const suspListings = await request(app)
      .get('/api/v1/yantra/provider/listings')
      .set('Authorization', `Bearer ${token}`);
    expect(suspListings.status).toBe(200);
    expect(suspListings.body.data.total).toBe(3);

    const blockedCreate = await request(app)
      .post('/api/v1/yantra/provider/listings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        catalogueItemId: String(tractor!._id),
        titleEn: 'Blocked Listing',
        brand: 'Brand',
        modelName: 'M1',
        manufacturingYear: 2024,
        condition: 'GOOD',
        pricing: { unit: 'HOUR', rateInr: 600 },
        serviceLocation: { state: 'Punjab', district: 'Bathinda', pinCode: '151001' },
      });
    expect(blockedCreate.status).toBe(403);

    const blockedResubmit = await request(app)
      .post(`/api/v1/yantra/provider/listings/${lRejected._id}/resubmit`)
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(blockedResubmit.status).toBe(403);
  });
});
