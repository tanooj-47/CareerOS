import fs from 'fs';
import path from 'path';
import { getStoragePaths } from '../db.js';
import {
  extractDocumentText,
  safeResolveStoragePath,
  sanitizeFilenameBase,
  validateResumeFile
} from './documentService.js';
import {
  addCalendarDays,
  diffCalendarDays,
  getOrCreateTopicProgress,
  getTopicMetadata,
  hasWordBoundaryToken,
  recordWeakConcepts,
  scheduleRevisionRecord,
  toLocalDateString
} from './learningEngineService.js';
import { DSA_PROBLEM_BANK } from '../data/dsaProblemBank.js';
import { CS_CHALLENGE_BANK } from '../data/csCurriculum.js';

export function computeRevisionBuckets(db, timezoneOffsetMinutes = null) {
  const tz = Number.isFinite(Number(timezoneOffsetMinutes))
    ? Number(timezoneOffsetMinutes)
    : new Date().getTimezoneOffset();
  const todayLocal = toLocalDateString(new Date(), tz);

  const dueToday = [];
  const overdue = [];
  const upcoming = [];
  const completed = [];
  const needsAdditional = [];

  for (const r of (db.revisionSchedules || [])) {
    const meta = getTopicMetadata(r.topicKey);
    const enriched = {
      ...r,
      moduleOrSubject: meta?.moduleName || meta?.subject || meta?.section || r.category,
      daysUntilDue: diffCalendarDays(todayLocal, r.dueLocalDate)
    };
    if (r.status === 'completed') {
      completed.push(enriched);
    } else if (r.status === 'needs_extra_revision') {
      needsAdditional.push(enriched);
      if (enriched.daysUntilDue < 0) overdue.push(enriched);
      else if (enriched.daysUntilDue === 0) dueToday.push(enriched);
      else upcoming.push(enriched);
    } else if (enriched.daysUntilDue < 0) {
      overdue.push(enriched);
    } else if (enriched.daysUntilDue === 0) {
      dueToday.push(enriched);
    } else {
      upcoming.push(enriched);
    }
  }

  return {
    todayLocalDate: todayLocal,
    dueToday,
    overdue,
    upcoming,
    completed: completed.sort((a, b) => new Date(b.completedAt || 0) - new Date(a.completedAt || 0)),
    needsAdditional
  };
}

