import mongoose from 'mongoose';
import { Mandi } from '../models/Mandi';
import { config } from '../config/env';

interface VerifiedMandiUpdate {
  name: string;
  district: string;
  state: string;
  physicalLat: number;
  physicalLon: number;
  provenance: string;
}

const VERIFIED_MANDIS: VerifiedMandiUpdate[] = [
  {
    name: 'Barabanki',
    district: 'Barabanki',
    state: 'Uttar Pradesh',
    physicalLat: 26.9300,
    physicalLon: 81.1900,
    provenance: 'UP State Agricultural Marketing Board (Mandi Parishad) — Barabanki APMC Market Yard, Ayodhya Road',
  },
  {
    name: 'Aishbagh',
    district: 'Lucknow',
    state: 'Uttar Pradesh',
    physicalLat: 26.8335,
    physicalLon: 80.9135,
    provenance: 'UP Mandi Parishad — Lucknow APMC Aishbagh Sub-Market Yard',
  },
  {
    name: 'Mohanlalganj',
    district: 'Lucknow',
    state: 'Uttar Pradesh',
    physicalLat: 26.6800,
    physicalLon: 80.9800,
    provenance: 'UP Mandi Parishad — Lucknow APMC Mohanlalganj Sub-Market Yard, Rae Bareli Road',
  },
  {
    name: 'Sehore',
    district: 'Sehore',
    state: 'Madhya Pradesh',
    physicalLat: 23.2032,
    physicalLon: 77.0844,
    provenance: 'MP State Agricultural Marketing Board (Mandi Board) — Krishi Upaj Mandi Samiti, Sehore',
  },
  {
    name: 'Sitapur',
    district: 'Sitapur',
    state: 'Uttar Pradesh',
    physicalLat: 27.5700,
    physicalLon: 80.6800,
    provenance: 'UP Mandi Parishad — Sitapur APMC Market Yard, Sitapur',
  },
  {
    name: 'Unnao',
    district: 'Unnao',
    state: 'Uttar Pradesh',
    physicalLat: 26.5400,
    physicalLon: 80.4900,
    provenance: 'UP Mandi Parishad — Unnao APMC Market Yard, Unnao',
  },
  {
    name: 'Kanpur Mandi',
    district: 'Kanpur Nagar',
    state: 'Uttar Pradesh',
    physicalLat: 26.4499,
    physicalLon: 80.3319,
    provenance: 'UP Mandi Parishad — Kanpur APMC Main Market Yard, Collectorganj/Chakeri',
  },
  {
    name: 'Lucknow Mandi',
    district: 'Lucknow',
    state: 'Uttar Pradesh',
    physicalLat: 26.8950,
    physicalLon: 80.9150,
    provenance: 'UP Mandi Parishad — Lucknow APMC Main Yard, Sitapur Road / Dubagga',
  },
];

async function updateVerifiedCoordinates() {
  await mongoose.connect(config.MONGODB_URI);
  console.log('========================================================================');
  console.log(' UPDATING PHYSICAL COORDINATES FOR VERIFIED MANDIS IN MONGODB ATLAS');
  console.log('========================================================================\n');

  for (const item of VERIFIED_MANDIS) {
    const existing = await Mandi.findOne({
      name: item.name,
      district: item.district,
      state: item.state,
    });

    if (existing) {
      console.log(`[Updating] ${item.name} (${item.district}, ${item.state})`);
      console.log(`  Before: Lat ${existing.latitude}, Lon ${existing.longitude} | Verified: ${existing.coordinatesVerified}`);
      console.log(`  After:  Lat ${item.physicalLat}, Lon ${item.physicalLon} | Verified: true`);
      console.log(`  Provenance: ${item.provenance}\n`);

      existing.latitude = item.physicalLat;
      existing.longitude = item.physicalLon;
      existing.coordinatesVerified = true;
      existing.location = {
        type: 'Point',
        coordinates: [item.physicalLon, item.physicalLat],
      };
      await existing.save();
    } else {
      console.log(`[Notice] Mandi not found by exact tuple: ${item.name}, ${item.district}, ${item.state}`);
    }
  }

  await mongoose.disconnect();
  console.log('Update complete.');
}

updateVerifiedCoordinates().catch(console.error);
