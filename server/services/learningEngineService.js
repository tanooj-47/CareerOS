import { DSA_CURRICULUM_TOPICS } from '../data/dsaCurriculum.js';
import { CS_CURRICULUM_TOPICS } from '../data/csCurriculum.js';
import { SYSTEM_DESIGN_CURRICULUM_TOPICS } from '../data/systemDesignCurriculum.js';

export const LEARNING_STATUSES = [
  'Not Started',
  'In Progress',
  'Learned',
  'Needs Practice',
  'Revision Due',
  'Revising',
  'Mastered'
];

export const LEARNED_ELIGIBLE_STATUSES = new Set([
  'Learned',
  'Needs Practice',
  'Revision Due',
  'Revising',
  'Mastered'
]);

/**
 * Computes consistent local calendar date string (YYYY-MM-DD) from UTC timestamp + JS timezoneOffsetMinutes
 * (Note: JS getTimezoneOffset() returns minutes WEST of UTC, e.g. IST UTC+5:30 = -330).
 */
export function toLocalDateString(dateInput = new Date(), timezoneOffsetMinutes = null) {
  const dt = dateInput instanceof Date ? dateInput : new Date(dateInput);
  const validMs = isNaN(dt.getTime()) ? Date.now() : dt.getTime();
  const tz = Number.isFinite(Number(timezoneOffsetMinutes))
    ? Number(timezoneOffsetMinutes)
    : new Date().getTimezoneOffset();
  const localShifted = new Date(validMs - tz * 60000);
  return localShifted.toISOString().split('T')[0];
}

export function addCalendarDays(yyyyMmDd, deltaDays) {
  const [y, m, d] = String(yyyyMmDd).split('-').map(Number);
  const utc = Date.UTC(y, (m || 1) - 1, (d || 1) + Number(deltaDays || 0));
  return new Date(utc).toISOString().split('T')[0];
}

export function diffCalendarDays(fromDateStr, toDateStr) {
  const [y1, m1, d1] = String(fromDateStr).split('-').map(Number);
  const [y2, m2, d2] = String(toDateStr).split('-').map(Number);
  const ms1 = Date.UTC(y1, (m1 || 1) - 1, d1 || 1);
  const ms2 = Date.UTC(y2, (m2 || 1) - 1, d2 || 1);
  return Math.round((ms2 - ms1) / 86400000);
}

export function getAllCurriculumTopics() {
  return [
    ...DSA_CURRICULUM_TOPICS.map(t => ({ ...t, track: 'dsa' })),
    ...CS_CURRICULUM_TOPICS.map(t => ({ ...t, track: 'cs' })),
    ...SYSTEM_DESIGN_CURRICULUM_TOPICS.map(t => ({ ...t, track: 'system_design' }))
  ];
}

export function getTopicsByTrack(track) {
  if (track === 'dsa') return DSA_CURRICULUM_TOPICS.map(t => ({ ...t, track: 'dsa' }));
  if (track === 'cs') return CS_CURRICULUM_TOPICS.map(t => ({ ...t, track: 'cs' }));
  if (track === 'system_design') return SYSTEM_DESIGN_CURRICULUM_TOPICS.map(t => ({ ...t, track: 'system_design' }));
  return [];
}

export function getTopicMetadata(topicKey) {
  return getAllCurriculumTopics().find(t => t.topicKey === topicKey) || null;
}

export function getOrCreateTopicProgress(db, topicKey) {
  db.topicProgress = Array.isArray(db.topicProgress) ? db.topicProgress : [];
  let entry = db.topicProgress.find(tp => tp.topicKey === topicKey);
  if (entry) return entry;

  const meta = getTopicMetadata(topicKey);
  entry = {
    topicKey,
    track: meta?.track || (topicKey.startsWith('cs_') ? 'cs' : topicKey.startsWith('sd_') ? 'system_design' : 'dsa'),
    title: meta?.title || topicKey,
    category: meta?.moduleName || meta?.subject || meta?.section || 'General',
    status: 'Not Started',
    introducedAt: null,
    learnedAt: null,
    masteredAt: null,
    confidenceRating: 0,
    practiceCompletedCount: 0,
    challengeAttempts: 0,
    challengeSolved: 0,
    challengeIncorrect: 0,
    weakConcepts: [],
    evidenceLog: [],
    revisionCycleCount: 0,
    lastRevisionAt: null,
    nextRevisionDueDate: null,
    updatedAt: new Date().toISOString()
  };
  db.topicProgress.push(entry);
  return entry;
}

