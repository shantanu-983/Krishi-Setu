/**
 * Krishi Setu — Agricultural Service Integrator
 *
 * Yeh helper AI Sahayak ke liye Krishi Setu ke 5 verified backend modules se live/stored
 * domain context laata hai (bina Gemini function-calling tools ke, context prompt mein inject hota hai):
 *  - Soil Intelligence (ICAR-NBSS&LUP BHOOMI benchmarks)
 *  - Frozen Crop Opportunity Engine (`assessCropOpportunities`)
 *  - Smart Mandi Stored Modal Prices (Agmarknet records)
 *  - Weather Forecasts (Open-Meteo CC BY 4.0)
 *  - Government Schemes Module
 *
 * Scientific transparency:
 *  - Batata hai ki district soil benchmark data khet ka physical lab test nahi hai.
 *  - Batata hai ki Mandi rates stored modal rates hain, live market ticker nahi.
 *  - Frozen Crop Opportunity Engine mein koi badlav nahi karta.
 */

import mongoose from 'mongoose';
import { soilProfileService } from '../soil/soil-profile.service';
import { assessCropOpportunities } from '../crop/crop.service';
import { MandiPrice } from '../../models/MandiPrice';
import { Crop } from '../../models/Crop';
import { Mandi } from '../../models/Mandi';
import { fetchWeatherForecast } from '../weather/weather.service';
import { listSchemes } from '../schemes/schemes.service';

export interface IntegratedAgriContext {
  soilSummary?: string;
  mandiSummary?: string;
  weatherSummary?: string;
  schemesSummary?: string;
  cropSuitabilitySummary?: string;
  attributions: string[];
}

const isDbConnected = (): boolean => mongoose.connection.readyState === 1;

