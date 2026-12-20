/**
 * Soil Profile Cache Service (MongoDB Geospatial Indexing ka upyog karke)
 * Yeh service BHOOMI/ICAR soil profiles ko MongoDB mein cache karti hai taaki
 * baar-baar external WMS API call na karni pade.
 */

import { SoilProfile, ISoilProfile } from '../../models/SoilProfile';

export class SoilCacheService {
  /**
   * Diye gaye coordinates ke aas-paas (default 1000m radius mein) cached soil profile dhoondhta hai
   */
  public async getCachedProfileByCoordinates(
    lon: number,
    lat: number,
    radiusMeters = 1000
  ): Promise<ISoilProfile | null> {
    try {
      const cached = await SoilProfile.findOne({
        location: {
          $near: {
            $geometry: { type: 'Point', coordinates: [lon, lat] },
            $maxDistance: radiusMeters,
          },
        },
      });
      return cached;
    } catch {
      return null;
    }
  }

  /**
   * State, district aur village/sub-district ke aadhar par cached soil profile nikalta hai
   */
  public async getCachedProfileByAdmin(
    state: string,
    district: string,
    village?: string
  ): Promise<ISoilProfile | null> {
    const query: any = {
      'administrative.state': new RegExp(`^${state.trim()}$`, 'i'),
      'administrative.district': new RegExp(`^${district.trim()}$`, 'i'),
    };
    if (village) {
      query['administrative.village'] = new RegExp(`^${village.trim()}$`, 'i');
    }

    return SoilProfile.findOne(query).sort({ 'provenance.confidenceScore': -1 });
  }

  /**
   * Naye soil profile ko cache metadata aur TTL timestamp ke saath MongoDB mein save karta hai
   */
  public async saveProfile(profileData: Partial<ISoilProfile>): Promise<ISoilProfile> {
    const profile = new SoilProfile({
      ...profileData,
      isCached: profileData.isCached !== undefined ? profileData.isCached : true,
      cachedAt: new Date(),
    });
    return profile.save();
  }
}

export const soilCacheService = new SoilCacheService();
