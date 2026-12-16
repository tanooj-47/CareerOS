import crypto from 'crypto';
import { DSA_PROBLEM_BANK } from '../data/dsaProblemBank.js';
import { CS_CURRICULUM_TOPICS } from '../data/csCurriculum.js';
import { SYSTEM_DESIGN_CURRICULUM_TOPICS } from '../data/systemDesignCurriculum.js';
import { COMPANY_SEED_DIRECTORY } from '../data/companySeedDirectory.js';
import { parseCustomJobDescription, extractDeepJobAnalysis } from './resumeTailoringService.js';
import { extractCategorizedSkills } from './resumeService.js';
import {
  generateQuestionsForJobContext,
  startAppliedJobSimulation,
  submitJobSimulationAnswer,
  PREP_QUESTION_CATEGORIES,
  CONFIGURABLE_INTERVIEW_ROUNDS
} from './appliedJobPrepService.js';

export const CUSTOM_JD_LIMITS = {
  MIN_COMPANY_LEN: 2,
  MAX_COMPANY_LEN: 120,
  MIN_ROLE_LEN: 2,
  MAX_ROLE_LEN: 150,
  MIN_JD_LEN: 40,
  MAX_JD_LEN: 25000
};

function computeJdHash(companyName, jobRole, jobDescription) {
  const norm = `${String(companyName || '').trim().toLowerCase()}::${String(jobRole || '').trim().toLowerCase()}::${String(jobDescription || '').replace(/\s+/g, ' ').trim().toLowerCase()}`;
  return crypto.createHash('sha256').update(norm).digest('hex');
}

export function validateCustomJdInput(input = {}) {
  const companyName = String(input.companyName || input.company || '').trim();
  const jobRole = String(input.jobRole || input.role || '').trim();
  const jobDescription = String(input.jobDescription || input.jd || '').trim();

  if (!companyName || companyName.length < CUSTOM_JD_LIMITS.MIN_COMPANY_LEN) {
    throw new Error('Company name is required (at least 2 characters).');
  }
  if (companyName.length > CUSTOM_JD_LIMITS.MAX_COMPANY_LEN) {
    throw new Error(`Company name must be ${CUSTOM_JD_LIMITS.MAX_COMPANY_LEN} characters or fewer.`);
  }
  if (!jobRole || jobRole.length < CUSTOM_JD_LIMITS.MIN_ROLE_LEN) {
    throw new Error('Job role / designation is required (at least 2 characters).');
  }
  if (jobRole.length > CUSTOM_JD_LIMITS.MAX_ROLE_LEN) {
    throw new Error(`Job role must be ${CUSTOM_JD_LIMITS.MAX_ROLE_LEN} characters or fewer.`);
  }
  if (!jobDescription || jobDescription.length < CUSTOM_JD_LIMITS.MIN_JD_LEN) {
    throw new Error(`Please paste a complete job description (at least ${CUSTOM_JD_LIMITS.MIN_JD_LEN} characters).`);
  }
  if (jobDescription.length > CUSTOM_JD_LIMITS.MAX_JD_LEN) {
    throw new Error(`Job description exceeds the ${CUSTOM_JD_LIMITS.MAX_JD_LEN.toLocaleString()} character limit.`);
  }

  return { companyName, jobRole, jobDescription };
}

