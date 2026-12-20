import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { GovernmentScheme, IGovernmentScheme } from '../models/GovernmentScheme';
import { SchemeAuditLog } from '../models/SchemeAuditLog';
import { User } from '../models/User';
import {
  listSchemes,
  getSchemeById,
  getSchemeByCode,
} from '../modules/schemes/schemes.service';
import { evaluateSchemeEligibility } from '../modules/schemes/eligibility.service';
import { VERIFIED_SCHEMES_DATASET } from '../modules/schemes/verified-schemes.data';
import { SCHEME_CATEGORIES } from '../modules/schemes/scheme-categories';
import { syncVerifiedSchemes, ensureSchemesSeededOnEmptyDb } from '../seed/seed-schemes';
import { NotFoundError } from '../shared/errors';
import { config } from '../config/env';

const app = createApp();

describe('Government Support Engine — Schemes Service', () => {
  beforeEach(async () => {
    await GovernmentScheme.deleteMany({});

    await GovernmentScheme.create([
      {
        schemeCode: 'PM-KISAN',
        schemeName: 'Pradhan Mantri Kisan Samman Nidhi',
        ministry: 'Ministry of Agriculture & Farmers Welfare',
        benefitType: 'Direct Income Support',
        benefitDescription: '₹6,000 per year in 3 equal instalments',
        applicableStates: [], // All India
        eligibilitySummary: 'Landholder farmer families',
        eligibilityDetails: ['Must own cultivable land', 'eKYC mandatory'],
        exclusions: ['Institutional landholders', 'Income tax payers'],
        officialUrl: 'https://pmkisan.gov.in/',
        status: 'ACTIVE',
        sourceVerifiedAt: new Date('2026-10-30'),
        isActive: true,
      },
      {
        schemeCode: 'MP-KALYAN',
        schemeName: 'Mukhyamantri Kisan Kalyan Yojana',
        ministry: 'Government of Madhya Pradesh',
        benefitType: 'State Income Support',
        benefitDescription: 'Additional ₹6,000 to PM-KISAN beneficiaries in MP',
        applicableStates: ['Madhya Pradesh'],
        eligibilitySummary: 'MP resident PM-KISAN beneficiaries',
        eligibilityDetails: ['Must be registered under PM-KISAN in MP'],
        exclusions: ['Non-MP residents'],
        officialUrl: 'https://saara.mp.gov.in/',
        status: 'ACTIVE',
        sourceVerifiedAt: new Date('2026-10-30'),
        isActive: true,
      },
      {
        schemeCode: 'INACTIVE-SCHEME',
        schemeName: 'Old Scheme',
        ministry: 'Test Ministry',
        benefitType: 'Subsidy',
        benefitDescription: 'Expired pilot subsidy',
        applicableStates: [],
        eligibilitySummary: 'Historical only',
        eligibilityDetails: [],
        exclusions: [],
        officialUrl: 'https://example.gov.in/',
        status: 'INACTIVE',
        isActive: true,
      },
    ]);
  });

  it('lists only active schemes by default', async () => {
    const result = await listSchemes({});
    expect(result.schemes).toHaveLength(2);
    const codes = result.schemes.map((s) => s.schemeCode);
    expect(codes).toContain('PM-KISAN');
    expect(codes).toContain('MP-KALYAN');
    expect(codes).not.toContain('INACTIVE-SCHEME');
  });

  it('filters schemes by state correctly (including all-India schemes)', async () => {
    // When state = Uttar Pradesh, PM-KISAN (all-India) matches, but MP-KALYAN does not
    const upSchemes = await listSchemes({ state: 'Uttar Pradesh' });
    expect(upSchemes.schemes).toHaveLength(1);
    expect(upSchemes.schemes[0].schemeCode).toBe('PM-KISAN');

    // When state = Madhya Pradesh, both match
    const mpSchemes = await listSchemes({ state: 'Madhya Pradesh' });
    expect(mpSchemes.schemes).toHaveLength(2);
  });

  it('retrieves scheme detail by schemeCode (e.g. PM-KISAN)', async () => {
    const scheme = await getSchemeByCode('PM-KISAN');
    expect(scheme.schemeName).toBe('Pradhan Mantri Kisan Samman Nidhi');
    expect(scheme.exclusions).toContain('Income tax payers');
    expect(scheme.disclaimer).toBeTruthy();
    expect(scheme.officialUrl).toBe('https://pmkisan.gov.in/');
  });

  it('retrieves scheme detail by MongoDB ObjectId or code via getSchemeById', async () => {
    const scheme = await getSchemeById('PM-KISAN');
    expect(scheme.schemeCode).toBe('PM-KISAN');

    const byId = await getSchemeById(scheme.id);
    expect(byId.schemeCode).toBe('PM-KISAN');
  });

  it('throws NotFoundError for non-existent scheme', async () => {
    await expect(getSchemeById('NON-EXISTENT-SCHEME')).rejects.toThrow(NotFoundError);
  });
});

