import assert from 'assert';
import fs from 'fs';
import path from 'path';

process.env.NODE_ENV = 'test';
process.env.ORBIT_REQUIRE_AUTH = 'true';
process.env.ORBIT_ENABLE_SCHEDULER = 'false';
process.env.ORBIT_USE_POSTGRES = 'false';

const tmpDb = path.resolve(process.cwd(), 'data', `test_custom_jd_${Date.now()}.json`);
const tmpUploads = path.resolve(process.cwd(), 'server', `uploads_test_custom_jd_${Date.now()}`);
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

const SAMPLE_JD = `
Amazon is hiring a Software Development Engineer Intern to build scalable backend services.
Responsibilities:
- Design, build, and maintain distributed microservices using Java, Python, or C++ and PostgreSQL.
- Implement REST APIs, caching with Redis, and automated unit/integration tests.
Required Qualifications:
- Currently pursuing B.Tech / Bachelor degree in Computer Science or related field.
- Strong foundation in Data Structures, Algorithms, Operating Systems, DBMS, and OOP.
Preferred Qualifications:
- Experience with Docker, AWS, and CI/CD pipelines is a plus.
`;

async function runTests() {
  console.log('=== CUSTOM JD INTERVIEW PREP TESTS ===');
  const { default: app } = await import('../server/index.js');

  const srv = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${srv.address().port}`;

  try {
    // Register User A & User B
    const regA = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'customjda@test.dev', password: 'StrongPassword1!', displayName: 'User A' })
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
      body: JSON.stringify({ email: 'customjdb@test.dev', password: 'StrongPassword2!', displayName: 'User B' })
    });
    assert.strictEqual(regB.status, 201);
    const ckB = extractCookies(regB);
    const hdrB = {
      'Content-Type': 'application/json',
      Cookie: `orbit_session=${ckB.orbit_session}; orbit_csrf=${ckB.orbit_csrf}`,
      'X-CSRF-Token': ckB.orbit_csrf
    };

    // 1. Validation checks
    const missingCo = await fetch(`${base}/api/prep/custom-jd`, {
      method: 'POST',
      headers: hdrA,
      body: JSON.stringify({ companyName: '', jobRole: 'SDE Intern', jobDescription: SAMPLE_JD })
    });
    assert.strictEqual(missingCo.status, 400);

    const missingRole = await fetch(`${base}/api/prep/custom-jd`, {
      method: 'POST',
      headers: hdrA,
      body: JSON.stringify({ companyName: 'Amazon', jobRole: '', jobDescription: SAMPLE_JD })
    });
    assert.strictEqual(missingRole.status, 400);

    const shortJd = await fetch(`${base}/api/prep/custom-jd`, {
      method: 'POST',
      headers: hdrA,
      body: JSON.stringify({ companyName: 'Amazon', jobRole: 'SDE Intern', jobDescription: 'Too short' })
    });
    assert.strictEqual(shortJd.status, 400);

    const longJd = await fetch(`${base}/api/prep/custom-jd`, {
      method: 'POST',
      headers: hdrA,
      body: JSON.stringify({ companyName: 'Amazon', jobRole: 'SDE Intern', jobDescription: 'x'.repeat(26000) })
    });
    assert.strictEqual(longJd.status, 400);
    console.log('PASS: Input validation (missing company/role/short JD/excessively long JD)');

    // 2. Valid creation without creating an application record
    const appsBeforeRes = await fetch(`${base}/api/applications`, { headers: hdrA });
    const appsBefore = await appsBeforeRes.json();
    const beforeCount = Array.isArray(appsBefore) ? appsBefore.length : (appsBefore.applications?.length || 0);

    const createRes = await fetch(`${base}/api/prep/custom-jd`, {
      method: 'POST',
      headers: hdrA,
      body: JSON.stringify({
        companyName: 'Amazon',
        jobRole: 'Software Development Engineer Intern',
        jobDescription: SAMPLE_JD,
        preferredLanguage: 'C++',
        roadmapDurationDays: 14
      })
    });
    const createdPayload = await createRes.json();
    assert.strictEqual(createRes.status, 201, `Expected 201, got ${createRes.status}: ${JSON.stringify(createdPayload)}`);
    assert.strictEqual(createdPayload.deduplicated, false);
    const sess = createdPayload.session;
    assert(sess && sess.id, 'Session ID missing');
    assert.strictEqual(sess.sourceType, 'CUSTOM_JD');
    assert.strictEqual(sess.applicationId, null);
    assert(sess.jdAnalysis.requiredSkills.length > 0, 'Required skills should be extracted');
    assert(sess.technicalQuestions.length >= 8, 'Technical questions should be generated');
    assert(sess.dsaRecommendations.length >= 4, 'DSA recommendations should be populated');
    assert(sess.csFundamentals.length >= 4, 'CS fundamentals should be populated');
    assert(sess.systemDesign.modules.length >= 2, 'System design modules should be populated');
    assert(sess.companyPreparation.disclaimer, 'Company prep disclaimer must be present');
    assert(sess.hrPreparation.questions.length >= 5, 'HR questions should be generated');
    assert.strictEqual(sess.roadmap.length, 14, '14-day roadmap should be generated');

    const appsAfterRes = await fetch(`${base}/api/applications`, { headers: hdrA });
    const appsAfter = await appsAfterRes.json();
    const afterCount = Array.isArray(appsAfter) ? appsAfter.length : (appsAfter.applications?.length || 0);
    assert.strictEqual(afterCount, beforeCount, 'Custom JD prep must NOT create an application record');
    console.log('PASS: Valid Custom JD generation without creating application record');

    // 3. Duplicate submission prevention
    const dupRes = await fetch(`${base}/api/prep/custom-jd`, {
      method: 'POST',
      headers: hdrA,
      body: JSON.stringify({
        companyName: 'Amazon',
        jobRole: 'Software Development Engineer Intern',
        jobDescription: SAMPLE_JD
      })
    });
    assert.strictEqual(dupRes.status, 200);
    const dupPayload = await dupRes.json();
    assert.strictEqual(dupPayload.deduplicated, true);
    assert.strictEqual(dupPayload.session.id, sess.id);
    console.log('PASS: Duplicate submission deduplication');

    // 4. Persistence & updates (roadmap duration + day completion + question progress + analysis notes)
    const firstQId = sess.technicalQuestions[0].id;
    const patchRes = await fetch(`${base}/api/prep/custom-jd/${sess.id}`, {
      method: 'PATCH',
      headers: hdrA,
      body: JSON.stringify({
        roadmapDurationDays: 7,
        roadmapDay: 1,
        completed: true,
        notes: 'Reviewed array sliding window',
        questionId: firstQId,
        status: 'mastered',
        jdAnalysis: { editableNotes: 'Focus on Java/PostgreSQL internals' }
      })
    });
    assert.strictEqual(patchRes.status, 200);
    const patched = (await patchRes.json()).session;
    assert.strictEqual(patched.roadmap.length, 7);
    assert.strictEqual(patched.roadmap[0].completed, true);
    assert.strictEqual(patched.jdAnalysis.editableNotes, 'Focus on Java/PostgreSQL internals');

    const getRes = await fetch(`${base}/api/prep/custom-jd/${sess.id}`, { headers: hdrA });
    assert.strictEqual(getRes.status, 200);
    const fetched = (await getRes.json()).session;
    assert.strictEqual(fetched.roadmap[0].completed, true);
    assert.strictEqual(fetched.technicalQuestions[0].status, 'mastered');
    console.log('PASS: Session persistence, roadmap update, and question progress');

    // 5. Mock Interview Simulation on Custom JD
    const simStartRes = await fetch(`${base}/api/prep/custom-jd/${sess.id}/simulation/start`, {
      method: 'POST',
      headers: hdrA,
      body: JSON.stringify({ round: 'All', preferredLanguage: 'C++' })
    });
    assert.strictEqual(simStartRes.status, 201);
    const simData = await simStartRes.json();
    assert(simData.simulation?.id);
    assert.strictEqual(simData.simulation.mode, 'custom_jd');

    const simAnsRes = await fetch(`${base}/api/prep/custom-jd/simulation/${simData.simulation.id}/answer`, {
      method: 'POST',
      headers: hdrA,
      body: JSON.stringify({
        answer: 'We should analyze time complexity, handle edge cases, use idempotent retries, and measure p99 latency trade-offs.'
      })
    });
    assert.strictEqual(simAnsRes.status, 200);
    const simAnsData = await simAnsRes.json();
    assert(simAnsData.lastTurnFeedback?.scores?.overall >= 0);
    console.log('PASS: Custom JD Mock Interview start & answer evaluation');

    // 6. User Isolation (User B cannot read, update, simulate, or delete User A's session)
    const bListRes = await fetch(`${base}/api/prep/custom-jd`, { headers: hdrB });
    const bList = await bListRes.json();
    assert.strictEqual(bList.sessions.length, 0);

    const bGet = await fetch(`${base}/api/prep/custom-jd/${sess.id}`, { headers: hdrB });
    assert.strictEqual(bGet.status, 404);

    const bPatch = await fetch(`${base}/api/prep/custom-jd/${sess.id}`, {
      method: 'PATCH',
      headers: hdrB,
      body: JSON.stringify({ roadmapDay: 1, completed: false })
    });
    assert.strictEqual(bPatch.status, 404);

    const bDelete = await fetch(`${base}/api/prep/custom-jd/${sess.id}`, {
      method: 'DELETE',
      headers: hdrB
    });
    assert.strictEqual(bDelete.status, 404);

    const bSim = await fetch(`${base}/api/prep/custom-jd/${sess.id}/simulation/start`, {
      method: 'POST',
      headers: hdrB,
      body: JSON.stringify({ round: 'All' })
    });
    assert.strictEqual(bSim.status, 400);
    console.log('PASS: Multi-user isolation enforced across all Custom JD endpoints');

    // 7. Existing Applied Job Prep still works
    const appliedRes = await fetch(`${base}/api/prep/applied-jobs`, { headers: hdrA });
    assert.strictEqual(appliedRes.status, 200);
    console.log('PASS: Existing Applied Job Prep endpoint functional');

    // 8. User A can delete their own session
    const delRes = await fetch(`${base}/api/prep/custom-jd/${sess.id}`, {
      method: 'DELETE',
      headers: hdrA
    });
    assert.strictEqual(delRes.status, 200);
    const afterDel = await fetch(`${base}/api/prep/custom-jd/${sess.id}`, { headers: hdrA });
    assert.strictEqual(afterDel.status, 404);
    console.log('PASS: Owner deletion of Custom JD session');

    console.log('ALL CUSTOM JD PREP TESTS PASSED!');
  } finally {
    srv.close();
    try { fs.rmSync(tmpDb, { force: true }); } catch {}
    try { fs.rmSync(tmpUploads, { recursive: true, force: true }); } catch {}
  }
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
