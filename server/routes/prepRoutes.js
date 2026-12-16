import express from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { loadDatabase, saveDatabase, getStoragePaths } from '../db.js';
import { safeResolveStoragePath, sanitizeDownloadFilename } from '../services/documentService.js';
import { DSA_CURRICULUM_TOPICS } from '../data/dsaCurriculum.js';
import { DSA_PROBLEM_BANK, DSA_PROBLEM_CATEGORIES } from '../data/dsaProblemBank.js';
import { CS_CURRICULUM_TOPICS, CS_CHALLENGE_BANK } from '../data/csCurriculum.js';
import { SYSTEM_DESIGN_CURRICULUM_TOPICS } from '../data/systemDesignCurriculum.js';
import {
  computePreparationAnalytics,
  computeTopicMastery,
  getAllCurriculumTopics,
  getOrCreateTopicProgress,
  getTopicMetadata,
  MASTERY_STATES,
  transitionTopicStatus
} from '../services/learningEngineService.js';
import {
  getCsExercises,
  getProblemDetail,
  getProgressiveHint,
  getSdExercises,
  getTopicLearningData,
  runCustomCode,
  saveCodeDraft,
  submitCsExercise,
  submitPracticeAttempt,
  submitSdExercise
} from '../services/practiceService.js';
import { checkJudge0Health, getJudgeCapabilities } from '../services/judgeService.js';
import {
  completePlanDayAndTopics,
  createLearningPlan,
  managePlanLifecycle,
  replanExistingPlan
} from '../services/learningPlannerService.js';
import {
  getOrGenerateDailyChallenge,
  submitDailyChallengeAttempt
} from '../services/dailyChallengeService.js';
import {
  computeRevisionBuckets,
  processAndStoreStudyNote,
  startRevisionInterviewSession,
  submitRevisionInterviewTurn
} from '../services/revisionService.js';
import {
  buildOrGetAppliedJobWorkspace,
  CONFIGURABLE_INTERVIEW_ROUNDS,
  getPrioritizedAppliedJobs,
  PREP_QUESTION_CATEGORIES,
  startAppliedJobSimulation,
  submitJobSimulationAnswer
} from '../services/appliedJobPrepService.js';
import {
  listCustomJdPrepSessions,
  getCustomJdPrepSession,
  createCustomJdPrepSession,
  updateCustomJdPrepSession,
  deleteCustomJdPrepSession,
  startCustomJdSimulation
} from '../services/customJdPrepService.js';

function handleNotesMultipartUpload(fieldName) {
  return (req, res, next) => {
    const contentType = String(req.headers['content-type'] || '');
    if (!contentType.includes('multipart/form-data')) {
      return next();
    }
    const { notesDir } = getStoragePaths();
    const tmpDir = path.join(notesDir, '.tmp');
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
    const upload = multer({
      dest: tmpDir,
      limits: { fileSize: 12 * 1024 * 1024 }
    }).single(fieldName);

    upload(req, res, (err) => {
      if (err) {
        return res.status(400).json({ error: err.message || 'Note file upload failed.' });
      }
      next();
    });
  };
}

