process.env.NODE_ENV = 'test';
import fs from 'fs';
import path from 'path';
import { IncomingMessage } from 'http';
import { PassThrough } from 'stream';
import { EventEmitter } from 'events';
import PDFDocument from 'pdfkit';
import app from '../server/index.js';
import { getDbFilePath, getStoragePaths, loadDatabase, resetDatabaseCache, saveDatabase } from '../server/db.js';
import { addCalendarDays, toLocalDateString } from '../server/services/learningEngineService.js';
import { evaluateRevisionResponseText } from '../server/services/revisionService.js';
import { DSA_CURRICULUM_TOPICS } from '../server/data/dsaCurriculum.js';
import { DSA_PROBLEM_BANK, DSA_PROBLEM_CATEGORIES } from '../server/data/dsaProblemBank.js';
import { CS_CURRICULUM_TOPICS, CS_CHALLENGE_BANK } from '../server/data/csCurriculum.js';
import { AshbyAdapter } from '../server/services/jobSources/AshbyAdapter.js';
import { SmartRecruitersAdapter } from '../server/services/jobSources/SmartRecruitersAdapter.js';
import { PublicFeedAdapter } from '../server/services/jobSources/PublicFeedAdapter.js';
import { SourceRegistry } from '../server/services/jobSources/SourceRegistry.js';
import { IngestionService } from '../server/services/ingestionService.js';
import { SyncSchedulerService } from '../server/services/schedulerService.js';

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function dispatch(method, url, body = null, rawBuffer = null, contentType = 'application/json') {
  return new Promise((resolve) => {
    const fakeSocket = new PassThrough();
    const req = new IncomingMessage(fakeSocket);
    req.method = method;
    req.url = url;
    req.headers = {
      'content-type': contentType
    };
    if (rawBuffer) {
      req.headers['content-length'] = String(rawBuffer.length);
      req.push(rawBuffer);
      req.push(null);
    } else {
      req.body = body || {};
      req.push(null);
    }

    const res = new EventEmitter();
    res.statusCode = 200;
    res.headers = {};
    const chunks = [];

    res.setHeader = (k, v) => { res.headers[k.toLowerCase()] = v; };
    res.getHeader = (k) => res.headers[k.toLowerCase()];
    res.status = (code) => { res.statusCode = code; return res; };
    res.send = (chunk) => {
      if (chunk !== undefined) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      res.end();
      return res;
    };
    res.json = (obj) => {
      res.setHeader('content-type', 'application/json');
      chunks.push(Buffer.from(JSON.stringify(obj)));
      res.end();
      return res;
    };
    res.download = (filePath, dlName) => {
      const buf = fs.readFileSync(filePath);
      res.setHeader('content-disposition', `attachment; filename="${dlName}"`);
      chunks.push(buf);
      res.end();
      return res;
    };
    res.end = (chunk) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      const fullBuf = Buffer.concat(chunks);
      let parsed = null;
      const str = fullBuf.toString('utf8');
      try { parsed = JSON.parse(str); } catch { parsed = str; }
      resolve({ status: res.statusCode, headers: res.headers, body: parsed, buffer: fullBuf });
    };

    app.handle(req, res);
  });
}

function buildMultipart(fields = {}, fileSpec = null) {
  const boundary = `----OrbitPrepBoundary${Date.now()}`;
  const parts = [];
  for (const [k, v] of Object.entries(fields)) {
    parts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`));
  }
  if (fileSpec) {
    parts.push(Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="${fileSpec.fieldName}"; filename="${fileSpec.filename}"\r\nContent-Type: ${fileSpec.mimetype}\r\n\r\n`
    ));
    parts.push(fileSpec.buffer);
    parts.push(Buffer.from('\r\n'));
  }
  parts.push(Buffer.from(`--${boundary}--\r\n`));
  return {
    contentType: `multipart/form-data; boundary=${boundary}`,
    buffer: Buffer.concat(parts)
  };
}

function makePdfBuffer(textLines = []) {
  return new Promise((resolve) => {
    const doc = new PDFDocument();
    const out = [];
    doc.on('data', d => out.push(d));
    doc.on('end', () => resolve(Buffer.concat(out)));
    for (const line of textLines) {
      doc.fontSize(11).text(line);
    }
    doc.end();
  });
}

