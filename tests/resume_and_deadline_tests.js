import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';

process.env.NODE_ENV = 'test';
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orbit-res-dl-'));
process.env.ORBIT_DB_FILE = path.join(tempDir, 'test_db.json');

const { default: app } = await import('../server/index.js');
const { evaluateDeadlineMetadata, buildDeadlineReminders } = await import('../server/services/deadlineService.js');
const { computePriorityRankScore } = await import('../server/services/recommendationService.js');
const { extractDeepJobAnalysis, analyzeResumeAgainstJob, parseCustomJobDescription } = await import('../server/services/resumeTailoringService.js');

const server = app.listen(0);
await new Promise(resolve => server.once('listening', resolve));
const BASE = `http://127.0.0.1:${server.address().port}`;

let passed = 0;
let failed = 0;

async function check(name, fn) {
  try {
    await fn();
    console.log(`[PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] ${name}:`, err.message);
    failed++;
  }
}

try {
  console.log('=== STARTING RESUME OPTIMIZATION & DEADLINE SYSTEM TESTS ===');

  let origId = null;
  let tailoredCustomId = null;
  let tailoredOrbitId = null;
  let oppId = null;

  await check('1. Upload original resume & preserve immutable source', async () => {
    const res = await fetch(`${BASE}/api/resume/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filename: 'Tanooj_Master.txt',
        resumeText: `Yenne Tanooj Kumar\ntanooj@example.com | +91-9999999999\nEducation: BTech Computer Science and Engineering, Expected June 2027, CGPA 8.7\nSkills: C++, Python, JavaScript, Node.js, React, PostgreSQL, Redis, Docker\nExperience:\nSoftware Intern at Acme Corp\n- Worked on REST APIs using Node.js and PostgreSQL serving 500 requests/sec.\nProjects:\nOrbit Engine (Node.js, React, Redis)\n- Built distributed job ingestion pipeline reducing latency by 40%.`
      })
    });
    const data = await res.json();
    assert.strictEqual(res.status, 200);
    assert(data.resume?.id);
    origId = data.resume.id;
  });

  await check('2. Paste custom JD, deep 11-category analysis & 8-dimension ATS score', async () => {
    const res = await fetch(`${BASE}/api/resume/tailor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        originalResumeId: origId,
        exportFormat: 'pdf',
        customJob: {
          title: 'Backend Software Engineer Intern',
          company: 'FinStack Labs',
          description: `Must have BTech in Computer Science (2027 batch).\nRequired skills: Node.js, PostgreSQL, Redis, REST APIs, Docker.\nPreferred: Kubernetes, GraphQL.\nResponsibilities:\nDesign and build scalable backend microservices and low latency APIs.`
        }
      })
    });
    const data = await res.json();
    assert.strictEqual(res.status, 201);
    const tr = data.tailoredResume;
    assert(tr?.id);
    tailoredCustomId = tr.id;
    assert.strictEqual(tr.jobAnalysis.scoreLabel, 'CareerOS Estimated ATS Compatibility Score');
    assert(tr.jobAnalysis.scoreBreakdown?.technicalSkillAlignment);
    assert(tr.jobAnalysis.scoreBreakdown?.achievementAndEvidenceQuality);
    assert(tr.jobAnalysis.deepJobAnalysis?.mandatoryQualifications?.length > 0);
    assert(tr.jobAnalysis.deepJobAnalysis?.atsKeywords?.length > 0);
    assert(tr.originalContentSnapshot, 'Must preserve originalContentSnapshot for Before/After diff');
    // Kubernetes & GraphQL are NOT in resume/profile -> must NOT be fabricated into skills
    const flatTailoredSkills = tr.editorContent.skills?.all || [];
    assert(!flatTailoredSkills.some(s => /kubernetes/i.test(s)), 'Must never fabricate Kubernetes');
    assert(tr.jobAnalysis.missingPreferredSkills.some(s => /kubernetes/i.test(s)), 'Kubernetes must appear in missingPreferredSkills');
  });

  await check('3. Select existing Orbit job -> separate independent tailored copy + PDF & DOCX export', async () => {
    const oppRes = await fetch(`${BASE}/api/opportunities?limit=5`);
    const oppData = await oppRes.json();
    const firstOpp = oppData.opportunities[0];
    assert(firstOpp?.id);
    oppId = firstOpp.id;

    const res = await fetch(`${BASE}/api/resume/tailor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ originalResumeId: origId, opportunityId: oppId, exportFormat: 'docx' })
    });
    const data = await res.json();
    assert.strictEqual(res.status, 201);
    tailoredOrbitId = data.tailoredResume.id;
    assert.notStrictEqual(tailoredOrbitId, tailoredCustomId);

    const pdfRes = await fetch(`${BASE}/api/resume/tailored/${tailoredCustomId}/download?format=pdf`);
    assert.strictEqual(pdfRes.status, 200);
    const pdfBuf = await pdfRes.arrayBuffer();
    assert(pdfBuf.byteLength > 500, 'PDF export must be non-empty');

    const docxRes = await fetch(`${BASE}/api/resume/tailored/${tailoredOrbitId}/download?format=docx`);
    assert.strictEqual(docxRes.status, 200);
    const docxBuf = await docxRes.arrayBuffer();
    assert(docxBuf.byteLength > 500, 'DOCX export must be non-empty');
  });

  await check('4. Confirm submission archives tailored resume & leaves original untouched', async () => {
    const subRes = await fetch(`${BASE}/api/applications/confirm-submission`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tailoredResumeId: tailoredOrbitId, opportunityId: oppId, appliedDate: '2026-12-11', notes: 'Submitted via test' })
    });
    const subData = await subRes.json();
    assert.strictEqual(subRes.status, 200);
    assert(subData.archive?.id, 'Immutable archive must be created');
    assert.strictEqual(subData.application.stage, 'Applied');

    const origRes = await fetch(`${BASE}/api/resume`);
    const origData = await origRes.json();
    assert(origData.originalResumes.some(r => r.id === origId), 'Original resume must remain intact');
  });

  await check('5. SSRF protection blocks localhost/private URLs in JD URL extractor', async () => {
    const res = await fetch(`${BASE}/api/resume/jd/extract-url`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'http://127.0.0.1:5000/api/stats' })
    });
    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.strictEqual(data.accessible, false);
  });

  await check('6. Deadline engine evaluates today, tomorrow, 3d, 7d, unspecified, estimated, expired & priority demotion', async () => {
    const now = new Date('2026-12-11T10:00:00+05:30').getTime();
    const todayDm = evaluateDeadlineMetadata({ deadline: '2026-12-11' }, now);
    const tomorrowDm = evaluateDeadlineMetadata({ deadline: '2026-12-12' }, now);
    const threeDm = evaluateDeadlineMetadata({ deadline: '2026-12-14' }, now);
    const sevenDm = evaluateDeadlineMetadata({ deadline: '2026-12-18' }, now);
    const noneDm = evaluateDeadlineMetadata({}, now);
    const estDm = evaluateDeadlineMetadata({ deadline: '2026-12-15', deadlineEstimated: true }, now);
    const expDm = evaluateDeadlineMetadata({ deadline: '2026-12-09' }, now);

    assert.strictEqual(todayDm.urgencyTier, 'CLOSING_TODAY');
    assert.strictEqual(tomorrowDm.urgencyTier, 'CLOSES_TOMORROW');
    assert.strictEqual(threeDm.urgencyTier, 'CLOSES_IN_3_DAYS');
    assert.strictEqual(sevenDm.urgencyTier, 'CLOSES_IN_7_DAYS');
    assert.strictEqual(noneDm.deadlineStatus, 'UNSPECIFIED');
    assert.strictEqual(estDm.deadlineStatus, 'ESTIMATED');
    assert(estDm.deadlineDisplayIST.includes('(Estimated)'));
    assert.strictEqual(expDm.deadlineStatus, 'EXPIRED');
    assert.strictEqual(expDm.isExpired, true);

    const activeScore = computePriorityRankScore({ verificationStatus: 'VERIFIED_ACTIVE', eligibilityStatus: 'ELIGIBLE', opportunityType: 'internship', compatibilityScore: 80, deadlineMetadata: tomorrowDm });
    const expiredScore = computePriorityRankScore({ verificationStatus: 'VERIFIED_ACTIVE', eligibilityStatus: 'ELIGIBLE', opportunityType: 'internship', compatibilityScore: 80, deadlineMetadata: expDm });
    assert(activeScore > expiredScore + 4000, 'Expired deadline must be heavily demoted below active opportunity');
  });

  await check('7. Application intent does NOT falsely mark Applied; duplicate prevention & reminder dismiss work', async () => {
    const intentRes = await fetch(`${BASE}/api/applications/intent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ opportunityId: 'opp_intent_test_1', title: 'SDE Intern', company: 'TestCo', targetUrl: 'https://boards.greenhouse.io/testco/jobs/123' })
    });
    const intentData = await intentRes.json();
    assert.strictEqual(intentRes.status, 200);
    assert.strictEqual(intentData.existingApplication, null, 'Intent alone must not create an Applied application');

    const dup1 = await fetch(`${BASE}/api/applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ opportunityId: 'opp_intent_test_1', title: 'SDE Intern', company: 'TestCo', stage: 'Ready to Apply', actualApplicationUrl: 'https://boards.greenhouse.io/testco/jobs/123' })
    });
    const d1 = await dup1.json();
    const dup2 = await fetch(`${BASE}/api/applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ opportunityId: 'opp_intent_test_1', title: 'SDE Intern', company: 'TestCo', stage: 'Applied', actualApplicationUrl: 'https://boards.greenhouse.io/testco/jobs/123' })
    });
    const d2 = await dup2.json();
    const d1Id = d1.id || d1.application?.id;
    const d2Id = d2.id || d2.application?.id;
    assert(d1Id && d2Id);
    assert.strictEqual(d1Id, d2Id, 'Duplicate application to same opportunity must update existing record');

    // Reminders deduplication & dismiss
    const mockDb = {
      profile: { deadlineRemindersEnabled: true },
      applications: [],
      dismissedDeadlineReminders: []
    };
    const remList = buildDeadlineReminders(mockDb, [
      { id: 'r1', title: 'Intern', company: 'A', isSaved: true, eligibilityStatus: 'ELIGIBLE', compatibilityScore: 90, deadlineMetadata: evaluateDeadlineMetadata({ deadline: new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0] }) },
      { id: 'r1', title: 'Intern', company: 'A', isSaved: true, eligibilityStatus: 'ELIGIBLE', compatibilityScore: 90, deadlineMetadata: evaluateDeadlineMetadata({ deadline: new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0] }) }
    ]);
    assert.strictEqual(remList.length, 1, 'Duplicate reminder for same opportunity+deadline must be deduplicated');

    const disRes = await fetch(`${BASE}/api/reminders/dismiss`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reminderId: remList[0].id })
    });
    assert.strictEqual(disRes.status, 200);
  });

  console.log(`\nRESUME & DEADLINE SUITE COMPLETE: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
} finally {
  server.close();
  try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch {}
}
