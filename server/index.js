import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { loadDatabase, saveDatabase, initDatabaseFromPostgres } from './db.js';
import { flushPostgresSync, getPostgresSyncStatus } from './db/postgresSync.js';
import { closePgPool, initPgPool } from './db/postgresPool.js';

// Load local .env into process.env (skipped in test mode so tests remain isolated)
if (process.env.NODE_ENV !== 'test') {
  try {
    const envPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.env');
    if (fs.existsSync(envPath)) {
      const lines = fs.readFileSync(envPath, 'utf-8').split(/\r?\n/);
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx > 0) {
          const key = trimmed.slice(0, eqIdx).trim();
          const val = trimmed.slice(eqIdx + 1).trim();
          if (!(key in process.env)) {
            process.env[key] = val;
          }
        }
      }
    }
  } catch (err) {
    console.warn('Warning: could not parse .env file:', err.message);
  }
}
import { registerResumeRoutes } from './routes/resumeRoutes.js';
import { registerPrepRoutes } from './routes/prepRoutes.js';
import authRoutes from './routes/authRoutes.js';
import { attachAuthContext, requireAuth, requireCsrf } from './middleware/authMiddleware.js';
import { isPostgresConfigured } from './db/postgresPool.js';
import { isCloudStorageConfigured } from './services/storageService.js';
import { analyzeGitHubProfile } from './services/githubService.js';
import {
  computeRecommendations,
  computeOpportunityMatch,
  decorateOpportunityWithEvaluation,
  computePriorityRankScore
} from './services/recommendationService.js';
import { IngestionService, normalizeTitle, normalizeUrl } from './services/ingestionService.js';
import { SourceRegistry } from './services/jobSources/SourceRegistry.js';
import { SyncSchedulerService } from './services/schedulerService.js';
import { computePreparationAnalytics } from './services/learningEngineService.js';
import { verifyOpportunity, isSafeUrl, VERIFICATION_STATUS } from './services/linkVerifier.js';
import { buildDeadlineReminders } from './services/deadlineService.js';
import { checkJudge0Health } from './services/judgeService.js';
import {
  getCompanyCoverageDashboard,
  normalizeCompanyName,
  recomputeCompanyStats,
  runCompanyDiscoveryPass
} from './services/companyDiscoveryService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;
app.set('trust proxy', 1);

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const allowedOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);
app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    if (process.env.NODE_ENV !== 'production' && allowedOrigins.length === 0) {
      return callback(null, true);
    }
    return callback(new Error('Origin not permitted by CORS policy'));
  },
  credentials: true
}));

// Global lightweight API rate limiter (skipped in test mode)
const apiRateMap = new Map();
app.use('/api', (req, res, next) => {
  if (process.env.NODE_ENV === 'test') return next();
  const limit = Number(process.env.ORBIT_API_RATE_LIMIT_PER_MIN || 300);
  const ip = req.ip || 'default';
  const now = Date.now();
  const bucket = apiRateMap.get(ip) || { count: 0, resetAt: now + 60000 };
  if (now > bucket.resetAt) {
    bucket.count = 0;
    bucket.resetAt = now + 60000;
  }
  bucket.count++;
  apiRateMap.set(ip, bucket);
  if (bucket.count > limit) {
    return res.status(429).json({ error: 'Rate limit exceeded. Please retry shortly.' });
  }
  return next();
});

// Lightweight in-flight request concurrency guard for free-tier memory protection
let inFlightApiRequests = 0;
app.use('/api', (req, res, next) => {
  if (process.env.NODE_ENV === 'test' || req.path === '/health') return next();
  const maxConcurrent = Number(process.env.ORBIT_MAX_CONCURRENT_REQUESTS || 24);
  if (inFlightApiRequests >= maxConcurrent) {
    res.setHeader('Retry-After', '2');
    return res.status(503).json({ error: 'Server busy. Please retry shortly.' });
  }
  inFlightApiRequests += 1;
  let decremented = false;
  const done = () => {
    if (!decremented) {
      decremented = true;
      inFlightApiRequests = Math.max(0, inFlightApiRequests - 1);
    }
  };
  res.on('finish', done);
  res.on('close', done);
  return next();
});

app.use(express.json({ limit: '5mb' }));
app.use('/api', attachAuthContext);
app.use('/api/auth', authRoutes);

// Enforce authentication & CSRF protection on all user-private API routes
app.use('/api', (req, res, next) => {
  const p = req.path || '/';
  const isPublicRead =
    req.method === 'GET' &&
    (p === '/health' ||
      p === '/prep/judge/health' ||
      p === '/opportunities' ||
      p.startsWith('/opportunities/') ||
      p === '/sources' ||
      p.startsWith('/sources/'));
  if (p.startsWith('/auth') || isPublicRead) {
    return next();
  }
  if (p === '/opportunities/sync' && req.user?.isDemo) {
    return res.status(403).json({ error: 'Demo accounts cannot trigger global catalog synchronization.' });
  }
  return requireAuth(req, res, () => requireCsrf(req, res, next));
});

app.get('/api/health', async (req, res) => {
  const j0 = await checkJudge0Health().catch(() => ({ configured: false, reachable: false, status: 'ERROR' }));
  let dbHealth = { configured: isPostgresConfigured(), reachable: false, status: isPostgresConfigured() ? 'UNKNOWN' : 'JSON_LOCAL' };
  if (isPostgresConfigured()) {
    try {
      const pool = await initPgPool();
      await pool.query('SELECT 1');
      const syncMeta = getPostgresSyncStatus();
      dbHealth = {
        configured: true,
        reachable: true,
        status: syncMeta.lastSyncError ? 'DEGRADED' : 'HEALTHY',
        lastSyncSuccessAt: syncMeta.lastSyncSuccessAt,
        consecutiveSyncFailures: syncMeta.consecutiveFailures
      };
    } catch {
      dbHealth = { configured: true, reachable: false, status: 'UNREACHABLE' };
    }
  }
  const healthy = !dbHealth.configured || dbHealth.reachable;
  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'ok' : 'degraded',
    uptimeSeconds: Math.round(process.uptime()),
    environment: process.env.NODE_ENV || 'development',
    persistenceMode: isPostgresConfigured() ? 'postgres+json-sync' : 'json-file',
    database: dbHealth,
    storage: {
      provider: isCloudStorageConfigured() ? 's3' : 'local',
      persistentCloudConfigured: isCloudStorageConfigured()
    },
    customDbPathConfigured: Boolean(process.env.ORBIT_DB_FILE),
    customUploadsDirConfigured: Boolean(process.env.ORBIT_UPLOADS_DIR),
    schedulerRunning: syncScheduler.running,
    judge0: {
      configured: Boolean(j0.configured),
      reachable: Boolean(j0.reachable),
      status: j0.status || 'UNKNOWN'
    }
  });
});

// Initialize Ingestion Engine & Background Sync Scheduler
const sourceRegistry = new SourceRegistry();
const ingestionService = new IngestionService(sourceRegistry);
export const syncScheduler = new SyncSchedulerService(ingestionService, sourceRegistry);

// Log helper
function logActivity(db, action, type, title) {
  const newActivity = {
    id: `act_${Date.now()}`,
    action,
    type,
    title,
    timestamp: new Date().toISOString()
  };
  db.activityLog = [newActivity, ...(db.activityLog || [])].slice(0, 30);
}