export function registerPrepRoutes(app, logActivity) {
  // 1. Unified Preparation Progress & Analytics Dashboard
  app.get('/api/prep/analytics', (req, res) => {
    const db = loadDatabase();
    const tz = req.query.timezoneOffsetMinutes !== undefined
      ? Number(req.query.timezoneOffsetMinutes)
      : null;
    const analytics = computePreparationAnalytics(db, tz);
    res.json(analytics);
  });

  // 2. Complete Curricula + Structured Problem Bank + Progress Status
  app.get('/api/prep/curricula', (req, res) => {
    const db = loadDatabase();
    const progressMap = new Map((db.topicProgress || []).map(p => [p.topicKey, p]));
    const attachProg = (t) => ({
      ...t,
      progress: progressMap.get(t.topicKey) || { topicKey: t.topicKey, status: 'Not Started', confidenceRating: 0, weakConcepts: [] }
    });

    const solvedSet = new Set(
      (db.challengeAttempts || []).filter(a => a.evaluationStatus === 'accepted').map(a => a.problemId)
    );
    const problemBank = [...DSA_PROBLEM_BANK, ...(db.customDsaProblems || [])].map(p => ({
      ...p,
      solved: solvedSet.has(p.id)
    }));

    res.json({
      dsaCurriculum: DSA_CURRICULUM_TOPICS.map(attachProg),
      csCurriculum: CS_CURRICULUM_TOPICS.map(attachProg),
      systemDesignCurriculum: SYSTEM_DESIGN_CURRICULUM_TOPICS.map(attachProg),
      dsaProblemBank: problemBank,
      dsaProblemCategories: DSA_PROBLEM_CATEGORIES,
      csChallengeBank: CS_CHALLENGE_BANK,
      questionCategories: PREP_QUESTION_CATEGORIES,
      configurableRounds: CONFIGURABLE_INTERVIEW_ROUNDS
    });
  });

  // 3. Topic Detail & Safe Status Transition
  app.get('/api/prep/topic/:topicKey', (req, res) => {
    const db = loadDatabase();
    const { topicKey } = req.params;
    const meta = getTopicMetadata(topicKey);
    if (!meta) return res.status(404).json({ error: 'Topic not found.' });

    // Viewing material promotes Not Started -> In Progress ONLY (never auto-Mastered)
    const { progress } = transitionTopicStatus(db, topicKey, 'In Progress');
    saveDatabase(db);

    const linkedNotes = (db.studyNotes || []).filter(n => (n.topicKeys || []).includes(topicKey));
    const relatedProblems = DSA_PROBLEM_BANK.filter(p => p.topicKey === topicKey);
    const relatedCsChallenges = CS_CHALLENGE_BANK.filter(c => c.topicKey === topicKey);
    const revisions = (db.revisionSchedules || []).filter(r => r.topicKey === topicKey);

    res.json({
      topic: meta,
      progress,
      linkedNotes,
      relatedProblems,
      relatedCsChallenges,
      revisions
    });
  });

  app.patch('/api/prep/topic/:topicKey/status', (req, res) => {
    const db = loadDatabase();
    const { topicKey } = req.params;
    const meta = getTopicMetadata(topicKey);
    if (!meta) return res.status(404).json({ error: 'Topic not found.' });

    const { status, confidenceRating, timezoneOffsetMinutes, assessmentPassed, userConfirmedWithActivity, evidenceNote } = req.body || {};
    const result = transitionTopicStatus(db, topicKey, status, {
      confidenceRating,
      timezoneOffsetMinutes,
      practiceDone: Boolean(assessmentPassed),
      userConfirmedWithActivity: Boolean(userConfirmedWithActivity),
      evidenceNote
    });

    if (result.error) {
      return res.status(400).json({ error: result.error, progress: result.progress });
    }

    if (status === 'Learned') {
      logActivity && logActivity(db, 'Learned Topic', 'prep', `${meta.title} completed; 3-day revision scheduled.`);
    }
    saveDatabase(db);
    res.json(result);
  });

  // 4. Personalized Learning Planners (DSA, CS Fundamentals, System Design)
  app.get('/api/prep/plans', (req, res) => {
    const db = loadDatabase();
    const { track } = req.query;
    const plans = (db.learningPlans || []).filter(p => !track || p.track === track);
    res.json({ plans });
  });

  app.post('/api/prep/plans', (req, res) => {
    try {
      const db = loadDatabase();
      const plan = createLearningPlan(db, req.body || {});
      logActivity && logActivity(db, 'Created Plan', 'prep', plan.title);
      saveDatabase(db);
      res.status(201).json({ plan });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.patch('/api/prep/plans/:planId/replan', (req, res) => {
    try {
      const db = loadDatabase();
      const plan = replanExistingPlan(db, req.params.planId, req.body || {});
      saveDatabase(db);
      res.json({ plan });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/prep/plans/:planId/lifecycle', (req, res) => {
    try {
      const db = loadDatabase();
      const { action, confirmedRestart, timezoneOffsetMinutes } = req.body || {};
      const plan = managePlanLifecycle(db, req.params.planId, action, {
        confirmedRestart: Boolean(confirmedRestart),
        timezoneOffsetMinutes
      });
      saveDatabase(db);
      res.json({ plan });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/prep/plans/:planId/days/:dayNumber/complete', (req, res) => {
    try {
      const db = loadDatabase();
      const { timezoneOffsetMinutes, confidenceRating } = req.body || {};
      const resObj = completePlanDayAndTopics(db, req.params.planId, req.params.dayNumber, {
        timezoneOffsetMinutes,
        confidenceRating
      });
      logActivity && logActivity(db, 'Completed Study Day', 'prep', `Day ${resObj.day.dayNumber}: ${resObj.day.title}`);
      saveDatabase(db);
      res.json(resObj);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.patch('/api/prep/plans/:planId/days/:dayNumber/checklist/:itemId', (req, res) => {
    const db = loadDatabase();
    const plan = (db.learningPlans || []).find(p => p.id === req.params.planId);
    if (!plan) return res.status(404).json({ error: 'Plan not found.' });
    const day = (plan.days || []).find(d => Number(d.dayNumber) === Number(req.params.dayNumber));
    if (!day) return res.status(404).json({ error: 'Day not found.' });
    const chk = (day.checklist || []).find(c => c.id === req.params.itemId);
    if (!chk) return res.status(404).json({ error: 'Checklist item not found.' });
    chk.completed = !chk.completed;
    saveDatabase(db);
    res.json({ day, item: chk });
  });

  // 5. Strict Learned-Scope Daily Challenge Engine (DSA & CS)
  app.get('/api/prep/daily-challenge', (req, res) => {
    const db = loadDatabase();
    const track = req.query.track === 'cs' ? 'cs' : 'dsa';
    const tz = req.query.timezoneOffsetMinutes !== undefined ? Number(req.query.timezoneOffsetMinutes) : null;
    const forceRefresh = req.query.refresh === 'true';
    const includeOptionalPreview = req.query.preview === 'true';

    const generated = getOrGenerateDailyChallenge(db, {
      track,
      timezoneOffsetMinutes: tz,
      forceRefresh,
      includeOptionalPreview
    });
    saveDatabase(db);

    const attempts = db.challengeAttempts || [];
    const safeProblems = (generated.problems || []).map(p => {
      const userAttempts = attempts.filter(a => a.problemId === p.id);
      const isSolved = userAttempts.some(a => a.evaluationStatus === 'accepted');
      const hasAttempted = userAttempts.length > 0;
      const {
        referenceSolutionCpp,
        solutionExplanation,
        modelAnswer,
        expectedReasoning,
        commonIncorrectReasoning,
        expectedApproach,
        optimalApproach,
        ...withoutEarlySolution
      } = p;
      return {
        ...withoutEarlySolution,
        userAttemptsCount: userAttempts.length,
        solved: isSolved,
        lastAttempt: userAttempts[0] || null,
        solutionRevealed: isSolved ? (referenceSolutionCpp || solutionExplanation) : null,
        modelAnswerRevealed: isSolved ? (modelAnswer || expectedReasoning || optimalApproach || solutionExplanation || null) : null,
        commonIncorrectReasoningRevealed: isSolved ? (commonIncorrectReasoning || []) : [],
        expectedReasoningRevealed: isSolved ? (expectedReasoning || optimalApproach || null) : null
      };
    });

    res.json({
      challenge: generated.challenge,
      problems: safeProblems,
      optionalPreviewProblems: generated.optionalPreviewProblems,
      recentAttempts: attempts.filter(a => a.track === track).slice(0, 15)
    });
  });

  app.post('/api/prep/daily-challenge/submit', (req, res) => {
    try {
      const db = loadDatabase();
      const result = submitDailyChallengeAttempt(db, req.body || {});
      if (result.attempt.evaluationStatus === 'accepted') {
        logActivity && logActivity(db, 'Solved Challenge', 'prep', `Daily Challenge accepted (${result.attempt.difficulty})`);
      }
      saveDatabase(db);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.get('/api/prep/daily-challenge/solution/:problemId', (req, res) => {
    const bank = req.query.track === 'cs' ? CS_CHALLENGE_BANK : DSA_PROBLEM_BANK;
    const p = bank.find(item => item.id === req.params.problemId);
    if (!p) return res.status(404).json({ error: 'Problem not found.' });
    res.json({
      id: p.id,
      category: p.category || null,
      interviewLevel: p.interviewLevel || null,
      expectedApproach: p.expectedApproach || null,
      optimalApproach: p.optimalApproach || p.solutionExplanation,
      expectedReasoning: p.expectedReasoning || null,
      modelAnswer: p.modelAnswer || null,
      commonIncorrectReasoning: p.commonIncorrectReasoning || [],
      evaluationCriteria: p.evaluationCriteria || [],
      followUpQuestion: p.followUpQuestion || null,
      timeComplexity: p.timeComplexity || null,
      spaceComplexity: p.spaceComplexity || null,
      referenceSolutionCpp: p.referenceSolutionCpp || p.solutionExplanation
    });
  });

  // 6. Revision Center, Spaced Schedules, Personal Notes & Revision Interview Simulator
  app.get('/api/prep/revisions', (req, res) => {
    const db = loadDatabase();
    const tz = req.query.timezoneOffsetMinutes !== undefined ? Number(req.query.timezoneOffsetMinutes) : null;
    const buckets = computeRevisionBuckets(db, tz);
    res.json({
      ...buckets,
      studyNotes: db.studyNotes || [],
      revisionSessions: (db.revisionSessions || []).slice(0, 20),
      topicsCatalog: getAllCurriculumTopics().map(t => ({ topicKey: t.topicKey, title: t.title, track: t.track, subtopics: t.subtopics }))
    });
  });

  app.post('/api/prep/notes', handleNotesMultipartUpload('noteFile'), async (req, res) => {
    try {
      const db = loadDatabase();
      let topicKeys = req.body.topicKeys;
      if (typeof topicKeys === 'string') {
        try { topicKeys = JSON.parse(topicKeys); } catch { topicKeys = topicKeys.split(',').map(s => s.trim()).filter(Boolean); }
      }
      let subtopics = req.body.subtopics;
      if (typeof subtopics === 'string') {
        try { subtopics = JSON.parse(subtopics); } catch { subtopics = subtopics.split(',').map(s => s.trim()).filter(Boolean); }
      }
      const note = await processAndStoreStudyNote(db, {
        file: req.file || null,
        title: req.body.title,
        topicKeys: topicKeys || [],
        subtopics: subtopics || [],
        rawText: req.body.rawText || null
      });
      logActivity && logActivity(db, 'Uploaded Note', 'prep', `Study note "${note.title}" linked to ${(note.topicKeys || []).length} topic(s)`);
      saveDatabase(db);
      res.status(201).json({ note });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/prep/notes/:noteId/replace', handleNotesMultipartUpload('noteFile'), async (req, res) => {
    try {
      const db = loadDatabase();
      let topicKeys = req.body.topicKeys;
      if (typeof topicKeys === 'string') {
        try { topicKeys = JSON.parse(topicKeys); } catch { topicKeys = topicKeys.split(',').map(s => s.trim()).filter(Boolean); }
      }
      const note = await processAndStoreStudyNote(db, {
        file: req.file || null,
        title: req.body.title,
        topicKeys: topicKeys || [],
        rawText: req.body.rawText || null,
        replaceNoteId: req.params.noteId
      });
      saveDatabase(db);
      res.json({ note });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.patch('/api/prep/notes/:noteId', (req, res) => {
    const db = loadDatabase();
    const note = (db.studyNotes || []).find(n => n.id === req.params.noteId);
    if (!note) return res.status(404).json({ error: 'Study note not found.' });
    if (req.body.title !== undefined) note.title = String(req.body.title).trim();
    if (Array.isArray(req.body.topicKeys)) note.topicKeys = req.body.topicKeys;
    if (Array.isArray(req.body.subtopics)) note.subtopics = req.body.subtopics;
    note.updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({ note });
  });

  app.get('/api/prep/notes/:noteId/download', (req, res) => {
    const db = loadDatabase();
    const note = (db.studyNotes || []).find(n => n.id === req.params.noteId);
    if (!note || !note.filePath) return res.status(404).json({ error: 'Study note file not found.' });
    const { notesDir } = getStoragePaths();
    try {
      const abs = safeResolveStoragePath(notesDir, note.filePath);
      if (!fs.existsSync(abs)) return res.status(404).json({ error: 'Study note missing on disk.' });
      res.download(abs, sanitizeDownloadFilename(note.originalFilename || `${note.title}.${note.fileType || 'txt'}`));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete('/api/prep/notes/:noteId', (req, res) => {
    const db = loadDatabase();
    const idx = (db.studyNotes || []).findIndex(n => n.id === req.params.noteId);
    if (idx === -1) return res.status(404).json({ error: 'Study note not found.' });
    const [removed] = db.studyNotes.splice(idx, 1);
    if (removed.filePath) {
      try {
        const { notesDir } = getStoragePaths();
        const abs = safeResolveStoragePath(notesDir, removed.filePath);
        if (fs.existsSync(abs)) fs.unlinkSync(abs);
      } catch {}
    }
    saveDatabase(db);
    res.json({ success: true });
  });

  app.post('/api/prep/revisions/session/start', (req, res) => {
    try {
      const db = loadDatabase();
      const session = startRevisionInterviewSession(db, req.body || {});
      saveDatabase(db);
      res.status(201).json({ session });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/prep/revisions/session/:sessionId/answer', (req, res) => {
    try {
      const db = loadDatabase();
      const result = submitRevisionInterviewTurn(db, req.params.sessionId, req.body || {});
      if (result.completed) {
        logActivity && logActivity(db, 'Completed Revision', 'prep', `${result.session.topicTitle} (${result.session.finalReport?.overallScore || 0}%)`);
      }
      saveDatabase(db);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // 7. Applied Job Preparation & Multi-Turn Mock Interview Simulator
  app.get('/api/prep/applied-jobs', (req, res) => {
    const db = loadDatabase();
    const tz = req.query.timezoneOffsetMinutes !== undefined ? Number(req.query.timezoneOffsetMinutes) : null;
    const prioritized = getPrioritizedAppliedJobs(db, tz);
    res.json({
      appliedJobs: prioritized,
      simulations: (db.interviewSimulations || []).slice(0, 15)
    });
  });

  app.post('/api/prep/applied-jobs/:applicationId/workspace', (req, res) => {
    try {
      const db = loadDatabase();
      const workspace = buildOrGetAppliedJobWorkspace(db, req.params.applicationId, req.body || {});
      saveDatabase(db);
      res.json({ workspace });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.patch('/api/prep/applied-jobs/workspace/:workspaceId/questions/:questionId', (req, res) => {
    const db = loadDatabase();
    const ws = (db.jobPrepWorkspaces || []).find(w => w.id === req.params.workspaceId);
    if (!ws) return res.status(404).json({ error: 'Workspace not found.' });
    const q = (ws.questions || []).find(item => item.id === req.params.questionId);
    if (!q) return res.status(404).json({ error: 'Question not found.' });
    if (req.body.status !== undefined) q.status = req.body.status;
    if (req.body.userNotes !== undefined) q.userNotes = req.body.userNotes;
    if (q.status !== 'unattempted' && !q.completedAt) q.completedAt = new Date().toISOString();
    ws.updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({ question: q });
  });

  app.post('/api/prep/applied-jobs/:applicationId/simulation/start', (req, res) => {
    try {
      const db = loadDatabase();
      const data = startAppliedJobSimulation(db, {
        applicationId: req.params.applicationId,
        ...(req.body || {})
      });
      saveDatabase(db);
      res.status(201).json(data);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/prep/applied-jobs/simulation/:simId/answer', (req, res) => {
    try {
      const db = loadDatabase();
      const data = submitJobSimulationAnswer(db, req.params.simId, req.body || {});
      if (data.completed) {
        logActivity && logActivity(db, 'Mock Interview', 'prep', `${data.simulation.company} simulation: ${data.simulation.overallScore}%`);
      }
      saveDatabase(db);
      res.json(data);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // =========================================================================
  // NEW LEARNING EXPERIENCE, CODING WORKSPACE, JUDGE, HINTS & MASTERY ROUTES
  // =========================================================================

  app.get('/api/prep/judge/capabilities', async (req, res) => {
    const health = await checkJudge0Health();
    res.json({ capabilities: getJudgeCapabilities(), judge0Health: health });
  });

  app.get('/api/prep/judge/health', async (req, res) => {
    const health = await checkJudge0Health();
    res.status(health.reachable ? 200 : 503).json(health);
  });

  app.get('/api/prep/topic/:topicKey/learning', (req, res) => {
    const db = loadDatabase();
    const data = getTopicLearningData(db, req.params.topicKey);
    if (!data) return res.status(404).json({ error: 'Topic not found.' });
    saveDatabase(db);
    res.json(data);
  });

  app.get('/api/prep/topic/:topicKey/problems', (req, res) => {
    const db = loadDatabase();
    const data = getTopicLearningData(db, req.params.topicKey);
    if (!data) return res.status(404).json({ error: 'Topic not found.' });
    res.json({ topicKey: req.params.topicKey, problems: data.stagedProblems });
  });

  app.get('/api/prep/problem/:problemId', (req, res) => {
    const db = loadDatabase();
    const data = getProblemDetail(db, req.params.problemId);
    if (!data) return res.status(404).json({ error: 'Problem not found.' });
    res.json(data);
  });

  app.post('/api/prep/problem/:problemId/run', async (req, res) => {
    try {
      const result = await runCustomCode({
        problemId: req.params.problemId,
        code: req.body?.code || '',
        language: req.body?.language || 'C++',
        stdin: req.body?.stdin || '',
        clientKey: req.ip || 'default'
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/prep/problem/:problemId/draft', (req, res) => {
    const db = loadDatabase();
    const result = saveCodeDraft(db, req.params.problemId, req.body || {});
    if (result.error) return res.status(404).json(result);
    saveDatabase(db);
    res.json(result);
  });

  app.post('/api/prep/problem/:problemId/submit', async (req, res) => {
    try {
      const db = loadDatabase();
      const result = await submitPracticeAttempt(db, req.params.problemId, {
        code: req.body?.code || '',
        language: req.body?.language || 'C++',
        stdin: req.body?.stdin || '',
        dailyChallengeId: req.body?.dailyChallengeId || null,
        elapsedSeconds: req.body?.elapsedSeconds || 0,
        clientKey: req.ip || 'default'
      });
      if (result.error) return res.status(404).json(result);
      saveDatabase(db);
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/prep/problem/:problemId/hint/:level', (req, res) => {
    const db = loadDatabase();
    const result = getProgressiveHint(db, req.params.problemId, req.params.level);
    if (result.error) return res.status(404).json(result);
    saveDatabase(db);
    res.json(result);
  });

  app.post('/api/prep/problem/:problemId/hint/:level', (req, res) => {
    const db = loadDatabase();
    const result = getProgressiveHint(db, req.params.problemId, req.params.level, {
      userCode: req.body?.userCode || '',
      failingCase: req.body?.failingCase || null
    });
    if (result.error) return res.status(404).json(result);
    saveDatabase(db);
    res.json(result);
  });

  app.get('/api/prep/problem/:problemId/submissions', (req, res) => {
    const db = loadDatabase();
    const detail = getProblemDetail(db, req.params.problemId);
    if (!detail) return res.status(404).json({ error: 'Problem not found.' });
    res.json({ submissions: detail.submissions });
  });

  app.get('/api/prep/cs-topic/:topicKey/exercises', (req, res) => {
    const db = loadDatabase();
    const meta = getTopicMetadata(req.params.topicKey);
    if (!meta) return res.status(404).json({ error: 'Topic not found.' });
    res.json({ topicKey: req.params.topicKey, exercises: getCsExercises(db, req.params.topicKey) });
  });

  app.post('/api/prep/cs-exercise/:id/submit', (req, res) => {
    const db = loadDatabase();
    const result = submitCsExercise(db, req.params.id, req.body || {});
    if (result.error) return res.status(404).json(result);
    saveDatabase(db);
    res.json(result);
  });

  app.get('/api/prep/sd-topic/:topicKey/exercises', (req, res) => {
    const db = loadDatabase();
    const meta = getTopicMetadata(req.params.topicKey);
    if (!meta) return res.status(404).json({ error: 'Topic not found.' });
    res.json({ topicKey: req.params.topicKey, exercises: getSdExercises(db, req.params.topicKey) });
  });

  app.post('/api/prep/sd-exercise/:id/submit', (req, res) => {
    const db = loadDatabase();
    const result = submitSdExercise(db, req.params.id, req.body || {});
    if (result.error) return res.status(404).json(result);
    saveDatabase(db);
    res.json(result);
  });

  app.get('/api/prep/topic/:topicKey/mastery', (req, res) => {
    const db = loadDatabase();
    const meta = getTopicMetadata(req.params.topicKey);
    if (!meta) return res.status(404).json({ error: 'Topic not found.' });
    const mastery = computeTopicMastery(db, req.params.topicKey);
    res.json({ mastery, states: MASTERY_STATES });
  });

  app.patch('/api/prep/topic/:topicKey/mastery', (req, res) => {
    const db = loadDatabase();
    const meta = getTopicMetadata(req.params.topicKey);
    if (!meta) return res.status(404).json({ error: 'Topic not found.' });
    const mastery = computeTopicMastery(db, req.params.topicKey);
    saveDatabase(db);
    res.json({ mastery, states: MASTERY_STATES });
  });

  // =========================================================================
  // CUSTOM JOB DESCRIPTION-BASED INTERVIEW PREPARATION
  // =========================================================================

  app.get('/api/prep/custom-jd', (req, res) => {
    const db = loadDatabase();
    const sessions = listCustomJdPrepSessions(db);
    const simulations = (db.interviewSimulations || []).filter(s => s.mode === 'custom_jd').slice(0, 15);
    res.json({ sessions, simulations });
  });

  app.post('/api/prep/custom-jd', (req, res) => {
    try {
      const db = loadDatabase();
      const result = createCustomJdPrepSession(db, {
        ...(req.body || {}),
        sourceType: 'CUSTOM_JD',
        applicationId: null
      });
      if (!result.deduplicated) {
        logActivity && logActivity(db, 'Custom JD Prep', 'prep', `Generated prep workspace for ${result.session.companyName} — ${result.session.jobRole}`);
      }
      saveDatabase(db);
      res.status(result.deduplicated ? 200 : 201).json(result);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.get('/api/prep/custom-jd/:sessionId', (req, res) => {
    const db = loadDatabase();
    const session = getCustomJdPrepSession(db, req.params.sessionId);
    if (!session) return res.status(404).json({ error: 'Custom JD preparation session not found.' });
    res.json({ session });
  });

  app.patch('/api/prep/custom-jd/:sessionId', (req, res) => {
    try {
      const db = loadDatabase();
      const session = updateCustomJdPrepSession(db, req.params.sessionId, req.body || {});
      if (!session) return res.status(404).json({ error: 'Custom JD preparation session not found.' });
      saveDatabase(db);
      res.json({ session });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete('/api/prep/custom-jd/:sessionId', (req, res) => {
    const db = loadDatabase();
    const deleted = deleteCustomJdPrepSession(db, req.params.sessionId);
    if (!deleted) return res.status(404).json({ error: 'Custom JD preparation session not found.' });
    saveDatabase(db);
    res.json({ deleted: true, sessionId: req.params.sessionId });
  });

  app.post('/api/prep/custom-jd/:sessionId/simulation/start', (req, res) => {
    try {
      const db = loadDatabase();
      const data = startCustomJdSimulation(db, req.params.sessionId, req.body || {});
      saveDatabase(db);
      res.status(201).json(data);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/prep/custom-jd/simulation/:simId/answer', (req, res) => {
    try {
      const db = loadDatabase();
      const data = submitJobSimulationAnswer(db, req.params.simId, req.body || {});
      if (data.completed) {
        logActivity && logActivity(db, 'Mock Interview', 'prep', `${data.simulation.company} custom JD simulation: ${data.simulation.overallScore}%`);
      }
      saveDatabase(db);
      res.json(data);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
}
