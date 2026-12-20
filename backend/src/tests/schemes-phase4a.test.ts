import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { GovernmentScheme } from '../models/GovernmentScheme';
import { SchemeAuditLog } from '../models/SchemeAuditLog';
import { User } from '../models/User';
import { config } from '../config/env';
import { VERIFIED_SCHEMES_DATASET } from '../modules/schemes/verified-schemes.data';
import { BASELINE_22_TAXONOMY_METADATA } from '../modules/schemes/scheme-taxonomy.metadata';
import {
  syncVerifiedSchemes,
  backfillBaselineTaxonomyMetadata,
  ensureSchemesSeededOnEmptyDb,
} from '../seed/seed-schemes';
import {
  resolveSchemeApplyCta,
  normalizeCanonicalAvailability,
  normalizeOperationalStatus,
  isSafeHttpUrl,
} from '../../../frontend/src/components/schemes/applyCtaPolicy.js';
import {
  createEmptyProfileDraft,
  validateFarmerProfileForRecommendations,
  getVerificationExplanationMeta,
} from '../../../frontend/src/components/schemes/schemeConstants.js';

const app = createApp();

describe('Yojana Phase 4A — Deterministic Apply CTA Policy (9 Scenarios + 22 Curated Schemes)', () => {
  it('validates safe HTTP(S) URLs and rejects javascript/data/invalid URLs', () => {
    expect(isSafeHttpUrl('https://pmkisan.gov.in/')).toBe(true);
    expect(isSafeHttpUrl('http://agrimachinery.nic.in/Index')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('data:text/html,<script>')).toBe(false);
    expect(isSafeHttpUrl('')).toBe(false);
    expect(isSafeHttpUrl(undefined)).toBe(false);
  });

  it('normalizes legacy and canonical availability & operational statuses conservatively', () => {
    expect(normalizeCanonicalAvailability({ applicationAvailability: 'OPEN' })).toBe('OPEN_CONFIRMED');
    expect(normalizeCanonicalAvailability({ applicationAvailability: 'SEASONAL_WINDOW' })).toBe(
      'PERIODIC_OR_WINDOW_BASED'
    );
    expect(normalizeCanonicalAvailability({ applicationAvailability: 'STATE_NOTIFIED' })).toBe(
      'PERIODIC_OR_WINDOW_BASED'
    );
    expect(normalizeCanonicalAvailability({ applicationAvailability: 'CHECK_PORTAL' })).toBe('UNKNOWN');
    expect(normalizeCanonicalAvailability({ applicationAvailability: 'CLOSED' })).toBe('NOT_OPEN');
    expect(normalizeOperationalStatus({ status: 'ACTIVE' })).toBe('ACTIVE_CONFIRMED');
    expect(normalizeOperationalStatus({ status: 'UNDER_VERIFICATION' })).toBe('UNDER_VERIFICATION');
    expect(normalizeOperationalStatus({ status: 'EXPIRED' })).toBe('EXPIRED_OR_CLOSED');
  });

  it('implements all 9 CTA policy scenarios with strict priority ordering', () => {
    // 1. DISABLED_CLOSED overrides OPEN_CONFIRMED if EXPIRED / HISTORICAL / INACTIVE / NOT_OPEN
    const closed = resolveSchemeApplyCta({
      schemeCode: 'OLD-1',
      status: 'EXPIRED',
      operationalStatus: 'HISTORICAL',
      programmeType: 'DIRECT_FARMER_SCHEME',
      accessType: 'DIRECT_APPLICATION',
      canonicalAvailability: 'OPEN_CONFIRMED',
      officialUrl: 'https://example.gov.in/old',
    });
    expect(closed.mode).toBe('DISABLED_CLOSED');
    expect(closed.priority).toBe(1);
    expect(closed.showPrimaryApplyCta).toBe(false);
    expect(closed.actionKind).toBe('NONE');

    // 2. UNDER_VERIFICATION blocks Apply even if accessType is DIRECT_APPLICATION
    const underVerif = resolveSchemeApplyCta({
      schemeCode: 'VERIF-1',
      status: 'UNDER_VERIFICATION',
      operationalStatus: 'UNDER_VERIFICATION',
      verificationStatus: 'PENDING_VERIFICATION',
      programmeType: 'DIRECT_FARMER_SCHEME',
      accessType: 'DIRECT_APPLICATION',
      officialUrl: 'https://example.gov.in/verif',
    });
    expect(underVerif.mode).toBe('UNDER_VERIFICATION');
    expect(underVerif.priority).toBe(2);
    expect(underVerif.showPrimaryApplyCta).toBe(false);
    expect(underVerif.actionKind).toBe('REFERENCE_ONLY');

    // 3. INVITE_ONLY suppresses Apply button
    const inviteOnly = resolveSchemeApplyCta({
      schemeCode: 'INV-1',
      status: 'ACTIVE',
      operationalStatus: 'ACTIVE_CONFIRMED',
      programmeType: 'INSTITUTIONAL_SUPPORT',
      accessType: 'INVITE_ONLY',
      canonicalAvailability: 'INVITE_ONLY',
      officialUrl: 'https://example.gov.in/invite',
    });
    expect(inviteOnly.mode).toBe('INVITE_ONLY');
    expect(inviteOnly.priority).toBe(3);
    expect(inviteOnly.showPrimaryApplyCta).toBe(false);
    expect(inviteOnly.actionKind).toBe('REFERENCE_ONLY');

    // 4. CLUSTER_ONLY (FPO / NGO / INFRASTRUCTURE_PROGRAMME) exposes non-Apply cluster guide
    const cluster = resolveSchemeApplyCta({
      schemeCode: 'CLU-1',
      status: 'ACTIVE',
      operationalStatus: 'ACTIVE_CONFIRMED',
      programmeType: 'INSTITUTIONAL_SUPPORT',
      accessType: 'FPO_OR_CLUSTER',
      officialUrl: 'https://example.gov.in/cluster',
    });
    expect(cluster.mode).toBe('CLUSTER_ONLY');
    expect(cluster.priority).toBe(4);
    expect(cluster.showPrimaryApplyCta).toBe(false);
    expect(cluster.actionKind).toBe('CLUSTER_GUIDE');

    // 5. PORTAL_OR_ADVISORY (GOVERNMENT_PORTAL / FARMER_REGISTRY / REGISTRATION_ONLY)
    const portal = resolveSchemeApplyCta({
      schemeCode: 'PORTAL-1',
      status: 'ACTIVE',
      operationalStatus: 'ACTIVE_CONFIRMED',
      programmeType: 'GOVERNMENT_PORTAL',
      accessType: 'PORTAL_ONLY',
      officialUrl: 'https://enam.gov.in/',
    });
    expect(portal.mode).toBe('PORTAL_OR_ADVISORY');
    expect(portal.priority).toBe(5);
    expect(portal.showPrimaryApplyCta).toBe(false);
    expect(portal.actionKind).toBe('PORTAL_GATEWAY');
    expect(portal.technicalAdvisoryEn).toContain('TLS');

    // 6. UNKNOWN_AVAILABILITY blocks Direct Apply CTA when availability is UNKNOWN
    const unknownAvail = resolveSchemeApplyCta({
      schemeCode: 'UNK-1',
      status: 'ACTIVE',
      operationalStatus: 'ACTIVE_CONFIRMED',
      programmeType: 'DIRECT_FARMER_SCHEME',
      accessType: 'DIRECT_APPLICATION',
      canonicalAvailability: 'UNKNOWN',
      officialUrl: 'https://example.gov.in/unknown',
    });
    expect(unknownAvail.mode).toBe('UNKNOWN_AVAILABILITY');
    expect(unknownAvail.priority).toBe(6);
    expect(unknownAvail.showPrimaryApplyCta).toBe(false);

    // 7. BANK_MEDIATED renders intermediary process CTA instead of solo Direct Apply
    const bank = resolveSchemeApplyCta({
      schemeCode: 'BANK-1',
      status: 'ACTIVE',
      operationalStatus: 'ACTIVE_CONFIRMED',
      programmeType: 'DIRECT_FARMER_SCHEME',
      accessType: 'BANK_OR_INSTITUTION_MEDIATED',
      canonicalAvailability: 'OPEN_CONFIRMED',
      officialUrl: 'https://example.gov.in/bank',
    });
    expect(bank.mode).toBe('BANK_MEDIATED');
    expect(bank.priority).toBe(7);
    expect(bank.showPrimaryApplyCta).toBe(false);
    expect(bank.actionKind).toBe('BANK_PROCESS');

    // 8. DIRECT_SEASONAL renders Seasonal Apply CTA ONLY with dated VERIFIED_OFFICIAL proof + confirmed window
    const seasonal = resolveSchemeApplyCta({
      schemeCode: 'SEAS-1',
      status: 'ACTIVE',
      operationalStatus: 'ACTIVE_CONFIRMED',
      programmeType: 'DIRECT_FARMER_SCHEME',
      accessType: 'DIRECT_APPLICATION',
      canonicalAvailability: 'PERIODIC_OR_WINDOW_BASED',
      evidenceLevel: 'VERIFIED_OFFICIAL',
      publicationDate: '2026-11-15',
      currentWindowConfirmed: true,
      applicationDeadline: 'Subject to state DBT portal release',
      officialUrl: 'https://example.gov.in/seasonal',
    });
    expect(seasonal.mode).toBe('DIRECT_SEASONAL');
    expect(seasonal.priority).toBe(8);
    expect(seasonal.showPrimaryApplyCta).toBe(true);
    expect(seasonal.actionKind).toBe('SEASONAL_APPLY');
    expect(seasonal.windowConditionEn).toContain('state DBT portal release');

    // 9. DIRECT_OPEN renders primary Direct Apply CTA ONLY when all 4 gates pass
    const directOpen = resolveSchemeApplyCta({
      schemeCode: 'OPEN-1',
      status: 'ACTIVE',
      operationalStatus: 'ACTIVE_CONFIRMED',
      programmeType: 'DIRECT_FARMER_SCHEME',
      accessType: 'DIRECT_APPLICATION',
      canonicalAvailability: 'OPEN_CONFIRMED',
      officialUrl: 'https://example.gov.in/open',
    });
    expect(directOpen.mode).toBe('DIRECT_OPEN');
    expect(directOpen.priority).toBe(9);
    expect(directOpen.showPrimaryApplyCta).toBe(true);
    expect(directOpen.actionKind).toBe('PRIMARY_APPLY');
  });

  it('shows technical portal advisories for degraded domains without marking schemes EXPIRED', () => {
    const pkvyDecision = resolveSchemeApplyCta({
      schemeCode: 'PKVY',
      status: 'ACTIVE',
      operationalStatus: 'ACTIVE_CONFIRMED',
      programmeType: 'INSTITUTIONAL_SUPPORT',
      accessType: 'FPO_OR_CLUSTER',
      canonicalAvailability: 'PERIODIC_OR_WINDOW_BASED',
      officialUrl: 'https://pgsindia-ncof.gov.in/',
      applicationUrl: 'https://jaivikkheti.in/',
    });
    expect(pkvyDecision.mode).toBe('CLUSTER_ONLY');
    expect(pkvyDecision.technicalAdvisoryEn).toContain('SSL');
    // jaivikkheti.in has avoidDirectLink = true so unsafe broken applicationUrl is swapped out
    expect(pkvyDecision.actionUrl).toBe('https://pgsindia-ncof.gov.in/');

    const seednetDecision = resolveSchemeApplyCta({
      schemeCode: 'SMSP-SEED',
      status: 'ACTIVE',
      operationalStatus: 'ACTIVE_CONFIRMED',
      programmeType: 'GOVERNMENT_PORTAL',
      accessType: 'PORTAL_ONLY',
      canonicalAvailability: 'OPEN_CONFIRMED',
      officialUrl: 'https://seednet.gov.in/',
    });
    expect(seednetDecision.mode).toBe('PORTAL_OR_ADVISORY');
    expect(seednetDecision.technicalAdvisoryEn).toContain('503');
  });

  it('resolves every single one of the 22 curated schemes deterministically', () => {
    expect(VERIFIED_SCHEMES_DATASET).toHaveLength(22);
    expect(VERIFIED_SCHEMES_DATASET.some((s) => s.schemeCode === 'PM-MKSSY')).toBe(false);

    const directOpenCodes: string[] = [];
    const seasonalCheckCodes: string[] = [];
    const expectedModes: Record<string, string> = {
      'PM-KISAN': 'DIRECT_OPEN',
      'PM-KMY': 'DIRECT_OPEN',
      'MP-KALYAN': 'DIRECT_OPEN',
      'PMKSY-PDMC': 'SEASONAL_CHECK_WINDOW',
      SMAM: 'SEASONAL_CHECK_WINDOW',
      PMFBY: 'BANK_MEDIATED',
      KCC: 'BANK_MEDIATED',
      'MIDH-NHB': 'BANK_MEDIATED',
      NLM: 'BANK_MEDIATED',
      PMMSY: 'BANK_MEDIATED',
      PKVY: 'CLUSTER_ONLY',
      ENAM: 'PORTAL_OR_ADVISORY',
      SHC: 'PORTAL_OR_ADVISORY',
      'SMSP-SEED': 'PORTAL_OR_ADVISORY',
      'MP-EKRISHI-YANTRA': 'PORTAL_OR_ADVISORY',
      'UP-AGRIDARSHAN': 'PORTAL_OR_ADVISORY',
      'FPO-10000': 'DISABLED_CLOSED',
      AIF: 'UNDER_VERIFICATION',
      'PM-KUSUM': 'UNDER_VERIFICATION',
      NMNF: 'CLUSTER_ONLY',
      'MH-MAHADBT': 'UNDER_VERIFICATION',
      RGM: 'UNDER_VERIFICATION',
    };

    for (const scheme of VERIFIED_SCHEMES_DATASET) {
      const decision = resolveSchemeApplyCta(scheme);
      expect(decision.mode, `Unexpected CTA mode for ${scheme.schemeCode}`).toBe(
        expectedModes[scheme.schemeCode]
      );
      if (decision.mode === 'DIRECT_OPEN') directOpenCodes.push(scheme.schemeCode);
      if (decision.mode === 'SEASONAL_CHECK_WINDOW') seasonalCheckCodes.push(scheme.schemeCode);
    }

    expect(directOpenCodes.sort()).toEqual(['MP-KALYAN', 'PM-KISAN', 'PM-KMY']);
    expect(seasonalCheckCodes.sort()).toEqual(['PMKSY-PDMC', 'SMAM']);
  });

  it('FIX 2 regression: blocks seasonal Apply CTA without dated evidence & open window confirmation', () => {
    // 1. PMKSY-PDMC with unknown publicationDate -> informational portal link only
    const pmksy = resolveSchemeApplyCta({
      schemeCode: 'PMKSY-PDMC',
      status: 'ACTIVE',
      operationalStatus: 'ACTIVE_CONFIRMED',
      programmeType: 'DIRECT_FARMER_SCHEME',
      accessType: 'DIRECT_APPLICATION',
      applicationAvailability: 'STATE_NOTIFIED',
      canonicalAvailability: 'PERIODIC_OR_WINDOW_BASED',
      evidenceLevel: 'OFFICIAL_LISTING',
      publicationDate: 'UNKNOWN',
      officialUrl: 'https://pmksy.gov.in/',
    });
    expect(pmksy.mode).toBe('SEASONAL_CHECK_WINDOW');
    expect(pmksy.showPrimaryApplyCta).toBe(false);
    expect(pmksy.actionKind).toBe('PORTAL_GATEWAY');
    expect(pmksy.actionUrl).toBe('https://pmksy.gov.in/');
    expect(pmksy.ctaLabelEn).toContain('Check Current Window');

    // 2. SMAM with OFFICIAL_LISTING evidence (no VERIFIED_OFFICIAL dated window) -> no primary Apply CTA
    const smam = resolveSchemeApplyCta({
      schemeCode: 'SMAM',
      status: 'ACTIVE',
      operationalStatus: 'ACTIVE_CONFIRMED',
      programmeType: 'DIRECT_FARMER_SCHEME',
      accessType: 'DIRECT_APPLICATION',
      applicationAvailability: 'STATE_NOTIFIED',
      canonicalAvailability: 'PERIODIC_OR_WINDOW_BASED',
      evidenceLevel: 'OFFICIAL_LISTING',
      publicationDate: 'UNKNOWN',
      applicableSeasons: ['KHARIF', 'RABI'],
      officialUrl: 'https://agrimachinery.nic.in/',
    });
    expect(smam.mode).toBe('SEASONAL_CHECK_WINDOW');
    expect(smam.showPrimaryApplyCta).toBe(false);
    expect(smam.technicalAdvisoryEn).toContain('agrimachinery.nic.in');

    // 3. Seasonal scheme with dated VERIFIED_OFFICIAL evidence AND active window confirmed
    const now = Date.now();
    const confirmedWindowScheme = resolveSchemeApplyCta({
      schemeCode: 'SEASONAL-CONFIRMED',
      status: 'ACTIVE',
      operationalStatus: 'ACTIVE_CONFIRMED',
      programmeType: 'DIRECT_FARMER_SCHEME',
      accessType: 'DIRECT_APPLICATION',
      canonicalAvailability: 'PERIODIC_OR_WINDOW_BASED',
      evidenceLevel: 'VERIFIED_OFFICIAL',
      publicationDate: '2026-11-20',
      windowStartDate: new Date(now - 86400000).toISOString(),
      windowEndDate: new Date(now + 86400000).toISOString(),
      officialUrl: 'https://example.gov.in/confirmed-window',
    });
    expect(confirmedWindowScheme.mode).toBe('DIRECT_SEASONAL');
    expect(confirmedWindowScheme.showPrimaryApplyCta).toBe(true);
    expect(confirmedWindowScheme.actionKind).toBe('SEASONAL_APPLY');

    // 4. Seasonal scheme with UNKNOWN availability -> UNKNOWN_AVAILABILITY (no Apply CTA)
    const unknownSeasonal = resolveSchemeApplyCta({
      schemeCode: 'SEASONAL-UNK',
      status: 'ACTIVE',
      operationalStatus: 'ACTIVE_CONFIRMED',
      programmeType: 'DIRECT_FARMER_SCHEME',
      accessType: 'DIRECT_APPLICATION',
      applicationAvailability: 'CHECK_PORTAL',
      canonicalAvailability: 'UNKNOWN',
      officialUrl: 'https://example.gov.in/check',
    });
    expect(unknownSeasonal.mode).toBe('UNKNOWN_AVAILABILITY');
    expect(unknownSeasonal.showPrimaryApplyCta).toBe(false);

    // 5. Broken official application URL with valid informational fallback (not marked EXPIRED)
    const brokenAppFallback = resolveSchemeApplyCta({
      schemeCode: 'BROKEN-APP-URL',
      status: 'ACTIVE',
      operationalStatus: 'ACTIVE_CONFIRMED',
      programmeType: 'DIRECT_FARMER_SCHEME',
      accessType: 'DIRECT_APPLICATION',
      canonicalAvailability: 'PERIODIC_OR_WINDOW_BASED',
      evidenceLevel: 'OFFICIAL_LISTING',
      publicationDate: 'UNKNOWN',
      applicationUrlBroken: true,
      applicationUrl: 'https://broken-portal.example.gov.in/apply',
      officialUrl: 'https://pmksy.gov.in/',
    });
    expect(brokenAppFallback.mode).toBe('SEASONAL_CHECK_WINDOW');
    expect(brokenAppFallback.showPrimaryApplyCta).toBe(false);
    expect(brokenAppFallback.actionUrl).toBe('https://pmksy.gov.in/');
    expect(brokenAppFallback.technicalAdvisoryEn).toContain('informational official portal link');

    // 6. Farmer-specific NEEDS_VERIFICATION does NOT disable a valid scheme-level DIRECT_OPEN route
    const farmerNeedsVerifOnValidScheme = resolveSchemeApplyCta({
      schemeCode: 'PM-KISAN',
      status: 'ACTIVE',
      operationalStatus: 'ACTIVE_CONFIRMED',
      programmeType: 'DIRECT_FARMER_SCHEME',
      accessType: 'DIRECT_APPLICATION',
      canonicalAvailability: 'OPEN_CONFIRMED',
      evidenceLevel: 'VERIFIED_OFFICIAL',
      publicationDate: '2026-07-31',
      officialUrl: 'https://pmkisan.gov.in/',
      eligibility: { eligibilityStatus: 'NEEDS_VERIFICATION' },
    });
    expect(farmerNeedsVerifOnValidScheme.mode).toBe('DIRECT_OPEN');
    expect(farmerNeedsVerifOnValidScheme.showPrimaryApplyCta).toBe(true);
  });
});

