/**
 * Krishi Setu — Weather Phase B Location Helpers
 *
 * Provides verified pilot centers, curated Indian district headquarters reference
 * coordinates, runtime village/mandi centroid lookup, and browser GPS error mapping.
 *
 * IMPORTANT: District/state coordinates represent broad regional headquarters only —
 * never exact farm-level microclimate stations.
 */

export const PILOT_PRESETS = [
  { label: 'Indore, MP', labelHi: 'इंदौर, मध्य प्रदेश', state: 'Madhya Pradesh', district: 'Indore', lat: 22.7196, lon: 75.8577 },
  { label: 'Bhopal, MP', labelHi: 'भोपाल, मध्य प्रदेश', state: 'Madhya Pradesh', district: 'Bhopal', lat: 23.2599, lon: 77.4126 },
  { label: 'Kanpur, UP', labelHi: 'कानपुर, उत्तर प्रदेश', state: 'Uttar Pradesh', district: 'Kanpur Nagar', lat: 26.4499, lon: 80.3319 },
  { label: 'Lucknow, UP', labelHi: 'लखनऊ, उत्तर प्रदेश', state: 'Uttar Pradesh', district: 'Lucknow', lat: 26.8467, lon: 80.9462 },
  { label: 'Sanwer (Indore Rural)', labelHi: 'सांवेर (इंदौर ग्रामीण)', state: 'Madhya Pradesh', district: 'Indore', lat: 22.9694, lon: 75.8309 },
  { label: 'Berasia (Bhopal Rural)', labelHi: 'बैरसिया (भोपाल ग्रामीण)', state: 'Madhya Pradesh', district: 'Bhopal', lat: 23.6267, lon: 77.4322 },
  { label: 'Unnao, UP', labelHi: 'उन्नाव, उत्तर प्रदेश', state: 'Uttar Pradesh', district: 'Unnao', lat: 26.5376, lon: 80.4929 },
];

