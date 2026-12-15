import { DSA_CURRICULUM_TOPICS } from '../data/dsaCurriculum.js';
import { CS_CURRICULUM_TOPICS } from '../data/csCurriculum.js';
import { SYSTEM_DESIGN_CURRICULUM_TOPICS } from '../data/systemDesignCurriculum.js';
import { TOPIC_RESOURCES } from '../data/topicResources.js';
import { LEETCODE_PROBLEM_CATALOG } from '../data/leetcodeProblemCatalog.js';
import { DSA_PROBLEM_BANK } from '../data/dsaProblemBank.js';
import { CS_EXERCISE_CATALOG } from '../data/csExerciseCatalog.js';
import { SD_EXERCISE_CATALOG } from '../data/sdExerciseCatalog.js';
import { executeCodeSubmission, getJudgeCapabilities } from './judgeService.js';
import {
  computeTopicMastery,
  evaluateEvidenceRubric,
  getOrCreateTopicProgress,
  getTopicMetadata,
  transitionTopicStatus
} from './learningEngineService.js';

function findProblemById(problemId) {
  const fromCatalog = LEETCODE_PROBLEM_CATALOG.find(p => p.id === problemId);
  if (fromCatalog) return { ...fromCatalog, source: 'leetcode_catalog' };
  const fromBank = DSA_PROBLEM_BANK.find(p => p.id === problemId);
  if (fromBank) return { ...fromBank, source: 'dsa_bank' };
  return null;
}

/**
 * Builds the 13-section structured learning experience payload for any topic across DSA, CS, or System Design.
 */