// -------------------------------------------------------------
// 1. STATS & DASHBOARD OVERVIEW
// -------------------------------------------------------------
app.get('/api/stats', (req, res) => {
  const db = loadDatabase();
  const allOpps = db.opportunities || [];
  const evaluatedOpps = allOpps.map(o => decorateOpportunityWithEvaluation(o, db.profile));
  const now = Date.now();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

  // Pipeline counts
  const stageCounts = {
    Interested: 0,
    Saved: 0,
    Preparing: 0,
    Applied: 0,
    Assessment: 0,
    Interview: 0,
    "HR Round": 0,
    Offer: 0,
    Rejected: 0,
    Withdrawn: 0
  };
  let applicationsInProgress = 0;
  let interviewsScheduled = 0;
  const closedAppStages = new Set(['Offer', 'Rejected', 'Withdrawn']);

  (db.applications || []).forEach(appItem => {
    if (stageCounts[appItem.stage] !== undefined) {
      stageCounts[appItem.stage]++;
    }
    if (!closedAppStages.has(appItem.stage)) {
      applicationsInProgress++;
    }
    if (appItem.stage === 'Interview' || appItem.stage === 'HR Round' || appItem.interviewDate) {
      interviewsScheduled++;
    }
  });

  // Verification & eligibility breakdown computed accurately from real DB records
  let verifiedActiveCount = 0;
  let verifiedClosedCount = 0;
  let expiredCount = 0;
  let brokenCount = 0;
  let unknownCount = 0;
  let needsReviewCount = 0;

  let eligibleCount = 0;
  let unknownEligibilityCount = 0;
  let ineligibleCount = 0;
  let highCompatibilityCount = 0;
  let newlyDiscoveredCount = 0;

  const upcomingDeadlinesList = [];
  const intentOppIds = new Set((db.applicationIntents || []).map(i => i.opportunityId).filter(Boolean));
  const intentAppIds = new Set((db.applicationIntents || []).map(i => i.applicationId).filter(Boolean));
  const oppsById = new Map(evaluatedOpps.map(o => [o.id, o]));
  const appsByOppId = new Map();
  (db.applications || []).forEach(a => {
    if (a.opportunityId && !appsByOppId.has(a.opportunityId)) appsByOppId.set(a.opportunityId, a);
  });

  evaluatedOpps.forEach(o => {
    const st = o.verificationStatus || VERIFICATION_STATUS.UNKNOWN;
    if (st === VERIFICATION_STATUS.VERIFIED_ACTIVE) verifiedActiveCount++;
    else if (st === VERIFICATION_STATUS.VERIFIED_CLOSED) verifiedClosedCount++;
    else if (st === VERIFICATION_STATUS.EXPIRED) expiredCount++;
    else if (st === VERIFICATION_STATUS.BROKEN_LINK) brokenCount++;
    else if (st === VERIFICATION_STATUS.NEEDS_REVIEW) needsReviewCount++;
    else unknownCount++;

    const isActionable = st !== VERIFICATION_STATUS.BROKEN_LINK && st !== VERIFICATION_STATUS.VERIFIED_CLOSED && st !== VERIFICATION_STATUS.EXPIRED;

    if (o.eligibilityStatus === 'ELIGIBLE' && isActionable) eligibleCount++;
    else if (o.eligibilityStatus === 'UNKNOWN' && isActionable) unknownEligibilityCount++;
    else if (o.eligibilityStatus === 'INELIGIBLE') ineligibleCount++;

    if (isActionable && o.compatibilityScore >= 70 && (o.roleCategory || '') !== 'Non-Engineering') {
      highCompatibilityCount++;
    }

    const discTime = o.firstDiscovered ? new Date(o.firstDiscovered).getTime() : 0;
    if (discTime && (now - discTime) <= sevenDaysMs) {
      newlyDiscoveredCount++;
    }

    if (isActionable && o.deadline) {
      const dm = o.deadlineMetadata || {};
      const dlTime = new Date(o.deadline).getTime();
      if (!dm.isExpired && !isNaN(dlTime) && dlTime >= (now - 86400000)) {
        const linkedApp = appsByOppId.get(o.id) || null;
        upcomingDeadlinesList.push({
          id: o.id,
          opportunityId: o.id,
          type: o.opportunityType,
          title: o.title,
          company: o.company,
          deadline: o.deadline,
          deadlineMetadata: dm,
          eligibilityStatus: o.eligibilityStatus,
          compatibilityScore: o.compatibilityScore,
          verificationStatus: st,
          actualApplicationUrl: o.actualApplicationUrl || null,
          originalListingUrl: o.originalListingUrl || null,
          linkedApplicationId: linkedApp?.id || null,
          linkedApplicationStage: linkedApp?.stage || null,
          hasIntent: intentOppIds.has(o.id),
          source: 'opportunity'
        });
      }
    }
  });

  // Also include upcoming tracked application deadlines
  (db.applications || []).forEach(a => {
    if (a.deadline && !closedAppStages.has(a.stage)) {
      const dlTime = new Date(a.deadline).getTime();
      if (!isNaN(dlTime) && dlTime >= (now - 86400000)) {
        const linkedOpp = a.opportunityId ? oppsById.get(a.opportunityId) : null;
        upcomingDeadlinesList.push({
          id: a.id,
          opportunityId: a.opportunityId || null,
          type: 'application',
          title: a.title,
          company: a.company,
          deadline: a.deadline,
          deadlineMetadata: linkedOpp?.deadlineMetadata || null,
          stage: a.stage,
          verificationStatus: linkedOpp?.verificationStatus || VERIFICATION_STATUS.UNKNOWN,
          actualApplicationUrl: a.actualApplicationUrl || a.applicationUrl || linkedOpp?.actualApplicationUrl || null,
          originalListingUrl: a.originalListingUrl || linkedOpp?.originalListingUrl || null,
          hasIntent: intentAppIds.has(a.id) || Boolean(a.opportunityId && intentOppIds.has(a.opportunityId)),
          source: 'application'
        });
      }
    }
  });

  upcomingDeadlinesList.sort((a, b) => new Date(a.deadline) - new Date(b.deadline));

  // DSA stats
  const totalDsa = db.dsaQuestions.length;
  const solvedDsa = db.dsaQuestions.filter(q => q.solved).length;

  // Interview Questions stats
  const totalIQ = db.interviewQuestions.length;
  const solvedIQ = db.interviewQuestions.filter(q => q.solved).length;

  // Roadmaps progress
  let totalMilestones = 0;
  let completedMilestones = 0;
  db.roadmaps.forEach(r => {
    r.milestones.forEach(m => {
      totalMilestones++;
      if (m.completed) completedMilestones++;
    });
  });

  const originals = db.originalResumes || db.resumes || [];
  const latestResume = originals.length > 0 ? (originals.find(r => r.isDefault) || originals[0]) : null;
  const tailoredAll = db.tailoredResumes || [];
  const tailoredInProgress = tailoredAll.filter(t => t.activeInWorkspace !== false && t.lifecycleStatus !== 'Applied' && t.lifecycleStatus !== 'Archived');
  const atsScoresPool = [
    ...originals.map(r => r.atsScore).filter(s => typeof s === 'number' && s > 0),
    ...tailoredAll.map(t => t.tailoredScore).filter(s => typeof s === 'number' && s > 0)
  ];
  const averageAtsScore = atsScoresPool.length > 0
    ? Math.round(atsScoresPool.reduce((sum, s) => sum + s, 0) / atsScoresPool.length)
    : null;

  const jobsList = evaluatedOpps.filter(o => o.opportunityType === 'job');
  const internList = evaluatedOpps.filter(o => o.opportunityType === 'internship');

  res.json({
    totalOpportunities: evaluatedOpps.length,
    totalJobs: jobsList.length,
    totalInternships: internList.length,
    totalCompanies: db.companies.length,
    totalRecruiters: db.recruiters.length,
    totalMassDrives: db.massHiring.length,
    savedJobsCount: jobsList.filter(j => j.isSaved).length,
    savedInternshipsCount: internList.filter(i => i.isSaved).length,
    totalApplications: db.applications.length,
    applicationsInProgress,
    interviewsScheduled,
    stageCounts,
    eligibilityStats: {
      eligible: eligibleCount,
      unknown: unknownEligibilityCount,
      ineligible: ineligibleCount
    },
    highCompatibilityCount,
    newlyDiscoveredCount,
    upcomingDeadlinesCount: upcomingDeadlinesList.length,
    upcomingDeadlines: upcomingDeadlinesList.slice(0, 5),
    verificationStats: {
      verifiedActive: verifiedActiveCount,
      verifiedClosed: verifiedClosedCount,
      expired: expiredCount,
      brokenLinks: brokenCount,
      needsReview: needsReviewCount,
      unknown: unknownCount
    },
    lastSyncTime: db.sourceSyncRuns?.[0]?.timestamp || null,
    dsaStats: { total: totalDsa, solved: solvedDsa, percentage: Math.round((solvedDsa / (totalDsa || 1)) * 100) },
    prepStats: { total: totalIQ, solved: solvedIQ, percentage: Math.round((solvedIQ / (totalIQ || 1)) * 100) },
    roadmapProgress: { total: totalMilestones, completed: completedMilestones, percentage: Math.round((completedMilestones / (totalMilestones || 1)) * 100) },
    resumeHealth: latestResume ? { atsScore: latestResume.atsScore, targetRole: latestResume.targetRole, uploadedAt: latestResume.uploadedAt } : null,
    resumeMetrics: {
      originalCount: originals.length,
      tailoredInProgressCount: tailoredInProgress.length,
      tailoredTotalCount: tailoredAll.length,
      applicationsWithRecordedResume: (db.applications || []).filter(a => !!a.submittedResumeArchiveId).length,
      submittedArchiveCount: (db.submittedResumeArchives || []).length,
      averageAtsScore,
      recentlyEditedTailored: [...tailoredAll]
        .sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt))
        .slice(0, 4)
        .map(t => ({
          id: t.id,
          jobTitle: t.jobTitle,
          company: t.company,
          filename: t.filename,
          tailoredScore: t.tailoredScore,
          lifecycleStatus: t.lifecycleStatus,
          activeInWorkspace: t.activeInWorkspace,
          updatedAt: t.updatedAt
        })),
      recentApplications: (db.applications || []).slice(0, 4).map(a => ({
        id: a.id,
        title: a.title,
        company: a.company,
        stage: a.stage,
        appliedDate: a.appliedDate,
        submittedResumeFilename: a.submittedResumeFilename || null,
        submittedAtsScore: a.submittedAtsScore ?? null
      }))
    },
    prepAnalytics: computePreparationAnalytics(db),
    recentActivity: (db.activityLog || []).slice(0, 8)
  });
});