// Curated major Indian agricultural district headquarters reference points
// Format key: "state_lower::district_lower"
export const DISTRICT_COORDINATES = {
  // Madhya Pradesh
  'madhya pradesh::indore': { lat: 22.7196, lon: 75.8577 },
  'madhya pradesh::bhopal': { lat: 23.2599, lon: 77.4126 },
  'madhya pradesh::sehore': { lat: 23.2032, lon: 77.0844 },
  'madhya pradesh::vidisha': { lat: 23.5251, lon: 77.8081 },
  'madhya pradesh::ujjain': { lat: 23.1765, lon: 75.7885 },
  'madhya pradesh::dewas': { lat: 22.9676, lon: 76.0534 },
  'madhya pradesh::jabalpur': { lat: 23.1815, lon: 79.9864 },
  'madhya pradesh::gwalior': { lat: 26.2183, lon: 78.1828 },
  'madhya pradesh::sagar': { lat: 23.8388, lon: 78.7378 },
  'madhya pradesh::rewa': { lat: 24.5362, lon: 81.3037 },
  'madhya pradesh::satna': { lat: 24.6005, lon: 80.8322 },
  'madhya pradesh::narmadapuram': { lat: 22.7519, lon: 77.7289 },
  'madhya pradesh::hoshangabad': { lat: 22.7519, lon: 77.7289 },
  'madhya pradesh::dhar': { lat: 22.6013, lon: 75.3025 },
  'madhya pradesh::khargone': { lat: 21.8235, lon: 75.6102 },
  'madhya pradesh::ratlam': { lat: 23.3315, lon: 75.0367 },
  // Uttar Pradesh
  'uttar pradesh::lucknow': { lat: 26.8467, lon: 80.9462 },
  'uttar pradesh::kanpur nagar': { lat: 26.4499, lon: 80.3319 },
  'uttar pradesh::kanpur': { lat: 26.4499, lon: 80.3319 },
  'uttar pradesh::unnao': { lat: 26.5376, lon: 80.4929 },
  'uttar pradesh::barabanki': { lat: 26.9234, lon: 81.1965 },
  'uttar pradesh::varanasi': { lat: 25.3176, lon: 82.9739 },
  'uttar pradesh::agra': { lat: 27.1767, lon: 78.0081 },
  'uttar pradesh::meerut': { lat: 28.9845, lon: 77.7064 },
  'uttar pradesh::prayagraj': { lat: 25.4358, lon: 81.8463 },
  'uttar pradesh::gorakhpur': { lat: 26.7606, lon: 83.3732 },
  'uttar pradesh::jhansi': { lat: 25.4484, lon: 78.5685 },
  'uttar pradesh::bareilly': { lat: 28.3670, lon: 79.4304 },
  'uttar pradesh::sitapur': { lat: 27.5680, lon: 80.6790 },
  'uttar pradesh::hardoi': { lat: 27.3949, lon: 80.1311 },
  'uttar pradesh::ayodhya': { lat: 26.7922, lon: 82.1998 },
  'uttar pradesh::mathura': { lat: 27.4924, lon: 77.6737 },
  // Maharashtra
  'maharashtra::pune': { lat: 18.5204, lon: 73.8567 },
  'maharashtra::nagpur': { lat: 21.1458, lon: 79.0882 },
  'maharashtra::nashik': { lat: 19.9975, lon: 73.7898 },
  'maharashtra::chhatrapati sambhajinagar': { lat: 19.8762, lon: 75.3433 },
  'maharashtra::aurangabad': { lat: 19.8762, lon: 75.3433 },
  'maharashtra::kolhapur': { lat: 16.7050, lon: 74.2433 },
  'maharashtra::solapur': { lat: 17.6599, lon: 75.9064 },
  'maharashtra::amravati': { lat: 20.9320, lon: 77.7523 },
  'maharashtra::jalgaon': { lat: 21.0077, lon: 75.5626 },
  'maharashtra::ahilyanagar': { lat: 19.0948, lon: 74.7480 },
  'maharashtra::ahmednagar': { lat: 19.0948, lon: 74.7480 },
  // Other Major States
  'punjab::ludhiana': { lat: 30.9010, lon: 75.8573 },
  'punjab::patiala': { lat: 30.3398, lon: 76.3869 },
  'punjab::amritsar': { lat: 31.6340, lon: 74.8723 },
  'haryana::karnal': { lat: 29.6857, lon: 76.9905 },
  'haryana::hisar': { lat: 29.1492, lon: 75.7217 },
  'rajasthan::jaipur': { lat: 26.9124, lon: 75.7873 },
  'rajasthan::kota': { lat: 25.2138, lon: 75.8648 },
  'rajasthan::udaipur': { lat: 24.5854, lon: 73.7125 },
  'rajasthan::jodhpur': { lat: 26.2389, lon: 73.0243 },
  'bihar::patna': { lat: 25.5941, lon: 85.1376 },
  'bihar::muzaffarpur': { lat: 26.1197, lon: 85.3910 },
  'bihar::gaya': { lat: 24.7914, lon: 85.0002 },
  'gujarat::ahmedabad': { lat: 23.0225, lon: 72.5714 },
  'gujarat::anand': { lat: 22.5645, lon: 72.9289 },
  'gujarat::rajkot': { lat: 22.3039, lon: 70.8022 },
  'gujarat::surat': { lat: 21.1702, lon: 72.8311 },
  'chhattisgarh::raipur': { lat: 21.2514, lon: 81.6296 },
  'chhattisgarh::bilaspur': { lat: 22.0797, lon: 82.1409 },
  'karnataka::bengaluru urban': { lat: 12.9716, lon: 77.5946 },
  'karnataka::mysuru': { lat: 12.2958, lon: 76.6394 },
  'karnataka::belagavi': { lat: 15.8497, lon: 74.4977 },
  'tamil nadu::coimbatore': { lat: 11.0168, lon: 76.9558 },
  'tamil nadu::thanjavur': { lat: 10.7870, lon: 79.1378 },
  'tamil nadu::madurai': { lat: 9.9252, lon: 78.1198 },
  'telangana::hyderabad': { lat: 17.3850, lon: 78.4867 },
  'telangana::warangal': { lat: 17.9689, lon: 79.5941 },
  'andhra pradesh::guntur': { lat: 16.3067, lon: 80.4365 },
  'andhra pradesh::krishna': { lat: 16.5062, lon: 80.6480 },
  'west bengal::kolkata': { lat: 22.5726, lon: 88.3639 },
  'west bengal::purba bardhaman': { lat: 23.2324, lon: 87.8615 },
  'odisha::khordha': { lat: 20.1864, lon: 85.6223 },
  'odisha::cuttack': { lat: 20.4625, lon: 85.8830 },
  'jharkhand::ranchi': { lat: 23.3441, lon: 85.3096 },
  'assam::kamrup metropolitan': { lat: 26.1445, lon: 91.7362 },
  'delhi::new delhi': { lat: 28.6139, lon: 77.2090 },
};

