/**
 * ICAR-NBSS&LUP BHOOMI Geoportal & Indian National Soil Grid (INSG) Client Service
 *
 * Yeh service ICAR BHOOMI portal se OGC-compliant WMS GetFeatureInfo requests bhejti hai
 * strict timeout aur resilient error handling ke saath (taaki external server down hone par app na atke).
 */

import http from 'http';
import https from 'https';
import { URL } from 'url';

export interface BhoomiFeatureInfoResult {
  source: 'BHOOMI_INSG_GRID';
  layerName: string;
  coordinates: [number, number]; // [lon, lat]
  properties: Record<string, any>;
  rawResponse?: string;
  success: boolean;
  error?: string;
}

export class BhoomiService {
  private wmsBaseUrl: string;
  private timeoutMs: number;

  constructor(
    wmsBaseUrl = process.env.BHOOMI_GEOSERVER_URL || 'https://bhoomigeoportal-nbsslup.in/geoserver/wms',
    timeoutMs = 4000
  ) {
    this.wmsBaseUrl = wmsBaseUrl;
    this.timeoutMs = timeoutMs;
  }

  /**
   * Specific [lon, lat] coordinates par INSG raster layers query karne ke liye
   * OGC WMS 1.3.0 GetFeatureInfo request bhejta hai.
   */
  public async getFeatureInfo(
    lon: number,
    lat: number,
    layer = 'insg:soil_grid_composite'
  ): Promise<BhoomiFeatureInfoResult> {
    // Point ke aas-paas EPSG:4326 mein ek chhota bounding box (BBOX) banayein
    const delta = 0.01;
    const minX = (lon - delta).toFixed(6);
    const minY = (lat - delta).toFixed(6);
    const maxX = (lon + delta).toFixed(6);
    const maxY = (lat + delta).toFixed(6);
    const bbox = `${minY},${minX},${maxY},${maxX}`;

    const params = new URLSearchParams({
      SERVICE: 'WMS',
      VERSION: '1.3.0',
      REQUEST: 'GetFeatureInfo',
      LAYERS: layer,
      QUERY_LAYERS: layer,
      CRS: 'EPSG:4326',
      BBOX: bbox,
      WIDTH: '101',
      HEIGHT: '101',
      I: '50',
      J: '50',
      INFO_FORMAT: 'application/json',
      EXCEPTIONS: 'application/json',
    });

    const fullUrl = `${this.wmsBaseUrl}?${params.toString()}`;

    try {
      const responseData = await this.httpRequest(fullUrl, this.timeoutMs);
      let parsed: any = {};
      try {
        parsed = JSON.parse(responseData);
      } catch {
        // Response JSON nahi hai; shayad GML ya plain text ho sakta hai
      }

      const features = parsed.features || [];
      const properties = features[0]?.properties || {};

      return {
        source: 'BHOOMI_INSG_GRID',
        layerName: layer,
        coordinates: [lon, lat],
        properties,
        rawResponse: responseData.slice(0, 500),
        success: true,
      };
    } catch (err: any) {
      return {
        source: 'BHOOMI_INSG_GRID',
        layerName: layer,
        coordinates: [lon, lat],
        properties: {},
        success: false,
        error: `BHOOMI OGC Service unreachable (${err.message})`,
      };
    }
  }

  /**
   * BHOOMI WMS server ki live connectivity aur GetCapabilities status check karta hai
   */
  public async checkHealth(): Promise<{ status: 'ONLINE' | 'OFFLINE'; message: string }> {
    const url = `${this.wmsBaseUrl}?SERVICE=WMS&REQUEST=GetCapabilities`;
    try {
      await this.httpRequest(url, 3000);
      return { status: 'ONLINE', message: 'BHOOMI GeoServer responding' };
    } catch (err: any) {
      return {
        status: 'OFFLINE',
        message: `Remote BHOOMI portal unreachable: ${err.message}. Using authoritative ICAR baseline.`,
      };
    }
  }

  private httpRequest(urlStr: string, timeoutMs: number): Promise<string> {
    return new Promise((resolve, reject) => {
      try {
        const parsed = new URL(urlStr);
        const client = parsed.protocol === 'https:' ? https : http;

        const req = client.get(
          urlStr,
          {
            headers: {
              'User-Agent': 'KrishiSetu-NationalSoilModule/1.0 (Govt of India DPI Research Client)',
              Accept: 'application/json, text/xml, */*',
            },
            timeout: timeoutMs,
          },
          (res) => {
            if (res.statusCode && (res.statusCode < 200 || res.statusCode >= 300)) {
              return reject(new Error(`HTTP ${res.statusCode} from ${parsed.hostname}`));
            }
            let data = '';
            res.on('data', (chunk) => (data += chunk));
            res.on('end', () => resolve(data));
          }
        );

        req.on('error', reject);
        req.on('timeout', () => {
          req.destroy();
          reject(new Error(`Timeout after ${timeoutMs}ms`));
        });
      } catch (err) {
        reject(err);
      }
    });
  }
}

export const bhoomiService = new BhoomiService();