export function scheduleRevisionRecord(db, topicKey, options = {}) {
  const meta = getTopicMetadata(topicKey);
  const nowIso = options.learnedAt || new Date().toISOString();
  const tz = Number.isFinite(Number(options.timezoneOffsetMinutes))
    ? Number(options.timezoneOffsetMinutes)
    : new Date().getTimezoneOffset();
  const learnedLocalDate = toLocalDateString(nowIso, tz);
  const delayDays = Number.isFinite(Number(options.delayDays)) ? Number(options.delayDays) : 3;
  const dueLocalDate = addCalendarDays(learnedLocalDate, delayDays);

  db.revisionSchedules = Array.isArray(db.revisionSchedules) ? db.revisionSchedules : [];

  // Deduplicate existing pending/active schedule for same topic & exact cycle parameters unless explicit new milestone
  const existingSameDate = db.revisionSchedules.find(r =>
    r.topicKey === topicKey &&
    r.learnedLocalDate === learnedLocalDate &&
    r.dueLocalDate === dueLocalDate &&
    r.status !== 'completed'
  );
  if (existingSameDate && !options.allowDuplicateOnSameDay) {
    return { schedule: existingSameDate, deduplicated: true };
  }

  const priorCycles = db.revisionSchedules.filter(r => r.topicKey === topicKey);
  const nextCycle = priorCycles.length + 1;

  const schedule = {
    id: `rev_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    topicKey,
    track: meta?.track || (topicKey.startsWith('cs_') ? 'cs' : topicKey.startsWith('sd_') ? 'system_design' : 'dsa'),
    topicTitle: meta?.title || topicKey,
    category: meta?.moduleName || meta?.subject || meta?.section || 'General',
    cycleNumber: nextCycle,
    learnedAt: nowIso,
    learnedLocalDate,
    dueLocalDate,
    timezoneOffsetMinutes: tz,
    status: delayDays === 0 ? 'due' : 'scheduled',
    triggerReason: options.triggerReason || `Scheduled ${delayDays} calendar days after topic completion`,
    completedAt: null,
    score: null,
    createdAt: new Date().toISOString()
  };

  db.revisionSchedules.push(schedule);

  const prog = getOrCreateTopicProgress(db, topicKey);
  prog.nextRevisionDueDate = dueLocalDate;
  prog.updatedAt = new Date().toISOString();

  return { schedule, deduplicated: false };
}

export function transitionTopicStatus(db, topicKey, targetStatus, options = {}) {
  const prog = getOrCreateTopicProgress(db, topicKey);
  const nowIso = options.timestamp || new Date().toISOString();

  if (targetStatus === 'In Progress') {
    if (prog.status === 'Not Started') {
      prog.status = 'In Progress';
      prog.introducedAt = prog.introducedAt || nowIso;
    }
    prog.updatedAt = nowIso;
    return { progress: prog, revisionSchedule: null };
  }

  if (targetStatus === 'Learned') {
    prog.introducedAt = prog.introducedAt || nowIso;
    prog.learnedAt = prog.learnedAt || nowIso;
    if (options.practiceDone) prog.practiceCompletedCount = (prog.practiceCompletedCount || 0) + 1;
    if (prog.status !== 'Mastered' && prog.status !== 'Needs Practice') {
      prog.status = 'Learned';
    }
    if (options.confidenceRating) {
      prog.confidenceRating = Math.max(1, Math.min(5, Number(options.confidenceRating)));
    }
    if (options.evidenceNote) {
      prog.evidenceLog.unshift({ date: nowIso, note: options.evidenceNote });
      prog.evidenceLog = prog.evidenceLog.slice(0, 15);
    }

    // Automatic 3 calendar-day revision schedule upon completing topic
    const revRes = scheduleRevisionRecord(db, topicKey, {
      learnedAt: nowIso,
      timezoneOffsetMinutes: options.timezoneOffsetMinutes,
      delayDays: 3,
      triggerReason: options.triggerReason || 'Automatic 3-day spaced revision after topic completion'
    });
    prog.updatedAt = nowIso;
    return { progress: prog, revisionSchedule: revRes.schedule, deduplicatedRevision: revRes.deduplicated };
  }

  if (targetStatus === 'Needs Practice') {
    prog.introducedAt = prog.introducedAt || nowIso;
    prog.status = 'Needs Practice';
    if (options.weakConcept && !prog.weakConcepts.includes(options.weakConcept)) {
      prog.weakConcepts.push(options.weakConcept);
    }
    prog.updatedAt = nowIso;
    return { progress: prog, revisionSchedule: null };
  }

  if (targetStatus === 'Mastered') {
    // Enforce evidence guard: cannot mark Mastered merely for viewing notes/reading
    const hasEvidence = Boolean(
      options.verifiedAttempt ||
      (prog.challengeSolved || 0) > 0 ||
      (prog.revisionCycleCount || 0) > 0 ||
      (prog.practiceCompletedCount || 0) > 0 ||
      options.userConfirmedWithActivity
    );
    if (!hasEvidence) {
      return {
        error: 'Cannot mark topic Mastered solely by reading study material. Complete at least one practice problem, assessment, or revision session first.',
        progress: prog
      };
    }
    prog.status = 'Mastered';
    prog.masteredAt = nowIso;
    prog.learnedAt = prog.learnedAt || nowIso;
    prog.confidenceRating = Math.max(prog.confidenceRating || 4, 4);
    prog.weakConcepts = [];
    if (options.evidenceNote) {
      prog.evidenceLog.unshift({ date: nowIso, note: options.evidenceNote });
    }
    prog.updatedAt = nowIso;
    return { progress: prog, revisionSchedule: null };
  }

  if (LEARNING_STATUSES.includes(targetStatus)) {
    prog.status = targetStatus;
    prog.updatedAt = nowIso;
  }
  return { progress: prog, revisionSchedule: null };
}

export function getLearnedTopicKeys(db, track = null) {
  const learned = new Set();
  for (const tp of (db.topicProgress || [])) {
    if (track && tp.track !== track) continue;
    if (LEARNED_ELIGIBLE_STATUSES.has(tp.status)) {
      learned.add(tp.topicKey);
    }
  }
  // Also reflect explicitly completed planner days
  for (const plan of (db.learningPlans || [])) {
    if (track && plan.track !== track) continue;
    if (plan.status === 'restarted') continue;
    for (const day of (plan.days || [])) {
      if (day.completed) {
        for (const tk of (day.topicKeys || [])) {
          learned.add(tk);
        }
      }
    }
  }
  return Array.from(learned);
}

export function recordWeakConcepts(db, topicKey, concepts = [], markNeedsPractice = false) {
  const prog = getOrCreateTopicProgress(db, topicKey);
  for (const c of concepts) {
    const clean = String(c || '').trim();
    if (clean && !prog.weakConcepts.includes(clean)) {
      prog.weakConcepts.push(clean);
    }
  }
  prog.weakConcepts = prog.weakConcepts.slice(0, 10);
  if (markNeedsPractice && prog.status !== 'Revision Due') {
    prog.status = 'Needs Practice';
  }
  prog.updatedAt = new Date().toISOString();
  return prog;
}

export function hasWordBoundaryToken(textLower, token) {
  const raw = String(token || '').trim().toLowerCase();
  if (!raw) return false;
  if (/[()[\]<>=+*^/]/.test(raw) && raw.length >= 3) {
    return textLower.includes(raw);
  }
  const esc = raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9_])${esc}($|[^a-z0-9_])`, 'i').test(textLower);
}

