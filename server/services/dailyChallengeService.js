import vm from 'vm';
import { DSA_PROBLEM_BANK } from '../data/dsaProblemBank.js';
import { CS_CHALLENGE_BANK } from '../data/csCurriculum.js';
import {
  evaluateEvidenceRubric,
  getLearnedTopicKeys,
  getOrCreateTopicProgress,
  recordPrepWeaknessSignal,
  toLocalDateString
} from './learningEngineService.js';

function problemIsEligibleForScope(problem, learnedSet) {
  if (!learnedSet.has(problem.topicKey)) return false;
  const prereqs = problem.prerequisites || [];
  return prereqs.every(p => learnedSet.has(p));
}

/**
 * Generates or retrieves today's Daily Challenge for DSA (1 Easy + 2 Medium + 1 Conceptual)
 * or CS Fundamentals, STRICTLY gated by topics the user has already learned/completed.
 */
export function getOrGenerateDailyChallenge(db, {
  track = 'dsa',
  timezoneOffsetMinutes = null,
  forceRefresh = false,
  includeOptionalPreview = false
} = {}) {
  const validTrack = track === 'cs' ? 'cs' : 'dsa';
  const tz = Number.isFinite(Number(timezoneOffsetMinutes))
    ? Number(timezoneOffsetMinutes)
    : new Date().getTimezoneOffset();
  const todayLocal = toLocalDateString(new Date(), tz);
  const dayKey = `${validTrack}_${todayLocal}`;

  db.dailyChallenges = Array.isArray(db.dailyChallenges) ? db.dailyChallenges : [];

  const learnedKeys = getLearnedTopicKeys(db, validTrack);
  const learnedSet = new Set(learnedKeys);

  // If user has learned zero topics yet, strictly limit scope to Module 1 intro only with clear notice
  const isZeroProgressScope = learnedSet.size === 0;
  const effectiveScopeSet = isZeroProgressScope
    ? new Set([validTrack === 'dsa' ? 'dsa_complexity_foundations' : 'cs_os_processes_threads_cpu'])
    : learnedSet;

  const existing = db.dailyChallenges.find(c => c.dayKey === dayKey);
  if (existing && !forceRefresh) {
    // Re-hydrate problem definitions cleanly
    const bank = validTrack === 'dsa' ? DSA_PROBLEM_BANK : CS_CHALLENGE_BANK;
    const problems = (existing.problemIds || []).map(pid => bank.find(p => p.id === pid)).filter(Boolean);
    return {
      challenge: existing,
      problems,
      optionalPreviewProblems: includeOptionalPreview ? existing.optionalPreviewProblems || [] : []
    };
  }

  const attempts = db.challengeAttempts || [];
  const codeSubs = db.codeSubmissions || [];
  const solvedIds = new Set([
    ...attempts.filter(a => a.evaluationStatus === 'accepted').map(a => a.problemId),
    ...codeSubs.filter(s => s.status === 'ACCEPTED').map(s => s.problemId)
  ]);
  const failedIds = new Set([
    ...attempts.filter(a => a.evaluationStatus !== 'accepted').map(a => a.problemId),
    ...codeSubs.filter(s => s.status !== 'ACCEPTED' && s.status !== 'JUDGE_UNAVAILABLE').map(s => s.problemId)
  ]);
  const weakTopicSet = new Set(
    (db.topicProgress || []).filter(p =>
      p.status === 'Needs Practice' ||
      p.status === 'Revision Due' ||
      p.masteryState === 'Needs Revision' ||
      (p.weakConcepts || []).length > 0
    ).map(p => p.topicKey)
  );

  // Exclude recently assigned problems from dailyChallengeHistory & recent dailyChallenges
  db.dailyChallengeHistory = Array.isArray(db.dailyChallengeHistory) ? db.dailyChallengeHistory : [];
  const recentHistoryIds = new Set(
    db.dailyChallengeHistory
      .filter(h => h.track === validTrack && h.date !== todayLocal)
      .slice(0, 28)
      .map(h => h.problemId)
  );
  const yesterdayDates = new Set([
    ...recentHistoryIds,
    ...db.dailyChallenges
      .filter(c => c.track === validTrack && c.dayKey !== dayKey)
      .slice(0, 2)
      .flatMap(c => c.problemIds || [])
  ]);

  const scoreCandidate = (p) => {
    let score = 0;
    if (failedIds.has(p.id)) score += 35; // Revisit failed problems via spaced challenge!
    if (weakTopicSet.has(p.topicKey)) score += 20;
    if (!solvedIds.has(p.id)) score += 15;
    if (problemIsEligibleForScope(p, effectiveScopeSet)) score += 10;
    if (yesterdayDates.has(p.id)) score -= 25;
    return score;
  };

  let selected = [];
  let optionalPreviewProblems = [];
  let shortageNotice = null;

  if (validTrack === 'dsa') {
    const eligible = DSA_PROBLEM_BANK
      .filter(p => effectiveScopeSet.has(p.topicKey))
      .sort((a, b) => scoreCandidate(b) - scoreCandidate(a));

    const easyPool = eligible.filter(p => p.difficulty === 'Easy' && p.questionType === 'coding');
    const medCodingPool = eligible.filter(p => p.difficulty === 'Medium' && p.questionType === 'coding');
    const conceptualPool = eligible.filter(p => ['conceptual', 'counterexample', 'debugging', 'complexity_trap'].includes(p.questionType));

    const pickedIds = new Set();
    const pushUnique = (item) => {
      if (item && !pickedIds.has(item.id)) {
        pickedIds.add(item.id);
        selected.push(item);
        return true;
      }
      return false;
    };

    // Slot 1: 1 Easy coding problem
    pushUnique(easyPool[0]);

    // Slot 2 & 3: Up to 2 Medium coding problems (never substitute Hard conceptuals or unrelated modules)
    for (const m of medCodingPool) {
      if (selected.filter(x => x.difficulty === 'Medium' && x.questionType === 'coding').length >= 2) break;
      pushUnique(m);
    }

    // Slot 4: 1 Conceptual / Counterexample / Debugging / Complexity challenge
    for (const cp of conceptualPool) {
      if (pushUnique(cp)) break;
    }

    const easyFilled = selected.filter(x => x.difficulty === 'Easy' && x.questionType === 'coding').length;
    const medFilled = selected.filter(x => x.difficulty === 'Medium' && x.questionType === 'coding').length;
    const conFilled = selected.filter(x => ['conceptual', 'counterexample', 'debugging', 'complexity_trap'].includes(x.questionType)).length;
    const missingParts = [];
    if (easyFilled < 1) missingParts.push('1 Easy coding');
    if (medFilled < 2) missingParts.push(`${2 - medFilled} Medium coding`);
    if (conFilled < 1) missingParts.push('1 Conceptual/Debugging');
    if (missingParts.length > 0) {
      shortageNotice = `Unlocked topic pool shortage: missing ${missingParts.join(', ')} problem(s) to complete 1E + 2M + 1C without leaking unlearned modules or mismatched difficulties.`;
    }

    if (includeOptionalPreview) {
      optionalPreviewProblems = DSA_PROBLEM_BANK
        .filter(p => !effectiveScopeSet.has(p.topicKey))
        .slice(0, 2)
        .map(p => ({ ...p, isOptionalPreview: true }));
    }
  } else {
    // CS Daily Challenge: strictly within learned CS topics
    const eligibleCs = CS_CHALLENGE_BANK
      .filter(p => effectiveScopeSet.has(p.topicKey))
      .sort((a, b) => scoreCandidate(b) - scoreCandidate(a));

    selected = eligibleCs.slice(0, 4);
    if (selected.length < 4) {
      shortageNotice = `Unlocked CS pool shortage: ${selected.length}/4 question(s) unlocked without leaking unlearned subjects.`;
    }

    if (includeOptionalPreview) {
      optionalPreviewProblems = CS_CHALLENGE_BANK
        .filter(p => !effectiveScopeSet.has(p.topicKey))
        .slice(0, 2)
        .map(p => ({ ...p, isOptionalPreview: true }));
    }
  }

  const scopeStatus = isZeroProgressScope
    ? 'limited_intro_scope'
    : (selected.length < 4 ? 'limited_learned_scope' : 'full_learned_scope');

  const scopeNotice = isZeroProgressScope
    ? `Limited Scope: You have not completed any ${validTrack.toUpperCase()} topics yet, so today's challenge restricts strictly to Foundational Intro problems without pulling unintroduced topics.`
    : shortageNotice
      ? shortageNotice
      : `Strictly generated from your ${learnedKeys.length} completed ${validTrack.toUpperCase()} topic(s) (re-visiting weak concepts first).`;

  const challengeObj = {
    id: existing?.id || `chal_${dayKey}_${Date.now()}`,
    dayKey,
    track: validTrack,
    date: todayLocal,
    learnedTopicKeysAtGeneration: Array.from(effectiveScopeSet),
    scopeStatus,
    scopeNotice,
    shortageNotice,
    targetComposition: validTrack === 'dsa' ? { easyCoding: 1, mediumCoding: 2, conceptual: 1 } : { totalTarget: 4 },
    problemIds: selected.map(p => p.id),
    composition: validTrack === 'dsa' ? {
      easyCount: selected.filter(p => p.difficulty === 'Easy' && p.questionType === 'coding').length,
      mediumCount: selected.filter(p => p.difficulty === 'Medium' && p.questionType === 'coding').length,
      conceptualCount: selected.filter(p => ['conceptual', 'counterexample', 'debugging', 'complexity_trap'].includes(p.questionType)).length
    } : { totalCount: selected.length },
    optionalPreviewProblems,
    generatedAt: new Date().toISOString()
  };

  if (existing) {
    const idx = db.dailyChallenges.findIndex(c => c.id === existing.id);
    db.dailyChallenges[idx] = challengeObj;
  } else {
    db.dailyChallenges.unshift(challengeObj);
  }

  // Record assigned problems in dailyChallengeHistory for repeat avoidance
  for (const p of selected) {
    const alreadyLoggedToday = db.dailyChallengeHistory.some(
      h => h.date === todayLocal && h.track === validTrack && h.problemId === p.id
    );
    if (!alreadyLoggedToday) {
      db.dailyChallengeHistory.unshift({
        date: todayLocal,
        track: validTrack,
        problemId: p.id,
        topicKey: p.topicKey,
        assignedAt: new Date().toISOString()
      });
    }
  }
  db.dailyChallengeHistory = db.dailyChallengeHistory.slice(0, 200);

  return {
    challenge: challengeObj,
    problems: selected,
    optionalPreviewProblems: includeOptionalPreview ? optionalPreviewProblems : []
  };
}