function buildDsaRecommendations(db, { roleProfile, allJobTechs, jobDescription }) {
  const jdLower = String(jobDescription || '').toLowerCase();
  const isIntern = Boolean(roleProfile?.isIntern);
  const roleArchetype = roleProfile?.roleArchetype || 'core_sde';
  const progressMap = new Map((db.topicProgress || []).map(p => [p.topicKey, p]));
  const solvedProblemIds = new Set(
    (db.codeSubmissions || [])
      .filter(s => s.status === 'ACCEPTED' || s.verdict === 'Accepted')
      .map(s => s.problemId)
  );

  const scored = DSA_PROBLEM_BANK.map((prob, idx) => {
    let score = 0;
    const text = `${prob.title} ${prob.subtopic || ''} ${prob.topicKey} ${(prob.relatedConcepts || []).join(' ')}`.toLowerCase();

    if (isIntern) {
      if (prob.interviewLevel === 'Internship' || prob.interviewLevel === 'Foundational') score += 25;
      if (prob.difficulty === 'Easy' || prob.difficulty === 'Medium') score += 15;
      if (prob.difficulty === 'Hard') score -= 12;
    } else {
      if (prob.interviewLevel === 'SDE-1' || prob.interviewLevel === 'Medium') score += 20;
    }

    if (roleArchetype === 'backend' || roleArchetype === 'fullstack') {
      if (/(hash|lru|cache|graph|topological|queue|heap|interval|tree|sliding)/.test(text)) score += 18;
    } else if (roleArchetype === 'frontend') {
      if (/(tree|dom|string|hash|array|stack|recursion|dfs|bfs)/.test(text)) score += 18;
    } else if (roleArchetype === 'ai_ml') {
      if (/(matrix|graph|dp|heap|binary search|probability|math)/.test(text)) score += 18;
    }

    for (const tech of allJobTechs) {
      if (text.includes(tech.toLowerCase())) score += 8;
    }
    if (jdLower.includes('graph') && text.includes('graph')) score += 12;
    if (jdLower.includes('tree') && text.includes('tree')) score += 12;
    if (jdLower.includes('dynamic programming') && text.includes('dp')) score += 12;
    if (prob.questionType === 'coding') score += 6;

    return { prob, score, idx };
  })
    .sort((a, b) => (b.score - a.score) || (a.idx - b.idx))
    .slice(0, 8);

  return scored.map(({ prob }) => {
    const tp = progressMap.get(prob.topicKey);
    const isSolved = solvedProblemIds.has(prob.id);
    const practiceStatus = isSolved
      ? 'Solved'
      : tp?.status === 'Mastered'
        ? 'Topic Mastered'
        : tp?.status === 'In Progress'
          ? 'In Progress'
          : 'Not Started';

    let reason = `Builds core ${prob.subtopic || prob.topicKey.replace('dsa_', '').replace(/_/g, ' ')} fluency`;
    if (isIntern) reason += ` suitable for internship-level ${roleArchetype.replace('_', '/')} interviews.`;
    else reason += ` aligned with ${roleArchetype.replace('_', '/')} problem-solving expectations.`;

    return {
      problemId: prob.id,
      title: prob.title,
      difficulty: prob.difficulty,
      interviewLevel: prob.interviewLevel || 'SDE-1',
      topic: prob.subtopic || prob.topicKey.replace(/^dsa_/, '').replace(/_/g, ' '),
      topicKey: prob.topicKey,
      reasonForRecommendation: reason,
      practiceStatus,
      workspaceTarget: {
        section: 'dsa_planner',
        topicKey: prob.topicKey,
        problemId: prob.id
      }
    };
  });
}

function buildCsFundamentalsRecommendations(db, { roleProfile, allJobTechs, jobDescription }) {
  const jdLower = String(jobDescription || '').toLowerCase();
  const roleArchetype = roleProfile?.roleArchetype || 'core_sde';
  const progressMap = new Map((db.topicProgress || []).map(p => [p.topicKey, p]));
  const techBlob = `${allJobTechs.join(' ')} ${jdLower}`.toLowerCase();

  const scored = CS_CURRICULUM_TOPICS.map((topic, idx) => {
    let score = topic.priorityTier === 'core' ? 15 : 5;
    const subj = String(topic.subject || '').toLowerCase();
    const titleLower = String(topic.title || '').toLowerCase();

    if (roleArchetype === 'backend' || roleArchetype === 'fullstack') {
      if (subj.includes('database') || subj.includes('dbms') || subj.includes('operating') || subj.includes('network')) score += 22;
    } else if (roleArchetype === 'frontend') {
      if (subj.includes('network') || subj.includes('object-oriented') || subj.includes('programming') || subj.includes('software')) score += 22;
    } else if (roleArchetype === 'ai_ml') {
      if (subj.includes('operating') || subj.includes('programming') || subj.includes('database')) score += 16;
    } else {
      if (subj.includes('operating') || subj.includes('dbms') || subj.includes('object-oriented')) score += 18;
    }

    if (/(sql|postgres|mysql|database|acid|index)/.test(techBlob) && (subj.includes('dbms') || titleLower.includes('sql'))) score += 15;
    if (/(http|rest|api|grpc|tcp|network|dns|tls)/.test(techBlob) && subj.includes('network')) score += 15;
    if (/(thread|concurren|async|process|linux|docker|memory)/.test(techBlob) && subj.includes('operating')) score += 15;
    if (/(oop|java|c\+\+|design pattern|solid)/.test(techBlob) && subj.includes('object-oriented')) score += 15;

    return { topic, score, idx };
  })
    .sort((a, b) => (b.score - a.score) || (a.idx - b.idx))
    .slice(0, 7);

  return scored.map(({ topic, score }) => {
    const tp = progressMap.get(topic.topicKey);
    const priority = score >= 35 ? 'High' : score >= 22 ? 'Medium' : 'Foundational';
    return {
      topicKey: topic.topicKey,
      subject: topic.subject,
      title: topic.title,
      priority,
      reason: `Prioritized for ${topic.subject} fundamentals relevant to this role's stack and architecture.`,
      keyConcepts: (topic.subtopics || []).slice(0, 4),
      progressStatus: tp?.status || 'Not Started',
      workspaceTarget: {
        section: 'cs_fundamentals',
        topicKey: topic.topicKey
      }
    };
  });
}

