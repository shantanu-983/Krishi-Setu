import https from 'https';
import http from 'http';

function checkUrl(urlStr: string): Promise<{ url: string; status?: number; error?: string; headers?: any; bodySnippet?: string }> {
  return new Promise((resolve) => {
    try {
      const parsed = new URL(urlStr);
      const client = parsed.protocol === 'https:' ? https : http;
      const req = client.get(
        urlStr,
        {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
          },
          timeout: 10000,
          rejectUnauthorized: false,
        },
        (res) => {
          let data = '';
          res.on('data', (chunk) => {
            if (data.length < 2000) data += chunk.toString();
          });
          res.on('end', () => {
            resolve({
              url: urlStr,
              status: res.statusCode,
              headers: res.headers,
              bodySnippet: data.slice(0, 500),
            });
          });
        }
      );
      req.on('error', (err) => resolve({ url: urlStr, error: err.message }));
      req.on('timeout', () => {
        req.destroy();
        resolve({ url: urlStr, error: 'TIMEOUT (10s)' });
      });
    } catch (e: any) {
      resolve({ url: urlStr, error: e.message });
    }
  });
}

async function main() {
  const targets = [
    'https://bhoomigeoportal-nbsslup.in/',
    'https://bhoomigeoportal-nbsslup.in/IndianNationalSoilGrid/',
    'http://14.139.123.73:8080/geoserver/wms?SERVICE=WMS&REQUEST=GetCapabilities',
    'https://soilhealth.dac.gov.in/',
    'https://bhuvan-vec1.nrsc.gov.in/bhuvan/ows?SERVICE=WMS&REQUEST=GetCapabilities',
  ];

  console.log('Probing official portals...\n');
  for (const t of targets) {
    const res = await checkUrl(t);
    console.log(`URL: ${res.url}`);
    console.log(`Status: ${res.status || 'N/A'}`);
    if (res.error) console.log(`Error: ${res.error}`);
    if (res.status) {
      console.log(`Content-Type: ${res.headers?.['content-type']}`);
      console.log(`Snippet: ${res.bodySnippet?.replace(/\s+/g, ' ').slice(0, 200)}...`);
    }
    console.log('------------------------------------------------------------');
  }
}

main().catch(console.error);