// -------------------------------------------------------------
// 2. USER PROFILE & RECOMMENDATIONS
// -------------------------------------------------------------
app.get('/api/profile', (req, res) => {
  const db = loadDatabase();
  res.json(db.profile);
});

app.put('/api/profile', (req, res) => {
  const db = loadDatabase();
  db.profile = { ...db.profile, ...req.body };
  saveDatabase(db);
  logActivity(db, "Updated", "profile", "Updated career profile preferences");
  res.json({ success: true, profile: db.profile });
});

app.get('/api/recommendations', (req, res) => {
  const db = loadDatabase();
  const allOpps = db.opportunities || [];
  const recs = computeRecommendations(db.profile, allOpps);
  res.json(recs);
});

// -------------------------------------------------------------
// 3. UNIFIED OPPORTUNITIES DISCOVERY & INGESTION
// -------------------------------------------------------------
// Shared helper for opportunity filtering, evaluation, and multi-factor priority sorting
function queryAndRankOpportunities(allOpps, query, profile) {
  let results = [...(allOpps || [])];
  const {
    type,
    employmentType,
    role,
    category,
    company,
    workMode,
    location,
    skills,
    minSalary,
    minStipend,
    ppoOnly,
    season,
    experience,
    seniorityLevel,
    batch,
    verificationStatus,
    verifiedOnly,
    source,
    eligibilityStatus,
    minCompatibility,
    highMatchOnly,
    postedWithinDays,
    deadlineWithinDays,
    savedOnly,
    search,
    sort
  } = query || {};

  if (search) {
    const q = search.toLowerCase();
    results = results.filter(o =>
      (o.title || '').toLowerCase().includes(q) ||
      (o.company || '').toLowerCase().includes(q) ||
      (o.location || '').toLowerCase().includes(q) ||
      (o.skills && o.skills.some(s => s.toLowerCase().includes(q))) ||
      (o.description && o.description.toLowerCase().includes(q))
    );
  }

  if (type && type !== 'All') {
    results = results.filter(o => (o.opportunityType || '').toLowerCase() === type.toLowerCase());
  }

  if (employmentType && employmentType !== 'All') {
    const empLower = employmentType.toLowerCase();
    results = results.filter(o =>
      (o.employmentType || (o.opportunityType === 'internship' ? 'Internship' : 'Full-time')).toLowerCase() === empLower
    );
  }

  if (skills) {
    const requestedSkills = String(skills).split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
    if (requestedSkills.length > 0) {
      results = results.filter(o => {
        const oppSkills = (o.skills || []).map(x => x.toLowerCase());
        const textFallback = `${o.title || ''} ${o.description || ''}`.toLowerCase();
        return requestedSkills.some(reqSkill => oppSkills.some(s => s.includes(reqSkill)) || textFallback.includes(reqSkill));
      });
    }
  }

  const effectiveRole = role && role !== 'All' ? role : (category && category !== 'All' ? category : null);
  if (effectiveRole) {
    results = results.filter(o => (o.roleCategory || '').toLowerCase() === effectiveRole.toLowerCase());
  }

  if (company && company !== 'All') {
    results = results.filter(o => (o.company || '').toLowerCase() === company.toLowerCase());
  }

  if (workMode && workMode !== 'All') {
    results = results.filter(o => (o.workMode || '').toLowerCase() === workMode.toLowerCase());
  }

  if (location && location !== 'All') {
    const locLower = location.toLowerCase();
    results = results.filter(o => (o.location || '').toLowerCase().includes(locLower));
  }

  if (minSalary && Number(minSalary) > 0) {
    results = results.filter(o => (o.salaryMax || 0) >= Number(minSalary));
  }
  if (minStipend && Number(minStipend) > 0) {
    results = results.filter(o => (o.stipendMax || 0) >= Number(minStipend));
  }

  if (ppoOnly === 'true') {
    results = results.filter(o => Boolean(o.ppoAvailable));
  }
  if (season && season !== 'All') {
    results = results.filter(o => o.season && o.season.toLowerCase().includes(season.toLowerCase()));
  }
  if (experience && experience !== 'All') {
    results = results.filter(o => (o.experience || '').toLowerCase().includes(experience.toLowerCase()));
  }
  if (seniorityLevel && seniorityLevel !== 'All') {
    results = results.filter(o => (o.seniorityLevel || '').toLowerCase() === seniorityLevel.toLowerCase());
  }

  if (batch && batch !== 'All') {
    if (batch === 'Unspecified') {
      results = results.filter(o => (!o.graduationBatchEligibility || o.graduationBatchEligibility.length === 0) && !o.batch);
    } else {
      results = results.filter(o => {
        if (o.graduationBatchEligibility && o.graduationBatchEligibility.length > 0) {
          return o.graduationBatchEligibility.includes(batch);
        }
        return o.batch && o.batch.includes(batch);
      });
    }
  }

  if (verificationStatus && verificationStatus !== 'All') {
    results = results.filter(o => o.verificationStatus === verificationStatus);
  }
  if (verifiedOnly === 'true') {
    results = results.filter(o => o.verificationStatus === VERIFICATION_STATUS.VERIFIED_ACTIVE);
  }

  if (source && source !== 'All') {
    results = results.filter(o => (o.source || '').toLowerCase().includes(source.toLowerCase()));
  }

  if (postedWithinDays && Number(postedWithinDays) > 0) {
    const cutoff = Date.now() - Number(postedWithinDays) * 86400000;
    results = results.filter(o => o.postedDate && new Date(o.postedDate).getTime() >= cutoff);
  }

  if (deadlineWithinDays && Number(deadlineWithinDays) > 0) {
    const now = Date.now();
    const maxTime = now + Number(deadlineWithinDays) * 86400000;
    results = results.filter(o => {
      if (!o.deadline) return false;
      const t = new Date(o.deadline).getTime();
      return t >= (now - 86400000) && t <= maxTime;
    });
  }

  if (savedOnly === 'true') {
    results = results.filter(o => o.isSaved);
  }

  // Evaluate independent eligibility and compatibility scores
  let evaluatedResults = results.map(opp => decorateOpportunityWithEvaluation(opp, profile));

  if (eligibilityStatus && eligibilityStatus !== 'All') {
    evaluatedResults = evaluatedResults.filter(o => o.eligibilityStatus === eligibilityStatus);
  }
  if (minCompatibility && Number(minCompatibility) > 0) {
    evaluatedResults = evaluatedResults.filter(o => (o.compatibilityScore ?? 0) >= Number(minCompatibility));
  }
  if (highMatchOnly === 'true') {
    evaluatedResults = evaluatedResults.filter(o => o.compatibilityScore >= 75 && o.eligibilityStatus === 'ELIGIBLE');
  }

  // Multi-factor default sorting or explicit user sorting
  if (sort === 'best_match' || sort === 'compatibility_desc') {
    evaluatedResults.sort((a, b) => (b.compatibilityScore ?? 0) - (a.compatibilityScore ?? 0));
  } else if (sort === 'salary_desc') {
    evaluatedResults.sort((a, b) => (b.salaryMax || 0) - (a.salaryMax || 0));
  } else if (sort === 'salary_asc') {
    evaluatedResults.sort((a, b) => (a.salaryMin || 0) - (b.salaryMin || 0));
  } else if (sort === 'stipend_desc') {
    evaluatedResults.sort((a, b) => (b.stipendMax || 0) - (a.stipendMax || 0));
  } else if (sort === 'stipend_asc') {
    evaluatedResults.sort((a, b) => (a.stipendMin || 0) - (b.stipendMin || 0));
  } else if (sort === 'recently_verified') {
    evaluatedResults.sort((a, b) => new Date(b.lastVerified || 0) - new Date(a.lastVerified || 0));
  } else if (sort === 'newest') {
    evaluatedResults.sort((a, b) => new Date(b.postedDate || 0) - new Date(a.postedDate || 0));
  } else if (sort === 'deadline_asc') {
    evaluatedResults.sort((a, b) => {
      if (!a.deadline && !b.deadline) return 0;
      if (!a.deadline) return 1;
      if (!b.deadline) return -1;
      return new Date(a.deadline) - new Date(b.deadline);
    });
  } else {
    // Default: Recommended Priority (Verified Active -> Eligible -> Relevance -> Compatibility -> Recency -> Deadline)
    evaluatedResults.sort((a, b) => (b.priorityRank || 0) - (a.priorityRank || 0));
  }

  return evaluatedResults;
}

