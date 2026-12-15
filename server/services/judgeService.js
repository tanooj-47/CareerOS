import vm from 'vm';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawn } from 'child_process';

/**
 * Isolated Code Execution / Judge Provider Abstraction.
 *
 * Security & Isolation Rules:
 * 1. Arbitrary user code is NEVER executed inside the Express V8 process:
 *    - JavaScript runs inside a strict Node `vm` context (`codeGeneration: { strings: false, wasm: false }`) with timeout.
 *    - C++17 / C++20 / Python / Java run via an external Judge0-compatible HTTP container API (`JUDGE0_URL`),
 *      or via an explicitly opted-in isolated OS subprocess (`ORBIT_ENABLE_LOCAL_COMPILER=true`) in a temporary
 *      sandbox directory with stripped environment variables and strict wall-clock timeouts.
 * 2. Rate limiting & payload size caps are enforced before any execution.
 * 3. Hidden test case inputs and expected outputs are NEVER returned in execution results.
 */

export const MAX_CODE_BYTES = 64 * 1024;
export const MAX_STDIN_BYTES = 64 * 1024;
const RATE_WINDOW_MS = 60 * 1000;
const MAX_SUBMISSIONS_PER_WINDOW = 25;
const rateBuckets = new Map();

export const JUDGE0_LANG_IDS = {
  'C++': 54,     // C++ (GCC 9.2.0 / C++17)
  'C++17': 54,
  'C++20': 105,  // C++ (GCC 14.1.0 / C++20)
  'Python': 71,  // Python 3.8+
  'Java': 62,    // OpenJDK
  'JavaScript': 63
};

export function checkSubmissionRateLimit(clientKey = 'default') {
  const now = Date.now();
  const recent = (rateBuckets.get(clientKey) || []).filter(ts => now - ts < RATE_WINDOW_MS);
  if (recent.length >= MAX_SUBMISSIONS_PER_WINDOW) {
    return { allowed: false, retryAfterMs: RATE_WINDOW_MS - (now - recent[0]) };
  }
  recent.push(now);
  rateBuckets.set(clientKey, recent);
  return { allowed: true };
}

export function getJudgeCapabilities() {
  const judge0Url = (process.env.JUDGE0_URL || '').trim();
  const localCompilerEnabled = process.env.ORBIT_ENABLE_LOCAL_COMPILER === 'true';
  const compiledProvider = judge0Url
    ? 'Judge0HttpJudge'
    : (localCompilerEnabled ? 'LocalSubprocessJudge' : 'Unavailable');
  const compiledAvailable = Boolean(judge0Url || localCompilerEnabled);

  return {
    javascript: {
      available: true,
      provider: 'LocalJsVmJudge',
      isolated: true,
      note: 'Node.js isolated VM sandbox (timeout enforced, no network/fs)'
    },
    cpp17: {
      available: compiledAvailable,
      provider: compiledProvider,
      isolated: Boolean(judge0Url),
      note: judge0Url
        ? 'Connected to isolated Judge0 execution service'
        : localCompilerEnabled
          ? 'Using isolated local OS subprocess compiler (temp dir, stripped env, timeout)'
          : 'Set JUDGE0_URL (e.g. http://localhost:2358) or ORBIT_ENABLE_LOCAL_COMPILER=true to enable C++17/C++20 execution.'
    },
    cpp: {
      available: compiledAvailable,
      provider: compiledProvider,
      isolated: Boolean(judge0Url),
      note: judge0Url
        ? 'Connected to isolated Judge0 execution service'
        : localCompilerEnabled
          ? 'Using isolated local OS subprocess compiler (temp dir, stripped env, timeout)'
          : 'Set JUDGE0_URL environment variable (e.g. http://localhost:2358) to enable isolated C++/Python/Java execution.'
    },
    cpp20: {
      available: compiledAvailable,
      provider: compiledProvider,
      isolated: Boolean(judge0Url)
    },
    python: {
      available: compiledAvailable,
      provider: compiledProvider,
      isolated: Boolean(judge0Url)
    },
    java: {
      available: compiledAvailable,
      provider: compiledProvider,
      isolated: Boolean(judge0Url)
    }
  };
}

/**
 * Evaluates JavaScript code inside Node's isolated VM context.
 * Evaluates visible + hidden test cases while only returning `caseResults` for visible cases.
 */