function buildSystemDesignRecommendations(db, { roleProfile, allJobTechs, jobDescription }) {
  const jdLower = String(jobDescription || '').toLowerCase();
  const isIntern = Boolean(roleProfile?.isIntern);
  const roleArchetype = roleProfile?.roleArchetype || 'core_sde';
  const progressMap = new Map((db.topicProgress || []).map(p => [p.topicKey, p]));
  const mentionsDistributed = /(distributed|microservice|kafka|sharding|high scale|throughput|system design)/i.test(jdLower);

  const scored = SYSTEM_DESIGN_CURRICULUM_TOPICS.map((topic, idx) => {
    let score = 10;
    const text = `${topic.section} ${topic.title} ${(topic.subtopics || []).join(' ')}`.toLowerCase();

    if (isIntern && !mentionsDistributed) {
      if (topic.minLevel === 'Beginner' || /foundations|api|database|cache|authentication/.test(text)) score += 25;
      else score -= 10;
    }

    if (roleArchetype === 'backend') {
      if (/(api|cache|database|scalab|queue|rate limit|consistency)/.test(text)) score += 20;
    } else if (roleArchetype === 'fullstack') {
      if (/(api|auth|cache|database|cdn|web|client)/.test(text)) score += 20;
    } else if (roleArchetype === 'frontend') {
      if (/(cdn|cache|api|auth|browser|latency|websocket)/.test(text)) score += 20;
    } else if (roleArchetype === 'ai_ml') {
      if (/(pipeline|cache|queue|scalab|latency|storage|api)/.test(text)) score += 18;
    }

    for (const tech of allJobTechs) {
      if (text.includes(tech.toLowerCase())) score += 8;
    }

    return { topic, score, idx };
  })
    .sort((a, b) => (b.score - a.score) || (a.idx - b.idx))
    .slice(0, isIntern && !mentionsDistributed ? 4 : 6);

  return {
    seniorityNote: isIntern && !mentionsDistributed
      ? 'Internship-level scope: focuses on practical API design, data modeling, caching, and client-server fundamentals without forcing heavy distributed-systems trivia.'
      : `Role-calibrated scope (${roleArchetype.replace('_', '/')}): emphasizes scalability, data flow, and production reliability trade-offs.`,
    modules: scored.map(({ topic }) => {
      const tp = progressMap.get(topic.topicKey);
      return {
        topicKey: topic.topicKey,
        section: topic.section,
        title: topic.title,
        level: topic.minLevel || 'Intermediate',
        keySubtopics: (topic.subtopics || []).slice(0, 4),
        apiAndDataFocus: topic.apiDesign || topic.databaseDecisions || '',
        progressStatus: tp?.status || 'Not Started',
        workspaceTarget: {
          section: 'system_design',
          topicKey: topic.topicKey
        }
      };
    })
  };
}