function normName(s) {
  return String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Resolves representative coordinates for a manually selected State + District
 * strictly from verified sources (pilot villages, verified mandis, or curated
 * district headquarters registry). Returns found: false when coordinates are unavailable.
 */
export function resolveDistrictCoordinates({
  stateName,
  districtName,
  villages = [],
  mandis = [],
}) {
  const sNorm = normName(stateName);
  const dNorm = normName(districtName);
  if (!sNorm || !dNorm) {
    return { found: false, reason: 'MISSING_SELECTION' };
  }

  // 1. Check verified Pilot Villages from /api/v1/villages
  const matchedVillage = villages.find(
    (v) =>
      normName(v.state) === sNorm &&
      normName(v.district) === dNorm &&
      typeof v.latitude === 'number' &&
      typeof v.longitude === 'number'
  );
  if (matchedVillage) {
    return {
      found: true,
      lat: matchedVillage.latitude,
      lon: matchedVillage.longitude,
      sourceType: 'DISTRICT_REF',
      resolvedFrom: 'VILLAGE_COORDINATE',
      locationLabel: `${districtName}, ${stateName}`,
    };
  }

  // 2. Check verified Mandis from /api/v1/mandis
  const matchedMandi = mandis.find(
    (m) =>
      normName(m.state) === sNorm &&
      normName(m.district) === dNorm &&
      m.coordinatesVerified === true &&
      typeof m.latitude === 'number' &&
      typeof m.longitude === 'number'
  );
  if (matchedMandi) {
    return {
      found: true,
      lat: matchedMandi.latitude,
      lon: matchedMandi.longitude,
      sourceType: 'DISTRICT_REF',
      resolvedFrom: 'VERIFIED_MANDI_COORDINATE',
      locationLabel: `${districtName}, ${stateName}`,
    };
  }

  // 3. Check curated Indian District Headquarters reference table
  const key = `${sNorm}::${dNorm}`;
  const curated = DISTRICT_COORDINATES[key];
  if (curated) {
    return {
      found: true,
      lat: curated.lat,
      lon: curated.lon,
      sourceType: 'DISTRICT_REF',
      resolvedFrom: 'CURATED_DISTRICT_HEADQUARTERS',
      locationLabel: `${districtName}, ${stateName}`,
    };
  }

  return {
    found: false,
    reason: 'COORDINATES_UNAVAILABLE',
  };
}

/**
 * Maps browser GeolocationPositionError codes into farmer-friendly Hindi/English messages.
 */
export function mapGeolocationError(err, lang = 'hi') {
  const isHi = lang === 'hi';
  if (!err) {
    return isHi
      ? 'GPS लोकेशन नहीं मिल सकी। कृपया नीचे राज्य और ज़िला चुनें।'
      : 'Could not read GPS location. Please choose your State & District manually.';
  }

  // 1: PERMISSION_DENIED, 2: POSITION_UNAVAILABLE, 3: TIMEOUT
  if (err.code === 1) {
    return isHi
      ? 'GPS अनुमति अस्वीकार कर दी गई है। आप नीचे से अपना राज्य व ज़िला या पायलट केंद्र चुन सकते हैं।'
      : 'GPS permission was denied. Please select your State & District or a pilot center below.';
  }
  if (err.code === 2) {
    return isHi
      ? 'डिवाइस से GPS सिग्नल उपलब्ध नहीं है। कृपया नीचे से ज़िला चुनें।'
      : 'GPS signal is unavailable right now. Please select a district manually below.';
  }
  if (err.code === 3) {
    return isHi
      ? 'GPS लोकेशन मिलने में समय सीमा समाप्त हो गई। कृपया पुनः प्रयास करें या ज़िला चुनें।'
      : 'GPS location request timed out. Try again or select a district below.';
  }
  return isHi
    ? 'इस ब्राउज़र में GPS उपलब्ध नहीं है। कृपया ज़िला या पायलट केंद्र चुनें।'
    : 'GPS is unsupported in this browser. Please select a district or pilot center.';
}
