import axios from 'axios';

async function verify5Mandis() {
  const cropRes = await axios.get('http://localhost:3000/api/v1/crops?limit=5');
  const wheat = cropRes.data.data.find((c: any) => c.name === 'Wheat');

  const payload = {
    cropId: wheat._id,
    quantityQuintals: 30, // 30 Quintals
    origin: {
      latitude: 26.89,
      longitude: 80.96,
      label: 'Kukrail, Lucknow, Uttar Pradesh',
    },
    scenario: 'AVERAGE',
    allowSynthetic: false,
  };

  console.log('Sending Mandi Decision Request:', JSON.stringify(payload, null, 2));
  const res = await axios.post('http://localhost:3000/api/v1/mandi-decision/compare', payload);
  const data = res.data.data;

  console.log('\n================================================================');
  console.log(' SMART MANDI DECISION ENGINE — END-TO-END 5-MANDI AUDIT');
  console.log('================================================================');
  console.log('Origin:                 ', data.origin?.villageName, `(${data.origin?.latitude}, ${data.origin?.longitude})`);
  console.log('Crop:                   ', data.crop?.name, `(ID: ${data.crop?.id})`);
  console.log('Quantity:               ', data.quantityQuintals, 'Quintals');
  console.log('Scenario:               ', data.scenario);
  console.log('Recommended Mandi:      ', data.recommendedMandi?.mandiName, `(ID: ${data.recommendedMandi?.mandiId})`);
  console.log('Best Estimated Net:     ', `₹${data.recommendedMandi?.estimatedNetRealizationInr} (₹${data.recommendedMandi?.netRealizationPerQuintalInr}/Q)`);
  console.log('Total Mandis Returned:  ', data.mandis.length);

  console.log('\n--- CANDIDATE MANDIS BREAKDOWN ---');
  data.mandis.forEach((m: any) => {
    console.log(`\n[Rank ${m.rank}] ${m.mandiName} (${m.district}, ${m.state})`);
    console.log(`  Status:                 ${m.status}`);
    console.log(`  Distance / Duration:    ${m.distanceKm} km | ${m.durationMinutes} min (Route Approx: ${m.isRouteApproximate}, Provider: ${m.routingProvider})`);
    console.log(`  Quoted Modal Price:     ${m.modalPriceInr !== null ? '₹' + m.modalPriceInr + '/Q' : 'NO PRICE AVAILABLE'} (Min: ₹${m.minPriceInr || '-'}, Max: ₹${m.maxPriceInr || '-'})`);
    console.log(`  Price Observation Date: ${m.priceObservationDate || 'None'}`);
    console.log(`  Price Data Type:        ${m.priceDataType} (Stale: ${m.isPriceStale}, Age: ${m.priceAgeHours} hrs)`);
    console.log(`  Vehicle Selected:       ${m.vehicleRecommendation?.displayName} (${m.vehicleRecommendation?.vehicleType})`);
    console.log(`  Trips Needed:           ${m.vehicleRecommendation?.tripsNeeded} (Capacity: ${m.vehicleRecommendation?.capacityRange})`);
    console.log(`  Rate Per Km:            ₹${m.vehicleRecommendation?.ratePerKm}/km`);
    console.log(`  Handling (Load+Unload): ₹${m.vehicleRecommendation?.loadingCharges} + ₹${m.vehicleRecommendation?.unloadingCharges} = ₹${(m.vehicleRecommendation?.loadingCharges || 0) + (m.vehicleRecommendation?.unloadingCharges || 0)} (₹40/Q)`);
    console.log(`  Transport Cost Total:   ₹${m.totalTransportCostInr} (₹${m.vehicleRecommendation?.costPerQuintalInr}/Q)`);
    console.log(`  Gross Sale Value:       ${m.grossSaleValueInr !== null ? '₹' + m.grossSaleValueInr : 'N/A'}`);
    console.log(`  Estimated Net Real:     ${m.estimatedNetRealizationInr !== null ? '₹' + m.estimatedNetRealizationInr : 'N/A'} (${m.netRealizationPerQuintalInr !== null ? '₹' + m.netRealizationPerQuintalInr + '/Q' : 'N/A'})`);
    console.log(`  Data Quality Score:     ${m.dataQualityScore}/100 | Reliability: ${m.reliabilityIndicator}`);
    console.log(`  Quality Disclosures:    ${m.qualityDisclosures.join('; ') || 'None'}`);
    if (m.missingFields?.length) {
      console.log(`  Missing Fields:         ${m.missingFields.join(', ')}`);
    }
  });

  console.log('\n--- SCENARIO ANALYSIS (LOW vs AVERAGE vs HIGH for Recommended Mandi) ---');
  for (const scen of ['LOW', 'AVERAGE', 'HIGH']) {
    const scRes = await axios.post('http://localhost:3000/api/v1/mandi-decision/compare', {
      ...payload,
      scenario: scen,
    });
    const top = scRes.data.data.mandis[0];
    console.log(`Scenario [${scen}]: Rate=₹${top.vehicleRecommendation?.ratePerKm}/km | TransportTotal=₹${top.totalTransportCostInr} (₹${top.vehicleRecommendation?.costPerQuintalInr}/Q) | NetRealization=₹${top.estimatedNetRealizationInr}`);
  }
}

verify5Mandis().catch(err => {
  console.error('5 Mandis verification failed:', err.response?.data || err.message);
  process.exit(1);
});
