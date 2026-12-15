import assert from 'assert';
import fs from 'fs';
import path from 'path';

process.env.NODE_ENV = 'production';
process.env.ORBIT_ENABLE_SCHEDULER = 'false';
process.env.ORBIT_ALLOW_JSON_IN_PROD = 'true';

const tmpDb = path.resolve(process.cwd(), 'data', `test_phase5_staging_${Date.now()}.json`);
const tmpUploads = path.resolve(process.cwd(), 'server', `uploads_test_phase5_${Date.now()}`);
fs.copyFileSync(path.resolve(process.cwd(), 'data', 'database.json'), tmpDb);
process.env.ORBIT_DB_FILE = tmpDb;
process.env.ORBIT_UPLOADS_DIR = tmpUploads;

function extractCookies(res) {
  const raw = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  const map = {};
  for (const line of raw) {
    const kv = line.split(';')[0];
    const idx = kv.indexOf('=');
    if (idx > 0) map[kv.slice(0, idx).trim()] = decodeURIComponent(kv.slice(idx + 1).trim());
  }
  return map;
}

async function runAcceptance() {
  console.log('=== PHASE 5 STAGING E2E ACCEPTANCE SUITE (DEMO ACCOUNT) ===');
  const { default: app } = await import('../server/index.js');
  const srv = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${srv.address().port}`;

  try {
    // 0. Health & SPA & no secrets in dist/
    const health = await (await fetch(`${base}/api/health`)).json();
    assert.strictEqual(health.status, 'ok');
    const distFiles = fs.readdirSync(path.resolve(process.cwd(), 'dist', 'assets'));
    for (const f of distFiles) {
      const txt = fs.readFileSync(path.resolve(process.cwd(), 'dist', 'assets', f), 'utf-8');
      assert.ok(!/npg_[A-Za-z0-9]{10,}/.test(txt), 'Secret leaked into dist bundle');
    }
    console.log('[PASS] 0. Staging /api/health OK & zero secrets in dist/ bundle');

    // A. Demo Login & Protected Route Check
    const unauth = await fetch(`${base}/api/applications`);
    assert.strictEqual(unauth.status, 401);

    const demoLogin = await fetch(`${base}/api/auth/demo`, { method: 'POST' });
    assert.strictEqual(demoLogin.status, 200);
    const demoJson = await demoLogin.json();
    assert.strictEqual(demoJson.user.isDemo, true);
    const dc = extractCookies(demoLogin);
    const demoHeaders = {
      'Content-Type': 'application/json',
      Cookie: `orbit_session=${dc.orbit_session}; orbit_csrf=${dc.orbit_csrf}`,
      'X-CSRF-Token': dc.orbit_csrf
    };

    const demoApps = await (await fetch(`${base}/api/applications`, { headers: demoHeaders })).json();
    assert.ok(demoApps.applications.every((a) => a.isDemo === true), 'Demo must never see owner applications');
    console.log('[PASS] A. Demo account authenticated & isolated from owner data');

    // B. Job Discovery & Deadlines
    const oppsRes = await (await fetch(`${base}/api/opportunities?limit=5`, { headers: demoHeaders })).json();
    assert.ok((oppsRes.opportunities || []).length > 0);
    const statsRes = await (await fetch(`${base}/api/stats`, { headers: demoHeaders })).json();
    assert.ok(Array.isArray(statsRes.upcomingDeadlines));
    console.log('[PASS] B. Job discovery & deadlines verified');

    // C. Resume Intelligence (Tailor + PDF/DOCX export)
    const resumeList = await (await fetch(`${base}/api/resume`, { headers: demoHeaders })).json();
    assert.strictEqual(resumeList.originalResumes[0].id, 'orig_demo_1');
    const tailorRes = await fetch(`${base}/api/resume/tailor`, {
      method: 'POST',
      headers: demoHeaders,
      body: JSON.stringify({
        originalResumeId: 'orig_demo_1',
        customJob: {
          title: 'Backend Engineer',
          company: 'DemoScale',
          description: 'Looking for Node.js, PostgreSQL, Redis, Docker experience.'
        }
      })
    });
    assert.strictEqual(tailorRes.status, 201);
    const tailored = await tailorRes.json();
    const tid = tailored.tailoredResume.id;
    const pdfRes = await fetch(`${base}/api/resume/tailored/${tid}/download?format=pdf`, { headers: demoHeaders });
    assert.strictEqual(pdfRes.status, 200);
    const pdfBuf = Buffer.from(await pdfRes.arrayBuffer());
    assert.strictEqual(pdfBuf.subarray(0, 4).toString('ascii'), '%PDF');
    const docxRes = await fetch(`${base}/api/resume/tailored/${tid}/download?format=docx`, { headers: demoHeaders });
    assert.strictEqual(docxRes.status, 200);
    const docxBuf = Buffer.from(await docxRes.arrayBuffer());
    assert.strictEqual(docxBuf[0], 0x50);
    console.log('[PASS] C. Demo resume tailoring + PDF & DOCX export verified');

    // D. Coding & Judge0 Live (C++17, Python, Hidden Tests, Daily Challenge)
    if (health.judge0?.reachable) {
      const cppSubmit = await (await fetch(`${base}/api/prep/problem/pb_comp_1/submit`, {
        method: 'POST',
        headers: demoHeaders,
        body: JSON.stringify({
          language: 'C++17',
          code: `long long fastPow(long long x, long long n, long long mod = 1000000007LL) {
            long long res = 1; x %= mod;
            while (n > 0) { if (n & 1LL) res = (__int128)res * x % mod; x = (__int128)x * x % mod; n >>= 1LL; }
            return res;
          }`
        })
      })).json();
      assert.strictEqual(cppSubmit.execution.status, 'ACCEPTED', JSON.stringify(cppSubmit.execution));
      assert.strictEqual(cppSubmit.execution.hiddenTotal, 2);
      assert.strictEqual(cppSubmit.execution.hiddenPassed, 2);

      const pyWrong = await (await fetch(`${base}/api/prep/problem/pb_comp_1/submit`, {
        method: 'POST',
        headers: demoHeaders,
        body: JSON.stringify({ language: 'Python', code: 'def fastPow(x, n, mod=1000000007):\n    return 0\n' })
      })).json();
      assert.strictEqual(pyWrong.execution.status, 'WRONG_ANSWER');
      console.log('[PASS] D. Live Judge0 C++17 ACCEPTED (hidden 2/2) + Python WRONG_ANSWER verified');
    } else {
      console.log('[SKIP] D. Live Judge0 unreachable in current environment');
    }

    const dcRes = await (await fetch(`${base}/api/prep/daily-challenge`, { headers: demoHeaders })).json();
    const dcItems = dcRes.challenge?.items || dcRes.challenge?.problems || dcRes.items || dcRes.problems || [];
    assert.ok(Array.isArray(dcItems) && dcItems.length >= 1, JSON.stringify(dcRes));

    // E. Persistence across logout & re-login
    await fetch(`${base}/api/auth/logout`, { method: 'POST', headers: demoHeaders });
    const reDemo = await fetch(`${base}/api/auth/demo`, { method: 'POST' });
    const dc2 = extractCookies(reDemo);
    const resumesAfter = await (await fetch(`${base}/api/resume`, {
      headers: { Cookie: `orbit_session=${dc2.orbit_session}` }
    })).json();
    assert.ok(resumesAfter.tailoredResumes.some((t) => t.id === tid));
    console.log('[PASS] E. Demo workspace state persisted across logout & re-login');

    console.log('\nPHASE 5 ACCEPTANCE SUITE COMPLETE: ALL CHECKS PASSED');
  } finally {
    srv.close();
    if (fs.existsSync(tmpDb)) fs.unlinkSync(tmpDb);
    if (fs.existsSync(`${tmpDb}.tmp`)) fs.unlinkSync(`${tmpDb}.tmp`);
    if (fs.existsSync(tmpUploads)) fs.rmSync(tmpUploads, { recursive: true, force: true });
  }
}

runAcceptance().catch((err) => {
  console.error(err);
  process.exit(1);
});
