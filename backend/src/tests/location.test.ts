import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { administrativeService } from '../modules/location/administrative.service';
import { Crop } from '../models/Crop';
import { User } from '../models/User';
import { AdministrativeDivision } from '../models/AdministrativeDivision';
import { config } from '../config/env';

const app = createApp();

describe('Authoritative Administrative Location & Hierarchy Module', () => {
  // ── 1. States & Union Territories Endpoint ──────────────────────────────────
  it('GET /api/v1/locations/states returns all 36 Indian States and Union Territories', async () => {
    const res = await request(app).get('/api/v1/locations/states');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.total).toBe(36);
    expect(res.body.data.states).toHaveLength(36);

    const states = res.body.data.states;
    const stateTypes = states.filter((s: any) => s.type === 'STATE');
    const utTypes = states.filter((s: any) => s.type === 'UT');

    expect(stateTypes).toHaveLength(28);
    expect(utTypes).toHaveLength(8);

    // Check specific states and UTs exist
    const names = states.map((s: any) => s.name);
    expect(names).toContain('Uttar Pradesh');
    expect(names).toContain('Madhya Pradesh');
    expect(names).toContain('Maharashtra');
    expect(names).toContain('Andhra Pradesh');
    expect(names).toContain('Kerala');
    expect(names).toContain('Delhi');
    expect(names).toContain('Jammu and Kashmir');
    expect(names).toContain('Ladakh');
    expect(names).toContain('Puducherry');

    // Verify alphabetical ordering
    const sorted = [...names].sort((a, b) => a.localeCompare(b));
    expect(names).toEqual(sorted);
  });

  // ── 2. Dependent Districts Endpoint ──────────────────────────────────────────
  it('GET /api/v1/locations/districts returns official districts and local designation', async () => {
    // Test Uttar Pradesh (Tehsil)
    const resUP = await request(app).get('/api/v1/locations/districts?state=Uttar Pradesh');
    expect(resUP.status).toBe(200);
    expect(resUP.body.data.state).toBe('Uttar Pradesh');
    expect(resUP.body.data.subDistrictLabel).toBe('Tehsil');
    expect(resUP.body.data.districts.length).toBeGreaterThan(0);
    const upDistricts = resUP.body.data.districts.map((d: any) => d.name);
    expect(upDistricts).toContain('Lucknow');
    expect(upDistricts).toContain('Kanpur Nagar');
    expect(upDistricts).toContain('Varanasi');

    // Test Andhra Pradesh (Mandal)
    const resAP = await request(app).get('/api/v1/locations/districts?state=Andhra Pradesh');
    expect(resAP.status).toBe(200);
    expect(resAP.body.data.subDistrictLabel).toBe('Mandal');

    // Test Maharashtra (Taluka)
    const resMH = await request(app).get('/api/v1/locations/districts?state=Maharashtra');
    expect(resMH.status).toBe(200);
    expect(resMH.body.data.subDistrictLabel).toBe('Taluka');
  });

  it('GET /api/v1/locations/districts rejects missing or invalid state', async () => {
    const resMissing = await request(app).get('/api/v1/locations/districts');
    expect(resMissing.status).toBe(400);

    const resInvalid = await request(app).get('/api/v1/locations/districts?state=InvalidStateName');
    expect(resInvalid.status).toBe(400);
    expect(resInvalid.body.error.message).toContain('not recognized');
  });

  // ── 3. Dependent Sub-Districts / Tehsils Endpoint ────────────────────────────
  it('GET /api/v1/locations/sub-districts returns authentic tehsils for valid state/district', async () => {
    const res = await request(app).get(
      '/api/v1/locations/sub-districts?state=Uttar Pradesh&district=Lucknow'
    );
    expect(res.status).toBe(200);
    expect(res.body.data.state).toBe('Uttar Pradesh');
    expect(res.body.data.district).toBe('Lucknow');
    expect(res.body.data.subDistrictLabel).toBe('Tehsil');
    expect(res.body.data.subDistricts.length).toBeGreaterThan(0);

    const tehsilNames = res.body.data.subDistricts.map((s: any) => s.name);
    expect(tehsilNames).toContain('Lucknow Sadar');
    expect(tehsilNames).toContain('Bakshi Ka Talab');
    expect(tehsilNames).toContain('Malihabad');
    expect(tehsilNames).toContain('Mohanlalganj');
  });

  it('GET /api/v1/locations/sub-districts rejects mismatching district and state', async () => {
    // Indore is in MP, not UP
    const res = await request(app).get(
      '/api/v1/locations/sub-districts?state=Uttar Pradesh&district=Indore'
    );
    expect(res.status).toBe(400);
    expect(res.body.error.message).toContain('does not belong to State');
  });

  // ── 4. Validation Helper Endpoint ────────────────────────────────────────────
  it('POST /api/v1/locations/validate validates consistent and inconsistent hierarchies', async () => {
    // Valid combination
    const validRes = await request(app)
      .post('/api/v1/locations/validate')
      .send({ state: 'Madhya Pradesh', district: 'Indore', subDistrict: 'Sanwer' });
    expect(validRes.status).toBe(200);
    expect(validRes.body.data.isValid).toBe(true);
    expect(validRes.body.data.normalizedState).toBe('Madhya Pradesh');
    expect(validRes.body.data.normalizedDistrict).toBe('Indore');
    expect(validRes.body.data.subDistrictLabel).toBe('Tehsil');

    // Mismatched combination
    const invalidRes = await request(app)
      .post('/api/v1/locations/validate')
      .send({ state: 'Punjab', district: 'Indore' });
    expect(invalidRes.status).toBe(200);
    expect(invalidRes.body.data.isValid).toBe(false);
    expect(invalidRes.body.data.error).toContain('does not belong to State "Punjab"');
  });

  // ── 5. Integration with Crop Assessments & Validation Reject ─────────────────
  it('POST /api/v1/crop-assessments rejects invalid district/state combination with 400', async () => {
    const res = await request(app)
      .post('/api/v1/crop-assessments')
      .send({
        season: 'KHARIF',
        state: 'Uttar Pradesh',
        district: 'Indore', // Invalid: Indore belongs to Madhya Pradesh
        waterAvailability: 'Assured irrigation',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.message).toContain('does not belong to State "Uttar Pradesh"');
  });

  it('POST /api/v1/crop-assessments succeeds with valid state, district, and subDistrict', async () => {
    // Ensure test crop exists
    await Crop.deleteMany({});
    await Crop.create({
      name: 'Summer Moong',
      localName: 'Moong',
      category: 'PULSE',
      seasons: ['ZAID'],
      conditions: {
        minTempC: 25,
        maxTempC: 40,
        soilTypes: ['Sandy Loam', 'Loamy', 'Alluvial'],
        phMin: 6.0,
        phMax: 7.5,
        waterRequirement: 'LOW',
      },
      sourceReference: 'ICAR-IIPR Kanpur 2023',
      conditionsVerified: true,
      isActive: true,
    });

    const res = await request(app)
      .post('/api/v1/crop-assessments')
      .send({
        season: 'ZAID',
        state: 'Uttar Pradesh',
        district: 'Lucknow',
        subDistrict: 'Bakshi Ka Talab',
        waterAvailability: 'Assured irrigation',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.location.state).toBe('Uttar Pradesh');
    expect(res.body.data.location.district).toBe('Lucknow');
    expect(res.body.data.location.subDistrict).toBe('Bakshi Ka Talab');
    expect(res.body.data.recommendations.length).toBeGreaterThan(0);
    expect(res.body.data.recommendations[0].cropName).toBe('Summer Moong');
  });

  // ── 6. Location Sync Admin Security Regression Tests ──────────────────────────
  it('POST /api/v1/locations/sync rejects unauthenticated, wrong API-key, and normal farmer requests', async () => {
    // 1. Bina token ya API key ke request 401 se reject honi chahiye
    const unauthRes = await request(app).post('/api/v1/locations/sync');
    expect(unauthRes.status).toBe(401);
    expect(unauthRes.body.success).toBe(false);
    expect(unauthRes.body.error.code).toBe('AUTHENTICATION_REQUIRED');

    // 2. Galat x-admin-key bhejne par 403 Forbidden milna chahiye
    const badKeyRes = await request(app)
      .post('/api/v1/locations/sync')
      .set('x-admin-key', 'wrong-admin-api-key');
    expect(badKeyRes.status).toBe(403);
    expect(badKeyRes.body.success).toBe(false);
    expect(badKeyRes.body.error.code).toBe('FORBIDDEN');

    // 3. Normal logged-in farmer JWT bhi admin sync endpoint access nahi kar sakta (403)
    await User.deleteMany({ phone: '9876501111' });
    const farmerReg = await request(app).post('/api/v1/auth/register').send({
      name: 'Kisan Test User',
      phone: '9876501111',
      password: 'Password@123',
    });
    expect(farmerReg.status).toBe(201);
    const farmerToken = farmerReg.body.data.token;

    const farmerSyncRes = await request(app)
      .post('/api/v1/locations/sync')
      .set('Authorization', `Bearer ${farmerToken}`);
    expect(farmerSyncRes.status).toBe(403);
    expect(farmerSyncRes.body.success).toBe(false);
    expect(farmerSyncRes.body.error.code).toBe('FORBIDDEN');
  });

  it('POST /api/v1/locations/sync succeeds for authorized Admin JWT and valid x-admin-key', async () => {
    await User.deleteMany({ phone: '9876502222' });
    await AdministrativeDivision.deleteMany({});

    // Admin provision endpoint ke zariye ek valid Admin JWT banate hain
    const adminProv = await request(app)
      .post('/api/v1/auth/admin/provision')
      .set('x-admin-key', config.ADMIN_API_KEY)
      .send({
        name: 'Location Admin',
        phone: '9876502222',
        password: 'AdminPassword@123',
      });
    expect(adminProv.status).toBe(201);
    const adminToken = adminProv.body.data.token;

    // 1. Authorized Admin Bearer JWT se sync safaltapoorvak chalna chahiye
    const adminRes = await request(app)
      .post('/api/v1/locations/sync')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.success).toBe(true);
    expect(adminRes.body.data.message).toContain('synced successfully');
    expect(adminRes.body.data.states).toBe(36);
    expect(adminRes.body.data.districts).toBeGreaterThan(0);
    expect(adminRes.body.data.subDistricts).toBeGreaterThan(0);

    const syncedStateCount = await AdministrativeDivision.countDocuments({
      type: { $in: ['STATE', 'UT'] },
    });
    expect(syncedStateCount).toBe(36);

    // 2. Valid server-to-server x-admin-key ke saath bhi idempotent sync work karna chahiye
    const apiKeyRes = await request(app)
      .post('/api/v1/locations/sync')
      .set('x-admin-key', config.ADMIN_API_KEY);
    expect(apiKeyRes.status).toBe(200);
    expect(apiKeyRes.body.success).toBe(true);
    expect(apiKeyRes.body.data.states).toBe(36);
  });
});