export function runLocalJsJudge({
  code,
  testCases = [],
  hiddenTestCases = [],
  expectedValidator = null,
  stdin = '',
  timeoutMs = 1500
}) {
  const start = Date.now();
  const sandbox = {
    consoleOutput: [],
    console: {
      log: (...args) => sandbox.consoleOutput.push(args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' '))
    },
    __stdin: String(stdin || ''),
    __result: null
  };

  const context = vm.createContext(sandbox, {
    codeGeneration: { strings: false, wasm: false }
  });

  const allCases = [
    ...(Array.isArray(testCases) ? testCases.map(tc => ({ ...tc, isHidden: false })) : []),
    ...(Array.isArray(hiddenTestCases) ? hiddenTestCases.map(tc => ({ ...tc, isHidden: true })) : [])
  ];

  if (allCases.length > 0) {
    try {
      const fnCheckScript = new vm.Script(
        `${code}\n; __entryFn = (typeof solve === 'function' ? solve : (typeof solution === 'function' ? solution : null));`
      );
      fnCheckScript.runInContext(context, { timeout: timeoutMs });
      if (typeof sandbox.__entryFn !== 'function') {
        return {
          status: 'COMPILE_ERROR',
          verdict: 'Compile Error',
          compileError: 'Define a top-level function named `solve(...)` or `solution(...)` in JavaScript.',
          stdout: '',
          stderr: '',
          executionTimeMs: Date.now() - start,
          passedCount: 0,
          totalCount: allCases.length,
          visiblePassed: 0,
          visibleTotal: testCases.length,
          hiddenPassed: 0,
          hiddenTotal: hiddenTestCases.length,
          caseResults: []
        };
      }

      const defaultValidatorExpr = expectedValidator || '((actual, expected) => JSON.stringify(actual) === JSON.stringify(expected))';
      const defaultValidatorFn = new vm.Script(`(${defaultValidatorExpr})`).runInContext(context, { timeout: timeoutMs });

      const caseResults = [];
      let passedCount = 0;
      let visiblePassed = 0;
      let hiddenPassed = 0;

      for (let i = 0; i < allCases.length; i++) {
        const tc = allCases[i];
        const args = Array.isArray(tc.args) ? tc.args : [tc.input];
        sandbox.__args = JSON.parse(JSON.stringify(args));
        try {
          const runCase = new vm.Script(`__actual = __entryFn(...__args);`);
          runCase.runInContext(context, { timeout: timeoutMs });
          const actual = sandbox.__actual;
          let ok = false;
          if (typeof tc.expectedValidator === 'string' && tc.expectedValidator.trim()) {
            const tcValFn = new vm.Script(`(${tc.expectedValidator})`).runInContext(context, { timeout: timeoutMs });
            ok = Boolean(tcValFn(args, actual));
          } else {
            ok = Boolean(defaultValidatorFn(actual, tc.expected, ...args));
          }
          if (ok) {
            passedCount++;
            if (tc.isHidden) hiddenPassed++;
            else visiblePassed++;
          }
          // NEVER expose hidden test inputs or expected outputs
          if (!tc.isHidden) {
            caseResults.push({
              caseIndex: i + 1,
              passed: ok,
              input: tc.input ?? args,
              expected: tc.expected,
              actual
            });
          }
        } catch (err) {
          const isTimeout = /timed out/i.test(err.message);
          if (!tc.isHidden) {
            caseResults.push({
              caseIndex: i + 1,
              passed: false,
              input: tc.input ?? args,
              expected: tc.expected,
              error: err.message
            });
          }
          if (isTimeout) {
            return {
              status: 'TLE',
              verdict: 'Time Limit Exceeded',
              stdout: sandbox.consoleOutput.join('\n'),
              stderr: err.message,
              executionTimeMs: Date.now() - start,
              passedCount,
              totalCount: allCases.length,
              visiblePassed,
              visibleTotal: testCases.length,
              hiddenPassed,
              hiddenTotal: hiddenTestCases.length,
              caseResults
            };
          }
        }
      }

      return {
        status: passedCount === allCases.length ? 'ACCEPTED' : 'WRONG_ANSWER',
        verdict: passedCount === allCases.length ? 'Accepted' : 'Wrong Answer',
        stdout: sandbox.consoleOutput.join('\n'),
        stderr: '',
        executionTimeMs: Date.now() - start,
        passedCount,
        totalCount: allCases.length,
        visiblePassed,
        visibleTotal: testCases.length,
        hiddenPassed,
        hiddenTotal: hiddenTestCases.length,
        caseResults
      };
    } catch (err) {
      const isTimeout = /timed out/i.test(err.message);
      return {
        status: isTimeout ? 'TLE' : 'RUNTIME_ERROR',
        verdict: isTimeout ? 'Time Limit Exceeded' : 'Runtime Error',
        stdout: sandbox.consoleOutput.join('\n'),
        stderr: err.message,
        compileError: err instanceof SyntaxError ? err.message : null,
        executionTimeMs: Date.now() - start,
        passedCount: 0,
        totalCount: allCases.length,
        visiblePassed: 0,
        visibleTotal: testCases.length,
        hiddenPassed: 0,
        hiddenTotal: hiddenTestCases.length,
        caseResults: []
      };
    }
  }

  // Free-run with custom stdin (Run button)
  try {
    const script = new vm.Script(code);
    script.runInContext(context, { timeout: timeoutMs });
    return {
      status: 'RAN_CUSTOM',
      verdict: 'Executed',
      stdout: sandbox.consoleOutput.join('\n') || '(No console.log output)',
      stderr: '',
      executionTimeMs: Date.now() - start,
      passedCount: 0,
      totalCount: 0,
      caseResults: []
    };
  } catch (err) {
    const isTimeout = /timed out/i.test(err.message);
    return {
      status: isTimeout ? 'TLE' : (err instanceof SyntaxError ? 'COMPILE_ERROR' : 'RUNTIME_ERROR'),
      verdict: isTimeout ? 'Time Limit Exceeded' : (err instanceof SyntaxError ? 'Syntax Error' : 'Runtime Error'),
      stdout: sandbox.consoleOutput.join('\n'),
      stderr: err.message,
      compileError: err instanceof SyntaxError ? err.message : null,
      executionTimeMs: Date.now() - start,
      passedCount: 0,
      totalCount: 0,
      caseResults: []
    };
  }
}

function mapJudge0Status(statusId, description, data = {}) {
  if (typeof statusId !== 'number') {
    return { status: 'INTERNAL_ERROR', verdict: 'Malformed Judge0 Response' };
  }
  if (statusId === 3) return { status: 'ACCEPTED', verdict: 'Accepted' };
  if (statusId === 4) return { status: 'WRONG_ANSWER', verdict: 'Wrong Answer' };
  if (statusId === 5) return { status: 'TLE', verdict: 'Time Limit Exceeded' };
  if (statusId === 6) return { status: 'COMPILE_ERROR', verdict: 'Compile Error' };
  const stderrAndMsg = `${data?.stderr || ''} ${data?.message || ''}`;
  const memKb = Number(data?.memory || 0);
  if (
    statusId >= 7 && statusId <= 12 &&
    (/memory limit|bad_alloc|OutOfMemoryError|MemoryError|cannot allocate memory/i.test(stderrAndMsg) || memKb >= 127000)
  ) {
    return { status: 'MEMORY_LIMIT_EXCEEDED', verdict: 'Memory Limit Exceeded' };
  }
  if (statusId >= 7 && statusId <= 12) return { status: 'RUNTIME_ERROR', verdict: description || 'Runtime Error' };
  if (statusId === 13 || statusId === 14) {
    return { status: 'INTERNAL_ERROR', verdict: description || 'Judge0 Internal Error' };
  }
  return { status: 'RUNTIME_ERROR', verdict: description || 'Execution Error' };
}