function runIsolatedJsTests(userCode, jsTestCases = []) {
  if (!Array.isArray(jsTestCases) || jsTestCases.length === 0) return null;
  const sandbox = vm.createContext(Object.create(null), {
    codeGeneration: { strings: false, wasm: false }
  });
  try {
    vm.runInContext(`"use strict";\n${userCode}\n`, sandbox, { timeout: 120 });
  } catch (err) {
    return {
      executed: true,
      compileError: err.message,
      passedCount: 0,
      totalCount: jsTestCases.length,
      caseResults: []
    };
  }
  const hasSolve = vm.runInContext(`typeof solve === 'function'`, sandbox, { timeout: 50 });
  if (!hasSolve) {
    return {
      executed: true,
      compileError: 'Define `function solve(...)` in JavaScript mode so the local sandbox can run all test cases.',
      passedCount: 0,
      totalCount: jsTestCases.length,
      caseResults: []
    };
  }

  const caseResults = [];
  let passedCount = 0;
  for (const tc of jsTestCases) {
    try {
      sandbox.__argsJson = JSON.stringify(tc.args);
      const resultJson = vm.runInContext(
        `JSON.stringify(solve(...JSON.parse(__argsJson)))`,
        sandbox,
        { timeout: 120 }
      );
      const actual = resultJson === undefined ? undefined : JSON.parse(resultJson);
      let passed = false;
      if (typeof tc.expectedValidator === 'string' && tc.expectedValidator.trim()) {
        sandbox.__outJson = resultJson === undefined ? 'null' : resultJson;
        passed = Boolean(
          vm.runInContext(
            `(${tc.expectedValidator})(JSON.parse(__argsJson), JSON.parse(__outJson))`,
            sandbox,
            { timeout: 120 }
          )
        );
      } else {
        passed = resultJson === JSON.stringify(tc.expected);
      }
      if (passed) passedCount++;
      caseResults.push({ args: tc.args, expected: tc.expected, actual, passed });
    } catch (err) {
      caseResults.push({ args: tc.args, expected: tc.expected, actual: `Error: ${err.message}`, passed: false });
    }
  }

  return {
    executed: true,
    compileError: null,
    passedCount,
    totalCount: jsTestCases.length,
    caseResults
  };
}

