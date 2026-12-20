import mongoose from 'mongoose';
import { MandiPrice } from '../models/MandiPrice';
import { Mandi } from '../models/Mandi';
import { Crop } from '../models/Crop';
import { config } from '../config/env';
import axios from 'axios';

async function testStaleMandiInDecision() {
  await mongoose.connect(config.MONGODB_URI);
  
  // Find a UP market with 09-11-2026 price
  const p = await MandiPrice.findOne({
    dataType: 'OFFICIAL_OGD',
    observationDate: new Date('2026-11-09T00:00:00.000Z'),
  }).lean();

  const mandi = await Mandi.findById(p?.mandiId).lean();
  const crop = await Crop.findById(p?.cropId).lean();

  console.log('Testing Mandi with 09-11-2026 Price:');
  console.log('  Mandi:', mandi?.name, `(${mandi?.district}, ${mandi?.state}) Lat: ${mandi?.latitude}, Lng: ${mandi?.longitude}`);
  console.log('  Crop:', crop?.name);
  console.log('  Price Observation:', p?.observationDate.toISOString());
  console.log('  Modal Price:', p?.modalPriceInr);

  // Call the Decision Engine from origin near this mandi
  const res = await axios.post('http://localhost:3000/api/v1/mandi-decision/compare', {
    cropId: crop?._id.toString(),
    quantityQuintals: 25,
    origin: {
      latitude: (mandi?.latitude || 26.89) + 0.02,
      longitude: (mandi?.longitude || 80.96) + 0.02,
      label: 'Local Village near ' + mandi?.name,
    },
    maxDistanceKm: 150,
    scenario: 'AVERAGE',
    allowSynthetic: false,
  });

  console.log('\nDecision Engine Response for Stale Mandi Candidate:');
  const target = res.data.data.mandis.find((m: any) => m.mandiName === mandi?.name);
  if (target) {
    console.log('  Mandi Name:         ', target.mandiName);
    console.log('  isPriceStale:       ', target.isPriceStale);
    console.log('  priceAgeHours:      ', target.priceAgeHours);
    console.log('  Price Observation:  ', target.priceObservationDate);
    console.log('  Modal Price:        ₹', target.modalPriceInr, '/Q');
    console.log('  Data Quality Score: ', target.dataQualityScore, `(${target.reliabilityIndicator})`);
    console.log('  Disclosures:        ', target.qualityDisclosures);
  } else {
    console.log('Target mandi was not among candidates returned:');
    res.data.data.mandis.forEach((m: any) => console.log('  -', m.mandiName, 'stale:', m.isPriceStale, 'age:', m.priceAgeHours));
  }

  await mongoose.disconnect();
}

testStaleMandiInDecision().catch(console.error);
