import { describe, it, expect, beforeEach } from 'vitest';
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
import { YantraReview } from '../models/YantraReview';
import { YantraComplaint } from '../models/YantraComplaint';
import { YantraAuditLog } from '../models/YantraAuditLog';
import { seedYantraCatalogue } from '../seed/seed-yantra-catalogue';

const app = createApp();

function signToken(user: { _id: unknown; phone: string; role: string }) {
  return jwt.sign(
    { userId: String(user._id), phone: user.phone, role: user.role },
    config.JWT_SECRET,
    { expiresIn: '1h' }
  );
}

describe('Krishi Yantra — Prompt 8 Farmer Reviews & Complaints End-to-End Integration', () => {
  beforeEach(async () => {
    await seedYantraCatalogue();
  });

  async function seedFeedbackFixtures() {
    const passwordHash = await bcrypt.hash('Test@123', 10);
    const [adminUser, farmer1, farmer2, providerUser] = await User.create([
      { name: 'Admin User', phone: '9777000001', passwordHash, role: 'admin', isActive: true },
      { name: 'Ramesh Farmer', phone: '9777000002', passwordHash, role: 'farmer', isActive: true },
      { name: 'Mohan Farmer', phone: '9777000003', passwordHash, role: 'farmer', isActive: true },
      { name: 'Provider Owner', phone: '9777000004', passwordHash, role: 'farmer', isActive: true },
    ]);

    const provider = await MachineryProvider.create({
      userId: providerUser._id,
      providerType: 'RENTAL_BUSINESS',
      ownerOrBusinessName: 'Jaipur Kisan Yantra Kendra',
      contactPhone: '9777000004',
      address: {
        line1: 'Tonk Road Km 15',
        state: 'Rajasthan',
        district: 'Jaipur',
        pinCode: '302022',
      },
      verificationStatus: 'VERIFIED',
      verifiedAt: new Date(),
    });

    const tractor = await MachineryCatalogueItem.findOne({ code: 'STANDARD_TRACTOR' });
    const operator = await MachineryOperator.create({
      providerId: provider._id,
      fullName: 'Gopal Driver',
      phone: '9777000010',
      experienceYears: 5,
      skilledCatalogueIds: [tractor!._id],
      skilledCategoryCodes: ['TRACTOR_VEHICLE'],
      status: 'ACTIVE',
    });

    const listing = await MachineryListing.create({
      providerId: provider._id,
      catalogueItemId: tractor!._id,
      category: 'TRACTOR_VEHICLE',
      titleEn: 'John Deere 5310 Tractor',
      titleHi: 'जॉन डियर 5310 ट्रैक्टर',
      brand: 'John Deere',
      modelName: '5310',
      manufacturingYear: 2023,
      condition: 'EXCELLENT',
      serviceLocation: {
        state: 'Rajasthan',
        district: 'Jaipur',
        pinCode: '302022',
      },
      pricing: { unit: 'HOUR', rateInr: 800, minBookingUnits: 2 },
      assignedOperatorIds: [operator._id],
      approvalStatus: 'APPROVED',
      isAvailableForBooking: true,
    });

    const priceSnapshot = {
      currency: 'INR',
      unit: 'HOUR',
      unitRateInr: 800,
      unitsBilled: 2,
      baseRentalInr: 1600,
      transportChargeInr: 0,
      operatorChargeInr: 0,
      otherChargeInr: 0,
      totalEstimatedInr: 1600,
      settlementMode: 'OFFLINE_DIRECT',
      calculatedAt: new Date(),
    };

    const [completedBooking1, completedBooking2, pendingBooking, acceptedBooking] = await MachineryBooking.create([
      {
        bookingCode: 'KY-FB-1',
        farmerUserId: farmer1._id,
        providerId: provider._id,
        listingId: listing._id,
        operatorId: operator._id,
        serviceDate: '2026-12-20',
        startHour: 8,
        endHour: 10,
        durationHours: 2,
        requestedUnits: 2,
        farmLocation: { state: 'Rajasthan', district: 'Jaipur', pinCode: '302022' },
        priceSnapshot,
        status: 'COMPLETED',
        expiresAt: new Date(Date.now() + 86400000),
        statusHistory: [],
      },
      {
        bookingCode: 'KY-FB-2',
        farmerUserId: farmer2._id,
        providerId: provider._id,
        listingId: listing._id,
        operatorId: operator._id,
        serviceDate: '2026-12-21',
        startHour: 8,
        endHour: 10,
        durationHours: 2,
        requestedUnits: 2,
        farmLocation: { state: 'Rajasthan', district: 'Jaipur', pinCode: '302022' },
        priceSnapshot,
        status: 'COMPLETED',
        expiresAt: new Date(Date.now() + 86400000),
        statusHistory: [],
      },
      {
        bookingCode: 'KY-FB-PEND',
        farmerUserId: farmer1._id,
        providerId: provider._id,
        listingId: listing._id,
        serviceDate: '2026-12-22',
        startHour: 8,
        endHour: 10,
        durationHours: 2,
        requestedUnits: 2,
        farmLocation: { state: 'Rajasthan', district: 'Jaipur', pinCode: '302022' },
        priceSnapshot,
        status: 'PENDING',
        expiresAt: new Date(Date.now() + 86400000),
        statusHistory: [],
      },
      {
        bookingCode: 'KY-FB-ACC',
        farmerUserId: farmer1._id,
        providerId: provider._id,
        listingId: listing._id,
        operatorId: operator._id,
        serviceDate: '2026-12-23',
        startHour: 8,
        endHour: 10,
        durationHours: 2,
        requestedUnits: 2,
        farmLocation: { state: 'Rajasthan', district: 'Jaipur', pinCode: '302022' },
        priceSnapshot,
        status: 'ACCEPTED',
        expiresAt: new Date(Date.now() + 86400000),
        statusHistory: [],
      },
    ]);

    return {
      adminToken: signToken(adminUser),
      farmer1,
      farmer1Token: signToken(farmer1),
      farmer2Token: signToken(farmer2),
      provider,
      listing,
      completedBooking1,
      completedBooking2,
      pendingBooking,
      acceptedBooking,
    };
  }

  it('allows eligible farmer review submission, rejects invalid/non-owned/incomplete/duplicate/tampered submissions, and serves public paginated reviews without PII or hidden reviews', async () => {
    const fx = await seedFeedbackFixtures();

    // 1. Unauthenticated rejected (401)
    const unauth = await request(app)
      .post(`/api/v1/yantra/bookings/${fx.completedBooking1._id}/reviews`)
      .send({ machineRating: 5, operatorRating: 5, overallRating: 5 });
    expect(unauth.status).toBe(401);

    // 2. Non-existent booking (404) & bad ObjectId (400)
    expect(
      (
        await request(app)
          .post(`/api/v1/yantra/bookings/${new mongoose.Types.ObjectId()}/reviews`)
          .set('Authorization', `Bearer ${fx.farmer1Token}`)
          .send({ machineRating: 5, operatorRating: 5, overallRating: 5 })
      ).status
    ).toBe(404);
    expect(
      (
        await request(app)
          .post('/api/v1/yantra/bookings/bad-id/reviews')
          .set('Authorization', `Bearer ${fx.farmer1Token}`)
          .send({ machineRating: 5, operatorRating: 5, overallRating: 5 })
      ).status
    ).toBe(400);

    // 3. Another farmer cannot review farmer1's booking (403)
    const otherFarmerRes = await request(app)
      .post(`/api/v1/yantra/bookings/${fx.completedBooking1._id}/reviews`)
      .set('Authorization', `Bearer ${fx.farmer2Token}`)
      .send({ machineRating: 5, operatorRating: 5, overallRating: 5 });
    expect(otherFarmerRes.status).toBe(403);

    // 4. Incomplete booking cannot be reviewed (409)
    const incompleteRes = await request(app)
      .post(`/api/v1/yantra/bookings/${fx.pendingBooking._id}/reviews`)
      .set('Authorization', `Bearer ${fx.farmer1Token}`)
      .send({ machineRating: 5, operatorRating: 5, overallRating: 5 });
    expect(incompleteRes.status).toBe(409);

    // 5. Invalid rating & strict rejection of client-supplied moderationStatus / listingId
    const badRating = await request(app)
      .post(`/api/v1/yantra/bookings/${fx.completedBooking1._id}/reviews`)
      .set('Authorization', `Bearer ${fx.farmer1Token}`)
      .send({ machineRating: 6, operatorRating: 5, overallRating: 5 });
    expect(badRating.status).toBe(400);

    const spoofModeration = await request(app)
      .post(`/api/v1/yantra/bookings/${fx.completedBooking1._id}/reviews`)
      .set('Authorization', `Bearer ${fx.farmer1Token}`)
      .send({
        machineRating: 5,
        operatorRating: 5,
        overallRating: 5,
        moderationStatus: 'HIDDEN_BY_ADMIN',
      });
    expect(spoofModeration.status).toBe(400);

    // 6. Valid review submissions by farmer1 (5★) and farmer2 (3★)
    const rev1Res = await request(app)
      .post(`/api/v1/yantra/bookings/${fx.completedBooking1._id}/reviews`)
      .set('Authorization', `Bearer ${fx.farmer1Token}`)
      .send({
        machineRating: 5,
        operatorRating: 5,
        overallRating: 5,
        comment: 'Tractor ran smoothly and operator arrived on time.',
      });
    expect(rev1Res.status).toBe(201);
    expect(rev1Res.body.data.overallRating).toBe(5);
    expect(rev1Res.body.data.farmerName).toBe('Ramesh Farmer');

    const rev2Res = await request(app)
      .post(`/api/v1/yantra/bookings/${fx.completedBooking2._id}/reviews`)
      .set('Authorization', `Bearer ${fx.farmer2Token}`)
      .send({
        machineRating: 3,
        operatorRating: 3,
        overallRating: 3,
        comment: 'Average speed on clay soil.',
      });
    expect(rev2Res.status).toBe(201);

    // 7. Duplicate review prevented (409 DUPLICATE_REVIEW)
    const dupRes = await request(app)
      .post(`/api/v1/yantra/bookings/${fx.completedBooking1._id}/reviews`)
      .set('Authorization', `Bearer ${fx.farmer1Token}`)
      .send({ machineRating: 4, operatorRating: 4, overallRating: 4 });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('DUPLICATE_REVIEW');

    // Listing & provider averages recalculated cleanly to 4.0 (count: 2)
    let updatedListing = await MachineryListing.findById(fx.listing._id).lean();
    let updatedProvider = await MachineryProvider.findById(fx.provider._id).lean();
    expect(updatedListing?.ratingAverage).toBe(4);
    expect(updatedListing?.ratingCount).toBe(2);
    expect(updatedProvider?.ratingAverage).toBe(4);
    expect(updatedProvider?.ratingCount).toBe(2);

    // Public listing reviews endpoint paginates and omits phone/moderation fields
    const pubPage1 = await request(app).get(
      `/api/v1/yantra/listings/${fx.listing._id}/reviews?page=1&limit=1`
    );
    expect(pubPage1.status).toBe(200);
    expect(pubPage1.body.data.reviews).toHaveLength(1);
    expect(pubPage1.body.data.meta.total).toBe(2);
    expect(pubPage1.body.data.meta.totalPages).toBe(2);
    expect(pubPage1.body.data.reviews[0].phone).toBeUndefined();
    expect(pubPage1.body.data.reviews[0].moderationStatus).toBeUndefined();

    // Admin hides rev2 -> public endpoint excludes hidden review and rating updates to 5.0 (count: 1)
    const hideRes = await request(app)
      .patch(`/api/v1/yantra/admin/reviews/${rev2Res.body.data._id}/moderate`)
      .set('Authorization', `Bearer ${fx.adminToken}`)
      .send({ moderationStatus: 'HIDDEN_BY_ADMIN', moderationReason: 'Policy moderation test' });
    expect(hideRes.status).toBe(200);

    const pubAfterHide = await request(app).get(
      `/api/v1/yantra/listings/${fx.listing._id}/reviews`
    );
    expect(pubAfterHide.status).toBe(200);
    expect(pubAfterHide.body.data.reviews).toHaveLength(1);
    expect(pubAfterHide.body.data.reviews[0]._id).toBe(rev1Res.body.data._id);
    expect(pubAfterHide.body.data.ratingAverage).toBe(5);
    expect(pubAfterHide.body.data.ratingCount).toBe(1);

    updatedListing = await MachineryListing.findById(fx.listing._id).lean();
    updatedProvider = await MachineryProvider.findById(fx.provider._id).lean();
    expect(updatedListing?.ratingAverage).toBe(5);
    expect(updatedProvider?.ratingAverage).toBe(5);

    // Farmer booking summary reflects myReview
    const myBookings = await request(app)
      .get('/api/v1/yantra/bookings/my?status=COMPLETED')
      .set('Authorization', `Bearer ${fx.farmer1Token}`);
    expect(myBookings.status).toBe(200);
    expect(myBookings.body.data.bookings[0].myReview.overallRating).toBe(5);
  });

  it('supports farmer complaint creation and isolated complaint listing without leaking adminNotes, plus admin update auditing', async () => {
    const fx = await seedFeedbackFixtures();

    // 1. Unauth rejected (401)
    expect((await request(app).get('/api/v1/yantra/complaints/my')).status).toBe(401);
    expect(
      (
        await request(app).post('/api/v1/yantra/complaints').send({
          bookingId: String(fx.completedBooking1._id),
          category: 'OVERCHARGING',
          description: 'Charged extra beyond agreed price snapshot.',
        })
      ).status
    ).toBe(401);

    // 2. Another farmer's booking -> 403
    const crossComplaint = await request(app)
      .post('/api/v1/yantra/complaints')
      .set('Authorization', `Bearer ${fx.farmer2Token}`)
      .send({
        bookingId: String(fx.completedBooking1._id),
        category: 'OVERCHARGING',
        description: 'Attempting to complain on another farmers booking.',
      });
    expect(crossComplaint.status).toBe(403);

    // 3. Invalid booking ID & PENDING booking -> 400 / 409
    expect(
      (
        await request(app)
          .post('/api/v1/yantra/complaints')
          .set('Authorization', `Bearer ${fx.farmer1Token}`)
          .send({
            bookingId: 'invalid-object-id',
            category: 'SERVICE_DELAY',
            description: 'Valid description over ten chars.',
          })
      ).status
    ).toBe(400);

    const pendComplaint = await request(app)
      .post('/api/v1/yantra/complaints')
      .set('Authorization', `Bearer ${fx.farmer1Token}`)
      .send({
        bookingId: String(fx.pendingBooking._id),
        category: 'SERVICE_DELAY',
        description: 'Cannot file complaint on unconfirmed pending request.',
      });
    expect(pendComplaint.status).toBe(409);

    // 4. Client cannot set status or adminNotes (strict Zod 400)
    const spoofComplaint = await request(app)
      .post('/api/v1/yantra/complaints')
      .set('Authorization', `Bearer ${fx.farmer1Token}`)
      .send({
        bookingId: String(fx.acceptedBooking._id),
        category: 'SERVICE_DELAY',
        description: 'Testing strict payload enforcement here.',
        status: 'RESOLVED',
        adminNotes: 'Self approved',
      });
    expect(spoofComplaint.status).toBe(400);

    // 5. Farmer submits complaint on COMPLETED/ACCEPTED booking -> 201 status OPEN
    const createdComp = await request(app)
      .post('/api/v1/yantra/complaints')
      .set('Authorization', `Bearer ${fx.farmer1Token}`)
      .send({
        bookingId: String(fx.completedBooking1._id),
        category: 'OVERCHARGING',
        description: 'Provider asked for Rs 300 more than the Rs 1600 snapshot.',
      });
    expect(createdComp.status).toBe(201);
    expect(createdComp.body.data.status).toBe('OPEN');
    expect(createdComp.body.data.adminNotes).toBeUndefined();

    // Admin updates complaint -> UNDER_REVIEW -> RESOLVED (records audit log & adminNotes privately)
    const adminUpd = await request(app)
      .patch(`/api/v1/yantra/admin/complaints/${createdComp.body.data._id}`)
      .set('Authorization', `Bearer ${fx.adminToken}`)
      .send({
        status: 'RESOLVED',
        adminNotes: 'Private internal note: provider warned and refunded cash.',
      });
    expect(adminUpd.status).toBe(200);
    expect(adminUpd.body.data.status).toBe('RESOLVED');

    // Farmer retrieves own complaints -> sees RESOLVED status, NEVER sees adminNotes/resolvedBy
    const myComps = await request(app)
      .get('/api/v1/yantra/complaints/my')
      .set('Authorization', `Bearer ${fx.farmer1Token}`);
    expect(myComps.status).toBe(200);
    expect(myComps.body.data.complaints).toHaveLength(1);
    expect(myComps.body.data.complaints[0].status).toBe('RESOLVED');
    expect(myComps.body.data.complaints[0].adminNotes).toBeUndefined();
    expect(myComps.body.data.complaints[0].resolvedBy).toBeUndefined();

    // Farmer2 cannot see farmer1's complaints
    const farmer2Comps = await request(app)
      .get('/api/v1/yantra/complaints/my')
      .set('Authorization', `Bearer ${fx.farmer2Token}`);
    expect(farmer2Comps.status).toBe(200);
    expect(farmer2Comps.body.data.complaints).toHaveLength(0);

    // Audit log recorded COMPLAINT_UPDATE
    const auditEntry = await YantraAuditLog.findOne({
      actionType: 'COMPLAINT_UPDATE',
      targetId: String(createdComp.body.data._id),
    }).lean();
    expect(auditEntry).toBeTruthy();
    expect(await YantraReview.countDocuments({})).toBe(0);
    expect(await YantraComplaint.countDocuments({})).toBe(1);
  });

  it('serializes concurrent farmer review submissions and admin moderations on listing & provider locks so visible ratings remain exact', async () => {
    const fx = await seedFeedbackFixtures();

    const rotavator = await MachineryCatalogueItem.findOne({ code: 'ROTAVATOR' });
    const listing2 = await MachineryListing.create({
      providerId: fx.provider._id,
      catalogueItemId: rotavator?._id || fx.listing.catalogueItemId,
      category: rotavator ? 'LAND_PREPARATION' : 'TRACTOR_VEHICLE',
      titleEn: 'Secondary Rotavator Listing',
      titleHi: 'रोटावेटर मशीन',
      brand: 'Shaktiman',
      modelName: 'SRT-6',
      manufacturingYear: 2024,
      condition: 'EXCELLENT',
      serviceLocation: {
        state: 'Rajasthan',
        district: 'Jaipur',
        pinCode: '302022',
      },
      pricing: { unit: 'HOUR', rateInr: 600, minBookingUnits: 2 },
      assignedOperatorIds: [],
      approvalStatus: 'APPROVED',
      isAvailableForBooking: true,
    });

    const priceSnapshot = {
      currency: 'INR',
      unit: 'HOUR',
      unitRateInr: 800,
      unitsBilled: 2,
      baseRentalInr: 1600,
      transportChargeInr: 0,
      operatorChargeInr: 0,
      otherChargeInr: 0,
      totalEstimatedInr: 1600,
      settlementMode: 'OFFLINE_DIRECT',
      calculatedAt: new Date(),
    };

    const [bookingL1Extra1, bookingL1Extra2, bookingL2A, bookingL2B] =
      await MachineryBooking.create([
        {
          bookingCode: 'KY-RACE-3',
          farmerUserId: fx.farmer1._id,
          providerId: fx.provider._id,
          listingId: fx.listing._id,
          serviceDate: '2026-12-24',
          startHour: 8,
          endHour: 10,
          durationHours: 2,
          requestedUnits: 2,
          farmLocation: { state: 'Rajasthan', district: 'Jaipur', pinCode: '302022' },
          priceSnapshot,
          status: 'COMPLETED',
          expiresAt: new Date(Date.now() + 86400000),
          statusHistory: [],
        },
        {
          bookingCode: 'KY-RACE-4',
          farmerUserId: fx.farmer1._id,
          providerId: fx.provider._id,
          listingId: fx.listing._id,
          serviceDate: '2026-12-25',
          startHour: 8,
          endHour: 10,
          durationHours: 2,
          requestedUnits: 2,
          farmLocation: { state: 'Rajasthan', district: 'Jaipur', pinCode: '302022' },
          priceSnapshot,
          status: 'COMPLETED',
          expiresAt: new Date(Date.now() + 86400000),
          statusHistory: [],
        },
        {
          bookingCode: 'KY-RACE-L2-1',
          farmerUserId: fx.farmer1._id,
          providerId: fx.provider._id,
          listingId: listing2._id,
          serviceDate: '2026-12-26',
          startHour: 8,
          endHour: 10,
          durationHours: 2,
          requestedUnits: 2,
          farmLocation: { state: 'Rajasthan', district: 'Jaipur', pinCode: '302022' },
          priceSnapshot,
          status: 'COMPLETED',
          expiresAt: new Date(Date.now() + 86400000),
          statusHistory: [],
        },
        {
          bookingCode: 'KY-RACE-L2-2',
          farmerUserId: fx.farmer1._id,
          providerId: fx.provider._id,
          listingId: listing2._id,
          serviceDate: '2026-12-27',
          startHour: 8,
          endHour: 10,
          durationHours: 2,
          requestedUnits: 2,
          farmLocation: { state: 'Rajasthan', district: 'Jaipur', pinCode: '302022' },
          priceSnapshot,
          status: 'COMPLETED',
          expiresAt: new Date(Date.now() + 86400000),
          statusHistory: [],
        },
      ]);

    // Case 3: Two farmers submit reviews for different completed bookings on the SAME listing simultaneously
    // Plus a duplicate simultaneous submission for completedBooking1 -> unique bookingId preserved (only one 201)
    const [r1A, r1Dup, r2Res] = await Promise.all([
      request(app)
        .post(`/api/v1/yantra/bookings/${fx.completedBooking1._id}/reviews`)
        .set('Authorization', `Bearer ${fx.farmer1Token}`)
        .send({ machineRating: 5, operatorRating: 5, overallRating: 5 }),
      request(app)
        .post(`/api/v1/yantra/bookings/${fx.completedBooking1._id}/reviews`)
        .set('Authorization', `Bearer ${fx.farmer1Token}`)
        .send({ machineRating: 5, operatorRating: 5, overallRating: 5 }),
      request(app)
        .post(`/api/v1/yantra/bookings/${fx.completedBooking2._id}/reviews`)
        .set('Authorization', `Bearer ${fx.farmer2Token}`)
        .send({ machineRating: 3, operatorRating: 3, overallRating: 3 }),
    ]);

    const r1Statuses = [r1A.status, r1Dup.status].sort((a, b) => a - b);
    expect(r1Statuses).toEqual([201, 409]);
    expect(r2Res.status).toBe(201);
    const rev1Id = r1A.status === 201 ? r1A.body.data._id : r1Dup.body.data._id;
    const rev2Id = r2Res.body.data._id;

    let l1 = await MachineryListing.findById(fx.listing._id).lean();
    let prov = await MachineryProvider.findById(fx.provider._id).lean();
    expect(l1?.ratingCount).toBe(2);
    expect(l1?.ratingAverage).toBe(4);
    expect(prov?.ratingCount).toBe(2);
    expect(prov?.ratingAverage).toBe(4);

    // Case 1: Farmer submits a review (rating 2) while admin hides another review (rev2, rating 3) on the SAME listing
    const [submitRace1, hideRace1] = await Promise.all([
      request(app)
        .post(`/api/v1/yantra/bookings/${bookingL1Extra1._id}/reviews`)
        .set('Authorization', `Bearer ${fx.farmer1Token}`)
        .send({ machineRating: 2, operatorRating: 2, overallRating: 2 }),
      request(app)
        .patch(`/api/v1/yantra/admin/reviews/${rev2Id}/moderate`)
        .set('Authorization', `Bearer ${fx.adminToken}`)
        .send({ moderationStatus: 'HIDDEN_BY_ADMIN', moderationReason: 'Concurrent hide check' }),
    ]);
    expect(submitRace1.status).toBe(201);
    expect(hideRace1.status).toBe(200);

    // Visible reviews on listing1 are rev1 (5) and submitRace1 (2) -> count=2, avg=3.5
    l1 = await MachineryListing.findById(fx.listing._id).lean();
    prov = await MachineryProvider.findById(fx.provider._id).lean();
    expect(l1?.ratingCount).toBe(2);
    expect(l1?.ratingAverage).toBe(3.5);
    expect(prov?.ratingCount).toBe(2);
    expect(prov?.ratingAverage).toBe(3.5);

    // Case 2: Farmer submits a review (rating 4) while admin restores hidden review (rev2, rating 3) on the SAME listing
    const [submitRace2, restoreRace] = await Promise.all([
      request(app)
        .post(`/api/v1/yantra/bookings/${bookingL1Extra2._id}/reviews`)
        .set('Authorization', `Bearer ${fx.farmer1Token}`)
        .send({ machineRating: 4, operatorRating: 4, overallRating: 4 }),
      request(app)
        .patch(`/api/v1/yantra/admin/reviews/${rev2Id}/moderate`)
        .set('Authorization', `Bearer ${fx.adminToken}`)
        .send({ moderationStatus: 'VISIBLE', moderationReason: 'Restored concurrently' }),
    ]);
    expect(submitRace2.status).toBe(201);
    expect(restoreRace.status).toBe(200);

    // Visible reviews on listing1 are now [5, 3, 2, 4] -> count=4, avg=3.5
    l1 = await MachineryListing.findById(fx.listing._id).lean();
    prov = await MachineryProvider.findById(fx.provider._id).lean();
    expect(l1?.ratingCount).toBe(4);
    expect(l1?.ratingAverage).toBe(3.5);
    expect(prov?.ratingCount).toBe(4);
    expect(prov?.ratingAverage).toBe(3.5);

    // Seed two reviews on listing2 (ratings 5 and 1) concurrently
    const [l2RevARes, l2RevBRes] = await Promise.all([
      request(app)
        .post(`/api/v1/yantra/bookings/${bookingL2A._id}/reviews`)
        .set('Authorization', `Bearer ${fx.farmer1Token}`)
        .send({ machineRating: 5, operatorRating: 5, overallRating: 5 }),
      request(app)
        .post(`/api/v1/yantra/bookings/${bookingL2B._id}/reviews`)
        .set('Authorization', `Bearer ${fx.farmer1Token}`)
        .send({ machineRating: 1, operatorRating: 1, overallRating: 1 }),
    ]);
    expect(l2RevARes.status).toBe(201);
    expect(l2RevBRes.status).toBe(201);

    // Case 4 & 5: Moderate reviews on listing1 (hide rev1 rating 5) and listing2 (hide l2RevB rating 1)
    // concurrently under the SAME provider -> both acquire shared provider:<id> lock cleanly
    const [modL1, modL2] = await Promise.all([
      request(app)
        .patch(`/api/v1/yantra/admin/reviews/${rev1Id}/moderate`)
        .set('Authorization', `Bearer ${fx.adminToken}`)
        .send({ moderationStatus: 'HIDDEN_BY_ADMIN', moderationReason: 'Cross-listing concurrent 1' }),
      request(app)
        .patch(`/api/v1/yantra/admin/reviews/${l2RevBRes.body.data._id}/moderate`)
        .set('Authorization', `Bearer ${fx.adminToken}`)
        .send({ moderationStatus: 'HIDDEN_BY_ADMIN', moderationReason: 'Cross-listing concurrent 2' }),
    ]);
    expect(modL1.status).toBe(200);
    expect(modL2.status).toBe(200);

    // Expected final visible state:
    // - listing1 visible: [3, 2, 4] -> count = 3, avg = 3.0
    // - listing2 visible: [5]       -> count = 1, avg = 5.0
    // - provider total: [3, 2, 4, 5] -> count = 4, avg = 3.5
    const finalL1 = await MachineryListing.findById(fx.listing._id).lean();
    const finalL2 = await MachineryListing.findById(listing2._id).lean();
    const finalProv = await MachineryProvider.findById(fx.provider._id).lean();

    expect(finalL1?.ratingCount).toBe(3);
    expect(finalL1?.ratingAverage).toBe(3);
    expect(finalL2?.ratingCount).toBe(1);
    expect(finalL2?.ratingAverage).toBe(5);
    expect(finalProv?.ratingCount).toBe(4);
    expect(finalProv?.ratingAverage).toBe(3.5);
  });
});
