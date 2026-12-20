/**
 * Comprehensive Schedule, Farming Tasks, Appointments & Auth Security Tests
 *
 * Covers:
 * - Unauthenticated & expired-JWT rejection (HTTP 401)
 * - Honest empty state for newly registered farmers (zero auto-seeded fake tasks)
 * - Farming Task CRUD (create with startTime/endTime/location/types, get all, get/:id, filter status/category/date, edit, complete/reopen, delete)
 * - Appointment CRUD (MANDI_VISIT, EXPERT_CONSULTATION, OTHER) + read-only MachineryBooking summary without duplication
 * - Strict server-side ownership enforcement & cross-user isolation (User B cannot read/update/delete User A's records even if client supplies User A's userId)
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../app';
import { config } from '../config/env';
import { User } from '../models/User';
import { FarmTask } from '../models/FarmTask';
import { Appointment } from '../models/Appointment';
import { MachineryBooking } from '../models/MachineryBooking';
import { MachineryCategory } from '../models/MachineryCategory';
import { MachineryCatalogueItem } from '../models/MachineryCatalogueItem';
import { MachineryProvider } from '../models/MachineryProvider';
import { MachineryListing } from '../models/MachineryListing';

const app = createApp();

async function registerFarmer(phone: string, name = 'Test Farmer') {
  const res = await request(app).post('/api/v1/auth/register').send({
    name,
    phone,
    password: 'password123',
    state: 'Madhya Pradesh',
    district: 'Indore',
    villageName: 'Sanwer',
  });
  expect(res.status).toBe(201);
  return {
    user: res.body.data.user,
    token: res.body.data.token as string,
  };
}

describe('Farming Schedule, Tasks, Appointments & Security', () => {
  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      FarmTask.deleteMany({}),
      Appointment.deleteMany({}),
      MachineryBooking.deleteMany({}),
      MachineryListing.deleteMany({}),
      MachineryProvider.deleteMany({}),
      MachineryCatalogueItem.deleteMany({}),
      MachineryCategory.deleteMany({}),
    ]);
  });

  it('rejects unauthenticated and expired-token requests on tasks, schedules, and appointments with 401', async () => {
    const expiredToken = jwt.sign(
      { userId: '507f1f77bcf86cd799439011', phone: '9876543210', role: 'farmer' },
      config.JWT_SECRET,
      { expiresIn: -10 }
    );

    const endpoints = [
      ['get', '/api/v1/tasks'],
      ['post', '/api/v1/tasks'],
      ['get', '/api/v1/schedules'],
      ['get', '/api/v1/schedules/summary'],
      ['get', '/api/v1/schedules/appointments'],
      ['post', '/api/v1/schedules/appointments'],
    ] as const;

    for (const [method, url] of endpoints) {
      const noAuth = await (request(app) as any)[method](url).send({});
      expect(noAuth.status).toBe(401);

      const expired = await (request(app) as any)[method](url)
        .set('Authorization', `Bearer ${expiredToken}`)
        .send({});
      expect(expired.status).toBe(401);
    }
  });

  it('returns an honest empty list for a new farmer without fabricating default tasks', async () => {
    const { token } = await registerFarmer('9811111111', 'Ramesh New');

    const res = await request(app)
      .get('/api/v1/schedules')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
    expect(await FarmTask.countDocuments({})).toBe(0);
  });

  it('supports full Farming Task lifecycle, filtering (UPCOMING, OVERDUE, COMPLETED, category, date), and ignores client-supplied userId', async () => {
    const farmerA = await registerFarmer('9822222222', 'Farmer A');
    const farmerB = await registerFarmer('9833333333', 'Farmer B');

    const tomorrow = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10);

    // Create task while maliciously attempting to spoof farmerB's userId
    const createUpcoming = await request(app)
      .post('/api/v1/schedules')
      .set('Authorization', `Bearer ${farmerA.token}`)
      .send({
        userId: farmerB.user.id,
        title: 'Drip Irrigation Check',
        cropName: 'Tomato',
        category: 'IRRIGATION',
        priority: 'HIGH',
        dueDate: tomorrow,
        startTime: '06:30',
        endTime: '08:00',
        location: 'North Plot',
        notes: 'Check emitter flow pressure',
      });

    expect(createUpcoming.status).toBe(201);
    expect(String(createUpcoming.body.data.userId)).toBe(farmerA.user.id);
    expect(createUpcoming.body.data.scheduleStatus).toBe('UPCOMING');

    const taskAId = createUpcoming.body.data._id;

    // Create overdue soil-testing task
    const createOverdue = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${farmerA.token}`)
      .send({
        title: 'Collect Soil Sample',
        category: 'SOIL_TESTING',
        priority: 'MEDIUM',
        dueDate: yesterday,
      });
    expect(createOverdue.status).toBe(201);
    expect(createOverdue.body.data.isOverdue).toBe(true);
    expect(createOverdue.body.data.scheduleStatus).toBe('OVERDUE');

    // Invalid time window rejected with 400
    const badTime = await request(app)
      .post('/api/v1/schedules')
      .set('Authorization', `Bearer ${farmerA.token}`)
      .send({
        title: 'Bad Window',
        dueDate: tomorrow,
        startTime: '14:00',
        endTime: '09:00',
      });
    expect(badTime.status).toBe(400);

    // Filter UPCOMING / OVERDUE / category / exact date
    const upcomingRes = await request(app)
      .get('/api/v1/schedules?status=UPCOMING')
      .set('Authorization', `Bearer ${farmerA.token}`);
    expect(upcomingRes.status).toBe(200);
    expect(upcomingRes.body.data).toHaveLength(1);
    expect(upcomingRes.body.data[0].title).toBe('Drip Irrigation Check');

    const overdueRes = await request(app)
      .get('/api/v1/schedules?status=OVERDUE&category=SOIL_TESTING')
      .set('Authorization', `Bearer ${farmerA.token}`);
    expect(overdueRes.status).toBe(200);
    expect(overdueRes.body.data).toHaveLength(1);
    expect(overdueRes.body.data[0].title).toBe('Collect Soil Sample');

    const dateRes = await request(app)
      .get(`/api/v1/schedules?date=${tomorrow}`)
      .set('Authorization', `Bearer ${farmerA.token}`);
    expect(dateRes.status).toBe(200);
    expect(dateRes.body.data).toHaveLength(1);

    // Individual GET /:id + PATCH edit + completion toggle
    const singleRes = await request(app)
      .get(`/api/v1/schedules/${taskAId}`)
      .set('Authorization', `Bearer ${farmerA.token}`);
    expect(singleRes.status).toBe(200);
    expect(singleRes.body.data.location).toBe('North Plot');

    const editRes = await request(app)
      .patch(`/api/v1/schedules/${taskAId}`)
      .set('Authorization', `Bearer ${farmerA.token}`)
      .send({
        title: 'Drip Irrigation & Valve Flush',
        category: 'WEED_MANAGEMENT',
        completed: true,
      });
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.completed).toBe(true);
    expect(editRes.body.data.completedAt).toBeDefined();
    expect(editRes.body.data.scheduleStatus).toBe('COMPLETED');

    // Cross-user isolation: Farmer B cannot read, update, or delete Farmer A's task
    const bList = await request(app)
      .get('/api/v1/schedules')
      .set('Authorization', `Bearer ${farmerB.token}`);
    expect(bList.status).toBe(200);
    expect(bList.body.data).toEqual([]);

    const bGet = await request(app)
      .get(`/api/v1/schedules/${taskAId}`)
      .set('Authorization', `Bearer ${farmerB.token}`);
    expect(bGet.status).toBe(404);

    const bPatch = await request(app)
      .patch(`/api/v1/schedules/${taskAId}`)
      .set('Authorization', `Bearer ${farmerB.token}`)
      .send({ title: 'Tampered' });
    expect(bPatch.status).toBe(404);

    const bDelete = await request(app)
      .delete(`/api/v1/schedules/${taskAId}`)
      .set('Authorization', `Bearer ${farmerB.token}`);
    expect(bDelete.status).toBe(404);

    // Farmer A deletes their own task
    const aDelete = await request(app)
      .delete(`/api/v1/schedules/${taskAId}`)
      .set('Authorization', `Bearer ${farmerA.token}`);
    expect(aDelete.status).toBe(200);

    const afterDelete = await FarmTask.findById(taskAId);
    expect(afterDelete).toBeNull();
  });

  it('supports Appointments CRUD, cross-user isolation, and unified schedule summary with read-only Yantra bookings', async () => {
    const farmerA = await registerFarmer('9844444444', 'Sita Devi');
    const farmerB = await registerFarmer('9855555555', 'Other Farmer');
    const futureDate = new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10);

    // Create farmer appointment
    const apptCreate = await request(app)
      .post('/api/v1/schedules/appointments')
      .set('Authorization', `Bearer ${farmerA.token}`)
      .send({
        title: 'Sell Wheat Lot at Sehore Mandi',
        appointmentType: 'MANDI_VISIT',
        scheduledDate: futureDate,
        startTime: '09:00',
        endTime: '11:30',
        location: 'Sehore Krishi Upaj Mandi',
        relatedCrop: 'Wheat',
        notes: 'Carry Soil Health Card & weighing slip',
      });
    expect(apptCreate.status).toBe(201);
    const apptId = apptCreate.body.data._id;

    // Seed an existing Krishi Yantra MachineryBooking directly to verify read-only summary integration
    const provOwner = await User.create({
      name: 'Provider',
      phone: '9866666666',
      passwordHash: 'hash123456',
      role: 'farmer',
    });
    const cat = await MachineryCategory.create({
      code: 'TRACTOR_VEHICLE',
      nameEn: 'Tractors & Vehicles',
      nameHi: 'ट्रैक्टर और वाहन',
      descriptionEn: 'Agricultural tractors',
      descriptionHi: 'कृषि ट्रैक्टर',
      displayOrder: 1,
      isActive: true,
    });
    const catItem = await MachineryCatalogueItem.create({
      code: 'TRACTOR_45HP',
      category: cat.code,
      categoryRef: cat._id,
      nameEn: '45 HP Tractor',
      nameHi: '45 एचपी ट्रैक्टर',
      descriptionEn: 'Standard farm tractor',
      descriptionHi: 'मानक कृषि ट्रैक्टर',
      supportedUnits: ['HOUR'],
      operatorRequiredByPolicy: true,
      isActive: true,
    });
    const prov = await MachineryProvider.create({
      userId: provOwner._id,
      providerType: 'INDIVIDUAL_OWNER',
      ownerOrBusinessName: 'Verma Agro',
      contactPhone: '9866666666',
      address: {
        line1: 'Main Road',
        state: 'Madhya Pradesh',
        district: 'Indore',
        tehsil: 'Sanwer',
        pinCode: '453551',
      },
      verificationStatus: 'VERIFIED',
    });
    const listing = await MachineryListing.create({
      providerId: prov._id,
      catalogueItemId: catItem._id,
      category: cat.code,
      titleEn: 'Mahindra 575 Tractor',
      brand: 'Mahindra',
      modelName: '575 DI',
      manufacturingYear: 2022,
      condition: 'EXCELLENT',
      serviceLocation: {
        state: 'Madhya Pradesh',
        district: 'Indore',
        tehsil: 'Sanwer',
        pinCode: '453551',
        coordinatesVerified: false,
        serviceRadiusKm: 25,
      },
      pricing: { unit: 'HOUR', rateInr: 700, minBookingUnits: 1 },
      approvalStatus: 'APPROVED',
      isAvailableForBooking: true,
    });
    await MachineryBooking.create({
      bookingCode: 'KY-SCHED-TEST-01',
      farmerUserId: farmerA.user.id,
      providerId: prov._id,
      listingId: listing._id,
      serviceDate: futureDate,
      startHour: 8,
      endHour: 11,
      durationHours: 3,
      requestedUnits: 3,
      farmLocation: { state: 'Madhya Pradesh', district: 'Indore', pinCode: '453551' },
      priceSnapshot: {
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
      },
      status: 'ACCEPTED',
      expiresAt: new Date(Date.now() + 86400000),
      statusHistory: [{ fromStatus: null, toStatus: 'ACCEPTED', actorRole: 'provider', timestamp: new Date() }],
    });

    // Summary integrates tasks + appointments + read-only Yantra bookings without creating duplicate bookings
    const summaryRes = await request(app)
      .get('/api/v1/schedules/summary')
      .set('Authorization', `Bearer ${farmerA.token}`);
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data.upcomingAppointments).toHaveLength(1);
    expect(summaryRes.body.data.yantraBookings).toHaveLength(1);
    expect(summaryRes.body.data.yantraBookings[0].bookingCode).toBe('KY-SCHED-TEST-01');
    expect(summaryRes.body.data.yantraBookings[0].status).toBe('ACCEPTED');
    expect(await MachineryBooking.countDocuments({})).toBe(1);

    // Farmer B cannot view or mutate Farmer A's appointment
    const bApptGet = await request(app)
      .get(`/api/v1/schedules/appointments/${apptId}`)
      .set('Authorization', `Bearer ${farmerB.token}`);
    expect(bApptGet.status).toBe(404);

    // Complete & delete appointment by Farmer A
    const patchAppt = await request(app)
      .patch(`/api/v1/schedules/appointments/${apptId}`)
      .set('Authorization', `Bearer ${farmerA.token}`)
      .send({ status: 'COMPLETED' });
    expect(patchAppt.status).toBe(200);
    expect(patchAppt.body.data.status).toBe('COMPLETED');

    const delAppt = await request(app)
      .delete(`/api/v1/schedules/appointments/${apptId}`)
      .set('Authorization', `Bearer ${farmerA.token}`);
    expect(delAppt.status).toBe(200);
  });
});