app.get('/api/opportunities', (req, res) => {
  const db = loadDatabase();
  const finalResults = queryAndRankOpportunities(db.opportunities || [], req.query, db.profile);

  res.json({
    total: finalResults.length,
    opportunities: finalResults,
    lastSyncTime: db.sourceSyncRuns?.[0]?.timestamp || null
  });
});

app.get('/api/opportunities/sources', (req, res) => {
  const db = loadDatabase();
  if (Array.isArray(db.customJobSources) && db.customJobSources.length > 0) {
    sourceRegistry.registerCustomSources(db.customJobSources);
  }
  const summary = sourceRegistry.getSourcesSummary(db.sourceHealth || {}, db.opportunities || []);
  res.json({
    sources: summary,
    scheduler: syncScheduler.getStatus(db),
    lastSyncRun: db.sourceSyncRuns?.[0] || null
  });
});

app.get('/api/opportunities/coverage', (req, res) => {
  const db = loadDatabase();
  if (Array.isArray(db.customJobSources) && db.customJobSources.length > 0) {
    sourceRegistry.registerCustomSources(db.customJobSources);
  }
  const report = sourceRegistry.getCoverageReport(db.sourceHealth || {}, db.opportunities || []);
  res.json({
    ...report,
    scheduler: syncScheduler.getStatus(db),
    recentSyncRuns: (db.sourceSyncRuns || []).slice(0, 6)
  });
});

