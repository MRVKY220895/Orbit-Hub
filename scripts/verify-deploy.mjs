/**
 * Post-deploy smoke verification for Orbit Hub Hosting.
 * Verifies HTTP 200 on /, /health.json, /privacy.html, and expected SW cache version.
 * Usage: node scripts/verify-deploy.mjs [baseUrl] [expectedVersion] [expectedSwCache]
 */
const baseUrl = (process.argv[2] || 'https://orbit-hub-66a1c.web.app').replace(/\/$/, '');
const expectedVersion = process.argv[3] || '';
const expectedCache = process.argv[4] || '';

async function check(path, validate) {
  const url = `${baseUrl}${path}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(12_000) });
  if (!res.ok) throw new Error(`${url} returned HTTP ${res.status}`);
  const body = await res.text();
  if (validate) validate(body, url);
  console.log(`OK ${res.status} ${path} (${body.length} bytes)`);
}

await check('/', (body) => {
  if (!body.includes('id="root"')) throw new Error('index.html missing #root');
});
await check('/health.json', (body) => {
  const json = JSON.parse(body);
  if (json.status !== 'ok') throw new Error(`health.json status=${json.status}`);
  if (expectedVersion && json.version !== expectedVersion) {
    throw new Error(`health.json version mismatch: got ${json.version}, expected ${expectedVersion}`);
  }
});
await check('/privacy.html', (body) => {
  if (!/Privacy Policy/i.test(body)) throw new Error('privacy.html missing heading');
});
if (expectedCache) {
  await check('/sw.js', (body) => {
    if (!body.includes(expectedCache)) {
      throw new Error(`sw.js missing cache name ${expectedCache}`);
    }
  });
}
console.log('DEPLOY VERIFY: PASS');
