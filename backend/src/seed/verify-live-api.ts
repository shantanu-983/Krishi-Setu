import http from 'http';

function makeRequest(options: http.RequestOptions, body?: any): Promise<{ statusCode: number; data: any }> {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          resolve({ statusCode: res.statusCode || 0, data: JSON.parse(data) });
        } catch {
          resolve({ statusCode: res.statusCode || 0, data });
        }
      });
    });
    req.on('error', reject);
    if (body) {
      req.write(typeof body === 'string' ? body : JSON.stringify(body));
    }
    req.end();
  });
}

async function verifyLiveApi() {
  console.log('Testing live backend at http://localhost:3000...');

  // 1. Health check
  try {
    const health = await makeRequest({
      hostname: 'localhost',
      port: 3000,
      path: '/api/v1/health',
      method: 'GET',
    });
    console.log('Health check status:', health.statusCode, health.data);
  } catch (err: any) {
    console.error('Backend not reachable:', err.message);
    return;
  }

  // 2. Transport calculation check (10Q, 26.2km, Mini Truck)
  console.log('\n--- VERIFYING TRANSPORT CALCULATION ---');
  const transportRes = await makeRequest(
    {
      hostname: 'localhost',
      port: 3000,
      path: '/api/v1/transport/estimate',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    },
    {
      quantityQuintals: 10,
      distanceKm: 26.2,
      vehicleType: 'MINI_TRUCK',
    }
  );
  console.log('Transport estimate status:', transportRes.statusCode);
  console.log('Transport estimate response:', JSON.stringify(transportRes.data, null, 2));

  // 3. User Isolation Check
  console.log('\n--- VERIFYING USER ISOLATION ---');
  // Register Farmer Ramesh
  const phoneRamesh = '98' + Math.floor(10000000 + Math.random() * 90000000);
  const regRamesh = await makeRequest(
    {
      hostname: 'localhost',
      port: 3000,
      path: '/api/v1/auth/register',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    },
    {
      name: 'Farmer Ramesh',
      phone: phoneRamesh,
      password: 'password123',
      state: 'Uttar Pradesh',
      district: 'Lucknow',
    }
  );
  const tokenRamesh = regRamesh.data?.data?.token;
  console.log('Registered Ramesh:', regRamesh.statusCode, 'Token obtained:', !!tokenRamesh);

  // Register Farmer Suresh
  const phoneSuresh = '98' + Math.floor(10000000 + Math.random() * 90000000);
  const regSuresh = await makeRequest(
    {
      hostname: 'localhost',
      port: 3000,
      path: '/api/v1/auth/register',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    },
    {
      name: 'Farmer Suresh',
      phone: phoneSuresh,
      password: 'password123',
      state: 'Uttar Pradesh',
      district: 'Barabanki',
    }
  );
  const tokenSuresh = regSuresh.data?.data?.token;
  console.log('Registered Suresh:', regSuresh.statusCode, 'Token obtained:', !!tokenSuresh);

  // Ramesh confirms Barabanki
  const confirmPayload = {
    cropName: 'Wheat',
    quantityQuintals: 10,
    mandiName: 'Barabanki Mandi',
    district: 'Barabanki',
    state: 'Uttar Pradesh',
    vehicleType: 'Mini Truck',
    distanceKm: 26.2,
    quotedPricePerQ: 2680,
    transportPerQ: 105.5,
    netRealizationPerQ: 2574.5,
    netTotalInr: 25745,
    villageName: 'Kukrail, Lucknow',
  };

  const confirmRes = await makeRequest(
    {
      hostname: 'localhost',
      port: 3000,
      path: '/api/v1/mandi-decision/confirm',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenRamesh}`,
      },
    },
    confirmPayload
  );
  console.log('Ramesh confirmed status:', confirmRes.statusCode, confirmRes.data?.data?.mandiName);

  // Ramesh gets his confirmed decision
  const rameshGet = await makeRequest({
    hostname: 'localhost',
    port: 3000,
    path: '/api/v1/mandi-decision/confirmed',
    method: 'GET',
    headers: { Authorization: `Bearer ${tokenRamesh}` },
  });
  console.log(
    'Ramesh retrieval status:',
    rameshGet.statusCode,
    'Mandi:',
    rameshGet.data?.data?.mandiName,
    'Net:',
    rameshGet.data?.data?.netTotalInr
  );

  // Suresh gets his confirmed decision (should be NULL)
  const sureshGet = await makeRequest({
    hostname: 'localhost',
    port: 3000,
    path: '/api/v1/mandi-decision/confirmed',
    method: 'GET',
    headers: { Authorization: `Bearer ${tokenSuresh}` },
  });
  console.log(
    'Suresh retrieval status:',
    sureshGet.statusCode,
    'Data (must be null):',
    sureshGet.data?.data
  );

  // Anonymous user gets confirmed decision (should be NULL)
  const anonGet = await makeRequest({
    hostname: 'localhost',
    port: 3000,
    path: '/api/v1/mandi-decision/confirmed',
    method: 'GET',
  });
  console.log(
    'Anonymous retrieval status:',
    anonGet.statusCode,
    'Data (must be null):',
    anonGet.data?.data
  );
}

verifyLiveApi().catch(console.error);
