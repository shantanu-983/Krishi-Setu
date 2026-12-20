import mongoose from 'mongoose';
import '../models/Crop';
import '../models/Mandi';
import { MandiPrice } from '../models/MandiPrice';
import { Mandi } from '../models/Mandi';
import { Crop } from '../models/Crop';
import { config } from '../config/env';
import axios from 'axios';

async function testStaleCheck() {
  await mongoose.connect(config.MONGODB_URI);
  const seventyTwoHoursAgo = new Date(Date.now() - 72 * 3600 * 1000);
  const sample = await MandiPrice.findOne({
    dataType: 'OFFICIAL_OGD',
    observationDate: { $lt: seventyTwoHoursAgo },
  }).lean();

  if (!sample) {
    console.log('No prices older than 72h found in current collection.');
    await mongoose.disconnect();
    return;
  }

  const crop = await Crop.findById(sample.cropId).lean();
  const mandi = await Mandi.findById(sample.mandiId).lean();

  console.log('Sample stale price found:');
  console.log('  Crop:', crop?.name, 'ID:', crop?._id);
  console.log('  Mandi:', mandi?.name, 'ID:', mandi?._id, 'District:', mandi?.district);
  console.log('  Observation Date:', sample.observationDate.toISOString());
  const ageHours = (Date.now() - sample.observationDate.getTime()) / (3600 * 1000);
  console.log('  Calculated Age:', ageHours.toFixed(1), 'hours (> 72h threshold)');

  // Call the Decision Engine with origin at the mandi's own location (within 5 km)
  const res = await axios.post('http://localhost:3000/api/v1/mandi-decision/compare', {
    cropId: crop?._id.toString(),
    quantityQuintals: 25,
    origin: {
      latitude: (mandi?.latitude || 14.0) + 0.05,
      longitude: (mandi?.longitude || 77.7) + 0.05,
      label: 'Local Farm Near ' + mandi?.name,
    },
    maxDistanceKm: 100,
    scenario: 'AVERAGE',
    allowSynthetic: false,
  });

  const matched = res.data.data.mandis.find((m: any) => m.mandiName === mandi?.name);
  if (matched) {
    console.log('\nDecision Engine Response for Stale Price Mandi:');
    console.log('  Mandi Name:             ', matched.mandiName);
    console.log('  isPriceStale:           ', matched.isPriceStale);
    console.log('  priceAgeHours:          ', matched.priceAgeHours);
    console.log('  Price Observation Date: ', matched.priceObservationDate);
    console.log('  Quoted Modal Price:     ₹', matched.modalPriceInr, '/Q');
    console.log('  Estimated Net Real:     ₹', matched.estimatedNetRealizationInr);
    console.log('  Data Quality Score:     ', matched.dataQualityScore, `(Reliability: ${matched.reliabilityIndicator})`);
    console.log('  Quality Disclosures:    ', matched.qualityDisclosures);
  } else {
    console.log('Top mandis returned:');
    res.data.data.mandis.forEach((m: any) => console.log(' -', m.mandiName, 'stale:', m.isPriceStale, 'age:', m.priceAgeHours));
  }

  await mongoose.disconnect();
}

testStaleCheck().catch(err => {
  console.error(err);
  process.exit(1);
});