export function submitDailyChallengeAttempt(db, {
  challengeId = null,
  problemId,
  track = 'dsa',
  answerOrCode = '',
  language = 'C++',
  elapsedSeconds = 0,
  hintsUsed = 0,
  timezoneOffsetMinutes = null
}) {
  const bank = track === 'cs' ? CS_CHALLENGE_BANK : DSA_PROBLEM_BANK;
  const problem = bank.find(p => p.id === problemId);
  if (!problem) throw new Error(`Challenge problem not found: ${problemId}`);

  const codeText = String(answerOrCode || '').trim();
  const isConceptual = track === 'cs' || ['conceptual', 'counterexample', 'debugging', 'complexity_trap'].includes(problem.questionType);

  let evaluationStatus = 'incorrect';
  let executionMode = 'RUBRIC_AND_COMPLEXITY_AUDIT';
  let executionDisclosure = '';
  let testSummary = null;
  let score = 0;
  let matchedConcepts = [];
  const missingConcepts = [];
  let matchedCriteria = [];
  let missingCriteria = [];
  let keywordSpamDetected = false;
  let feedback = '';

  if (codeText.length < 10) {
    evaluationStatus = 'incorrect';
    score = 0;
    feedback = 'Submission is empty or too short to evaluate. Write your code or complete technical reasoning first.';
  } else if (!isConceptual && language.toLowerCase() === 'javascript' && Array.isArray(problem.jsTestCases) && problem.jsTestCases.length > 0) {
    executionMode = 'LOCAL_JS_SANDBOX';
    testSummary = runIsolatedJsTests(codeText, problem.jsTestCases);
    if (testSummary?.compileError) {
      evaluationStatus = 'incorrect';
      score = 15;
      feedback = `JavaScript Sandbox Evaluation failed cleanly: ${testSummary.compileError}`;
      executionDisclosure = 'Executed inside local isolated Node VM (120ms timeout).';
    } else if (testSummary) {
      const ratio = testSummary.passedCount / Math.max(1, testSummary.totalCount);
      score = Math.round(ratio * 100);
      evaluationStatus = testSummary.passedCount === testSummary.totalCount ? 'accepted' : 'incorrect';
      feedback = evaluationStatus === 'accepted'
        ? `Accepted! Passed ${testSummary.passedCount}/${testSummary.totalCount} automated JavaScript test cases.`
        : `Failed ${testSummary.totalCount - testSummary.passedCount}/${testSummary.totalCount} test cases. Check boundary inputs and re-submit.`;
      executionDisclosure = 'Executed locally in isolated JavaScript VM against structured input/output test cases.';
    }
  } else {
    // Transparent Word-Boundary & Criteria Rubric Evaluation (no compiler faking, rejects keyword-stuffing)
    executionMode = 'TRANSPARENT_RUBRIC_AUDIT';
    executionDisclosure = isConceptual
      ? 'Evaluated via rule-based conceptual reasoning & criteria rubric (not a free-form semantic LLM grader).'
      : `Live ${language} compiler execution is not running in this local runtime; evaluated structurally via rule-based invariant & complexity rubric without faking compiler execution.`;

    const rubric = evaluateEvidenceRubric(codeText, {
      expectedConcepts: problem.importantConcepts || problem.expectedKeywords || problem.expectedConcepts || [],
      evaluationCriteria: problem.evaluationCriteria || [],
      isCodeNonJs: !isConceptual,
      minWordsConceptual: 12,
      passingScore: 65
    });

    score = rubric.score;
    matchedConcepts = rubric.matchedConcepts;
    missingConcepts.push(...rubric.missingConcepts);
    matchedCriteria = rubric.matchedCriteria;
    missingCriteria = rubric.missingCriteria;
    keywordSpamDetected = rubric.keywordSpamDetected;
    evaluationStatus = rubric.passed ? 'accepted' : 'incorrect';

    if (keywordSpamDetected) {
      feedback = `Needs Causal Explanation (${score}%): Isolated keywords detected without explaining the underlying invariant or why/how it behaves on inputs.`;
    } else if (evaluationStatus === 'accepted') {
      feedback = `Verified Strong Attempt (${score}% concept & criteria alignment). Compare your reasoning with the model explanation and complexity target.`;
    } else {
      const gaps = [...missingCriteria, ...missingConcepts].slice(0, 3).join(', ');
      feedback = `Needs Improvement (${score}% alignment). Missing or under-explained rubric points: ${gaps || 'core invariant justification'}.`;
    }
  }

  const attempt = {
    id: `att_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    challengeId,
    problemId: problem.id,
    topicKey: problem.topicKey,
    track,
    category: problem.category || null,
    difficulty: problem.difficulty,
    interviewLevel: problem.interviewLevel,
    questionType: problem.questionType,
    submittedCodeOrAnswer: codeText,
    language,
    elapsedSeconds: Number(elapsedSeconds || 0),
    hintsUsed: Number(hintsUsed || 0),
    evaluationStatus,
    executionMode,
    executionDisclosure,
    testSummary,
    score,
    matchedConcepts,
    missingConcepts,
    matchedCriteria,
    missingCriteria,
    keywordSpamDetected,
    feedback,
    submittedAt: new Date().toISOString()
  };

  db.challengeAttempts = Array.isArray(db.challengeAttempts) ? db.challengeAttempts : [];
  db.challengeAttempts.unshift(attempt);

  // Sync directly with Shared Learning Engine
  const prog = getOrCreateTopicProgress(db, problem.topicKey);
  prog.challengeAttempts = (prog.challengeAttempts || 0) + 1;
  if (evaluationStatus === 'accepted') {
    prog.challengeSolved = (prog.challengeSolved || 0) + 1;
    prog.practiceCompletedCount = (prog.practiceCompletedCount || 0) + 1;
  } else {
    prog.challengeIncorrect = (prog.challengeIncorrect || 0) + 1;
    const weakList = [...missingConcepts, ...missingCriteria].slice(0, 3);
    if (prog.challengeIncorrect >= 2 || isConceptual) {
      recordPrepWeaknessSignal(db, {
        topicKey: problem.topicKey,
        weakConcepts: weakList.length ? weakList : [problem.subtopic || problem.title],
        timezoneOffsetMinutes,
        delayDays: 1,
        triggerReason: `Reinforcement scheduled after challenge struggle on ${problem.title}`
      });
    } else {
      recordPrepWeaknessSignal(db, {
        topicKey: problem.topicKey,
        weakConcepts: weakList.length ? weakList : [problem.subtopic || problem.title],
        timezoneOffsetMinutes,
        delayDays: 2,
        triggerReason: `Weakness recorded from challenge attempt on ${problem.title}`
      });
    }
  }
  prog.updatedAt = attempt.submittedAt;

  return {
    attempt,
    problemSolutionUnlocked: evaluationStatus === 'accepted' ? {
      optimalApproach: problem.optimalApproach || problem.solutionExplanation,
      expectedReasoning: problem.expectedReasoning || null,
      modelAnswer: problem.modelAnswer || null,
      commonIncorrectReasoning: problem.commonIncorrectReasoning || [],
      evaluationCriteria: problem.evaluationCriteria || [],
      followUpQuestion: problem.followUpQuestion || null,
      timeComplexity: problem.timeComplexity,
      spaceComplexity: problem.spaceComplexity,
      referenceSolutionCpp: problem.referenceSolutionCpp || problem.solutionExplanation
    } : null
  };
}