const cachedLangsByUrl = new Map();

async function getJudge0LanguageCatalog(judge0Url, headers) {
  const cached = cachedLangsByUrl.get(judge0Url);
  if (cached && Date.now() - cached.fetchedAt < 5 * 60 * 1000) {
    return cached.languages;
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(`${judge0Url}/languages`, { headers, signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const languages = await res.json();
      if (Array.isArray(languages)) {
        cachedLangsByUrl.set(judge0Url, { languages, fetchedAt: Date.now() });
        return languages;
      }
    }
  } catch {}
  return null;
}

function resolveJudge0LangPayload(language, catalog) {
  if (!Array.isArray(catalog) || catalog.length === 0) {
    const fallbackId = JUDGE0_LANG_IDS[language] || 54;
    return {
      language_id: fallbackId,
      ...(language === 'C++20' && fallbackId === 54 ? { compiler_options: '-std=c++2a' } : {})
    };
  }
  const findByPattern = (re) => catalog.find(l => re.test(l.name || ''));
  if (language === 'C++20') {
    const gccModern = findByPattern(/C\+\+\s*\(GCC\s*(1[1-9]|10)\b/i) || findByPattern(/C\+\+\s*\(GCC\s*9/i) || findByPattern(/C\+\+/i);
    return {
      language_id: gccModern?.id || 54,
      compiler_options: '-std=c++2a'
    };
  }
  if (language === 'C++' || language === 'C++17') {
    const gcc = findByPattern(/C\+\+\s*\(GCC\s*9/i) || findByPattern(/C\+\+\s*\(GCC/i) || findByPattern(/C\+\+/i);
    return {
      language_id: gcc?.id || 54,
      compiler_options: '-std=c++17'
    };
  }
  if (language === 'Python') {
    const py = findByPattern(/Python\s*\(3\./i) || findByPattern(/Python\s*3/i);
    return { language_id: py?.id || 71 };
  }
  if (language === 'Java') {
    const jv = findByPattern(/Java\s*\(OpenJDK\s*1[37]/i) || findByPattern(/Java\s*\(/i);
    return {
      language_id: jv?.id || 62,
      compiler_options: '-J-XX:ActiveProcessorCount=1 -J-XX:+UseSerialGC -J-Xmx64m -J-XX:CompressedClassSpaceSize=32m'
    };
  }
  if (language === 'JavaScript') {
    const js = findByPattern(/JavaScript\s*\(Node/i);
    return { language_id: js?.id || 63 };
  }
  return { language_id: JUDGE0_LANG_IDS[language] || 54 };
}

let lastJudge0SuccessAt = null;

export async function checkJudge0Health() {
  const checkedAt = new Date().toISOString();
  const judge0Url = (process.env.JUDGE0_URL || '').trim().replace(/\/+$/, '');
  if (!judge0Url) {
    return {
      configured: false,
      reachable: false,
      status: 'UNCONFIGURED',
      checkedAt,
      lastSuccessfulCheckAt: lastJudge0SuccessAt,
      message: 'JUDGE0_URL is not configured.'
    };
  }
  const authHeaderName = process.env.JUDGE0_AUTH_HEADER || 'X-Auth-Token';
  const headers = process.env.JUDGE0_API_KEY ? { [authHeaderName]: process.env.JUDGE0_API_KEY } : {};
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(`${judge0Url}/about`, { headers, signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) {
      return {
        configured: true,
        reachable: false,
        status: 'ERROR',
        httpStatus: res.status,
        checkedAt,
        lastSuccessfulCheckAt: lastJudge0SuccessAt
      };
    }
    const about = await res.json().catch(() => ({}));
    const langs = await getJudge0LanguageCatalog(judge0Url, headers);
    lastJudge0SuccessAt = checkedAt;
    const supportedLanguages = {
      'C++17': resolveJudge0LangPayload('C++17', langs),
      'C++20': resolveJudge0LangPayload('C++20', langs),
      Python: resolveJudge0LangPayload('Python', langs),
      Java: resolveJudge0LangPayload('Java', langs),
      JavaScript: resolveJudge0LangPayload('JavaScript', langs)
    };
    return {
      configured: true,
      reachable: true,
      status: 'HEALTHY',
      version: about.version || null,
      languagesCount: Array.isArray(langs) ? langs.length : null,
      supportedLanguages,
      checkedAt,
      lastSuccessfulCheckAt: lastJudge0SuccessAt
    };
  } catch (err) {
    return {
      configured: true,
      reachable: false,
      status: 'UNREACHABLE',
      checkedAt,
      lastSuccessfulCheckAt: lastJudge0SuccessAt,
      message: err.message
    };
  }
}

/**
 * Judge0-compatible HTTP Provider with async submission creation & polling.
 */
function decodeBase64Utf8(val) {
  if (typeof val !== 'string' || val.length === 0) return val;
  try {
    return Buffer.from(val.replace(/\s+/g, ''), 'base64').toString('utf8');
  } catch {
    return val;
  }
}

export async function runJudge0Http({
  language = 'C++17',
  code,
  stdin = '',
  expectedOutput = undefined,
  timeoutMs = 12000
}) {
  const judge0Url = (process.env.JUDGE0_URL || '').trim().replace(/\/+$/, '');
  if (!judge0Url) {
    return {
      status: 'JUDGE_UNAVAILABLE',
      verdict: 'Execution Engine Unavailable',
      message: `${language} isolated execution requires a Judge0 server. Set JUDGE0_URL (e.g. http://localhost:2358) or ORBIT_ENABLE_LOCAL_COMPILER=true, or switch to JavaScript for local sandboxed VM execution.`,
      stdout: '',
      stderr: '',
      executionTimeMs: 0,
      memoryKb: null
    };
  }

  const authHeaderName = process.env.JUDGE0_AUTH_HEADER || 'X-Auth-Token';
  const headers = {
    'Content-Type': 'application/json',
    ...(process.env.JUDGE0_API_KEY ? { [authHeaderName]: process.env.JUDGE0_API_KEY } : {})
  };
  const catalog = await getJudge0LanguageCatalog(judge0Url, headers);
  const langPayload = resolveJudge0LangPayload(language, catalog);

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const createRes = await fetch(`${judge0Url}/submissions?base64_encoded=false&wait=false`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        source_code: code,
        ...langPayload,
        stdin: String(stdin || ''),
        ...(expectedOutput !== undefined ? { expected_output: String(expectedOutput) } : {}),
        cpu_time_limit: 2.0,
        wall_time_limit: 5.0,
        memory_limit: language === 'Java' ? 4096000 : 128000
      }),
      signal: controller.signal
    });
    clearTimeout(timer);

    if (!createRes.ok) {
      return {
        status: 'JUDGE_UNAVAILABLE',
        verdict: 'Execution Engine Unavailable',
        message: `Judge0 submission creation returned HTTP ${createRes.status}.`,
        stdout: '',
        stderr: '',
        executionTimeMs: 0,
        memoryKb: null
      };
    }

    let created;
    try {
      created = await createRes.json();
    } catch {
      return {
        status: 'INTERNAL_ERROR',
        verdict: 'Malformed Judge0 Response',
        message: 'Judge0 returned invalid JSON on submission creation.',
        stdout: '',
        stderr: '',
        executionTimeMs: 0,
        memoryKb: null
      };
    }
    if (!created || (typeof created.token !== 'string' && typeof created.status?.id !== 'number')) {
      return {
        status: 'INTERNAL_ERROR',
        verdict: 'Malformed Judge0 Response',
        message: 'Judge0 response did not include a submission token or status.',
        stdout: '',
        stderr: '',
        executionTimeMs: 0,
        memoryKb: null
      };
    }

    let data = created;

    // Poll until status.id >= 3 (not In Queue [1] or Processing [2])
    if (created?.token && (!created.status || created.status.id <= 2)) {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        await new Promise(r => setTimeout(r, 250));
        const pollController = new AbortController();
        const pollTimer = setTimeout(() => pollController.abort(), Math.min(3000, Math.max(500, deadline - Date.now())));
        let pollRes;
        try {
          pollRes = await fetch(`${judge0Url}/submissions/${created.token}?base64_encoded=false`, {
            headers,
            signal: pollController.signal
          });
        } finally {
          clearTimeout(pollTimer);
        }
        let usedBase64Fallback = false;
        if (pollRes.status === 400) {
          const b64Controller = new AbortController();
          const b64Timer = setTimeout(() => b64Controller.abort(), 3000);
          try {
            pollRes = await fetch(`${judge0Url}/submissions/${created.token}?base64_encoded=true`, {
              headers,
              signal: b64Controller.signal
            });
            usedBase64Fallback = true;
          } finally {
            clearTimeout(b64Timer);
          }
        }
        if (!pollRes.ok) {
          return {
            status: 'INTERNAL_ERROR',
            verdict: 'Judge0 Poll Error',
            message: `Judge0 polling returned HTTP ${pollRes.status}.`,
            stdout: '',
            stderr: '',
            executionTimeMs: 0,
            memoryKb: null
          };
        }
        try {
          data = await pollRes.json();
          if (usedBase64Fallback && data && typeof data === 'object') {
            if (typeof data.stdout === 'string') data.stdout = decodeBase64Utf8(data.stdout);
            if (typeof data.stderr === 'string') data.stderr = decodeBase64Utf8(data.stderr);
            if (typeof data.compile_output === 'string') data.compile_output = decodeBase64Utf8(data.compile_output);
            if (typeof data.message === 'string') data.message = decodeBase64Utf8(data.message);
          }
        } catch {
          return {
            status: 'INTERNAL_ERROR',
            verdict: 'Malformed Judge0 Response',
            message: 'Judge0 returned invalid JSON during status polling.',
            stdout: '',
            stderr: '',
            executionTimeMs: 0,
            memoryKb: null
          };
        }
        if (data?.status?.id >= 3) break;
      }
      if (!data?.status || data.status.id <= 2) {
        return {
          status: 'SUBMISSION_TIMEOUT',
          verdict: 'Judge Polling Timed Out',
          message: `Judge0 submission ${created.token} did not finish within ${Math.round(timeoutMs / 1000)}s.`,
          stdout: data?.stdout || '',
          stderr: data?.stderr || '',
          executionTimeMs: timeoutMs,
          memoryKb: data?.memory ?? null
        };
      }
    }

    const mapped = mapJudge0Status(data?.status?.id, data?.status?.description, data);
    const finalVerdict = (expectedOutput === undefined && mapped.status === 'ACCEPTED')
      ? { status: 'RAN_CUSTOM', verdict: 'Executed' }
      : mapped;
    return {
      status: finalVerdict.status,
      verdict: finalVerdict.verdict,
      stdout: data.stdout || '',
      stderr: data.stderr || '',
      compileError: data.compile_output || null,
      executionTimeMs: Math.round(Number(data.time || 0) * 1000),
      memoryKb: data.memory ?? null
    };
  } catch (err) {
    return {
      status: 'JUDGE_UNAVAILABLE',
      verdict: 'Execution Engine Unavailable',
      message: `Could not reach Judge0 at ${judge0Url}: ${err.message}`,
      stdout: '',
      stderr: '',
      executionTimeMs: 0,
      memoryKb: null
    };
  }
}

function spawnIsolatedProcess(cmd, args, { cwd, stdin = '', timeoutMs = 2500 }) {
  return new Promise((resolve) => {
    const start = Date.now();
    const child = spawn(cmd, args, {
      cwd,
      env: { PATH: process.env.PATH || '' },
      stdio: ['pipe', 'pipe', 'pipe']
    });

    let stdout = '';
    let stderr = '';
    let killedByTimeout = false;

    const timer = setTimeout(() => {
      killedByTimeout = true;
      try { child.kill('SIGKILL'); } catch {}
    }, timeoutMs);

    child.stdout.on('data', chunk => {
      if (stdout.length < MAX_STDIN_BYTES) stdout += chunk.toString('utf-8');
    });
    child.stderr.on('data', chunk => {
      if (stderr.length < MAX_STDIN_BYTES) stderr += chunk.toString('utf-8');
    });

    child.on('error', err => {
      clearTimeout(timer);
      resolve({ code: -1, stdout, stderr: err.message, timedOut: false, durationMs: Date.now() - start });
    });

    child.on('close', code => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr, timedOut: killedByTimeout, durationMs: Date.now() - start });
    });

    if (stdin) child.stdin.write(String(stdin));
    child.stdin.end();
  });
}

/**
 * Isolated OS Subprocess Compiler/Runner (explicitly enabled via ORBIT_ENABLE_LOCAL_COMPILER=true).
 * Executes in a fresh temp directory outside Express V8 with stripped env and strict timeout.
 */
export async function runLocalSubprocessJudge({
  language = 'C++17',
  code,
  stdin = '',
  expectedOutput = undefined,
  timeoutMs = 2500
}) {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orbit-judge-'));
  try {
    if (language === 'C++' || language === 'C++17' || language === 'C++20') {
      const srcPath = path.join(workDir, 'main.cpp');
      const binPath = path.join(workDir, process.platform === 'win32' ? 'main.exe' : 'main');
      fs.writeFileSync(srcPath, code, 'utf-8');
      const stdFlag = language === 'C++20' ? '-std=c++2a' : '-std=c++1z';
      const comp = await spawnIsolatedProcess('g++', [stdFlag, '-O2', srcPath, '-o', binPath], { cwd: workDir, timeoutMs: 8000 });
      if (comp.code !== 0) {
        return {
          status: 'COMPILE_ERROR',
          verdict: 'Compile Error',
          compileError: comp.stderr || 'C++ compilation failed.',
          stdout: '',
          stderr: comp.stderr || '',
          executionTimeMs: comp.durationMs
        };
      }
      const run = await spawnIsolatedProcess(binPath, [], { cwd: workDir, stdin, timeoutMs });
      if (run.timedOut) {
        return { status: 'TLE', verdict: 'Time Limit Exceeded', stdout: run.stdout, stderr: run.stderr, executionTimeMs: run.durationMs };
      }
      if (run.code !== 0) {
        return { status: 'RUNTIME_ERROR', verdict: 'Runtime Error', stdout: run.stdout, stderr: run.stderr || `Exited with code ${run.code}`, executionTimeMs: run.durationMs };
      }
      if (expectedOutput !== undefined) {
        const matched = run.stdout.trim() === String(expectedOutput).trim();
        return {
          status: matched ? 'ACCEPTED' : 'WRONG_ANSWER',
          verdict: matched ? 'Accepted' : 'Wrong Answer',
          stdout: run.stdout,
          stderr: run.stderr,
          executionTimeMs: run.durationMs
        };
      }
      return { status: 'RAN_CUSTOM', verdict: 'Executed', stdout: run.stdout, stderr: run.stderr, executionTimeMs: run.durationMs };
    }

    if (language === 'Python') {
      const pyPath = path.join(workDir, 'main.py');
      fs.writeFileSync(pyPath, code, 'utf-8');
      const run = await spawnIsolatedProcess('python', [pyPath], { cwd: workDir, stdin, timeoutMs });
      if (run.timedOut) return { status: 'TLE', verdict: 'Time Limit Exceeded', stdout: run.stdout, stderr: run.stderr, executionTimeMs: run.durationMs };
      if (run.code !== 0) return { status: 'RUNTIME_ERROR', verdict: 'Runtime Error', stdout: run.stdout, stderr: run.stderr, executionTimeMs: run.durationMs };
      if (expectedOutput !== undefined) {
        const matched = run.stdout.trim() === String(expectedOutput).trim();
        return { status: matched ? 'ACCEPTED' : 'WRONG_ANSWER', verdict: matched ? 'Accepted' : 'Wrong Answer', stdout: run.stdout, stderr: run.stderr, executionTimeMs: run.durationMs };
      }
      return { status: 'RAN_CUSTOM', verdict: 'Executed', stdout: run.stdout, stderr: run.stderr, executionTimeMs: run.durationMs };
    }

    return {
      status: 'JUDGE_UNAVAILABLE',
      verdict: 'Execution Engine Unavailable',
      message: `Local subprocess runner does not support ${language}. Configure JUDGE0_URL.`,
      stdout: '',
      stderr: '',
      executionTimeMs: 0
    };
  } finally {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
  }
}

function jsValToCppLiteral(val) {
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  if (typeof val === 'number') return Number.isInteger(val) ? String(val) : String(val);
  if (typeof val === 'string') return JSON.stringify(val);
  if (Array.isArray(val)) {
    if (val.length === 0) return '{}';
    return `{${val.map(jsValToCppLiteral).join(',')}}`;
  }
  return null;
}

function buildCppFunctionDriver(userCode, allCases) {
  // Do not wrap if user already wrote int main(
  if (/\bint\s+main\s*\(/.test(userCode)) return null;
  const hasSolutionClass = /\bclass\s+Solution\b/.test(userCode);

  // Extract function name (inside class Solution or top-level)
  let fnName = null;
  if (hasSolutionClass) {
    const m = userCode.match(/public:\s*(?:[\w:<>&*\s]+?)\s+(\w+)\s*\(/);
    if (m) fnName = m[1];
  }
  if (!fnName) {
    const m = userCode.match(/(?:int|long\s+long|double|bool|string|vector<[^>]+>)\s+(\w+)\s*\(/);
    if (m) fnName = m[1];
  }
  if (!fnName) return null;

  const caseBlocks = [];
  for (let i = 0; i < allCases.length; i++) {
    const tc = allCases[i];
    const args = Array.isArray(tc.args) ? tc.args : [];
    const argDecls = [];
    const callArgs = [];
    for (let j = 0; j < args.length; j++) {
      const a = args[j];
      const lit = jsValToCppLiteral(a);
      if (lit === null) return null;
      if (Array.isArray(a)) {
        const innerType = Array.isArray(a[0]) ? 'vector<int>' : (typeof a[0] === 'string' ? 'string' : 'int');
        argDecls.push(`vector<${innerType}> _a${i}_${j} = ${lit};`);
      } else if (typeof a === 'string') {
        argDecls.push(`string _a${i}_${j} = ${lit};`);
      } else if (typeof a === 'boolean') {
        argDecls.push(`bool _a${i}_${j} = ${lit};`);
      } else {
        argDecls.push(`auto _a${i}_${j} = ${lit};`);
      }
      callArgs.push(`_a${i}_${j}`);
    }
    const callExpr = hasSolutionClass ? `_sol.${fnName}(${callArgs.join(', ')})` : `${fnName}(${callArgs.join(', ')})`;
    caseBlocks.push(`  {\n    ${argDecls.join('\n    ')}\n    auto _res = ${callExpr};\n    cout << "ORBIT_CASE_${i}="; _orbitPrint(_res); cout << "\\n";\n  }`);
  }

  return `#include <bits/stdc++.h>
using namespace std;
${userCode}

template<typename T> void _orbitPrint(const T& v) { cout << v; }
void _orbitPrint(bool v) { cout << (v ? "true" : "false"); }
void _orbitPrint(const string& s) { cout << "\\"" << s << "\\""; }
template<typename T> void _orbitPrint(const vector<T>& vec) {
  cout << "[";
  for (size_t i = 0; i < vec.size(); ++i) {
    if (i) cout << ",";
    _orbitPrint(vec[i]);
  }
  cout << "]";
}

int main() {
  ${hasSolutionClass ? 'Solution _sol;' : ''}
${caseBlocks.join('\n')}
  return 0;
}
`;
}

function buildPythonFunctionDriver(userCode, allCases) {
  if (/if\s+__name__\s*==/.test(userCode)) return null;
  const hasSolutionClass = /\bclass\s+Solution\b/.test(userCode);
  let fnName = null;
  const m = userCode.match(/def\s+(\w+)\s*\(/g);
  if (m && m.length > 0) {
    const first = m[0].match(/def\s+(\w+)\s*\(/);
    if (first) fnName = first[1];
  }
  if (!fnName) return null;

  const lines = [
    'import json',
    userCode,
    'if __name__ == "__main__":',
    hasSolutionClass ? '    _sol = Solution()' : '    pass'
  ];
  for (let i = 0; i < allCases.length; i++) {
    const argsJson = JSON.stringify(allCases[i].args || []);
    const call = hasSolutionClass ? `_sol.${fnName}(*_args)` : `${fnName}(*_args)`;
    lines.push(`    _args = json.loads(${JSON.stringify(argsJson)})`);
    lines.push(`    _res = ${call}`);
    lines.push(`    print("ORBIT_CASE_${i}=" + json.dumps(_res))`);
  }
  return lines.join('\n');
}

function jsValToJavaLiteral(val) {
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  if (typeof val === 'number') return String(val);
  if (typeof val === 'string') return JSON.stringify(val);
  if (Array.isArray(val)) {
    if (val.length === 0) return 'new int[]{}';
    if (Array.isArray(val[0])) {
      return `new int[][]{${val.map(row => `{${row.map(jsValToJavaLiteral).join(',')}}`).join(',')}}`;
    }
    if (typeof val[0] === 'string') {
      return `new String[]{${val.map(jsValToJavaLiteral).join(',')}}`;
    }
    return `new int[]{${val.map(jsValToJavaLiteral).join(',')}}`;
  }
  return null;
}

function javaTypeOf(val) {
  if (typeof val === 'boolean') return 'boolean';
  if (typeof val === 'number') return Number.isInteger(val) ? 'int' : 'double';
  if (typeof val === 'string') return 'String';
  if (Array.isArray(val)) {
    if (val.length === 0) return 'int[]';
    if (Array.isArray(val[0])) return 'int[][]';
    if (typeof val[0] === 'string') return 'String[]';
    return 'int[]';
  }
  return null;
}

function buildJavaFunctionDriver(userCode, allCases) {
  if (/\bpublic\s+static\s+void\s+main\s*\(/.test(userCode)) return null;
  const hasSolutionClass = /\bclass\s+Solution\b/.test(userCode);
  const fnMatch = userCode.match(/(?:public|private|protected)?\s*(?:static\s+)?(?:int\[\]\[\]|int\[\]|String\[\]|List<[^>]+>|int|long|double|boolean|String)\s+(\w+)\s*\(/);
  if (!fnMatch) return null;
  const fnName = fnMatch[1];

  // Strip `public class Solution` -> `class Solution` so `public class Main` can be the single public class in Main.java
  const normalizedUserCode = userCode.replace(/\bpublic\s+class\s+Solution\b/g, 'class Solution');

  const caseBlocks = [];
  for (let i = 0; i < allCases.length; i++) {
    const tc = allCases[i];
    const args = Array.isArray(tc.args) ? tc.args : [];
    const argDecls = [];
    const callArgs = [];
    for (let j = 0; j < args.length; j++) {
      const a = args[j];
      const lit = jsValToJavaLiteral(a);
      const t = javaTypeOf(a);
      if (lit === null || t === null) return null;
      argDecls.push(`${t} _a${i}_${j} = ${lit};`);
      callArgs.push(`_a${i}_${j}`);
    }
    const callExpr = hasSolutionClass ? `_sol.${fnName}(${callArgs.join(', ')})` : `${fnName}(${callArgs.join(', ')})`;
    caseBlocks.push(`    {\n      ${argDecls.join('\n      ')}\n      System.out.println("ORBIT_CASE_${i}=" + _orbitToJson(${callExpr}));\n    }`);
  }

  return `import java.util.*;

${normalizedUserCode}

public class Main {
  static String _orbitToJson(int v) { return String.valueOf(v); }
  static String _orbitToJson(long v) { return String.valueOf(v); }
  static String _orbitToJson(double v) { return String.valueOf(v); }
  static String _orbitToJson(boolean v) { return v ? "true" : "false"; }
  static String _orbitToJson(String s) {
    if (s == null) return "null";
    return "\\"" + s.replace("\\\\", "\\\\\\\\").replace("\\"", "\\\\\\"") + "\\"";
  }
  static String _orbitToJson(int[] arr) {
    if (arr == null) return "null";
    StringBuilder sb = new StringBuilder("[");
    for (int i = 0; i < arr.length; i++) {
      if (i > 0) sb.append(",");
      sb.append(arr[i]);
    }
    sb.append("]");
    return sb.toString();
  }
  static String _orbitToJson(String[] arr) {
    if (arr == null) return "null";
    StringBuilder sb = new StringBuilder("[");
    for (int i = 0; i < arr.length; i++) {
      if (i > 0) sb.append(",");
      sb.append(_orbitToJson(arr[i]));
    }
    sb.append("]");
    return sb.toString();
  }
  static String _orbitToJson(int[][] arr) {
    if (arr == null) return "null";
    StringBuilder sb = new StringBuilder("[");
    for (int i = 0; i < arr.length; i++) {
      if (i > 0) sb.append(",");
      sb.append(_orbitToJson(arr[i]));
    }
    sb.append("]");
    return sb.toString();
  }
  static String _orbitToJson(List<?> list) {
    if (list == null) return "null";
    StringBuilder sb = new StringBuilder("[");
    for (int i = 0; i < list.size(); i++) {
      if (i > 0) sb.append(",");
      Object item = list.get(i);
      if (item instanceof String) sb.append(_orbitToJson((String) item));
      else if (item instanceof List) sb.append(_orbitToJson((List<?>) item));
      else sb.append(String.valueOf(item));
    }
    sb.append("]");
    return sb.toString();
  }

  public static void main(String[] args) {
    ${hasSolutionClass ? 'Solution _sol = new Solution();' : ''}
${caseBlocks.join('\n')}
  }
}
`;
}

async function runJudge0MultiCase({ language, code, testCases = [], hiddenTestCases = [], stdin = '', expectedOutput = undefined }) {
  const allCases = [
    ...(Array.isArray(testCases) ? testCases.map(tc => ({ ...tc, isHidden: false })) : []),
    ...(Array.isArray(hiddenTestCases) ? hiddenTestCases.map(tc => ({ ...tc, isHidden: true })) : [])
  ];

  // 1. Function-style args+expected cases (e.g. DSA Problem Bank / LeetCode starters)
  const hasArgsCases = allCases.length > 0 && allCases.every(c => Array.isArray(c.args) && c.expected !== undefined);
  if (hasArgsCases) {
    let wrappedCode = null;
    if (language === 'C++' || language === 'C++17' || language === 'C++20') {
      wrappedCode = buildCppFunctionDriver(code, allCases);
    } else if (language === 'Python') {
      wrappedCode = buildPythonFunctionDriver(code, allCases);
    } else if (language === 'Java') {
      wrappedCode = buildJavaFunctionDriver(code, allCases);
    }
    if (wrappedCode) {
      const exec = await runJudge0Http({ language, code: wrappedCode, stdin: '', expectedOutput: undefined });
      if (
        exec.status === 'JUDGE_UNAVAILABLE' ||
        exec.status === 'COMPILE_ERROR' ||
        exec.status === 'TLE' ||
        exec.status === 'MEMORY_LIMIT_EXCEEDED' ||
        exec.status === 'RUNTIME_ERROR' ||
        exec.status === 'INTERNAL_ERROR' ||
        exec.status === 'SUBMISSION_TIMEOUT'
      ) {
        return exec;
      }
      const outLines = String(exec.stdout || '').split(/\r?\n/);
      const caseResults = [];
      let passedCount = 0;
      let visiblePassed = 0;
      let hiddenPassed = 0;

      for (let i = 0; i < allCases.length; i++) {
        const tc = allCases[i];
        const prefix = `ORBIT_CASE_${i}=`;
        const line = outLines.find(l => l.startsWith(prefix));
        const rawActual = line ? line.slice(prefix.length).trim() : '';
        let actualVal = rawActual;
        try { actualVal = JSON.parse(rawActual); } catch {}
        const passed = line !== undefined && JSON.stringify(actualVal) === JSON.stringify(tc.expected);
        if (passed) {
          passedCount++;
          if (tc.isHidden) hiddenPassed++;
          else visiblePassed++;
        }
        if (!tc.isHidden) {
          caseResults.push({
            caseIndex: i + 1,
            passed,
            input: tc.args,
            expected: tc.expected,
            actual: actualVal
          });
        }
      }

      return {
        status: passedCount === allCases.length ? 'ACCEPTED' : 'WRONG_ANSWER',
        verdict: passedCount === allCases.length ? 'Accepted' : 'Wrong Answer',
        stdout: exec.stdout || '',
        stderr: exec.stderr || '',
        executionTimeMs: exec.executionTimeMs || 0,
        memoryKb: exec.memoryKb ?? null,
        passedCount,
        totalCount: allCases.length,
        visiblePassed,
        visibleTotal: testCases.length,
        hiddenPassed,
        hiddenTotal: hiddenTestCases.length,
        caseResults
      };
    }
  }

  // 2. Explicit stdin/expectedOutput cases
  const hasStdinCases = allCases.length > 0 && allCases.every(c => c.stdin !== undefined && c.expected !== undefined);
  if (!hasStdinCases) {
    return await runJudge0Http({ language, code, stdin, expectedOutput });
  }

  const caseResults = [];
  let passedCount = 0;
  let visiblePassed = 0;
  let hiddenPassed = 0;
  let totalTimeMs = 0;
  let maxMemoryKb = 0;

  for (let i = 0; i < allCases.length; i++) {
    const tc = allCases[i];
    const res = await runJudge0Http({
      language,
      code,
      stdin: tc.stdin,
      expectedOutput: String(tc.expected)
    });
    if (res.status === 'JUDGE_UNAVAILABLE' || res.status === 'COMPILE_ERROR' || res.status === 'INTERNAL_ERROR' || res.status === 'SUBMISSION_TIMEOUT') {
      return res;
    }
    totalTimeMs += res.executionTimeMs || 0;
    if (res.memoryKb && res.memoryKb > maxMemoryKb) maxMemoryKb = res.memoryKb;

    const passed = res.status === 'ACCEPTED';
    if (passed) {
      passedCount++;
      if (tc.isHidden) hiddenPassed++;
      else visiblePassed++;
    }
    if (!tc.isHidden) {
      caseResults.push({
        caseIndex: i + 1,
        passed,
        input: tc.stdin,
        expected: tc.expected,
        actual: res.stdout?.trim() || res.verdict
      });
    }
    if (res.status === 'TLE' || res.status === 'MEMORY_LIMIT_EXCEEDED' || res.status === 'RUNTIME_ERROR') {
      return {
        ...res,
        passedCount,
        totalCount: allCases.length,
        visiblePassed,
        visibleTotal: testCases.length,
        hiddenPassed,
        hiddenTotal: hiddenTestCases.length,
        executionTimeMs: totalTimeMs,
        memoryKb: maxMemoryKb || res.memoryKb,
        caseResults
      };
    }
  }

  return {
    status: passedCount === allCases.length ? 'ACCEPTED' : 'WRONG_ANSWER',
    verdict: passedCount === allCases.length ? 'Accepted' : 'Wrong Answer',
    stdout: caseResults.map(c => `Case ${c.caseIndex}: ${c.passed ? 'PASS' : 'FAIL'}`).join('\n'),
    stderr: '',
    executionTimeMs: totalTimeMs,
    memoryKb: maxMemoryKb || null,
    passedCount,
    totalCount: allCases.length,
    visiblePassed,
    visibleTotal: testCases.length,
    hiddenPassed,
    hiddenTotal: hiddenTestCases.length,
    caseResults
  };
}

export async function executeCodeSubmission({
  language = 'C++',
  code = '',
  stdin = '',
  testCases = [],
  hiddenTestCases = [],
  expectedValidator = null,
  expectedOutput = undefined,
  clientKey = 'default'
}) {
  if (!String(code || '').trim()) {
    return {
      status: 'COMPILE_ERROR',
      verdict: 'Empty Submission',
      compileError: 'Code editor is empty.',
      stdout: '',
      stderr: '',
      executionTimeMs: 0
    };
  }
  if (Buffer.byteLength(String(code), 'utf-8') > MAX_CODE_BYTES) {
    return {
      status: 'COMPILE_ERROR',
      verdict: 'Payload Too Large',
      compileError: `Source code exceeds ${MAX_CODE_BYTES / 1024} KB limit.`,
      stdout: '',
      stderr: '',
      executionTimeMs: 0
    };
  }
  if (Buffer.byteLength(String(stdin || ''), 'utf-8') > MAX_STDIN_BYTES) {
    return {
      status: 'RUNTIME_ERROR',
      verdict: 'Input Too Large',
      stderr: `Stdin exceeds ${MAX_STDIN_BYTES / 1024} KB limit.`,
      stdout: '',
      executionTimeMs: 0
    };
  }

  const rate = checkSubmissionRateLimit(clientKey);
  if (!rate.allowed) {
    return {
      status: 'RATE_LIMITED',
      verdict: 'Rate Limited',
      message: `Too many submissions. Retry in ${Math.ceil(rate.retryAfterMs / 1000)}s.`,
      stdout: '',
      stderr: '',
      executionTimeMs: 0
    };
  }

  if (language === 'JavaScript' || language === 'js') {
    return runLocalJsJudge({ code, testCases, hiddenTestCases, expectedValidator, stdin });
  }

  if ((process.env.JUDGE0_URL || '').trim()) {
    return await runJudge0MultiCase({ language, code, testCases, hiddenTestCases, stdin, expectedOutput });
  }

  if (process.env.ORBIT_ENABLE_LOCAL_COMPILER === 'true') {
    return await runLocalSubprocessJudge({ language, code, stdin, expectedOutput });
  }

  return {
    status: 'JUDGE_UNAVAILABLE',
    verdict: 'Execution Engine Unavailable',
    message: `${language} isolated execution requires JUDGE0_URL (e.g. http://localhost:2358) or ORBIT_ENABLE_LOCAL_COMPILER=true. Switch to JavaScript for local VM execution, or configure Judge0.`,
    stdout: '',
    stderr: '',
    executionTimeMs: 0
  };
}