describe('Yojana Phase 4A — Admin Verification Bypass Fix & Taxonomy Validation', () => {
  let adminToken = '';
  let farmerToken = '';

  beforeEach(async () => {
    await Promise.all([
      GovernmentScheme.deleteMany({}),
      SchemeAuditLog.deleteMany({}),
      User.deleteMany({}),
    ]);

    const farmerReg = await request(app).post('/api/v1/auth/register').send({
      name: 'Ramesh Farmer',
      phone: '9876543219',
      password: 'password123',
      state: 'Madhya Pradesh',
      district: 'Indore',
      landOwnershipStatus: 'OWNER',
      farmSizeAcres: 3.0,
      primaryCrops: ['Wheat'],
      currentSeason: 'RABI',
      irrigationSource: 'Rainfed',
      hasBankAccount: true,
    });
    farmerToken = farmerReg.body.data.token;

    const adminReg = await request(app)
      .post('/api/v1/auth/admin/provision')
      .set('x-admin-key', config.ADMIN_API_KEY)
      .send({
        name: 'Audit Admin',
        phone: '9876543298',
        password: 'adminpassword123',
      });
    adminToken = adminReg.body.data.token;
  });

  it('Mongoose pre-validate never auto-sets verificationStatus = VERIFIED for ACTIVE creations', async () => {
    const doc = await GovernmentScheme.create({
      schemeCode: 'MODEL-ACTIVE-TEST',
      schemeName: 'Model Active Without Proof',
      ministry: 'Test Ministry',
      benefitType: 'Subsidy',
      benefitDescription: 'Test description',
      eligibilitySummary: 'All farmers',
      officialUrl: 'https://example.gov.in/test',
      status: 'ACTIVE',
    });
    expect(doc.verificationStatus).toBe('PENDING_VERIFICATION');
    expect(doc.programmeType).toBe('OTHER');
    expect(doc.accessType).toBe('NOT_ESTABLISHED');
    expect(doc.evidenceLevel).toBe('UNDER_VERIFICATION');
    expect(doc.publicationDate).toBe('UNKNOWN');
  });

  it('downgrades unverified adminCreateScheme status: ACTIVE to UNDER_VERIFICATION + PENDING_VERIFICATION and logs audit note', async () => {
    const res = await request(app)
      .post('/api/v1/schemes/admin')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        schemeCode: 'BYPASS-TEST-1',
        schemeName: 'Unverified Active Bypass Test',
        ministry: 'Ministry of Agriculture',
        benefitType: 'Direct Transfer',
        benefitDescription: 'Should NOT go live unverified',
        eligibilitySummary: 'Farmers',
        officialUrl: 'https://example.gov.in/',
        status: 'ACTIVE',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('UNDER_VERIFICATION');
    expect(res.body.data.verificationStatus).toBe('PENDING_VERIFICATION');
    expect(res.body.data.operationalStatus).toBe('UNDER_VERIFICATION');
    expect(res.body.data.lastVerifiedAt).toBeNull();

    // Must NOT appear in default public ACTIVE list
    const publicRes = await request(app).get('/api/v1/schemes');
    expect(publicRes.body.data.some((s: any) => s.schemeCode === 'BYPASS-TEST-1')).toBe(false);

    // Must appear in audit log with explicit downgrade explanation
    const auditLogs = await SchemeAuditLog.find({ schemeCode: 'BYPASS-TEST-1' }).lean();
    expect(auditLogs).toHaveLength(1);
    expect(auditLogs[0].note).toContain('downgraded to UNDER_VERIFICATION');
  });

  it('allows status: ACTIVE + VERIFIED when admin supplies complete documentary verification proof', async () => {
    const res = await request(app)
      .post('/api/v1/schemes/admin')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        schemeCode: 'VERIFIED-DOC-1',
        schemeName: 'Verified Gazette Scheme',
        ministry: 'Ministry of Agriculture & Farmers Welfare',
        benefitType: 'Direct Income Support',
        benefitDescription: 'Verified support with PIB proof',
        eligibilitySummary: 'Small landholders',
        officialUrl: 'https://pmkisan.gov.in/',
        documentUrl: 'https://pib.gov.in/PressReleasePage.aspx?PRID=2292437',
        officialSourceName: 'Press Information Bureau / MoA&FW',
        publicationDate: '2026-07-31',
        programmeType: 'DIRECT_FARMER_SCHEME',
        accessType: 'DIRECT_APPLICATION',
        beneficiaryUnit: 'INDIVIDUAL_FARMER',
        benefitCategory: 'CASH_TRANSFER',
        operationalStatus: 'ACTIVE_CONFIRMED',
        canonicalAvailability: 'OPEN_CONFIRMED',
        evidenceLevel: 'VERIFIED_OFFICIAL',
        status: 'ACTIVE',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('ACTIVE');
    expect(res.body.data.verificationStatus).toBe('VERIFIED');
    expect(res.body.data.operationalStatus).toBe('ACTIVE_CONFIRMED');
    expect(res.body.data.lastVerifiedAt).toBeTruthy();
  });

  it('rejects invalid cross-field combinations and unverified PUT verificationStatus promotion with 400', async () => {
    // 1. VERIFIED_OFFICIAL with publicationDate = UNKNOWN
    const badPub = await request(app)
      .post('/api/v1/schemes/admin')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        schemeCode: 'BAD-PUB-1',
        schemeName: 'Missing Pub Date',
        ministry: 'Test',
        benefitType: 'Grant',
        benefitDescription: 'Test',
        eligibilitySummary: 'Test',
        officialUrl: 'https://pib.gov.in/PressReleasePage.aspx?PRID=2292437',
        evidenceLevel: 'VERIFIED_OFFICIAL',
        publicationDate: 'UNKNOWN',
      });
    expect(badPub.status).toBe(400);

    // 2. VERIFIED_OFFICIAL with homepage-only URL
    const badHomepage = await request(app)
      .post('/api/v1/schemes/admin')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        schemeCode: 'BAD-HOME-1',
        schemeName: 'Homepage Proof Rejected',
        ministry: 'Test',
        benefitType: 'Grant',
        benefitDescription: 'Test',
        eligibilitySummary: 'Test',
        officialUrl: 'https://agricoop.gov.in/',
        evidenceLevel: 'VERIFIED_OFFICIAL',
        publicationDate: '2026-07-31',
      });
    expect(badHomepage.status).toBe(400);

    // 3. DIRECT_FARMER_SCHEME + FPO_OR_CLUSTER invalid combination
    const badCombo = await request(app)
      .post('/api/v1/schemes/admin')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        schemeCode: 'BAD-COMBO-1',
        schemeName: 'Invalid Access Combo',
        ministry: 'Test',
        benefitType: 'Grant',
        benefitDescription: 'Test',
        eligibilitySummary: 'Test',
        officialUrl: 'https://example.gov.in/',
        programmeType: 'DIRECT_FARMER_SCHEME',
        accessType: 'FPO_OR_CLUSTER',
      });
    expect(badCombo.status).toBe(400);

    // 4. PUT /admin/:id cannot mark VERIFIED without documentary proof
    const draft = await request(app)
      .post('/api/v1/schemes/admin')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        schemeCode: 'PUT-GUARD-1',
        schemeName: 'Draft For Update Guard',
        ministry: 'Test',
        benefitType: 'Grant',
        benefitDescription: 'Test',
        eligibilitySummary: 'Test',
        officialUrl: 'https://example.gov.in/',
        status: 'UNDER_VERIFICATION',
      });
    expect(draft.status).toBe(201);

    const promoAttempt = await request(app)
      .put('/api/v1/schemes/admin/PUT-GUARD-1')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        verificationStatus: 'VERIFIED',
      });
    expect(promoAttempt.status).toBe(400);

    // 5. Farmer still blocked on admin create (RBAC sanity)
    const farmerAttempt = await request(app)
      .post('/api/v1/schemes/admin')
      .set('Authorization', `Bearer ${farmerToken}`)
      .send({ schemeCode: 'NO', schemeName: 'No', officialUrl: 'https://example.gov.in/' });
    expect(farmerAttempt.status).toBe(403);
  });
});