app.post('/api/opportunities/sources', (req, res) => {
  const { name, type, company, boardToken, companyType, feedUrl } = req.body || {};
  const allowedTypes = new Set(['greenhouse', 'lever', 'ashby', 'smartrecruiters', 'remotive', 'arbeitnow']);
  if (!allowedTypes.has(type)) {
    return res.status(400).json({
      error: `Unsupported source adapter "${type}". Permitted automated integrations: ${Array.from(allowedTypes).join(', ')}. Protected portals (LinkedIn, Indeed, Naukri, Internshala, Workday) cannot be bypassed.`
    });
  }
  if (!company || !String(company).trim()) {
    return res.status(400).json({ error: 'Company name is required.' });
  }
  if (['greenhouse', 'lever', 'ashby', 'smartrecruiters'].includes(type) && (!boardToken || !/^[a-zA-Z0-9._-]+$/.test(boardToken.trim()))) {
    return res.status(400).json({ error: 'Valid ATS board token / slug (letters, numbers, hyphens) is required.' });
  }
  if (feedUrl) {
    const check = isSafeUrl(feedUrl);
    if (!check.safe) return res.status(400).json({ error: check.reason });
  }

  const db = loadDatabase();
  db.customJobSources = Array.isArray(db.customJobSources) ? db.customJobSources : [];
  const token = String(boardToken || company).trim();
  const id = `src_custom_${type}_${token.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
  if (sourceRegistry.getAdapters().some(a => a.id === id)) {
    return res.status(409).json({ error: 'This company board source is already registered.' });
  }

  const configMap = {
    greenhouse: { boardToken: token },
    lever: { companySlug: token },
    ashby: { boardSlug: token },
    smartrecruiters: { companyIdentifier: token, limit: 35 },
    remotive: { feedKind: 'remotive', feedUrl },
    arbeitnow: { feedKind: 'arbeitnow', feedUrl }
  };

  const sourceRecord = {
    id,
    name: name ? String(name).trim() : `${company} ${type.toUpperCase()} Board`,
    type,
    company: String(company).trim(),
    companyType: companyType || 'Custom Employer Board',
    enabled: true,
    syncIntervalMinutes: 120,
    config: configMap[type],
    addedAt: new Date().toISOString()
  };

  db.customJobSources.push(sourceRecord);
  sourceRegistry.registerCustomSources([sourceRecord]);
  logActivity(db, 'Added Source', 'sources', `Registered ${sourceRecord.name}`);
  saveDatabase(db);
  res.status(201).json({ source: sourceRecord });
});

app.patch('/api/opportunities/sources/:id/toggle', (req, res) => {
  const db = loadDatabase();
  if (Array.isArray(db.customJobSources) && db.customJobSources.length > 0) {
    sourceRegistry.registerCustomSources(db.customJobSources);
  }
  const adapter = sourceRegistry.getAdapters().find(a => a.id === req.params.id);
  if (!adapter) return res.status(404).json({ error: 'Source adapter not found.' });
  adapter.enabled = !adapter.enabled;
  const custom = (db.customJobSources || []).find(c => c.id === req.params.id);
  if (custom) custom.enabled = adapter.enabled;
  saveDatabase(db);
  res.json({ id: adapter.id, enabled: adapter.enabled });
});

app.get('/api/opportunities/:id', (req, res) => {
  const db = loadDatabase();
  const opp = (db.opportunities || []).find(o => o.id === req.params.id);
  if (!opp) return res.status(404).json({ error: "Opportunity not found" });

  res.json(decorateOpportunityWithEvaluation(opp, db.profile));
});

app.post('/api/opportunities/sync', async (req, res) => {
  try {
    const db = loadDatabase();
    const syncRun = await ingestionService.runSync(db, { verifyLinks: false });
    saveDatabase(db);
    logActivity(db, "Synchronized", "sources", `Discovered ${syncRun.newAdded} new, updated ${syncRun.updatedCount}, expired ${syncRun.expiredMarked || 0} across ${sourceRegistry.getEnabledAdapters().length} sources.`);
    res.json({
      success: true,
      syncRun,
      totalOpportunities: db.opportunities.length
    });
  } catch (err) {
    res.status(500).json({ error: "Sync failed: " + err.message });
  }
});

app.post('/api/opportunities/:id/verify', async (req, res) => {
  const db = loadDatabase();
  const opp = (db.opportunities || []).find(o => o.id === req.params.id);
  if (!opp) return res.status(404).json({ error: "Opportunity not found" });

  const ver = await verifyOpportunity(opp);
  opp.verificationStatus = ver.status;
  opp.destinationDomain = ver.destinationDomain;
  opp.lastVerified = ver.lastVerified;
  saveDatabase(db);

  res.json({ success: true, verification: ver });
});

// -------------------------------------------------------------
// 4. BACKWARD COMPATIBLE JOBS & INTERNSHIPS APIS
// -------------------------------------------------------------
function toCompactOpportunity(opp) {
  if (!opp) return opp;
  const { description, raw_data, ...rest } = opp;
  return {
    ...rest,
    descriptionSnippet: description ? String(description).slice(0, 260) : '',
    hasFullDescription: Boolean(description)
  };
}

app.get('/api/jobs', (req, res) => {
  const db = loadDatabase();
  const jobOpps = (db.opportunities || []).filter(o => o.opportunityType === 'job');
  const results = queryAndRankOpportunities(jobOpps, req.query, db.profile);
  const payload = req.query.compact === '1' ? results.map(toCompactOpportunity) : results;

  res.json({
    total: payload.length,
    jobs: payload
  });
});

app.get('/api/jobs/:id', (req, res) => {
  const db = loadDatabase();
  const job = (db.opportunities || []).find(j => j.id === req.params.id);
  if (!job) return res.status(404).json({ error: 'Job not found' });
  res.json(decorateOpportunityWithEvaluation(job, db.profile));
});

app.patch('/api/jobs/:id/save', (req, res) => {
  const db = loadDatabase();
  const job = (db.opportunities || []).find(j => j.id === req.params.id);
  if (!job) return res.status(404).json({ error: 'Job not found' });
  job.isSaved = !job.isSaved;
  logActivity(db, job.isSaved ? "Saved" : "Unsaved", "job", `${job.title} at ${job.company}`);
  saveDatabase(db);
  res.json({ isSaved: job.isSaved });
});

app.get('/api/internships/stats', (req, res) => {
  const db = loadDatabase();
  const activeInterns = (db.opportunities || []).filter(
    o => o.opportunityType === 'internship' && !['EXPIRED', 'VERIFIED_CLOSED', 'BROKEN_LINK'].includes(o.verificationStatus)
  );
  const sevenDaysAgo = Date.now() - 7 * 86400000;

  const byCompanySize = {};
  const byIndustry = {};
  const bySource = {};
  const eligibilityCounts = { ELIGIBLE: 0, INELIGIBLE: 0, UNKNOWN: 0 };
  let paidCount = 0;
  let unpaidCount = 0;
  let undisclosedPayCount = 0;

  for (const item of activeInterns) {
    const sz = item.companySizeCategory || 'Unknown size';
    byCompanySize[sz] = (byCompanySize[sz] || 0) + 1;

    const ind = item.industry || 'Technology';
    byIndustry[ind] = (byIndustry[ind] || 0) + 1;

    const src = item.sourceType || 'unknown';
    bySource[src] = (bySource[src] || 0) + 1;

    const decorated = decorateOpportunityWithEvaluation(item, db.profile || {});
    const el = decorated.eligibilityStatus || 'UNKNOWN';
    eligibilityCounts[el] = (eligibilityCounts[el] || 0) + 1;

    if (/unpaid/i.test(`${item.compensation || ''} ${item.compensationType || ''}`)) {
      unpaidCount++;
    } else if (item.stipendAmount || item.stipendMax || item.compensation) {
      paidCount++;
    } else {
      undisclosedPayCount++;
    }
  }

  res.json({
    distinctInternshipEmployers: new Set(activeInterns.map(i => (i.company || '').toLowerCase().trim()).filter(Boolean)).size,
    activeInternships: activeInterns.length,
    newLast7Days: activeInterns.filter(i => i.discoveredAt && new Date(i.discoveredAt).getTime() >= sevenDaysAgo).length,
    remoteInternships: activeInterns.filter(i => i.isRemote || i.workMode === 'Remote').length,
    withDeadlines: activeInterns.filter(i => Boolean(i.deadline)).length,
    paidCount,
    unpaidCount,
    undisclosedPayCount,
    eligibilityCounts,
    byCompanySize,
    byIndustry,
    bySource
  });
});

app.get('/api/internships', (req, res) => {
  const db = loadDatabase();
  const internOpps = (db.opportunities || []).filter(o => o.opportunityType === 'internship');
  const results = queryAndRankOpportunities(internOpps, req.query, db.profile);
  const payload = req.query.compact === '1' ? results.map(toCompactOpportunity) : results;

  res.json({
    total: payload.length,
    internships: payload
  });
});

app.get('/api/internships/:id', (req, res) => {
  const db = loadDatabase();
  const intern = (db.opportunities || []).find(i => i.id === req.params.id);
  if (!intern) return res.status(404).json({ error: 'Internship not found' });
  res.json(decorateOpportunityWithEvaluation(intern, db.profile));
});

app.patch('/api/internships/:id/save', (req, res) => {
  const db = loadDatabase();
  const intern = (db.opportunities || []).find(i => i.id === req.params.id);
  if (!intern) return res.status(404).json({ error: 'Internship not found' });
  intern.isSaved = !intern.isSaved;
  logActivity(db, intern.isSaved ? "Saved" : "Unsaved", "internship", `${intern.title} at ${intern.company}`);
  saveDatabase(db);
  res.json({ isSaved: intern.isSaved });
});

// -------------------------------------------------------------
// 5. COMPANIES & DISCOVERY ENGINE MODULE
// -------------------------------------------------------------
app.get('/api/companies/coverage', (req, res) => {
  const db = loadDatabase();
  if (!db.discoveredCompanies || db.discoveredCompanies.length === 0) {
    recomputeCompanyStats(db);
  }
  res.json(getCompanyCoverageDashboard(db));
});

app.post('/api/companies/discover', async (req, res) => {
  try {
    const db = loadDatabase();
    const validateBoards = Boolean(req.body?.validateBoards);
    const maxProbes = Math.min(80, Math.max(1, Number(req.body?.maxProbes) || 12));
    const result = await runCompanyDiscoveryPass(db, { validateBoards, maxProbes });
    let syncSummary = null;
    if (req.body?.syncNewBoards && result.boardsValidated > 0) {
      syncSummary = await ingestionService.runSync(db, { verifyLinks: false });
    }
    saveDatabase(db);
    res.json({
      ...result,
      syncSummary,
      coverage: getCompanyCoverageDashboard(db)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/companies', async (req, res) => {
  const db = loadDatabase();
  if (!Array.isArray(db.discoveredCompanies) || db.discoveredCompanies.length === 0) {
    await runCompanyDiscoveryPass(db, { validateBoards: false });
    saveDatabase(db);
  } else {
    recomputeCompanyStats(db);
  }

  let results = [...db.companies];
  let discovered = [...(db.discoveredCompanies || [])];
  const { search, category, size, industry } = req.query;

  if (search) {
    const q = search.toLowerCase();
    results = results.filter(c =>
      c.name.toLowerCase().includes(q) ||
      c.industry.toLowerCase().includes(q) ||
      c.headquarters.toLowerCase().includes(q)
    );
    discovered = discovered.filter(c =>
      (c.name || '').toLowerCase().includes(q) ||
      (c.industry || '').toLowerCase().includes(q) ||
      (c.country || '').toLowerCase().includes(q) ||
      (c.atsProvider || '').toLowerCase().includes(q)
    );
  }

  if (category && category !== 'All') {
    results = results.filter(c => c.category.toLowerCase() === category.toLowerCase());
  }
  if (size && size !== 'All') {
    discovered = discovered.filter(c => (c.companySizeCategory || 'Unknown size') === size);
  }
  if (industry && industry !== 'All') {
    discovered = discovered.filter(c => (c.industry || '').toLowerCase().includes(industry.toLowerCase()));
  }

  res.json({
    total: results.length,
    companies: results,
    discoveredTotal: discovered.length,
    discoveredCompanies: discovered,
    coverage: getCompanyCoverageDashboard(db)
  });
});

app.get('/api/companies/:id', (req, res) => {
  const db = loadDatabase();
  const comp = db.companies.find(c => c.id === req.params.id) ||
    (db.discoveredCompanies || []).find(c => c.id === req.params.id);
  if (!comp) return res.status(404).json({ error: 'Company not found' });

  const normComp = normalizeCompanyName(comp.name);
  const allRelated = (db.opportunities || []).filter(o =>
    !['EXPIRED', 'VERIFIED_CLOSED', 'BROKEN_LINK'].includes(o.verificationStatus) &&
    (o.company.toLowerCase() === comp.name.toLowerCase() || normalizeCompanyName(o.company) === normComp)
  );
  const relatedJobs = allRelated.filter(o => o.opportunityType === 'job');
  const relatedInternships = allRelated.filter(o => o.opportunityType === 'internship');

  res.json({ ...comp, relatedJobs, relatedInternships, totalActiveOpenings: allRelated.length });
});

app.get('/api/companies/:id/openings', (req, res) => {
  const db = loadDatabase();
  const comp = db.companies.find(c => c.id === req.params.id) ||
    (db.discoveredCompanies || []).find(c => c.id === req.params.id);
  if (!comp) return res.status(404).json({ error: 'Company not found' });

  const normComp = normalizeCompanyName(comp.name);
  const openings = (db.opportunities || []).filter(o =>
    !['EXPIRED', 'VERIFIED_CLOSED', 'BROKEN_LINK'].includes(o.verificationStatus) &&
    (o.company.toLowerCase() === comp.name.toLowerCase() || normalizeCompanyName(o.company) === normComp)
  );
  res.json({ company: comp, total: openings.length, openings });
});

app.patch('/api/companies/:id/notes', (req, res) => {
  const db = loadDatabase();
  const comp = db.companies.find(c => c.id === req.params.id);
  if (!comp) return res.status(404).json({ error: 'Company not found' });
  comp.personalNotes = req.body.personalNotes || '';
  saveDatabase(db);
  res.json({ success: true, personalNotes: comp.personalNotes });
});

// -------------------------------------------------------------
// 6. HR & RECRUITER CONTACTS MODULE
// -------------------------------------------------------------
app.get('/api/recruiters', (req, res) => {
  const db = loadDatabase();
  let results = [...db.recruiters];
  const { search, company, outreachStatus } = req.query;

  if (search) {
    const q = search.toLowerCase();
    results = results.filter(r =>
      r.name.toLowerCase().includes(q) ||
      r.company.toLowerCase().includes(q) ||
      r.domain.toLowerCase().includes(q) ||
      r.title.toLowerCase().includes(q)
    );
  }

  if (company && company !== 'All') {
    results = results.filter(r => r.company.toLowerCase() === company.toLowerCase());
  }

  if (outreachStatus && outreachStatus !== 'All') {
    results = results.filter(r => r.outreachStatus.toLowerCase() === outreachStatus.toLowerCase());
  }

  res.json({ total: results.length, recruiters: results });
});

app.post('/api/recruiters', (req, res) => {
  const db = loadDatabase();
  const newRecruiter = {
    id: `rec_${Date.now()}`,
    isRevealed: true,
    outreachStatus: "Not Contacted",
    lastContacted: null,
    followUpDate: null,
    notes: "",
    ...req.body
  };
  db.recruiters.unshift(newRecruiter);
  logActivity(db, "Added", "recruiter", `Added recruiter contact: ${newRecruiter.name} (${newRecruiter.company})`);
  saveDatabase(db);
  res.status(201).json(newRecruiter);
});

app.patch('/api/recruiters/:id/outreach', (req, res) => {
  const db = loadDatabase();
  const rec = db.recruiters.find(r => r.id === req.params.id);
  if (!rec) return res.status(404).json({ error: 'Recruiter not found' });
  
  if (req.body.outreachStatus) rec.outreachStatus = req.body.outreachStatus;
  if (req.body.notes !== undefined) rec.notes = req.body.notes;
  if (req.body.lastContacted !== undefined) rec.lastContacted = req.body.lastContacted;
  if (req.body.followUpDate !== undefined) rec.followUpDate = req.body.followUpDate;

  logActivity(db, "Outreach Update", "recruiter", `Updated status for ${rec.name} to ${rec.outreachStatus}`);
  saveDatabase(db);
  res.json(rec);
});

app.patch('/api/recruiters/:id/reveal', (req, res) => {
  const db = loadDatabase();
  const rec = db.recruiters.find(r => r.id === req.params.id);
  if (!rec) return res.status(404).json({ error: 'Recruiter not found' });
  rec.isRevealed = true;
  saveDatabase(db);
  res.json({ success: true, email: rec.email });
});

// -------------------------------------------------------------
// 7. MASS HIRING & OFF-CAMPUS DRIVES
// -------------------------------------------------------------
app.get('/api/mass-hiring', (req, res) => {
  const db = loadDatabase();
  res.json({ total: db.massHiring.length, drives: db.massHiring });
});

app.patch('/api/mass-hiring/:id/status', (req, res) => {
  const db = loadDatabase();
  const drive = db.massHiring.find(d => d.id === req.params.id);
  if (!drive) return res.status(404).json({ error: 'Drive not found' });
  drive.personalStatus = req.body.personalStatus || drive.personalStatus;
  logActivity(db, "Drive Status", "mass_hiring", `Updated drive status for ${drive.company} to ${drive.personalStatus}`);
  saveDatabase(db);
  res.json(drive);
});

// -------------------------------------------------------------
// 8. APPLICATION TRACKING SYSTEM (ATS PIPELINE)
// -------------------------------------------------------------
app.get('/api/applications', (req, res) => {
  const db = loadDatabase();
  let results = [...db.applications];
  const { stage } = req.query;

  if (stage && stage !== 'All') {
    results = results.filter(a => a.stage === stage);
  }

  res.json({ total: results.length, applications: results });
});

app.post('/api/applications/intent', (req, res) => {
  const db = loadDatabase();
  db.applicationIntents = Array.isArray(db.applicationIntents) ? db.applicationIntents : [];
  const { opportunityId, applicationId, title, company, targetUrl, tailoredResumeId, source } = req.body || {};
  if (!opportunityId && !applicationId && !targetUrl) {
    return res.status(400).json({ error: 'opportunityId, applicationId, or targetUrl is required.' });
  }
  const existingApp = (db.applications || []).find(a =>
    (applicationId && a.id === applicationId) ||
    (opportunityId && a.opportunityId === opportunityId) ||
    (targetUrl && normalizeUrl(a.actualApplicationUrl || a.applicationUrl || '') === normalizeUrl(targetUrl))
  );
  const intent = {
    id: `intent_${Date.now()}_${Math.round(Math.random() * 1e4)}`,
    opportunityId: opportunityId || existingApp?.opportunityId || null,
    applicationId: applicationId || existingApp?.id || null,
    title: title || existingApp?.title || 'Opportunity',
    company: company || existingApp?.company || 'Employer',
    targetUrl: targetUrl || null,
    tailoredResumeId: tailoredResumeId || null,
    source: source || null,
    createdAt: new Date().toISOString()
  };
  db.applicationIntents.unshift(intent);
  if (db.applicationIntents.length > 200) db.applicationIntents = db.applicationIntents.slice(0, 200);
  logActivity(db, 'Opened Application Form', 'application', `Opened ${intent.company} — ${intent.title} application page`);
  saveDatabase(db);
  res.json({ success: true, intent, existingApplication: existingApp || null });
});

app.get('/api/reminders', (req, res) => {
  const db = loadDatabase();
  const scored = (db.opportunities || []).map(opp => decorateOpportunityWithEvaluation(opp, db.profile));
  const reminders = buildDeadlineReminders(db, scored);
  res.json({
    enabled: db.profile?.deadlineRemindersEnabled !== false,
    total: reminders.length,
    reminders
  });
});

app.post('/api/reminders/dismiss', (req, res) => {
  const db = loadDatabase();
  const { reminderId } = req.body || {};
  if (!reminderId) return res.status(400).json({ error: 'reminderId is required.' });
  db.dismissedDeadlineReminders = Array.isArray(db.dismissedDeadlineReminders) ? db.dismissedDeadlineReminders : [];
  if (!db.dismissedDeadlineReminders.includes(reminderId)) {
    db.dismissedDeadlineReminders.push(reminderId);
  }
  saveDatabase(db);
  res.json({ success: true, dismissedId: reminderId });
});

app.post('/api/applications', (req, res) => {
  const db = loadDatabase();
  db.applications = db.applications || [];

  const reqOppId = req.body.opportunityId;
  const reqTitle = req.body.title || '';
  const reqCompany = req.body.company || '';
  const reqUrl = req.body.actualApplicationUrl || req.body.applicationUrl || '';
  const normReqUrl = normalizeUrl(reqUrl);
  const normReqTitle = normalizeTitle(reqTitle);
  const compLower = reqCompany.toLowerCase().trim();

  // Deduplication: Check by opportunityId, canonical applicationUrl, or company + normalized title
  const existing = db.applications.find(a => {
    if (reqOppId && a.opportunityId && a.opportunityId === reqOppId) return true;
    const existingNormUrl = normalizeUrl(a.actualApplicationUrl || a.applicationUrl || '');
    if (normReqUrl && existingNormUrl && normReqUrl === existingNormUrl) return true;
    if (compLower && normReqTitle && (a.company || '').toLowerCase().trim() === compLower && normalizeTitle(a.title) === normReqTitle) {
      return true;
    }
    return false;
  });

  const today = new Date().toISOString().split('T')[0];

  if (existing) {
    // Update existing tracking record without duplicating or erasing timeline history
    const oldStage = existing.stage;
    if (req.body.stage && req.body.stage !== oldStage) {
      existing.stage = req.body.stage;
      existing.timeline = existing.timeline || [];
      existing.timeline.unshift({
        date: today,
        status: req.body.stage,
        note: `Updated stage from ${oldStage} to ${req.body.stage}`
      });
    }
    if (req.body.appliedDate !== undefined) existing.appliedDate = req.body.appliedDate;
    if (req.body.interviewDate !== undefined) existing.interviewDate = req.body.interviewDate;
    if (req.body.recruiterContact !== undefined) existing.recruiterContact = req.body.recruiterContact;
    if (reqUrl) existing.actualApplicationUrl = reqUrl;
    if (req.body.deadline !== undefined) existing.deadline = req.body.deadline;
    if (req.body.nextAction) existing.nextAction = req.body.nextAction;
    if (req.body.notes && req.body.notes !== existing.notes && !existing.notes.includes(req.body.notes)) {
      existing.notes = existing.notes ? `${existing.notes}\n${req.body.notes}` : req.body.notes;
    }
    saveDatabase(db);
    return res.status(200).json({ ...existing, deduplicated: true });
  }

  const initialStage = req.body.stage || "Interested";
  const newApp = {
    id: `app_${Date.now()}`,
    opportunityId: reqOppId || null,
    opportunityType: req.body.opportunityType || "job",
    title: reqTitle,
    company: reqCompany,
    logo: req.body.logo || null,
    location: req.body.location || "Location not specified",
    compensation: req.body.compensation || "Not disclosed",
    actualApplicationUrl: reqUrl || null,
    applicationUrl: reqUrl || null,
    recruiterContact: req.body.recruiterContact || "",
    stage: initialStage,
    appliedDate: req.body.appliedDate ?? (initialStage === 'Applied' ? today : null),
    deadline: req.body.deadline || null,
    interviewDate: req.body.interviewDate || null,
    nextAction: req.body.nextAction || "Follow up on application status",
    notes: req.body.notes || "",
    reminders: req.body.reminders || [],
    timeline: [
      {
        date: today,
        status: initialStage,
        note: "Application entered into tracking pipeline"
      }
    ]
  };

  db.applications.unshift(newApp);
  logActivity(db, "Pipeline Created", "application", `Started tracking application: ${newApp.title} at ${newApp.company}`);
  saveDatabase(db);
  res.status(201).json(newApp);
});

app.patch('/api/applications/:id', (req, res) => {
  const db = loadDatabase();
  const appItem = db.applications.find(a => a.id === req.params.id);
  if (!appItem) return res.status(404).json({ error: 'Application not found' });

  const oldStage = appItem.stage;
  const {
    stage, notes, nextAction, interviewDate, appliedDate,
    deadline, recruiterContact, actualApplicationUrl, applicationUrl, reminderToAdd
  } = req.body;

  if (stage && stage !== oldStage) {
    appItem.stage = stage;
    appItem.timeline = appItem.timeline || [];
    appItem.timeline.unshift({
      date: new Date().toISOString().split('T')[0],
      status: stage,
      note: `Moved stage from ${oldStage} to ${stage}`
    });
    if (stage === 'Applied' && !appItem.appliedDate) {
      appItem.appliedDate = new Date().toISOString().split('T')[0];
    }
    logActivity(db, "Stage Changed", "application", `${appItem.company} - ${appItem.title} moved to ${stage}`);
  }

  if (notes !== undefined) appItem.notes = notes;
  if (nextAction !== undefined) appItem.nextAction = nextAction;
  if (interviewDate !== undefined) appItem.interviewDate = interviewDate;
  if (appliedDate !== undefined) appItem.appliedDate = appliedDate;
  if (deadline !== undefined) appItem.deadline = deadline;
  if (recruiterContact !== undefined) appItem.recruiterContact = recruiterContact;
  const newUrl = actualApplicationUrl ?? applicationUrl;
  if (newUrl !== undefined) {
    appItem.actualApplicationUrl = newUrl;
    appItem.applicationUrl = newUrl;
  }
  if (reminderToAdd) {
    appItem.reminders = appItem.reminders || [];
    appItem.reminders.push(reminderToAdd);
  }

  saveDatabase(db);
  res.json(appItem);
});

app.delete('/api/applications/:id', (req, res) => {
  const db = loadDatabase();
  const idx = db.applications.findIndex(a => a.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Application not found' });
  const removed = db.applications.splice(idx, 1)[0];
  logActivity(db, "Removed", "application", `Deleted application for ${removed.company}`);
  saveDatabase(db);
  res.json({ success: true, removedId: req.params.id });
});

// -------------------------------------------------------------
// 9. RESUME INTELLIGENCE, TAILORING & SUBMISSION ARCHIVES
// -------------------------------------------------------------
registerResumeRoutes(app, logActivity);

// -------------------------------------------------------------
// 9B. INTERVIEW PREPARATION, LEARNING PLANNERS & REVISION CENTER
// -------------------------------------------------------------
registerPrepRoutes(app, logActivity);

// -------------------------------------------------------------
// 10. GITHUB & PORTFOLIO INTELLIGENCE
// -------------------------------------------------------------
app.get('/api/github/analyze/:username', async (req, res) => {
  try {
    const analysis = await analyzeGitHubProfile(req.params.username);
    res.json(analysis);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// 11. INTERVIEW PREP (DSA & ROLE-WISE QUESTIONS)
// -------------------------------------------------------------
app.get('/api/prep/dsa', (req, res) => {
  const db = loadDatabase();
  let results = [...db.dsaQuestions];
  const { difficulty, topic, search } = req.query;

  if (search) {
    const q = search.toLowerCase();
    results = results.filter(d =>
      d.title.toLowerCase().includes(q) ||
      d.topic.toLowerCase().includes(q) ||
      d.companies.some(c => c.toLowerCase().includes(q))
    );
  }

  if (difficulty && difficulty !== 'All') {
    results = results.filter(d => d.difficulty.toLowerCase() === difficulty.toLowerCase());
  }

  if (topic && topic !== 'All') {
    results = results.filter(d => d.topic.toLowerCase() === topic.toLowerCase());
  }

  res.json({ total: results.length, questions: results });
});

app.patch('/api/prep/dsa/:id/toggle', (req, res) => {
  const db = loadDatabase();
  const q = db.dsaQuestions.find(item => item.id === req.params.id);
  if (!q) return res.status(404).json({ error: 'Question not found' });
  q.solved = !q.solved;
  if (req.body.notes !== undefined) q.notes = req.body.notes;
  logActivity(db, q.solved ? "Solved" : "Unmarked", "dsa", `Problem: ${q.title}`);
  saveDatabase(db);
  res.json(q);
});

app.get('/api/prep/interview', (req, res) => {
  const db = loadDatabase();
  let results = [...db.interviewQuestions];
  const { track, search } = req.query;

  if (search) {
    const q = search.toLowerCase();
    results = results.filter(iq =>
      iq.question.toLowerCase().includes(q) ||
      iq.track.toLowerCase().includes(q) ||
      iq.category.toLowerCase().includes(q)
    );
  }

  if (track && track !== 'All') {
    results = results.filter(iq => iq.track.toLowerCase() === track.toLowerCase());
  }

  res.json({ total: results.length, questions: results });
});

app.patch('/api/prep/interview/:id/toggle', (req, res) => {
  const db = loadDatabase();
  const iq = db.interviewQuestions.find(item => item.id === req.params.id);
  if (!iq) return res.status(404).json({ error: 'Question not found' });
  iq.solved = !iq.solved;
  saveDatabase(db);
  res.json(iq);
});

// -------------------------------------------------------------
// 12. APTITUDE PRACTICE MODULE
// -------------------------------------------------------------
app.get('/api/aptitude/questions', (req, res) => {
  const db = loadDatabase();
  let results = [...db.aptitudeQuestions];
  const { category } = req.query;

  if (category && category !== 'All') {
    results = results.filter(a => a.category.toLowerCase() === category.toLowerCase());
  }

  const clientQuestions = results.map(({ correctAnswerIndex, explanation, ...rest }) => rest);
  res.json({ total: clientQuestions.length, questions: clientQuestions });
});

app.post('/api/aptitude/submit', (req, res) => {
  const db = loadDatabase();
  const userAnswers = req.body.answers || {};
  
  let totalScore = 0;
  const detailedResults = [];

  db.aptitudeQuestions.forEach(q => {
    const userSelected = userAnswers[q.id];
    const isCorrect = userSelected !== undefined && Number(userSelected) === q.correctAnswerIndex;
    if (isCorrect) totalScore++;

    detailedResults.push({
      id: q.id,
      category: q.category,
      subtopic: q.subtopic,
      question: q.question,
      options: q.options,
      userAnswer: userSelected !== undefined ? q.options[userSelected] : "Skipped",
      correctAnswer: q.options[q.correctAnswerIndex],
      isCorrect,
      explanation: q.explanation
    });
  });

  const accuracy = Math.round((totalScore / (db.aptitudeQuestions.length || 1)) * 100);
  logActivity(db, "Practice Quiz", "aptitude", `Scored ${totalScore}/${db.aptitudeQuestions.length} (${accuracy}%) on Aptitude`);
  saveDatabase(db);

  res.json({
    totalScore,
    totalQuestions: db.aptitudeQuestions.length,
    accuracy,
    detailedResults
  });
});

// -------------------------------------------------------------
// 13. CAREER ROADMAPS
// -------------------------------------------------------------
app.get('/api/roadmaps', (req, res) => {
  const db = loadDatabase();
  res.json({ roadmaps: db.roadmaps });
});

app.patch('/api/roadmaps/:id/milestones/:milestoneId', (req, res) => {
  const db = loadDatabase();
  const roadmap = db.roadmaps.find(r => r.id === req.params.id);
  if (!roadmap) return res.status(404).json({ error: 'Roadmap not found' });

  const milestone = roadmap.milestones.find(m => m.id === req.params.milestoneId);
  if (!milestone) return res.status(404).json({ error: 'Milestone not found' });

  milestone.completed = !milestone.completed;
  logActivity(db, milestone.completed ? "Milestone Completed" : "Milestone Unchecked", "roadmap", `${roadmap.title} -> ${milestone.title}`);
  saveDatabase(db);
  res.json(roadmap);
});

// Serve static frontend in production
const DIST_DIR = path.join(__dirname, '..', 'dist');
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

// Global safe error handler (never leaks stack traces in production)
app.use((err, req, res, next) => {
  if (err?.message === 'Origin not permitted by CORS policy') {
    return res.status(403).json({ error: err.message });
  }
  console.error('[Orbit Server Error]', err?.message || err);
  res.status(err?.status || 500).json({
    error: process.env.NODE_ENV === 'production' ? 'Internal server error' : (err?.message || 'Internal server error')
  });
});

// Start Express server if run directly (and not imported in test runner)
const isDirectRun = process.argv[1] && (
  process.argv[1].endsWith('server' + path.sep + 'index.js') ||
  process.argv[1].endsWith('server/index.js')
);

export function validateProductionStartupConfig() {
  if (process.env.NODE_ENV === 'production' && process.env.ORBIT_ALLOW_JSON_IN_PROD !== 'true' && !isPostgresConfigured()) {
    throw new Error('Production startup blocked: DATABASE_URL is required (PostgreSQL).');
  }
  return true;
}

if (isDirectRun && process.env.NODE_ENV !== 'test') {
  validateProductionStartupConfig();
  await initDatabaseFromPostgres().catch((err) => {
    console.error('[CareerOS PG Hydration Error]', err.message);
    if (process.env.NODE_ENV === 'production') throw err;
  });
  const httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(`[CareerOS Backend] Running on 0.0.0.0:${PORT} (${process.env.NODE_ENV || 'development'})`);
    if (process.env.ORBIT_ENABLE_SCHEDULER !== 'false') {
      syncScheduler.start({ initialDelayMs: 20000, tickIntervalMs: 5 * 60 * 1000 });
    }
  });

  const gracefulShutdown = async (signal) => {
    console.log(`[CareerOS Backend] Received ${signal}, shutting down gracefully...`);
    syncScheduler.stop();
    await flushPostgresSync().catch(() => {});
    await closePgPool().catch(() => {});
    httpServer.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
}

export default app;