function phraseMatchesWithBoundary(textLower, phrase) {
  const rawLower = String(phrase || '').trim().toLowerCase();
  if (!rawLower) return false;
  if (rawLower.length >= 4 && hasWordBoundaryToken(textLower, rawLower)) return true;

  const stop = new Set(['the', 'and', 'for', 'with', 'into', 'from', 'that', 'this', 'when', 'where', 'which', 'what', 'vs', 'via', 'can', 'are', 'was', 'does']);
  const tokens = rawLower
    .split(/[^a-z0-9_/+.*<>=-]+/)
    .filter(t => (t.length >= 3 && !stop.has(t)) || (/[<>=\[\]()]/.test(t) && t.length >= 2));

  if (tokens.length === 0) return hasWordBoundaryToken(textLower, rawLower);
  const hits = tokens.filter(tok => hasWordBoundaryToken(textLower, tok));
  const needed = tokens.length <= 1 ? 1 : tokens.length === 2 ? 2 : Math.min(3, Math.ceil(tokens.length * 0.5));
  return hits.length >= needed;
}

export function evaluateEvidenceRubric(answerText = '', {
  expectedConcepts = [],
  evaluationCriteria = [],
  isCodeNonJs = false,
  minWordsConceptual = 12,
  passingScore = 65
} = {}) {
  const clean = String(answerText || '').trim();
  const lower = clean.toLowerCase();
  const words = clean.split(/\s+/).filter(Boolean).length;

  const matchedConcepts = [];
  const missingConcepts = [];
  const canCreditConcepts = isCodeNonJs ? words >= 6 : words >= 8;

  for (const c of (expectedConcepts || [])) {
    if (canCreditConcepts && phraseMatchesWithBoundary(lower, c)) {
      matchedConcepts.push(c);
    } else {
      missingConcepts.push(c);
    }
  }

  const matchedCriteria = [];
  const missingCriteria = [];
  for (const cr of (evaluationCriteria || [])) {
    if (canCreditConcepts && phraseMatchesWithBoundary(lower, cr)) {
      matchedCriteria.push(cr);
    } else {
      missingCriteria.push(cr);
    }
  }

  const hasReasoningMarkers = /\b(because|since|therefore|thus|hence|implies|causes|prevents|fails|breaks|violates|guarantee[sd]?|invariant|whereas|instead|otherwise|whenever|complexity|amortized|overflow|counterexample|trade[- ]?off|bottleneck|latency|o\()\b/i.test(clean);
  const hasCodeStructure = /\b(for|while|if|else|return|struct|class|def|void|int|long|vector|unordered_map|map|set|priority_queue|deque|stack|queue|function|const|let)\b/.test(clean);

  const totalConcepts = (expectedConcepts || []).length;
  const totalCriteria = (evaluationCriteria || []).length;
  const conceptRatio = totalConcepts > 0 ? matchedConcepts.length / totalConcepts : (words >= minWordsConceptual ? 0.6 : 0.2);
  const criteriaRatio = totalCriteria > 0 ? matchedCriteria.length / totalCriteria : conceptRatio;

  let keywordSpamDetected = false;
  let score = 0;

  if (clean.length < 10) {
    score = 0;
  } else if (isCodeNonJs) {
    score = Math.round(conceptRatio * 75 + (hasCodeStructure ? 25 : 0));
  } else {
    const depthPts = (hasReasoningMarkers ? 15 : 0) + (words >= Math.max(18, minWordsConceptual) ? 10 : words >= 10 ? 4 : 0);
    if (totalCriteria > 0) {
      score = Math.round(conceptRatio * 40 + criteriaRatio * 35 + depthPts);
    } else {
      score = Math.round(conceptRatio * 75 + depthPts);
    }
    if ((conceptRatio >= 0.45 || criteriaRatio >= 0.45) && !hasReasoningMarkers && words < 18) {
      keywordSpamDetected = true;
      score = Math.min(score, 48);
    }
    if (words < minWordsConceptual && !hasReasoningMarkers) {
      score = Math.min(score, 45);
    }
  }

  score = Math.max(0, Math.min(100, score));
  const passed = score >= passingScore && !keywordSpamDetected;

  return {
    score,
    passed,
    keywordSpamDetected,
    hasReasoningMarkers,
    hasCodeStructure,
    wordCount: words,
    matchedConcepts,
    missingConcepts,
    matchedCriteria,
    missingCriteria,
    conceptCoveragePct: totalConcepts > 0 ? Math.round(conceptRatio * 100) : null,
    criteriaCoveragePct: totalCriteria > 0 ? Math.round(criteriaRatio * 100) : null
  };
}

export function recordPrepWeaknessSignal(db, {
  topicKey,
  weakConcepts = [],
  triggerReason = 'Reinforcement triggered from weak preparation attempt',
  timezoneOffsetMinutes = null,
  delayDays = 1
} = {}) {
  const meta = getTopicMetadata(topicKey);
  if (!meta) return { progress: null, revisionSchedule: null, deduplicated: false };

  const prog = recordWeakConcepts(db, topicKey, weakConcepts, true);
  db.revisionSchedules = Array.isArray(db.revisionSchedules) ? db.revisionSchedules : [];

  const tz = Number.isFinite(Number(timezoneOffsetMinutes))
    ? Number(timezoneOffsetMinutes)
    : new Date().getTimezoneOffset();
  const todayLocal = toLocalDateString(new Date(), tz);
  const targetDueLocalDate = addCalendarDays(todayLocal, Math.max(0, Number(delayDays ?? 1)));

  const existingIncomplete = db.revisionSchedules.find(
    r => r.topicKey === topicKey && r.status !== 'completed'
  );

  if (existingIncomplete) {
    if (existingIncomplete.dueLocalDate > targetDueLocalDate) {
      existingIncomplete.dueLocalDate = targetDueLocalDate;
      existingIncomplete.status = delayDays === 0 ? 'due' : 'scheduled';
      prog.nextRevisionDueDate = targetDueLocalDate;
    }
    existingIncomplete.latestWeakSignal = triggerReason;
    prog.updatedAt = new Date().toISOString();
    return { progress: prog, revisionSchedule: existingIncomplete, deduplicated: true };
  }

  const created = scheduleRevisionRecord(db, topicKey, {
    learnedAt: new Date().toISOString(),
    timezoneOffsetMinutes: tz,
    delayDays,
    triggerReason
  });
  return { progress: prog, revisionSchedule: created.schedule, deduplicated: created.deduplicated };
}

export function computePreparationAnalytics(db, timezoneOffsetMinutes = null) {
  const tz = Number.isFinite(Number(timezoneOffsetMinutes))
    ? Number(timezoneOffsetMinutes)
    : new Date().getTimezoneOffset();
  const todayLocal = toLocalDateString(new Date(), tz);

  const dsaTopics = getTopicsByTrack('dsa');
  const csTopics = getTopicsByTrack('cs');
  const sdTopics = getTopicsByTrack('system_design');

  const progressMap = new Map((db.topicProgress || []).map(p => [p.topicKey, p]));

  const countCompleted = (topics) => topics.filter(t => {
    const p = progressMap.get(t.topicKey);
    return p && LEARNED_ELIGIBLE_STATUSES.has(p.status);
  }).length;

  const dsaCompleted = countCompleted(dsaTopics);
  const csCompleted = countCompleted(csTopics);
  const sdCompleted = countCompleted(sdTopics);

  const activePlans = (db.learningPlans || []).filter(p => p.status === 'active');

  // Challenge streak: consecutive calendar days backwards from today (or yesterday if today not attempted yet)
  const solvedDates = new Set();
  for (const att of (db.challengeAttempts || [])) {
    if (att.evaluationStatus === 'accepted' && att.submittedAt) {
      solvedDates.add(toLocalDateString(att.submittedAt, tz));
    }
  }

  let streak = 0;
  let cursor = solvedDates.has(todayLocal) ? todayLocal : addCalendarDays(todayLocal, -1);
  while (solvedDates.has(cursor)) {
    streak++;
    cursor = addCalendarDays(cursor, -1);
  }

  const attempts = db.challengeAttempts || [];
  const uniqueSolvedChallengeProblems = new Set(
    attempts.filter(a => a.evaluationStatus === 'accepted').map(a => a.problemId)
  ).size;
  const legacyDsaSolved = (db.dsaQuestions || []).filter(q => q.solved).length;

  // Revision buckets using consistent calendar-day diff
  const schedules = db.revisionSchedules || [];
  let revDueToday = 0;
  let revOverdue = 0;
  let revUpcoming = 0;
  let revCompleted = 0;
  let revNeedsExtra = 0;

  const dueOrOverdueItems = [];
  for (const r of schedules) {
    if (r.status === 'completed') {
      revCompleted++;
      continue;
    }
    const diff = diffCalendarDays(todayLocal, r.dueLocalDate);
    if (r.status === 'needs_extra_revision') revNeedsExtra++;
    if (diff < 0) {
      revOverdue++;
      dueOrOverdueItems.push({ ...r, computedState: 'overdue', daysDiff: diff });
    } else if (diff === 0) {
      revDueToday++;
      dueOrOverdueItems.push({ ...r, computedState: 'due_today', daysDiff: 0 });
    } else {
      revUpcoming++;
    }
  }

  // Weak topics computed strictly from failing attempts, poor revisions, or tagged weak concepts
  const weakTopics = (db.topicProgress || [])
    .filter(p => p.status === 'Needs Practice' || (p.weakConcepts || []).length > 0 || (p.challengeIncorrect || 0) > (p.challengeSolved || 0))
    .map(p => ({
      topicKey: p.topicKey,
      track: p.track,
      title: p.title,
      status: p.status,
      weakConcepts: p.weakConcepts || [],
      challengeIncorrect: p.challengeIncorrect || 0,
      challengeSolved: p.challengeSolved || 0
    }));

  // Upcoming verified interviews (ONLY genuine interviewDate on real applications)
  const closedStages = new Set(['Offer', 'Rejected', 'Withdrawn']);
  const upcomingInterviews = (db.applications || [])
    .filter(a => !closedStages.has(a.stage) && (a.interviewDate || ['Interview', 'HR Round', 'Assessment'].includes(a.stage)))
    .map(a => {
      const daysUntil = a.interviewDate ? diffCalendarDays(todayLocal, a.interviewDate.split('T')[0]) : null;
      return {
        applicationId: a.id,
        company: a.company,
        title: a.title,
        stage: a.stage,
        interviewDate: a.interviewDate || null,
        daysUntil
      };
    })
    .sort((a, b) => {
      if (a.daysUntil !== null && b.daysUntil !== null) return a.daysUntil - b.daysUntil;
      if (a.daysUntil !== null) return -1;
      if (b.daysUntil !== null) return 1;
      return 0;
    });

  // Job-specific prep progress across workspaces
  const workspaces = db.jobPrepWorkspaces || [];
  let jobQuestionsTotal = 0;
  let jobQuestionsPracticed = 0;
  workspaces.forEach(w => {
    const qs = w.questions || [];
    jobQuestionsTotal += qs.length;
    jobQuestionsPracticed += qs.filter(q => q.status && q.status !== 'unattempted').length;
  });

  // Build "Today's Focus" aggregating concrete active items without fluff
  const dsaPlan = activePlans.find(p => p.track === 'dsa');
  const csPlan = activePlans.find(p => p.track === 'cs');
  const sdPlan = activePlans.find(p => p.track === 'system_design');
  const nextDay = (plan) => plan ? (plan.days || []).find(d => !d.completed) || null : null;

  return {
    todayLocalDate: todayLocal,
    activePlansCount: activePlans.length,
    dsaProgress: { completed: dsaCompleted, total: dsaTopics.length, percentage: Math.round((dsaCompleted / (dsaTopics.length || 1)) * 100) },
    csProgress: { completed: csCompleted, total: csTopics.length, percentage: Math.round((csCompleted / (csTopics.length || 1)) * 100) },
    systemDesignProgress: { completed: sdCompleted, total: sdTopics.length, percentage: Math.round((sdCompleted / (sdTopics.length || 1)) * 100) },
    dailyChallengeStreak: streak,
    problemsSolved: uniqueSolvedChallengeProblems + legacyDsaSolved,
    challengeMetrics: {
      totalAttempts: attempts.length,
      solvedAttempts: attempts.filter(a => a.evaluationStatus === 'accepted').length,
      incorrectAttempts: attempts.filter(a => a.evaluationStatus !== 'accepted').length,
      accuracy: attempts.length > 0
        ? Math.round((attempts.filter(a => a.evaluationStatus === 'accepted').length / attempts.length) * 100)
        : 0
    },
    revisions: {
      dueToday: revDueToday,
      overdue: revOverdue,
      upcoming: revUpcoming,
      completed: revCompleted,
      needsExtra: revNeedsExtra,
      dueList: dueOrOverdueItems.slice(0, 6)
    },
    revisionSessionsCompleted: (db.revisionSessions || []).filter(s => s.status === 'completed').length,
    weakTopics,
    upcomingInterviews,
    jobPrepProgress: {
      workspacesCount: workspaces.length,
      questionsTotal: jobQuestionsTotal,
      questionsPracticed: jobQuestionsPracticed,
      simulationsCompleted: (db.interviewSimulations || []).filter(s => s.status === 'completed').length
    },
    todaysFocus: {
      dsaLesson: nextDay(dsaPlan),
      csLesson: nextDay(csPlan),
      sdLesson: nextDay(sdPlan),
      dueRevisionsCount: revDueToday + revOverdue,
      dueRevisions: dueOrOverdueItems.slice(0, 3),
      topInterviewPrep: upcomingInterviews[0] || null
    }
  };
}

/**
 * 7-State Evidence-Based Mastery Model:
 * Not Started -> Learning -> Practising -> Needs Revision / Developing -> Proficient -> Strong
 */
export const MASTERY_STATES = [
  'Not Started',
  'Learning',
  'Practising',
  'Needs Revision',
  'Developing',
  'Proficient',
  'Strong'
];

export function computeTopicMastery(db, topicKey) {
  const prog = getOrCreateTopicProgress(db, topicKey);
  const codeSubs = (db.codeSubmissions || []).filter(s => s.topicKey === topicKey);
  const csAttempts = (db.csExerciseAttempts || []).filter(a => a.topicKey === topicKey);
  const sdSubs = (db.sdExerciseSubmissions || []).filter(s => s.topicKey === topicKey);
  const hints = (db.hintEvents || []).filter(h => h.topicKey === topicKey);
  const challengeAttempts = (db.challengeAttempts || []).filter(a => a.topicKey === topicKey);
  const revisions = (db.revisionSchedules || []).filter(r => r.topicKey === topicKey);

  const acceptedProblems = new Set([
    ...codeSubs.filter(s => s.status === 'ACCEPTED').map(s => s.problemId),
    ...challengeAttempts.filter(a => a.evaluationStatus === 'accepted').map(a => a.problemId)
  ]).size;

  const csPassed = new Set(csAttempts.filter(a => a.passed).map(a => a.exerciseId)).size;
  const sdPassed = new Set(sdSubs.filter(s => s.passed).map(s => s.exerciseId)).size;
  const totalSolved = acceptedProblems + csPassed + sdPassed;

  const totalAttempts = codeSubs.length + csAttempts.length + sdSubs.length + challengeAttempts.length;
  const solutionReveals = hints.filter(h => h.level >= 5).length;
  const hasDueRevision = revisions.some(r => r.status === 'due' || r.status === 'overdue') || prog.status === 'Revision Due';

  let state = 'Not Started';
  let score = 0;

  if (prog.status === 'Not Started' && totalAttempts === 0) {
    state = 'Not Started';
    score = 0;
  } else if (hasDueRevision) {
    state = 'Needs Revision';
    score = Math.min(85, 35 + totalSolved * 15);
  } else if (totalAttempts === 0) {
    state = 'Learning';
    score = 15;
  } else if (totalSolved === 0) {
    state = 'Practising';
    score = 25;
  } else if (totalSolved >= 4 && solutionReveals <= 1 && (prog.revisionCycleCount || 0) >= 1) {
    state = 'Strong';
    score = 95;
  } else if (totalSolved >= 3 && solutionReveals <= 1) {
    state = 'Proficient';
    score = 80;
  } else if (totalSolved >= 1) {
    state = 'Developing';
    score = Math.min(70, 40 + totalSolved * 10);
  }

  prog.masteryState = state;
  prog.masteryScore = score;

  return {
    topicKey,
    state,
    score,
    evidence: {
      acceptedProblems,
      csPassed,
      sdPassed,
      totalSolved,
      totalAttempts,
      hintsUsed: hints.length,
      solutionReveals,
      revisionCycles: prog.revisionCycleCount || 0
    }
  };
}