function buildCompanyPreparation(db, { companyName, jobRole, roleProfile, allJobTechs }) {
  const norm = companyName.trim().toLowerCase();
  const discovered = (db.discoveredCompanies || []).find(c =>
    String(c.name || '').trim().toLowerCase() === norm
  );
  const seeded = COMPANY_SEED_DIRECTORY.find(c =>
    String(c.name || '').trim().toLowerCase() === norm
  );
  const verified = discovered || seeded || null;

  const isVerifiedAvailable = Boolean(verified && (verified.industry || verified.careersUrl || verified.atsProvider || verified.description));

  return {
    companyName,
    verifiedInfoAvailable: isVerifiedAvailable,
    disclaimer: isVerifiedAvailable
      ? 'Verified employer metadata below comes from CareerOS’s company directory. Interview questions and prep topics are generated from your JD and role profile—never claimed as actual leaked company questions.'
      : `Verified company-specific details are not in CareerOS's directory for "${companyName}". Below is general role-based preparation tailored to your supplied job description. CareerOS does not invent company-specific interview rounds or internal hiring practices.`,
    verifiedOverview: isVerifiedAvailable ? {
      industry: verified.industry || 'Technology',
      companySize: verified.companySize || verified.size || 'Not disclosed',
      careersUrl: verified.careersUrl || null,
      atsPlatform: verified.atsProvider || null,
      summary: verified.description || `${verified.name} engineering organization listed in CareerOS directory.`
    } : null,
    roleContext: {
      targetRole: jobRole,
      roleArchetype: roleProfile.roleArchetype,
      technologyContext: allJobTechs.slice(0, 8),
      engineeringChallenges: [
        `Applying ${allJobTechs.slice(0, 3).join(', ') || 'core software engineering'} reliably under production constraints.`,
        `Balancing code maintainability, testing, and latency/cost trade-offs for ${jobRole}.`,
        'Communicating clear architectural assumptions and edge-case handling during technical discussions.'
      ]
    }
  };
}

function buildHrPreparation({ companyName, jobRole, allJobTechs, responsibilities }) {
  const topTech = allJobTechs.slice(0, 3).join(', ') || 'your core stack';
  const topResp = responsibilities[0] || `delivering reliable software for ${jobRole}`;
  return {
    guidance: 'Use real experiences, measurable outcomes, and honest reflections from your own projects or coursework. Do not fabricate achievements.',
    questions: [
      {
        id: 'hr_1',
        question: 'Tell me about yourself and what draws you to software engineering.',
        framework: 'Present-Past-Future (60–90 seconds): Current focus/education -> 1–2 concrete engineering projects -> Why this role aligns with your next step.',
        focusPoints: ['Clear narrative', 'Technical ownership', 'Concise pacing']
      },
      {
        id: 'hr_2',
        question: `Why ${companyName}, and why this ${jobRole} position?`,
        framework: `Connect specific aspects of the ${jobRole} responsibilities (${topResp.slice(0, 100)}) with technologies you genuinely enjoy working with (${topTech}).`,
        focusPoints: ['Genuine role alignment', 'Avoid generic flattery', 'Reference JD responsibilities']
      },
      {
        id: 'hr_3',
        question: 'Walk through a challenging technical project you built from scratch or debugged.',
        framework: 'STAR (Situation, Task, Action, Result): Emphasize your individual engineering decisions, trade-offs, and what you tested or measured.',
        focusPoints: ['Personal contribution vs team', 'Debugging methodology', 'Concrete outcome']
      },
      {
        id: 'hr_4',
        question: 'Describe a time you disagreed with a teammate or received critical code-review feedback.',
        framework: 'Focus on objective evidence, active listening, how you resolved the technical disagreement, and what you learned.',
        focusPoints: ['Empathy & professionalism', 'Data-driven resolution', 'Growth mindset']
      },
      {
        id: 'hr_5',
        question: 'What are your strongest technical areas and one area you are actively improving?',
        framework: 'Pair a verified strength with a concrete example, and name a genuine growth area along with the steps you are taking to improve it.',
        focusPoints: ['Self-awareness', 'No disguised-strength clichés', 'Actionable learning plan']
      },
      {
        id: 'hr_6',
        question: 'How do you handle tight deadlines, ambiguous requirements, or shifting priorities?',
        framework: 'Explain how you clarify scope, break down critical-path deliverables, communicate blockers early, and protect code quality.',
        focusPoints: ['Structured triage', 'Proactive communication', 'Ownership']
      }
    ]
  };
}

