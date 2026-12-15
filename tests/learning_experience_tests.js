import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { IncomingMessage } from 'http';
import { PassThrough } from 'stream';
import { EventEmitter } from 'events';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orbit-learn-exp-'));
process.env.NODE_ENV = 'test';
process.env.ORBIT_DB_FILE = path.join(tempDir, 'test_db.json');
process.env.ORBIT_UPLOADS_DIR = path.join(tempDir, 'uploads');
delete process.env.JUDGE0_URL;

const { loadDatabase } = await import('../server/db.js');
const { DSA_CURRICULUM_TOPICS } = await import('../server/data/dsaCurriculum.js');
const { CS_CURRICULUM_TOPICS } = await import('../server/data/csCurriculum.js');
const { SYSTEM_DESIGN_CURRICULUM_TOPICS } = await import('../server/data/systemDesignCurriculum.js');
const { TOPIC_RESOURCES } = await import('../server/data/topicResources.js');
const { LEETCODE_PROBLEM_CATALOG } = await import('../server/data/leetcodeProblemCatalog.js');
const { CS_EXERCISE_CATALOG } = await import('../server/data/csExerciseCatalog.js');
const { SD_EXERCISE_CATALOG } = await import('../server/data/sdExerciseCatalog.js');
const { MASTERY_STATES } = await import('../server/services/learningEngineService.js');
const { default: app } = await import('../server/index.js');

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

  console.log('=== STARTING LEARNING EXPERIENCE & CODING WORKSPACE TEST SUITE ===');

  await check('1. Every DSA, CS, and SD topic has curated resources with required fields', async () => {
    const allTopics = [
      ...DSA_CURRICULUM_TOPICS,
      ...CS_CURRICULUM_TOPICS,
      ...SYSTEM_DESIGN_CURRICULUM_TOPICS
    ];
    for (const t of allTopics) {
      const resList = TOPIC_RESOURCES[t.topicKey];
      assert(Array.isArray(resList) && resList.length >= 1, `Missing resources for ${t.topicKey}`);
      for (const r of resList) {
        assert(typeof r.url === 'string' && r.url.startsWith('https://'), `Invalid URL in ${t.topicKey}`);
        assert(typeof r.title === 'string' && r.title.length > 0, `Missing title in ${t.topicKey}`);
        assert(['video', 'article', 'book', 'interactive', 'docs'].includes(r.type), `Invalid type in ${t.topicKey}: ${r.type}`);
        assert(['Beginner', 'Intermediate', 'Advanced'].includes(r.level), `Invalid level in ${t.topicKey}: ${r.level}`);
        assert(typeof r.description === 'string' && r.description.length > 5, `Missing description in ${t.topicKey}`);
      }
    }
  });

  await check('2. All 32 DSA topics have Stages A, B, C, D in LEETCODE_PROBLEM_CATALOG with valid LeetCode URLs', async () => {
    const lcRegex = /^https:\/\/leetcode\.com\/problems\/[a-z0-9-]+\/$/;
    for (const t of DSA_CURRICULUM_TOPICS) {
      const probs = LEETCODE_PROBLEM_CATALOG.filter(p => p.topicKey === t.topicKey);
      for (const stage of ['A', 'B', 'C', 'D']) {
        const hasStage = probs.some(p => p.stage === stage);
        assert(hasStage, `DSA topic ${t.topicKey} missing Stage ${stage}`);
      }
    }
    for (const p of LEETCODE_PROBLEM_CATALOG) {
      assert(lcRegex.test(p.leetcodeUrl), `Invalid LeetCode URL: ${p.leetcodeUrl}`);
      assert(p.leetcodeUrl === `https://leetcode.com/problems/${p.leetcodeSlug}/`, `Slug mismatch for ${p.id}`);
    }
  });

  await check('3. Every CS topic and every SD topic has exercises in CS/SD catalogs', async () => {
    for (const t of CS_CURRICULUM_TOPICS) {
      const exs = CS_EXERCISE_CATALOG.filter(e => e.topicKey === t.topicKey);
      assert(exs.length >= 2, `Expected >=2 CS exercises for ${t.topicKey}, got ${exs.length}`);
    }
    for (const t of SYSTEM_DESIGN_CURRICULUM_TOPICS) {
      const exs = SD_EXERCISE_CATALOG.filter(e => e.topicKey === t.topicKey);
      assert(exs.length >= 1, `Expected >=1 SD exercise for ${t.topicKey}`);
    }
  });

  await check('4. GET /api/prep/topic/:topicKey/learning returns 13 sections, resources, staged problems & mastery', async () => {
    const res = await dispatch('GET', '/api/prep/topic/dsa_arrays_prefix_two_pointers/learning');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.sections.length, 13);
    assert(res.data.resources.length >= 2);
    assert(res.data.stagedProblems.length >= 4);
    assert(MASTERY_STATES.includes(res.data.mastery.state));
  });

  await check('5. Isolated JS execution accepts valid solution, rejects wrong answer, and C++ returns honest JUDGE_UNAVAILABLE', async () => {
    const validRes = await dispatch('POST', '/api/prep/problem/pb_arr_1/submit', {
      language: 'JavaScript',
      code: `function solve(nums) {
        const total = nums.reduce((a, b) => a + b, 0);
        let left = 0;
        for (let i = 0; i < nums.length; i++) {
          if (left === total - left - nums[i]) return i;
          left += nums[i];
        }
        return -1;
      }`
    });
    assert.strictEqual(validRes.status, 200);
    assert.strictEqual(validRes.data.execution.status, 'ACCEPTED');

    const wrongRes = await dispatch('POST', '/api/prep/problem/pb_arr_1/submit', {
      language: 'JavaScript',
      code: `function solve() { return -999; }`
    });
    assert.strictEqual(wrongRes.data.execution.status, 'WRONG_ANSWER');

    const cppRes = await dispatch('POST', '/api/prep/problem/lc_arr_prefix_a1/submit', {
      language: 'C++',
      code: 'class Solution { public: vector<int> twoSum(vector<int>& n, int t) { return {}; } };'
    });
    assert.strictEqual(cppRes.data.execution.status, 'JUDGE_UNAVAILABLE');
  });

  await check('6. 5-level progressive hint endpoint returns levels 1-5 and records hintEvents', async () => {
    for (let lvl = 1; lvl <= 5; lvl++) {
      const res = await dispatch('GET', `/api/prep/problem/lc_arr_prefix_a1/hint/${lvl}`);
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.level, lvl);
      assert(res.data.content && res.data.content.length > 10);
    }
    const db = loadDatabase();
    assert((db.hintEvents || []).some(h => h.problemId === 'lc_arr_prefix_a1' && h.level === 5));
  });

  await check('7. CS Fundamentals & System Design exercise endpoints evaluate & update mastery', async () => {
    const csRes = await dispatch('POST', '/api/prep/cs-exercise/cs_ex_proc_1/submit', { selectedIndex: 2 });
    assert.strictEqual(csRes.status, 200);
    assert.strictEqual(csRes.data.passed, true);
    assert.strictEqual(csRes.data.mastery.state, 'Developing');

    const sdRes = await dispatch('POST', '/api/prep/sd-exercise/sd_ex_found_1/submit', {
      answerText: 'During a network partition, a bank ledger must choose CP linearizable consistency so no stale balance or double-spend occurs, whereas a view counter should choose AP availability even if counts are briefly stale.'
    });
    assert.strictEqual(sdRes.status, 200);
    assert.strictEqual(sdRes.data.passed, true);
    assert.strictEqual(sdRes.data.mastery.state, 'Developing');
  });

  await check('8. Daily Challenge logs dailyChallengeHistory on generation', async () => {
    const res = await dispatch('GET', '/api/prep/daily-challenge?track=dsa&refresh=true');
    assert.strictEqual(res.status, 200);
    const db = loadDatabase();
    assert(Array.isArray(db.dailyChallengeHistory) && db.dailyChallengeHistory.length > 0);
  });

  try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch {}

  console.log(`\n=== LEARNING EXPERIENCE TEST SUITE: ${passed} PASSED, ${failed} FAILED ===`);
  if (failed > 0) process.exit(1);
}

runTests().catch(err => {
  console.error(err);
  process.exit(1);
});