describe('Government Support Engine — Rule-Based Eligibility Engine', () => {
  function makeMockScheme(overrides: Partial<IGovernmentScheme> = {}): IGovernmentScheme {
    return {
      schemeCode: 'TEST-SCHEME',
      schemeName: 'Test Agricultural Support Scheme',
      schemeNameHi: 'परीक्षण कृषि सहायता योजना',
      ministry: 'Ministry of Agriculture',
      benefitType: 'Subsidy',
      benefitDescription: 'Test Benefit',
      applicableStates: [],
      applicableDistricts: [],
      applicableCrops: [],
      eligibilitySummary: 'Test summary',
      eligibilityDetails: [],
      exclusions: [],
      officialUrl: 'https://agriwelfare.gov.in/',
      status: 'ACTIVE',
      verificationStatus: 'VERIFIED',
      sourceVerifiedAt: new Date('2026-12-01'),
      lastVerifiedAt: new Date('2026-12-01'),
      isActive: true,
      eligibilityRules: {
        ruleVersion: '1.0.0',
        mandatoryAll: [
          {
            id: 'r-owner',
            field: 'landOwnershipStatus',
            operator: 'EQ',
            value: 'OWNER',
            requiredForCertainty: true,
            labelEn: 'Owns agricultural land',
            labelHi: 'कृषि भूमि का स्वामित्व है',
          },
          {
            id: 'r-bank',
            field: 'hasBankAccount',
            operator: 'IS_TRUE',
            requiredForCertainty: true,
            labelEn: 'Active bank account',
            labelHi: 'सक्रिय बैंक खाता है',
          },
        ],
      },
      ...overrides,
    } as IGovernmentScheme;
  }

  it('1. evaluates Eligible farmer when all mandatory AND rules are met', () => {
    const scheme = makeMockScheme();
    const res = evaluateSchemeEligibility(scheme, {
      state: 'Madhya Pradesh',
      landOwnershipStatus: 'OWNER',
      hasBankAccount: true,
    });
    expect(res.eligibilityStatus).toBe('ELIGIBLE');
    expect(res.satisfiedConditions.length).toBeGreaterThanOrEqual(2);
    expect(res.missingInfo).toHaveLength(0);
    expect(res.failedConditions).toHaveLength(0);
    expect(res.summaryHi).toBeTruthy();
  });

  it('2. evaluates Ineligible farmer (NOT_ELIGIBLE) when mandatory condition fails', () => {
    const scheme = makeMockScheme();
    const res = evaluateSchemeEligibility(scheme, {
      landOwnershipStatus: 'LANDLESS',
      hasBankAccount: true,
    });
    expect(res.eligibilityStatus).toBe('NOT_ELIGIBLE');
    expect(res.failedConditions).toHaveLength(1);
    expect(res.failedConditions[0].field).toBe('landOwnershipStatus');
  });

  it('3. distinguishes Missing land information (POTENTIALLY_ELIGIBLE) from Ineligible', () => {
    const scheme = makeMockScheme({
      applicableStates: ['Madhya Pradesh'],
    });
    const res = evaluateSchemeEligibility(scheme, {
      state: 'Madhya Pradesh',
      hasBankAccount: true,
    });
    expect(res.eligibilityStatus).toBe('POTENTIALLY_ELIGIBLE');
    expect(res.missingInfo.some((m) => m.field === 'landOwnershipStatus')).toBe(true);
    expect(res.failedConditions).toHaveLength(0);
  });

  it('4. detects Missing age information for age-bounded schemes (PM-KMY)', () => {
    const scheme = makeMockScheme({
      eligibilityRules: {
        ruleVersion: '1.0.0',
        ageMin: 18,
        ageMax: 40,
        landholdingMaxAcres: 4.94,
        mandatoryAll: [
          {
            id: 'r-owner',
            field: 'landOwnershipStatus',
            operator: 'EQ',
            value: 'OWNER',
            labelEn: 'Landowner',
            labelHi: 'भू-स्वामी',
          },
        ],
      },
    });
    const res = evaluateSchemeEligibility(scheme, {
      landOwnershipStatus: 'OWNER',
      farmSizeAcres: 2.0,
    });
    expect(res.eligibilityStatus).toBe('POTENTIALLY_ELIGIBLE');
    expect(res.missingInfo.some((m) => m.field === 'age')).toBe(true);

    // Fails when age > 40
    const olderRes = evaluateSchemeEligibility(scheme, {
      landOwnershipStatus: 'OWNER',
      farmSizeAcres: 2.0,
      age: 48,
    });
    expect(olderRes.eligibilityStatus).toBe('NOT_ELIGIBLE');
  });

  it('5. flags State mismatch as NOT_ELIGIBLE', () => {
    const scheme = makeMockScheme({
      applicableStates: ['Madhya Pradesh'],
    });
    const res = evaluateSchemeEligibility(scheme, {
      state: 'Uttar Pradesh',
      landOwnershipStatus: 'OWNER',
      hasBankAccount: true,
    });
    expect(res.eligibilityStatus).toBe('NOT_ELIGIBLE');
    expect(res.failedConditions.some((f) => f.field === 'state')).toBe(true);
  });

  it('6. flags Crop mismatch as NOT_ELIGIBLE when scheme specifies applicableCrops', () => {
    const scheme = makeMockScheme({
      applicableCrops: ['Soybean', 'Cotton'],
    });
    const res = evaluateSchemeEligibility(scheme, {
      landOwnershipStatus: 'OWNER',
      hasBankAccount: true,
      primaryCrops: ['Wheat'],
    });
    expect(res.eligibilityStatus).toBe('NOT_ELIGIBLE');
    expect(res.failedConditions.some((f) => f.field === 'primaryCrops')).toBe(true);

    const matchRes = evaluateSchemeEligibility(scheme, {
      landOwnershipStatus: 'OWNER',
      hasBankAccount: true,
      primaryCrops: ['Soybean'],
    });
    expect(matchRes.eligibilityStatus).toBe('ELIGIBLE');
  });

  it('7. evaluates Category-specific condition (farmerCategory / socialCategory)', () => {
    const scheme = makeMockScheme({
      eligibilityRules: {
        ruleVersion: '1.0.0',
        mandatoryAll: [
          {
            id: 'r-small-marginal',
            field: 'farmerCategory',
            operator: 'IN',
            value: ['MARGINAL', 'SMALL'],
            labelEn: 'Small or Marginal farmer category',
            labelHi: 'लघु या सीमांत किसान श्रेणी',
          },
        ],
      },
    });
    // Derived automatically from farmSizeAcres = 2.0 (< 2.47 acres => MARGINAL)
    const okRes = evaluateSchemeEligibility(scheme, { farmSizeAcres: 2.0 });
    expect(okRes.eligibilityStatus).toBe('ELIGIBLE');

    const failRes = evaluateSchemeEligibility(scheme, { farmerCategory: 'LARGE' });
    expect(failRes.eligibilityStatus).toBe('NOT_ELIGIBLE');
  });

  it('8. evaluates Multiple AND conditions accurately', () => {
    const scheme = makeMockScheme({
      eligibilityRules: {
        ruleVersion: '1.0.0',
        mandatoryAll: [
          {
            id: 'c1',
            field: 'landOwnershipStatus',
            operator: 'EQ',
            value: 'OWNER',
            labelEn: 'Owner',
            labelHi: 'स्वामी',
          },
          {
            id: 'c2',
            field: 'pmKisanRegistered',
            operator: 'IS_TRUE',
            labelEn: 'PM-KISAN registered',
            labelHi: 'पीएम-किसान पंजीकृत',
          },
          {
            id: 'c3',
            field: 'hasBankAccount',
            operator: 'IS_TRUE',
            labelEn: 'Has bank account',
            labelHi: 'बैंक खाता है',
          },
        ],
      },
    });
    const partialFail = evaluateSchemeEligibility(scheme, {
      landOwnershipStatus: 'OWNER',
      pmKisanRegistered: false,
      hasBankAccount: true,
    });
    expect(partialFail.eligibilityStatus).toBe('NOT_ELIGIBLE');
  });

  it('9. evaluates Multiple OR condition groups (anyOfGroups)', () => {
    const scheme = makeMockScheme({
      eligibilityRules: {
        ruleVersion: '1.0.0',
        mandatoryAll: [],
        anyOfGroups: [
          {
            id: 'kcc-or',
            labelEn: 'Cultivator or Dairy/Livestock/Fisheries farmer',
            labelHi: 'खेती, डेयरी, पशुपालन या मत्स्य पालक',
            conditions: [
              {
                id: 'or-land',
                field: 'landOwnershipStatus',
                operator: 'IN',
                value: ['OWNER', 'TENANT'],
                labelEn: 'Cultivates land',
                labelHi: 'खेती करते हैं',
              },
              {
                id: 'or-dairy',
                field: 'dairyActivity',
                operator: 'IS_TRUE',
                labelEn: 'Dairy activity',
                labelHi: 'डेयरी',
              },
            ],
          },
        ],
      },
    });

    // Passes via second OR branch even if landOwnershipStatus is LANDLESS
    const passViaDairy = evaluateSchemeEligibility(scheme, {
      landOwnershipStatus: 'LANDLESS',
      dairyActivity: true,
    });
    expect(passViaDairy.eligibilityStatus).toBe('ELIGIBLE');

    // Fails when both OR branches fail
    const failBoth = evaluateSchemeEligibility(scheme, {
      landOwnershipStatus: 'LANDLESS',
      dairyActivity: false,
    });
    expect(failBoth.eligibilityStatus).toBe('NOT_ELIGIBLE');
  });

  it('10. enforces Exclusion conditions (income tax payer excluded)', () => {
    const scheme = makeMockScheme({
      eligibilityRules: {
        ruleVersion: '1.0.0',
        mandatoryAll: [
          {
            id: 'c1',
            field: 'landOwnershipStatus',
            operator: 'EQ',
            value: 'OWNER',
            labelEn: 'Owner',
            labelHi: 'स्वामी',
          },
        ],
        exclusionRules: [
          {
            id: 'ex-tax',
            field: 'isIncomeTaxPayer',
            operator: 'IS_TRUE',
            labelEn: 'Income tax payer',
            labelHi: 'आयकर दाता',
          },
        ],
      },
    });

    const excluded = evaluateSchemeEligibility(scheme, {
      landOwnershipStatus: 'OWNER',
      isIncomeTaxPayer: true,
    });
    expect(excluded.eligibilityStatus).toBe('NOT_ELIGIBLE');
    expect(excluded.exclusionsTriggered).toHaveLength(1);
  });

  it('11. flags Expired scheme as NOT_ELIGIBLE', () => {
    const scheme = makeMockScheme({
      status: 'EXPIRED',
      expiryDate: new Date('2024-01-01'),
    });
    const res = evaluateSchemeEligibility(scheme, {
      landOwnershipStatus: 'OWNER',
      hasBankAccount: true,
    });
    expect(res.eligibilityStatus).toBe('NOT_ELIGIBLE');
    expect(res.freshness.isExpired).toBe(true);
  });

  it('12. flags Under-verification scheme as NEEDS_VERIFICATION', () => {
    const scheme = makeMockScheme({
      status: 'UNDER_VERIFICATION',
      verificationStatus: 'PENDING_VERIFICATION',
    });
    const res = evaluateSchemeEligibility(scheme, {
      landOwnershipStatus: 'OWNER',
      hasBankAccount: true,
    });
    expect(res.eligibilityStatus).toBe('NEEDS_VERIFICATION');
  });

  it('13. flags Missing / invalid official source as NEEDS_VERIFICATION', () => {
    const scheme = makeMockScheme({
      officialUrl: 'not-a-valid-url',
    });
    const res = evaluateSchemeEligibility(scheme, {
      landOwnershipStatus: 'OWNER',
      hasBankAccount: true,
    });
    expect(res.eligibilityStatus).toBe('NEEDS_VERIFICATION');
  });

  it('14. handles Farmer with completely empty profile without crashing or false ineligibility', () => {
    const scheme = makeMockScheme();
    const res = evaluateSchemeEligibility(scheme, {});
    expect(res.eligibilityStatus).toBe('POTENTIALLY_ELIGIBLE');
    expect(res.missingInfo.length).toBeGreaterThanOrEqual(2);
    expect(res.failedConditions).toHaveLength(0);
  });
});