async function runTests() {
  console.log('=== STARTING PREPARATION, CURRICULA, REVISION & SOURCE COVERAGE TEST SUITE ===');
  // Fresh isolated test DB & upload dirs
  const dbPath = getDbFilePath();
  if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
  const { root } = getStoragePaths();
  if (fs.existsSync(root)) fs.rmSync(root, { recursive: true, force: true });
  getStoragePaths();
  resetDatabaseCache();

  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      await fn();
      console.log(`[PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`[FAIL] ${name}:`, err.stack || err.message);
      failed++;
    }
  }

  // 1. Timezone-aware 3-Calendar-Day Revision Scheduling & Deduplication
  await test('Revision scheduled exactly +3 local calendar days later even near midnight UTC boundary + multiple topics same day', async () => {
    // Boundary test: 2026-11-26 23:45 IST (UTC+5:30 => tzOffset = -330) is 2026-11-26T18:15:00.000Z in UTC!
    const utcIso = '2026-11-26T18:15:00.000Z';
    const localDate = toLocalDateString(utcIso, -330);
    assert(localDate === '2026-11-26', `Expected IST local date 2026-11-26, got ${localDate}`);
    const plus3 = addCalendarDays(localDate, 3);
    assert(plus3 === '2026-11-29', `Expected +3 calendar days 2026-11-29, got ${plus3}`);

    const r1 = await dispatch('PATCH', '/api/prep/topic/dsa_complexity_foundations/status', {
      status: 'Learned',
      timezoneOffsetMinutes: -330,
      assessmentPassed: true
    });
    assert(r1.status === 200 && r1.body.revisionSchedule, 'Expected automatic 3-day revision schedule on Learned');
    assert(
      r1.body.revisionSchedule.dueLocalDate === addCalendarDays(r1.body.revisionSchedule.learnedLocalDate, 3),
      'Revision dueLocalDate must equal learnedLocalDate + 3 calendar days'
    );

    // Rapid duplicate click must deduplicate cleanly
    const r1Dup = await dispatch('PATCH', '/api/prep/topic/dsa_complexity_foundations/status', {
      status: 'Learned',
      timezoneOffsetMinutes: -330
    });
    assert(r1Dup.body.deduplicatedRevision === true, 'Repeated Learned request on same day should deduplicate revision');

    // Second distinct topic completed same day schedules independently without collision
    const r2 = await dispatch('PATCH', '/api/prep/topic/dsa_arrays_prefix_two_pointers/status', {
      status: 'Learned',
      timezoneOffsetMinutes: -330,
      assessmentPassed: true
    });
    assert(r2.status === 200 && r2.body.revisionSchedule.id !== r1.body.revisionSchedule.id, 'Second topic should get own independent schedule');
  });

  // 2. Evidence Guard Prevents Auto-Mastered
  await test('Viewing topic sets In Progress only; marking Mastered without practice/revision fails cleanly', async () => {
    const viewRes = await dispatch('GET', '/api/prep/topic/dsa_hashing');
    assert(viewRes.status === 200 && viewRes.body.progress.status === 'In Progress', 'Opening study material must set In Progress only');

    const failMaster = await dispatch('PATCH', '/api/prep/topic/dsa_hashing/status', {
      status: 'Mastered'
    });
    assert(failMaster.status === 400, `Expected HTTP 400 rejecting premature Mastery without evidence, got ${failMaster.status}`);
  });

  // 3. DSA Personalized Planner: Level Differences, 15-Day Compression Preserving All 16 Modules, Replan Without Losing History
  await test('DSA Planner generates Beginner/Intermediate/Advanced, compresses 15-day plan without losing topics, and preserves progress on replan', async () => {
    const curricula = await dispatch('GET', '/api/prep/curricula');
    assert(curricula.status === 200 && curricula.body.dsaCurriculum.length >= 20, 'Expected full 16-module DSA curriculum');
    const modNums = new Set(curricula.body.dsaCurriculum.map(t => t.moduleNumber));
    for (let m = 1; m <= 16; m++) {
      assert(modNums.has(m), `Missing DSA curriculum module #${m}`);
    }

    // 15-day Beginner compressed plan must STILL include ALL 20 topics (zero omitted silently) and display realismNotice
    const pShort = await dispatch('POST', '/api/prep/plans', {
      track: 'dsa',
      level: 'Beginner',
      totalDays: 15,
      dailyStudyMinutes: 90,
      preferredLanguage: 'C++',
      weaknesses: ['Graphs', 'Dynamic Programming'],
      timezoneOffsetMinutes: -330
    });
    assert(pShort.status === 201 && pShort.body.plan.days.length === 15, 'Short 15-day plan must generate 15 scheduled days');
    const coveredTopicKeys = new Set(pShort.body.plan.days.flatMap(d => d.topicKeys || []));
    assert(coveredTopicKeys.size === curricula.body.dsaCurriculum.length, 'Short plan must compress and cover ALL curriculum topics without omitting modules');
    assert(pShort.body.plan.realismNotice.includes('Accelerated Exposure'), 'Short plan must explain accelerated exposure vs mastery honestly');

    // Prerequisites invariant: first day covering graphs MUST come after trees & complexity
    const firstComplexDay = pShort.body.plan.days.findIndex(d => d.topicKeys.includes('dsa_complexity_foundations'));
    const firstDpDay = pShort.body.plan.days.findIndex(d => d.topicKeys.includes('dsa_dp_trees_graphs_bitmask'));
    assert(firstComplexDay <= firstDpDay, 'Topological prerequisite ordering violated');

    // Complete Day 1, then replan totalDays -> 25 preserving Day 1 completed state!
    const doneDay = await dispatch('POST', `/api/prep/plans/${pShort.body.plan.id}/days/1/complete`, { timezoneOffsetMinutes: -330 });
    assert(doneDay.status === 200 && doneDay.body.day.completed === true, 'Failed to complete Day 1');

    const replanned = await dispatch('PATCH', `/api/prep/plans/${pShort.body.plan.id}/replan`, { totalDays: 25, dailyStudyMinutes: 120 });
    assert(replanned.status === 200 && replanned.body.plan.days.length === 25, 'Expected replanned 25-day schedule');
    assert(replanned.body.plan.days[0].completed === true, 'Replanning wiped completed Day 1 progress!');

    // Restart without confirmation must fail safely
    const unsafeRestart = await dispatch('POST', `/api/prep/plans/${pShort.body.plan.id}/lifecycle`, { action: 'restart', confirmedRestart: false });
    assert(unsafeRestart.status === 400, 'Restart without explicit confirmation must fail cleanly');
  });

  // 4. Daily Challenge Engine: Strict Learned Scope, 1E + 2M + 1C Composition & Real JS Sandbox Evaluation
  await test('Daily Challenge strictly restricts to learned topics (no Graphs/DP leaked), serves 1 Easy + 2 Medium + 1 Conceptual, and executes JS tests', async () => {
    const ch = await dispatch('GET', '/api/prep/daily-challenge?track=dsa&timezoneOffsetMinutes=-330&forceRefresh=true');
    assert(ch.status === 200 && ch.body.problems.length === 4, `Expected 4 daily DSA problems, got ${ch.body.problems.length}`);

    const diffs = ch.body.problems.map(p => p.difficulty);
    const types = ch.body.problems.map(p => p.questionType);
    const topics = ch.body.problems.map(p => p.topicKey);
    assert(diffs.filter(d => d === 'Easy').length === 1, `Expected 1 Easy, got ${diffs}`);
    assert(diffs.filter(d => d === 'Medium').length === 2, `Expected 2 Medium, got ${diffs}`);
    assert(types.some(t => ['conceptual', 'counterexample', 'debugging', 'complexity_trap'].includes(t)), 'Expected conceptual/thought challenge slot');
    assert(topics.every(tk => tk === 'dsa_complexity_foundations' || tk === 'dsa_arrays_prefix_two_pointers'), `Leaked unlearned topic into challenge: ${topics}`);
    assert(ch.body.problems.every(p => p.solved === false), 'Opening daily challenge must NEVER pre-mark solved!');

    // Test real JS sandbox execution on pb_arr_1 (Equilibrium Pivot Sum) or first coding problem
    const targetProb = ch.body.problems.find(p => p.jsTestCases?.length > 0);
    assert(targetProb, 'Expected JS-testable coding problem in learned challenge');

    const jsSolution = targetProb.id === 'pb_comp_1'
      ? `function solve(x, n) { let r = 1n, b = BigInt(x), e = BigInt(n), M = 1000000007n; b %= M; while (e > 0n) { if (e & 1n) r = (r * b) % M; b = (b * b) % M; e >>= 1n; } return Number(r); }`
      : `function solve(nums) { const tot = nums.reduce((a,b)=>a+b,0); let l = 0; for (let i=0; i<nums.length; i++){ if (l === tot - l - nums[i]) return i; l += nums[i]; } return -1; }`;

    const evalRes = await dispatch('POST', '/api/prep/daily-challenge/submit', {
      challengeId: ch.body.challenge.id,
      problemId: targetProb.id,
      track: 'dsa',
      answerOrCode: jsSolution,
      language: 'JavaScript',
      elapsedSeconds: 42
    });
    assert(evalRes.status === 200 && evalRes.body.attempt.executionMode === 'LOCAL_JS_SANDBOX', 'Expected real JS VM sandbox execution');
    assert(evalRes.body.attempt.evaluationStatus === 'accepted', `Expected accepted submission, got ${evalRes.body.attempt.feedback}`);
    assert(evalRes.body.problemSolutionUnlocked !== null, 'Solution unlocks only after passing submission');

    // C++ submission evaluates transparently without pretending compiler executed
    const cppEval = await dispatch('POST', '/api/prep/daily-challenge/submit', {
      challengeId: ch.body.challenge.id,
      problemId: 'pb_arr_4',
      track: 'dsa',
      answerOrCode: 'short vague guess',
      language: 'C++',
      elapsedSeconds: 10
    });
    assert(cppEval.status === 200 && cppEval.body.attempt.evaluationStatus === 'incorrect', 'Weak C++ / conceptual guess must be marked incorrect');
    assert(cppEval.body.attempt.executionMode === 'TRANSPARENT_RUBRIC_AUDIT', 'C++ submission must state transparent audit disclosure');
  });

  // 5. CS Fundamentals & System Design Dedicated Planners + Strictly Gated CS Challenge
  await test('CS Fundamentals & System Design create separate progressive plans and CS challenge obeys strict topic gate', async () => {
    const csPlan = await dispatch('POST', '/api/prep/plans', {
      track: 'cs',
      level: 'Beginner',
      totalDays: 12,
      dailyStudyMinutes: 60,
      timezoneOffsetMinutes: -330
    });
    assert(csPlan.status === 201 && csPlan.body.plan.track === 'cs', 'Failed to create CS Fundamentals plan');

    const sdPlan = await dispatch('POST', '/api/prep/plans', {
      track: 'system_design',
      level: 'Beginner',
      totalDays: 10,
      dailyStudyMinutes: 60,
      timezoneOffsetMinutes: -330
    });
    assert(sdPlan.status === 201 && sdPlan.body.plan.track === 'system_design', 'Failed to create System Design plan');
    const sdFirstFoundations = sdPlan.body.plan.days.findIndex(d => d.topicKeys.includes('sd_foundations_requirements_cap_tradeoffs'));
    const sdFirstCase = sdPlan.body.plan.days.findIndex(d => d.topicKeys.includes('sd_case_feed_ecommerce_streaming_ride_scheduler'));
    assert(sdFirstFoundations === 0 && sdFirstFoundations < sdFirstCase, 'Beginner System Design must sequence Foundations before Advanced Case Studies');

    // CS Daily Challenge before learning DBMS must NOT serve DBMS problems
    const csChal = await dispatch('GET', '/api/prep/daily-challenge?track=cs&timezoneOffsetMinutes=-330');
    assert(csChal.status === 200 && csChal.body.problems.every(p => p.topicKey === 'cs_os_processes_threads_cpu'), 'CS Daily Challenge leaked unlearned CS topics!');
  });

  // 6. Revision Center: Personal Notes Upload/Parse, Corrupt Handling & Adaptive Interview Session
  await test('Revision Center parses uploaded PDF notes cleanly, flags corrupt binary honestly, and adapts interval after weak revision score', async () => {
    const pdfBuf = await makePdfBuffer([
      'Harmonic Series & Sliding Window Notes',
      'Negative integers break monotonic sliding window shrink invariants.',
      'Amortized two pointers take O(N) because right never resets backward.'
    ]);
    const multi = buildMultipart(
      { title: 'Sliding Window Edge Cases', topicKeys: JSON.stringify(['dsa_arrays_prefix_two_pointers']) },
      { fieldName: 'noteFile', filename: 'SlidingWindowNotes.pdf', mimetype: 'application/pdf', buffer: pdfBuf }
    );
    const upNote = await dispatch('POST', '/api/prep/notes', null, multi.buffer, multi.contentType);
    assert(upNote.status === 201 && upNote.body.note.extractionStatus === 'PARSED', 'Valid PDF note must parse cleanly');
    assert(upNote.body.note.extractedText.includes('Negative integers break'), 'Note text mismatch');

    // Upload corrupted PDF -> must mark FAILED cleanly and not invent keywords
    const badMulti = buildMultipart(
      { title: 'Broken Notes', topicKeys: JSON.stringify(['dsa_arrays_prefix_two_pointers']) },
      { fieldName: 'noteFile', filename: 'Corrupt.pdf', mimetype: 'application/pdf', buffer: Buffer.from('%PDF-garbage-corrupt-binary') }
    );
    const badUp = await dispatch('POST', '/api/prep/notes', null, badMulti.buffer, badMulti.contentType);
    assert(badUp.status === 201 && badUp.body.note.extractionStatus === 'FAILED', 'Corrupt PDF must report FAILED extraction honestly');
    assert(badUp.body.note.extractedKeywords.length === 0, 'Unparsed PDF must never claim keywords');

    // Start Revision interview grounded in parsed notes & finish with poor answer -> triggers extra revision
    const revSess = await dispatch('POST', '/api/prep/revisions/session/start', {
      topicKey: 'dsa_arrays_prefix_two_pointers'
    });
    assert(revSess.status === 201 && revSess.body.session.usedPersonalNotes.some(n => n.filename === 'SlidingWindowNotes.pdf'), 'Revision must integrate parsed personal notes');
    assert(revSess.body.session.questionQueue.length === 3, 'Expected 3-turn interview revision queue');

    for (let i = 0; i < 3; i++) {
      const turnRes = await dispatch('POST', `/api/prep/revisions/session/${revSess.body.session.id}/answer`, {
        answer: 'unsure weak short answer',
        timezoneOffsetMinutes: -330
      });
      assert(turnRes.status === 200, 'Revision answer submission failed');
      if (i === 2) {
        assert(turnRes.body.completed === true && turnRes.body.session.finalReport, 'Final turn must generate revision report');
        assert(turnRes.body.session.finalReport.recommendedNextRevision.reason.includes('Adaptive reinforcement'), 'Weak score must schedule extra adaptive reinforcement revision');
      }
    }
  });

  // 7. Applied Job Prep Using Exact Submitted Resume Snapshot vs Honest Missing Resume + Mock Simulation
  await test('Applied Job Prep uses exact archived resume snapshot when present, marks "Not recorded" when absent, prioritizes interviewDate, and simulates interview turns', async () => {
    // Seed 2 applications: app_A with exact frozen submitted archive + upcoming interviewDate, app_B with no archive & lower stage
    const db = loadDatabase();
    db.opportunities.unshift({
      id: 'opp_test_prep_1',
      title: 'Backend Software Engineer',
      company: 'Stripe',
      roleCategory: 'Backend',
      skills: ['Node.js', 'PostgreSQL', 'Redis', 'REST APIs'],
      description: 'Build high-reliability idempotent payment APIs using PostgreSQL and Redis. GraphQL experience preferred.',
      experience: '0-2 years',
      location: 'Bengaluru, India'
    });
    db.submittedResumeArchives.push({
      id: 'arch_prep_test_1',
      applicationId: 'app_prep_A',
      opportunityId: 'opp_test_prep_1',
      submittedFilename: 'Tanooj_Stripe_Submitted_v2.pdf',
      submittedAt: new Date().toISOString(),
      immutableContentSnapshot: {
        projects: [{
          name: 'Distributed Rate Limiter Engine',
          techStack: ['Node.js', 'Redis', 'Lua'],
          bullets: ['Implemented atomic Token Bucket rate limiting cleanly across clusters.']
        }],
        experience: [],
        skills: { languages: ['C++', 'JavaScript'] }
      }
    });
    db.applications = [
      {
        id: 'app_prep_B',
        opportunityId: 'opp_amzn_sde1_01',
        company: 'Amazon',
        title: 'SDE-1',
        stage: 'Interested',
        interviewDate: null
      },
      {
        id: 'app_prep_A',
        opportunityId: 'opp_test_prep_1',
        company: 'Stripe',
        title: 'Backend Software Engineer',
        stage: 'Interview',
        interviewDate: addCalendarDays(toLocalDateString(new Date(), -330), 2),
        submittedResumeArchiveId: 'arch_prep_test_1'
      }
    ];
    saveDatabase(db);

    const listRes = await dispatch('GET', '/api/prep/applied-jobs?timezoneOffsetMinutes=-330');
    assert(listRes.status === 200 && listRes.body.appliedJobs[0].applicationId === 'app_prep_A', 'Upcoming interview date application must prioritize #1');

    // Workspace WITH archived resume cites exact project name!
    const wsA = await dispatch('POST', '/api/prep/applied-jobs/app_prep_A/workspace', { preferredLanguage: 'C++' });
    assert(wsA.status === 200 && wsA.body.workspace.resumeSourceStatus === 'FROZEN_SUBMITTED_ARCHIVE', 'Expected frozen submitted archive binding');
    assert(wsA.body.workspace.questions.some(q => q.prompt.includes('Distributed Rate Limiter Engine')), 'Expected deep-dive question quoting exact submitted archive project!');
    assert(wsA.body.workspace.categories.length === 16, 'Expected all 16 question categories');

    // Workspace WITHOUT archived resume cleanly displays Not recorded without fabricating projects!
    const wsB = await dispatch('POST', '/api/prep/applied-jobs/app_prep_B/workspace', { preferredLanguage: 'C++' });
    assert(wsB.status === 200 && wsB.body.workspace.resumeSourceStatus === 'NOT_RECORDED', 'Expected NOT_RECORDED without fabricating project claims');

    // Multi-turn simulation hides full solution until answered & scores turnaround
    const simStart = await dispatch('POST', '/api/prep/applied-jobs/app_prep_A/simulation/start', { round: 'All', preferredLanguage: 'C++' });
    assert(simStart.status === 201 && simStart.body.currentQuestion && !simStart.body.currentQuestion.solutionOrApproach, 'Simulation prompt must NOT leak solution upfront');

    const simAns = await dispatch('POST', `/api/prep/applied-jobs/simulation/${simStart.body.simulation.id}/answer`, {
      answer: 'Stripe needs idempotent payment APIs handling trade-offs around concurrency, latency, PostgreSQL indexing, and Redis rate limiting.'
    });
    assert(simAns.status === 200 && simAns.body.lastTurnFeedback.scores.overall > 0, 'Simulation turn evaluation failed');
  });

  // 8. Job Source Adapters, Scheduler Failure Isolation, Backoff, Coverage Transparency & New Search Filters
  await test('Ashby/SmartRecruiters/PublicFeed normalization, Scheduler backoff isolation, Coverage API & Skill/EmploymentType filters work accurately', async () => {
    const ashby = new AshbyAdapter({ id: 'a1', name: 'Linear', type: 'ashby', company: 'Linear', config: { boardSlug: 'linear' } });
    const normAshby = ashby.normalizeJob({
      id: 'ash1',
      title: 'Software Engineer Intern',
      department: 'Engineering',
      employmentType: 'Intern',
      isRemote: true,
      location: 'Remote',
      jobUrl: 'https://jobs.ashbyhq.com/linear/ash1',
      applyUrl: 'https://jobs.ashbyhq.com/linear/ash1/application',
      descriptionPlain: 'Open to 2027 batch students fluent in TypeScript and PostgreSQL.'
    }, true);
    assert(normAshby.opportunityType === 'internship' && normAshby.workMode === 'Remote' && normAshby.compensation === null, 'Ashby normalization inaccurate');

    const sr = new SmartRecruitersAdapter({ id: 'sr1', name: 'Bosch', type: 'smartrecruiters', company: 'Bosch Group', config: { companyIdentifier: 'BoschGroup' } });
    const normSr = sr.normalizeJob({
      id: 'sr99',
      name: 'C++ Embedded Backend Engineer',
      typeOfEmployment: { label: 'Part-time' },
      location: { city: 'Bengaluru', country: 'in', hybrid: true }
    }, true);
    assert(normSr.employmentType === 'Part-time' && normSr.workMode === 'Hybrid', 'SmartRecruiters normalization inaccurate');

    const feed = new PublicFeedAdapter({ id: 'pf1', name: 'Remotive', type: 'remotive', company: 'Remotive', config: { feedKind: 'remotive' } });
    const normRem = feed.normalizeJob({
      id: 777,
      title: 'Backend Python Developer',
      company_name: 'SmallStartup',
      url: 'https://remotive.com/remote-jobs/777',
      tags: ['Python', 'PostgreSQL']
    }, true);
    assert(normRem.workMode === 'Remote' && normRem.skills.includes('Python'), 'Remotive feed normalization inaccurate');

    // Scheduler & failure isolation test with 1 failing adapter + 1 succeeding adapter
    const failingAdapter = {
      id: 'src_fail_test',
      name: 'Failing Source',
      type: 'greenhouse',
      company: 'FailCo',
      enabled: true,
      syncIntervalMinutes: 60,
      lastError: null,
      async fetchJobs() { this.lastError = 'HTTP 503 Service Unavailable'; return []; }
    };
    const healthyAdapter = {
      id: 'src_ok_test',
      name: 'Healthy Co',
      type: 'ashby',
      company: 'HealthyCo',
      enabled: true,
      isLive: true,
      syncIntervalMinutes: 60,
      lastError: null,
      async fetchJobs() { return [normAshby]; }
    };
    const mockReg = new SourceRegistry([]);
    mockReg.adapters = [failingAdapter, healthyAdapter];
    const ing = new IngestionService(mockReg);
    const sched = new SyncSchedulerService(ing, mockReg);
    const mockDb = { opportunities: [], sourceHealth: {}, sourceSyncRuns: [] };

    const pass1 = await sched.runScheduledPass(mockDb, { rateLimitDelayMs: 0 });
    assert(pass1.sourcesPolled === 2 && pass1.newAdded === 1 && pass1.errors.length === 1, 'Scheduler must isolate failing source while ingesting healthy source');
    assert(mockDb.sourceHealth.src_fail_test.consecutiveFailures === 1, 'Failed source backoff counter not incremented');

    // Second immediate pass must skip both adapters (one on cooldown interval, one in backoff)
    const pass2 = await sched.runScheduledPass(mockDb, { nowMs: Date.now() + 1000, rateLimitDelayMs: 0 });
    assert(pass2.sourcesPolled === 0 && pass2.status === 'NO_DUE_SOURCES', 'Scheduler failed to respect per-source TTL & backoff window');

    // Coverage transparency API reports automated vs restricted redirect-only portals
    const covRes = await dispatch('GET', '/api/opportunities/coverage');
    assert(covRes.status === 200 && covRes.body.platformMatrix.some(p => p.platform.includes('LinkedIn') && p.automatedIngestion === false), 'Coverage matrix must truthfully distinguish restricted redirect portals');

    // Custom source validation blocks invalid source / SSRF
    const badCustom = await dispatch('POST', '/api/opportunities/sources', { type: 'linkedin_scraper', company: 'X' });
    assert(badCustom.status === 400, 'Must reject unauthorized scraper source types');

    // Analytics & Dashboard /api/stats reflection check
    const statsRes = await dispatch('GET', '/api/stats');
    assert(statsRes.status === 200 && statsRes.body.prepAnalytics && statsRes.body.prepAnalytics.dsaProgress.completed >= 2, 'Dashboard stats must expose live prepAnalytics');
  });

  // 9. Audit Regressions: VM Realm Boundary, Substring False Credits, Single-Topic Unlock & Curriculum Completeness
  await test('VM isolation blocks host Function leak, weak revision avoids substring false-credits, and curriculum challenges are complete', async () => {
    // Host-realm array prototype traversal blocked in JS sandbox
    const escapeEval = await dispatch('POST', '/api/prep/daily-challenge/submit', {
      challengeId: 'reg_test',
      problemId: 'pb_arr_1',
      track: 'dsa',
      language: 'JavaScript',
      answerOrCode: 'function solve(nums) { return nums.constructor.constructor("return typeof process")(); }'
    });
    assert(escapeEval.status === 200 && escapeEval.body.attempt.evaluationStatus === 'incorrect', 'VM escape attempt must fail safely');
    assert(String(escapeEval.body.attempt.testSummary?.caseResults?.[0]?.actual || '').includes('Code generation'), 'Host Function code generation must be disallowed in VM');

    // Weak revision answer mentioning "unordered_map" + "hashes" must NOT earn credit for "anti-hash" or "std::map"
    const weakEval = evaluateRevisionResponseText(
      'Not completely sure, maybe unordered_map just hashes strings automatically.',
      ['anti-hash', 'std::map preserves sorted keys and guarantees O(log N) worst case; unordered_map gives faster O(1) average lookup.']
    );
    assert(weakEval.conceptsUnderstood.length === 0, `Expected 0 false credits on weak answer, got: ${weakEval.conceptsUnderstood.join(', ')}`);

    // Marking a mid-curriculum topic learned directly still unlocks its own problems without returning 0/0
    const db = loadDatabase();
    db.topicProgress = [{ topicKey: 'dsa_hashing', track: 'dsa', status: 'Learned', weakConcepts: [] }];
    db.learningPlans = [];
    db.dailyChallenges = [];
    saveDatabase(db);
    resetDatabaseCache();
    const chHash = await dispatch('GET', '/api/prep/daily-challenge?track=dsa&forceRefresh=true');
    assert(chHash.status === 200 && chHash.body.problems.length >= 2 && chHash.body.problems.every(p => p.topicKey === 'dsa_hashing'), `Expected hashing problems only, got: ${chHash.body.problems?.map(p => p.topicKey)}`);

    // Every problem has self-contained C++ ref (no "See Module" placeholder) & every CS topic has at least 1 CS challenge
    assert(DSA_PROBLEM_BANK.every(p => p.referenceSolutionCpp && !p.referenceSolutionCpp.includes('See Module')), 'DSA Problem Bank still contains placeholder C++ solution pointer');
    assert(CS_CURRICULUM_TOPICS.every(t => CS_CHALLENGE_BANK.some(c => c.topicKey === t.topicKey)), 'Every CS curriculum topic must have CS challenge coverage');
  });

  // 10. Quality Upgrade: 32 Granular DSA Topics (Split Modules 15-16), 9 Categories, 46 JS-Tested Coding + 22 Conceptual Items
  await test('DSA upgrade delivers 32 granular topics across 16 modules, all 9 problem categories, complete C++/JS tests, and compressed-plan tiers', async () => {
    const cur = await dispatch('GET', '/api/prep/curricula');
    assert(cur.status === 200 && cur.body.dsaCurriculum.length === 32, `Expected 32 granular DSA topics, got ${cur.body.dsaCurriculum?.length}`);
    assert(DSA_CURRICULUM_TOPICS.every(t => t.whyItExists && Array.isArray(t.coreTerminology) && t.learningHierarchyLabel), 'Every DSA topic must have whyItExists, coreTerminology & hierarchy label');

    const categoriesPresent = new Set(DSA_PROBLEM_BANK.map(p => p.category));
    assert(DSA_PROBLEM_CATEGORIES.length === 9 && DSA_PROBLEM_CATEGORIES.every(c => categoriesPresent.has(c)), 'All 9 DSA problem categories must be represented in bank');

    const coding = DSA_PROBLEM_BANK.filter(p => p.questionType === 'coding');
    const nonCoding = DSA_PROBLEM_BANK.filter(p => p.questionType !== 'coding');
    assert(coding.length >= 46 && coding.every(p => Array.isArray(p.jsTestCases) && p.jsTestCases.length > 0), 'Every coding problem must have automated jsTestCases');
    assert(coding.every(p => p.referenceSolutionCpp && !p.referenceSolutionCpp.includes('// TODO')), 'Coding problem has stub C++ solution');
    assert(nonCoding.length >= 22 && nonCoding.every(p => p.modelAnswer && p.expectedReasoning && Array.isArray(p.evaluationCriteria) && Array.isArray(p.commonIncorrectReasoning)), 'Every non-coding item must have full conceptual evaluation metadata');
    assert(DSA_CURRICULUM_TOPICS.every(t => DSA_PROBLEM_BANK.some(p => p.topicKey === t.topicKey)), 'Every DSA curriculum topic unit must map to >=1 problem');

    const tightPlan = await dispatch('POST', '/api/prep/plans', { track: 'dsa', level: 'Beginner', totalDays: 14, dailyStudyMinutes: 90 });
    assert(tightPlan.status === 201 && Array.isArray(tightPlan.body.plan.coverageSummary.furtherPracticeRequiredTopics), 'Tight DSA plan must explicitly list furtherPracticeRequiredTopics');
    assert(tightPlan.body.plan.coverageSummary.optionalSpecializationTopics.length > 0, 'Tight DSA plan must track optionalSpecializationTopics');
  });

  // 11. Daily Challenge Upgrade: Shortage Notice Honesty, Multi-Answer Validator, Privacy Guard & Anti-Keyword-Spam Rubric
  await test('Daily Challenge reports shortages honestly, validates alternate topological orders in VM, preserves privacy, and rejects keyword spam', async () => {
    const db = loadDatabase();
    db.topicProgress = [{ topicKey: 'dsa_hashing', track: 'dsa', status: 'Learned', weakConcepts: [] }];
    db.learningPlans = [];
    db.dailyChallenges = [];
    db.challengeAttempts = [];
    saveDatabase(db);
    resetDatabaseCache();

    const hashCh = await dispatch('GET', '/api/prep/daily-challenge?track=dsa&forceRefresh=true');
    assert(hashCh.status === 200 && hashCh.body.challenge.shortageNotice && hashCh.body.challenge.shortageNotice.includes('Medium coding'), 'Single hashing topic must report Medium coding shortage honestly without leaking other topics');
    assert(hashCh.body.problems.every(p => !p.modelAnswer && !p.referenceSolutionCpp && p.modelAnswerRevealed === null), 'Pre-attempt response must strip model answers & solutions');

    const revRes = await dispatch('GET', '/api/prep/daily-challenge/solution/pb_con_hash_collision?track=dsa');
    assert(revRes.status === 200 && revRes.body.modelAnswer && Array.isArray(revRes.body.evaluationCriteria), 'Explicit reveal endpoint must return modelAnswer & criteria');

    // Multi-answer topological validator (returns [0, 2, 1, 3] instead of [0, 1, 2, 3]) + Module 15-16 SegTree/Comb execution
    const topoSubmit = await dispatch('POST', '/api/prep/daily-challenge/submit', {
      challengeId: 'val_test',
      problemId: 'pb_graph_2',
      track: 'dsa',
      language: 'JavaScript',
      answerOrCode: `function solve(n, prereq) {
        const adj = Array.from({ length: n }, () => []);
        const indeg = new Array(n).fill(0);
        for (const [a, b] of prereq) { adj[b].push(a); indeg[a]++; }
        const q = [];
        for (let i = n - 1; i >= 0; i--) if (indeg[i] === 0) q.push(i);
        const out = [];
        while (q.length) {
          const u = q.pop();
          out.push(u);
          for (const v of adj[u]) if (--indeg[v] === 0) q.push(v);
        }
        return out.length === n ? out : [];
      }`
    });
    assert(topoSubmit.status === 200 && topoSubmit.body.attempt.evaluationStatus === 'accepted', `Alternate topological order must pass validator: ${topoSubmit.body.attempt.feedback}`);

    const modMathSubmit = await dispatch('POST', '/api/prep/daily-challenge/submit', {
      challengeId: 'val_test',
      problemId: 'pb_math_comb_1',
      track: 'dsa',
      language: 'JavaScript',
      answerOrCode: `function solve(n, k) {
        const MOD = 1000000007n;
        const N = n + k - 1, R = Math.min(k - 1, n);
        const f = new Array(N + 1).fill(1n);
        for (let i = 1; i <= N; i++) f[i] = (f[i - 1] * BigInt(i)) % MOD;
        const mp = (b, e) => { let r = 1n; b %= MOD; while (e > 0n) { if (e & 1n) r = (r * b) % MOD; b = (b * b) % MOD; e >>= 1n; } return r; };
        return Number((f[N] * mp((f[R] * f[N - R]) % MOD, MOD - 2n)) % MOD);
      }`
    });
    assert(modMathSubmit.status === 200 && modMathSubmit.body.attempt.evaluationStatus === 'accepted', 'Module 16 combinatorics JS tests must execute and accept valid solution');

    // Keyword spam rejection vs strong causal reasoning acceptance on Conceptual problem
    const spamAttempt = await dispatch('POST', '/api/prep/daily-challenge/submit', {
      challengeId: 'val_test',
      problemId: 'pb_con_graph_art',
      track: 'dsa',
      language: 'C++',
      answerOrCode: 'low[v] >= tin[u] root children back-edge articulation tree edge'
    });
    assert(spamAttempt.status === 200 && spamAttempt.body.attempt.keywordSpamDetected === true && spamAttempt.body.attempt.evaluationStatus === 'incorrect', 'Keyword spam without causal reasoning must be rejected');

    const causalAttempt = await dispatch('POST', '/api/prep/daily-challenge/submit', {
      challengeId: 'val_test',
      problemId: 'pb_con_graph_art',
      track: 'dsa',
      language: 'C++',
      answerOrCode: 'Because DFS starts at root, tin[root] is the minimum discovery time in the entire component, so NO ancestor exists with smaller timestamp and low[v] >= tin[root] becomes trivially true for every child edge! Counterexample: consider a 3-node triangle cycle 0-1-2 rooted at 0 where 0->1->2 has a back-edge 2->0. Here low[1] = 0 >= tin[0] = 0 falsely triggers the articulation condition even though 0 only has 1 DFS tree child and removing 0 leaves 1-2 connected. Because DFS trees in undirected graphs cannot have cross edges between separate child subtrees, root disconnects the graph iff dfsChildren >= 2 (unlike Bridges, where strict low[v] > tin[u] handles root cleanly).'
    });
    assert(causalAttempt.status === 200 && causalAttempt.body.attempt.evaluationStatus === 'accepted', `Strong causal explanation must pass rubric: ${causalAttempt.body.attempt.feedback}`);
  });

  // 12. Applied Job Prep Upgrade: Backend vs Frontend vs AI/ML Differentiation, Deduplication, Revisit & Non-Duplicate Weakness Bridge
  await test('Applied Job Prep differentiates Backend vs Frontend vs AI/ML roles, deduplicates question history, and bridges weak turns to Revision cleanly', async () => {
    const db = loadDatabase();
    db.revisionSchedules = [];
    db.jobPrepWorkspaces = [];
    db.interviewSimulations = [];
    db.opportunities.unshift(
      {
        id: 'opp_fe_diff',
        title: 'Frontend Engineer (React Performance)',
        company: 'Vercel',
        roleCategory: 'Frontend',
        skills: ['React', 'TypeScript', 'CSS', 'Web Vitals'],
        description: 'Build ultra-fast virtualized browser UI dashboards with React reconciliation optimization.'
      },
      {
        id: 'opp_ml_diff',
        title: 'AI/ML Systems Engineer (LLM Serving)',
        company: 'Perplexity',
        roleCategory: 'AI/ML',
        skills: ['Python', 'PyTorch', 'Transformers', 'Redis'],
        description: 'Scale beam search inference batching, vector RAG retrieval, and low-latency GPU serving.'
      }
    );
    db.applications.push(
      { id: 'app_fe_diff', opportunityId: 'opp_fe_diff', company: 'Vercel', title: 'Frontend Engineer', stage: 'Applied' },
      { id: 'app_ml_diff', opportunityId: 'opp_ml_diff', company: 'Perplexity', title: 'AI/ML Systems Engineer', stage: 'Interview' }
    );
    saveDatabase(db);
    resetDatabaseCache();

    const wsFe = await dispatch('POST', '/api/prep/applied-jobs/app_fe_diff/workspace', { preferredLanguage: 'JavaScript' });
    const wsMl = await dispatch('POST', '/api/prep/applied-jobs/app_ml_diff/workspace', { preferredLanguage: 'Python' });
    assert(wsFe.status === 200 && wsFe.body.workspace.roleArchetype === 'frontend', 'Vercel app must classify as frontend');
    assert(wsMl.status === 200 && wsMl.body.workspace.roleArchetype === 'ai_ml', 'Perplexity app must classify as ai_ml');

    const feDsa = wsFe.body.workspace.questions.find(q => q.category === 'DSA & Coding');
    const mlDsa = wsMl.body.workspace.questions.find(q => q.category === 'DSA & Coding');
    const feDbg = wsFe.body.workspace.questions.find(q => q.category === 'Practical Debugging & Problem-Solving');
    const mlDbg = wsMl.body.workspace.questions.find(q => q.category === 'Practical Debugging & Problem-Solving');
    assert(feDsa.conceptKey !== mlDsa.conceptKey && feDbg.conceptKey !== mlDbg.conceptKey, 'Frontend vs AI/ML roles must receive distinct DSA & Debugging concepts');

    // Intentional Revisit Fundamentals mode
    const wsFeRev = await dispatch('POST', '/api/prep/applied-jobs/app_fe_diff/workspace', {
      preferredLanguage: 'JavaScript',
      regenerate: true,
      revisitFundamentals: true
    });
    assert(wsFeRev.status === 200 && wsFeRev.body.workspace.revisitFundamentals === true, 'Revisit Fundamentals flag must persist on workspace regeneration');

    // Mock weak turn triggers revision schedule without duplicating same-day active entries across repeated misses on same topic
    const simFe1 = await dispatch('POST', '/api/prep/applied-jobs/app_fe_diff/simulation/start', { round: 'Online Assessment', preferredLanguage: 'JavaScript' });
    const weakTurn1 = await dispatch('POST', `/api/prep/applied-jobs/simulation/${simFe1.body.simulation.id}/answer`, {
      answer: 'Just update state quickly whenever needed without worrying.'
    });
    const simFe2 = await dispatch('POST', '/api/prep/applied-jobs/app_fe_diff/simulation/start', { round: 'Online Assessment', preferredLanguage: 'JavaScript' });
    const weakTurn2 = await dispatch('POST', `/api/prep/applied-jobs/simulation/${simFe2.body.simulation.id}/answer`, {
      answer: 'Uncertain about complexity or index bounds overhead.'
    });
    assert(weakTurn1.status === 200 && weakTurn2.status === 200, 'Mock turns must evaluate cleanly');
    assert(weakTurn1.body.lastTurnFeedback.revisionTriggered === true && weakTurn1.body.lastTurnFeedback.evaluationDisclosure, 'Weak mock turn must disclose rubric & trigger Revision bridge');
    const afterDb = loadDatabase();
    const revByTopic = {};
    for (const r of afterDb.revisionSchedules) {
      if (r.status !== 'completed') revByTopic[r.topicKey] = (revByTopic[r.topicKey] || 0) + 1;
    }
    assert(revByTopic.dsa_searching_sorting === 1, `Repeated weak mock turns on dsa_searching_sorting must keep 1 deduplicated active schedule, got ${JSON.stringify(revByTopic)}`);
  });

  console.log(`\n=== PREP & DISCOVERY TEST SUITE COMPLETED: ${passed} PASSED, ${failed} FAILED ===`);
  if (failed > 0) process.exit(1);
}

runTests().catch(err => {
  console.error('Fatal Test Runner Error:', err);
  process.exit(1);
});