export function getTopicLearningData(db, topicKey) {
  const meta = getTopicMetadata(topicKey);
  if (!meta) return null;

  // Viewing a topic promotes Not Started -> In Progress safely
  const { progress } = transitionTopicStatus(db, topicKey, 'In Progress');
  const mastery = computeTopicMastery(db, topicKey);
  const resources = TOPIC_RESOURCES[topicKey] || meta.references || [];

  const submissions = (db.codeSubmissions || []).filter(s => s.topicKey === topicKey);
  const acceptedProblemIds = new Set(
    [
      ...submissions.filter(s => s.status === 'ACCEPTED').map(s => s.problemId),
      ...(db.challengeAttempts || []).filter(a => a.evaluationStatus === 'accepted').map(a => a.problemId)
    ]
  );

  let stagedProblems = [];
  let csExercises = [];
  let sdExercises = [];

  if (meta.track === 'dsa') {
    const catalog = LEETCODE_PROBLEM_CATALOG.filter(p => p.topicKey === topicKey);
    const bank = DSA_PROBLEM_BANK.filter(p => p.topicKey === topicKey);
    const combined = [...catalog];
    // Include bank problems that aren't duplicates
    for (const bp of bank) {
      if (!combined.some(c => c.id === bp.id)) {
        combined.push({
          id: bp.id,
          topicKey: bp.topicKey,
          stage: bp.difficulty === 'Easy' ? 'A' : bp.difficulty === 'Medium' ? 'B' : 'D',
          title: bp.title,
          difficulty: bp.difficulty,
          estimatedMinutes: 20,
          whyThisTopic: bp.whyThisTopic || bp.conceptTested || '',
          skillDeveloped: bp.category || 'Problem Solving',
          hints: bp.hints || [],
          starterTemplateCpp: bp.starterCodeCpp || '',
          starterTemplatePython: '',
          starterCodeJs: bp.starterCodeJs || '',
          jsTestCases: bp.jsTestCases || [],
          expectedValidator: bp.expectedValidator || null,
          questionType: bp.questionType || 'coding',
          prompt: bp.prompt,
          leetcodeUrl: bp.leetcodeUrl || null,
          source: 'dsa_bank'
        });
      }
    }
    stagedProblems = combined.map(p => ({
      ...p,
      solved: acceptedProblemIds.has(p.id),
      attemptCount: submissions.filter(s => s.problemId === p.id).length
    }));
  } else if (meta.track === 'cs') {
    const attempts = db.csExerciseAttempts || [];
    csExercises = CS_EXERCISE_CATALOG.filter(e => e.topicKey === topicKey).map(ex => {
      const exAttempts = attempts.filter(a => a.exerciseId === ex.id);
      const passed = exAttempts.some(a => a.passed);
      return { ...ex, passed, attemptCount: exAttempts.length };
    });
  } else if (meta.track === 'system_design') {
    const subs = db.sdExerciseSubmissions || [];
    sdExercises = SD_EXERCISE_CATALOG.filter(e => e.topicKey === topicKey).map(ex => {
      const exSubs = subs.filter(s => s.exerciseId === ex.id);
      const passed = exSubs.some(s => s.passed);
      return { ...ex, passed, attemptCount: exSubs.length };
    });
  }

  // Build 13 structured learning sections
  const sections = [
    { id: 1, key: 'overview', title: '1. Topic Overview & Why It Matters', content: meta.whyItExists || meta.explanation || '' },
    { id: 2, key: 'objectives', title: '2. Learning Objectives', items: meta.learningObjectives || meta.subtopics || [] },
    { id: 3, key: 'prerequisites', title: '3. Prerequisites & Readiness', items: meta.prerequisites || [] },
    { id: 4, key: 'terminology', title: '4. Core Terminology & Mental Models', items: meta.coreTerminology || [] },
    { id: 5, key: 'concept', title: '5. Deep Concept Explanation', content: meta.explanation || '' },
    { id: 6, key: 'resources', title: '6. Curated Learning Resources', resources },
    { id: 7, key: 'visual', title: '7. Worked Example / Architecture / Code Trace', code: meta.codeOrDiagram || meta.architectureDiagram || meta.implementation || '' },
    { id: 8, key: 'complexity', title: '8. Time, Space & Trade-off Analysis', content: typeof meta.complexity === 'object' && meta.complexity !== null ? `Time Complexity: ${meta.complexity.time || 'Varies'}\nSpace Complexity: ${meta.complexity.space || 'Varies'}` : (meta.complexity || meta.scalabilityAndBottlenecks || 'Analyze asymptotic bounds and practical bottlenecks.') },
    { id: 9, key: 'pitfalls', title: '9. Common Mistakes & Edge Cases', items: meta.commonPitfalls || meta.failureScenariosAndTradeoffs ? [meta.failureScenariosAndTradeoffs].flat().filter(Boolean) : ['Off-by-one boundaries', 'Empty / single-element inputs', 'Integer overflow'] },
    { id: 10, key: 'interview_relevance', title: '10. Real-World & Interview Relevance', content: meta.realSystemScenario || meta.interviewApplication || (meta.realWorldExamples || []).join(' ') || '' },
    { id: 11, key: 'practice', title: '11. Progressive Practice Ladder (Stages A–D)', stagedProblems, csExercises, sdExercises },
    { id: 12, key: 'revision', title: '12. Active Recall & Revision Prompts', items: meta.practiceQuestions || [] },
    { id: 13, key: 'mastery', title: '13. Mastery Evidence & Next Step', mastery, progress }
  ];

  return {
    topic: meta,
    progress,
    mastery,
    resources,
    sections,
    stagedProblems,
    csExercises,
    sdExercises,
    judgeCapabilities: getJudgeCapabilities()
  };
}

