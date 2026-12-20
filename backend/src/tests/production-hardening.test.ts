import { describe, it, expect, beforeEach, afterEach, afterAll, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../app';
import {
  config,
  parseCorsOrigins,
  resolveTrustProxySetting,
  resolveYantraUploadRoot,
  validateEnvConfig,
} from '../config/env';
import {
  ensurePersistentStorageReady,
  LocalDiskStorageAdapter,
  PRIVATE_KYC_UPLOAD_DIR,
  PUBLIC_LISTINGS_UPLOAD_DIR,
  resolveYantraStoragePaths,
} from '../modules/yantra/storage.service';
import { isValidAdminApiKey } from '../shared/auth.middleware';
import { setAuthRateLimitTestOverride } from '../shared/rate-limit';
import { clearAuthRateLimiters } from '../modules/auth/auth.routes';
import { globalErrorHandler } from '../shared/errors';
import { User } from '../models/User';
import { MachineryProvider } from '../models/MachineryProvider';
import { MachineryBooking } from '../models/MachineryBooking';
import { GovernmentScheme } from '../models/GovernmentScheme';

function makePngBuffer(): Buffer {
  return Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01, 0x02, 0x03]);
}

function makePdfBuffer(): Buffer {
  return Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n', 'utf8');
}

describe('Phase 1 Production Hardening — Config, Secrets, Storage, Auth, CORS, Proxy & Errors', () => {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'yantra-prod-hardening-'));
  const savedUploadFiles: string[] = [];

  beforeEach(async () => {
    setAuthRateLimitTestOverride(false);
    clearAuthRateLimiters();
    await Promise.all([User.deleteMany({}), MachineryProvider.deleteMany({})]);
  });

  afterEach(() => {
    setAuthRateLimitTestOverride(false);
    clearAuthRateLimiters();
    for (const filePath of savedUploadFiles.splice(0, savedUploadFiles.length)) {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
  });

  afterAll(() => {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  });

  // ── TASK 1: Configurable Persistent Storage ───────────────────────────────────
  it('Task 1: resolves default vs custom absolute YANTRA_UPLOAD_DIR, rejects relative paths, and preserves KYC privacy & listing serving', async () => {
    // 1. Default preserves <cwd>/uploads/yantra
    const defaultPaths = resolveYantraStoragePaths(undefined);
    expect(defaultPaths.root).toBe(path.resolve(process.cwd(), 'uploads/yantra'));
    expect(defaultPaths.publicListingsDir).toBe(path.join(defaultPaths.root, 'listings'));
    expect(defaultPaths.privateKycDir).toBe(path.join(defaultPaths.root, 'kyc'));

    // 2. Custom absolute path creates isolated subdirectories cleanly
    const customRoot = path.join(tempRoot, 'persistent-vol');
    const customPaths = resolveYantraStoragePaths(customRoot);
    expect(customPaths.root).toBe(path.resolve(customRoot));
    expect(customPaths.publicListingsDir).toBe(path.join(customRoot, 'listings'));
    expect(customPaths.privateKycDir).toBe(path.join(customRoot, 'kyc'));

    // 3. Relative, missing (in production), or malformed upload paths are rejected
    expect(() => resolveYantraUploadRoot('uploads/yantra')).toThrow(/absolute path/i);
    expect(() => resolveYantraUploadRoot('./relative-uploads')).toThrow(/absolute path/i);
    expect(() => resolveYantraUploadRoot('/tmp/bad\0path')).toThrow(/null bytes/i);
    expect(() => resolveYantraUploadRoot('file:///var/data/uploads')).toThrow(/URL schemes/i);
    expect(() => resolveYantraUploadRoot(undefined, 'production')).toThrow(/YANTRA_UPLOAD_DIR must be configured/i);
    expect(() => resolveYantraUploadRoot('   ', 'production')).toThrow(/YANTRA_UPLOAD_DIR must be configured/i);
    expect(resolveYantraUploadRoot(undefined, 'development')).toBe(
      path.resolve(process.cwd(), 'uploads/yantra')
    );

    // 4. ensurePersistentStorageReady verifies creatable/writable dirs without touching existing files
    const existingKycFile = path.join(customPaths.privateKycDir, 'existing-keep.pdf');
    fs.mkdirSync(customPaths.privateKycDir, { recursive: true });
    fs.writeFileSync(existingKycFile, makePdfBuffer());
    const verifiedPaths = ensurePersistentStorageReady(customPaths);
    expect(verifiedPaths.publicListingsDir).toBe(customPaths.publicListingsDir);
    expect(fs.existsSync(existingKycFile)).toBe(true);

    // Fails startup safely when configured root is an existing regular file instead of a directory
    const regularFileRoot = path.join(tempRoot, 'not-a-directory.txt');
    fs.writeFileSync(regularFileRoot, 'occupied');
    expect(() => ensurePersistentStorageReady(resolveYantraStoragePaths(regularFileRoot, 'production'))).toThrow(
      /not a directory/i
    );

    // Fails startup safely when directory is read-only / write-probe throws
    const writeSpy = vi.spyOn(fs, 'writeFileSync').mockImplementationOnce(() => {
      throw new Error('EROFS: read-only file system');
    });
    expect(() => ensurePersistentStorageReady(customPaths)).toThrow(/not writable/i);
    writeSpy.mockRestore();

    // 4. Adapter saves listing image & private KYC document in separate directories
    const adapter = new LocalDiskStorageAdapter(
      customPaths.publicListingsDir,
      customPaths.privateKycDir
    );
    const listingStored = await adapter.savePublicListingImage({
      mimetype: 'image/png',
      size: 12,
      buffer: makePngBuffer(),
      originalname: 'tractor.png',
    } as any);
    expect(listingStored.publicUrl).toMatch(/^\/uploads\/yantra\/listings\/[0-9a-f-]+\.png$/);
    expect(fs.existsSync(path.join(customPaths.publicListingsDir, listingStored.fileKey))).toBe(true);

    const kycStored = await adapter.savePrivateKycDocument({
      mimetype: 'application/pdf',
      size: 40,
      buffer: makePdfBuffer(),
      originalname: 'aadhaar.pdf',
    } as any);
    expect(kycStored.publicUrl).toBeNull();
    expect(fs.existsSync(path.join(customPaths.privateKycDir, kycStored.fileKey))).toBe(true);
    expect((await adapter.readPrivateKycDocument(kycStored.fileKey)).toString('utf8')).toContain('%PDF-');

    // 5. Express app serves public listing uploads while blocking static KYC access
    fs.mkdirSync(PUBLIC_LISTINGS_UPLOAD_DIR, { recursive: true });
    const app = createApp();
    const staticListingName = `hardening-test-${Date.now()}.png`;
    const staticListingPath = path.join(PUBLIC_LISTINGS_UPLOAD_DIR, staticListingName);
    fs.writeFileSync(staticListingPath, makePngBuffer());
    savedUploadFiles.push(staticListingPath);

    const pubImgRes = await request(app).get(`/uploads/yantra/listings/${staticListingName}`);
    expect(pubImgRes.status).toBe(200);
    expect(pubImgRes.headers['cross-origin-resource-policy']).toBe('cross-origin');

    const kycStaticRes = await request(app).get(`/uploads/yantra/kyc/${kycStored.fileKey}`);
    expect(kycStaticRes.status).toBe(404);
  });

  // ── TASK 2: Production Secret Validation ──────────────────────────────────────
  it('Task 2: enforces >=32 char secrets, rejects dev defaults and relative upload paths in production without leaking secrets', () => {
    const validProdSecrets = {
      JWT_SECRET: 'Prod_JWT_Secret_With_Sufficient_Entropy_2026_Secure',
      ADMIN_API_KEY: 'Prod_Admin_API_Key_With_Sufficient_Entropy_2026_Key',
    };

    // Valid production config passes
    const okCfg = validateEnvConfig({
      NODE_ENV: 'production',
      ...validProdSecrets,
      YANTRA_UPLOAD_DIR: tempRoot,
    });
    expect(okCfg.NODE_ENV).toBe('production');

    // Rejects default dev secrets
    expect(() =>
      validateEnvConfig({
        NODE_ENV: 'production',
        ADMIN_API_KEY: validProdSecrets.ADMIN_API_KEY,
        YANTRA_UPLOAD_DIR: tempRoot,
      })
    ).toThrow(/default JWT_SECRET or ADMIN_API_KEY/);

    // Rejects short JWT_SECRET without echoing secret value
    const shortJwt = 'short_secret_12345';
    try {
      validateEnvConfig({
        NODE_ENV: 'production',
        JWT_SECRET: shortJwt,
        ADMIN_API_KEY: validProdSecrets.ADMIN_API_KEY,
        YANTRA_UPLOAD_DIR: tempRoot,
      });
      throw new Error('Expected validateEnvConfig to fail');
    } catch (err: any) {
      expect(err.message).toMatch(/JWT_SECRET must be at least 32 characters/);
      expect(err.message).not.toContain(shortJwt);
    }

    // Rejects short ADMIN_API_KEY without echoing secret value
    const shortAdminKey = 'tiny_admin_key';
    try {
      validateEnvConfig({
        NODE_ENV: 'production',
        JWT_SECRET: validProdSecrets.JWT_SECRET,
        ADMIN_API_KEY: shortAdminKey,
        YANTRA_UPLOAD_DIR: tempRoot,
      });
      throw new Error('Expected validateEnvConfig to fail');
    } catch (err: any) {
      expect(err.message).toMatch(/ADMIN_API_KEY must be at least 32 characters/);
      expect(err.message).not.toContain(shortAdminKey);
    }

    // Rejects missing or relative YANTRA_UPLOAD_DIR in production
    expect(() =>
      validateEnvConfig({
        NODE_ENV: 'production',
        ...validProdSecrets,
      })
    ).toThrow(/YANTRA_UPLOAD_DIR must be configured/i);

    expect(() =>
      validateEnvConfig({
        NODE_ENV: 'production',
        ...validProdSecrets,
        YANTRA_UPLOAD_DIR: './uploads/yantra',
      })
    ).toThrow(/absolute path/i);
  });

  // ── TASK 3: SHA-256 Timing-Safe Admin Key & Authorization ─────────────────────
  it('Task 3: validates ADMIN_API_KEY via fixed-length SHA-256 timingSafeEqual and enforces admin/farmer/provider auth', async () => {
    expect(isValidAdminApiKey(config.ADMIN_API_KEY)).toBe(true);
    expect(isValidAdminApiKey('short')).toBe(false);
    expect(isValidAdminApiKey('x'.repeat(200))).toBe(false);
    expect(isValidAdminApiKey('')).toBe(false);
    expect(isValidAdminApiKey(undefined)).toBe(false);
    expect(isValidAdminApiKey(['a', 'b'])).toBe(false);

    const app = createApp();

    // Provision admin via x-admin-key header works; bad key fails 403
    const badProv = await request(app)
      .post('/api/v1/auth/admin/provision')
      .set('x-admin-key', 'wrong-admin-key-value')
      .send({ name: 'Bad Admin', phone: '9888777661', password: 'Password@123' });
    expect(badProv.status).toBe(403);

    const okProv = await request(app)
      .post('/api/v1/auth/admin/provision')
      .set('x-admin-key', config.ADMIN_API_KEY)
      .send({ name: 'Root Admin', phone: '9888777662', password: 'Password@123' });
    expect(okProv.status).toBe(201);
    expect(okProv.body.data.user.role).toBe('admin');

    const adminToken = okProv.body.data.token;
    const passwordHash = await bcrypt.hash('Test@123', 10);
    const farmer = await User.create({
      name: 'Verified Farmer',
      phone: '9888777663',
      passwordHash,
      role: 'farmer',
      isActive: true,
    });
    const providerOwner = await User.create({
      name: 'Verified Provider User',
      phone: '9888777664',
      passwordHash,
      role: 'farmer',
      isActive: true,
    });
    await MachineryProvider.create({
      userId: providerOwner._id,
      providerType: 'INDIVIDUAL_OWNER',
      ownerOrBusinessName: 'Agro Services',
      contactPhone: '9888777664',
      address: { line1: 'Road 1', state: 'Rajasthan', district: 'Jaipur', pinCode: '302001' },
      verificationStatus: 'VERIFIED',
    });

    const farmerToken = jwt.sign(
      { userId: String(farmer._id), phone: farmer.phone, role: 'farmer' },
      config.JWT_SECRET,
      { expiresIn: '1h' }
    );
    const providerToken = jwt.sign(
      { userId: String(providerOwner._id), phone: providerOwner.phone, role: 'farmer' },
      config.JWT_SECRET,
      { expiresIn: '1h' }
    );

    expect(
      (
        await request(app)
          .get('/api/v1/yantra/admin/overview')
          .set('Authorization', `Bearer ${adminToken}`)
      ).status
    ).toBe(200);
    expect(
      (
        await request(app)
          .get('/api/v1/yantra/admin/overview')
          .set('Authorization', `Bearer ${farmerToken}`)
      ).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .get('/api/v1/yantra/admin/overview')
          .set('Authorization', `Bearer ${providerToken}`)
      ).status
    ).toBe(403);
  });

  // ── TASK 4: Authentication Rate Limiting & Proxy IP Separation ────────────────
  it('Task 4: rate-limits login, register, and admin provisioning with 429 + Retry-After without leaking registered phone status', async () => {
    setAuthRateLimitTestOverride(true);
    clearAuthRateLimiters();
    const app = createApp({ trustProxy: 1 });

    await request(app)
      .post('/api/v1/auth/register')
      .set('X-Forwarded-For', '203.0.113.10')
      .send({ name: 'Legit Farmer', phone: '9876501111', password: 'Password@123' });

    // 10 login attempts against registered phone from IP 203.0.113.20 -> 11th hits 429
    const responsesReg: number[] = [];
    for (let i = 0; i < 11; i++) {
      const r = await request(app)
        .post('/api/v1/auth/login')
        .set('X-Forwarded-For', '203.0.113.20')
        .send({ phone: '9876501111', password: 'WrongPassword1' });
      responsesReg.push(r.status);
      if (i === 10) {
        expect(r.status).toBe(429);
        expect(r.body.error.code).toBe('RATE_LIMITED');
        expect(r.headers['retry-after']).toBeDefined();
        expect(r.body.error.message).not.toMatch(/registered|exists|not found/i);
      }
    }
    expect(responsesReg.slice(0, 10).every((s) => s === 401)).toBe(true);

    // Same limit applies identically to an UNREGISTERED phone -> no phone-existence oracle
    for (let i = 0; i < 10; i++) {
      const r = await request(app)
        .post('/api/v1/auth/login')
        .set('X-Forwarded-For', '203.0.113.21')
        .send({ phone: '9876509999', password: 'WrongPassword1' });
      expect(r.status).toBe(401);
    }
    const throttledUnreg = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Forwarded-For', '203.0.113.21')
      .send({ phone: '9876509999', password: 'WrongPassword1' });
    expect(throttledUnreg.status).toBe(429);

    // Legitimate farmer from a distinct client IP behind proxy can still log in cleanly!
    const legitLogin = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Forwarded-For', '198.51.100.55')
      .send({ phone: '9876501111', password: 'Password@123' });
    expect(legitLogin.status).toBe(200);

    // Register IP limiter trips on 16th attempt from same IP
    for (let i = 0; i < 15; i++) {
      await request(app)
        .post('/api/v1/auth/register')
        .set('X-Forwarded-For', '203.0.113.30')
        .send({ name: 'Test User', phone: '12345', password: 'short' });
    }
    const regThrottled = await request(app)
      .post('/api/v1/auth/register')
      .set('X-Forwarded-For', '203.0.113.30')
      .send({ name: 'Test User', phone: '9876502222', password: 'Password@123' });
    expect(regThrottled.status).toBe(429);

    // Admin provision IP limiter trips on 11th attempt from same IP
    for (let i = 0; i < 10; i++) {
      await request(app)
        .post('/api/v1/auth/admin/provision')
        .set('X-Forwarded-For', '203.0.113.40')
        .set('x-admin-key', 'wrong')
        .send({ name: 'Probe', phone: '9876503333', password: 'Password@123' });
    }
    const adminThrottled = await request(app)
      .post('/api/v1/auth/admin/provision')
      .set('X-Forwarded-For', '203.0.113.40')
      .set('x-admin-key', config.ADMIN_API_KEY)
      .send({ name: 'Admin', phone: '9876503333', password: 'Password@123' });
    expect(adminThrottled.status).toBe(429);
  });

  // ── TASK 5: Reverse Proxy & CORS Hardening ────────────────────────────────────
  it('Task 5: normalizes CORS origins, blocks localhost & unauthorized origins in production with HTTP 403, and rejects unsafe trust proxy', async () => {
    expect(parseCorsOrigins(' https://app.example.com/ , , https://admin.example.com// ')).toEqual([
      'https://app.example.com',
      'https://admin.example.com',
    ]);

    expect(resolveTrustProxySetting(undefined, 'development')).toBe(false);
    expect(resolveTrustProxySetting(undefined, 'production')).toBe(1);
    expect(resolveTrustProxySetting('2', 'production')).toBe(2);
    expect(resolveTrustProxySetting('loopback', 'production')).toBe('loopback');
    expect(resolveTrustProxySetting('false', 'production')).toBe(false);
    expect(() => resolveTrustProxySetting('true', 'production')).toThrow(/disallowed/i);
    expect(() => resolveTrustProxySetting('*', 'production')).toThrow(/disallowed/i);

    const prodApp = createApp({
      nodeEnv: 'production',
      corsAllowedOrigins: 'https://krishisetu.in/, , https://admin.krishisetu.in',
      trustProxy: 1,
    });
    expect(prodApp.get('trust proxy')).toBe(1);

    // Allowed production origin succeeds with ACAO header
    const okOrigin = await request(prodApp)
      .get('/api/v1/health')
      .set('Origin', 'https://krishisetu.in');
    expect(okOrigin.status).toBe(200);
    expect(okOrigin.headers['access-control-allow-origin']).toBe('https://krishisetu.in');

    // Localhost & unknown origins are cleanly denied with 403 (not 500) in production
    const deniedLocalhost = await request(prodApp)
      .get('/api/v1/health')
      .set('Origin', 'http://localhost:5173');
    expect(deniedLocalhost.status).toBe(403);
    expect(deniedLocalhost.body.error.code).toBe('CORS_ORIGIN_DENIED');

    const deniedEvil = await request(prodApp)
      .get('/api/v1/health')
      .set('Origin', 'https://attacker.example.com');
    expect(deniedEvil.status).toBe(403);
    expect(deniedEvil.body.error.code).toBe('CORS_ORIGIN_DENIED');

    // Non-production dev mode retains localhost support cleanly
    const devApp = createApp({ nodeEnv: 'development' });
    const devOrigin = await request(devApp)
      .get('/api/v1/health')
      .set('Origin', 'http://localhost:5173');
    expect(devOrigin.status).toBe(200);
    expect(devOrigin.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  // ── TASK 7: Error Handling Hardening ──────────────────────────────────────────
  it('Task 7: returns 400 INVALID_JSON on malformed JSON and omits raw Mongoose/Zod internals and stacks in production', async () => {
    const app = createApp();

    // 1. Malformed JSON -> HTTP 400 INVALID_JSON
    const badJson = await request(app)
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"phone": "9876543210",');
    expect(badJson.status).toBe(400);
    expect(badJson.body.success).toBe(false);
    expect(badJson.body.error.code).toBe('INVALID_JSON');

    // 2. Sanitized Zod validation details (no stack trace)
    const zodFail = await request(app)
      .post('/api/v1/auth/login')
      .send({ phone: 'bad', password: '' });
    expect(zodFail.status).toBe(400);
    expect(zodFail.body.error.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(zodFail.body.error.details.issues)).toBe(true);
    expect(JSON.stringify(zodFail.body)).not.toContain('ZodError');

    // 3. Direct globalErrorHandler checks under NODE_ENV='production'
    const prevNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const makeMockRes = () => {
        const res: any = {
          statusCode: 200,
          body: null,
          status(code: number) {
            this.statusCode = code;
            return this;
          },
          json(payload: unknown) {
            this.body = payload;
            return this;
          },
        };
        return res;
      };

      const mongooseRes = makeMockRes();
      globalErrorHandler(
        {
          name: 'ValidationError',
          errors: { phone: { message: 'Invalid phone', path: 'phone', properties: { internal: true } } },
          stack: 'Error stack trace c:\\secret\\path',
        },
        {} as any,
        mongooseRes,
        () => {}
      );
      expect(mongooseRes.statusCode).toBe(400);
      expect(mongooseRes.body.error.code).toBe('DB_VALIDATION_ERROR');
      expect(mongooseRes.body.error.details).toBeUndefined();

      const internalRes = makeMockRes();
      globalErrorHandler(
        new Error('Database connection string leak test C:\\secret\\file.ts'),
        {} as any,
        internalRes,
        () => {}
      );
      expect(internalRes.statusCode).toBe(500);
      expect(internalRes.body.error.code).toBe('INTERNAL_ERROR');
      expect(internalRes.body.error.message).toBe('An unexpected error occurred');
      expect(JSON.stringify(internalRes.body)).not.toContain('secret');
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
    }
  });

  // ── TASK 2 (FINAL SECURITY REVIEW): ADMIN_API_KEY Privilege Restriction Matrix ─
  it('Final Review Task 2: restricts ADMIN_API_KEY strictly to provisioning/schemes/data-sync and requires Admin JWT on Yantra admin & KYC routes', async () => {
    const app = createApp();
    const passwordHash = await bcrypt.hash('Test@123', 10);

    const [adminUser, farmerUser, providerUser] = await User.create([
      { name: 'JWT Admin', phone: '9888111001', passwordHash, role: 'admin', isActive: true },
      { name: 'Regular Farmer', phone: '9888111002', passwordHash, role: 'farmer', isActive: true },
      { name: 'Provider User', phone: '9888111003', passwordHash, role: 'farmer', isActive: true },
    ]);

    const provider = await MachineryProvider.create({
      userId: providerUser._id,
      providerType: 'INDIVIDUAL_OWNER',
      ownerOrBusinessName: 'Matrix Agro CHC',
      contactPhone: '9888111003',
      address: { line1: 'Road 9', state: 'Rajasthan', district: 'Jaipur', pinCode: '302001' },
      verificationStatus: 'VERIFIED',
    });

    await GovernmentScheme.create({
      schemeCode: 'TEST-SCHEME-MATRIX',
      schemeName: 'Matrix Test Scheme',
      ministry: 'Agri Ministry',
      benefitType: 'Subsidy',
      benefitDescription: 'Test',
      applicableStates: [],
      eligibilitySummary: 'All farmers',
      eligibilityDetails: [],
      exclusions: [],
      officialUrl: 'https://pmkisan.gov.in',
      status: 'ACTIVE',
      isActive: true,
    });

    const adminToken = jwt.sign(
      { userId: String(adminUser._id), phone: adminUser.phone, role: 'admin' },
      config.JWT_SECRET,
      { expiresIn: '1h' }
    );
    const farmerToken = jwt.sign(
      { userId: String(farmerUser._id), phone: farmerUser.phone, role: 'farmer' },
      config.JWT_SECRET,
      { expiresIn: '1h' }
    );
    const providerToken = jwt.sign(
      { userId: String(providerUser._id), phone: providerUser.phone, role: 'farmer' },
      config.JWT_SECRET,
      { expiresIn: '1h' }
    );

    // 1. Justified machine/provisioning endpoints CONTINUE to accept valid x-admin-key
    const provRes = await request(app)
      .post('/api/v1/auth/admin/provision')
      .set('x-admin-key', config.ADMIN_API_KEY)
      .send({ name: 'Seeded Admin', phone: '9888111099', password: 'Password@123' });
    expect(provRes.status).toBe(201);

    const schemesRes = await request(app)
      .get('/api/v1/schemes/admin/all')
      .set('x-admin-key', config.ADMIN_API_KEY);
    expect(schemesRes.status).toBe(200);

    // 2. Interactive Yantra admin & sensitive KYC/provider endpoints REJECT x-admin-key-only (401)
    // and REJECT non-admin JWT even when combined with valid x-admin-key (403)
    const fakeId = String(new mongoose.Types.ObjectId());
    const otherBooking = await MachineryBooking.create({
      bookingCode: `KY-PRIV-${Date.now()}`,
      farmerUserId: new mongoose.Types.ObjectId(),
      providerId: provider._id,
      listingId: new mongoose.Types.ObjectId(),
      serviceDate: '2026-12-29',
      startHour: 8,
      endHour: 10,
      durationHours: 2,
      requestedUnits: 2,
      farmLocation: { state: 'Rajasthan', district: 'Jaipur', pinCode: '302001' },
      priceSnapshot: {
        currency: 'INR',
        unit: 'HOUR',
        unitRateInr: 500,
        unitsBilled: 2,
        baseRentalInr: 1000,
        transportChargeInr: 0,
        operatorChargeInr: 0,
        otherChargeInr: 0,
        totalEstimatedInr: 1000,
        settlementMode: 'OFFLINE_DIRECT',
        calculatedAt: new Date(),
      },
      status: 'PENDING',
      expiresAt: new Date(Date.now() + 86400000),
      statusHistory: [],
    });

    const restrictedEndpoints: Array<{ method: 'get' | 'post' | 'patch'; url: string; body?: object }> = [
      { method: 'get', url: '/api/v1/yantra/admin/catalogue' },
      { method: 'post', url: '/api/v1/yantra/admin/catalogue', body: {} },
      { method: 'patch', url: `/api/v1/yantra/admin/catalogue/${fakeId}`, body: {} },
      { method: 'get', url: '/api/v1/yantra/admin/overview' },
      { method: 'patch', url: `/api/v1/yantra/admin/categories/${fakeId}`, body: { isActive: false } },
      { method: 'get', url: '/api/v1/yantra/admin/listings' },
      { method: 'get', url: `/api/v1/yantra/admin/listings/${fakeId}` },
      { method: 'patch', url: `/api/v1/yantra/admin/listings/${fakeId}/approve`, body: { approvalStatus: 'APPROVED' } },
      { method: 'get', url: '/api/v1/yantra/admin/providers' },
      { method: 'get', url: `/api/v1/yantra/admin/providers/${provider._id}` },
      { method: 'get', url: `/api/v1/yantra/admin/providers/${provider._id}/documents/kyc-doc-1` },
      { method: 'patch', url: `/api/v1/yantra/admin/providers/${provider._id}/verify`, body: { verificationStatus: 'SUSPENDED', reason: 'test' } },
      { method: 'get', url: '/api/v1/yantra/admin/bookings' },
      { method: 'get', url: '/api/v1/yantra/admin/reviews' },
      { method: 'patch', url: `/api/v1/yantra/admin/reviews/${fakeId}/moderate`, body: { moderationStatus: 'VISIBLE' } },
      { method: 'get', url: '/api/v1/yantra/admin/complaints' },
      { method: 'patch', url: `/api/v1/yantra/admin/complaints/${fakeId}`, body: { status: 'UNDER_REVIEW' } },
      { method: 'get', url: '/api/v1/yantra/admin/audit-logs' },
      { method: 'get', url: `/api/v1/yantra/providers/${provider._id}/documents/kyc-doc-1` },
      { method: 'get', url: `/api/v1/yantra/bookings/${otherBooking._id}` },
      { method: 'patch', url: `/api/v1/yantra/bookings/${otherBooking._id}/cancel`, body: {} },
    ];

    for (const ep of restrictedEndpoints) {
      const apiKeyOnlyReq = (request(app)[ep.method] as any)(ep.url).set('x-admin-key', config.ADMIN_API_KEY);
      if (ep.body) apiKeyOnlyReq.send(ep.body);
      const apiKeyOnlyRes = await apiKeyOnlyReq;
      expect(apiKeyOnlyRes.status).toBe(401);

      const farmerWithKeyReq = (request(app)[ep.method] as any)(ep.url)
        .set('Authorization', `Bearer ${farmerToken}`)
        .set('x-admin-key', config.ADMIN_API_KEY);
      if (ep.body) farmerWithKeyReq.send(ep.body);
      const farmerWithKeyRes = await farmerWithKeyReq;
      expect(farmerWithKeyRes.status).toBe(403);
    }

    // 3. Real private KYC upload -> Bearer Admin JWT & Owner JWT succeed; Farmer & x-admin-key-only fail
    const kycUploadRes = await request(app)
      .post('/api/v1/yantra/providers/me/documents')
      .set('Authorization', `Bearer ${providerToken}`)
      .field('docType', 'IDENTITY_ID')
      .attach('document', makePdfBuffer(), { filename: 'matrix-id.pdf', contentType: 'application/pdf' });
    expect(kycUploadRes.status).toBe(201);
    const uploadedDocId = kycUploadRes.body.data.docId;
    const provWithFile = await MachineryProvider.findById(provider._id).select('+kycDocuments').lean();
    const uploadedFileKey = provWithFile?.kycDocuments?.[0]?.fileKey;
    if (uploadedFileKey) {
      savedUploadFiles.push(path.join(PRIVATE_KYC_UPLOAD_DIR, uploadedFileKey));
    }

    const adminOv = await request(app)
      .get('/api/v1/yantra/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminOv.status).toBe(200);

    const adminKyc = await request(app)
      .get(`/api/v1/yantra/admin/providers/${provider._id}/documents/${uploadedDocId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminKyc.status).toBe(200);
    expect(adminKyc.headers['cache-control']).toBe('no-store');

    const ownerKyc = await request(app)
      .get(`/api/v1/yantra/providers/${provider._id}/documents/${uploadedDocId}`)
      .set('Authorization', `Bearer ${providerToken}`);
    expect(ownerKyc.status).toBe(200);

    const farmerKyc = await request(app)
      .get(`/api/v1/yantra/providers/${provider._id}/documents/${uploadedDocId}`)
      .set('Authorization', `Bearer ${farmerToken}`);
    expect(farmerKyc.status).toBe(403);

    const apiKeyKyc = await request(app)
      .get(`/api/v1/yantra/providers/${provider._id}/documents/${uploadedDocId}`)
      .set('x-admin-key', config.ADMIN_API_KEY);
    expect(apiKeyKyc.status).toBe(401);
  });
});
