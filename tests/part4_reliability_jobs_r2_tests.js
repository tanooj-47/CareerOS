import assert from 'assert';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { filterAndSortOpportunities } from '../src/utils/opportunityHelpers.js';
import {
  buildScopedStorageKey,
  verifyStorageOwnership,
  isCloudStorageConfigured,
  getStorageProvider
} from '../server/services/storageService.js';

process.env.NODE_ENV = 'test';
process.env.ORBIT_REQUIRE_AUTH = 'true';
process.env.ORBIT_ENABLE_SCHEDULER = 'false';
process.env.ORBIT_USE_POSTGRES = 'false';

const tmpDb = path.resolve(process.cwd(), 'data', `test_part4_${Date.now()}.json`);
const tmpUploads = path.resolve(process.cwd(), 'server', `uploads_test_part4_${Date.now()}`);
fs.copyFileSync(path.resolve(process.cwd(), 'data', 'database.json'), tmpDb);
process.env.ORBIT_DB_FILE = tmpDb;
process.env.ORBIT_UPLOADS_DIR = tmpUploads;

async function run() {
  console.log('=== PART 4 RELIABILITY, JOBS PERF & R2 STORAGE TESTS ===');

  // 1. Jobs filtering benchmark on 6,500 records + Eligibility vs Compatibility separation
  const synthetic6500 = Array.from({ length: 6500 }, (_, i) => ({
    id: `job_${i}`,
    opportunityType: 'job',
    title: i % 10 === 0 ? 'Backend Software Engineer' : 'Frontend Developer',
    company: `Company_${i % 200}`,
    location: i % 2 === 0 ? 'Remote' : 'Bengaluru, India',
    workMode: i % 2 === 0 ? 'Remote' : 'Hybrid',
    eligibilityStatus: i === 0 ? 'INELIGIBLE' : i % 3 === 0 ? 'ELIGIBLE' : 'UNKNOWN',
    compatibilityScore: i === 0 ? 99 : (i % 90) + 10,
    skills: ['Node.js', 'PostgreSQL', 'React'],
    descriptionSnippet: 'Build scalable distributed systems and REST APIs.',
    isSaved: i === 1,
    priorityRank: 1000 - i
  })).map(j => ({
    ...j,
    _searchHaystack: `${j.title} ${j.company} ${j.location} ${j.skills.join(' ')} ${j.descriptionSnippet}`.toLowerCase()
  }));

  const t0 = performance.now();
  const filtered = filterAndSortOpportunities(synthetic6500, {
    searchTerm: 'Backend',
    workModeFilter: 'Remote',
    hideIneligible: true,
    sortBy: 'compatibility_desc'
  });
  const elapsedMs = Math.round((performance.now() - t0) * 100) / 100;
  assert.ok(filtered.length > 0 && elapsedMs < 250, `Expected fast filter (<250ms), got ${elapsedMs}ms`);
  assert.strictEqual(filtered.some(j => j.id === 'job_0'), false, 'INELIGIBLE high-compatibility job must stay excluded when hideIneligible=true');
  const savedOnlyRes = filterAndSortOpportunities(synthetic6500, { savedOnly: true });
  assert.strictEqual(savedOnlyRes.length, 1);
  console.log(`[PASS] 1. Jobs filtering across 6,500 records took ${elapsedMs}ms; eligibility & saved filters preserved`);

  // 2. Non-PII object key + LocalStorageProvider exists/getMetadata/delete
  const key = buildScopedStorageKey({ userId: 'usr_A', category: 'originals', filename: 'John_Doe_Private_Resume.pdf' });
  assert.ok(key.startsWith('usr_A/originals/') && !key.includes('John_Doe') && key.endsWith('.pdf'));
  assert.strictEqual(verifyStorageOwnership(key, 'usr_A'), true);
  assert.strictEqual(verifyStorageOwnership(key, 'usr_B'), false);

  process.env.ORBIT_STORAGE_PROVIDER = 'local';
  const localProvider = getStorageProvider();
  const pdfBytes = Buffer.from('%PDF-1.4\n%test\n%%EOF');
  await localProvider.putObject({ storageKey: key, buffer: pdfBytes, contentType: 'application/pdf' });
  assert.strictEqual(await localProvider.exists(key), true);
  const meta = await localProvider.getMetadata(key);
  assert.strictEqual(meta.sizeBytes, pdfBytes.length);
  await localProvider.deleteObject(key);
  assert.strictEqual(await localProvider.exists(key), false);
  assert.strictEqual(await localProvider.getObject(key), null);
  console.log('[PASS] 2. Non-PII storage keys + LocalStorageProvider exists/getMetadata/delete verified');

  // 3. Mocked S3 / Cloudflare R2 contract (upload, head, get, delete, 404, 503 outage)
  const r2Store = new Map();
  let forceR2Outage = false;
  const r2Server = http.createServer((req, res) => {
    if (forceR2Outage) {
      res.writeHead(503);
      return res.end('R2 Unavailable');
    }
    const auth = req.headers.authorization || '';
    if (!auth.startsWith('AWS4-HMAC-SHA256')) {
      res.writeHead(403);
      return res.end('Missing SigV4');
    }
    const objKey = req.url;
    if (req.method === 'PUT') {
      const chunks = [];
      req.on('data', c => chunks.push(c));
      req.on('end', () => {
        r2Store.set(objKey, Buffer.concat(chunks));
        res.writeHead(200);
        res.end();
      });
      return;
    }
    if (req.method === 'HEAD') {
      if (!r2Store.has(objKey)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Length': String(r2Store.get(objKey).length), 'Content-Type': 'application/pdf' });
      return res.end();
    }
    if (req.method === 'GET') {
      if (!r2Store.has(objKey)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': 'application/pdf' });
      return res.end(r2Store.get(objKey));
    }
    if (req.method === 'DELETE') {
      r2Store.delete(objKey);
      res.writeHead(204);
      return res.end();
    }
    res.writeHead(405);
    res.end();
  });
  await new Promise(r => r2Server.listen(0, '127.0.0.1', r));
  const r2Port = r2Server.address().port;

  try {
    process.env.ORBIT_STORAGE_PROVIDER = 's3';
    process.env.S3_BUCKET = 'careeros-private-test';
    process.env.S3_REGION = 'auto';
    process.env.S3_ENDPOINT = `http://127.0.0.1:${r2Port}`;
    process.env.S3_ACCESS_KEY_ID = 'test-ak';
    process.env.S3_SECRET_ACCESS_KEY = 'test-sk';
    assert.strictEqual(isCloudStorageConfigured(), true);

    const s3 = getStorageProvider();
    await s3.putObject({ storageKey: key, buffer: pdfBytes, contentType: 'application/pdf' });
    assert.strictEqual(await s3.exists(key), true);
    assert.ok((await s3.getObject(key)).equals(pdfBytes));
    await s3.deleteObject(key);
    assert.strictEqual(await s3.exists(key), false);
    assert.strictEqual(await s3.getObject(key), null);

    forceR2Outage = true;
    await assert.rejects(() => s3.putObject({ storageKey: key, buffer: pdfBytes, contentType: 'application/pdf' }), /S3 putObject failed/);
    console.log('[PASS] 3. S3/R2 SigV4 put/head/get/delete/404 and 503 outage rejection verified');
  } finally {
    process.env.ORBIT_STORAGE_PROVIDER = 'local';
    delete process.env.S3_BUCKET;
    delete process.env.S3_ENDPOINT;
    delete process.env.S3_ACCESS_KEY_ID;
    delete process.env.S3_SECRET_ACCESS_KEY;
    r2Server.close();
  }

  // 4. Compact /api/jobs?compact=1 + concurrent requests + /api/health storage metadata
  const { default: app } = await import('../server/index.js');
  const apiSrv = await new Promise(r => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
  const base = `http://127.0.0.1:${apiSrv.address().port}`;
  try {
    const demoRes = await fetch(`${base}/api/auth/demo`, { method: 'POST' });
    const ck = (demoRes.headers.getSetCookie ? demoRes.headers.getSetCookie() : []).map(l => l.split(';')[0]).join('; ');
    const [h, jCompact, s, dsa, rm] = await Promise.all([
      fetch(`${base}/api/health`).then(r => r.json()),
      fetch(`${base}/api/jobs?compact=1`, { headers: { Cookie: ck } }).then(r => r.json()),
      fetch(`${base}/api/stats`, { headers: { Cookie: ck } }).then(r => r.json()),
      fetch(`${base}/api/prep/dsa`, { headers: { Cookie: ck } }).then(r => r.json()),
      fetch(`${base}/api/roadmaps`, { headers: { Cookie: ck } }).then(r => r.json())
    ]);
    assert.strictEqual(h.status, 'ok');
    assert.strictEqual(h.storage?.provider, 'local');
    assert.ok(jCompact.jobs.length > 5000);
    assert.strictEqual(jCompact.jobs[0].description, undefined, 'compact=1 must omit heavy full description');
    assert.ok(typeof jCompact.jobs[0].descriptionSnippet === 'string');
    assert.ok(s.totalJobs > 5000 && Array.isArray(dsa.questions) && Array.isArray(rm.roadmaps));
    console.log('[PASS] 4. Concurrent API requests & compact /api/jobs?compact=1 payload optimization verified');
  } finally {
    apiSrv.close();
    if (fs.existsSync(tmpDb)) fs.unlinkSync(tmpDb);
    if (fs.existsSync(`${tmpDb}.tmp`)) fs.unlinkSync(`${tmpDb}.tmp`);
    if (fs.existsSync(tmpUploads)) fs.rmSync(tmpUploads, { recursive: true, force: true });
  }

  console.log('\nPART 4 SUITE COMPLETE: 4 PASSED, 0 FAILED');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