export function buildCustomRoadmap({
  durationDays = 14,
  companyName,
  jobRole,
  dsaRecommendations = [],
  csFundamentals = [],
  systemDesign = { modules: [] },
  technicalQuestions = [],
  hrPreparation = { questions: [] },
  existingRoadmap = null
}) {
  const days = [7, 14, 30].includes(Number(durationDays)) ? Number(durationDays) : 14;
  const completedMap = new Map(
    (existingRoadmap || []).map(d => [d.day, { completed: Boolean(d.completed), notes: d.notes || '' }])
  );

  const plan = [];
  for (let day = 1; day <= days; day++) {
    const prev = completedMap.get(day);
    const phaseRatio = day / days;
    let topic = '';
    let learningObjectives = [];
    let practiceTasks = [];
    let recommendedQuestions = [];
    let dsaProblems = [];
    let revisionTasks = [];
    let estimatedMinutes = 90;

    if (day === days) {
      topic = `Final Mock Interview & Weak-Area Consolidation (${companyName})`;
      learningObjectives = [
        'Simulate end-to-end interview pacing under realistic time constraints',
        'Review key JD requirements and project narratives'
      ];
      practiceTasks = [
        'Complete 1 full Mock Interview simulation in this workspace',
        'Review STAR stories and role alignment pitch'
      ];
      recommendedQuestions = technicalQuestions.slice(0, 2).map(q => q.topic || q.prompt.slice(0, 70));
      dsaProblems = dsaRecommendations.slice(0, 2).map(d => d.title);
      revisionTasks = ['Re-read personal notes on missed concepts and edge cases'];
      estimatedMinutes = 120;
    } else if (phaseRatio <= 0.4) {
      const dsaItem = dsaRecommendations[(day - 1) % Math.max(1, dsaRecommendations.length)];
      const csItem = csFundamentals[(day - 1) % Math.max(1, csFundamentals.length)];
      topic = dsaItem ? `DSA Core: ${dsaItem.topic} & ${csItem?.subject || 'CS Foundations'}` : 'Core DSA & CS Foundations';
      learningObjectives = [
        `Master pattern intuition for ${dsaItem?.topic || 'core algorithms'}`,
        `Strengthen ${csItem?.title || 'core CS fundamentals'} for ${jobRole}`
      ];
      practiceTasks = [
        dsaItem ? `Solve "${dsaItem.title}" (${dsaItem.difficulty}) without peeking at hints first` : 'Solve 2 foundational DSA problems',
        csItem ? `Review key concepts: ${(csItem.keyConcepts || []).slice(0, 2).join(', ')}` : 'Review CS fundamentals notes'
      ];
      recommendedQuestions = technicalQuestions.slice((day - 1) % Math.max(1, technicalQuestions.length), ((day - 1) % Math.max(1, technicalQuestions.length)) + 2).map(q => q.topic || q.category);
      dsaProblems = dsaItem ? [dsaItem.title] : [];
      revisionTasks = day > 2 ? ['Spend 15 mins reviewing Day ' + Math.max(1, day - 2) + ' pitfalls'] : ['Set up clean coding template & complexity checklist'];
    } else if (phaseRatio <= 0.78) {
      const qIdx = (day - 1) % Math.max(1, technicalQuestions.length);
      const qItem = technicalQuestions[qIdx];
      const sdMods = systemDesign.modules || [];
      const sdItem = sdMods.length > 0 ? sdMods[(day - 1) % sdMods.length] : null;
      const dsaItem = dsaRecommendations[(day - 1) % Math.max(1, dsaRecommendations.length)];
      topic = `${qItem?.category || 'Role Stack'} & ${sdItem ? sdItem.title : 'Architecture Practice'}`;
      learningObjectives = [
        `Articulate trade-offs for ${qItem?.topic || jobRole + ' stack'}`,
        sdItem ? `Design & explain ${sdItem.title}` : 'Practice structured problem breakdown'
      ];
      practiceTasks = [
        qItem ? `Practice & write notes for: ${qItem.topic}` : 'Practice role-specific technical questions',
        sdItem ? `Study ${sdItem.section}: ${(sdItem.keySubtopics || []).slice(0, 2).join(', ')}` : 'Practice debugging & edge-case walkthrough'
      ];
      recommendedQuestions = qItem ? [qItem.topic || qItem.category] : [];
      dsaProblems = dsaItem ? [dsaItem.title] : [];
      revisionTasks = ['Re-attempt 1 previously missed question or concept'];
      estimatedMinutes = 105;
    } else {
      const hrQ = hrPreparation.questions[(day - 1) % Math.max(1, hrPreparation.questions.length)];
      const qItem = technicalQuestions[(day - 1) % Math.max(1, technicalQuestions.length)];
      topic = `Project Deep-Dive, Behavioral & Mock Prep (${companyName})`;
      learningObjectives = [
        'Deliver crisp STAR behavioral answers grounded in real project metrics',
        'Handle follow-up probes on scalability, debugging, and testing'
      ];
      practiceTasks = [
        hrQ ? `Draft & rehearse: "${hrQ.question}"` : 'Rehearse behavioral stories',
        qItem ? `Timed verbal/written answer on ${qItem.topic}` : 'Timed technical explanation'
      ];
      recommendedQuestions = qItem ? [qItem.topic] : [];
      dsaProblems = dsaRecommendations.slice(0, 1).map(d => d.title);
      revisionTasks = ['Review skill-gap checklist & key JD keywords'];
      estimatedMinutes = 90;
    }

    plan.push({
      day,
      title: `Day ${day}: ${topic}`,
      topic,
      learningObjectives,
      practiceTasks,
      recommendedQuestions,
      dsaProblems,
      revisionTasks,
      estimatedMinutes,
      completed: prev ? prev.completed : false,
      notes: prev ? prev.notes : ''
    });
  }

  return plan;
}

