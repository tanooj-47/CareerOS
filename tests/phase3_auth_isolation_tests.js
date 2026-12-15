import assert from 'assert';
import fs from 'fs';
import path from 'path';

process.env.NODE_ENV = 'test';
process.env.ORBIT_REQUIRE_AUTH = 'true';
process.env.ORBIT_ENABLE_SCHEDULER = 'false';
process.env.ORBIT_USE_POSTGRES = 'false';

const tmpDb = path.resolve(process.cwd(), 'data', `test_auth_${Date.now()}.json`);
const tmpUploads = path.resolve(process.cwd(), 'server', `uploads_test_auth_${Date.now()}`);
process.env.ORBIT_DB_FILE = tmpDb;
process.env.ORBIT_UPLOADS_DIR = tmpUploads;

function extractCookies(res) {
  const raw = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  const map = {};
  for (const line of raw) {
    const kv = line.split(';')[0];
    const idx = kv.indexOf('=');
    if (idx > 0) {
      map[kv.slice(0, idx).trim()] = decodeURIComponent(kv.slice(idx + 1).trim());
    }
  }
  return map;
}

async function runTests() {
  console.log('=== STARTING PHASE 3 AUTHENTICATION & ISOLATION TESTS ===');
  const { default: app } = await import('../server/index.js');
  const srv = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${srv.address().port}`;

  try {
    // 1. Unauthenticated access rejected on private endpoints
    for (const ep of ['/api/profile', '/api/applications', '/api/resume', '/api/prep/plans']) {
      const r = await fetch(`${base}${ep}`);
      assert.strictEqual(r.status, 401, `${ep} should require auth`);
    }
    const healthRes = await fetch(`${base}/api/health`);
    assert.strictEqual(healthRes.status, 200);
    console.log('[PASS] 1. Unauthenticated private endpoints return 401; /api/health remains 200');

    // 2. Register User A & User B with cookies + CSRF
    const regA = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alice@example.com', password: 'Password123!', displayName: 'Alice' })
    });
    assert.strictEqual(regA.status, 201);
    const cookiesA = extractCookies(regA);
    assert.ok(cookiesA.orbit_session && cookiesA.orbit_csrf);
    const cookieHeaderA = `orbit_session=${cookiesA.orbit_session}; orbit_csrf=${cookiesA.orbit_csrf}`;

    const regB = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'bob@example.com', password: 'Password123!', displayName: 'Bob' })
    });
    assert.strictEqual(regB.status, 201);
    const cookiesB = extractCookies(regB);
    const cookieHeaderB = `orbit_session=${cookiesB.orbit_session}; orbit_csrf=${cookiesB.orbit_csrf}`;
    console.log('[PASS] 2. User registration issues HttpOnly session + CSRF cookies');

    // 3. CSRF guard rejects cookie-auth POST without X-CSRF-Token
    const noCsrf = await fetch(`${base}/api/applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeaderA },
      body: JSON.stringify({ company: 'Acme', role: 'SWE' })
    });
    assert.strictEqual(noCsrf.status, 403);

    const withCsrf = await fetch(`${base}/api/applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeaderA, 'X-CSRF-Token': cookiesA.orbit_csrf },
      body: JSON.stringify({ company: 'Acme Corp', role: 'Backend Intern' })
    });
    assert.strictEqual(withCsrf.status, 201);
    console.log('[PASS] 3. CSRF protection blocks missing X-CSRF-Token (403) and allows valid token (201)');

    // 4. Cross-user isolation: Bob cannot see Alice's application even if passing userId
    const bobAppsRes = await fetch(`${base}/api/applications?userId=usr_101`, {
      headers: { Cookie: cookieHeaderB }
    });
    const bobApps = await bobAppsRes.json();
    assert.strictEqual((bobApps.applications || []).length, 0);

    const aliceAppsRes = await fetch(`${base}/api/applications`, {
      headers: { Cookie: cookieHeaderA }
    });
    const aliceApps = await aliceAppsRes.json();
    assert.strictEqual(aliceApps.applications.length, 1);
    assert.strictEqual(aliceApps.applications[0].company, 'Acme Corp');
    console.log('[PASS] 4. Cross-user isolation verified (Bob sees 0 of Alice/Owner records)');

    // 5. Demo account serves synthetic data isolated from owner
    const demoRes = await fetch(`${base}/api/auth/demo`, { method: 'POST' });
    assert.strictEqual(demoRes.status, 200);
    const demoData = await demoRes.json();
    assert.strictEqual(demoData.user.isDemo, true);
    const cookiesDemo = extractCookies(demoRes);
    const demoProf = await (await fetch(`${base}/api/profile`, {
      headers: { Cookie: `orbit_session=${cookiesDemo.orbit_session}` }
    })).json();
    assert.ok(demoProf.name.includes('Demo'));
    console.log('[PASS] 5. Demo account provides isolated synthetic workspace');

    // 6. Logout revokes session
    const outRes = await fetch(`${base}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: cookieHeaderA, 'X-CSRF-Token': cookiesA.orbit_csrf }
    });
    assert.strictEqual(outRes.status, 200);
    const afterLogout = await fetch(`${base}/api/applications`, {
      headers: { Cookie: cookieHeaderA }
    });
    assert.strictEqual(afterLogout.status, 401);
    console.log('[PASS] 6. Logout revokes session (401 on subsequent request)');

    // 7. Login rate limiter (21st attempt -> 429)
    let rateLimited = false;
    for (let i = 0; i < 22; i += 1) {
      const lr = await fetch(`${base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'alice@example.com', password: 'wrong-password' })
      });
      if (lr.status === 429) {
        rateLimited = true;
        break;
      }
    }
    assert.strictEqual(rateLimited, true);
    console.log('[PASS] 7. Login endpoint rate limiting returns 429 on brute force');

    console.log('\nPHASE 3 SUITE COMPLETE: 7 PASSED, 0 FAILED');
  } finally {
    srv.close();
    if (fs.existsSync(tmpDb)) fs.unlinkSync(tmpDb);
    if (fs.existsSync(`${tmpDb}.tmp`)) fs.unlinkSync(`${tmpDb}.tmp`);
    if (fs.existsSync(tmpUploads)) fs.rmSync(tmpUploads, { recursive: true, force: true });
  }
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
