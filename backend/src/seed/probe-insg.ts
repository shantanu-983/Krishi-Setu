import https from 'https';

function fetchUrl(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, timeout: 15000 }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
    }).on('error', reject).on('timeout', () => reject(new Error('Timeout')));
  });
}

async function main() {
  try {
    const html = await fetchUrl('https://bhoomigeoportal-nbsslup.in/IndianNationalSoilGrid/');
    console.log('INSG HTML length:', html.length);
    
    // Look for script tags
    const scriptSrcs = Array.from(html.matchAll(/src=["']([^"']+)["']/g)).map(m => m[1]);
    console.log('Script Sources:', scriptSrcs);

    // Look for geoserver or api mentions
    const lines = html.split('\n');
    const matchedLines = lines.filter(l => /wms|geoserver|ows|layer|service|grid|depth/i.test(l));
    console.log('Matching lines count:', matchedLines.length);
    console.log('Sample matching lines:\n', matchedLines.slice(0, 15).join('\n'));

    // Check if main script exists, e.g. main.js or similar
    const localScripts = scriptSrcs.filter(s => !s.startsWith('http') || s.includes('bhoomi'));
    for (const s of localScripts) {
      const fullUrl = s.startsWith('http') ? s : `https://bhoomigeoportal-nbsslup.in/IndianNationalSoilGrid/${s.replace(/^\//, '')}`;
      console.log('Fetching script:', fullUrl);
      try {
        const js = await fetchUrl(fullUrl);
        console.log(`Script ${s} length: ${js.length}`);
        const endpoints = js.match(/https?:\/\/[^\s"'`<>]+/g) || [];
        const uniqueEndpoints = Array.from(new Set(endpoints)).filter(e => /nbsslup|geoserver|wms|ows|arcgis|api/i.test(e));
        console.log('Endpoints in script:', uniqueEndpoints);
      } catch (err: any) {
        console.log('Failed fetching script:', err.message);
      }
    }
  } catch (err: any) {
    console.error('Error:', err.message);
  }
}

main();