describe('Yojana Phase 4A — Backward Compatibility, Migration Safety & 22-Scheme Regression', () => {
  it('exposes conservative legacy fallbacks for pre-Phase-4A documents missing taxonomy fields', async () => {
    await GovernmentScheme.deleteMany({});
    await GovernmentScheme.collection.insertOne({
      schemeCode: 'LEGACY-RAW-1',
      slug: 'legacy-raw-1',
      schemeName: 'Legacy Raw Scheme Record',
      category: 'INCOME_SUPPORT',
      governmentLevel: 'CENTRAL',
      ministry: 'Ministry of Agriculture',
      benefitType: 'Income Support',
      benefitDescription: 'Inserted before taxonomy migration',
      eligibilitySummary: 'Small farmers',
      applicableStates: [],
      officialUrl: 'https://example.gov.in/legacy',
      status: 'ACTIVE',
      isActive: true,
      verificationStatus: 'VERIFIED',
      applicationAvailability: 'OPEN',
    });

    const res = await request(app).get('/api/v1/schemes/LEGACY-RAW-1');
    expect(res.status).toBe(200);
    expect(res.body.data.programmeType).toBe('OTHER');
    expect(res.body.data.accessType).toBe('NOT_ESTABLISHED');
    expect(res.body.data.beneficiaryUnit).toBe('UNKNOWN');
    expect(res.body.data.benefitCategory).toBe('UNKNOWN');
    expect(res.body.data.evidenceLevel).toBe('UNDER_VERIFICATION');
    expect(res.body.data.publicationDate).toBe('UNKNOWN');
    expect(res.body.data.canonicalAvailability).toBe('OPEN_CONFIRMED');
    expect(res.body.data.operationalStatus).toBe('ACTIVE_CONFIRMED');
  });

  it('backfillBaselineTaxonomyMetadata populates metadata additively without overwriting admin edits on restart', async () => {
    await GovernmentScheme.deleteMany({});
    await ensureSchemesSeededOnEmptyDb();

    // Simulate admin changing PM-KISAN status/adminNotes and clearing its taxonomy fields to test backfill
    await GovernmentScheme.updateOne(
      { schemeCode: 'PM-KISAN' },
      {
        $set: { adminNotes: 'Admin custom review note preserved' },
        $unset: { programmeType: '', accessType: '', portalAvailabilityNote: '' },
      }
    );

    const backfill = await backfillBaselineTaxonomyMetadata();
    expect(backfill.updated).toBeGreaterThanOrEqual(1);

    // Simulate server restart empty-check
    const seededAgain = await ensureSchemesSeededOnEmptyDb();
    expect(seededAgain.seeded).toBe(false);

    const pmKisan = await GovernmentScheme.findOne({ schemeCode: 'PM-KISAN' }).lean();
    expect(pmKisan?.adminNotes).toBe('Admin custom review note preserved');
    expect(pmKisan?.programmeType).toBe(BASELINE_22_TAXONOMY_METADATA['PM-KISAN'].programmeType);
    expect(pmKisan?.accessType).toBe(BASELINE_22_TAXONOMY_METADATA['PM-KISAN'].accessType);
    expect(pmKisan?.portalAvailabilityNote).toBeTruthy();

    // Confirm all 22 curated schemes carry Phase 4A taxonomy metadata cleanly
    const allCount = await GovernmentScheme.countDocuments({});
    expect(allCount).toBe(22);
  });

  it('evaluates all 22 baseline schemes cleanly via /api/v1/schemes/recommendations with zero regressions', async () => {
    await GovernmentScheme.deleteMany({});
    await syncVerifiedSchemes({ overwriteExisting: true });

    const recRes = await request(app)
      .post('/api/v1/schemes/recommendations')
      .send({
        farmerProfile: {
          state: 'Madhya Pradesh',
          district: 'Indore',
          landOwnershipStatus: 'OWNER',
          farmSizeAcres: 3.0,
          primaryCrops: ['Wheat', 'Soybean'],
          currentSeason: 'RABI',
          irrigationSource: 'Rainfed',
          hasBankAccount: true,
          pmKisanRegistered: true,
          isIncomeTaxPayer: false,
          isGovtOrExcludedCategory: false,
          hasSocialSecurityCoverage: false,
          landHeldBeforeFeb2019OrInherited: true,
          age: 35,
          isBplOrAntyodaya: false,
        },
      });

    expect(recRes.status).toBe(200);
    const { grouped, summary } = recRes.body.data;
    expect(summary.totalEvaluated).toBe(22);
    expect(grouped.eligible.some((s: any) => s.schemeCode === 'PM-KISAN')).toBe(true);
    expect(grouped.eligible.some((s: any) => s.schemeCode === 'MP-KALYAN')).toBe(true);
    // Rainfed farmer without pump -> PM-KUSUM must NOT false-positive ELIGIBLE
    expect(grouped.eligible.some((s: any) => s.schemeCode === 'PM-KUSUM')).toBe(false);
    expect(grouped.needsVerification.some((s: any) => s.schemeCode === 'PM-KUSUM')).toBe(true);
    // Out-of-state UP scheme remains NOT_ELIGIBLE; under-verification MH-MAHADBT remains isolated in needsVerification
    expect(grouped.notEligible.some((s: any) => s.schemeCode === 'UP-AGRIDARSHAN')).toBe(true);
    expect(grouped.needsVerification.some((s: any) => s.schemeCode === 'MH-MAHADBT')).toBe(true);
  });
});