describe('Government Support Engine — Curated Verified Dataset & API Integration', () => {
  let adminToken = '';
  let farmerToken = '';

  beforeEach(async () => {
    await Promise.all([
      GovernmentScheme.deleteMany({}),
      SchemeAuditLog.deleteMany({}),
      User.deleteMany({}),
    ]);

    await syncVerifiedSchemes({ overwriteExisting: true });

    const farmerReg = await request(app).post('/api/v1/auth/register').send({
      name: 'Mohan Patel',
      phone: '9876543211',
      password: 'password123',
      state: 'Madhya Pradesh',
      district: 'Indore',
      landOwnershipStatus: 'OWNER',
      farmSizeAcres: 3.5,
      primaryCrops: ['Wheat', 'Soybean'],
      currentSeason: 'RABI',
      irrigationSource: 'Borewell',
      hasBankAccount: true,
      pmKisanRegistered: true,
      isIncomeTaxPayer: false,
      isGovtOrExcludedCategory: false,
      hasSocialSecurityCoverage: false,
      landHeldBeforeFeb2019OrInherited: true,
      landHeldBeforeAug2019: true,
      age: 32,
    });
    farmerToken = farmerReg.body.data.token;

    const adminReg = await request(app)
      .post('/api/v1/auth/admin/provision')
      .set('x-admin-key', config.ADMIN_API_KEY)
      .send({
        name: 'Krishi Admin',
        phone: '9876543299',
        password: 'adminpassword123',
      });
    expect(adminReg.status).toBe(201);
    adminToken = adminReg.body.data.token;
  });

  it('verifies curated dataset covers valid URLs, zero duplicate codes, and idempotent upsert', async () => {
    expect(VERIFIED_SCHEMES_DATASET.length).toBeGreaterThanOrEqual(20);
    const codes = new Set(VERIFIED_SCHEMES_DATASET.map((s) => s.schemeCode));
    expect(codes.size).toBe(VERIFIED_SCHEMES_DATASET.length);
    for (const s of VERIFIED_SCHEMES_DATASET) {
      expect(s.officialUrl).toMatch(/^https?:\/\//);
    }

    // Re-running sync without overwrite skips existing cleanly
    const secondRun = await syncVerifiedSchemes({ overwriteExisting: false });
    expect(secondRun.inserted).toBe(0);
    expect(secondRun.skipped).toBe(VERIFIED_SCHEMES_DATASET.length);
  });

  it('GET /api/v1/schemes supports pagination, state filtering, and Hindi/English text search', async () => {
    const paged = await request(app).get('/api/v1/schemes?page=1&limit=5');
    expect(paged.status).toBe(200);
    expect(paged.body.data).toHaveLength(5);
    expect(paged.body.meta.total).toBeGreaterThanOrEqual(18);
    expect(paged.body.meta.totalPages).toBeGreaterThanOrEqual(4);

    // Text search works cleanly for Hindi and English terms
    const searchEn = await request(app).get('/api/v1/schemes?search=solar');
    expect(searchEn.status).toBe(200);
    expect(searchEn.body.data.some((s: any) => s.schemeCode === 'PM-KUSUM')).toBe(true);

    const searchHi = await request(app).get(
      `/api/v1/schemes?search=${encodeURIComponent('कल्याण')}`
    );
    expect(searchHi.status).toBe(200);
    expect(searchHi.body.data.some((s: any) => s.schemeCode === 'MP-KALYAN')).toBe(true);
  });

  it('GET /api/v1/schemes/categories returns all 16 standardized categories with active counts', async () => {
    const res = await request(app).get('/api/v1/schemes/categories');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(SCHEME_CATEGORIES.length);
    const incomeCat = res.body.data.find((c: any) => c.code === 'INCOME_SUPPORT');
    expect(incomeCat.labelHi).toBeTruthy();
    expect(incomeCat.activeCount).toBeGreaterThanOrEqual(1);
  });

  it('GET /api/v1/schemes/:id returns bilingual detail and attaches profile eligibility when authenticated', async () => {
    const res = await request(app)
      .get('/api/v1/schemes/MP-KALYAN')
      .set('Authorization', `Bearer ${farmerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.schemeCode).toBe('MP-KALYAN');
    expect(res.body.data.schemeNameHi).toBeTruthy();
    expect(res.body.data.disclaimerHi).toBeTruthy();
    expect(res.body.data.eligibilityEvaluation).toBeDefined();
    expect(res.body.data.eligibilityEvaluation.eligibilityStatus).toBe('ELIGIBLE');
  });

  it('POST /api/v1/schemes/recommendations evaluates authenticated farmer profile automatically', async () => {
    const res = await request(app)
      .post('/api/v1/schemes/recommendations')
      .set('Authorization', `Bearer ${farmerToken}`)
      .send({});

    expect(res.status).toBe(200);
    const data = res.body.data;
    expect(data.summary.eligibleCount).toBeGreaterThanOrEqual(4);
    expect(
      data.grouped.eligible.some((s: any) => s.schemeCode === 'PM-KISAN')
    ).toBe(true);
    expect(
      data.grouped.eligible.some((s: any) => s.schemeCode === 'MP-KALYAN')
    ).toBe(true);
    // UP state scheme must be NOT_ELIGIBLE for MP farmer
    expect(
      data.grouped.notEligible.some((s: any) => s.schemeCode === 'UP-AGRIDARSHAN')
    ).toBe(true);
    // Under-verification schemes appear cleanly in needsVerification
    expect(
      data.grouped.needsVerification.some((s: any) => s.schemeCode === 'RGM')
    ).toBe(true);
  });

  it('POST /api/v1/schemes/recommendations rejects invalid payload with 400', async () => {
    const res = await request(app)
      .post('/api/v1/schemes/recommendations')
      .send({
        farmerProfile: {
          farmSizeAcres: -5,
        },
      });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('blocks unauthorized and non-admin requests to admin scheme endpoints (401/403)', async () => {
    // No auth -> 401
    const unauth = await request(app).get('/api/v1/schemes/admin/verification-queue');
    expect(unauth.status).toBe(401);

    // Farmer Bearer token -> 403 Forbidden
    const farmerAttempt = await request(app)
      .post('/api/v1/schemes/admin')
      .set('Authorization', `Bearer ${farmerToken}`)
      .send({ schemeCode: 'UNAUTH', schemeName: 'Unauth' });
    expect(farmerAttempt.status).toBe(403);

    // Invalid x-admin-key -> 403 Forbidden
    const badKey = await request(app)
      .get('/api/v1/schemes/admin/verification-queue')
      .set('x-admin-key', 'wrong-key');
    expect(badKey.status).toBe(403);
  });

  it('allows authorized admin to create, update, transition status, inspect verification queue, and record audit trail', async () => {
    // 1. Create new scheme as Admin (with invalid URL rejected first)
    const badUrlRes = await request(app)
      .post('/api/v1/schemes/admin')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        schemeCode: 'BAD-URL',
        schemeName: 'Bad URL Scheme',
        ministry: 'Test Ministry',
        benefitType: 'Grant',
        benefitDescription: 'Test',
        eligibilitySummary: 'Test',
        officialUrl: 'javascript:alert(1)',
      });
    expect(badUrlRes.status).toBe(400);

    const createRes = await request(app)
      .post('/api/v1/schemes/admin')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        schemeCode: 'MP-SOLAR-TEST',
        schemeName: 'MP Solar Pilot Subsidy',
        schemeNameHi: 'मध्य प्रदेश सोलर पायलट सब्सिडी',
        category: 'AGRICULTURAL_SUBSIDY',
        governmentLevel: 'STATE',
        ministry: 'MP Energy Department',
        applicableStates: ['Madhya Pradesh'],
        benefitType: 'Subsidy',
        benefitDescription: 'State solar pump support',
        eligibilitySummary: 'MP landowners',
        officialUrl: 'https://cmsolarpump.mp.gov.in/',
        status: 'UNDER_VERIFICATION',
      });
    expect(createRes.status).toBe(201);
    const createdId = createRes.body.data.id;

    // 2. Duplicate creation rejected
    const dupRes = await request(app)
      .post('/api/v1/schemes/admin')
      .set('x-admin-key', config.ADMIN_API_KEY)
      .send({
        schemeCode: 'MP-SOLAR-TEST',
        schemeName: 'MP Solar Pilot Subsidy',
        ministry: 'MP Energy Department',
        benefitType: 'Subsidy',
        benefitDescription: 'Dup',
        eligibilitySummary: 'Dup',
        officialUrl: 'https://cmsolarpump.mp.gov.in/',
      });
    expect(dupRes.status).toBe(400);

    // 3. Appears in Admin Verification Queue
    const queueRes = await request(app)
      .get('/api/v1/schemes/admin/verification-queue')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(queueRes.status).toBe(200);
    expect(
      queueRes.body.data.queue.some((q: any) => q.schemeCode === 'MP-SOLAR-TEST')
    ).toBe(true);

    // 4. Update scheme details & benefit description
    const updateRes = await request(app)
      .put(`/api/v1/schemes/admin/${createdId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        benefitDescription: 'Updated verified solar subsidy details',
        auditNote: 'Verified circular details',
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.benefitDescription).toBe('Updated verified solar subsidy details');

    // 5. Mark Verified & Active via PATCH /status
    const statusRes = await request(app)
      .patch(`/api/v1/schemes/admin/${createdId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'ACTIVE',
        markVerified: true,
        note: 'Confirmed live portal',
      });
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.status).toBe('ACTIVE');
    expect(statusRes.body.data.verificationStatus).toBe('VERIFIED');

    // 6. Audit logs record CREATE, UPDATE, and VERIFY entries with diffs
    const auditRes = await request(app)
      .get('/api/v1/schemes/admin/audit-logs?schemeCode=MP-SOLAR-TEST')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.data.length).toBeGreaterThanOrEqual(3);
    const actions = auditRes.body.data.map((a: any) => a.action);
    expect(actions).toContain('CREATE');
    expect(actions).toContain('UPDATE');
    expect(actions).toContain('VERIFY');
  });

  // ── Phase 2 Remediation & Security Regression Tests (12 Required Cases) ────

  it('1. prevents public admin self-registration even when payload includes role: "admin"', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Privilege Escalation Attempt',
      phone: '9876500001',
      password: 'Password123!',
      role: 'admin',
    });

    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('farmer');
    const token = res.body.data.token;

    const queueCheck = await request(app)
      .get('/api/v1/schemes/admin/verification-queue')
      .set('Authorization', `Bearer ${token}`);
    expect(queueCheck.status).toBe(403);

    const provisionWithoutKey = await request(app)
      .post('/api/v1/auth/admin/provision')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Blocked Admin',
        phone: '9876500002',
        password: 'Password123!',
      });
    expect(provisionWithoutKey.status).toBe(403);
  });

  it('2. blocks farmer tokens from ALL admin endpoints and rejects query-param adminKey', async () => {
    const farmerCalls = await Promise.all([
      request(app).get('/api/v1/schemes/admin/verification-queue').set('Authorization', `Bearer ${farmerToken}`),
      request(app).get('/api/v1/schemes/admin/audit-logs').set('Authorization', `Bearer ${farmerToken}`),
      request(app).get('/api/v1/schemes/admin/all').set('Authorization', `Bearer ${farmerToken}`),
      request(app).post('/api/v1/schemes/admin').set('Authorization', `Bearer ${farmerToken}`).send({ schemeCode: 'X' }),
      request(app).put('/api/v1/schemes/admin/PM-KISAN').set('Authorization', `Bearer ${farmerToken}`).send({ benefitType: 'X' }),
      request(app).patch('/api/v1/schemes/admin/PM-KISAN/status').set('Authorization', `Bearer ${farmerToken}`).send({ status: 'INACTIVE' }),
      request(app).post('/api/v1/auth/admin/provision').set('Authorization', `Bearer ${farmerToken}`).send({ name: 'X', phone: '9876500003', password: 'Password123!' }),
    ]);
    for (const r of farmerCalls) {
      expect(r.status).toBe(403);
    }

    // Secret in query param must never authorize admin access
    const queryKeyAttempt = await request(app).get(
      `/api/v1/schemes/admin/verification-queue?adminKey=${config.ADMIN_API_KEY}`
    );
    expect(queryKeyAttempt.status).toBe(401);
  });

  it('3. prevents stale schemes (>180 days or STALE status) from returning ELIGIBLE', async () => {
    const pmKisan = await GovernmentScheme.findOne({ schemeCode: 'PM-KISAN' }).lean();
    expect(pmKisan).toBeTruthy();

    const oldDate = new Date(Date.now() - 220 * 86400000);
    const staleByAge = evaluateSchemeEligibility(
      { ...(pmKisan as IGovernmentScheme), lastVerifiedAt: oldDate, sourceVerifiedAt: oldDate } as IGovernmentScheme,
      {
        landOwnershipStatus: 'OWNER',
        hasBankAccount: true,
        landHeldBeforeFeb2019OrInherited: true,
        isIncomeTaxPayer: false,
        isGovtOrExcludedCategory: false,
      }
    );
    expect(staleByAge.eligibilityStatus).toBe('NEEDS_VERIFICATION');
    expect(staleByAge.freshness.isStale).toBe(true);
    expect(staleByAge.summaryEn).toContain('180 days');

    const staleByFlag = evaluateSchemeEligibility(
      { ...(pmKisan as IGovernmentScheme), verificationStatus: 'STALE' } as IGovernmentScheme,
      {
        landOwnershipStatus: 'OWNER',
        hasBankAccount: true,
        landHeldBeforeFeb2019OrInherited: true,
        isIncomeTaxPayer: false,
        isGovtOrExcludedCategory: false,
      }
    );
    expect(staleByFlag.eligibilityStatus).toBe('NEEDS_VERIFICATION');
  });

  it('4. enforces applicableSeasons on season-bound schemes (PMFBY ZAID mismatch & missing season)', async () => {
    const pmfby = await GovernmentScheme.findOne({ schemeCode: 'PMFBY' }).lean();
    expect(pmfby).toBeTruthy();

    const zaidRes = evaluateSchemeEligibility(pmfby as IGovernmentScheme, {
      state: 'Madhya Pradesh',
      district: 'Sehore',
      landOwnershipStatus: 'OWNER',
      primaryCrops: ['Moong'],
      currentSeason: 'ZAID',
    });
    expect(zaidRes.eligibilityStatus).toBe('NOT_ELIGIBLE');
    expect(zaidRes.failedConditions.some((f) => f.field === 'currentSeason')).toBe(true);
    expect(zaidRes.summaryEn).toContain('KHARIF, RABI');

    const missingSeasonRes = evaluateSchemeEligibility(pmfby as IGovernmentScheme, {
      state: 'Madhya Pradesh',
      district: 'Sehore',
      landOwnershipStatus: 'OWNER',
      primaryCrops: ['Wheat'],
    });
    expect(missingSeasonRes.eligibilityStatus).toBe('POTENTIALLY_ELIGIBLE');
    expect(missingSeasonRes.missingInfo.some((m) => m.field === 'currentSeason')).toBe(true);
  });

  it('5. distinguishes KCC crop (₹3L) vs allied (₹2L cap) limits and requires bank KYC eligibility', async () => {
    const kcc = await GovernmentScheme.findOne({ schemeCode: 'KCC' }).lean();
    expect(kcc).toBeTruthy();
    expect(kcc!.benefitDescription).toContain('₹3.00 lakh');
    expect(kcc!.benefitDescription).toContain('₹2.00 lakh');

    // Bankless dairy farmer cannot be marked ELIGIBLE
    const banklessDairy = evaluateSchemeEligibility(kcc as IGovernmentScheme, {
      landOwnershipStatus: 'LANDLESS',
      dairyActivity: true,
    });
    expect(banklessDairy.eligibilityStatus).toBe('POTENTIALLY_ELIGIBLE');
    expect(banklessDairy.missingInfo.some((m) => m.field === 'hasBankAccount')).toBe(true);

    // Dairy farmer with bank account qualifies even if landOwnershipStatus is LANDLESS or omitted
    const validDairy = evaluateSchemeEligibility(kcc as IGovernmentScheme, {
      dairyActivity: true,
      hasBankAccount: true,
    });
    expect(validDairy.eligibilityStatus).toBe('ELIGIBLE');

    const validCrop = evaluateSchemeEligibility(kcc as IGovernmentScheme, {
      landOwnershipStatus: 'TENANT',
      hasBankAccount: true,
    });
    expect(validCrop.eligibilityStatus).toBe('ELIGIBLE');
  });

  it('6. enforces PM-KISAN and MP-KALYAN statutory exclusions, 01.02.2019 cutoff, and HTTPS URL', async () => {
    const pmKisan = await GovernmentScheme.findOne({ schemeCode: 'PM-KISAN' }).lean();
    const mpKalyan = await GovernmentScheme.findOne({ schemeCode: 'MP-KALYAN' }).lean();
    expect(mpKalyan!.officialUrl).toBe('https://saara.mp.gov.in/');

    // Post-01.02.2019 fresh land purchase fails PM-KISAN
    const postCutoff = evaluateSchemeEligibility(pmKisan as IGovernmentScheme, {
      landOwnershipStatus: 'OWNER',
      hasBankAccount: true,
      landHeldBeforeFeb2019OrInherited: false,
      isIncomeTaxPayer: false,
      isGovtOrExcludedCategory: false,
    });
    expect(postCutoff.eligibilityStatus).toBe('NOT_ELIGIBLE');
    expect(postCutoff.failedConditions.some((f) => f.field === 'landHeldBeforeFeb2019OrInherited')).toBe(true);

    // Govt/PSU/pensioner exclusion fires for both PM-KISAN and MP-KALYAN
    const govtExcludedPmKisan = evaluateSchemeEligibility(pmKisan as IGovernmentScheme, {
      landOwnershipStatus: 'OWNER',
      hasBankAccount: true,
      landHeldBeforeFeb2019OrInherited: true,
      isIncomeTaxPayer: false,
      isGovtOrExcludedCategory: true,
    });
    expect(govtExcludedPmKisan.eligibilityStatus).toBe('NOT_ELIGIBLE');
    expect(govtExcludedPmKisan.exclusionsTriggered).toHaveLength(1);

    const taxExcludedMpKalyan = evaluateSchemeEligibility(mpKalyan as IGovernmentScheme, {
      state: 'Madhya Pradesh',
      landOwnershipStatus: 'OWNER',
      pmKisanRegistered: true,
      isIncomeTaxPayer: true,
      isGovtOrExcludedCategory: false,
    });
    expect(taxExcludedMpKalyan.eligibilityStatus).toBe('NOT_ELIGIBLE');
    expect(taxExcludedMpKalyan.exclusionsTriggered).toHaveLength(1);
  });

  it('7. enforces PM-KMY exclusions (NPS/EPFO/tax/age/>2ha) and 01.08.2019 landholding cutoff', async () => {
    const pmKmy = await GovernmentScheme.findOne({ schemeCode: 'PM-KMY' }).lean();

    const npsExcluded = evaluateSchemeEligibility(pmKmy as IGovernmentScheme, {
      landOwnershipStatus: 'OWNER',
      farmSizeAcres: 2.0,
      age: 30,
      hasBankAccount: true,
      landHeldBeforeAug2019: true,
      isIncomeTaxPayer: false,
      hasSocialSecurityCoverage: true,
    });
    expect(npsExcluded.eligibilityStatus).toBe('NOT_ELIGIBLE');
    expect(npsExcluded.exclusionsTriggered.some((e) => e.field === 'hasSocialSecurityCoverage')).toBe(true);

    const preAugMissing = evaluateSchemeEligibility(pmKmy as IGovernmentScheme, {
      landOwnershipStatus: 'OWNER',
      farmSizeAcres: 2.0,
      age: 30,
      hasBankAccount: true,
      landHeldBeforeAug2019: false,
      isIncomeTaxPayer: false,
      hasSocialSecurityCoverage: false,
    });
    expect(preAugMissing.eligibilityStatus).toBe('NOT_ELIGIBLE');
    expect(preAugMissing.failedConditions.some((f) => f.field === 'landHeldBeforeAug2019')).toBe(true);

    const validSmf = evaluateSchemeEligibility(pmKmy as IGovernmentScheme, {
      landOwnershipStatus: 'OWNER',
      farmSizeAcres: 2.5,
      age: 35,
      hasBankAccount: true,
      landHeldBeforeAug2019: true,
      isIncomeTaxPayer: false,
      hasSocialSecurityCoverage: false,
      isGovtOrExcludedCategory: false,
    });
    expect(validSmf.eligibilityStatus).toBe('ELIGIBLE');
  });

  it('8. requires NEEDS_VERIFICATION on PMFBY when state crop/district notification cannot be established', async () => {
    const res = await request(app)
      .post('/api/v1/schemes/recommendations')
      .send({
        farmerProfile: {
          state: 'Madhya Pradesh',
          district: 'Sehore',
          landOwnershipStatus: 'OWNER',
          primaryCrops: ['Wheat'],
          currentSeason: 'RABI',
        },
      });
    expect(res.status).toBe(200);
    const pmfby = res.body.data.grouped.needsVerification.find((s: any) => s.schemeCode === 'PMFBY');
    expect(pmfby).toBeDefined();
    expect(pmfby.eligibility.eligibilityStatus).toBe('NEEDS_VERIFICATION');
    expect(pmfby.eligibility.summaryEn).toContain('notification');
  });

  it('9. prevents AIF from returning ELIGIBLE without verified infrastructure DPR & lending appraisal', async () => {
    const res = await request(app)
      .post('/api/v1/schemes/recommendations')
      .send({
        farmerProfile: {
          state: 'Madhya Pradesh',
          landOwnershipStatus: 'OWNER',
          hasBankAccount: true,
        },
      });
    expect(res.status).toBe(200);
    const aif = res.body.data.grouped.needsVerification.find((s: any) => s.schemeCode === 'AIF');
    expect(aif).toBeDefined();
    expect(aif.eligibility.eligibilityStatus).toBe('NEEDS_VERIFICATION');
    expect(aif.eligibility.summaryEn).toContain('Detailed Project Report (DPR)');
  });

  it('10. enforces state, district, and crop filtering in POST /api/v1/schemes/recommendations', async () => {
    const upFiltered = await request(app)
      .post('/api/v1/schemes/recommendations')
      .send({
        farmerProfile: {
          state: 'Madhya Pradesh',
          landOwnershipStatus: 'OWNER',
          hasBankAccount: true,
        },
        state: 'Uttar Pradesh',
      });
    expect(upFiltered.status).toBe(200);
    const codes = upFiltered.body.data.schemes.map((s: any) => s.schemeCode);
    expect(codes).toContain('UP-AGRIDARSHAN');
    expect(codes).not.toContain('MP-KALYAN');
    expect(codes).not.toContain('MH-MAHADBT');

    // District & crop metadata filtering
    await GovernmentScheme.create({
      schemeCode: 'MP-SEHORE-SOY',
      schemeName: 'Sehore Soybean Pilot',
      ministry: 'State Agriculture',
      benefitType: 'Subsidy',
      benefitDescription: 'Pilot',
      eligibilitySummary: 'Sehore soybean farmers',
      applicableStates: ['Madhya Pradesh'],
      applicableDistricts: ['Sehore'],
      applicableCrops: ['Soybean'],
      officialUrl: 'https://mp.gov.in/',
      status: 'ACTIVE',
      verificationStatus: 'VERIFIED',
      lastVerifiedAt: new Date(),
      isActive: true,
    });

    const mismatchFilter = await request(app)
      .post('/api/v1/schemes/recommendations')
      .send({
        farmerProfile: { state: 'Madhya Pradesh' },
        district: 'Indore',
        crop: 'Wheat',
      });
    const mismatchCodes = mismatchFilter.body.data.schemes.map((s: any) => s.schemeCode);
    expect(mismatchCodes).not.toContain('MP-SEHORE-SOY');
  });

  it('11. seeds empty database idempotently without overwriting existing docs or UNDER_VERIFICATION', async () => {
    await GovernmentScheme.deleteMany({});
    const first = await ensureSchemesSeededOnEmptyDb();
    expect(first.seeded).toBe(true);
    expect(first.inserted).toBe(VERIFIED_SCHEMES_DATASET.length);

    const rgm = await GovernmentScheme.findOne({ schemeCode: 'RGM' });
    expect(rgm!.status).toBe('UNDER_VERIFICATION');

    // Simulate admin edit and confirm re-running empty-DB seeder never overwrites it
    await GovernmentScheme.updateOne(
      { schemeCode: 'MP-KALYAN' },
      { $set: { adminNotes: 'Preserved admin note' } }
    );
    const second = await ensureSchemesSeededOnEmptyDb();
    expect(second.seeded).toBe(false);
    const mpKalyanAfter = await GovernmentScheme.findOne({ schemeCode: 'MP-KALYAN' }).lean();
    expect(mpKalyanAfter!.adminNotes).toBe('Preserved admin note');
  });

  it('12. handles incomplete farmer profiles truthfully and isolates UNDER_VERIFICATION schemes', async () => {
    const res = await request(app)
      .post('/api/v1/schemes/recommendations')
      .send({ farmerProfile: { state: 'Maharashtra' } });
    expect(res.status).toBe(200);
    expect(res.body.data.summary.eligibleCount).toBe(0);
    expect(res.body.data.missingProfileFields[0].field).toBe('landOwnershipStatus');

    const needsVerCodes = res.body.data.grouped.needsVerification.map((s: any) => s.schemeCode);
    expect(needsVerCodes).toContain('MH-MAHADBT');
    expect(needsVerCodes).toContain('RGM');

    const potentialCodes = res.body.data.grouped.potentiallyEligible.map((s: any) => s.schemeCode);
    expect(potentialCodes).toContain('AIF');
    expect(potentialCodes).toContain('PMFBY');
    expect(potentialCodes).toContain('PM-KISAN');

    // Empty profile never yields false ELIGIBLE matches
    const emptyRes = await request(app)
      .post('/api/v1/schemes/recommendations')
      .send({ farmerProfile: {} });
    expect(emptyRes.status).toBe(200);
    expect(emptyRes.body.data.summary.eligibleCount).toBe(0);
  });

  it('13. Blocker 1 — PM-KUSUM rejects Rainfed for pump requirement while preserving Component A/B/C/missing accuracy', async () => {
    const kusum = await GovernmentScheme.findOne({ schemeCode: 'PM-KUSUM' }).lean();
    expect(kusum).toBeTruthy();

    // 1. Rainfed farmer without a pump (OWNER): never ELIGIBLE, fails kusum-water, NEEDS_VERIFICATION for Comp A
    const rainfedOwner = evaluateSchemeEligibility(kusum as IGovernmentScheme, {
      landOwnershipStatus: 'OWNER',
      irrigationSource: 'Rainfed',
      hasElectricityConnection: false,
      farmSizeAcres: 2.5,
    });
    expect(rainfedOwner.eligibilityStatus).toBe('NEEDS_VERIFICATION');
    expect(rainfedOwner.failedConditions.some((f) => f.id === 'kusum-water')).toBe(true);
    expect(rainfedOwner.satisfiedConditions.some((s) => s.id === 'kusum-water')).toBe(false);
    expect(rainfedOwner.summaryEn).toContain('Component A');

    // Non-owner with Rainfed fails both land and water -> NOT_ELIGIBLE
    const rainfedTenant = evaluateSchemeEligibility(kusum as IGovernmentScheme, {
      landOwnershipStatus: 'TENANT',
      irrigationSource: 'Rainfed',
      hasElectricityConnection: false,
    });
    expect(rainfedTenant.eligibilityStatus).toBe('NOT_ELIGIBLE');

    // 2. Farmer with existing grid-connected pump (Component C) -> ELIGIBLE
    const gridPumpOwner = evaluateSchemeEligibility(kusum as IGovernmentScheme, {
      landOwnershipStatus: 'OWNER',
      irrigationSource: 'Borewell',
      hasElectricityConnection: true,
    });
    expect(gridPumpOwner.eligibilityStatus).toBe('ELIGIBLE');

    // 3. Farmer with eligible standalone off-grid pump scenario (Component B) -> ELIGIBLE
    const standalonePumpOwner = evaluateSchemeEligibility(kusum as IGovernmentScheme, {
      landOwnershipStatus: 'OWNER',
      irrigationSource: 'Borewell',
      hasElectricityConnection: false,
    });
    expect(standalonePumpOwner.eligibilityStatus).toBe('ELIGIBLE');

    // 4. Missing irrigation information -> POTENTIALLY_ELIGIBLE with irrigationSource prompt
    const missingIrrigation = evaluateSchemeEligibility(kusum as IGovernmentScheme, {
      landOwnershipStatus: 'OWNER',
      hasElectricityConnection: false,
    });
    expect(missingIrrigation.eligibilityStatus).toBe('POTENTIALLY_ELIGIBLE');
    expect(missingIrrigation.missingInfo.some((m) => m.field === 'irrigationSource')).toBe(true);
  });

  it('14. Blocker 2 — preserves tri-state true / false / undefined across NLM, PMMSY, FPO-10000, NMNF', async () => {
    const baseFarmer = {
      state: 'Madhya Pradesh',
      landOwnershipStatus: 'OWNER' as const,
      farmingType: 'MIXED' as const,
      hasBankAccount: true,
    };

    // undefined -> POTENTIALLY_ELIGIBLE
    const unknownRes = await request(app)
      .post('/api/v1/schemes/recommendations')
      .send({ farmerProfile: baseFarmer, limit: 100 });
    expect(unknownRes.status).toBe(200);
    const byCodeUnknown = Object.fromEntries(
      unknownRes.body.data.schemes.map((s: any) => [s.schemeCode, s.eligibility.eligibilityStatus])
    );
    expect(byCodeUnknown.NLM).toBe('POTENTIALLY_ELIGIBLE');
    expect(byCodeUnknown.PMMSY).toBe('POTENTIALLY_ELIGIBLE');
    expect(byCodeUnknown['FPO-10000']).toBe('POTENTIALLY_ELIGIBLE');
    expect(byCodeUnknown.NMNF).toBe('POTENTIALLY_ELIGIBLE');

    // explicit false -> NOT_ELIGIBLE when not otherwise qualifying
    const explicitNoRes = await request(app)
      .post('/api/v1/schemes/recommendations')
      .send({
        farmerProfile: {
          ...baseFarmer,
          livestockOwnership: false,
          dairyActivity: false,
          fisheriesActivity: false,
          fpoMembership: false,
        },
        limit: 100,
      });
    expect(explicitNoRes.status).toBe(200);
    const byCodeNo = Object.fromEntries(
      explicitNoRes.body.data.schemes.map((s: any) => [s.schemeCode, s.eligibility.eligibilityStatus])
    );
    expect(byCodeNo.NLM).toBe('NOT_ELIGIBLE');
    expect(byCodeNo.PMMSY).toBe('NOT_ELIGIBLE');
    expect(byCodeNo['FPO-10000']).toBe('NOT_ELIGIBLE');
    expect(byCodeNo.NMNF).toBe('NOT_ELIGIBLE');

    // explicit true -> ELIGIBLE
    const explicitYesRes = await request(app)
      .post('/api/v1/schemes/recommendations')
      .send({
        farmerProfile: {
          ...baseFarmer,
          livestockOwnership: true,
          dairyActivity: true,
          fisheriesActivity: true,
          fpoMembership: true,
        },
        limit: 100,
      });
    expect(explicitYesRes.status).toBe(200);
    const byCodeYes = Object.fromEntries(
      explicitYesRes.body.data.schemes.map((s: any) => [s.schemeCode, s.eligibility.eligibilityStatus])
    );
    expect(byCodeYes.NLM).toBe('ELIGIBLE');
    expect(byCodeYes.PMMSY).toBe('ELIGIBLE');
    expect(byCodeYes['FPO-10000']).toBe('ELIGIBLE');
    expect(byCodeYes.NMNF).toBe('ELIGIBLE');
  });

  it('15. Blocker 3 — verifies corrected official portal URLs for NMNF, MIDH-NHB, and NLM', async () => {
    const [nmnf, nhb, nlm] = await Promise.all([
      GovernmentScheme.findOne({ schemeCode: 'NMNF' }).lean(),
      GovernmentScheme.findOne({ schemeCode: 'MIDH-NHB' }).lean(),
      GovernmentScheme.findOne({ schemeCode: 'NLM' }).lean(),
    ]);
    expect(nmnf?.officialUrl).toBe('https://naturalfarming.dac.gov.in/');
    expect(nmnf?.applicationUrl).toBe('https://naturalfarming.dac.gov.in/');
    expect(nhb?.officialUrl).toBe('https://nhb.gov.in/');
    expect(nhb?.applicationUrl).toBe('https://nhb.gov.in/');
    expect(nlm?.officialUrl).toBe('https://nlm.udyamimitra.in/Home');
    expect(nlm?.applicationUrl).toBe('https://nlm.udyamimitra.in/Home');
  });

  it('16. Blocker 4 — executes end-to-end secure admin provisioning, auth, scheme op, audit log & farmer 403 block', async () => {
    const provisionRes = await request(app)
      .post('/api/v1/auth/admin/provision')
      .set('x-admin-key', config.ADMIN_API_KEY)
      .send({
        name: 'Staging Scheme Admin',
        phone: '9876540099',
        password: 'StagingPassword123!',
      });
    expect(provisionRes.status).toBe(201);
    expect(provisionRes.body.data.user.role).toBe('admin');
    const provisionedAdminToken = provisionRes.body.data.token;

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${provisionedAdminToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.role).toBe('admin');

    const opRes = await request(app)
      .patch('/api/v1/schemes/admin/RGM/status')
      .set('Authorization', `Bearer ${provisionedAdminToken}`)
      .send({
        status: 'ACTIVE',
        markVerified: true,
        note: 'Verified RGM portal guidelines in staging test',
      });
    expect(opRes.status).toBe(200);
    expect(opRes.body.data.status).toBe('ACTIVE');

    const auditRes = await request(app)
      .get('/api/v1/schemes/admin/audit-logs?schemeCode=RGM')
      .set('Authorization', `Bearer ${provisionedAdminToken}`);
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.data.length).toBeGreaterThanOrEqual(1);
    expect(auditRes.body.data[0].changedByRole).toBe('admin');
    expect(auditRes.body.data[0].action).toBe('VERIFY');

    // Farmer token cannot perform the same operation or read audit logs
    const farmerOp = await request(app)
      .patch('/api/v1/schemes/admin/RGM/status')
      .set('Authorization', `Bearer ${farmerToken}`)
      .send({ status: 'INACTIVE' });
    expect(farmerOp.status).toBe(403);

    const farmerAudit = await request(app)
      .get('/api/v1/schemes/admin/audit-logs?schemeCode=RGM')
      .set('Authorization', `Bearer ${farmerToken}`);
    expect(farmerAudit.status).toBe(403);
  });
});