export function computeSessionProgress(session) {
  const tq = session.technicalQuestions || [];
  const questionsTotal = tq.length;
  const questionsPracticed = tq.filter(q => q.status && q.status !== 'unattempted').length;
  const roadmap = session.roadmap || [];
  const roadmapTotalDays = roadmap.length;
  const roadmapDaysCompleted = roadmap.filter(d => d.completed).length;

  const qWeight = questionsTotal > 0 ? (questionsPracticed / questionsTotal) * 60 : 0;
  const rWeight = roadmapTotalDays > 0 ? (roadmapDaysCompleted / roadmapTotalDays) * 40 : 0;
  const overallPercent = Math.round(qWeight + rWeight);

  return {
    questionsPracticed,
    questionsTotal,
    roadmapDaysCompleted,
    roadmapTotalDays,
    overallPercent
  };
}

export function listCustomJdPrepSessions(db) {
  const sessions = Array.isArray(db.customPrepSessions) ? db.customPrepSessions : [];
  const sims = Array.isArray(db.interviewSimulations) ? db.interviewSimulations : [];
  return sessions.map(s => ({
    ...s,
    progress: computeSessionProgress(s),
    simulationCount: sims.filter(sim => sim.customSessionId === s.id).length
  }));
}

export function getCustomJdPrepSession(db, sessionId) {
  const session = (db.customPrepSessions || []).find(s => s.id === sessionId);
  if (!session) return null;
  return {
    ...session,
    progress: computeSessionProgress(session)
  };
}