export function getProblemDetail(db, problemId) {
  const rawProblem = findProblemById(problemId);
  if (!rawProblem) return null;
  const topicMeta = getTopicMetadata(rawProblem.topicKey);
  const { hiddenTestCases: _hiddenStrip, ...safeRawProblem } = rawProblem;
  const problem = {
    ...safeRawProblem,
    hiddenTestCaseCount: Array.isArray(rawProblem.hiddenTestCases) ? rawProblem.hiddenTestCases.length : 0,
    prompt: rawProblem.prompt || rawProblem.statement || rawProblem.description || '',
    approachOutline: rawProblem.approachOutline || rawProblem.expectedApproach || '',
    solutionExplanation: rawProblem.solutionExplanation || rawProblem.optimalApproach || '',
    solutionCodeCpp: rawProblem.solutionCodeCpp || rawProblem.referenceSolutionCpp || null,
    topicTitle: topicMeta?.title || rawProblem.topicKey,
    subtopics: topicMeta?.subtopics || [],
    learningHierarchyLabel: topicMeta?.learningHierarchyLabel || topicMeta?.moduleName || null
  };
  const submissions = (db.codeSubmissions || [])
    .filter(s => s.problemId === problemId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const hintEvents = (db.hintEvents || []).filter(h => h.problemId === problemId);
  const maxHintLevelRevealed = hintEvents.reduce((max, h) => Math.max(max, h.level || 0), 0);
  const drafts = {};
  for (const d of (db.codeDrafts || []).filter(x => x.problemId === problemId)) {
    drafts[d.language] = { code: d.code, elapsedSeconds: d.elapsedSeconds || 0, updatedAt: d.updatedAt };
  }

  return {
    problem,
    submissions: submissions.slice(0, 20),
    drafts,
    maxHintLevelRevealed,
    solved: submissions.some(s => s.status === 'ACCEPTED') ||
      (db.challengeAttempts || []).some(a => a.problemId === problemId && a.evaluationStatus === 'accepted'),
    judgeCapabilities: getJudgeCapabilities()
  };
}

export function saveCodeDraft(db, problemId, { language = 'C++', code = '', elapsedSeconds = 0 } = {}) {
  const problem = findProblemById(problemId);
  if (!problem) return { error: 'Problem not found.' };
  db.codeDrafts = Array.isArray(db.codeDrafts) ? db.codeDrafts : [];
  const key = `${problemId}::${language}`;
  const existingIdx = db.codeDrafts.findIndex(d => d.key === key);
  const entry = {
    key,
    problemId,
    language,
    code: String(code || ''),
    elapsedSeconds: Number(elapsedSeconds) || 0,
    updatedAt: new Date().toISOString()
  };
  if (existingIdx >= 0) db.codeDrafts[existingIdx] = entry;
  else db.codeDrafts.unshift(entry);
  return { draft: entry };
}

export async function runCustomCode({ problemId, code, language = 'C++', stdin = '', clientKey = 'default' }) {
  const problem = problemId ? findProblemById(problemId) : null;
  const hasCustomStdin = Boolean(String(stdin || '').trim());
  const visibleCases = (!hasCustomStdin && Array.isArray(problem?.jsTestCases) && problem.jsTestCases.length > 0)
    ? problem.jsTestCases
    : [];
  const result = await executeCodeSubmission({
    language,
    code,
    stdin,
    testCases: visibleCases,
    hiddenTestCases: [],
    expectedValidator: visibleCases.length > 0 ? (problem?.expectedValidator || null) : null,
    clientKey
  });
  return { ...result, problemId: problem?.id || null };
}

export async function submitPracticeAttempt(db, problemId, { code, language = 'C++', stdin = '', dailyChallengeId = null, elapsedSeconds = 0, clientKey = 'default' }) {
  const problem = findProblemById(problemId);
  if (!problem) return { error: 'Problem not found.' };

  const testCases = Array.isArray(problem.jsTestCases) ? problem.jsTestCases : [];
  const hiddenTestCases = Array.isArray(problem.hiddenTestCases) ? problem.hiddenTestCases : [];
  const expectedValidator = problem.expectedValidator || null;

  const execResult = await executeCodeSubmission({
    language,
    code,
    stdin,
    testCases,
    hiddenTestCases,
    expectedValidator,
    clientKey
  });

  db.codeSubmissions = Array.isArray(db.codeSubmissions) ? db.codeSubmissions : [];
  const submission = {
    id: `sub_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    problemId: problem.id,
    topicKey: problem.topicKey,
    language,
    code,
    status: execResult.status,
    verdict: execResult.verdict,
    passedCount: execResult.passedCount || 0,
    totalCount: execResult.totalCount || 0,
    visiblePassed: execResult.visiblePassed ?? null,
    visibleTotal: execResult.visibleTotal ?? null,
    hiddenPassed: execResult.hiddenPassed ?? null,
    hiddenTotal: execResult.hiddenTotal ?? null,
    caseResults: execResult.caseResults || [],
    executionTimeMs: execResult.executionTimeMs || 0,
    memoryKb: execResult.memoryKb ?? null,
    createdAt: new Date().toISOString()
  };
  db.codeSubmissions.unshift(submission);

  saveCodeDraft(db, problemId, { language, code, elapsedSeconds });

  // Only update topicProgress & challengeAttempts evidence if actual execution occurred
  if (!['JUDGE_UNAVAILABLE', 'INTERNAL_ERROR', 'SUBMISSION_TIMEOUT'].includes(execResult.status)) {
    const prog = getOrCreateTopicProgress(db, problem.topicKey);
    prog.challengeAttempts = (prog.challengeAttempts || 0) + 1;
    if (execResult.status === 'ACCEPTED') {
      prog.challengeSolved = (prog.challengeSolved || 0) + 1;
      prog.practiceCompletedCount = (prog.practiceCompletedCount || 0) + 1;
    } else if (execResult.status === 'WRONG_ANSWER' || execResult.status === 'RUNTIME_ERROR' || execResult.status === 'TLE') {
      prog.challengeIncorrect = (prog.challengeIncorrect || 0) + 1;
    }
    prog.updatedAt = new Date().toISOString();

    // Keep Daily Challenge attempt history synced when submitted from Daily Challenge or matching active daily problem
    const activeDaily = dailyChallengeId
      ? (db.dailyChallenges || []).find(c => c.id === dailyChallengeId)
      : (db.dailyChallenges || []).find(c => (c.problemIds || []).includes(problem.id));
    if (activeDaily) {
      db.challengeAttempts = Array.isArray(db.challengeAttempts) ? db.challengeAttempts : [];
      const pct = execResult.totalCount > 0 ? Math.round((execResult.passedCount / execResult.totalCount) * 100) : (execResult.status === 'ACCEPTED' ? 100 : 0);
      db.challengeAttempts.unshift({
        id: `att_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
        challengeId: activeDaily.id,
        problemId: problem.id,
        topicKey: problem.topicKey,
        track: activeDaily.track || 'dsa',
        language,
        answerOrCode: code,
        evaluationStatus: execResult.status === 'ACCEPTED' ? 'accepted' : 'incorrect',
        score: pct,
        elapsedSeconds: Number(elapsedSeconds) || 0,
        submittedAt: new Date().toISOString()
      });
    }
  }

  const mastery = computeTopicMastery(db, problem.topicKey);
  return {
    submission,
    execution: execResult,
    mastery
  };
}

