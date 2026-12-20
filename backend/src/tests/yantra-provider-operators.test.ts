import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import fs from 'fs';
import path from 'path';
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
import { YantraAuditLog } from '../models/YantraAuditLog';
import { seedYantraCatalogue } from '../seed/seed-yantra-catalogue';
import { PRIVATE_KYC_UPLOAD_DIR } from '../modules/yantra/storage.service';

const app = createApp();

function signToken(user: { _id: unknown; phone: string; role: string }) {
  return jwt.sign(
    { userId: String(user._id), phone: user.phone, role: user.role },
    config.JWT_SECRET,
    { expiresIn: '1h' }
  );
}

const VALID_PDF_BUFFER = Buffer.from('%PDF-1.4\n%KrishiYantraKycTest\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');
const VALID_PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);
const SPOOFED_EXECUTABLE_BUFFER = Buffer.from('#!/bin/sh\nrm -rf /\n');

describe('Krishi Yantra — Prompt 3 Provider Registration, KYC & Operator Management', () => {
  const initialKycFiles = new Set<string>(
    fs.existsSync(PRIVATE_KYC_UPLOAD_DIR) ? fs.readdirSync(PRIVATE_KYC_UPLOAD_DIR) : []
  );

  afterAll(() => {
    if (!fs.existsSync(PRIVATE_KYC_UPLOAD_DIR)) return;
    for (const fileName of fs.readdirSync(PRIVATE_KYC_UPLOAD_DIR)) {
      if (!initialKycFiles.has(fileName)) {
        fs.rmSync(path.join(PRIVATE_KYC_UPLOAD_DIR, fileName), { force: true });
      }
    }
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      MachineryCategory.deleteMany({}),
      MachineryCatalogueItem.deleteMany({}),
      MachineryProvider.deleteMany({}),
      MachineryOperator.deleteMany({}),
      MachineryListing.deleteMany({}),
      YantraAuditLog.deleteMany({}),
    ]);
    await seedYantraCatalogue();
  });

  it('handles provider registration, duplicate prevention, Pan-India location validation, self-verify rejection, private KYC security, and admin verification/rejection', async () => {
    const farmerA = await User.create({
      name: 'Rajinder Singh',
      phone: '9876500001',
      passwordHash: 'hash_a',
      role: 'farmer',
    });
    const farmerB = await User.create({
      name: 'Suresh Patil',
      phone: '9876500002',
      passwordHash: 'hash_b',
      role: 'farmer',
    });
    const adminUser = await User.create({
      name: 'Krishi Admin',
      phone: '9876500099',
      passwordHash: 'hash_admin',
      role: 'admin',
    });

    const tokenA = signToken(farmerA);
    const tokenB = signToken(farmerB);
    const adminToken = signToken(adminUser);

    // Reject client attempt to inject verificationStatus on registration
    const spoofReg = await request(app)
      .post('/api/v1/yantra/providers/register')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        providerType: 'RENTAL_BUSINESS',
        ownerOrBusinessName: 'Bathinda CHC Services',
        contactPhone: '9876500001',
        verificationStatus: 'VERIFIED',
        address: {
          line1: 'Goniana Road',
          state: 'Punjab',
          district: 'Bathinda',
          pinCode: '151001',
        },
      });
    expect(spoofReg.status).toBe(400);

    // Reject invalid Indian mobile numbers on registration (both contactPhone & altPhone)
    const badPhoneReg = await request(app)
      .post('/api/v1/yantra/providers/register')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        providerType: 'RENTAL_BUSINESS',
        ownerOrBusinessName: 'Bathinda CHC Services',
        contactPhone: '12345',
        address: {
          line1: 'Goniana Road',
          state: 'Punjab',
          district: 'Bathinda',
          pinCode: '151001',
        },
      });
    expect(badPhoneReg.status).toBe(400);

    const badAltPhoneReg = await request(app)
      .post('/api/v1/yantra/providers/register')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        providerType: 'RENTAL_BUSINESS',
        ownerOrBusinessName: 'Bathinda CHC Services',
        contactPhone: '9876500001',
        altPhone: '5123456789',
        address: {
          line1: 'Goniana Road',
          state: 'Punjab',
          district: 'Bathinda',
          pinCode: '151001',
        },
      });
    expect(badAltPhoneReg.status).toBe(400);

    // Reject mismatched state/district hierarchy
    const badLocReg = await request(app)
      .post('/api/v1/yantra/providers/register')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        providerType: 'RENTAL_BUSINESS',
        ownerOrBusinessName: 'Bathinda CHC Services',
        contactPhone: '9876500001',
        address: {
          line1: 'Goniana Road',
          state: 'Punjab',
          district: 'Nagpur',
          pinCode: '151001',
        },
      });
    expect(badLocReg.status).toBe(400);

    // Register RENTAL_BUSINESS in Punjab validly
    const regA = await request(app)
      .post('/api/v1/yantra/providers/register')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        providerType: 'RENTAL_BUSINESS',
        ownerOrBusinessName: 'Bathinda CHC Services',
        contactPhone: '9876500001',
        address: {
          line1: 'Goniana Road, Ward 4',
          state: 'Punjab',
          district: 'Bathinda',
          tehsil: 'Bathinda',
          pinCode: '151001',
        },
        serviceRadiusKm: 40,
      });
    expect(regA.status).toBe(201);
    expect(regA.body.data.verificationStatus).toBe('PENDING');
    expect(regA.body.data.locationLabel).toBe('ADMINISTRATIVE_AREA_ONLY');
    const providerAId = String(regA.body.data._id);

    // User.role must remain 'farmer' unchanged
    const refreshedUserA = await User.findById(farmerA._id);
    expect(refreshedUserA?.role).toBe('farmer');

    // Duplicate registration for same user is rejected cleanly with 409
    const dupReg = await request(app)
      .post('/api/v1/yantra/providers/register')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        providerType: 'INDIVIDUAL_OWNER',
        ownerOrBusinessName: 'Second Profile',
        contactPhone: '9876500001',
        address: {
          line1: 'Main Road',
          state: 'Punjab',
          district: 'Bathinda',
          pinCode: '151001',
        },
      });
    expect(dupReg.status).toBe(409);

    // Admin verifies cannot approve RENTAL_BUSINESS without KYC documents
    const verifyNoDocs = await request(app)
      .patch(`/api/v1/yantra/admin/providers/${providerAId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verificationStatus: 'VERIFIED' });
    expect(verifyNoDocs.status).toBe(400);

    // Reject spoofed/invalid KYC upload (executable bytes claiming image/jpeg)
    const spoofUpload = await request(app)
      .post('/api/v1/yantra/providers/me/documents')
      .set('Authorization', `Bearer ${tokenA}`)
      .field('docType', 'IDENTITY_ID')
      .attach('document', SPOOFED_EXECUTABLE_BUFFER, {
        filename: 'fake.jpg',
        contentType: 'image/jpeg',
      });
    expect(spoofUpload.status).toBe(400);

    // Reject oversized (> 2 MB) PDF upload
    const oversizedBuf = Buffer.concat([VALID_PDF_BUFFER, Buffer.alloc(2 * 1024 * 1024 + 50, 'a')]);
    const oversizedUpload = await request(app)
      .post('/api/v1/yantra/providers/me/documents')
      .set('Authorization', `Bearer ${tokenA}`)
      .field('docType', 'IDENTITY_ID')
      .attach('document', oversizedBuf, {
        filename: 'huge.pdf',
        contentType: 'application/pdf',
      });
    expect(oversizedUpload.status).toBe(400);

    // Valid KYC upload 1: IDENTITY_ID (PDF)
    const uploadId = await request(app)
      .post('/api/v1/yantra/providers/me/documents')
      .set('Authorization', `Bearer ${tokenA}`)
      .field('docType', 'IDENTITY_ID')
      .attach('document', VALID_PDF_BUFFER, {
        filename: 'aadhaar_id.pdf',
        contentType: 'application/pdf',
      });
    expect(uploadId.status).toBe(201);
    const idDocId = String(uploadId.body.data.docId);
    expect(uploadId.body.data.fileKey).toBeUndefined();
    expect(uploadId.body.data.publicUrl).toBeUndefined();

    // Still missing CHC_REGISTRATION for RENTAL_BUSINESS
    const verifyMissingBusinessDoc = await request(app)
      .patch(`/api/v1/yantra/admin/providers/${providerAId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verificationStatus: 'VERIFIED' });
    expect(verifyMissingBusinessDoc.status).toBe(400);

    // Valid KYC upload 2: CHC_REGISTRATION (PNG)
    const uploadChc = await request(app)
      .post('/api/v1/yantra/providers/me/documents')
      .set('Authorization', `Bearer ${tokenA}`)
      .field('docType', 'CHC_REGISTRATION')
      .attach('document', VALID_PNG_BUFFER, {
        filename: 'chc_cert.png',
        contentType: 'image/png',
      });
    expect(uploadChc.status).toBe(201);
    const chcDocId = String(uploadChc.body.data.docId);

    // Verify private KYC file is NEVER exposed statically even if someone guesses fileKey
    const rawProv = await MachineryProvider.findById(providerAId).select('+kycDocuments').lean();
    const leakedKey = rawProv?.kycDocuments?.[0]?.fileKey;
    expect(leakedKey).toBeTruthy();
    const staticAttempt = await request(app).get(`/uploads/yantra/kyc/${leakedKey}`);
    expect(staticAttempt.status).toBe(404);

    // Farmer B / other user CANNOT access Provider A's KYC file (403)
    const unauthKycRead = await request(app)
      .get(`/api/v1/yantra/providers/${providerAId}/documents/${idDocId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(unauthKycRead.status).toBe(403);

    const nonAdminRouteAttempt = await request(app)
      .get(`/api/v1/yantra/admin/providers/${providerAId}/documents/${idDocId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(nonAdminRouteAttempt.status).toBe(403);

    // Provider A owner CAN retrieve private KYC file
    const ownerRead = await request(app)
      .get(`/api/v1/yantra/providers/me/documents/${idDocId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(ownerRead.status).toBe(200);
    expect(ownerRead.headers['content-type']).toContain('application/pdf');
    expect(ownerRead.headers['x-content-type-options']).toBe('nosniff');
    expect(ownerRead.headers['cache-control']).toBe('no-store');
    expect(Buffer.compare(ownerRead.body, VALID_PDF_BUFFER)).toBe(0);

    // Admin CAN list applications, inspect details, and retrieve private KYC file
    const adminList = await request(app)
      .get('/api/v1/yantra/admin/providers?verificationStatus=PENDING')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminList.status).toBe(200);
    expect(adminList.body.data.providers.length).toBe(1);
    expect(adminList.body.data.providers[0].kycDocumentCount).toBe(2);

    const adminDetail = await request(app)
      .get(`/api/v1/yantra/admin/providers/${providerAId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminDetail.status).toBe(200);
    expect(adminDetail.body.data.kycDocuments[0].fileKey).toBeUndefined();

    const adminReadKyc = await request(app)
      .get(`/api/v1/yantra/admin/providers/${providerAId}/documents/${chcDocId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminReadKyc.status).toBe(200);
    expect(Buffer.compare(adminReadKyc.body, VALID_PNG_BUFFER)).toBe(0);

    // Provider cannot verify themselves
    const selfVerify = await request(app)
      .patch(`/api/v1/yantra/admin/providers/${providerAId}/verify`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ verificationStatus: 'VERIFIED' });
    expect(selfVerify.status).toBe(403);

    // Admin rejection requires non-empty reason
    const rejectNoReason = await request(app)
      .patch(`/api/v1/yantra/admin/providers/${providerAId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verificationStatus: 'REJECTED' });
    expect(rejectNoReason.status).toBe(400);

    const rejectOk = await request(app)
      .patch(`/api/v1/yantra/admin/providers/${providerAId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verificationStatus: 'REJECTED', reason: 'Please update complete street address.' });
    expect(rejectOk.status).toBe(200);
    expect(rejectOk.body.data.verificationStatus).toBe('REJECTED');
    expect(rejectOk.body.data.rejectionReason).toContain('complete street address');

    // Reject invalid phone numbers on profile update (HTTP 400)
    const badPhoneUpdate = await request(app)
      .put('/api/v1/yantra/providers/me')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ contactPhone: '0987654321' });
    expect(badPhoneUpdate.status).toBe(400);

    // Provider updates profile & resubmits
    const updRes = await request(app)
      .put('/api/v1/yantra/providers/me')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        address: {
          line1: 'Plot 18, Goniana Road, Ward 4',
        },
      });
    expect(updRes.status).toBe(200);

    const resubRes = await request(app)
      .post('/api/v1/yantra/providers/me/resubmit')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ note: 'Updated plot number in address.' });
    expect(resubRes.status).toBe(200);
    expect(resubRes.body.data.verificationStatus).toBe('PENDING');

    // Admin approves verification
    const verifyOk = await request(app)
      .patch(`/api/v1/yantra/admin/providers/${providerAId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verificationStatus: 'VERIFIED' });
    expect(verifyOk.status).toBe(200);
    expect(verifyOk.body.data.verificationStatus).toBe('VERIFIED');

    // Once VERIFIED, provider cannot delete submitted KYC document (403)
    const delAfterVerify = await request(app)
      .delete(`/api/v1/yantra/providers/me/documents/${idDocId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(delAfterVerify.status).toBe(403);

    // Confirm sensitive audit logs exist without exposing binary buffers
    const auditActions = await YantraAuditLog.find({ targetId: providerAId }).lean();
    const actionSet = new Set(auditActions.map((a) => a.actionType));
    expect(actionSet.has('PROVIDER_REGISTER')).toBe(true);
    expect(actionSet.has('KYC_UPLOAD')).toBe(true);
    expect(actionSet.has('KYC_ACCESS')).toBe(true);
    expect(actionSet.has('PROVIDER_REJECT')).toBe(true);
    expect(actionSet.has('PROVIDER_RESUBMIT')).toBe(true);
    expect(actionSet.has('PROVIDER_VERIFY')).toBe(true);
  });

  it('enforces operator ownership, skill validation, leave/blocked dates, license privacy, and immediate listing hiding upon provider suspension', async () => {
    const userA = await User.create({
      name: 'Owner A',
      phone: '9876511111',
      passwordHash: 'hash_a',
      role: 'farmer',
    });
    const userB = await User.create({
      name: 'Owner B',
      phone: '9876522222',
      passwordHash: 'hash_b',
      role: 'farmer',
    });
    const adminUser = await User.create({
      name: 'Admin Reviewer',
      phone: '9876599999',
      passwordHash: 'hash_ad',
      role: 'admin',
    });

    const tokenA = signToken(userA);
    const tokenB = signToken(userB);
    const adminToken = signToken(adminUser);

    // Register & KYC verify Provider A (Maharashtra) and Provider B (Delhi UT)
    const regA = await request(app)
      .post('/api/v1/yantra/providers/register')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        providerType: 'INDIVIDUAL_OWNER',
        ownerOrBusinessName: 'Patil Farm Machinery',
        contactPhone: '9876511111',
        address: {
          line1: 'Taluka Road',
          state: 'Maharashtra',
          district: 'Nagpur',
          pinCode: '441002',
        },
      });
    const providerAId = String(regA.body.data._id);

    await request(app)
      .post('/api/v1/yantra/providers/me/documents')
      .set('Authorization', `Bearer ${tokenA}`)
      .field('docType', 'IDENTITY_ID')
      .attach('document', VALID_PNG_BUFFER, { filename: 'id.png', contentType: 'image/png' });

    await request(app)
      .patch(`/api/v1/yantra/admin/providers/${providerAId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verificationStatus: 'VERIFIED' });

    const regB = await request(app)
      .post('/api/v1/yantra/providers/register')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        providerType: 'INDIVIDUAL_OWNER',
        ownerOrBusinessName: 'Delhi Agro Unit',
        contactPhone: '9876522222',
        address: {
          line1: 'Connaught Circus Service Lane',
          state: 'Delhi',
          district: 'New Delhi',
          pinCode: '110001',
        },
      });
    expect(regB.status).toBe(201);

    const tractorItem = await MachineryCatalogueItem.findOne({ code: 'STANDARD_TRACTOR' });
    const rotavatorItem = await MachineryCatalogueItem.findOne({ code: 'ROTAVATOR' });
    expect(tractorItem).toBeTruthy();
    expect(rotavatorItem).toBeTruthy();

    // Deactivate one item to test invalid skill rejection
    await MachineryCatalogueItem.updateOne({ _id: rotavatorItem!._id }, { $set: { isActive: false } });

    // Reject client-supplied providerId in strict schema
    const spoofOp = await request(app)
      .post('/api/v1/yantra/operators')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        providerId: new mongoose.Types.ObjectId().toString(),
        fullName: 'Mahesh Yadav',
        phone: '9876511112',
        skilledCatalogueIds: [String(tractorItem!._id)],
      });
    expect(spoofOp.status).toBe(400);

    // Reject inactive/non-existent machine skill
    const badSkillOp = await request(app)
      .post('/api/v1/yantra/operators')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        fullName: 'Mahesh Yadav',
        phone: '9876511112',
        skilledCatalogueIds: [String(rotavatorItem!._id)],
      });
    expect(badSkillOp.status).toBe(400);

    // Reject nonexistent ObjectId skill
    const missingSkillOp = await request(app)
      .post('/api/v1/yantra/operators')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        fullName: 'Mahesh Yadav',
        phone: '9876511112',
        skilledCatalogueIds: [new mongoose.Types.ObjectId().toString()],
      });
    expect(missingSkillOp.status).toBe(400);

    // Create valid operator for Provider A with private licenseNumber
    const createOp = await request(app)
      .post('/api/v1/yantra/operators')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        fullName: 'Mahesh Yadav',
        phone: '9876511112',
        experienceYears: 6,
        licenseNumber: 'MH31-2019-9988776',
        skilledCatalogueIds: [String(tractorItem!._id)],
        blockedDates: [{ date: '2026-12-20', reason: 'Family wedding' }],
      });
    expect(createOp.status).toBe(201);
    expect(createOp.body.data.licenseNumber).toBeUndefined();
    expect(createOp.body.data.hasLicenseOnFile).toBe(true);
    const opAId = String(createOp.body.data._id);

    // List Provider A operators (licenseNumber must stay private)
    const listOpsA = await request(app)
      .get('/api/v1/yantra/operators')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(listOpsA.status).toBe(200);
    expect(listOpsA.body.data.total).toBe(1);
    expect(listOpsA.body.data.operators[0].licenseNumber).toBeUndefined();
    expect(listOpsA.body.data.operators[0].hasLicenseOnFile).toBe(true);

    // Cross-provider isolation: Provider B cannot read, update, or modify availability of Provider A's operator
    const bGetOp = await request(app)
      .get(`/api/v1/yantra/operators/${opAId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(bGetOp.status).toBe(403);

    const bPutOp = await request(app)
      .put(`/api/v1/yantra/operators/${opAId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ fullName: 'Hijacked Name' });
    expect(bPutOp.status).toBe(403);

    const bPatchOp = await request(app)
      .patch(`/api/v1/yantra/operators/${opAId}/availability`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ status: 'INACTIVE' });
    expect(bPatchOp.status).toBe(403);

    // Provider A updates operator details & blocked dates
    const updOp = await request(app)
      .put(`/api/v1/yantra/operators/${opAId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        fullName: 'Mahesh K. Yadav',
        experienceYears: 7,
      });
    expect(updOp.status).toBe(200);
    expect(updOp.body.data.fullName).toBe('Mahesh K. Yadav');
    expect(updOp.body.data.licenseNumber).toBeUndefined();

    // Invalid calendar date rejected cleanly (Feb 30)
    const badLeaveDate = await request(app)
      .patch(`/api/v1/yantra/operators/${opAId}/availability`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        addBlockedDates: [{ date: '2026-02-30', reason: 'Invalid' }],
      });
    expect(badLeaveDate.status).toBe(400);

    const leaveUpd = await request(app)
      .patch(`/api/v1/yantra/operators/${opAId}/availability`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        status: 'ON_LEAVE',
        addBlockedDates: [{ date: '2026-12-21', reason: 'Rest day' }],
        removeBlockedDates: ['2026-12-20'],
      });
    expect(leaveUpd.status).toBe(200);
    expect(leaveUpd.body.data.status).toBe('ON_LEAVE');
    expect(leaveUpd.body.data.blockedDates).toEqual([{ date: '2026-12-21', reason: 'Rest day' }]);

    // Verify provider verification did NOT auto-approve any listing; create and approve a listing
    const createListing = await request(app)
      .post('/api/v1/yantra/provider/listings')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        catalogueItemId: String(tractorItem!._id),
        titleEn: 'Mahindra 575 Tractor with Operator',
        brand: 'Mahindra',
        modelName: '575 DI',
        manufacturingYear: 2023,
        condition: 'EXCELLENT',
        pricing: { unit: 'HOUR', rateInr: 700 },
        serviceLocation: {
          state: 'Maharashtra',
          district: 'Nagpur',
          pinCode: '441002',
        },
        assignedOperatorIds: [opAId],
      });
    expect(createListing.status).toBe(201);
    expect(createListing.body.data.approvalStatus).toBe('PENDING_APPROVAL');
    const listingId = String(createListing.body.data._id);

    // Must not appear publicly before independent admin listing approval
    const searchBeforeApprove = await request(app).get(
      '/api/v1/yantra/listings/search?state=Maharashtra'
    );
    expect(searchBeforeApprove.body.data.listings.length).toBe(0);

    // Approve listing
    const approveListing = await request(app)
      .patch(`/api/v1/yantra/admin/listings/${listingId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ approvalStatus: 'APPROVED' });
    expect(approveListing.status).toBe(200);

    const searchAfterApprove = await request(app).get(
      '/api/v1/yantra/listings/search?state=Maharashtra'
    );
    expect(searchAfterApprove.body.data.listings.length).toBe(1);

    // Now admin SUSPENDS verified Provider A
    const suspendRes = await request(app)
      .patch(`/api/v1/yantra/admin/providers/${providerAId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verificationStatus: 'SUSPENDED', reason: 'Complaint investigation pending.' });
    expect(suspendRes.status).toBe(200);
    expect(suspendRes.body.data.verificationStatus).toBe('SUSPENDED');

    // Existing approved listing MUST disappear immediately from public search & details
    const searchAfterSuspend = await request(app).get(
      '/api/v1/yantra/listings/search?state=Maharashtra'
    );
    expect(searchAfterSuspend.status).toBe(200);
    expect(searchAfterSuspend.body.data.listings.length).toBe(0);

    const detailAfterSuspend = await request(app).get(`/api/v1/yantra/listings/${listingId}`);
    expect(detailAfterSuspend.status).toBe(404);

    // Suspended provider cannot mutate profile, self-resubmit, mutate operators, or create listings
    const suspendedProfilePut = await request(app)
      .put('/api/v1/yantra/providers/me')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ contactPhone: '9876500098' });
    expect(suspendedProfilePut.status).toBe(403);

    const suspendedResubmit = await request(app)
      .post('/api/v1/yantra/providers/me/resubmit')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({});
    expect(suspendedResubmit.status).toBe(403);

    const suspendedOpUpdate = await request(app)
      .patch(`/api/v1/yantra/operators/${opAId}/availability`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: 'ACTIVE' });
    expect(suspendedOpUpdate.status).toBe(403);
  });
});
