import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import http from 'http';
import { IncomingMessage } from 'http';
import { PassThrough } from 'stream';
import { EventEmitter } from 'events';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orbit-phase2-'));
process.env.NODE_ENV = 'test';
process.env.ORBIT_DB_FILE = path.join(tempDir, 'test_db.json');
process.env.ORBIT_UPLOADS_DIR = path.join(tempDir, 'uploads');
delete process.env.JUDGE0_URL;
delete process.env.ORBIT_ENABLE_LOCAL_COMPILER;

const { loadDatabase } = await import('../server/db.js');
const { default: app } = await import('../server/index.js');
const { BaseJobSourceAdapter } = await import('../server/services/jobSources/BaseJobSourceAdapter.js');
const { evaluateEligibility } = await import('../server/services/recommendationService.js');
const { runCompanyDiscoveryPass } = await import('../server/services/companyDiscoveryService.js');
const { executeCodeSubmission, runLocalJsJudge, runJudge0Http } = await import('../server/services/judgeService.js');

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

  console.log('=== STARTING PHASE 2 INTERNSHIP COVERAGE & REAL JUDGE TESTS ===');

  await check('A1. Employer discovery expands to 500+ distinct companies without duplicates', async () => {
    const db = loadDatabase();
    const res = await runCompanyDiscoveryPass(db, { validateBoards: false });
    assert(res.totalDiscovered >= 500, `Expected >=500 companies, got ${res.totalDiscovered}`);
    const names = new Set(db.discoveredCompanies.map(c => c.normalizedName));
    assert.strictEqual(names.size, db.discoveredCompanies.length, 'Normalized company names must be unique');
  });

  await check('A2. Internship misclassification & eligibility extraction fixes verified', async () => {
    const adapter = new BaseJobSourceAdapter({ id: 't', name: 't', type: 'test', company: 't' });
    assert.strictEqual(adapter.classifyType('SR FUNCTIONAL CONSULTANT - TIME MANAGEMENT', 'Internship'), 'job');
    assert.strictEqual(adapter.classifyType('Cybersecurity Intern', 'Full-time'), 'internship');
    assert.strictEqual(adapter.classifyType('Student Developer Co-op', ''), 'internship');

    const profile = { graduationYear: 2027, degree: 'BTech CSE', cgpa: 7.86 };
    const leadIntern = evaluateEligibility({ title: 'Business Operations Intern - New HQ Project Lead', opportunityType: 'internship' }, profile);
    assert.notStrictEqual(leadIntern.eligibilityStatus, 'INELIGIBLE');

    const phd2027 = evaluateEligibility({ title: '2027 Summer Internship, Research Scientist - PhD', opportunityType: 'internship' }, profile);
    assert.strictEqual(phd2027.batchStatus, 'ELIGIBLE');
    assert.strictEqual(phd2027.eligibilityStatus, 'INELIGIBLE');
  });

  await check('A3. GET /api/internships/stats returns all DB-backed internship dashboard metrics', async () => {
    const res = await dispatch('GET', '/api/internships/stats');
    assert.strictEqual(res.status, 200);
    assert(typeof res.data.distinctInternshipEmployers === 'number');
    assert(typeof res.data.activeInternships === 'number');
    assert(typeof res.data.newLast7Days === 'number');
    assert(typeof res.data.remoteInternships === 'number');
    assert(typeof res.data.paidCount === 'number');
    assert(typeof res.data.withDeadlines === 'number');
    assert(res.data.eligibilityCounts && typeof res.data.eligibilityCounts.UNKNOWN === 'number');
  });

  await check('B1. Without JUDGE0_URL or ORBIT_ENABLE_LOCAL_COMPILER, C++ returns honest JUDGE_UNAVAILABLE', async () => {
    const res = await executeCodeSubmission({
      language: 'C++17',
      code: '#include <iostream>\nint main(){ std::cout << 42; }',
      clientKey: 'test_unavail'
    });
    assert.strictEqual(res.status, 'JUDGE_UNAVAILABLE');
  });

  await check('B2. Real C++17 compilation & execution via isolated subprocess (Accepted, Wrong Answer, Compile Error, Runtime Error, TLE)', async () => {
    process.env.ORBIT_ENABLE_LOCAL_COMPILER = 'true';

    const acc = await executeCodeSubmission({
      language: 'C++17',
      code: '#include <iostream>\n#include <vector>\nint main(){ int a,b; std::cin>>a>>b; std::vector<int> v{a,b}; std::cout<<(v[0]+v[1]); return 0; }',
      stdin: '7 35',
      expectedOutput: '42',
      clientKey: 'cpp_acc'
    });
    assert.strictEqual(acc.status, 'ACCEPTED', `Expected ACCEPTED, got ${acc.status}: ${acc.compileError || acc.stderr}`);

    const wa = await executeCodeSubmission({
      language: 'C++17',
      code: '#include <iostream>\nint main(){ std::cout << 99; return 0; }',
      stdin: '',
      expectedOutput: '42',
      clientKey: 'cpp_wa'
    });
    assert.strictEqual(wa.status, 'WRONG_ANSWER');

    const ce = await executeCodeSubmission({
      language: 'C++17',
      code: 'int main(){ syntax_error_here }',
      clientKey: 'cpp_ce'
    });
    assert.strictEqual(ce.status, 'COMPILE_ERROR');

    const re = await executeCodeSubmission({
      language: 'C++17',
      code: 'int main(){ return 2; }',
      clientKey: 'cpp_re'
    });
    assert.strictEqual(re.status, 'RUNTIME_ERROR');

    const tle = await executeCodeSubmission({
      language: 'C++17',
      code: 'int main(){ while(true){} return 0; }',
      clientKey: 'cpp_tle'
    });
    assert.strictEqual(tle.status, 'TLE');

    delete process.env.ORBIT_ENABLE_LOCAL_COMPILER;
  });

  await check('B3. Real Python 3 execution via isolated subprocess (Accepted & Wrong Answer)', async () => {
    process.env.ORBIT_ENABLE_LOCAL_COMPILER = 'true';
    const pyAcc = await executeCodeSubmission({
      language: 'Python',
      code: 'a, b = map(int, input().split())\nprint(a * b)',
      stdin: '6 7',
      expectedOutput: '42',
      clientKey: 'py_acc'
    });
    assert.strictEqual(pyAcc.status, 'ACCEPTED');

    const pyWa = await executeCodeSubmission({
      language: 'Python',
      code: 'print(0)',
      expectedOutput: '42',
      clientKey: 'py_wa'
    });
    assert.strictEqual(pyWa.status, 'WRONG_ANSWER');
    delete process.env.ORBIT_ENABLE_LOCAL_COMPILER;
  });

  await check('B4. Judge0HttpJudge async submission creation & polling works against Judge0 HTTP contract', async () => {
    let pollCount = 0;
    const mockJudge0 = http.createServer((req, res) => {
      if (req.method === 'POST' && req.url.startsWith('/submissions')) {
        res.writeHead(201, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ token: 'tok_abc_123' }));
        return;
      }
      if (req.method === 'GET' && req.url.startsWith('/submissions/tok_abc_123')) {
        pollCount++;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        if (pollCount === 1) {
          res.end(JSON.stringify({ status: { id: 2, description: 'Processing' } }));
        } else {
          res.end(JSON.stringify({ status: { id: 3, description: 'Accepted' }, stdout: '42\n', time: '0.012', memory: 3200 }));
        }
        return;
      }
      res.writeHead(404);
      res.end();
    });

    await new Promise(r => mockJudge0.listen(0, '127.0.0.1', r));
    process.env.JUDGE0_URL = `http://127.0.0.1:${mockJudge0.address().port}`;
    try {
      const res = await runJudge0Http({ language: 'C++20', code: 'int main(){}', stdin: '', expectedOutput: '42\n' });
      assert.strictEqual(res.status, 'ACCEPTED');
      assert.strictEqual(res.memoryKb, 3200);
      assert(pollCount >= 2, 'Expected polling loop to poll until Accepted');
    } finally {
      delete process.env.JUDGE0_URL;
      mockJudge0.close();
    }
  });

  await check('B5. Hidden test cases are evaluated without exposing hidden inputs/outputs, and rate/size limits enforce bounds', async () => {
    const jsRes = runLocalJsJudge({
      code: 'function solve(x){ return x === 999 ? -1 : x * 2; }',
      testCases: [{ args: [5], expected: 10 }],
      hiddenTestCases: [{ args: [999], expected: 1998 }]
    });
    assert.strictEqual(jsRes.status, 'WRONG_ANSWER');
    assert.strictEqual(jsRes.visiblePassed, 1);
    assert.strictEqual(jsRes.hiddenPassed, 0);
    assert.strictEqual(jsRes.caseResults.length, 1, 'Hidden test cases must never be returned in caseResults');

    const bigRes = await executeCodeSubmission({
      language: 'JavaScript',
      code: 'a'.repeat(70000),
      clientKey: 'big_payload'
    });
    assert.strictEqual(bigRes.status, 'COMPILE_ERROR');
  });

  try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch {}

  console.log(`\n=== PHASE 2 INTERNSHIP & JUDGE SUITE: ${passed} PASSED, ${failed} FAILED ===`);
  if (failed > 0) process.exit(1);
}

runTests().catch(err => {
  console.error(err);
  process.exit(1);
});