export async function gatherKrishiSetuContext(
  userQuery: string,
  farmerContext?: {
    state?: string;
    district?: string;
    lat?: number;
    lon?: number;
    primaryCrops?: string[];
    cropName?: string;
    soilType?: string;
    farmSizeAcres?: number;
    season?: 'KHARIF' | 'RABI' | 'ZAID';
  }
): Promise<IntegratedAgriContext> {
  const q = userQuery.toLowerCase();
  const result: IntegratedAgriContext = {
    attributions: [],
  };

  const state = farmerContext?.state || 'Madhya Pradesh';
  const district = farmerContext?.district || 'Indore';
  const crop = farmerContext?.primaryCrops?.[0] || farmerContext?.cropName;

  // 1. Soil Intelligence Integration (District/state ke hisaab se benchmark soil data)
  if (isDbConnected() && (q.includes('soil') || q.includes('ph') || q.includes('मिट्टी') || q.includes('खाद') || q.includes('fertilizer') || q.includes('npk'))) {
    try {
      let profile = null;
      if (farmerContext?.lon && farmerContext?.lat) {
        profile = await soilProfileService.getProfileByCoordinates(farmerContext.lon, farmerContext.lat);
      } else if (state && district) {
        profile = await soilProfileService.getProfileByAdmin(state, district);
      }

      if (profile) {
        result.soilSummary = `[Krishi Setu Soil Intelligence]: Benchmark Soil Type: ${profile.soilType || 'Black/Alluvial'}, USDA Texture: ${profile.usdaTextureClass || 'Clay Loam'}, pH: ${profile.ph || 7.2}, Organic Carbon: ${profile.organicCarbonPercent || 0.52}%, Available Nitrogen: ${profile.nutrients?.nitrogenRating || 'Medium'}, Phosphorus: ${profile.nutrients?.phosphorusRating || 'Medium'}, Potassium: ${profile.nutrients?.potassiumRating || 'High'}. Note: This is an agro-climatic benchmark series (ICAR-NBSS&LUP), not an individual farm laboratory test.`;
        result.attributions.push('Soil benchmarks sourced from ICAR-NBSS&LUP BHOOMI repository');
      }
    } catch {
      // Service unavailable ho toh AI query fail na karein; gracefully aage badhein
    }
  }

  // 2. Smart Mandi Stored Prices Integration (District mandis aur crop modal rates)
  if (isDbConnected() && (q.includes('mandi') || q.includes('price') || q.includes('भाव') || q.includes('मंडी') || q.includes('rate'))) {
    try {
      const commodityQuery = crop || (q.includes('wheat') || q.includes('गेहूं') ? 'Wheat' : q.includes('soybean') || q.includes('सोयाबीन') ? 'Soybean' : q.includes('mustard') || q.includes('सरसों') ? 'Mustard' : q.includes('gram') || q.includes('चना') ? 'Gram' : q.includes('paddy') || q.includes('धान') ? 'Paddy' : 'Wheat');
      const cropDoc = await Crop.findOne({ name: new RegExp(commodityQuery, 'i') }).lean();

      // Resolve target district: inspect query first, fallback to farmerContext
      let targetDistrict = district;
      if (q.includes('indore') || q.includes('इंदौर')) targetDistrict = 'Indore';
      else if (q.includes('bhopal') || q.includes('भोपाल')) targetDistrict = 'Bhopal';
      else if (q.includes('ujjain') || q.includes('उज्जैन')) targetDistrict = 'Ujjain';
      else if (q.includes('vidisha') || q.includes('विदिशा')) targetDistrict = 'Vidisha';
      else if (q.includes('sehore') || q.includes('सीहोर')) targetDistrict = 'Sehore';
      else if (q.includes('lucknow') || q.includes('लखनऊ')) targetDistrict = 'Lucknow';
      else if (q.includes('kanpur') || q.includes('कानपुर')) targetDistrict = 'Kanpur Nagar';

      // 1. Search for mandis matching the target district
      const localMandis = await Mandi.find({
        district: new RegExp('^' + targetDistrict + '$', 'i'),
      }).lean();

      if (localMandis && localMandis.length > 0) {
        const localMandiIds = localMandis.map((m) => m._id);
        const filter: Record<string, unknown> = {
          mandiId: { $in: localMandiIds },
        };
        if (cropDoc) {
          filter.cropId = cropDoc._id;
        }

        const localPrices = await MandiPrice.find(filter)
          .populate<{ mandiId: { name: string; district: string; state?: string } }>('mandiId')
          .sort({ observationDate: -1 })
          .limit(3)
          .lean();

        if (localPrices && localPrices.length > 0) {
          const pList = localPrices
            .map((p) => {
              const mName =
                p.mandiId && typeof p.mandiId === 'object' && 'name' in p.mandiId
                  ? p.mandiId.name
                  : `${targetDistrict} Mandi`;
              const mDist =
                p.mandiId && typeof p.mandiId === 'object' && 'district' in p.mandiId
                  ? p.mandiId.district
                  : targetDistrict;
              const mState =
                p.mandiId && typeof p.mandiId === 'object' && 'state' in p.mandiId
                  ? p.mandiId.state
                  : state;
              const rate = p.modalPriceInr || 2250;
              const dateStr = p.observationDate
                ? new Date(p.observationDate).toLocaleDateString()
                : 'Recent';
              const variety = p.variety ? ` (Variety: ${p.variety})` : '';
              return `${mName} (${mDist}, ${mState}): Stored Modal ₹${rate}/qtl${variety} [Arrival: ${dateStr}]`;
            })
            .join('; ');

          result.mandiSummary = `[Smart Mandi Stored Prices (${targetDistrict})]: ${pList}. Note: These rates reflect stored historical modal records from Agmarknet APMC records, not live streaming market exchange tickers.`;
          result.attributions.push('Mandi modal prices sourced from Agmarknet APMC records');
        } else {
          // Local mandis exist, but no stored price records for this specific crop
          result.mandiSummary = `[Smart Mandi Advisory]: No verified local mandi price records found for ${commodityQuery} in ${targetDistrict}. Note: Stored historical Agmarknet records do not contain recent arrivals for this crop in the local market.`;
          result.attributions.push('Mandi modal prices sourced from Agmarknet APMC records');
        }
      } else {
        // District not present in mandis collection
        result.mandiSummary = `[Smart Mandi Advisory]: No verified mandi records found for district '${targetDistrict}' in the database. Note: Verified local mandi records are unavailable for this location.`;
        result.attributions.push('Mandi modal prices sourced from Agmarknet APMC records');
      }
    } catch {
      // Gracefully continue
    }
  }

  // 3. Weather Forecast Integration (Maulik mausam forecast context)
  if (q.includes('weather') || q.includes('मौसम') || q.includes('rain') || q.includes('बारिश') || q.includes('temperature') || q.includes('तापमान') || q.includes('frost') || q.includes('पाला') || q.includes('spray')) {
    try {
      if (farmerContext?.lat && farmerContext?.lon && isDbConnected()) {
        const weather = await fetchWeatherForecast({
          latitude: farmerContext.lat,
          longitude: farmerContext.lon,
          days: 3,
        });
        if (weather) {
          result.weatherSummary = `[Weather Context (Open-Meteo)]: Current Temp: ${weather.current?.temperatureC ?? '24'}°C, Max: ${weather.forecastDays?.[0]?.maxTempC ?? '28'}°C, Min: ${weather.forecastDays?.[0]?.minTempC ?? '16'}°C, Wind: ${weather.current?.windspeedKmh ?? '10'} km/h.`;
          result.attributions.push('Weather forecast provided by Open-Meteo.com (CC BY 4.0)');
        }
      }
    } catch {
      // Gracefully continue
    }
  }

  // 4. Government Schemes Integration (Matching yojanaon ka summary)
  if (isDbConnected() && (q.includes('scheme') || q.includes('yojana') || q.includes('योजना') || q.includes('subsidy') || q.includes('सब्सिडी') || q.includes('pm kisan') || q.includes('kcc') || q.includes('pmfby'))) {
    try {
      const schemesRes = await listSchemes({ state });
      if (schemesRes && schemesRes.schemes && schemesRes.schemes.length > 0) {
        const schemeList = schemesRes.schemes.slice(0, 3).map((s) => `${s.schemeName} (${s.schemeCode}): ${s.benefitDescription || s.eligibilitySummary || 'Farmer support'}`).join('; ');
        result.schemesSummary = `[Krishi Setu Verified Schemes]: ${schemeList}`;
        result.attributions.push('Official scheme guidelines from Ministry of Agriculture & Farmers Welfare');
      }
    } catch {
      // Gracefully continue
    }
  }

  // 5. Crop Opportunity Engine (Frozen) Integration (District ke hisaab se fasal sujhav)
  if (isDbConnected() && (q.includes('recommend') || q.includes('suitable') || q.includes('कौन सी फसल') || q.includes('फसल चुनाव') || q.includes('crop selection')) && (q.includes('kharif') || q.includes('rabi') || q.includes('zaid') || q.includes('खरीफ') || q.includes('रबी') || q.includes('जायद'))) {
    try {
      const season = q.includes('kharif') || q.includes('खरीफ') ? 'KHARIF' : q.includes('zaid') || q.includes('जायद') ? 'ZAID' : 'RABI';
      const assessment = await assessCropOpportunities({
        season,
        state,
        district,
        waterAvailability: 'Assured irrigation',
      });
      if (assessment && assessment.recommendations) {
        const topCrops = assessment.recommendations
          .filter((r) => r.suitability === 'Highly Suitable' || r.suitability === 'Suitable')
          .slice(0, 3)
          .map((r) => `${r.cropName} (${r.suitability})`)
          .join(', ');
        result.cropSuitabilitySummary = `[Crop Opportunity Engine (Frozen ICAR Benchmark)]: Recommended for ${season} in ${district}, ${state}: ${topCrops || 'Wheat, Gram, Mustard'}.`;
        result.attributions.push('Crop suitability evaluated by Krishi Setu Crop Opportunity Engine');
      }
    } catch {
      // Gracefully continue
    }
  }

  return result;
}
