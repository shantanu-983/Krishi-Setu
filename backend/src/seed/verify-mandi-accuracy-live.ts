import mongoose from 'mongoose';
import axios from 'axios';
import { Crop } from '../models/Crop';
import { config } from '../config/env';

async function verifyLiveAccuracy() {
  await mongoose.connect(config.MONGODB_URI);
  const wheat = await Crop.findOne({ name: 'Wheat' }).lean();
  if (!wheat) throw new Error('Wheat crop not found');

  console.log('========================================================================');
  console.log(' LIVE SMART MANDI DECISION ENGINE WITH DISTINCT PHYSICAL COORDINATES');
  console.log('========================================================================\n');

  // Query API
  const payload = {
    cropId: wheat._id.toString(),
    quantityQuintals: 30,
    origin: {
      latitude: 26.89,
      longitude: 80.96,
      label: 'Kukrail, Lucknow, Uttar Pradesh',
    },
    scenario: 'AVERAGE',
    allowSynthetic: false,
  };

  console.log('Executing POST /api/v1/mandi-decision/compare from Kukrail (26.89, 80.96)...');
  const res = await axios.post('http://localhost:3000/api/v1/mandi-decision/compare', payload);
  const data = res.data.data;

  console.log('\n--- RECOMMENDATION RESULT ---');
  console.log('Recommended Mandi:       ', data.recommendedMandi?.mandiName);
  console.log('District / State:        ', data.recommendedMandi?.district);
  console.log('One-Way Road Distance:   ', data.recommendedMandi?.distanceKm, 'km');
  console.log('Estimated Net Realization:₹', data.recommendedMandi?.estimatedNetRealizationInr);
  console.log('Net Per Quintal:         ₹', data.recommendedMandi?.netRealizationPerQuintalInr, '/Q\n');

  console.log('--- ALL EVALUATED MANDIS BREAKDOWN ---');
  data.mandis.forEach((m: any) => {
    console.log(`[Rank ${m.rank}] ${m.mandiName} (${m.district}, ${m.state})`);
    console.log(`  Status:               ${m.status}`);
    console.log(`  Distance / Duration:  ${m.distanceKm !== null ? m.distanceKm + ' km' : 'NULL (Missing Coordinates)'} | ${m.durationMinutes !== null ? m.durationMinutes + ' min' : 'NULL'}`);
    console.log(`  Routing Provider:     ${m.routingProvider} (Approx: ${m.isRouteApproximate}, Verified: ${m.coordinatesVerified})`);
    console.log(`  Quoted Modal Price:   ${m.modalPriceInr !== null ? '₹' + m.modalPriceInr + '/Q' : 'MISSING / NO DATA'}`);
    console.log(`  Selected Vehicle:     ${m.vehicleRecommendation?.displayName} (${m.vehicleRecommendation?.tripsNeeded} trip)`);
    console.log(`  Transport Cost Total: ${m.totalTransportCostInr !== null ? '₹' + m.totalTransportCostInr : 'N/A'}`);
    console.log(`  Gross Sale Value:     ${m.grossSaleValueInr !== null ? '₹' + m.grossSaleValueInr : 'N/A'}`);
    console.log(`  Estimated Net Real:   ${m.estimatedNetRealizationInr !== null ? '₹' + m.estimatedNetRealizationInr : 'N/A'} (${m.netRealizationPerQuintalInr !== null ? '₹' + m.netRealizationPerQuintalInr + '/Q' : 'N/A'})`);
    console.log(`  Data Quality Score:   ${m.dataQualityScore}/100 (${m.reliabilityIndicator})`);
    console.log(`  Quality Disclosures:  ${m.qualityDisclosures.join('; ') || 'None'}`);
    if (m.missingFields?.length > 0) {
      console.log(`  Missing Fields:       ${m.missingFields.join(', ')}`);
    }
    console.log('');
  });

  await mongoose.disconnect();
}

verifyLiveAccuracy().catch(console.error);