function extractKeywordsFromNotes(text = '') {
  if (!text || text.trim().length < 5) return [];
  const stop = new Set([
    'about', 'above', 'after', 'again', 'always', 'approach', 'based', 'because', 'before',
    'below', 'between', 'case', 'cases', 'code', 'could', 'every', 'example', 'first',
    'found', 'given', 'great', 'method', 'might', 'notes', 'other', 'problem', 'should',
    'since', 'small', 'still', 'study', 'test', 'tests', 'their', 'there', 'these',
    'thing', 'think', 'those', 'through', 'under', 'using', 'where', 'which', 'while', 'would'
  ]);
  const counts = new Map();
  for (const tok of (text.toLowerCase().match(/\b[a-z][a-z0-9_+-]{3,}\b/g) || [])) {
    if (stop.has(tok)) continue;
    counts.set(tok, (counts.get(tok) || 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([w]) => w);
}

export async function processAndStoreStudyNote(db, { file, title, topicKeys = [], subtopics = [], rawText = null, replaceNoteId = null }) {
  const { notesDir } = getStoragePaths();
  db.studyNotes = Array.isArray(db.studyNotes) ? db.studyNotes : [];

  let storedFilename = null;
  let relativeFilePath = null;
  let fileType = 'txt';
  let fileSize = 0;
  let originalFilename = title ? `${sanitizeFilenameBase(title)}.txt` : 'StudyNotes.txt';
  let extractedText = '';
  let extractionStatus = 'PARSED';
  let extractionMessage = 'Extracted cleanly.';

  if (file) {
    const check = validateResumeFile(file.path, file.originalname, file.mimetype);
    if (!check.valid) {
      try { fs.unlinkSync(file.path); } catch {}
      throw new Error(check.error);
    }
    fileType = check.fileType || path.extname(file.originalname || '').toLowerCase().replace('.', '') || 'txt';
    fileSize = check.fileSize || file.size || 0;
    originalFilename = file.originalname;
    storedFilename = `${Date.now()}-${sanitizeFilenameBase(originalFilename)}.${fileType}`;
    relativeFilePath = storedFilename;
    const destAbs = safeResolveStoragePath(notesDir, relativeFilePath);
    fs.copyFileSync(file.path, destAbs);
    try { fs.unlinkSync(file.path); } catch {}

    const ex = await extractDocumentText(destAbs, fileType);
    extractedText = ex.text || '';
    extractionStatus = ex.parsingStatus || (extractedText.length > 20 ? 'PARSED' : 'FAILED');
    extractionMessage = ex.error || ex.warnings?.[0] || extractionMessage;
  } else if (typeof rawText === 'string' && rawText.trim().length > 0) {
    extractedText = rawText.trim();
    fileSize = Buffer.byteLength(extractedText, 'utf-8');
    storedFilename = `${Date.now()}-${sanitizeFilenameBase(title || 'Notes')}.md`;
    relativeFilePath = storedFilename;
    fileType = 'md';
    fs.writeFileSync(safeResolveStoragePath(notesDir, relativeFilePath), extractedText, 'utf-8');
  } else {
    throw new Error('Provide either a study notes file (.pdf, .docx, .txt, .md) or note text content.');
  }

  const cleanTopicKeys = Array.from(new Set((Array.isArray(topicKeys) ? topicKeys : [topicKeys]).filter(Boolean)));
  const cleanSubtopics = Array.from(new Set((Array.isArray(subtopics) ? subtopics : [subtopics]).filter(Boolean)));
  const canUseForQuestions = extractionStatus !== 'FAILED' && extractedText.trim().length >= 20;
  const keywords = canUseForQuestions ? extractKeywordsFromNotes(extractedText) : [];

  if (replaceNoteId) {
    const existing = db.studyNotes.find(n => n.id === replaceNoteId);
    if (!existing) throw new Error('Study note not found to replace.');
    if (existing.filePath) {
      try {
        const oldAbs = safeResolveStoragePath(notesDir, existing.filePath);
        if (fs.existsSync(oldAbs)) fs.unlinkSync(oldAbs);
      } catch {}
    }
    existing.title = title || existing.title || originalFilename;
    existing.originalFilename = originalFilename;
    existing.storedFilename = storedFilename;
    existing.filePath = relativeFilePath;
    existing.fileType = fileType;
    existing.fileSize = fileSize;
    existing.topicKeys = cleanTopicKeys.length > 0 ? cleanTopicKeys : existing.topicKeys;
    existing.subtopics = cleanSubtopics.length > 0 ? cleanSubtopics : existing.subtopics;
    existing.extractionStatus = extractionStatus;
    existing.extractionMessage = canUseForQuestions
      ? extractionMessage
      : 'Could not extract readable text from file; note stored but excluded from question generation.';
    existing.extractedText = canUseForQuestions ? extractedText.slice(0, 12000) : '';
    existing.extractedKeywords = keywords;
    existing.summaryPreview = canUseForQuestions ? extractedText.slice(0, 320) : 'Text extraction failed — no automated claims made.';
    existing.updatedAt = new Date().toISOString();
    return existing;
  }

  const noteRecord = {
    id: `note_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    title: title || originalFilename.replace(/\.[^/.]+$/, ''),
    originalFilename,
    storedFilename,
    filePath: relativeFilePath,
    fileType,
    fileSize,
    topicKeys: cleanTopicKeys,
    subtopics: cleanSubtopics,
    extractionStatus,
    extractionMessage: canUseForQuestions
      ? extractionMessage
      : 'Could not extract readable text from file; note stored but excluded from question generation.',
    extractedText: canUseForQuestions ? extractedText.slice(0, 12000) : '',
    extractedKeywords: keywords,
    summaryPreview: canUseForQuestions ? extractedText.slice(0, 320) : 'Text extraction failed — no automated claims made.',
    uploadedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  db.studyNotes.unshift(noteRecord);
  for (const tk of cleanTopicKeys) {
    const p = getOrCreateTopicProgress(db, tk);
    p.updatedAt = new Date().toISOString();
  }
  return noteRecord;
}

export function startRevisionInterviewSession(db, { scheduleId = null, topicKey = null }) {
  db.revisionSchedules = Array.isArray(db.revisionSchedules) ? db.revisionSchedules : [];
  db.revisionSessions = Array.isArray(db.revisionSessions) ? db.revisionSessions : [];

  const schedule = scheduleId
    ? db.revisionSchedules.find(s => s.id === scheduleId)
    : db.revisionSchedules.find(s => s.topicKey === topicKey && s.status !== 'completed');

  const resolvedTopicKey = topicKey || schedule?.topicKey;
  if (!resolvedTopicKey) throw new Error('Specify a valid topicKey or revision scheduleId.');

  const meta = getTopicMetadata(resolvedTopicKey);
  if (!meta) throw new Error(`Unknown curriculum topic: ${resolvedTopicKey}`);

  const prog = getOrCreateTopicProgress(db, resolvedTopicKey);
  if (prog.status !== 'Mastered') {
    prog.status = 'Revising';
    prog.updatedAt = new Date().toISOString();
  }

  // Gather parsed uploaded personal notes grounded ONLY in successfully extracted files
  const relevantNotes = (db.studyNotes || []).filter(
    n => (n.topicKeys || []).includes(resolvedTopicKey) && n.extractionStatus !== 'FAILED' && (n.extractedText || '').length >= 20
  );

  // Gather previously failed challenge questions on this topic
  const failedProblems = (db.challengeAttempts || [])
    .filter(a => a.topicKey === resolvedTopicKey && a.evaluationStatus !== 'accepted')
    .map(a => a.problemId);

  const failedTitles = [];
  for (const pid of failedProblems) {
    const p = DSA_PROBLEM_BANK.find(x => x.id === pid) || CS_CHALLENGE_BANK.find(x => x.id === pid);
    if (p) failedTitles.push(p.title);
  }

  const questionQueue = [];

  // 1. Deep Conceptual / Counterexample Question from official material
  if (meta.conceptualChallenge) {
    questionQueue.push({
      id: `rq_concept_${Date.now()}`,
      questionType: 'Counterexample & Invariant Reasoning',
      prompt: meta.conceptualChallenge.prompt,
      expectedConcepts: meta.conceptualChallenge.expectedInsights || meta.subtopics.slice(0, 3),
      idealExplanation: meta.conceptualChallenge.explanation,
      groundedIn: 'Official CareerOS Deep-Dive Curriculum'
    });
  } else if (meta.practiceQuestions && meta.practiceQuestions.length > 0) {
    questionQueue.push({
      id: `rq_cs_${Date.now()}`,
      questionType: 'Internal Mechanism & Trade-off',
      prompt: meta.practiceQuestions[0],
      expectedConcepts: meta.subtopics.slice(0, 4),
      idealExplanation: meta.explanation,
      groundedIn: 'Official Curriculum & Real-World Scenario'
    });
  }

  // 2. Personal Uploaded Study Notes Integration (NEVER claim if unparsed!)
  if (relevantNotes.length > 0) {
    const topNote = relevantNotes[0];
    const focusTerms = (topNote.extractedKeywords || []).slice(0, 4);
    const snippetLine = (topNote.extractedText || '')
      .split(/\r?\n/)
      .map(s => s.trim())
      .find(s => s.length >= 30) || topNote.summaryPreview;
    questionQueue.push({
      id: `rq_notes_${Date.now()}`,
      questionType: 'Personal Notes Probe & Application',
      prompt: `Your uploaded notes "${topNote.title}" highlight: "${snippetLine.slice(0, 160)}". Explain the underlying mechanism behind these concepts (${focusTerms.join(', ') || meta.title}), an edge case where naive assumptions break, and when you would avoid this approach.`,
      expectedConcepts: [...focusTerms, ...(meta.subtopics.slice(0, 2))],
      idealExplanation: `Strong answers connect your study notes directly to edge-case correctness, asymptotic/system trade-offs, and concrete failure scenarios: ${(meta.commonMistakes || []).join('; ') || meta.explanation.slice(0, 220)}`,
      groundedIn: `Uploaded Note: ${topNote.originalFilename}`,
      noteExcerpt: snippetLine.slice(0, 200)
    });
  } else {
    questionQueue.push({
      id: `rq_mistake_${Date.now()}`,
      questionType: 'Debug & Common Trap Analysis',
      prompt: `Analyze the most critical pitfall or bottleneck in "${meta.title}": ${
        meta.commonMistakes?.[0] || meta.practiceQuestions?.[1] || meta.failureScenariosAndTradeoffs || 'Identify where a standard implementation fails under boundary or scale stress and how you fix it.'
      }`,
      expectedConcepts: [...(meta.commonMistakes || []), ...(meta.edgeCases || []), ...meta.subtopics.slice(0, 2)],
      idealExplanation: `${(meta.commonMistakes || []).join(' | ') || meta.explanation.slice(0, 260)}`,
      groundedIn: failedTitles.length > 0 ? `Prior Weak Attempt (${failedTitles[0]})` : 'Common Interview Traps'
    });
  }

  // 3. Complexity / Real Scenario / Weak Concept Recovery Question
  const weakAreaFocus = (prog.weakConcepts || []).length > 0
    ? `Specifically address previously flagged gap: ${prog.weakConcepts.join(', ')}. `
    : '';
  questionQueue.push({
    id: `rq_scenario_${Date.now()}`,
    questionType: 'Applied Interview Scenario & Complexity',
    prompt: `${weakAreaFocus}Suppose an interviewer gives constraint pressure or failure conditions around "${meta.title}" (${meta.complexity ? `${meta.complexity.time}, ${meta.complexity.space}` : meta.section || meta.subject}). Contrast two competing approaches, state exact complexity/trade-offs, and walk through one non-trivial edge case.`,
    expectedConcepts: [
      ...(meta.subtopics || []).slice(0, 3),
      meta.comparisonWithRelated || meta.databaseDecisions || meta.whenToUse || 'trade-off'
    ].filter(Boolean),
    idealExplanation: meta.comparisonWithRelated || meta.databaseDecisions || meta.explanation.slice(0, 280),
    groundedIn: (prog.weakConcepts || []).length > 0 ? 'Targeted Weak Concept Recovery' : 'Comparison & Trade-off Synthesis'
  });

  const session = {
    id: `revsess_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    scheduleId: schedule?.id || null,
    topicKey: resolvedTopicKey,
    track: meta.track,
    topicTitle: meta.title,
    usedPersonalNotes: relevantNotes.map(n => ({ id: n.id, filename: n.originalFilename, keywords: n.extractedKeywords })),
    status: 'in_progress',
    currentIndex: 0,
    questionQueue,
    turns: [],
    finalReport: null,
    startedAt: new Date().toISOString(),
    completedAt: null
  };

  db.revisionSessions.unshift(session);
  return session;
}

export function evaluateRevisionResponseText(answerText = '', expectedConcepts = []) {
  const clean = String(answerText || '').trim();
  const lower = clean.toLowerCase();
  const words = clean.split(/\s+/).filter(Boolean).length;

  // Word-boundary token evaluation (avoids false substring credits like "unordered_map" -> "map" or "hashes" -> "anti-hash")
  const conceptChecks = (expectedConcepts || []).map(c => {
    const rawLower = String(c).toLowerCase();
    const tokens = rawLower
      .split(/[^a-z0-9_/+.-]+/)
      .filter(t => t.length >= 3 && !['the', 'and', 'for', 'with', 'into', 'from', 'vs'].includes(t));
    const matchedTokens = tokens.filter(tok => hasWordBoundaryToken(lower, tok));
    const needed = tokens.length <= 1 ? 1 : tokens.length === 2 ? 2 : Math.min(3, Math.ceil(tokens.length * 0.5));
    const hit = words >= 10 && matchedTokens.length >= needed;
    return { concept: c, hit };
  });

  const hitCount = conceptChecks.filter(x => x.hit).length;
  const totalConcepts = Math.max(1, conceptChecks.length);
  const conceptRatio = hitCount / totalConcepts;

  const hasReasoningMarkers = /\b(because|since|therefore|thus|implies|causes|prevents|trade-off|whereas|instead|complexity|o\(|invariant|boundary|counterexample|overflow|race|lock|index)\b/i.test(clean);

  let score = Math.round(conceptRatio * 68 + (words >= 25 ? 18 : words >= 10 ? 10 : 2) + (hasReasoningMarkers ? 14 : 0));
  if (words < 5) score = Math.min(score, 15);
  score = Math.max(0, Math.min(100, score));

  const understood = conceptChecks.filter(x => x.hit).map(x => x.concept);
  const missing = conceptChecks.filter(x => !x.hit).map(x => x.concept);

  return {
    score,
    correctnessRating: score >= 75 ? 'Strong' : score >= 50 ? 'Partial' : 'Needs Review',
    depthRating: hasReasoningMarkers && words >= 25 ? 'Interview-Ready Depth' : words >= 12 ? 'Moderate Detail' : 'Surface / Brief',
    conceptsUnderstood: understood,
    missingConcepts: missing,
    followUpQuestion: missing.length > 0
      ? `You covered ${understood.length} aspect(s), but missed: "${missing[0]}". Can you specifically explain that part and how it changes edge-case or complexity behavior?`
      : 'Good start — now justify one concrete failure scenario or input boundary where even this design requires careful guarding.'
  };
}

export function submitRevisionInterviewTurn(db, sessionId, { answer = '', followUpAnswer = null, confidenceRating = null, timezoneOffsetMinutes = null }) {
  const session = (db.revisionSessions || []).find(s => s.id === sessionId);
  if (!session) throw new Error('Revision session not found.');
  if (session.status === 'completed') return { session, completed: true };

  const currentQ = session.questionQueue[session.currentIndex];
  if (!currentQ) throw new Error('No pending revision question.');

  const combinedAnswer = followUpAnswer ? `${answer}\n${followUpAnswer}` : answer;
  const evalRes = evaluateRevisionResponseText(combinedAnswer, currentQ.expectedConcepts);

  session.turns.push({
    questionIndex: session.currentIndex,
    questionId: currentQ.id,
    questionType: currentQ.questionType,
    prompt: currentQ.prompt,
    groundedIn: currentQ.groundedIn,
    userAnswer: answer,
    followUpPrompt: evalRes.followUpQuestion,
    followUpAnswer: followUpAnswer || null,
    score: evalRes.score,
    correctnessRating: evalRes.correctnessRating,
    depthRating: evalRes.depthRating,
    conceptsUnderstood: evalRes.conceptsUnderstood,
    missingConcepts: evalRes.missingConcepts,
    explanation: currentQ.idealExplanation,
    answeredAt: new Date().toISOString()
  });

  session.currentIndex += 1;

  if (session.currentIndex >= session.questionQueue.length) {
    session.status = 'completed';
    session.completedAt = new Date().toISOString();

    const avgScore = Math.round(
      session.turns.reduce((sum, t) => sum + (t.score || 0), 0) / Math.max(1, session.turns.length)
    );

    const conceptsUnderstood = Array.from(new Set(session.turns.flatMap(t => t.conceptsUnderstood)));
    const allMissing = Array.from(new Set(session.turns.flatMap(t => t.missingConcepts)));
    const incorrectTurns = session.turns.filter(t => t.score < 50);
    const partialTurns = session.turns.filter(t => t.score >= 50 && t.score < 75);

    const needsExtra = avgScore < 65;
    let nextSchedule = null;

    const prog = getOrCreateTopicProgress(db, session.topicKey);
    prog.revisionCycleCount = (prog.revisionCycleCount || 0) + 1;
    prog.lastRevisionAt = session.completedAt;
    if (confidenceRating) prog.confidenceRating = Math.max(1, Math.min(5, Number(confidenceRating)));

    if (session.scheduleId) {
      const sched = (db.revisionSchedules || []).find(s => s.id === session.scheduleId);
      if (sched) {
        sched.status = 'completed';
        sched.completedAt = session.completedAt;
        sched.score = avgScore;
      }
    }

    if (needsExtra) {
      // Weak performance triggers additional practice & adaptive follow-up revision (+2 days)
      recordWeakConcepts(db, session.topicKey, allMissing.slice(0, 4), true);
      const added = scheduleRevisionRecord(db, session.topicKey, {
        learnedAt: session.completedAt,
        timezoneOffsetMinutes,
        delayDays: 2,
        allowDuplicateOnSameDay: true,
        triggerReason: `Adaptive reinforcement scheduled (+2 days) due to revision score ${avgScore}%`
      });
      nextSchedule = added.schedule;
      if (nextSchedule) nextSchedule.status = 'needs_extra_revision';
    } else {
      // Good revision updates mastery evidence if user performed strongly (>=80) with clean conceptual score
      if (avgScore >= 80 && allMissing.length <= 1) {
        prog.status = 'Mastered';
        prog.masteredAt = session.completedAt;
        prog.weakConcepts = [];
      } else {
        prog.status = 'Learned';
      }
      // Schedule next spaced interval (+7 days)
      const added = scheduleRevisionRecord(db, session.topicKey, {
        learnedAt: session.completedAt,
        timezoneOffsetMinutes,
        delayDays: 7,
        allowDuplicateOnSameDay: true,
        triggerReason: `Cycle ${prog.revisionCycleCount} reinforcement (+7 days) after ${avgScore}% revision score`
      });
      nextSchedule = added.schedule;
    }

    session.finalReport = {
      overallScore: avgScore,
      conceptsUnderstood,
      partiallyUnderstood: partialTurns.map(t => t.questionType),
      misconceptions: allMissing,
      incorrectAnswers: incorrectTurns.map(t => ({ prompt: t.prompt, score: t.score })),
      strongAreas: conceptsUnderstood.slice(0, 5),
      weakAreas: allMissing.slice(0, 5),
      recommendedNextRevision: nextSchedule ? {
        dueLocalDate: nextSchedule.dueLocalDate,
        reason: nextSchedule.triggerReason
      } : null,
      summaryVerdict: needsExtra
        ? `Scored ${avgScore}% — flagged weak concepts for extra practice and scheduled an accelerated 2-day follow-up revision.`
        : `Scored ${avgScore}% — solid conceptual recall. Scheduled follow-up spaced check in 7 days.`
    };
  }

  return { session, completed: session.status === 'completed' };
}
