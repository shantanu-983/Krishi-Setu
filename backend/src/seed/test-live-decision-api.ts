import axios from 'axios';

async function main() {
  const cropRes = await axios.get('http://localhost:3000/api/v1/crops?limit=5');
  const wheat = cropRes.data.data.find((c: any) => c.name === 'Wheat');
  console.log('Found Wheat crop ID:', wheat?._id);

  const payload = {
    cropId: wheat?._id,
    quantityQuintals: 10,
    origin: { latitude: 26.89, longitude: 80.96, label: 'Kukrail, Lucknow' },
    scenario: 'AVERAGE',
    allowSynthetic: false,
  };

  const res = await axios.post('http://localhost:3000/api/v1/mandi-decision/compare', payload);
  console.log('Decision Result Status:', res.data.status);
  console.log('Recommended Mandi:', res.data.data.recommendedMandi?.mandiName);
  console.log('Total Mandis Evaluated:', res.data.data.mandis?.length);
  console.log('\nTop 5 Mandis:');
  res.data.data.mandis.slice(0, 5).forEach((m: any) => {
    console.log(`Rank #${m.rank}: ${m.mandiName} (${m.district}, ${m.state})`);
    console.log(`   Distance: ${m.distanceKm} km (approx: ${m.isRouteApproximate})`);
    console.log(`   Vehicle: ${m.transportCostBreakdown?.vehicleDisplayName} (${m.transportCostBreakdown?.tripsNeeded} trips)`);
    console.log(`   Quoted: ₹${m.modalPriceInr}/Q | Transport: ₹${m.transportCostBreakdown?.transportCostPerQuintalInr}/Q | Net Total: ₹${m.estimatedNetRealizationInr}`);
    console.log(`   Data Quality: ${m.dataQualityScore}/100 (${m.reliabilityIndicator}) | Stale: ${m.isPriceStale}\n`);
  });
}

main().catch(err => {
  console.error('API Error:', err.response?.data || err.message);
});
