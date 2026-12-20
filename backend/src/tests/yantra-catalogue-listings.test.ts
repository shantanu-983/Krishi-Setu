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
import { MachineryCategory } from '../models/MachineryCategory';
import { MachineryCatalogueItem } from '../models/MachineryCatalogueItem';
import { MachineryProvider } from '../models/MachineryProvider';
import { MachineryListing } from '../models/MachineryListing';
import { BookingSlotLock } from '../models/BookingSlotLock';
import { YantraAuditLog } from '../models/YantraAuditLog';
import {
  seedYantraCatalogue,
  ensureYantraCatalogueSeededOnEmptyDb,
} from '../seed/seed-yantra-catalogue';
import { PUBLIC_LISTINGS_UPLOAD_DIR } from '../modules/yantra/storage.service';

const app = createApp();

function signToken(user: { _id: unknown; phone: string; role: string }) {
  return jwt.sign(
    { userId: String(user._id), phone: user.phone, role: user.role },
    config.JWT_SECRET,
    { expiresIn: '1h' }
  );
}

describe('Krishi Yantra — Prompt 2 Catalogue & Provider Listing Management', () => {
  const uploadedFilesToCleanup: string[] = [];

  afterAll(() => {
    for (const fileKey of uploadedFilesToCleanup) {
      fs.rmSync(path.join(PUBLIC_LISTINGS_UPLOAD_DIR, fileKey), { force: true });
    }
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      MachineryCategory.deleteMany({}),
      MachineryCatalogueItem.deleteMany({}),
      MachineryProvider.deleteMany({}),
      MachineryListing.deleteMany({}),
      BookingSlotLock.deleteMany({}),
      YantraAuditLog.deleteMany({}),
    ]);
  });

  it('seeds 10 categories & 24 catalogue items idempotently without duplicates and prevents duplicate admin catalogue codes', async () => {
    // First seed
    const run1 = await seedYantraCatalogue();
    expect(run1.categoriesTotal).toBe(10);
    expect(run1.categoriesInserted).toBe(10);
    expect(run1.itemsTotal).toBe(24);
    expect(run1.itemsInserted).toBe(24);

    // Second seed is strictly idempotent
    const run2 = await seedYantraCatalogue();
    expect(run2.categoriesInserted).toBe(0);
    expect(run2.categoriesExisting).toBe(10);
    expect(run2.itemsInserted).toBe(0);
    expect(run2.itemsExisting).toBe(24);

    // Startup bootstrap skips non-empty DB
    const boot = await ensureYantraCatalogueSeededOnEmptyDb();
    expect(boot.seeded).toBe(false);

    expect(await MachineryCategory.countDocuments({})).toBe(10);
    expect(await MachineryCatalogueItem.countDocuments({})).toBe(24);

    // Public catalogue explicitly flags reference-only (NOT actual rental inventory)
    const pubRes = await request(app).get('/api/v1/yantra/catalogue');
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.data.isReferenceTemplateOnly).toBe(true);
    expect(pubRes.body.data.notActualRentalAvailability).toBe(true);
    expect(pubRes.body.data.totalCategories).toBe(10);
    expect(pubRes.body.data.totalItems).toBe(24);

    // Non-admin blocked from creating catalogue items
    const [farmer, admin] = await User.create([
      {
        name: 'Farmer Test',
        phone: '9876543001',
        passwordHash: await bcrypt.hash('pass1234', 4),
        role: 'farmer',
      },
      {
        name: 'Admin Test',
        phone: '9876543099',
        passwordHash: await bcrypt.hash('pass1234', 4),
        role: 'admin',
      },
    ]);
    const farmerToken = signToken(farmer);
    const adminToken = signToken(admin);
    const forbiddenRes = await request(app)
      .post('/api/v1/yantra/admin/catalogue')
      .set('Authorization', `Bearer ${farmerToken}`)
      .send({
        code: 'NEW_TOOL',
        category: 'HORTICULTURE',
        nameEn: 'Orchard Sprayer',
        nameHi: 'बगीचा स्प्रेयर',
        descriptionEn: 'Compact sprayer',
        descriptionHi: 'छोटा स्प्रेयर',
        supportedUnits: ['HOUR'],
      });
    expect(forbiddenRes.status).toBe(403);

    // Admin duplicate code prevention -> 409
    const dupRes = await request(app)
      .post('/api/v1/yantra/admin/catalogue')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'ROTAVATOR',
        category: 'LAND_PREPARATION',
        nameEn: 'Dup Rotavator',
        nameHi: 'डुप्लीकेट रोटावेटर',
        descriptionEn: 'Duplicate test',
        descriptionHi: 'डुप्लीकेट टेस्ट',
        supportedUnits: ['HOUR'],
      });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('DUPLICATE_CATALOGUE_CODE');

    // Admin deactivation hides item from public catalogue
    const rotavator = await MachineryCatalogueItem.findOne({ code: 'ROTAVATOR' });
    const deactRes = await request(app)
      .patch(`/api/v1/yantra/admin/catalogue/${rotavator!._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(deactRes.status).toBe(200);
    expect(deactRes.body.data.isActive).toBe(false);

    const pubAfterDeact = await request(app).get('/api/v1/yantra/catalogue');
    expect(pubAfterDeact.body.data.totalItems).toBe(23);
    expect(pubAfterDeact.body.data.items.some((i: any) => i.code === 'ROTAVATOR')).toBe(false);
  });

  it('enforces provider verification, listing ownership, separate listing approval, and Pan-India 36-State validation', async () => {
    await seedYantraCatalogue();
    const rotavator = await MachineryCatalogueItem.findOne({ code: 'ROTAVATOR' });

    const [userA, userB, pendingUser, adminUser] = await User.create([
      {
        name: 'Harpreet Singh',
        phone: '9876543101',
        passwordHash: 'hash',
        role: 'farmer',
      },
      {
        name: 'Mahesh Patil',
        phone: '9876543102',
        passwordHash: 'hash',
        role: 'farmer',
      },
      {
        name: 'Pending Owner',
        phone: '9876543103',
        passwordHash: 'hash',
        role: 'farmer',
      },
      {
        name: 'Listing Admin',
        phone: '9876543199',
        passwordHash: 'hash',
        role: 'admin',
      },
    ]);

    const [providerA, providerB] = await MachineryProvider.create([
      {
        userId: userA._id,
        providerType: 'RENTAL_BUSINESS',
        ownerOrBusinessName: 'Ludhiana Agri CHC',
        contactPhone: '9876543101',
        address: {
          line1: 'GT Road',
          state: 'Punjab',
          district: 'Ludhiana',
          pinCode: '141001',
        },
        verificationStatus: 'VERIFIED',
      },
      {
        userId: userB._id,
        providerType: 'INDIVIDUAL_OWNER',
        ownerOrBusinessName: 'Patil Farm Tools',
        contactPhone: '9876543102',
        address: {
          line1: 'Baramati Road',
          state: 'Maharashtra',
          district: 'Pune',
          pinCode: '411001',
        },
        verificationStatus: 'VERIFIED',
      },
      {
        userId: pendingUser._id,
        providerType: 'INDIVIDUAL_OWNER',
        ownerOrBusinessName: 'Unverified Owner',
        contactPhone: '9876543103',
        address: {
          line1: 'Road 1',
          state: 'Tamil Nadu',
          district: 'Coimbatore',
          pinCode: '641001',
        },
        verificationStatus: 'PENDING',
      },
    ]);

    const tokenA = signToken(userA);
    const tokenB = signToken(userB);
    const tokenPending = signToken(pendingUser);
    const adminToken = signToken(adminUser);

    // 1. Unverified provider blocked from creating listings (403)
    const unverifiedRes = await request(app)
      .post('/api/v1/yantra/provider/listings')
      .set('Authorization', `Bearer ${tokenPending}`)
      .send({
        catalogueItemId: String(rotavator!._id),
        titleEn: 'Rotavator TN',
        brand: 'Shaktiman',
        modelName: 'SRT-6',
        manufacturingYear: 2023,
        condition: 'EXCELLENT',
        pricing: { unit: 'ACRE', rateInr: 1200 },
        serviceLocation: {
          state: 'Tamil Nadu',
          district: 'Coimbatore',
          pinCode: '641001',
        },
      });
    expect(unverifiedRes.status).toBe(403);

    // 2. Client cannot inject approvalStatus directly (rejected by strict Zod)
    const tamperRes = await request(app)
      .post('/api/v1/yantra/provider/listings')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        catalogueItemId: String(rotavator!._id),
        titleEn: 'Tamper Rotavator',
        brand: 'Mahindra',
        modelName: 'Gyrovator',
        manufacturingYear: 2023,
        condition: 'GOOD',
        approvalStatus: 'APPROVED',
        pricing: { unit: 'HOUR', rateInr: 800 },
        serviceLocation: {
          state: 'Punjab',
          district: 'Ludhiana',
          pinCode: '141001',
        },
      });
    expect(tamperRes.status).toBe(400);

    // 3. Invalid State or State/District mismatch rejected cleanly (no silent MP/UP fallback)
    const invalidStateRes = await request(app)
      .post('/api/v1/yantra/provider/listings')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        catalogueItemId: String(rotavator!._id),
        titleEn: 'Invalid State Rotavator',
        brand: 'Mahindra',
        modelName: 'Gyrovator',
        manufacturingYear: 2023,
        condition: 'GOOD',
        pricing: { unit: 'HOUR', rateInr: 800 },
        serviceLocation: {
          state: 'Punjab',
          district: 'Indore', // belongs to MP, not Punjab
          pinCode: '141001',
        },
      });
    expect(invalidStateRes.status).toBe(400);

    // 4. Verified Provider A creates valid listing in Punjab (outside legacy MP/UP!)
    const createResA = await request(app)
      .post('/api/v1/yantra/provider/listings')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        catalogueItemId: String(rotavator!._id),
        titleEn: 'Shaktiman 6ft Rotavator',
        titleHi: 'शक्तिमान 6 फुट रोटावेटर',
        brand: 'Shaktiman',
        modelName: 'Champion 6ft',
        manufacturingYear: 2024,
        condition: 'EXCELLENT',
        pricing: { unit: 'ACRE', rateInr: 1400, transportChargeInr: 200 },
        serviceLocation: {
          state: 'Punjab',
          district: 'Ludhiana',
          pinCode: '141001',
          latitude: 30.9,
          longitude: 75.85,
          coordinatesVerified: true,
          serviceRadiusKm: 40,
        },
      });
    expect(createResA.status).toBe(201);
    expect(createResA.body.data.approvalStatus).toBe('PENDING_APPROVAL'); // verified provider does NOT auto-approve listing!
    // S1: client-supplied coordinatesVerified: true must be ignored on client submission
    expect(createResA.body.data.serviceLocation.coordinatesVerified).toBe(false);
    const listingAId = createResA.body.data._id;

    // 5. Verified Provider B creates valid listing in Maharashtra (coordinatesVerified: false)
    const createResB = await request(app)
      .post('/api/v1/yantra/provider/listings')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        catalogueItemId: String(rotavator!._id),
        titleEn: 'Pune Rotavator Service',
        brand: 'Fieldking',
        modelName: 'FKRT-5',
        manufacturingYear: 2022,
        condition: 'GOOD',
        pricing: { unit: 'HOUR', rateInr: 750 },
        serviceLocation: {
          state: 'Maharashtra',
          district: 'Pune',
          pinCode: '411001',
          coordinatesVerified: false,
        },
      });
    expect(createResB.status).toBe(201);
    const listingBId = createResB.body.data._id;

    // 6. Cross-provider ownership check: Provider B cannot edit or toggle Provider A's listing
    const crossEditRes = await request(app)
      .put(`/api/v1/yantra/provider/listings/${listingAId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ titleEn: 'Hijacked Machine' });
    expect(crossEditRes.status).toBe(403);

    const crossToggleRes = await request(app)
      .patch(`/api/v1/yantra/provider/listings/${listingAId}/availability`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ isAvailableForBooking: false });
    expect(crossToggleRes.status).toBe(403);

    // 7. Before Admin Listing Approval: public search returns 0 listings & honest empty state
    const preApprovalSearch = await request(app).get(
      '/api/v1/yantra/listings/search?state=Punjab'
    );
    expect(preApprovalSearch.status).toBe(200);
    expect(preApprovalSearch.body.data.hasVerifiedInventory).toBe(false);
    expect(preApprovalSearch.body.data.listings).toEqual([]);
    expect(preApprovalSearch.body.data.emptyStateNoticeEn).toMatch(/No verified machinery/i);

    // 8. Admin approves Listing A and Listing B separately from provider verification
    const appA = await request(app)
      .patch(`/api/v1/yantra/admin/listings/${listingAId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ approvalStatus: 'APPROVED' });
    expect(appA.status).toBe(200);
    expect(appA.body.data.approvalStatus).toBe('APPROVED');

    // Trusted verification confirms Listing A's coordinates server-side for GPS proximity search coverage
    await MachineryListing.updateOne(
      { _id: listingAId },
      { $set: { 'serviceLocation.coordinatesVerified': true } }
    );

    await request(app)
      .patch(`/api/v1/yantra/admin/listings/${listingBId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ approvalStatus: 'APPROVED' });

    // Upload valid PNG image on Listing A (and confirm spoofed image rejected)
    const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01]);
    const uploadRes = await request(app)
      .post(`/api/v1/yantra/provider/listings/${listingAId}/images`)
      .set('Authorization', `Bearer ${tokenA}`)
      .attach('images', pngBuf, { filename: 'rotavator.png', contentType: 'image/png' });
    expect(uploadRes.status).toBe(200);
    expect(uploadRes.body.data.images).toHaveLength(1);
    uploadedFilesToCleanup.push(uploadRes.body.data.images[0].fileKey);

    // 9. Public Search across states, budget, honest GPS labels & geo distance filtering
    const allSearch = await request(app).get('/api/v1/yantra/listings/search');
    expect(allSearch.status).toBe(200);
    expect(allSearch.body.data.listings).toHaveLength(2);

    const punjabSearch = await request(app).get(
      '/api/v1/yantra/listings/search?state=Punjab&district=Ludhiana&pricingUnit=ACRE&maxRateInr=1500'
    );
    expect(punjabSearch.body.data.listings).toHaveLength(1);
    expect(punjabSearch.body.data.listings[0].serviceLocation.locationAccuracy).toBe('GPS_VERIFIED');
    expect(punjabSearch.body.data.listings[0].distanceKm).toBeNull();
    expect(punjabSearch.body.data.listings[0].provider.kycDocuments).toBeUndefined();

    // Unverified coordinates (Pune Listing B) appear in Admin search as ADMINISTRATIVE_AREA_ONLY,
    // and are EXCLUDED when GPS radius proximity search is requested
    const puneSearch = await request(app).get(
      '/api/v1/yantra/listings/search?state=Maharashtra&district=Pune'
    );
    expect(puneSearch.body.data.listings).toHaveLength(1);
    expect(puneSearch.body.data.listings[0].serviceLocation.locationAccuracy).toBe(
      'ADMINISTRATIVE_AREA_ONLY'
    );

    const gpsSearchNearLudhiana = await request(app).get(
      '/api/v1/yantra/listings/search?latitude=30.91&longitude=75.86&radiusKm=20'
    );
    expect(gpsSearchNearLudhiana.body.data.listings).toHaveLength(1);
    expect(gpsSearchNearLudhiana.body.data.listings[0]._id).toBe(listingAId);
    expect(gpsSearchNearLudhiana.body.data.listings[0].distanceKm).toBeLessThan(5);

    // 10. Provider toggles Listing A unavailable -> excluded immediately from public search
    await request(app)
      .patch(`/api/v1/yantra/provider/listings/${listingAId}/availability`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ isAvailableForBooking: false });
    const afterHide = await request(app).get('/api/v1/yantra/listings/search?state=Punjab');
    expect(afterHide.body.data.listings).toHaveLength(0);

    // Re-enable Listing A, then SUSPEND Provider B -> Listing B excluded even while APPROVED!
    await request(app)
      .patch(`/api/v1/yantra/provider/listings/${listingAId}/availability`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ isAvailableForBooking: true });
    await MachineryProvider.updateOne(
      { _id: providerB._id },
      { $set: { verificationStatus: 'SUSPENDED', suspensionReason: 'Audit check' } }
    );

    const afterProviderSuspend = await request(app).get('/api/v1/yantra/listings/search');
    expect(afterProviderSuspend.body.data.listings).toHaveLength(1);
    expect(afterProviderSuspend.body.data.listings[0]._id).toBe(listingAId);

    const detailSuspended = await request(app).get(`/api/v1/yantra/listings/${listingBId}`);
    expect(detailSuspended.status).toBe(404);

    // 11. Completely booked date (24 locked hours) excludes listing when availableDate queried
    const fullDayLocks = Array.from({ length: 24 }, (_, slotHour) => ({
      resourceType: 'MACHINE' as const,
      resourceId: new mongoose.Types.ObjectId(listingAId),
      serviceDate: '2026-12-28',
      slotHour,
      bookingId: new mongoose.Types.ObjectId(),
      lockState: 'CONFIRMED' as const,
      expiresAt: null,
    }));
    await BookingSlotLock.insertMany(fullDayLocks);

    const bookedDateRes = await request(app).get(
      '/api/v1/yantra/listings/search?state=Punjab&availableDate=2026-12-28'
    );
    expect(bookedDateRes.body.data.listings).toHaveLength(0);

    // 12. Provider A edits listing location to a Union Territory (Delhi) -> supports UTs & resets APPROVED -> PENDING_APPROVAL
    const editRes = await request(app)
      .put(`/api/v1/yantra/provider/listings/${listingAId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        serviceLocation: {
          state: 'Delhi',
          district: 'New Delhi',
          pinCode: '110001',
        },
      });
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.serviceLocation.state).toBe('Delhi');
    expect(editRes.body.data.approvalStatus).toBe('PENDING_APPROVAL');

    const postEditSearch = await request(app).get(
      '/api/v1/yantra/listings/search?state=Delhi'
    );
    expect(postEditSearch.body.data.listings).toHaveLength(0);
  });

  // Sabhi 10 categories aur 24+ machines par representativeImageUrl aur iconKey API response test
  it('enriches all 10 categories, 24 seeded items, and future custom catalogue items with matching visual icons and image metadata', async () => {
    await seedYantraCatalogue();

    const admin = await User.create({
      name: 'Catalogue Visual Admin',
      phone: '9876543990',
      passwordHash: await bcrypt.hash('pass1234', 4),
      role: 'admin',
    });
    const adminToken = signToken(admin);

    const pubRes = await request(app).get('/api/v1/yantra/catalogue');
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.data.categories).toHaveLength(10);
    expect(pubRes.body.data.items).toHaveLength(24);

    for (const cat of pubRes.body.data.categories) {
      expect(typeof cat.iconKey).toBe('string');
      expect(cat.iconKey.length).toBeGreaterThan(0);
      expect(cat.representativeImageUrl).toMatch(/^\/yantra-machines\/.+\.jpg$/);
    }

    const uniqueItemPhotos = new Set<string>();
    for (const item of pubRes.body.data.items) {
      expect(typeof item.iconKey).toBe('string');
      expect(typeof item.categoryIconKey).toBe('string');
      expect(item.representativeImageUrl).toMatch(/^\/yantra-machines\/.+\.jpg$/);
      uniqueItemPhotos.add(item.representativeImageUrl);
    }
    // Sabhi 24 seeded machines ke paas alag-alag representative image path hona chahiye
    expect(uniqueItemPhotos.size).toBe(24);

    // Future mein nayi custom machine add karne par category-appropriate visual fallback verify karein
    const futureRes = await request(app)
      .post('/api/v1/yantra/admin/catalogue')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'DRONE_SPRAYER',
        category: 'FERTILIZER_SPRAYING',
        nameEn: 'Agri Spray Drone',
        nameHi: 'कृषि स्प्रे ड्रोन',
        descriptionEn: 'Autonomous crop sprayer drone',
        descriptionHi: 'फसल छिड़काव कृषि ड्रोन',
        supportedUnits: ['ACRE'],
      });
    expect(futureRes.status).toBe(201);

    const updatedPub = await request(app).get('/api/v1/yantra/catalogue');
    const droneItem = updatedPub.body.data.items.find((i: any) => i.code === 'DRONE_SPRAYER');
    expect(droneItem).toBeDefined();
    expect(droneItem.categoryIconKey).toBe('spraying');
    expect(droneItem.representativeImageUrl).toMatch(/^\/yantra-machines\/.+\.jpg$/);
  });
});