export function createCustomJdPrepSession(db, payload = {}) {
  const { companyName, jobRole, jobDescription } = validateCustomJdInput(payload);
  const preferredLanguage = String(payload.preferredLanguage || 'C++');
  const roadmapDurationDays = [7, 14, 30].includes(Number(payload.roadmapDurationDays))
    ? Number(payload.roadmapDurationDays)
    : 14;
  const regenerate = Boolean(payload.regenerate);

  db.customPrepSessions = Array.isArray(db.customPrepSessions) ? db.customPrepSessions : [];
  const jdHash = computeJdHash(companyName, jobRole, jobDescription);

  if (!regenerate) {
    const existing = db.customPrepSessions.find(s => s.jdHash === jdHash);
    if (existing) {
      return {
        session: getCustomJdPrepSession(db, existing.id),
        deduplicated: true
      };
    }
  }

  // Parse JD using existing deterministic engine from resumeTailoringService
  const parsedOpp = parseCustomJobDescription({
    company: companyName,
    title: jobRole,
    description: jobDescription
  });
  const deepAnalysis = extractDeepJobAnalysis(parsedOpp);
  const categorized = extractCategorizedSkills([...(deepAnalysis.requiredTechnicalSkills || []), ...(deepAnalysis.preferredTechnicalSkills || [])].join(', '));

  const sessionId = `cjd_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const latestResume = (db.originalResumes || []).find(r => r.isDefault) || (db.originalResumes || [])[0] || null;
  const resumeSnap = latestResume?.parsedContent || null;

  const {
    questions,
    roleProfile,
    required,
    preferred,
    allJobTechs
  } = generateQuestionsForJobContext(db, {
    company: companyName,
    jobTitle: jobRole,
    opp: parsedOpp,
    appItem: { title: jobRole, company: companyName, opportunityType: /intern/i.test(jobRole) ? 'internship' : 'fulltime' },
    preferredLanguage,
    revisitFundamentals: false,
    resumeSnap,
    qPrefix: `cjq_${sessionId}`,
    historyScopeId: sessionId
  });

  // Normalize technical questions to include all requested fields clearly
  const technicalQuestions = questions.map(q => ({
    ...q,
    question: q.prompt,
    whyItMatters: q.whyAsked,
    answerFramework: q.solutionOrApproach,
    conceptsToMention: q.expectedConcepts || [],
    followUpQuestions: q.followUps || []
  }));

  // Skill gap analysis against candidate profile/resume (never inventing skills)
  const profileSkills = Array.isArray(db.profile?.skills) ? db.profile.skills : [];
  const resumeSkills = resumeSnap?.skills ? Object.values(resumeSnap.skills).flat().filter(Boolean) : [];
  const candidateSkillSet = new Set([...profileSkills, ...resumeSkills].map(s => String(s).toLowerCase()));
  const matchedProfileSkills = allJobTechs.filter(s => candidateSkillSet.has(s.toLowerCase()));
  const missingSkills = allJobTechs.filter(s => !candidateSkillSet.has(s.toLowerCase()));

  const inferredTopics = [];
  if (roleProfile.isBackendLike) inferredTopics.push('API idempotency, caching, and database indexing trade-offs (inferred from backend role scope)');
  if (roleProfile.isFrontend) inferredTopics.push('Browser rendering performance, state management, and accessibility (inferred from frontend role scope)');
  if (roleProfile.isAiMl) inferredTopics.push('Model evaluation, data leakage prevention, and inference latency (inferred from AI/ML role scope)');
  if (roleProfile.isIntern) inferredTopics.push('Data structures, clean code, and debugging fundamentals (inferred from internship level)');

  const jdAnalysis = {
    companyName,
    jobRole,
    roleArchetype: roleProfile.roleArchetype,
    isIntern: roleProfile.isIntern,
    requiredSkills: required,
    preferredSkills: preferred,
    programmingLanguages: categorized.languages || [],
    frameworksAndTools: Array.from(new Set([...(categorized.frameworks || []), ...(categorized.tools || [])])),
    databaseRequirements: categorized.databases || [],
    experienceRequirements: deepAnalysis.experienceRequirements || [],
    educationRequirements: deepAnalysis.educationalRequirements || [],
    responsibilities: deepAnalysis.responsibilities || [],
    roleExpectations: deepAnalysis.mandatoryQualifications || [],
    keywords: (deepAnalysis.atsKeywords || []).map(k => k.keyword),
    likelyInterviewFocusAreas: [
      ...(allJobTechs.slice(0, 4).map(s => `${s} fundamentals & production usage`)),
      ...inferredTopics.slice(0, 2)
    ],
    explicitRequirements: [...required, ...(deepAnalysis.experienceRequirements || []), ...(deepAnalysis.educationRequirements || [])].slice(0, 12),
    inferredTopics,
    matchedProfileSkills,
    candidateSkillGaps: missingSkills,
    profileAvailable: candidateSkillSet.size > 0,
    editableNotes: ''
  };

  const dsaRecommendations = buildDsaRecommendations(db, { roleProfile, allJobTechs, jobDescription });
  const csFundamentals = buildCsFundamentalsRecommendations(db, { roleProfile, allJobTechs, jobDescription });
  const systemDesign = buildSystemDesignRecommendations(db, { roleProfile, allJobTechs, jobDescription });
  const companyPreparation = buildCompanyPreparation(db, { companyName, jobRole, roleProfile, allJobTechs });
  const hrPreparation = buildHrPreparation({ companyName, jobRole, allJobTechs, responsibilities: jdAnalysis.responsibilities });

  const roadmap = buildCustomRoadmap({
    durationDays: roadmapDurationDays,
    companyName,
    jobRole,
    dsaRecommendations,
    csFundamentals,
    systemDesign,
    technicalQuestions,
    hrPreparation
  });

  const now = new Date().toISOString();
  const session = {
    id: sessionId,
    sourceType: 'CUSTOM_JD',
    applicationId: null,
    companyName,
    jobRole,
    jobDescription,
    jdHash,
    preferredLanguage,
    roadmapDurationDays,
    jdAnalysis,
    technicalQuestions,
    questions: technicalQuestions,
    categories: PREP_QUESTION_CATEGORIES,
    rounds: CONFIGURABLE_INTERVIEW_ROUNDS,
    dsaRecommendations,
    csFundamentals,
    systemDesign,
    companyPreparation,
    hrPreparation,
    roadmap,
    createdAt: now,
    updatedAt: now
  };

  db.customPrepSessions.unshift(session);
  return {
    session: getCustomJdPrepSession(db, sessionId),
    deduplicated: false
  };
}

export function updateCustomJdPrepSession(db, sessionId, updates = {}) {
  const session = (db.customPrepSessions || []).find(s => s.id === sessionId);
  if (!session) return null;

  if (updates.jdAnalysis && typeof updates.jdAnalysis === 'object') {
    session.jdAnalysis = {
      ...session.jdAnalysis,
      ...(updates.jdAnalysis.editableNotes !== undefined ? { editableNotes: String(updates.jdAnalysis.editableNotes) } : {}),
      ...(Array.isArray(updates.jdAnalysis.requiredSkills) ? { requiredSkills: updates.jdAnalysis.requiredSkills } : {}),
      ...(Array.isArray(updates.jdAnalysis.preferredSkills) ? { preferredSkills: updates.jdAnalysis.preferredSkills } : {}),
      ...(Array.isArray(updates.jdAnalysis.likelyInterviewFocusAreas) ? { likelyInterviewFocusAreas: updates.jdAnalysis.likelyInterviewFocusAreas } : {})
    };
  }

  if (updates.questionId) {
    const q = (session.technicalQuestions || []).find(item => item.id === updates.questionId);
    if (!q) throw new Error('Question not found in session.');
    if (updates.status !== undefined) q.status = updates.status;
    if (updates.userNotes !== undefined) q.userNotes = updates.userNotes;
    if (q.status !== 'unattempted' && !q.completedAt) q.completedAt = new Date().toISOString();
  }

  if (updates.roadmapDurationDays && [7, 14, 30].includes(Number(updates.roadmapDurationDays))) {
    const nextDays = Number(updates.roadmapDurationDays);
    if (nextDays !== session.roadmapDurationDays) {
      session.roadmapDurationDays = nextDays;
      session.roadmap = buildCustomRoadmap({
        durationDays: nextDays,
        companyName: session.companyName,
        jobRole: session.jobRole,
        dsaRecommendations: session.dsaRecommendations,
        csFundamentals: session.csFundamentals,
        systemDesign: session.systemDesign,
        technicalQuestions: session.technicalQuestions,
        hrPreparation: session.hrPreparation,
        existingRoadmap: session.roadmap
      });
    }
  }

  if (updates.roadmapDay !== undefined) {
    const dayEntry = (session.roadmap || []).find(d => d.day === Number(updates.roadmapDay));
    if (!dayEntry) throw new Error('Roadmap day not found.');
    if (updates.completed !== undefined) dayEntry.completed = Boolean(updates.completed);
    if (updates.notes !== undefined) dayEntry.notes = String(updates.notes);
    if (updates.topic !== undefined && String(updates.topic).trim()) dayEntry.topic = String(updates.topic).trim();
    if (Array.isArray(updates.practiceTasks)) dayEntry.practiceTasks = updates.practiceTasks;
  }

  session.updatedAt = new Date().toISOString();
  return getCustomJdPrepSession(db, session.id);
}

export function deleteCustomJdPrepSession(db, sessionId) {
  db.customPrepSessions = Array.isArray(db.customPrepSessions) ? db.customPrepSessions : [];
  const idx = db.customPrepSessions.findIndex(s => s.id === sessionId);
  if (idx === -1) return false;
  db.customPrepSessions.splice(idx, 1);
  return true;
}

export function startCustomJdSimulation(db, sessionId, opts = {}) {
  return startAppliedJobSimulation(db, {
    customSessionId: sessionId,
    round: opts.round || 'All',
    preferredLanguage: opts.preferredLanguage || 'C++'
  });
}

export { submitJobSimulationAnswer };