/**
 * 5-level progressive assistance system:
 * 1: Small Hint
 * 2: Approach Hint
 * 3: Algorithm Explanation (contextualized with user's attempted code & failing visible test case when provided)
 * 4: Dry Run
 * 5: Complete Solution & Complexity Explanation (explicit reveal only)
 */
export function getProgressiveHint(db, problemId, requestedLevel, { userCode = '', failingCase = null } = {}) {
  const problem = findProblemById(problemId);
  if (!problem) return { error: 'Problem not found.' };

  const level = Math.max(1, Math.min(5, Number(requestedLevel) || 1));
  const hintsArr = Array.isArray(problem.hints) ? problem.hints : [];

  let content = '';
  let title = '';

  if (level === 1) {
    title = 'Level 1 — Small Hint';
    content = hintsArr[0] || problem.whyThisTopic || 'Identify the core invariant that avoids brute-force nested scans.';
  } else if (level === 2) {
    title = 'Level 2 — Approach Hint';
    content = hintsArr[1] || `Focus on: ${problem.skillDeveloped || problem.category || 'choosing the right auxiliary structure for fast lookup/ordering'}.`;
  } else if (level === 3) {
    title = 'Level 3 — Algorithm Explanation';
    const baseAlgo = problem.approachOutline || problem.expectedApproach || `1. Handle edge cases (empty / size-1 inputs).\n2. Apply ${problem.skillDeveloped || problem.category || 'the optimal pattern'}.\n3. Maintain the loop invariant and target ${problem.timeComplexity || 'optimal'} time, ${problem.spaceComplexity || 'optimal'} space.`;
    const diagParts = [];
    if (userCode && String(userCode).trim().length > 15) {
      const hasTodo = /TODO|pass\b|return\s+\{\s*\}/i.test(userCode);
      diagParts.push(hasTodo
        ? 'Attempt Diagnostic: Your current code still contains placeholder/empty return logic.'
        : `Attempt Diagnostic: Review your loop boundaries and state updates against ${problem.timeComplexity || 'target complexity'}.`);
    }
    if (failingCase) {
      diagParts.push(`Failing Visible Case: Input ${JSON.stringify(failingCase.input)} expected ${JSON.stringify(failingCase.expected)}, got ${JSON.stringify(failingCase.actual ?? failingCase.error)}. Check why your invariant diverges on this case.`);
    }
    content = [baseAlgo, ...diagParts].filter(Boolean).join('\n\n');
  } else if (level === 4) {
    title = 'Level 4 — Dry Run';
    const firstCase = (problem.jsTestCases && problem.jsTestCases[0]) || (problem.examples && problem.examples[0]) || null;
    const traceSample = firstCase
      ? `Example Input: ${JSON.stringify(firstCase.args ?? firstCase.input)}\nExpected Output: ${JSON.stringify(firstCase.expected ?? firstCase.output)}\nStep-by-step: Initialize state -> process elements sequentially updating invariant -> verify boundary return matches ${JSON.stringify(firstCase.expected ?? firstCase.output)}.`
      : 'Trace step-by-step on a small 3-element input, recording pointer/map/DP state after each iteration.';
    content = problem.dryRunTrace || `${traceSample}\n\nTarget Complexity: ${problem.timeComplexity || 'Optimal'} time, ${problem.spaceComplexity || 'O(n)'} space.`;
  } else {
    title = 'Level 5 — Complete Solution & Analysis';
    content = problem.solutionExplanation || problem.optimalApproach || `Optimal Approach (${problem.timeComplexity || 'Optimal'} Time, ${problem.spaceComplexity || 'Optimal'} Space): ${problem.whyThisTopic || ''} ${hintsArr.join(' ')}`;
  }

  db.hintEvents = Array.isArray(db.hintEvents) ? db.hintEvents : [];
  db.hintEvents.push({
    id: `hint_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    problemId,
    topicKey: problem.topicKey,
    level,
    createdAt: new Date().toISOString()
  });

  return {
    problemId,
    level,
    title,
    content,
    solutionCodeCpp: level === 5 ? (problem.solutionCodeCpp || problem.referenceSolutionCpp || problem.starterTemplateCpp || problem.starterCodeCpp || null) : null,
    solutionCodeJs: level === 5 ? (problem.solutionCodeJs || problem.starterCodeJs || null) : null,
    timeComplexity: problem.timeComplexity || null,
    spaceComplexity: problem.spaceComplexity || null
  };
}

export function getCsExercises(db, topicKey) {
  const exercises = CS_EXERCISE_CATALOG.filter(e => e.topicKey === topicKey);
  const attempts = db.csExerciseAttempts || [];
  return exercises.map(ex => {
    const exAttempts = attempts.filter(a => a.exerciseId === ex.id);
    return {
      ...ex,
      passed: exAttempts.some(a => a.passed),
      attemptCount: exAttempts.length
    };
  });
}

export function submitCsExercise(db, exerciseId, { selectedIndex = null, answerText = '' }) {
  const ex = CS_EXERCISE_CATALOG.find(e => e.id === exerciseId);
  if (!ex) return { error: 'CS exercise not found.' };

  let passed = false;
  let score = 0;
  let feedback = '';
  let rubricDetails = null;

  if (ex.format === 'mcq') {
    passed = Number(selectedIndex) === Number(ex.correctIndex);
    score = passed ? 100 : 0;
    feedback = passed
      ? 'Correct! ' + ex.solutionExplanation
      : `Incorrect. Correct option: "${ex.options[ex.correctIndex]}". ${ex.solutionExplanation}`;
  } else {
    const rubric = evaluateEvidenceRubric(answerText, {
      expectedConcepts: ex.expectedConcepts || [],
      minLength: 25
    });
    rubricDetails = rubric;
    score = rubric.score;
    passed = rubric.passed;
    feedback = passed
      ? `Strong explanation (${score}% concept coverage). ${ex.solutionExplanation}`
      : `Needs deeper coverage (${score}%). Missing key concepts: ${(rubric.missingCriteria || []).join(', ')}. Reference: ${ex.solutionExplanation}`;
  }

  db.csExerciseAttempts = Array.isArray(db.csExerciseAttempts) ? db.csExerciseAttempts : [];
  const attempt = {
    id: `csex_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    exerciseId: ex.id,
    topicKey: ex.topicKey,
    format: ex.format,
    passed,
    score,
    createdAt: new Date().toISOString()
  };
  db.csExerciseAttempts.unshift(attempt);

  const prog = getOrCreateTopicProgress(db, ex.topicKey);
  prog.challengeAttempts = (prog.challengeAttempts || 0) + 1;
  if (passed) {
    prog.challengeSolved = (prog.challengeSolved || 0) + 1;
    prog.practiceCompletedCount = (prog.practiceCompletedCount || 0) + 1;
  } else {
    prog.challengeIncorrect = (prog.challengeIncorrect || 0) + 1;
  }
  prog.updatedAt = new Date().toISOString();

  const mastery = computeTopicMastery(db, ex.topicKey);
  return { attempt, passed, score, feedback, rubricDetails, mastery };
}

export function getSdExercises(db, topicKey) {
  const exercises = SD_EXERCISE_CATALOG.filter(e => e.topicKey === topicKey);
  const subs = db.sdExerciseSubmissions || [];
  return exercises.map(ex => {
    const exSubs = subs.filter(s => s.exerciseId === ex.id);
    return {
      ...ex,
      passed: exSubs.some(s => s.passed),
      attemptCount: exSubs.length
    };
  });
}

export function submitSdExercise(db, exerciseId, { answerText = '' }) {
  const ex = SD_EXERCISE_CATALOG.find(e => e.id === exerciseId);
  if (!ex) return { error: 'System Design exercise not found.' };

  const rubric = evaluateEvidenceRubric(answerText, {
    evaluationCriteria: ex.rubricCriteria || [],
    minLength: 40
  });
  const passed = rubric.passed;
  const score = rubric.score;

  db.sdExerciseSubmissions = Array.isArray(db.sdExerciseSubmissions) ? db.sdExerciseSubmissions : [];
  const submission = {
    id: `sdex_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    exerciseId: ex.id,
    topicKey: ex.topicKey,
    passed,
    score,
    matchedCriteria: rubric.matchedCriteria,
    missingCriteria: rubric.missingCriteria,
    createdAt: new Date().toISOString()
  };
  db.sdExerciseSubmissions.unshift(submission);

  const prog = getOrCreateTopicProgress(db, ex.topicKey);
  prog.challengeAttempts = (prog.challengeAttempts || 0) + 1;
  if (passed) {
    prog.challengeSolved = (prog.challengeSolved || 0) + 1;
    prog.practiceCompletedCount = (prog.practiceCompletedCount || 0) + 1;
  } else {
    prog.challengeIncorrect = (prog.challengeIncorrect || 0) + 1;
  }
  prog.updatedAt = new Date().toISOString();

  const mastery = computeTopicMastery(db, ex.topicKey);
  return {
    submission,
    passed,
    score,
    rubric,
    modelAnswer: ex.modelAnswer,
    mastery
  };
}
