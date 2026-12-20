import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../app';
import { config } from '../config/env';
import { User } from '../models/User';
import { MachineryCategory } from '../models/MachineryCategory';
import { MachineryCatalogueItem } from '../models/MachineryCatalogueItem';
import { MachineryProvider } from '../models/MachineryProvider';
import { MachineryOperator } from '../models/MachineryOperator';
import { MachineryListing } from '../models/MachineryListing';
import { MachineryBooking } from '../models/MachineryBooking';
import { BookingSlotLock } from '../models/BookingSlotLock';
import { YantraAuditLog } from '../models/YantraAuditLog';
import { seedYantraCatalogue } from '../seed/seed-yantra-catalogue';
import { getCurrentIstDateAndHour } from '../modules/yantra/booking.service';
import {
  cleanupOrphanedExpiredLocks,
  expireStalePendingBookings,
} from '../modules/yantra/booking-hold.service';

const app = createApp();

function signToken(user: { _id: unknown; phone: string; role: string }) {
  return jwt.sign(
    { userId: String(user._id), phone: user.phone, role: user.role },
    config.JWT_SECRET,
    { expiresIn: '1h' }
  );
}

function futureIstDate(daysAhead: number): string {
  const { dateIst } = getCurrentIstDateAndHour();
  const [y, m, d] = dateIst.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + daysAhead));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
    dt.getUTCDate()
  ).padStart(2, '0')}`;
}

describe('Krishi Yantra — Prompt 4 Booking, Pricing & Concurrency-Safe Availability Engine', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      MachineryCategory.deleteMany({}),
      MachineryCatalogueItem.deleteMany({}),
      MachineryProvider.deleteMany({}),
      MachineryOperator.deleteMany({}),
      MachineryListing.deleteMany({}),
      MachineryBooking.deleteMany({}),
      BookingSlotLock.deleteMany({}),
      YantraAuditLog.deleteMany({}),
    ]);
    await seedYantraCatalogue();
  });

  async function setupMarketplaceFixture() {
    const providerOwner = await User.create({
      name: 'Gurpreet Singh',
      phone: '9876600001',
      passwordHash: 'hash_p',
      role: 'farmer',
    });
    const farmer1 = await User.create({
      name: 'Ramesh Patel',
      phone: '9876600002',
      passwordHash: 'hash_f1',
      role: 'farmer',
    });
    const farmer2 = await User.create({
      name: 'Suresh Kumar',
      phone: '9876600003',
      passwordHash: 'hash_f2',
      role: 'farmer',
    });
    const adminUser = await User.create({
      name: 'Yantra Admin',
      phone: '9876600099',
      passwordHash: 'hash_ad',
      role: 'admin',
    });

    const provider = await MachineryProvider.create({
      userId: providerOwner._id,
      providerType: 'RENTAL_BUSINESS',
      ownerOrBusinessName: 'Bathinda Agro Hiring Centre',
      contactPhone: '9876600001',
      address: {
        line1: 'Mansa Road',
        state: 'Punjab',
        district: 'Bathinda',
        tehsil: 'Bathinda',
        pinCode: '151001',
      },
      verificationStatus: 'VERIFIED',
      verifiedAt: new Date(),
    });

    const otherProviderUser = await User.create({
      name: 'Other Provider',
      phone: '9876600004',
      passwordHash: 'hash_p2',
      role: 'farmer',
    });
    const otherProvider = await MachineryProvider.create({
      userId: otherProviderUser._id,
      providerType: 'INDIVIDUAL_OWNER',
      ownerOrBusinessName: 'Nagpur Farm Tools',
      contactPhone: '9876600004',
      address: {
        line1: 'Main Road',
        state: 'Maharashtra',
        district: 'Nagpur',
        pinCode: '441002',
      },
      verificationStatus: 'VERIFIED',
    });

    const tractorItem = await MachineryCatalogueItem.findOne({ code: 'STANDARD_TRACTOR' });
    const rotavatorItem = await MachineryCatalogueItem.findOne({ code: 'ROTAVATOR' });
    const harvesterItem = await MachineryCatalogueItem.findOne({ code: 'COMBINE_HARVESTER' });

    const hourListing = await MachineryListing.create({
      providerId: provider._id,
      catalogueItemId: tractorItem!._id,
      category: tractorItem!.category,
      titleEn: 'John Deere Tractor Hourly Rental',
      brand: 'John Deere',
      modelName: '5050D',
      manufacturingYear: 2023,
      condition: 'EXCELLENT',
      pricing: {
        unit: 'HOUR',
        rateInr: 700,
        minBookingUnits: 2,
        transportChargeInr: 200,
        operatorChargeInr: 150,
        otherChargeInr: 50,
      },
      serviceLocation: {
        state: 'Punjab',
        district: 'Bathinda',
        tehsil: 'Bathinda',
        pinCode: '151001',
      },
      approvalStatus: 'APPROVED',
      isAvailableForBooking: true,
    });

    const acreListing = await MachineryListing.create({
      providerId: provider._id,
      catalogueItemId: rotavatorItem!._id,
      category: rotavatorItem!.category,
      titleEn: 'Shaktiman Rotavator Per Acre',
      brand: 'Shaktiman',
      modelName: 'SRT-6',
      manufacturingYear: 2024,
      condition: 'EXCELLENT',
      pricing: {
        unit: 'ACRE',
        rateInr: 1200,
        minBookingUnits: 1,
        transportChargeInr: 300,
        operatorChargeInr: 0,
        otherChargeInr: 0,
        hoursPerAcre: 1.5,
      },
      serviceLocation: {
        state: 'Punjab',
        district: 'Bathinda',
        tehsil: 'Bathinda',
        pinCode: '151001',
      },
      approvalStatus: 'APPROVED',
      isAvailableForBooking: true,
    });

    const dayListing = await MachineryListing.create({
      providerId: provider._id,
      catalogueItemId: harvesterItem!._id,
      category: harvesterItem!.category,
      titleEn: 'Combine Harvester Full Day',
      brand: 'Kartar',
      modelName: '4000',
      manufacturingYear: 2022,
      condition: 'GOOD',
      pricing: {
        unit: 'DAY',
        rateInr: 8500,
        minBookingUnits: 1,
        transportChargeInr: 500,
        operatorChargeInr: 500,
        otherChargeInr: 0,
      },
      serviceLocation: {
        state: 'Punjab',
        district: 'Bathinda',
        tehsil: 'Bathinda',
        pinCode: '151001',
      },
      approvalStatus: 'APPROVED',
      isAvailableForBooking: true,
    });

    const serviceDate = futureIstDate(3);
    const otherDate = futureIstDate(4);

    // Skilled active operator for tractor + rotavator
    const activeOperator = await MachineryOperator.create({
      providerId: provider._id,
      fullName: 'Harjinder Singh',
      phone: '9876600010',
      experienceYears: 8,
      licenseNumber: 'PB03-2018-SECRET',
      skilledCatalogueIds: [tractorItem!._id, rotavatorItem!._id],
      status: 'ACTIVE',
      blockedDates: [{ date: otherDate, reason: 'Scheduled maintenance off' }],
    });

    // Harvester-only operator for day listing or skill mismatch check
    const tractorOnlyInactiveOp = await MachineryOperator.create({
      providerId: provider._id,
      fullName: 'Inactive Driver',
      phone: '9876600011',
      experienceYears: 4,
      skilledCatalogueIds: [tractorItem!._id],
      status: 'INACTIVE',
    });

    const otherProviderOp = await MachineryOperator.create({
      providerId: otherProvider._id,
      fullName: 'Foreign Provider Driver',
      phone: '9876600012',
      experienceYears: 5,
      skilledCatalogueIds: [tractorItem!._id],
      status: 'ACTIVE',
    });

    return {
      providerToken: signToken(providerOwner),
      farmer1Token: signToken(farmer1),
      farmer2Token: signToken(farmer2),
      otherProviderToken: signToken(otherProviderUser),
      adminToken: signToken(adminUser),
      provider,
      hourListing,
      acreListing,
      dayListing,
      activeOperator,
      tractorOnlyInactiveOp,
      otherProviderOp,
      serviceDate,
      otherDate,
    };
  }

  it('computes HOUR, DAY, and ACRE estimates/slots accurately, preserves immutable price snapshots, and rejects concurrent overlapping machine bookings with 409', async () => {
    const fx = await setupMarketplaceFixture();

    // 1. ACRE pricing & slot rule: Math.max(2, Math.ceil(acres * hoursPerAcre))
    // 1 acre * 1.5 = 1.5 -> ceil 2 -> max(2, 2) = 2h
    const estAcre1 = await request(app).post('/api/v1/yantra/bookings/estimate').send({
      listingId: String(fx.acreListing._id),
      serviceDate: fx.serviceDate,
      startHour: 8,
      requestedUnits: 1,
    });
    expect(estAcre1.status).toBe(200);
    expect(estAcre1.body.data.durationHours).toBe(2);
    expect(estAcre1.body.data.slotHours).toEqual([8, 9]);
    expect(estAcre1.body.data.priceSnapshot.baseRentalInr).toBe(1200);
    expect(estAcre1.body.data.priceSnapshot.totalEstimatedInr).toBe(1500);
    expect(estAcre1.body.data.priceSnapshot.settlementMode).toBe('OFFLINE_DIRECT');

    // 3 acres * 1.5 = 4.5 -> ceil 5 -> max(2, 5) = 5h
    const estAcre3 = await request(app).post('/api/v1/yantra/bookings/estimate').send({
      listingId: String(fx.acreListing._id),
      serviceDate: fx.serviceDate,
      startHour: 7,
      requestedUnits: 3,
    });
    expect(estAcre3.status).toBe(200);
    expect(estAcre3.body.data.durationHours).toBe(5);
    expect(estAcre3.body.data.slotHours).toEqual([7, 8, 9, 10, 11]);
    expect(estAcre3.body.data.priceSnapshot.totalEstimatedInr).toBe(3900);

    // 2. DAY pricing locks full 24h day [0..23]
    const estDay = await request(app).post('/api/v1/yantra/bookings/estimate').send({
      listingId: String(fx.dayListing._id),
      serviceDate: fx.serviceDate,
      requestedUnits: 1,
    });
    expect(estDay.status).toBe(200);
    expect(estDay.body.data.durationHours).toBe(24);
    expect(estDay.body.data.slotHours).toHaveLength(24);
    expect(estDay.body.data.priceSnapshot.totalEstimatedInr).toBe(9500);

    // Reject client price/status spoofing & past date
    const { dateIst: todayIst } = getCurrentIstDateAndHour();
    const pastEstimate = await request(app).post('/api/v1/yantra/bookings/estimate').send({
      listingId: String(fx.hourListing._id),
      serviceDate: todayIst,
      startHour: 10,
      requestedUnits: 2,
    });
    expect(pastEstimate.status).toBe(400);

    const spoofBooking = await request(app)
      .post('/api/v1/yantra/bookings')
      .set('Authorization', `Bearer ${fx.farmer1Token}`)
      .send({
        listingId: String(fx.hourListing._id),
        serviceDate: fx.serviceDate,
        startHour: 10,
        requestedUnits: 2,
        status: 'ACCEPTED',
        farmLocation: {
          state: 'Punjab',
          district: 'Bathinda',
          pinCode: '151001',
        },
      });
    expect(spoofBooking.status).toBe(400);

    // Provider cannot book their own listing
    const selfBook = await request(app)
      .post('/api/v1/yantra/bookings')
      .set('Authorization', `Bearer ${fx.providerToken}`)
      .send({
        listingId: String(fx.hourListing._id),
        serviceDate: fx.serviceDate,
        startHour: 10,
        requestedUnits: 2,
        farmLocation: {
          state: 'Punjab',
          district: 'Bathinda',
          pinCode: '151001',
        },
      });
    expect(selfBook.status).toBe(403);

    // 3. Genuine concurrent booking collision using Promise.all (overlapping hours [10,11,12] vs [11,12,13])
    const [res1, res2] = await Promise.all([
      request(app)
        .post('/api/v1/yantra/bookings')
        .set('Authorization', `Bearer ${fx.farmer1Token}`)
        .send({
          listingId: String(fx.hourListing._id),
          serviceDate: fx.serviceDate,
          startHour: 10,
          requestedUnits: 3,
          farmLocation: {
            state: 'Punjab',
            district: 'Bathinda',
            tehsil: 'Bathinda',
            pinCode: '151001',
          },
        }),
      request(app)
        .post('/api/v1/yantra/bookings')
        .set('Authorization', `Bearer ${fx.farmer2Token}`)
        .send({
          listingId: String(fx.hourListing._id),
          serviceDate: fx.serviceDate,
          startHour: 11,
          requestedUnits: 3,
          farmLocation: {
            state: 'Punjab',
            district: 'Bathinda',
            tehsil: 'Bathinda',
            pinCode: '151001',
          },
        }),
    ]);

    const statuses = [res1.status, res2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const winner = res1.status === 201 ? res1 : res2;
    const winningBookingId = String(winner.body.data._id);
    const winningTotal = winner.body.data.priceSnapshot.totalEstimatedInr;
    expect(winningTotal).toBe(700 * 3 + 200 + 150 + 50); // 2500

    // Verify ZERO orphaned locks exist for the losing request
    const allMachineLocks = await BookingSlotLock.find({
      resourceType: 'MACHINE',
      resourceId: fx.hourListing._id,
      serviceDate: fx.serviceDate,
    }).lean();
    expect(allMachineLocks).toHaveLength(3);
    expect(allMachineLocks.every((l) => String(l.bookingId) === winningBookingId)).toBe(true);

    // Availability endpoint reflects locked hours cleanly regardless of which concurrent caller won
    const availRes = await request(app).get(
      `/api/v1/yantra/listings/${fx.hourListing._id}/availability?date=${fx.serviceDate}`
    );
    expect(availRes.status).toBe(200);
    const winningEdgeHour = res1.status === 201 ? 10 : 13;
    expect(availRes.body.data.availableHours).not.toContain(winningEdgeHour);
    expect(availRes.body.data.availableHours).not.toContain(11);
    expect(availRes.body.data.availableHours).not.toContain(12);
    expect(availRes.body.data.availableHours).toContain(14);

    // 4. Immutable price snapshot check: provider increases listing price later -> existing booking price remains fixed
    await MachineryListing.updateOne(
      { _id: fx.hourListing._id },
      { $set: { 'pricing.rateInr': 1500 } }
    );
    const winnerToken = res1.status === 201 ? fx.farmer1Token : fx.farmer2Token;
    const refetchedBooking = await request(app)
      .get(`/api/v1/yantra/bookings/${winningBookingId}`)
      .set('Authorization', `Bearer ${winnerToken}`);
    expect(refetchedBooking.status).toBe(200);
    expect(refetchedBooking.body.data.priceSnapshot.unitRateInr).toBe(700);
    expect(refetchedBooking.body.data.priceSnapshot.totalEstimatedInr).toBe(2500);
  });

  it('enforces mandatory operator checks, concurrent operator acceptance conflict (409), valid lifecycle transitions, cancellation rules, and lock release', async () => {
    const fx = await setupMarketplaceFixture();

    // Farmer 1 books hourListing for [9, 10] on serviceDate
    const b1Res = await request(app)
      .post('/api/v1/yantra/bookings')
      .set('Authorization', `Bearer ${fx.farmer1Token}`)
      .send({
        listingId: String(fx.hourListing._id),
        serviceDate: fx.serviceDate,
        startHour: 9,
        requestedUnits: 2,
        farmLocation: { state: 'Punjab', district: 'Bathinda', pinCode: '151001' },
      });
    expect(b1Res.status).toBe(201);
    const b1Id = String(b1Res.body.data._id);

    // Farmer 2 books acreListing (different machine, same provider) overlapping [10, 11] on serviceDate
    const b2Res = await request(app)
      .post('/api/v1/yantra/bookings')
      .set('Authorization', `Bearer ${fx.farmer2Token}`)
      .send({
        listingId: String(fx.acreListing._id),
        serviceDate: fx.serviceDate,
        startHour: 10,
        requestedUnits: 1,
        farmLocation: { state: 'Punjab', district: 'Bathinda', pinCode: '151001' },
      });
    expect(b2Res.status).toBe(201);
    const b2Id = String(b2Res.body.data._id);

    // Cross-farmer/cross-provider isolation: farmer2 and otherProvider cannot view b1
    const unauthView = await request(app)
      .get(`/api/v1/yantra/bookings/${b1Id}`)
      .set('Authorization', `Bearer ${fx.farmer2Token}`);
    expect(unauthView.status).toBe(403);

    const otherProvAccept = await request(app)
      .patch(`/api/v1/yantra/provider/bookings/${b1Id}/accept`)
      .set('Authorization', `Bearer ${fx.otherProviderToken}`)
      .send({ operatorId: String(fx.otherProviderOp._id) });
    expect(otherProvAccept.status).toBe(403);

    // Provider incoming queue returns pricing breakdown
    const incomingRes = await request(app)
      .get('/api/v1/yantra/provider/bookings?status=PENDING')
      .set('Authorization', `Bearer ${fx.providerToken}`);
    expect(incomingRes.status).toBe(200);
    expect(incomingRes.body.data.bookings).toHaveLength(2);
    expect(incomingRes.body.data.bookings[0].priceSnapshot.totalEstimatedInr).toBeGreaterThan(0);

    // Invalid state transition blocked: cannot complete a PENDING booking
    const invalidComplete = await request(app)
      .patch(`/api/v1/yantra/provider/bookings/${b1Id}/complete`)
      .set('Authorization', `Bearer ${fx.providerToken}`)
      .send({});
    expect(invalidComplete.status).toBe(409);

    // Mandatory operator validations on accept:
    // a) Missing operatorId -> 400
    const noOpAccept = await request(app)
      .patch(`/api/v1/yantra/provider/bookings/${b1Id}/accept`)
      .set('Authorization', `Bearer ${fx.providerToken}`)
      .send({});
    expect(noOpAccept.status).toBe(400);

    // b) Another provider's operator -> 403
    const foreignOpAccept = await request(app)
      .patch(`/api/v1/yantra/provider/bookings/${b1Id}/accept`)
      .set('Authorization', `Bearer ${fx.providerToken}`)
      .send({ operatorId: String(fx.otherProviderOp._id) });
    expect(foreignOpAccept.status).toBe(403);

    // c) Inactive operator -> 400
    const inactiveOpAccept = await request(app)
      .patch(`/api/v1/yantra/provider/bookings/${b1Id}/accept`)
      .set('Authorization', `Bearer ${fx.providerToken}`)
      .send({ operatorId: String(fx.tractorOnlyInactiveOp._id) });
    expect(inactiveOpAccept.status).toBe(400);

    // d) Operator lacking required machinery skill (dayListing = COMBINE_HARVESTER) -> 400
    const bDayRes = await request(app)
      .post('/api/v1/yantra/bookings')
      .set('Authorization', `Bearer ${fx.farmer1Token}`)
      .send({
        listingId: String(fx.dayListing._id),
        serviceDate: fx.otherDate,
        requestedUnits: 1,
        farmLocation: { state: 'Punjab', district: 'Bathinda', pinCode: '151001' },
      });
    expect(bDayRes.status).toBe(201);
    const badSkillAccept = await request(app)
      .patch(`/api/v1/yantra/provider/bookings/${bDayRes.body.data._id}/accept`)
      .set('Authorization', `Bearer ${fx.providerToken}`)
      .send({ operatorId: String(fx.activeOperator._id) });
    expect(badSkillAccept.status).toBe(400);

    // Reject bDayRes cleanly and confirm all 24 day locks are released
    const rejectDay = await request(app)
      .patch(`/api/v1/yantra/provider/bookings/${bDayRes.body.data._id}/reject`)
      .set('Authorization', `Bearer ${fx.providerToken}`)
      .send({ reason: 'No harvester operator available for this date.' });
    expect(rejectDay.status).toBe(200);
    expect(rejectDay.body.data.status).toBe('REJECTED');
    expect(
      await BookingSlotLock.countDocuments({ bookingId: bDayRes.body.data._id })
    ).toBe(0);

    // e) Blocked date check on activeOperator (`fx.otherDate` is in blockedDates)
    const bBlockedDateRes = await request(app)
      .post('/api/v1/yantra/bookings')
      .set('Authorization', `Bearer ${fx.farmer1Token}`)
      .send({
        listingId: String(fx.hourListing._id),
        serviceDate: fx.otherDate,
        startHour: 8,
        requestedUnits: 2,
        farmLocation: { state: 'Punjab', district: 'Bathinda', pinCode: '151001' },
      });
    expect(bBlockedDateRes.status).toBe(201);
    const blockedOpAccept = await request(app)
      .patch(`/api/v1/yantra/provider/bookings/${bBlockedDateRes.body.data._id}/accept`)
      .set('Authorization', `Bearer ${fx.providerToken}`)
      .send({ operatorId: String(fx.activeOperator._id) });
    expect(blockedOpAccept.status).toBe(400);

    // Concurrency test: provider attempts to assign activeOperator to BOTH overlapping bookings (b1 [9,10] & b2 [10,11]) simultaneously!
    const [acc1, acc2] = await Promise.all([
      request(app)
        .patch(`/api/v1/yantra/provider/bookings/${b1Id}/accept`)
        .set('Authorization', `Bearer ${fx.providerToken}`)
        .send({ operatorId: String(fx.activeOperator._id) }),
      request(app)
        .patch(`/api/v1/yantra/provider/bookings/${b2Id}/accept`)
        .set('Authorization', `Bearer ${fx.providerToken}`)
        .send({ operatorId: String(fx.activeOperator._id) }),
    ]);

    expect([acc1.status, acc2.status].sort((a, b) => a - b)).toEqual([200, 409]);

    const acceptedId = acc1.status === 200 ? b1Id : b2Id;
    const rejectedConflictId = acc1.status === 409 ? b1Id : b2Id;
    const acceptedFarmerToken = acc1.status === 200 ? fx.farmer1Token : fx.farmer2Token;
    const conflictWinnerData = acc1.status === 200 ? acc1.body.data : acc2.body.data;

    // License number stays private in populated operator response
    expect(conflictWinnerData.operatorId.licenseNumber).toBeUndefined();

    // Conflict loser stayed PENDING cleanly with zero orphaned OPERATOR locks
    const pendingLoser = await MachineryBooking.findById(rejectedConflictId).lean();
    expect(pendingLoser?.status).toBe('PENDING');
    expect(
      await BookingSlotLock.countDocuments({
        bookingId: rejectedConflictId,
        resourceType: 'OPERATOR',
      })
    ).toBe(0);

    // Operator cannot be marked ON_LEAVE/INACTIVE or date-blocked while holding CONFIRMED booking
    const opLeaveConflict = await request(app)
      .patch(`/api/v1/yantra/operators/${fx.activeOperator._id}/availability`)
      .set('Authorization', `Bearer ${fx.providerToken}`)
      .send({ status: 'ON_LEAVE' });
    expect(opLeaveConflict.status).toBe(409);

    // Farmer cancels pendingLoser -> releases its MACHINE locks
    const cancelPendingToken = acc1.status === 409 ? fx.farmer1Token : fx.farmer2Token;
    const cancelLoser = await request(app)
      .patch(`/api/v1/yantra/bookings/${rejectedConflictId}/cancel`)
      .set('Authorization', `Bearer ${cancelPendingToken}`)
      .send({ reason: 'Changed plan' });
    expect(cancelLoser.status).toBe(200);
    expect(cancelLoser.body.data.status).toBe('CANCELLED');
    expect(await BookingSlotLock.countDocuments({ bookingId: rejectedConflictId })).toBe(0);

    // Start & complete accepted booking (ACCEPTED -> IN_PROGRESS -> COMPLETED)
    const startRes = await request(app)
      .patch(`/api/v1/yantra/provider/bookings/${acceptedId}/start`)
      .set('Authorization', `Bearer ${fx.providerToken}`)
      .send({});
    expect(startRes.status).toBe(200);
    expect(startRes.body.data.status).toBe('IN_PROGRESS');

    // Farmer cannot cancel once IN_PROGRESS (409)
    const cancelInProg = await request(app)
      .patch(`/api/v1/yantra/bookings/${acceptedId}/cancel`)
      .set('Authorization', `Bearer ${acceptedFarmerToken}`)
      .send({ reason: 'Late cancel attempt' });
    expect(cancelInProg.status).toBe(409);

    const completeRes = await request(app)
      .patch(`/api/v1/yantra/provider/bookings/${acceptedId}/complete`)
      .set('Authorization', `Bearer ${fx.providerToken}`)
      .send({ completionNote: 'Field work finished cleanly.' });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.status).toBe('COMPLETED');
    expect(completeRes.body.data.statusHistory.map((h: any) => h.toStatus)).toEqual([
      'PENDING',
      'ACCEPTED',
      'IN_PROGRESS',
      'COMPLETED',
    ]);

    // Terminal state COMPLETED cannot be cancelled
    const cancelCompleted = await request(app)
      .patch(`/api/v1/yantra/bookings/${acceptedId}/cancel`)
      .set('Authorization', `Bearer ${fx.adminToken}`)
      .send({ reason: 'Too late' });
    expect(cancelCompleted.status).toBe(409);

    // Verify farmer can track own bookings & admin can list bookings
    const myBookings = await request(app)
      .get('/api/v1/yantra/bookings/my')
      .set('Authorization', `Bearer ${acceptedFarmerToken}`);
    expect(myBookings.status).toBe(200);
    expect(myBookings.body.data.bookings.length).toBeGreaterThanOrEqual(1);

    const adminBookings = await request(app)
      .get('/api/v1/yantra/admin/bookings?status=COMPLETED')
      .set('Authorization', `Bearer ${fx.adminToken}`);
    expect(adminBookings.status).toBe(200);
    expect(adminBookings.body.data.bookings).toHaveLength(1);
  });

  it('enforces ACCEPTED cancellation window (IST), releases both MACHINE and OPERATOR locks on ACCEPTED cancellation, and auto-expires elapsed PENDING holds', async () => {
    const fx = await setupMarketplaceFixture();

    // 1. Create booking, accept with operator, then farmer cancels before scheduled IST service date -> releases MACHINE + OPERATOR locks
    const bookRes = await request(app)
      .post('/api/v1/yantra/bookings')
      .set('Authorization', `Bearer ${fx.farmer1Token}`)
      .send({
        listingId: String(fx.hourListing._id),
        serviceDate: fx.serviceDate,
        startHour: 14,
        requestedUnits: 2,
        farmLocation: { state: 'Punjab', district: 'Bathinda', pinCode: '151001' },
      });
    expect(bookRes.status).toBe(201);
    const bId = String(bookRes.body.data._id);

    const accRes = await request(app)
      .patch(`/api/v1/yantra/provider/bookings/${bId}/accept`)
      .set('Authorization', `Bearer ${fx.providerToken}`)
      .send({ operatorId: String(fx.activeOperator._id) });
    expect(accRes.status).toBe(200);
    expect(await BookingSlotLock.countDocuments({ bookingId: bId })).toBe(4); // 2 MACHINE + 2 OPERATOR

    // Farmer cancels ACCEPTED booking before scheduled start time
    const farmerCancel = await request(app)
      .patch(`/api/v1/yantra/bookings/${bId}/cancel`)
      .set('Authorization', `Bearer ${fx.farmer1Token}`)
      .send({ reason: 'Rain expected on farm' });
    expect(farmerCancel.status).toBe(200);
    expect(farmerCancel.body.data.status).toBe('CANCELLED');
    expect(farmerCancel.body.data.cancelledBy).toBe('farmer');
    expect(await BookingSlotLock.countDocuments({ bookingId: bId })).toBe(0);

    // Same slots are now free for farmer2 to book immediately
    const rebookRes = await request(app)
      .post('/api/v1/yantra/bookings')
      .set('Authorization', `Bearer ${fx.farmer2Token}`)
      .send({
        listingId: String(fx.hourListing._id),
        serviceDate: fx.serviceDate,
        startHour: 14,
        requestedUnits: 2,
        farmLocation: { state: 'Punjab', district: 'Bathinda', pinCode: '151001' },
      });
    expect(rebookRes.status).toBe(201);

    // 2. Simulate an ACCEPTED booking whose IST scheduled start time has already arrived -> farmer cancel blocked (409), admin cancel with reason allowed
    const rebookId = String(rebookRes.body.data._id);
    await request(app)
      .patch(`/api/v1/yantra/provider/bookings/${rebookId}/accept`)
      .set('Authorization', `Bearer ${fx.providerToken}`)
      .send({ operatorId: String(fx.activeOperator._id) });

    const { dateIst: todayIst } = getCurrentIstDateAndHour();
    await MachineryBooking.updateOne(
      { _id: rebookId },
      { $set: { serviceDate: todayIst, startHour: 0, endHour: 2 } }
    );

    const lateFarmerCancel = await request(app)
      .patch(`/api/v1/yantra/bookings/${rebookId}/cancel`)
      .set('Authorization', `Bearer ${fx.farmer2Token}`)
      .send({ reason: 'Too late' });
    expect(lateFarmerCancel.status).toBe(409);

    const adminForceCancel = await request(app)
      .patch(`/api/v1/yantra/bookings/${rebookId}/cancel`)
      .set('Authorization', `Bearer ${fx.adminToken}`)
      .send({ reason: 'Emergency field closure approved by support.' });
    expect(adminForceCancel.status).toBe(200);
    expect(adminForceCancel.body.data.cancelledBy).toBe('admin');

    // 3. Expired PENDING booking auto-transitions to EXPIRED and frees slots
    const staleBook = await request(app)
      .post('/api/v1/yantra/bookings')
      .set('Authorization', `Bearer ${fx.farmer1Token}`)
      .send({
        listingId: String(fx.hourListing._id),
        serviceDate: fx.serviceDate,
        startHour: 6,
        requestedUnits: 2,
        farmLocation: { state: 'Punjab', district: 'Bathinda', pinCode: '151001' },
      });
    expect(staleBook.status).toBe(201);
    const staleId = String(staleBook.body.data._id);

    // Force hold expiration in DB
    await MachineryBooking.updateOne(
      { _id: staleId },
      { $set: { expiresAt: new Date(Date.now() - 60_000) } }
    );

    // Availability endpoint triggers expireStalePendingBookings() automatically and frees hours [6, 7]
    const availAfterExp = await request(app).get(
      `/api/v1/yantra/listings/${fx.hourListing._id}/availability?date=${fx.serviceDate}`
    );
    expect(availAfterExp.status).toBe(200);
    expect(availAfterExp.body.data.availableHours).toContain(6);
    expect(availAfterExp.body.data.availableHours).toContain(7);

    const expiredDoc = await MachineryBooking.findById(staleId).lean();
    expect(expiredDoc?.status).toBe('EXPIRED');
  });

  it('recovers interrupted terminal-booking lock cleanup across both MACHINE and OPERATOR locks idempotently while preserving active PENDING and ACCEPTED bookings', async () => {
    const fx = await setupMarketplaceFixture();

    // 1. Booking A (ACCEPTED -> holds 2 MACHINE + 2 OPERATOR locks, will suffer crash mid-cancel)
    const bAccCancelRes = await request(app)
      .post('/api/v1/yantra/bookings')
      .set('Authorization', `Bearer ${fx.farmer1Token}`)
      .send({
        listingId: String(fx.hourListing._id),
        serviceDate: fx.serviceDate,
        startHour: 6,
        requestedUnits: 2,
        farmLocation: { state: 'Punjab', district: 'Bathinda', pinCode: '151001' },
      });
    expect(bAccCancelRes.status).toBe(201);
    const bAccCancelId = String(bAccCancelRes.body.data._id);

    const accCancelAccept = await request(app)
      .patch(`/api/v1/yantra/provider/bookings/${bAccCancelId}/accept`)
      .set('Authorization', `Bearer ${fx.providerToken}`)
      .send({ operatorId: String(fx.activeOperator._id) });
    expect(accCancelAccept.status).toBe(200);

    // 2. Booking B (PENDING -> forced expired, will suffer crash during expiry cleanup)
    const bExpRes = await request(app)
      .post('/api/v1/yantra/bookings')
      .set('Authorization', `Bearer ${fx.farmer2Token}`)
      .send({
        listingId: String(fx.hourListing._id),
        serviceDate: fx.serviceDate,
        startHour: 9,
        requestedUnits: 2,
        farmLocation: { state: 'Punjab', district: 'Bathinda', pinCode: '151001' },
      });
    expect(bExpRes.status).toBe(201);
    const bExpId = String(bExpRes.body.data._id);

    // 3. Active PENDING booking (must retain all MACHINE locks)
    const bActivePendRes = await request(app)
      .post('/api/v1/yantra/bookings')
      .set('Authorization', `Bearer ${fx.farmer1Token}`)
      .send({
        listingId: String(fx.hourListing._id),
        serviceDate: fx.serviceDate,
        startHour: 14,
        requestedUnits: 2,
        farmLocation: { state: 'Punjab', district: 'Bathinda', pinCode: '151001' },
      });
    expect(bActivePendRes.status).toBe(201);
    const bActivePendId = String(bActivePendRes.body.data._id);

    // 4. Active ACCEPTED booking on acreListing (must retain all MACHINE + OPERATOR locks)
    const bActiveAccRes = await request(app)
      .post('/api/v1/yantra/bookings')
      .set('Authorization', `Bearer ${fx.farmer2Token}`)
      .send({
        listingId: String(fx.acreListing._id),
        serviceDate: fx.serviceDate,
        startHour: 18,
        requestedUnits: 1,
        farmLocation: { state: 'Punjab', district: 'Bathinda', pinCode: '151001' },
      });
    expect(bActiveAccRes.status).toBe(201);
    const bActiveAccId = String(bActiveAccRes.body.data._id);

    const activeAccOk = await request(app)
      .patch(`/api/v1/yantra/provider/bookings/${bActiveAccId}/accept`)
      .set('Authorization', `Bearer ${fx.providerToken}`)
      .send({ operatorId: String(fx.activeOperator._id) });
    expect(activeAccOk.status).toBe(200);

    // 1) Simulate interruption during ACCEPTED booking cancellation AFTER status transitions to CANCELLED
    const delSpy1 = vi
      .spyOn(BookingSlotLock, 'deleteMany')
      .mockRejectedValueOnce(new Error('Simulated crash after CANCELLED update'));
    const crashedCancelRes = await request(app)
      .patch(`/api/v1/yantra/bookings/${bAccCancelId}/cancel`)
      .set('Authorization', `Bearer ${fx.farmer1Token}`)
      .send({ reason: 'Network outage simulation' });
    expect(crashedCancelRes.status).toBe(500);
    delSpy1.mockRestore();

    const cancelledAfterCrash = await MachineryBooking.findById(bAccCancelId).lean();
    expect(cancelledAfterCrash?.status).toBe('CANCELLED');
    // Both MACHINE (2) and OPERATOR (2) locks were orphaned by the simulated interruption
    expect(
      await BookingSlotLock.countDocuments({ bookingId: bAccCancelId, resourceType: 'MACHINE' })
    ).toBe(2);
    expect(
      await BookingSlotLock.countDocuments({ bookingId: bAccCancelId, resourceType: 'OPERATOR' })
    ).toBe(2);

    // 2) Force Booking B expiry and simulate interruption during expireStalePendingBookings AFTER status -> EXPIRED
    await MachineryBooking.updateOne(
      { _id: bExpId },
      { $set: { expiresAt: new Date(Date.now() - 60_000) } }
    );

    const delSpy2 = vi
      .spyOn(BookingSlotLock, 'deleteMany')
      .mockRejectedValueOnce(new Error('Simulated crash after EXPIRED update'));
    await expect(expireStalePendingBookings()).rejects.toThrow('Simulated crash after EXPIRED update');
    delSpy2.mockRestore();

    const expAfterCrash = await MachineryBooking.findById(bExpId).lean();
    expect(expAfterCrash?.status).toBe('EXPIRED');
    expect(await BookingSlotLock.countDocuments({ bookingId: bExpId })).toBe(2);

    // Run recovery cleanup
    const recoveryRun1 = await cleanupOrphanedExpiredLocks();
    expect(recoveryRun1.releasedLocks).toBe(6); // 2 expired MACHINE + 2 cancelled MACHINE + 2 cancelled OPERATOR
    expect(await BookingSlotLock.countDocuments({ bookingId: bExpId })).toBe(0);
    expect(await BookingSlotLock.countDocuments({ bookingId: bAccCancelId })).toBe(0);

    // Verify active PENDING (MACHINE) and active ACCEPTED (MACHINE + OPERATOR) bookings retain all locks
    expect(
      await BookingSlotLock.countDocuments({ bookingId: bActivePendId, resourceType: 'MACHINE' })
    ).toBe(2);
    expect(
      await BookingSlotLock.countDocuments({ bookingId: bActiveAccId, resourceType: 'MACHINE' })
    ).toBe(2);
    expect(
      await BookingSlotLock.countDocuments({ bookingId: bActiveAccId, resourceType: 'OPERATOR' })
    ).toBe(2);

    // Run cleanup a second time to verify strict idempotency
    const recoveryRun2 = await cleanupOrphanedExpiredLocks();
    expect(recoveryRun2.recoveredBookingIds).toEqual([]);
    expect(recoveryRun2.releasedLocks).toBe(0);
    const sweepRun2 = await expireStalePendingBookings();
    expect(sweepRun2).toBe(0);

    expect(await BookingSlotLock.countDocuments({ bookingId: bActivePendId })).toBe(2);
    expect(await BookingSlotLock.countDocuments({ bookingId: bActiveAccId })).toBe(4);
  });

  it('enforces operator-aware availability in getListingAvailabilityForDate across unavailable, on-leave, missing-skill, multi-operator, and post-booking busy states', async () => {
    const fx = await setupMarketplaceFixture();

    // 1. Machine free, no eligible operator (dayListing requires COMBINE_HARVESTER)
    const noOpAvail = await request(app).get(
      `/api/v1/yantra/listings/${fx.dayListing._id}/availability?date=${fx.serviceDate}`
    );
    expect(noOpAvail.status).toBe(200);
    expect(noOpAvail.body.data.occupiedHours).toEqual([]);
    expect(noOpAvail.body.data.hasEligibleOperatorOnDate).toBe(false);
    expect(noOpAvail.body.data.availableHours).toEqual([]);
    expect(noOpAvail.body.data.isFullDayBooked).toBe(true);
    expect(noOpAvail.body.data.hourlySlots[10].machineAvailable).toBe(true);
    expect(noOpAvail.body.data.hourlySlots[10].operatorAvailable).toBe(false);
    expect(noOpAvail.body.data.hourlySlots[10].unavailableReason).toBe('NO_ELIGIBLE_OPERATOR');

    // 2. Machine free, only operator is INACTIVE (unavailable)
    const harvesterItem = await MachineryCatalogueItem.findOne({ code: 'COMBINE_HARVESTER' });
    const harvesterOp = await MachineryOperator.create({
      providerId: fx.provider._id,
      fullName: 'Harvester Driver',
      phone: '9876600055',
      experienceYears: 6,
      skilledCatalogueIds: [harvesterItem!._id],
      status: 'INACTIVE',
    });

    const inactiveOpAvail = await request(app).get(
      `/api/v1/yantra/listings/${fx.dayListing._id}/availability?date=${fx.serviceDate}`
    );
    expect(inactiveOpAvail.status).toBe(200);
    expect(inactiveOpAvail.body.data.availableHours).toEqual([]);
    expect(inactiveOpAvail.body.data.hourlySlots[10].unavailableReason).toBe(
      'OPERATOR_UNAVAILABLE_OR_ON_LEAVE'
    );

    // 3. Machine free, operator is ON_LEAVE & date-blocked check
    await MachineryOperator.updateOne({ _id: harvesterOp._id }, { $set: { status: 'ON_LEAVE' } });
    const onLeaveAvail = await request(app).get(
      `/api/v1/yantra/listings/${fx.dayListing._id}/availability?date=${fx.serviceDate}`
    );
    expect(onLeaveAvail.status).toBe(200);
    expect(onLeaveAvail.body.data.availableHours).toEqual([]);
    expect(onLeaveAvail.body.data.hourlySlots[10].unavailableReason).toBe(
      'OPERATOR_UNAVAILABLE_OR_ON_LEAVE'
    );

    // Blocked date check on hourListing (`fx.otherDate` is in activeOperator.blockedDates)
    const blockedDateAvail = await request(app).get(
      `/api/v1/yantra/listings/${fx.hourListing._id}/availability?date=${fx.otherDate}`
    );
    expect(blockedDateAvail.status).toBe(200);
    expect(blockedDateAvail.body.data.availableHours).toEqual([]);
    expect(blockedDateAvail.body.data.hourlySlots[10].unavailableReason).toBe(
      'OPERATOR_BLOCKED_ON_DATE'
    );

    // 4. Machine free, at least one eligible operator available
    const validAvail = await request(app).get(
      `/api/v1/yantra/listings/${fx.hourListing._id}/availability?date=${fx.serviceDate}`
    );
    expect(validAvail.status).toBe(200);
    expect(validAvail.body.data.hasEligibleOperatorOnDate).toBe(true);
    expect(validAvail.body.data.eligibleOperatorsCount).toBe(1);
    expect(validAvail.body.data.availableHours).toHaveLength(24);
    expect(validAvail.body.data.isFullDayAvailable).toBe(true);

    // 5. Operator becomes unavailable for [10, 11] after an existing ACCEPTED booking on ANOTHER listing (`acreListing`)
    const otherListingBook = await request(app)
      .post('/api/v1/yantra/bookings')
      .set('Authorization', `Bearer ${fx.farmer1Token}`)
      .send({
        listingId: String(fx.acreListing._id),
        serviceDate: fx.serviceDate,
        startHour: 10,
        requestedUnits: 1, // locks 2 hours: [10, 11]
        farmLocation: { state: 'Punjab', district: 'Bathinda', pinCode: '151001' },
      });
    expect(otherListingBook.status).toBe(201);

    const acceptOther = await request(app)
      .patch(`/api/v1/yantra/provider/bookings/${otherListingBook.body.data._id}/accept`)
      .set('Authorization', `Bearer ${fx.providerToken}`)
      .send({ operatorId: String(fx.activeOperator._id) });
    expect(acceptOther.status).toBe(200);

    // Now hourListing has ZERO machine locks yet activeOperator is busy on hours 10 & 11
    const afterOpBooked = await request(app).get(
      `/api/v1/yantra/listings/${fx.hourListing._id}/availability?date=${fx.serviceDate}`
    );
    expect(afterOpBooked.status).toBe(200);
    expect(afterOpBooked.body.data.occupiedHours).toEqual([]);
    expect(afterOpBooked.body.data.operatorUnavailableHours).toEqual([10, 11]);
    expect(afterOpBooked.body.data.availableHours).not.toContain(10);
    expect(afterOpBooked.body.data.availableHours).not.toContain(11);
    expect(afterOpBooked.body.data.availableHours).toContain(9);
    expect(afterOpBooked.body.data.availableHours).toContain(12);
    expect(afterOpBooked.body.data.hourlySlots[10].machineAvailable).toBe(true);
    expect(afterOpBooked.body.data.hourlySlots[10].operatorAvailable).toBe(false);
    expect(afterOpBooked.body.data.hourlySlots[10].available).toBe(false);
    expect(afterOpBooked.body.data.hourlySlots[10].unavailableReason).toBe('OPERATOR_BUSY');

    // Adding a second free eligible operator restores service availability on [10, 11]
    const tractorItem = await MachineryCatalogueItem.findOne({ code: 'STANDARD_TRACTOR' });
    await MachineryOperator.create({
      providerId: fx.provider._id,
      fullName: 'Backup Tractor Operator',
      phone: '9876600066',
      experienceYears: 5,
      skilledCatalogueIds: [tractorItem!._id],
      status: 'ACTIVE',
    });

    const withSecondOp = await request(app).get(
      `/api/v1/yantra/listings/${fx.hourListing._id}/availability?date=${fx.serviceDate}`
    );
    expect(withSecondOp.status).toBe(200);
    expect(withSecondOp.body.data.eligibleOperatorsCount).toBe(2);
    expect(withSecondOp.body.data.availableHours).toHaveLength(24);
    expect(withSecondOp.body.data.availableHours).toContain(10);
    expect(withSecondOp.body.data.availableHours).toContain(11);

    // Suspended provider hides availability cleanly (404)
    await MachineryProvider.updateOne(
      { _id: fx.provider._id },
      { $set: { verificationStatus: 'SUSPENDED' } }
    );
    const suspendedAvail = await request(app).get(
      `/api/v1/yantra/listings/${fx.hourListing._id}/availability?date=${fx.serviceDate}`
    );
    expect(suspendedAvail.status).toBe(404);
  });

  it('D1: releases MACHINE & OPERATOR locks upon COMPLETED transition, leaves other bookings intact, enables future operator leave, and recovers orphaned COMPLETED locks idempotently', async () => {
    const fx = await setupMarketplaceFixture();
    const farmLocation = {
      state: 'Punjab',
      district: 'Bathinda',
      tehsil: 'Bathinda',
      pinCode: '151001',
    };

    // Booking 1 (hours 8..10) & Booking 2 (hours 14..16)
    const create1 = await request(app)
      .post('/api/v1/yantra/bookings')
      .set('Authorization', `Bearer ${fx.farmer1Token}`)
      .send({
        listingId: String(fx.hourListing._id),
        serviceDate: fx.serviceDate,
        startHour: 8,
        requestedUnits: 2,
        farmLocation,
      });
    expect(create1.status).toBe(201);
    const b1Id = create1.body.data._id;

    const create2 = await request(app)
      .post('/api/v1/yantra/bookings')
      .set('Authorization', `Bearer ${fx.farmer2Token}`)
      .send({
        listingId: String(fx.hourListing._id),
        serviceDate: fx.serviceDate,
        startHour: 14,
        requestedUnits: 2,
        farmLocation,
      });
    expect(create2.status).toBe(201);
    const b2Id = create2.body.data._id;

    // Failed completion (PENDING -> COMPLETED invalid 409) must NOT prematurely release Booking 1's locks
    const failComplete = await request(app)
      .patch(`/api/v1/yantra/provider/bookings/${b1Id}/complete`)
      .set('Authorization', `Bearer ${fx.providerToken}`)
      .send({});
    expect(failComplete.status).toBe(409);
    const locksAfterFail = await BookingSlotLock.find({ bookingId: b1Id });
    expect(locksAfterFail).toHaveLength(2);

    // Accept Booking 1 -> holds 2 MACHINE + 2 OPERATOR locks
    const accept1 = await request(app)
      .patch(`/api/v1/yantra/provider/bookings/${b1Id}/accept`)
      .set('Authorization', `Bearer ${fx.providerToken}`)
      .send({ operatorId: String(fx.activeOperator._id) });
    expect(accept1.status).toBe(200);
    expect(await BookingSlotLock.countDocuments({ bookingId: b1Id })).toBe(4);
    expect(await BookingSlotLock.countDocuments({ bookingId: b2Id })).toBe(2);

    // Complete future-dated Booking 1 early -> must release ONLY Booking 1's locks (MACHINE + OPERATOR), leaving Booking 2 untouched
    const complete1 = await request(app)
      .patch(`/api/v1/yantra/provider/bookings/${b1Id}/complete`)
      .set('Authorization', `Bearer ${fx.providerToken}`)
      .send({ completionNote: 'Finished early safely.' });
    expect(complete1.status).toBe(200);
    expect(complete1.body.data.status).toBe('COMPLETED');
    expect(complete1.body.data.priceSnapshot.totalEstimatedInr).toBeGreaterThan(0);

    expect(await BookingSlotLock.countDocuments({ bookingId: b1Id })).toBe(0);
    expect(await BookingSlotLock.countDocuments({ bookingId: b2Id })).toBe(2);

    // Repeated completion attempt is rejected cleanly without corrupting other locks
    const repeatComplete = await request(app)
      .patch(`/api/v1/yantra/provider/bookings/${b1Id}/complete`)
      .set('Authorization', `Bearer ${fx.providerToken}`)
      .send({});
    expect(repeatComplete.status).toBe(409);
    expect(await BookingSlotLock.countDocuments({ bookingId: b2Id })).toBe(2);

    // Operator can now be marked ON_LEAVE and add a blocked date on serviceDate cleanly (no 409)
    const opBlock = await request(app)
      .patch(`/api/v1/yantra/operators/${fx.activeOperator._id}/availability`)
      .set('Authorization', `Bearer ${fx.providerToken}`)
      .send({ status: 'ON_LEAVE', addBlockedDates: [{ date: fx.serviceDate, reason: 'Post-job rest' }] });
    expect(opBlock.status).toBe(200);
    expect(opBlock.body.data.status).toBe('ON_LEAVE');

    // Simulate orphaned lock on COMPLETED booking (e.g. crash before deleteMany) -> cleanup recovers idempotently
    await BookingSlotLock.create({
      resourceType: 'OPERATOR',
      resourceId: fx.activeOperator._id,
      serviceDate: fx.serviceDate,
      slotHour: 8,
      bookingId: b1Id,
      lockState: 'CONFIRMED',
      expiresAt: null,
    });
    const recovery = await cleanupOrphanedExpiredLocks();
    expect(recovery.recoveredBookingIds).toContain(String(b1Id));
    expect(recovery.releasedLocks).toBe(1);
    expect(await BookingSlotLock.countDocuments({ bookingId: b2Id })).toBe(2);

    const repeatRecovery = await cleanupOrphanedExpiredLocks();
    expect(repeatRecovery.releasedLocks).toBe(0);
  });

  it('D2: suspended provider cannot start new business yet can fulfill/complete pre-suspension accepted bookings while post-suspension bookings are strictly blocked', async () => {
    const fx = await setupMarketplaceFixture();
    const farmLocation = {
      state: 'Punjab',
      district: 'Bathinda',
      tehsil: 'Bathinda',
      pinCode: '151001',
    };

    // 1. Create two pre-suspension bookings and accept one (`bAccepted`); keep another `PENDING` (`bPending`)
    const b1Res = await request(app)
      .post('/api/v1/yantra/bookings')
      .set('Authorization', `Bearer ${fx.farmer1Token}`)
      .send({
        listingId: String(fx.hourListing._id),
        serviceDate: fx.serviceDate,
        startHour: 8,
        requestedUnits: 2,
        farmLocation,
      });
    const bAcceptedId = b1Res.body.data._id;

    const b2Res = await request(app)
      .post('/api/v1/yantra/bookings')
      .set('Authorization', `Bearer ${fx.farmer2Token}`)
      .send({
        listingId: String(fx.hourListing._id),
        serviceDate: fx.serviceDate,
        startHour: 12,
        requestedUnits: 2,
        farmLocation,
      });
    const bPendingId = b2Res.body.data._id;

    // Third booking (`bInProgress`) accepted & started BEFORE suspension
    const b3Res = await request(app)
      .post('/api/v1/yantra/bookings')
      .set('Authorization', `Bearer ${fx.farmer1Token}`)
      .send({
        listingId: String(fx.hourListing._id),
        serviceDate: futureIstDate(5),
        startHour: 8,
        requestedUnits: 2,
        farmLocation,
      });
    const bInProgressId = b3Res.body.data._id;

    expect(
      (
        await request(app)
          .patch(`/api/v1/yantra/provider/bookings/${bAcceptedId}/accept`)
          .set('Authorization', `Bearer ${fx.providerToken}`)
          .send({ operatorId: String(fx.activeOperator._id) })
      ).status
    ).toBe(200);

    expect(
      (
        await request(app)
          .patch(`/api/v1/yantra/provider/bookings/${bInProgressId}/accept`)
          .set('Authorization', `Bearer ${fx.providerToken}`)
          .send({ operatorId: String(fx.activeOperator._id) })
      ).status
    ).toBe(200);
    expect(
      (
        await request(app)
          .patch(`/api/v1/yantra/provider/bookings/${bInProgressId}/start`)
          .set('Authorization', `Bearer ${fx.providerToken}`)
      ).status
    ).toBe(200);

    // Pause briefly so suspension timestamp is strictly after pre-suspension creation & acceptance
    await new Promise((r) => setTimeout(r, 20));

    // Admin suspends provider via real endpoint
    const suspRes = await request(app)
      .patch(`/api/v1/yantra/admin/providers/${fx.provider._id}/verify`)
      .set('Authorization', `Bearer ${fx.adminToken}`)
      .send({ verificationStatus: 'SUSPENDED', reason: 'Safety compliance review' });
    expect(suspRes.status).toBe(200);

    // Public search & listing detail immediately hide suspended provider
    const searchRes = await request(app).get('/api/v1/yantra/listings/search');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.listings).toHaveLength(0);
    expect((await request(app).get(`/api/v1/yantra/listings/${fx.hourListing._id}`)).status).toBe(404);

    // Suspended provider CANNOT accept pending booking, create listing, edit listing, or create operator
    const acceptWhileSuspended = await request(app)
      .patch(`/api/v1/yantra/provider/bookings/${bPendingId}/accept`)
      .set('Authorization', `Bearer ${fx.providerToken}`)
      .send({ operatorId: String(fx.activeOperator._id) });
    expect(acceptWhileSuspended.status).toBe(403);

    const createListingWhileSuspended = await request(app)
      .post('/api/v1/yantra/provider/listings')
      .set('Authorization', `Bearer ${fx.providerToken}`)
      .send({ titleEn: 'Should fail' });
    expect(createListingWhileSuspended.status).toBe(403);

    const createOpWhileSuspended = await request(app)
      .post('/api/v1/yantra/operators')
      .set('Authorization', `Bearer ${fx.providerToken}`)
      .send({ fullName: 'Blocked Op', phone: '9876600098', skilledCategoryCodes: ['TRACTOR_VEHICLE'] });
    expect(createOpWhileSuspended.status).toBe(403);

    // Suspended provider CAN still reject the pre-existing PENDING booking safely (releasing locks)
    const rejectPendingRes = await request(app)
      .patch(`/api/v1/yantra/provider/bookings/${bPendingId}/reject`)
      .set('Authorization', `Bearer ${fx.providerToken}`)
      .send({ reason: 'Account suspended; unable to confirm new booking.' });
    expect(rejectPendingRes.status).toBe(200);
    expect(await BookingSlotLock.countDocuments({ bookingId: bPendingId })).toBe(0);

    // Suspended provider CAN start & complete pre-suspension ACCEPTED booking (`bAcceptedId`)
    const startAllowed = await request(app)
      .patch(`/api/v1/yantra/provider/bookings/${bAcceptedId}/start`)
      .set('Authorization', `Bearer ${fx.providerToken}`);
    expect(startAllowed.status).toBe(200);
    expect(startAllowed.body.data.status).toBe('IN_PROGRESS');

    const completeAllowed = await request(app)
      .patch(`/api/v1/yantra/provider/bookings/${bAcceptedId}/complete`)
      .set('Authorization', `Bearer ${fx.providerToken}`)
      .send({ completionNote: 'Honored pre-suspension farmer commitment.' });
    expect(completeAllowed.status).toBe(200);
    expect(completeAllowed.body.data.status).toBe('COMPLETED');
    expect(await BookingSlotLock.countDocuments({ bookingId: bAcceptedId })).toBe(0);

    // Suspended provider CAN complete pre-suspension IN_PROGRESS booking (`bInProgressId`)
    const completeInProg = await request(app)
      .patch(`/api/v1/yantra/provider/bookings/${bInProgressId}/complete`)
      .set('Authorization', `Bearer ${fx.providerToken}`)
      .send({});
    expect(completeInProg.status).toBe(200);
    expect(completeInProg.body.data.status).toBe('COMPLETED');

    // Farmer, Provider & Admin can all still view existing bookings
    expect((await request(app).get('/api/v1/yantra/bookings/my').set('Authorization', `Bearer ${fx.farmer1Token}`)).body.data.bookings.length).toBe(2);
    expect((await request(app).get('/api/v1/yantra/provider/bookings').set('Authorization', `Bearer ${fx.providerToken}`)).body.data.bookings.length).toBe(3);
    expect((await request(app).get('/api/v1/yantra/admin/bookings').set('Authorization', `Bearer ${fx.adminToken}`)).body.data.bookings.length).toBe(3);

    // Cross-provider isolation holds when suspended
    const otherStart = await request(app)
      .patch(`/api/v1/yantra/provider/bookings/${bAcceptedId}/start`)
      .set('Authorization', `Bearer ${fx.otherProviderToken}`);
    expect(otherStart.status).toBe(403);

    // Corrupt / post-suspension ACCEPTED booking inserted after `suspendedAt` is strictly blocked (403)!
    await new Promise((r) => setTimeout(r, 15));
    const postSuspendBooking = await MachineryBooking.create({
      bookingCode: 'KY-POST-SUSP',
      farmerUserId: new mongoose.Types.ObjectId(),
      providerId: fx.provider._id,
      listingId: fx.hourListing._id,
      operatorId: fx.activeOperator._id,
      serviceDate: futureIstDate(6),
      startHour: 9,
      endHour: 11,
      durationHours: 2,
      requestedUnits: 2,
      farmLocation,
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
      status: 'ACCEPTED',
      expiresAt: new Date(Date.now() + 86400000),
      statusHistory: [
        {
          fromStatus: 'PENDING',
          toStatus: 'ACCEPTED',
          actorRole: 'provider',
          timestamp: new Date(),
        },
      ],
    });

    const startPostSusp = await request(app)
      .patch(`/api/v1/yantra/provider/bookings/${postSuspendBooking._id}/start`)
      .set('Authorization', `Bearer ${fx.providerToken}`);
    expect(startPostSusp.status).toBe(403);

    const completePostSusp = await request(app)
      .patch(`/api/v1/yantra/provider/bookings/${postSuspendBooking._id}/complete`)
      .set('Authorization', `Bearer ${fx.providerToken}`)
      .send({});
    expect(completePostSusp.status).toBe(403);

    // Booking created BEFORE suspension yet accepted AFTER suspension is ALSO strictly blocked (403)
    const preCreatedPostAccepted = await MachineryBooking.create({
      bookingCode: 'KY-PRECREATE-POSTACC',
      farmerUserId: new mongoose.Types.ObjectId(),
      providerId: fx.provider._id,
      listingId: fx.hourListing._id,
      operatorId: fx.activeOperator._id,
      serviceDate: futureIstDate(7),
      startHour: 9,
      endHour: 11,
      durationHours: 2,
      requestedUnits: 2,
      farmLocation,
      createdAt: new Date(Date.now() - 3600_000), // created well before suspension
      priceSnapshot: postSuspendBooking.priceSnapshot,
      status: 'ACCEPTED',
      expiresAt: new Date(Date.now() + 86400000),
      statusHistory: [
        {
          fromStatus: 'PENDING',
          toStatus: 'ACCEPTED',
          actorRole: 'provider',
          timestamp: new Date(Date.now() + 60_000), // accepted AFTER suspension
        },
      ],
    });

    expect(
      (
        await request(app)
          .patch(`/api/v1/yantra/provider/bookings/${preCreatedPostAccepted._id}/start`)
          .set('Authorization', `Bearer ${fx.providerToken}`)
      ).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .patch(`/api/v1/yantra/provider/bookings/${preCreatedPostAccepted._id}/complete`)
          .set('Authorization', `Bearer ${fx.providerToken}`)
          .send({})
      ).status
    ).toBe(403);

    // Suspended provider profile DTO exposes suspendedAt for exact frontend gating
    const meRes = await request(app)
      .get('/api/v1/yantra/providers/me')
      .set('Authorization', `Bearer ${fx.providerToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.verificationStatus).toBe('SUSPENDED');
    expect(meRes.body.data.suspendedAt).toBeTruthy();

    // Terminal / invalid lifecycle bookings remain blocked (409) even when provider is suspended
    expect(
      (
        await request(app)
          .patch(`/api/v1/yantra/provider/bookings/${bPendingId}/start`)
          .set('Authorization', `Bearer ${fx.providerToken}`)
      ).status
    ).toBe(409);
    expect(
      (
        await request(app)
          .patch(`/api/v1/yantra/provider/bookings/${bAcceptedId}/complete`)
          .set('Authorization', `Bearer ${fx.providerToken}`)
          .send({})
      ).status
    ).toBe(409);
  });
});
