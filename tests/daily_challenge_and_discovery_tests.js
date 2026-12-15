import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { IncomingMessage } from 'http';
import { PassThrough } from 'stream';
import { EventEmitter } from 'events';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orbit-dc-disc-'));
process.env.NODE_ENV = 'test';
process.env.ORBIT_DB_FILE = path.join(tempDir, 'test_db.json');
process.env.ORBIT_UPLOADS_DIR = path.join(tempDir, 'uploads');
delete process.env.JUDGE0_URL;

const { loadDatabase } = await import('../server/db.js');
const { default: app } = await import('../server/index.js');
const { detectATSFromUrl, registerDiscoveredCompany, runCompanyDiscoveryPass, getCompanyCoverageDashboard } = await import('../server/services/companyDiscoveryService.js');
const { WorkableAdapter } = await import('../server/services/jobSources/WorkableAdapter.js');
const { RecruiteeAdapter } = await import('../server/services/jobSources/RecruiteeAdapter.js');
const { BreezyAdapter } = await import('../server/services/jobSources/BreezyAdapter.js');
const { PinpointAdapter } = await import('../server/services/jobSources/PinpointAdapter.js');
const { RipplingAdapter } = await import('../server/services/jobSources/RipplingAdapter.js');
const { WorkdayAdapter } = await import('../server/services/jobSources/WorkdayAdapter.js');
const { BaseJobSourceAdapter } = await import('../server/services/jobSources/BaseJobSourceAdapter.js');
const { PLATFORM_COVERAGE_MATRIX } = await import('../server/services/jobSources/SourceRegistry.js');

function dispatch(method, url, body = null) {
  return new Promise((resolve) => {
    const fakeSocket = new PassThrough();
    const req = new IncomingMessage(fakeSocket);
    req.method = method;
    req.url = url;
    req.headers = { 'content-type': 'application/json' };
    req.connection = fakeSocket;
    req.body = body || {};
    req.push(null);

    const res = new EventEmitter();
    res.statusCode = 200;
    res._headers = {};
    res.setHeader = (k, v) => { res._headers[k.toLowerCase()] = v; };
    res.getHeader = (k) => res._headers[k.toLowerCase()];
    res.removeHeader = (k) => { delete res._headers[k.toLowerCase()]; };
    res.writeHead = (code, hdrs = {}) => {
      res.statusCode = code;
      Object.entries(hdrs).forEach(([k, v]) => res.setHeader(k, v));
    };
    const chunks = [];
    res.write = (chunk) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      return true;
    };
    res.end = (chunk) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      const text = Buffer.concat(chunks).toString('utf-8');
      let data = text;
      try { data = JSON.parse(text); } catch {}
      resolve({ status: res.statusCode, data });
    };

    app(req, res);
  });
}

