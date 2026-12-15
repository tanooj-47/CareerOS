import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';

process.env.NODE_ENV = 'test';
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orbit-j0-mock-'));
process.env.ORBIT_DB_FILE = path.join(tempDir, 'test_db.json');
process.env.JUDGE0_URL = 'http://mock-judge0.local';

let mockHandler = null;
const originalFetch = globalThis.fetch;
globalThis.fetch = async (url, options = {}) => {
  const urlStr = String(url);
  if (!urlStr.startsWith('http://mock-judge0.local')) {
    return originalFetch(url, options);
  }
  const reqPath = urlStr.replace('http://mock-judge0.local', '');
  const body = options.body ? (() => { try { return JSON.parse(options.body); } catch { return options.body; } })() : null;
  if (!mockHandler) {
    return new Response('Not configured', { status: 404 });
  }
  return mockHandler({ url: reqPath, method: options.method || 'GET', body });
};

const { checkJudge0Health, runJudge0Http, executeCodeSubmission } = await import('../server/services/judgeService.js');
const { getProblemDetail, submitPracticeAttempt } = await import('../server/services/practiceService.js');

const jsonRes = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });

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
  console.log('=== STARTING MOCKED JUDGE0 CONTRACT TESTS ===');

  await check('1. checkJudge0Health returns HEALTHY, supportedLanguages, and lastSuccessfulCheckAt', async () => {
    mockHandler = (req) => {
      if (req.url === '/about') return jsonRes({ version: '1.13.1' });
      if (req.url === '/languages') {
        return jsonRes([
          { id: 54, name: 'C++ (GCC 9.2.0)' },
          { id: 71, name: 'Python (3.8.1)' },
          { id: 62, name: 'Java (OpenJDK 13.0.1)' },
          { id: 63, name: 'JavaScript (Node.js 12.14.0)' }
        ]);
      }
      return new Response('Not found', { status: 404 });
    };
    const h = await checkJudge0Health();
    assert.strictEqual(h.reachable, true);
    assert.strictEqual(h.status, 'HEALTHY');
    assert.strictEqual(h.version, '1.13.1');
    assert.strictEqual(h.languagesCount, 4);
    assert.strictEqual(h.supportedLanguages['C++17'].language_id, 54);
    assert.strictEqual(h.supportedLanguages['C++20'].compiler_options, '-std=c++2a');
    assert.strictEqual(h.supportedLanguages.Java.language_id, 62);
    assert(h.lastSuccessfulCheckAt);
  });

  await check('2. checkJudge0Health handles HTTP 503 error cleanly', async () => {
    mockHandler = () => new Response('Service Unavailable', { status: 503 });
    const h = await checkJudge0Health();
    assert.strictEqual(h.configured, true);
    assert.strictEqual(h.reachable, false);
    assert.strictEqual(h.status, 'ERROR');
    assert.strictEqual(h.httpStatus, 503);
  });

  await check('3. Malformed JSON response from Judge0 returns INTERNAL_ERROR', async () => {
    mockHandler = (req) => {
      if (req.url === '/languages') return jsonRes([]);
      return new Response('not-json', { status: 201 });
    };
    const r = await runJudge0Http({ language: 'C++17', code: 'int main(){}', timeoutMs: 2000 });
    assert.strictEqual(r.status, 'INTERNAL_ERROR');
  });

  await check('4. Judge0 status 13 (Internal Error) maps to INTERNAL_ERROR', async () => {
    mockHandler = (req) => {
      if (req.url === '/languages') return jsonRes([]);
      if (req.method === 'POST') return jsonRes({ token: 'tok-13' }, 201);
      return jsonRes({ token: 'tok-13', status: { id: 13, description: 'Internal Error' } });
    };
    const r = await runJudge0Http({ language: 'C++17', code: 'int main(){}', timeoutMs: 2000 });
    assert.strictEqual(r.status, 'INTERNAL_ERROR');
  });

  await check('5. Memory limit exceeded (bad_alloc / memory >= 127000) maps to MEMORY_LIMIT_EXCEEDED', async () => {
    mockHandler = (req) => {
      if (req.url === '/languages') return jsonRes([]);
      if (req.method === 'POST') return jsonRes({ token: 'tok-mle' }, 201);
      return jsonRes({
        token: 'tok-mle',
        status: { id: 11, description: 'Runtime Error (NZEC)' },
        stderr: 'std::bad_alloc',
        memory: 128000,
        time: '0.12'
      });
    };
    const r = await runJudge0Http({ language: 'C++17', code: 'int main(){}', timeoutMs: 2000 });
    assert.strictEqual(r.status, 'MEMORY_LIMIT_EXCEEDED');
  });

  await check('6. Polling timeout when Judge0 stays Processing (id=2) returns SUBMISSION_TIMEOUT', async () => {
    mockHandler = (req) => {
      if (req.url === '/languages') return jsonRes([]);
      if (req.method === 'POST') return jsonRes({ token: 'tok-slow', status: { id: 1, description: 'In Queue' } }, 201);
      return jsonRes({ token: 'tok-slow', status: { id: 2, description: 'Processing' } });
    };
    const r = await runJudge0Http({ language: 'C++17', code: 'int main(){}', timeoutMs: 650 });
    assert.strictEqual(r.status, 'SUBMISSION_TIMEOUT');
  });

  await check('7. Java function driver wraps class Solution, evaluates visible+hidden, hides hidden details', async () => {
    let submittedSource = '';
    mockHandler = (req) => {
      if (req.url === '/languages') return jsonRes([{ id: 62, name: 'Java (OpenJDK 13.0.1)' }]);
      if (req.method === 'POST') {
        submittedSource = req.body.source_code;
        assert.strictEqual(req.body.language_id, 62);
        return jsonRes({
          token: 'tok-java',
          status: { id: 3, description: 'Accepted' },
          stdout: 'ORBIT_CASE_0=3\nORBIT_CASE_1=-1\nORBIT_CASE_2=0\n',
          time: '0.09',
          memory: 34000
        }, 201);
      }
      return new Response('Not found', { status: 404 });
    };
    const r = await executeCodeSubmission({
      language: 'Java',
      code: `public class Solution {\n  public int pivotIndex(int[] nums) { return 0; }\n}`,
      testCases: [
        { args: [[1, 7, 3, 6, 5, 6]], expected: 3 },
        { args: [[1, 2, 3]], expected: -1 }
      ],
      hiddenTestCases: [
        { args: [[2, 1, -1]], expected: 0 }
      ],
      clientKey: 'mock_java_1'
    });
    assert(submittedSource.includes('public class Main'), 'Must wrap with public class Main');
    assert(!submittedSource.includes('public class Solution'), 'Must strip public from Solution');
    assert.strictEqual(r.status, 'ACCEPTED');
    assert.strictEqual(r.visiblePassed, 2);
    assert.strictEqual(r.hiddenPassed, 1);
    assert.strictEqual(r.hiddenTotal, 1);
    assert.strictEqual(r.caseResults.length, 2, 'Hidden test case must not leak into caseResults');
  });

  await check('8. submitPracticeAttempt strips hidden tests from problem detail and skips progress update on INTERNAL_ERROR', async () => {
    const db = { codeSubmissions: [], codeDrafts: [], topicProgress: [], challengeAttempts: [] };
    const detail = getProblemDetail(db, 'pb_comp_1');
    assert(detail?.problem, 'Problem should exist');
    assert.strictEqual(detail.problem.hiddenTestCases, undefined, 'hiddenTestCases must not be exposed');

    mockHandler = (req) => {
      if (req.url === '/languages') return jsonRes([]);
      return jsonRes({ token: 'tok-err', status: { id: 13, description: 'Internal Error' } }, 201);
    };

    const result = await submitPracticeAttempt(db, 'pb_comp_1', {
      language: 'C++17',
      code: 'long long modPow(long long x, long long n) { return 1; }',
      clientKey: 'mock_submit_1'
    });
    assert.strictEqual(result.submission.status, 'INTERNAL_ERROR');
    assert.strictEqual(db.challengeAttempts.length, 0, 'INTERNAL_ERROR must not count as user challenge attempt');
  });

  console.log(`\nMOCK CONTRACT SUITE COMPLETE: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
} finally {
  globalThis.fetch = originalFetch;
  try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch {}
}
