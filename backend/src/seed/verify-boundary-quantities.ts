import axios from 'axios';

async function testBoundaries() {
  const boundaries = [20, 21, 50, 51, 80, 81, 150, 151];
  console.log('================================================================');
  console.log(' QUANTITY BOUNDARY & AUTOMATIC VEHICLE SELECTION VERIFICATION');
  console.log('================================================================\n');

  // Fetch Wheat crop ID
  const cropRes = await axios.get('http://localhost:3000/api/v1/crops?limit=5');
  const wheat = cropRes.data.data.find((c: any) => c.name === 'Wheat');

  for (const qty of boundaries) {
    const payload = {
      cropId: wheat._id,
      quantityQuintals: qty,
      origin: { latitude: 26.89, longitude: 80.96, label: 'Kukrail, Lucknow' },
      scenario: 'AVERAGE',
      allowSynthetic: false,
    };

    const res = await axios.post('http://localhost:3000/api/v1/mandi-decision/compare', payload);
    const topMandi = res.data.data.mandis[0];
    const rec = topMandi.vehicleRecommendation;

    console.log(`[Quantity: ${qty} Quintals]`);
    console.log(`  Selected Vehicle:    ${rec?.displayName} (${rec?.vehicleType})`);
    console.log(`  Capacity Range:      ${rec?.capacityRange}`);
    console.log(`  Trips Needed:        ${rec?.tripsNeeded}`);
    console.log(`  Rate Per Km:         ₹${rec?.ratePerKm}/km`);
    console.log(`  Loading / Unloading: ₹${rec?.loadingCharges} + ₹${rec?.unloadingCharges} = ₹${rec?.loadingCharges + rec?.unloadingCharges} (₹40/Q)`);
    console.log(`  Transport Total:     ₹${topMandi.totalTransportCostInr} (₹${topMandi.vehicleRecommendation?.costPerQuintalInr}/Q)`);
    console.log(`  Quoted Modal Price:  ₹${topMandi.modalPriceInr}/Q`);
    console.log(`  Estimated Net Real:  ₹${topMandi.estimatedNetRealizationInr} (₹${topMandi.netRealizationPerQuintalInr}/Q)`);
    console.log(`  Route Approximate:   ${topMandi.isRouteApproximate} | Stale: ${topMandi.isPriceStale}\n`);
  }
}

testBoundaries().catch(err => {
  console.error('Boundary test failed:', err.response?.data || err.message);
  process.exit(1);
});
