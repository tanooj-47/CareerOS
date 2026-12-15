import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';

/**
 * Live Judge0 Integration Test Suite (Tests all 10 required scenarios against real Judge0 at JUDGE0_URL=http://localhost:2358).
 * Run with: node tests/judge0_live_tests.js
 */
const JUDGE0_URL = process.env.JUDGE0_URL || 'http://localhost:2358';
process.env.JUDGE0_URL = JUDGE0_URL;
process.env.NODE_ENV = 'test';
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orbit-j0-live-'));
process.env.ORBIT_DB_FILE = path.join(tempDir, 'test_db.json');

const { checkJudge0Health, executeCodeSubmission } = await import('../server/services/judgeService.js');

async function run() {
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

  console.log(`=== STARTING LIVE JUDGE0 EXECUTION SUITE (${JUDGE0_URL}) ===`);

  const health = await checkJudge0Health();
  assert(health.reachable, `Judge0 is not reachable at ${JUDGE0_URL}: ${health.message || health.status}`);
  console.log(`Judge0 Health: ${health.status} | Version: ${health.version} | Languages: ${health.languagesCount}`);

  // 1. Correct C++17 solution (function-based multi-case + hidden test)
  await check('1. Correct C++17 solution (visible + hidden cases)', async () => {
    const res = await executeCodeSubmission({
      language: 'C++17',
      code: `int pivotIndex(const vector<int>& nums) {
        long long total = 0;
        for (int x : nums) total += x;
        long long left = 0;
        for (int i = 0; i < (int)nums.size(); ++i) {
          if (left == total - left - nums[i]) return i;
          left += nums[i];
        }
        return -1;
      }`,
      testCases: [
        { args: [[1, 7, 3, 6, 5, 6]], expected: 3 },
        { args: [[1, 2, 3]], expected: -1 }
      ],
      hiddenTestCases: [
        { args: [[2, 1, -1]], expected: 0 }
      ],
      clientKey: 'j0_1'
    });
    assert.strictEqual(res.status, 'ACCEPTED', `Got ${res.status}: ${res.compileError || res.stderr || res.message}`);
    assert.strictEqual(res.visiblePassed, 2);
    assert.strictEqual(res.hiddenPassed, 1);
    assert.strictEqual(res.caseResults.length, 2, 'Hidden test case must not appear in caseResults');
  });

  // 2. Incorrect C++ solution
  await check('2. Incorrect C++17 solution -> WRONG_ANSWER', async () => {
    const res = await executeCodeSubmission({
      language: 'C++17',
      code: `int pivotIndex(const vector<int>& nums) { return 0; }`,
      testCases: [{ args: [[1, 7, 3, 6, 5, 6]], expected: 3 }],
      clientKey: 'j0_2'
    });
    assert.strictEqual(res.status, 'WRONG_ANSWER');
  });

  // 3. C++ compilation error
  await check('3. C++ compilation error -> COMPILE_ERROR', async () => {
    const res = await executeCodeSubmission({
      language: 'C++17',
      code: `#include <iostream>\nint main(){ broken_syntax_here return 0; }`,
      clientKey: 'j0_3'
    });
    assert.strictEqual(res.status, 'COMPILE_ERROR');
    assert(res.compileError && res.compileError.length > 0);
  });

  // 4. Correct Python 3 solution
  await check('4. Correct Python 3 solution -> ACCEPTED', async () => {
    const res = await executeCodeSubmission({
      language: 'Python',
      code: `a, b = map(int, input().split())\nprint(a + b)`,
      testCases: [{ stdin: '15 27\n', expected: '42' }],
      clientKey: 'j0_4'
    });
    assert.strictEqual(res.status, 'ACCEPTED', `Got ${res.status}: ${res.stderr}`);
  });

  // 5. Correct Java solution
  await check('5. Correct Java solution -> ACCEPTED', async () => {
    const res = await executeCodeSubmission({
      language: 'Java',
      code: `import java.util.*;
public class Main {
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    int a = sc.nextInt(), b = sc.nextInt();
    System.out.println(a * b);
  }
}`,
      testCases: [{ stdin: '6 7\n', expected: '42' }],
      clientKey: 'j0_5'
    });
    assert.strictEqual(res.status, 'ACCEPTED', `Got ${res.status}: ${res.compileError || res.stderr}`);
  });

  // 6. Runtime error (C++ abort / non-zero exit / division by zero)
  await check('6. Runtime error -> RUNTIME_ERROR', async () => {
    const res = await executeCodeSubmission({
      language: 'C++17',
      code: `#include <cstdlib>\nint main(){ std::abort(); return 0; }`,
      clientKey: 'j0_6'
    });
    assert.strictEqual(res.status, 'RUNTIME_ERROR');
  });

  // 7. Infinite loop and timeout handling (TLE)
  await check('7. Infinite loop -> TLE', async () => {
    const res = await executeCodeSubmission({
      language: 'C++17',
      code: `int main(){ volatile long long x = 0; while(true){ x++; } return 0; }`,
      clientKey: 'j0_7'
    });
    assert.strictEqual(res.status, 'TLE', `Got ${res.status}: ${res.stderr}`);
  });

  // 8. Wrong answer on a hidden test (passes visible, fails hidden)
  await check('8. Wrong answer on hidden test -> WRONG_ANSWER without exposing hidden case', async () => {
    const res = await executeCodeSubmission({
      language: 'C++17',
      code: `int solve(int x) { return x == 999 ? -1 : x * 2; }`,
      testCases: [{ args: [5], expected: 10 }],
      hiddenTestCases: [{ args: [999], expected: 1998 }],
      clientKey: 'j0_8'
    });
    assert.strictEqual(res.status, 'WRONG_ANSWER');
    assert.strictEqual(res.visiblePassed, 1);
    assert.strictEqual(res.hiddenPassed, 0);
    assert.strictEqual(res.caseResults.length, 1);
  });

  // 9. Judge0 unavailable (unreachable port)
  await check('9. Judge0 unavailable -> honest JUDGE_UNAVAILABLE', async () => {
    const saved = process.env.JUDGE0_URL;
    process.env.JUDGE0_URL = 'http://127.0.0.1:59999';
    try {
      const res = await executeCodeSubmission({
        language: 'C++17',
        code: `int main(){ return 0; }`,
        clientKey: 'j0_9'
      });
      assert.strictEqual(res.status, 'JUDGE_UNAVAILABLE');
    } finally {
      process.env.JUDGE0_URL = saved;
    }
  });

  // 10. Multiple submissions in succession
  await check('10. Multiple submissions in succession (3 consecutive C++17 & C++20)', async () => {
    for (const [idx, lang] of [['1', 'C++17'], ['2', 'C++20'], ['3', 'C++17']]) {
      const res = await executeCodeSubmission({
        language: lang,
        code: `#include <iostream>\nint main(){ std::cout << ${idx}; return 0; }`,
        testCases: [{ stdin: '', expected: idx }],
        clientKey: 'j0_10'
      });
      assert.strictEqual(res.status, 'ACCEPTED', `Submission ${idx} (${lang}) failed: ${res.status} ${res.compileError || res.stderr}`);
    }
  });

  try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch {}
  console.log(`\n=== LIVE JUDGE0 SUITE: ${passed} PASSED, ${failed} FAILED ===`);
  if (failed > 0) process.exit(1);
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