describe('Yojana Profile-First UX & NEEDS_VERIFICATION Diagnosis Verification', () => {
  it('validates farmer profile drafts cleanly and rejects empty or incomplete profiles for recommendations', () => {
    const emptyDraft = createEmptyProfileDraft();
    expect(validateFarmerProfileForRecommendations(emptyDraft).valid).toBe(false);

    // State-only partial profile without landOwnershipStatus is rejected
    const partialStateOnly = validateFarmerProfileForRecommendations({ state: 'Madhya Pradesh' });
    expect(partialStateOnly.valid).toBe(false);
    expect(partialStateOnly.missingRequired).toContain('landOwnershipStatus');

    // Ownership-only partial profile without state is rejected
    const partialOwnerOnly = validateFarmerProfileForRecommendations({ landOwnershipStatus: 'OWNER' });
    expect(partialOwnerOnly.valid).toBe(false);
    expect(partialOwnerOnly.missingRequired).toContain('state');

    // Valid minimum profile (state + landOwnershipStatus) passes while leaving optional fields missing
    const validMin = validateFarmerProfileForRecommendations({
      state: 'Madhya Pradesh',
      landOwnershipStatus: 'OWNER',
    });
    expect(validMin.valid).toBe(true);
    expect(validMin.payload.state).toBe('Madhya Pradesh');
  });

  it('confirms the 2 empty-profile NEEDS_VERIFICATION schemes (MH-MAHADBT and RGM) stay NEEDS_VERIFICATION due to scheme-level status even with a valid profile', async () => {
    await GovernmentScheme.deleteMany({});
    await syncVerifiedSchemes({ overwriteExisting: true });

    // 1. Empty profile produces 20 POTENTIALLY_ELIGIBLE and 2 NEEDS_VERIFICATION (MH-MAHADBT & RGM)
    const emptyRes = await request(app)
      .post('/api/v1/schemes/recommendations')
      .send({ farmerProfile: {} });
    expect(emptyRes.status).toBe(200);
    expect(emptyRes.body.data.summary.potentiallyEligibleCount).toBe(20);
    expect(emptyRes.body.data.summary.needsVerificationCount).toBe(2);
    const emptyNvCodes = emptyRes.body.data.grouped.needsVerification
      .map((s: any) => s.schemeCode)
      .sort();
    expect(emptyNvCodes).toEqual(['MH-MAHADBT', 'RGM']);

    // 2. Valid complete MP profile + RGM/MH-MAHADBT remain NEEDS_VERIFICATION while other schemes resolve to ELIGIBLE/NOT_ELIGIBLE/POTENTIALLY_ELIGIBLE
    const validRes = await request(app)
      .post('/api/v1/schemes/recommendations')
      .send({
        farmerProfile: {
          state: 'Maharashtra',
          district: 'Pune',
          landOwnershipStatus: 'OWNER',
          farmSizeAcres: 2.5,
          primaryCrops: ['Soybean'],
          currentSeason: 'KHARIF',
          irrigationSource: 'Canal',
          hasBankAccount: true,
          dairyActivity: true,
          livestockOwnership: true,
          farmingType: 'CONVENTIONAL',
          isIncomeTaxPayer: false,
          isGovtOrExcludedCategory: false,
          landHeldBeforeFeb2019OrInherited: true,
          age: 35,
        },
      });
    expect(validRes.status).toBe(200);
    const { grouped } = validRes.body.data;
    expect(grouped.eligible.some((s: any) => s.schemeCode === 'PM-KISAN')).toBe(true);
    expect(grouped.notEligible.some((s: any) => s.schemeCode === 'UP-AGRIDARSHAN')).toBe(true);
    expect(grouped.potentiallyEligible.some((s: any) => s.schemeCode === 'MIDH-NHB')).toBe(true);
    expect(grouped.needsVerification.some((s: any) => s.schemeCode === 'MH-MAHADBT')).toBe(true);
    expect(grouped.needsVerification.some((s: any) => s.schemeCode === 'RGM')).toBe(true);
    // AIF also genuinely requires external DPR/bank verification
    expect(grouped.needsVerification.some((s: any) => s.schemeCode === 'AIF')).toBe(true);
  });

  it('produces plain bilingual 5-point verification explanations distinguishing scheme-level, farmer-specific, and external checks', () => {
    const mhMeta = getVerificationExplanationMeta(
      {
        schemeCode: 'MH-MAHADBT',
        status: 'UNDER_VERIFICATION',
        verificationStatus: 'PENDING_VERIFICATION',
        department: 'Department of Agriculture, Government of Maharashtra',
        documentsRequired: ['7/12 Extract & 8-A Certificate'],
      },
      {
        eligibilityStatus: 'NEEDS_VERIFICATION',
        summaryEn: 'Scheme guidelines or active status are currently under verification.',
        summaryHi: 'योजना के नियम या सक्रिय स्थिति वर्तमान में सत्यापन के अधीन हैं।',
        missingInfo: [],
        nextStepEn: 'Check mahadbt.maharashtra.gov.in',
        nextStepHi: 'mahadbt.maharashtra.gov.in जांचें',
      }
    );
    expect(mhMeta.showVerificationPanel).toBe(true);
    expect(mhMeta.scope).toBe('SCHEME_LEVEL');
    expect(mhMeta.scopeLabelEn).toContain('Scheme-Level');
    expect(mhMeta.verifierEn).toContain('Maharashtra');
    expect(mhMeta.neededEn).toContain('7/12');
    expect(mhMeta.nextStepHi).toContain('mahadbt.maharashtra.gov.in');

    const pkvyFarmerOnly = getVerificationExplanationMeta(
      {
        schemeCode: 'PKVY',
        status: 'ACTIVE',
        verificationStatus: 'VERIFIED',
        accessType: 'FPO_OR_CLUSTER',
        documentsRequired: ['Aadhaar & Land record'],
      },
      {
        eligibilityStatus: 'POTENTIALLY_ELIGIBLE',
        missingInfo: [{ field: 'farmingType', labelEn: 'Farming Practice', labelHi: 'खेती का प्रकार' }],
      }
    );
    expect(pkvyFarmerOnly.scope).toBe('FARMER_SPECIFIC');
    expect(pkvyFarmerOnly.neededEn).toContain('Farming Practice');
  });
});
