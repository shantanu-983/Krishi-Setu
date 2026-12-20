import axios from 'axios';

async function testOsrmRoutes() {
  const routes = [
    {
      name: 'Kukrail -> Kanpur Mandi',
      origin: { lat: 26.89, lon: 80.96, label: 'Kukrail, Lucknow' },
      destination: { lat: 26.4499, lon: 80.3319, label: 'Kanpur Mandi, Kanpur Nagar, UP' },
    },
    {
      name: 'Unnao Village -> Kanpur Mandi',
      origin: { lat: 26.54, lon: 80.49, label: 'Unnao Village, UP' },
      destination: { lat: 26.4499, lon: 80.3319, label: 'Kanpur Mandi, Kanpur Nagar, UP' },
    },
    {
      name: 'Kukrail -> Barabanki Mandi',
      origin: { lat: 26.89, lon: 80.96, label: 'Kukrail, Lucknow' },
      destination: { lat: 26.93, lon: 81.19, label: 'Barabanki Mandi, Barabanki, UP' },
    },
    {
      name: 'Kukrail -> Aishbagh Mandi',
      origin: { lat: 26.89, lon: 80.96, label: 'Kukrail, Lucknow' },
      destination: { lat: 26.8335, lon: 80.9135, label: 'Aishbagh Mandi, Lucknow, UP' },
    },
    {
      name: 'Kukrail -> Sehore Mandi',
      origin: { lat: 26.89, lon: 80.96, label: 'Kukrail, Lucknow' },
      destination: { lat: 23.2032, lon: 77.0844, label: 'Sehore Mandi, Sehore, MP' },
    },
  ];

  console.log('========================================================================');
  console.log(' LIVE OSRM ROAD ROUTING VERIFICATION WITH DISTINCT PHYSICAL COORDINATES');
  console.log('========================================================================\n');

  for (const r of routes) {
    const url = `https://router.project-osrm.org/route/v1/driving/${r.origin.lon},${r.origin.lat};${r.destination.lon},${r.destination.lat}?overview=full&geometries=geojson`;
    try {
      const res = await axios.get(url, { timeout: 15000 });
      if (res.data?.code === 'Ok' && res.data.routes?.length > 0) {
        const route = res.data.routes[0];
        const distKm = Math.round((route.distance / 1000) * 10) / 10;
        const durMin = Math.round(route.duration / 60);
        console.log(`[${r.name}]`);
        console.log(`  Origin:        ${r.origin.label} (${r.origin.lat}, ${r.origin.lon})`);
        console.log(`  Destination:   ${r.destination.label} (${r.destination.lat}, ${r.destination.lon})`);
        console.log(`  OSRM Distance: ${distKm} km`);
        console.log(`  OSRM Duration: ${durMin} minutes (${(durMin / 60).toFixed(1)} hrs)`);
        console.log(`  HTTP Status:   ${res.status} OK | Code: ${res.data.code}\n`);
      }
    } catch (err: any) {
      console.error(`[${r.name}] FAILED:`, err.message);
    }
  }
}

testOsrmRoutes();
