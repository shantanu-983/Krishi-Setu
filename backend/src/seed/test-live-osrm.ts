import axios from 'axios';
import { calculateRoute } from '../modules/mandi/routing.service';
import mongoose from 'mongoose';
import { config } from '../config/env';

async function testLiveOsrm() {
  await mongoose.connect(config.MONGODB_URI);

  console.log('--- TEST 1: Direct OSRM HTTP Request ---');
  // From Kukrail (lat: 26.89, lon: 80.96) to Kanpur Mandi (lat: 26.4499, lon: 80.3319)
  const origin = { latitude: 26.89, longitude: 80.96, label: 'Kukrail, Lucknow' };
  const dest = { latitude: 26.4499, longitude: 80.3319, label: 'Kanpur Mandi' };

  const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${origin.longitude},${origin.latitude};${dest.longitude},${dest.latitude}?overview=full&geometries=geojson`;
  console.log('Calling OSRM URL:', osrmUrl);
  
  try {
    const res = await axios.get(osrmUrl, { timeout: 10000 });
    console.log('OSRM Status Code:', res.status);
    console.log('OSRM Code:', res.data.code);
    if (res.data.routes?.length > 0) {
      const r = res.data.routes[0];
      console.log('OSRM Road Distance:', (r.distance / 1000).toFixed(2), 'km');
      console.log('OSRM Duration:', (r.duration / 60).toFixed(1), 'minutes');
    }
  } catch (err: any) {
    console.error('OSRM direct call failed:', err.message);
  }

  console.log('\n--- TEST 2: Internal routing.service calculateRoute() ---');
  const routeResult = await calculateRoute(origin, dest, { bypassCache: true });
  console.log('Routing Result:');
  console.log('  Distance Km:       ', routeResult.distanceKm);
  console.log('  Duration Minutes:  ', routeResult.durationMinutes);
  console.log('  Provider:          ', routeResult.provider);
  console.log('  Is Fallback:       ', routeResult.isFallback);
  console.log('  Is Cached:         ', routeResult.isCached);

  await mongoose.disconnect();
}

testLiveOsrm().catch(console.error);