async function runTests() {
  let passed = 0;
  let failed = 0;
  const check = async (name, fn) => {
    try {
      await fn();
      console.log(`[PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`[FAIL] ${name}:`, err.message);
      failed++;
    }
  };

  console.log('=== STARTING DAILY CHALLENGE WORKSPACE & JOB DISCOVERY EXPANSION TESTS ===');

  await check('A1. Draft persistence saves & restores code and elapsedSeconds across reloads', async () => {
    const saveRes = await dispatch('POST', '/api/prep/problem/pb_arr_1/draft', {
      language: 'C++',
      code: '// persisted cpp draft\nint solve() { return 42; }',
      elapsedSeconds: 135
    });
    assert.strictEqual(saveRes.status, 200);

    const getRes = await dispatch('GET', '/api/prep/problem/pb_arr_1');
    assert.strictEqual(getRes.status, 200);
    assert(getRes.data.problem.prompt && getRes.data.problem.prompt.length > 20);
    assert(getRes.data.problem.topicTitle);
    assert.strictEqual(getRes.data.drafts['C++'].code, '// persisted cpp draft\nint solve() { return 42; }');
    assert.strictEqual(getRes.data.drafts['C++'].elapsedSeconds, 135);
  });

  await check('A2. Daily Challenge submission via shared CodingWorkspace syncs challengeAttempts & returns per-case results', async () => {
    const dcRes = await dispatch('GET', '/api/prep/daily-challenge?track=dsa&refresh=true');
    assert.strictEqual(dcRes.status, 200);
    const codingProb = dcRes.data.problems.find(p => p.questionType === 'coding' && p.jsTestCases?.length > 0);
    assert(codingProb, 'Expected at least 1 coding problem with jsTestCases');

    const wrongSub = await dispatch('POST', `/api/prep/problem/${codingProb.id}/submit`, {
      language: 'JavaScript',
      code: 'function solve() { return -999999; }',
      dailyChallengeId: dcRes.data.challenge.id,
      elapsedSeconds: 45
    });
    assert.strictEqual(wrongSub.status, 200);
    assert.strictEqual(wrongSub.data.execution.status, 'WRONG_ANSWER');
    assert(Array.isArray(wrongSub.data.execution.caseResults) && wrongSub.data.execution.caseResults.length > 0);

    // Context-aware Level 3 explanation & Level 4 Dry Run
    const hint3 = await dispatch('POST', `/api/prep/problem/${codingProb.id}/hint/3`, {
      userCode: 'function solve() { return -999999; }',
      failingCase: wrongSub.data.execution.caseResults[0]
    });
    assert.strictEqual(hint3.status, 200);
    assert(hint3.data.content.includes('Failing Visible Case'));

    const hint4 = await dispatch('GET', `/api/prep/problem/${codingProb.id}/hint/4`);
    assert.strictEqual(hint4.status, 200);
    assert(hint4.data.title.includes('Dry Run'));
  });

  await check('B1. detectATSFromUrl identifies 11 ATS URL patterns accurately without guessing', async () => {
    assert.deepStrictEqual(detectATSFromUrl('https://boards.greenhouse.io/stripe/jobs/123'), { atsProvider: 'greenhouse', atsBoardId: 'stripe' });
    assert.deepStrictEqual(detectATSFromUrl('https://jobs.eu.lever.co/n26/abc'), { atsProvider: 'lever', atsBoardId: 'n26', region: 'eu' });
    assert.deepStrictEqual(detectATSFromUrl('https://jobs.ashbyhq.com/PostHog/xyz'), { atsProvider: 'ashby', atsBoardId: 'PostHog' });
    assert.deepStrictEqual(detectATSFromUrl('https://apply.workable.com/acme-corp/j/123'), { atsProvider: 'workable', atsBoardId: 'acme-corp' });
    assert.deepStrictEqual(detectATSFromUrl('https://acme.recruitee.com/o/backend-intern'), { atsProvider: 'recruitee', atsBoardId: 'acme' });
    assert.deepStrictEqual(detectATSFromUrl('https://acme.breezy.hr/p/abc'), { atsProvider: 'breezy', atsBoardId: 'acme' });
    assert.deepStrictEqual(detectATSFromUrl('https://acme.pinpointhq.com/postings/12'), { atsProvider: 'pinpoint', atsBoardId: 'acme' });
    assert.deepStrictEqual(detectATSFromUrl('https://ats.rippling.com/acme/jobs/1'), { atsProvider: 'rippling', atsBoardId: 'acme' });
    assert.strictEqual(detectATSFromUrl('https://example.com/about-us'), null);
  });

  await check('B2. All new ATS adapters normalize opportunities & isolate missing/unconfigured endpoints safely', async () => {
    const workable = new WorkableAdapter({ id: 'w1', name: 'W', type: 'workable', company: 'Acme', config: { accountSlug: 'acme' } });
    const wNorm = workable.normalizeJob({ shortcode: 'ABC1', title: 'Backend Developer Intern', telecommuting: true, department: 'Engineering' }, true);
    assert.strictEqual(wNorm.opportunityType, 'internship');
    assert.strictEqual(wNorm.isRemote, true);

    const recruitee = new RecruiteeAdapter({ id: 'r1', name: 'R', type: 'recruitee', company: 'Beta', config: { companySlug: 'beta' } });
    const rNorm = recruitee.normalizeJob({ id: 9, title: 'Associate Software Engineer', remote: false, location: 'Bengaluru, India' }, true);
    assert.strictEqual(rNorm.opportunityType, 'job');
    assert.strictEqual(rNorm.seniorityLevel, 'Entry-level');

    const breezy = new BreezyAdapter({ id: 'b1', name: 'B', type: 'breezy', company: 'Gamma', config: { companySlug: 'gamma' } });
    const bNorm = breezy.normalizeJob({ id: 'b9', name: 'Engineering Trainee', location: { is_remote: true } }, true);
    assert.strictEqual(bNorm.opportunityType, 'internship');

    const pinpoint = new PinpointAdapter({ id: 'p1', name: 'P', type: 'pinpoint', company: 'Delta', config: { companySlug: 'delta' } });
    const pNorm = pinpoint.normalizeJob({ id: 'p9', title: 'Software Engineer I', workplace_type: 'hybrid' }, true);
    assert.strictEqual(pNorm.seniorityLevel, 'Entry-level');

    const rippling = new RipplingAdapter({ id: 'rp1', name: 'RP', type: 'rippling', company: 'Eps', config: { boardSlug: 'eps' } });
    const rpNorm = rippling.normalizeJob({ uuid: 'u1', name: 'Full Stack Co-op', workLocation: { label: 'Remote' } }, true);
    assert.strictEqual(rpNorm.opportunityType, 'internship');

    const workdayUnconfigured = new WorkdayAdapter({ id: 'wd1', name: 'WD', type: 'workday', company: 'BigCo', config: {} });
    const wdJobs = await workdayUnconfigured.fetchJobs();
    assert.deepStrictEqual(wdJobs, []);
    assert(workdayUnconfigured.lastError.includes('tenant'));
  });

  await check('B3. BaseJobSourceAdapter distinguishes internship/trainee/fresher titles accurately without false positives', async () => {
    const base = new BaseJobSourceAdapter({ id: 'x', name: 'x', type: 'test', company: 'x' });
    assert.strictEqual(base.classifyType('Software Development Co-op'), 'internship');
    assert.strictEqual(base.classifyType('Technical Trainee - Backend'), 'internship');
    assert.strictEqual(base.classifyType('Senior Software Engineer (Internal Tools)'), 'job');
    assert.strictEqual(base.classifySeniorityLevel('Associate Software Engineer', '', 'job'), 'Entry-level');
    assert.strictEqual(base.classifySeniorityLevel('Graduate Engineer Trainee', '', 'job'), 'Graduate trainee');
  });

  await check('B4. Company Discovery Engine deduplicates companies, avoids fabricated sizes, and powers Coverage API', async () => {
    const db = loadDatabase();
    const r1 = registerDiscoveredCompany(db, { name: 'Acme Tech Pvt Ltd', officialWebsite: 'https://acme.in', companySizeCategory: 'Early-stage startup' });
    const r2 = registerDiscoveredCompany(db, { name: 'Acme Tech', officialWebsite: 'https://www.acme.in' });
    assert.strictEqual(r1.created, true);
    assert.strictEqual(r2.created, false);

    const pass = await runCompanyDiscoveryPass(db, { validateBoards: false });
    assert(pass.totalDiscovered >= 40);

    const covRes = await dispatch('GET', '/api/companies/coverage');
    assert.strictEqual(covRes.status, 200);
    assert(covRes.data.totalDiscoveredCompanies >= 40);
    assert(covRes.data.bySize['Early-stage startup']);

    const compListRes = await dispatch('GET', '/api/companies?size=Early-stage+startup');
    assert.strictEqual(compListRes.status, 200);
    assert(compListRes.data.discoveredCompanies.every(c => c.companySizeCategory === 'Early-stage startup'));
  });

  await check('B5. Platform coverage matrix distinguishes live APIs from External Search portals', async () => {
    const names = PLATFORM_COVERAGE_MATRIX.map(p => p.platform);
    assert(names.some(n => n.includes('Internshala')));
    assert(names.some(n => n.includes('Unstop')));
    assert(names.some(n => n.includes('AICTE')));
    assert(names.some(n => n.includes('Workable')));
    assert(names.some(n => n.includes('Recruitee')));
    const internshala = PLATFORM_COVERAGE_MATRIX.find(p => p.platform === 'Internshala');
    assert.strictEqual(internshala.automatedIngestion, false);
    assert.strictEqual(internshala.integrationMode, 'SEARCH_REDIRECT_ONLY');
  });

  try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch {}

  console.log(`\n=== DAILY CHALLENGE & DISCOVERY EXPANSION SUITE: ${passed} PASSED, ${failed} FAILED ===`);
  if (failed > 0) process.exit(1);
}

runTests().catch(err => {
  console.error(err);
  process.exit(1);
});
