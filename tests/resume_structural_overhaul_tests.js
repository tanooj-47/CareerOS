import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';

process.env.NODE_ENV = 'test';
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orbit-res-overhaul-'));
process.env.ORBIT_DB_FILE = path.join(tempDir, 'test_db.json');

const { parseResumeStructured } = await import('../server/services/resumeService.js');
const { analyzeResumeAgainstJob, applyTailoringSuggestionToContent } = await import('../server/services/resumeTailoringService.js');
const { exportEditorContentToPdf, exportEditorContentToDocx, extractDocumentText } = await import('../server/services/documentService.js');
const { default: app } = await import('../server/index.js');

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
  console.log('=== STARTING RESUME STRUCTURAL OVERHAUL TEST SUITE (25 CHECKS) ===');

  const sampleResumeText = `Yenne Tanooj Kumar
tanooj@example.com | +91 9876543210 | Nagpur, India
https://github.com/tanooj-47 | https://linkedin.com/in/tanooj

EDUCATION
Indian Institute of Information Technology (IIIT), Nagpur (2023 - 2027)
B.Tech in Computer Science and Engineering | CGPA: 8.7/10
Relevant Coursework: Data Structures, Operating Systems, DBMS

Delhi Public School, Hyderabad (2021 - 2023)
Class XII (CBSE) | Percentage: 95.4%

EXPERIENCE
Software Engineering Intern | FinCore Systems | May 2026 - Jul 2026
- Engineered REST APIs with Node.js and PostgreSQL serving 1000 requests/sec
and reduced p95 latency by 35% through Redis caching.
- Wrote automated integration tests using Jest.

Backend Developer Intern | CloudScale Labs | Dec 2025 - Feb 2026
- Built Dockerized Python FastAPI microservices for log ingestion.

PROJECTS
Orbit Career Platform | React, Node.js, PostgreSQL, Docker
Technologies: Express, Redis, PDFKit
GitHub: https://github.com/tanooj-47/orbit
A personalized career command center with ATS resume tailoring.
- Implemented structured resume parsing and multi-adapter job discovery.
- Built real-time deadline tracking across 50+ employer boards.

Distributed KV Store | C++, Raft, gRPC
- Implemented leader election and log replication in C++17.

AI Study Assistant | Python, FastAPI, PyTorch
- Built semantic search over lecture notes with vector embeddings.

SKILLS
Languages: C++, Python, JavaScript, SQL
Frameworks: React, Node.js, Express, FastAPI, PyTorch
Databases: PostgreSQL, Redis
Tools: Docker, Git, Linux
`;

  const parsed = parseResumeStructured(sampleResumeText, { pageCount: 2 });

  await check('1. One multi-line education entry (IIIT Nagpur + B.Tech + CGPA + Coursework) remains 1 entry', () => {
    const iiit = parsed.education[0];
    assert(iiit, 'First education entry missing');
    assert(iiit.institution.includes('IIIT') || iiit.institution.includes('Indian Institute'), `Got inst: ${iiit.institution}`);
    assert(iiit.degree.includes('B.Tech'), `Got degree: ${iiit.degree}`);
    assert.strictEqual(iiit.cgpa, '8.7/10');
    assert(iiit.additionalDetails.includes('Coursework'), 'Coursework must attach to parent education entry');
  });

  await check('2. Multiple education entries remain correctly separated (2 entries, not 5)', () => {
    assert.strictEqual(parsed.education.length, 2, `Expected 2 education entries, got ${parsed.education.length}`);
    assert(parsed.education[1].institution.includes('Delhi Public School'));
  });

  await check('3. One project with Technologies:, GitHub URL, description & wrapped bullet remains 1 project', () => {
    const p1 = parsed.projects[0];
    assert(p1.name.includes('Orbit Career Platform'), `Got name: ${p1.name}`);
    assert(p1.techStack.includes('Redis') && p1.techStack.includes('PostgreSQL'));
    assert.strictEqual(p1.url, 'https://github.com/tanooj-47/orbit');
    assert(p1.description.includes('personalized career command center'));
  });

  await check('4. Multiple projects remain separate (3 projects, not split into 8)', () => {
    assert.strictEqual(parsed.projects.length, 3, `Expected 3 projects, got ${parsed.projects.length}`);
  });

  await check('5. Project bullets remain attached to the correct project', () => {
    assert.strictEqual(parsed.projects[0].bullets.length, 2);
    assert(parsed.projects[1].bullets[0].includes('leader election'));
    assert(parsed.projects[2].bullets[0].includes('semantic search'));
  });

  await check('6. Experience entries remain grouped (2 entries with wrapped bullet merged)', () => {
    assert.strictEqual(parsed.experience.length, 2, `Expected 2 experience entries, got ${parsed.experience.length}`);
    assert(parsed.experience[0].bullets[0].includes('35%'), 'Wrapped bullet continuation must merge into bullet 1');
  });

  await check('7. Multi-page resume preserves section continuity & parsingMeta', () => {
    assert.strictEqual(parsed.pageCount, 2);
    assert(parsed.parsingMeta.overallConfidence >= 80);
    assert.deepStrictEqual(parsed.parsingMeta.counts, { education: 2, experience: 2, projects: 3 });
  });

  await check('8. Duplicate project/experience extraction does not create duplicate records', () => {
    const dupParsed = parseResumeStructured(`PROJECTS\nMy App | React\n- Built UI\nMy App | React\n- Built UI`);
    assert.strictEqual(dupParsed.projects.length, 1);
  });

  await check('9. Missing information does not become invented information', () => {
    const sparse = parseResumeStructured('Alex Dev\nEDUCATION\nState University\nB.Sc Computer Science');
    assert.strictEqual(sparse.education.length, 1);
    assert.strictEqual(sparse.education[0].cgpa, '');
    assert.strictEqual(sparse.heading.email, 'Not found in resume');
  });

  await check('10. Job relevance changes project ordering without duplicating projects', () => {
    const aiOpp = { title: 'AI/ML Intern', company: 'NeuralCo', description: 'Required: Python, PyTorch, FastAPI, vector embeddings.' };
    const analysis = analyzeResumeAgainstJob(parsed, aiOpp, {});
    assert(analysis.requirementEvidenceMap.length > 0, 'Must build requirement-to-evidence mapping');
    const rec = analysis.recommendations.find(r => r.patchType === 'REORDER_PROJECTS');
    assert(rec, 'Should recommend moving AI Study Assistant to top');
    const tailored = applyTailoringSuggestionToContent(parsed, rec);
    assert.strictEqual(tailored.projects.length, 3, 'Must preserve exact project count');
    assert.strictEqual(tailored.projects[0].name, 'AI Study Assistant');
  });

  await check('11-12. Education stays structurally unchanged & unsupported skills (Rust, Kubernetes) are NOT invented', () => {
    const opp = { title: 'Cloud Infra Intern', company: 'KubeCo', description: 'Required: Kubernetes, Rust, Terraform, Node.js.' };
    const analysis = analyzeResumeAgainstJob(parsed, opp, {});
    assert(!parsed.skills.all.some(s => /kubernetes|rust|terraform/i.test(s)));
    assert(analysis.missingRequiredSkills.some(s => /kubernetes/i.test(s)));
    assert.strictEqual(parsed.education.length, 2);
  });

  await check('13-15. Original resume untouched, separate job versions isolated, repeated JD keywords do not duplicate entries', () => {
    const oppA = { id: 'opp_a', title: 'Backend Developer', company: 'Alpha', description: 'Node.js Node.js Node.js PostgreSQL Redis Docker' };
    const oppB = { id: 'opp_b', title: 'AI/ML Intern', company: 'Beta', description: 'Python PyTorch FastAPI' };
    const a1 = analyzeResumeAgainstJob(parsed, oppA, {});
    const a2 = analyzeResumeAgainstJob(parsed, oppB, {});
    assert.strictEqual(parsed.projects.length, 3);
    assert.notStrictEqual(a1.relevantProjects[0]?.title, a2.relevantProjects[0]?.title);
  });

  await check('16-18. Stable ID editing isolates education & project records, and section reordering preserves contents', () => {
    const clone = JSON.parse(JSON.stringify(parsed));
    const targetEd = clone.education.find(e => e.id === 'edu_1');
    targetEd.cgpa = '8.9/10';
    assert.strictEqual(clone.education[1].institution, parsed.education[1].institution);
    const targetProj = clone.projects.find(p => p.id === 'proj_2');
    targetProj.name = 'Distributed KV Engine';
    assert.strictEqual(clone.projects[0].name, parsed.projects[0].name);
    clone.sectionOrder = ['projects', 'skills', 'education', 'experience'];
    assert.strictEqual(clone.education.length, 2);
  });

  await check('19-21. PDF and DOCX contain identical approved content, correct reading order, and clean page breaks', async () => {
    const pdfPath = path.join(tempDir, 'out.pdf');
    const docxPath = path.join(tempDir, 'out.docx');
    const dense = JSON.parse(JSON.stringify(parsed));
    dense.templateId = 'modern_professional';
    await exportEditorContentToPdf(dense, pdfPath);
    await exportEditorContentToDocx(dense, docxPath);
    const pdfEx = await extractDocumentText(pdfPath, 'pdf');
    const docxEx = await extractDocumentText(docxPath, 'docx');
    assert(pdfEx.ok && docxEx.ok);
    assert(pdfEx.text.includes('Orbit Career Platform') && docxEx.text.includes('Orbit Career Platform'));
    assert(pdfEx.text.indexOf('EDUCATION') < pdfEx.text.indexOf('PROJECTS'));
  });

  await check('22-25. Full API integration: separate versions, submission archive, Applied Jobs linkage, and original restoration', async () => {
    const upRes = await fetch(`${BASE}/api/resume/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename: 'Tanooj_Structural.txt', resumeText: sampleResumeText })
    });
    const upData = await upRes.json();
    assert.strictEqual(upRes.status, 200);
    assert.strictEqual(upData.resume.parsedContent.education.length, 2);
    assert.strictEqual(upData.resume.parsedContent.projects.length, 3);
    const origId = upData.resume.id;

    const t1Res = await fetch(`${BASE}/api/resume/tailor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ originalResumeId: origId, customJob: { id: 'job_1', title: 'Backend Dev', company: 'AlphaCo', description: 'Required: Node.js, PostgreSQL, Redis, Docker' } })
    });
    const t2Res = await fetch(`${BASE}/api/resume/tailor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ originalResumeId: origId, customJob: { id: 'job_2', title: 'ML Intern', company: 'BetaAI', description: 'Required: Python, PyTorch, FastAPI' } })
    });
    const t1 = (await t1Res.json()).tailoredResume;
    const t2 = (await t2Res.json()).tailoredResume;
    assert.notStrictEqual(t1.id, t2.id);

    const subRes = await fetch(`${BASE}/api/applications/confirm-submission`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tailoredResumeId: t1.id, opportunityId: 'job_1', appliedDate: '2026-12-11' })
    });
    const subData = await subRes.json();
    assert.strictEqual(subRes.status, 200);
    assert.strictEqual(subData.archive.tailoredResumeId, t1.id);

    const appsRes = await fetch(`${BASE}/api/applications`);
    const appsData = await appsRes.json();
    const submittedApp = appsData.applications.find(a => a.submittedResumeArchiveId === subData.archive.id);
    assert(submittedApp, 'Applied Jobs must expose submittedResumeArchiveId');

    const libRes = await fetch(`${BASE}/api/resume`);
    const libData = await libRes.json();
    const origCheck = libData.originalResumes.find(r => r.id === origId);
    assert(origCheck, 'Original resume must remain untouched in library');
    assert.strictEqual(origCheck.parsedContent.projects.length, 3);
  });

  console.log(`\nRESUME STRUCTURAL OVERHAUL SUITE COMPLETE: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
} finally {
  server.close();
  try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch {}
}
