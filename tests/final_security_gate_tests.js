import assert from 'assert';
import fs from 'fs';
import path from 'path';

process.env.NODE_ENV = 'test';
process.env.ORBIT_REQUIRE_AUTH = 'true';
process.env.ORBIT_ENABLE_SCHEDULER = 'false';
process.env.ORBIT_USE_POSTGRES = 'false';

const tmpDb = path.resolve(process.cwd(), 'data', `test_sec_gate_${Date.now()}.json`);
const tmpUploads = path.resolve(process.cwd(), 'server', `uploads_test_sec_gate_${Date.now()}`);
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

async function runSecurityGate() {
  console.log('=== FINAL SECURITY & ISOLATION GATE TESTS ===');
  const { default: app, validateProductionStartupConfig } = await import('../server/index.js');
  const { loadRawDatabase, saveRawDatabase } = await import('../server/db.js');

  const srv = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${srv.address().port}`;

  try {
    // Register User A and User B
    const regA = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'usera@sec.test', password: 'StrongPassword1!', displayName: 'User A' })
    });
    assert.strictEqual(regA.status, 201);
    const ckA = extractCookies(regA);
    const hdrA = {
      'Content-Type': 'application/json',
      Cookie: `orbit_session=${ckA.orbit_session}; orbit_csrf=${ckA.orbit_csrf}`,
      'X-CSRF-Token': ckA.orbit_csrf
    };

    const regB = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'userb@sec.test', password: 'StrongPassword2!', displayName: 'User B' })
    });
    assert.strictEqual(regB.status, 201);
    const ckB = extractCookies(regB);
    const hdrB = {
      'Content-Type': 'application/json',
      Cookie: `orbit_session=${ckB.orbit_session}; orbit_csrf=${ckB.orbit_csrf}`,
      'X-CSRF-Token': ckB.orbit_csrf
    };

    // 1. User B creates application, resume, learning plan, and code submission
    const appB = await (await fetch(`${base}/api/applications`, {
      method: 'POST',
      headers: hdrB,
      body: JSON.stringify({ company: 'SecretCorp', role: 'SDE' })
    })).json();
    const appBId = appB.application?.id || appB.id;
    assert.ok(appBId);

    const resumeB = await (await fetch(`${base}/api/resume/upload`, {
      method: 'POST',
      headers: hdrB,
      body: JSON.stringify({ filename: 'userb_secret.txt', resumeText: 'User B Secret Resume Content\nEducation: Test Univ\nSkills: Rust' })
    })).json();
    const resumeBId = resumeB.originalResume?.id || resumeB.resume?.id || resumeB.id;
    assert.ok(resumeBId, JSON.stringify(resumeB));

    const planB = await (await fetch(`${base}/api/prep/plans`, {
      method: 'POST',
      headers: hdrB,
      body: JSON.stringify({ track: 'dsa', level: 'Beginner', durationDays: 30 })
    })).json();
    const planBId = planB.plan?.id;
    assert.ok(planBId);

    const subB = await (await fetch(`${base}/api/prep/problem/pb_comp_1/submit`, {
      method: 'POST',
      headers: hdrB,
      body: JSON.stringify({ language: 'javascript', code: 'function solve(x, n) { return 1024; }' })
    })).json();
    assert.ok(subB.submission?.id);

    // 2. User A cannot read or modify User B's application
    const appsA = await (await fetch(`${base}/api/applications`, { headers: hdrA })).json();
    assert.strictEqual(appsA.applications.some((a) => a.id === appBId), false);
    const patchAppB = await fetch(`${base}/api/applications/${appBId}`, {
      method: 'PATCH',
      headers: hdrA,
      body: JSON.stringify({ stage: 'Offer' })
    });
    assert.strictEqual(patchAppB.status, 404);
    console.log('[PASS] 1. User A cannot read or modify User B application');

    // 3. User A cannot download User B's resume by ID
    const dlResumeB = await fetch(`${base}/api/resume/originals/${resumeBId}/download`, { headers: hdrA });
    assert.ok(dlResumeB.status === 404 || dlResumeB.status === 403);
    console.log('[PASS] 2. User A cannot download User B resume');

    // 4. User A cannot modify User B's learning plan by ID
    const modPlanB = await fetch(`${base}/api/prep/plans/${planBId}/lifecycle`, {
      method: 'PATCH',
      headers: hdrA,
      body: JSON.stringify({ status: 'paused' })
    });
    assert.ok(modPlanB.status === 404 || modPlanB.status === 403);
    console.log('[PASS] 3. User A cannot modify User B learning plan');

    // 5. User A cannot retrieve User B's code submission
    const probA = await (await fetch(`${base}/api/prep/problem/pb_comp_1`, { headers: hdrA })).json();
    assert.strictEqual((probA.submissions || []).some((s) => s.id === subB.submission.id), false);
    console.log('[PASS] 4. User A cannot retrieve User B code submission');

    // 6. Demo user cannot access owner-only / global sync functionality
    const demoRes = await fetch(`${base}/api/auth/demo`, { method: 'POST' });
    const ckDemo = extractCookies(demoRes);
    const hdrDemo = {
      'Content-Type': 'application/json',
      Cookie: `orbit_session=${ckDemo.orbit_session}; orbit_csrf=${ckDemo.orbit_csrf}`,
      'X-CSRF-Token': ckDemo.orbit_csrf
    };
    const demoSync = await fetch(`${base}/api/opportunities/sync`, { method: 'POST', headers: hdrDemo });
    assert.strictEqual(demoSync.status, 403);
    console.log('[PASS] 5. Demo user blocked from owner/global sync functionality (403)');

    // 7. Expired session is rejected (401)
    const rawDb = loadRawDatabase();
    const userASess = rawDb.sessions.find((s) => s.csrfToken === ckA.orbit_csrf);
    assert.ok(userASess);
    userASess.expiresAt = new Date(Date.now() - 60000).toISOString();
    saveRawDatabase(rawDb);
    const expiredRes = await fetch(`${base}/api/applications`, { headers: hdrA });
    assert.strictEqual(expiredRes.status, 401);
    console.log('[PASS] 6. Expired session rejected (401)');

    // 8. Logged-out session & invalid CSRF rejected
    const badCsrf = await fetch(`${base}/api/applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: `orbit_session=${ckB.orbit_session}; orbit_csrf=${ckB.orbit_csrf}`, 'X-CSRF-Token': 'wrong-csrf' },
      body: JSON.stringify({ company: 'X', role: 'Y' })
    });
    assert.strictEqual(badCsrf.status, 403);
    await fetch(`${base}/api/auth/logout`, { method: 'POST', headers: hdrB });
    const afterOut = await fetch(`${base}/api/applications`, { headers: hdrB });
    assert.strictEqual(afterOut.status, 401);
    console.log('[PASS] 7. Invalid CSRF (403) and logged-out session (401) rejected');

    // 9. Production startup refuses to start without DATABASE_URL
    const prevEnv = process.env.NODE_ENV;
    const prevDbUrl = process.env.DATABASE_URL;
    const prevAllow = process.env.ORBIT_ALLOW_JSON_IN_PROD;
    process.env.NODE_ENV = 'production';
    delete process.env.DATABASE_URL;
    delete process.env.ORBIT_ALLOW_JSON_IN_PROD;
    assert.throws(() => validateProductionStartupConfig(), /DATABASE_URL is required/);
    process.env.NODE_ENV = prevEnv;
    if (prevDbUrl) process.env.DATABASE_URL = prevDbUrl;
    if (prevAllow) process.env.ORBIT_ALLOW_JSON_IN_PROD = prevAllow;
    console.log('[PASS] 8. Production startup refuses to run without DATABASE_URL');

    console.log('\nFINAL SECURITY GATE SUITE COMPLETE: 8 PASSED, 0 FAILED');
  } finally {
    srv.close();
    if (fs.existsSync(tmpDb)) fs.unlinkSync(tmpDb);
    if (fs.existsSync(`${tmpDb}.tmp`)) fs.unlinkSync(`${tmpDb}.tmp`);
    if (fs.existsSync(tmpUploads)) fs.rmSync(tmpUploads, { recursive: true, force: true });
  }
}

runSecurityGate().catch((err) => {
  console.error(err);
  process.exit(1);
});
