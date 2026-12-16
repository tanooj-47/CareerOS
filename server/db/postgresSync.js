import { isPostgresConfigured, initPgPool, withPgTransaction } from './postgresPool.js';
import { runMigrations } from './migrateRunner.js';

let syncInFlight = null;
let syncPending = false;
let lastDbSnapshot = null;
let syncStatus = {
  lastSyncSuccessAt: null,
  lastSyncError: null,
  consecutiveFailures: 0
};

export function getPostgresSyncStatus() {
  return { ...syncStatus };
}

function safeJson(val, fallback) {
  if (val == null) return fallback;
  if (typeof val === 'object') return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
}

function toIsoOrNull(val) {
  if (!val) return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export async function hydrateDatabaseFromPostgres(baseSeed) {
  if (!isPostgresConfigured()) return null;
  await runMigrations();
  const pool = await initPgPool();

  const [
    usersRes,
    sessionsRes,
    profilesRes,
    oppsRes,
    companiesRes,
    bookmarksRes,
    origRes,
    tailoredRes,
    trvRes,
    archivesRes,
    appsRes,
    plansRes,
    tpRes,
    dcRes,
    subsRes,
    revRes,
    notesRes,
    customPrepRes,
    snapRes
  ] = await Promise.all([
    pool.query('SELECT id, email, password_hash, role, is_demo, display_name, created_at FROM users'),
    pool.query('SELECT id, user_id, token_hash, csrf_token, expires_at, revoked_at, created_at FROM sessions WHERE revoked_at IS NULL AND expires_at > NOW()'),
    pool.query('SELECT user_id, name, headline, email, skills, preferences, target_roles, profile_data FROM candidate_profiles'),
    pool.query('SELECT id, raw_data, company_name, title, role_type, employment_type, location, work_mode, source, source_type, apply_url, listing_url, verification_status, eligibility_status, deadline_at, is_expired, description, required_skills, preferred_skills FROM opportunities'),
    pool.query('SELECT id, name, careers_url, ats_provider, ats_board_token, company_size, industry, metadata FROM companies'),
    pool.query('SELECT user_id, opportunity_id FROM bookmarks'),
    pool.query('SELECT id, user_id, filename, storage_key, storage_provider, mime_type, size_bytes, sha256, ats_score, is_default, parsed_content, raw_text, created_at FROM original_resumes ORDER BY created_at DESC'),
    pool.query('SELECT id, user_id, original_resume_id, opportunity_id, filename, job_title, company, lifecycle_status, ats_score, original_score, score_delta, content, analysis, created_at FROM tailored_resumes ORDER BY created_at DESC'),
    pool.query('SELECT id, tailored_resume_id, user_id, version_number, storage_key, format, ats_score, snapshot, created_at FROM tailored_resume_versions ORDER BY version_number DESC'),
    pool.query('SELECT id, user_id, application_id, tailored_resume_id, original_resume_id, storage_key, filename, snapshot, submitted_at FROM submitted_resume_archives ORDER BY submitted_at DESC'),
    pool.query('SELECT id, user_id, opportunity_id, company, role, stage, status, applied_url, applied_at, deadline_at, interview_date, tailored_resume_id, submitted_archive_id, notes, metadata, created_at FROM applications ORDER BY created_at DESC'),
    pool.query('SELECT id, user_id, track, level, duration_days, plan_data, created_at FROM learning_plans ORDER BY created_at DESC'),
    pool.query('SELECT user_id, topic_key, track, status, mastery_score, practice_completed_count, challenge_attempts, challenge_solved, data FROM topic_progress'),
    pool.query('SELECT id, user_id, challenge_date, track, problems, data, created_at FROM daily_challenges ORDER BY created_at DESC'),
    pool.query('SELECT id, user_id, problem_id, topic_key, daily_challenge_id, language, status, verdict, passed_count, total_count, execution_time_ms, memory_kb, code, result_data, created_at FROM code_submissions ORDER BY created_at DESC'),
    pool.query('SELECT id, user_id, topic_key, due_date, status, interval_days, data, created_at FROM revision_schedules'),
    pool.query('SELECT id, user_id, topic_key, filename, storage_key, mime_type, size_bytes, extracted_text, created_at FROM uploaded_notes ORDER BY created_at DESC'),
    pool.query('SELECT id, user_id, company_name, job_role, job_description, jd_hash, session_data, created_at, updated_at FROM custom_prep_sessions ORDER BY updated_at DESC'),
    pool.query('SELECT user_id, state_json FROM app_state_snapshots')
  ]);

  if (oppsRes.rowCount === 0 && usersRes.rowCount === 0) {
    return null;
  }

  const db = {
    ...baseSeed,
    schemaVersion: 3,
    users: usersRes.rows.map((u) => ({
      id: u.id,
      email: u.email,
      passwordHash: u.password_hash,
      role: u.role,
      isDemo: Boolean(u.is_demo),
      displayName: u.display_name || '',
      createdAt: u.created_at
    })),
    sessions: sessionsRes.rows.map((s) => ({
      id: s.id,
      userId: s.user_id,
      tokenHash: s.token_hash,
      csrfToken: s.csrf_token,
      expiresAt: new Date(s.expires_at).toISOString(),
      revokedAt: s.revoked_at ? new Date(s.revoked_at).toISOString() : null,
      createdAt: new Date(s.created_at).toISOString()
    })),
    discoveredCompanies: companiesRes.rows.map((c) => {
      const meta = safeJson(c.metadata, {});
      return { id: c.id, name: c.name, careersUrl: c.careers_url, atsProvider: c.ats_provider, atsBoardToken: c.ats_board_token, ...meta };
    }),
    opportunities: oppsRes.rows.map((o) => {
      const raw = safeJson(o.raw_data, {});
      return {
        ...raw,
        id: o.id,
        company: raw.company || o.company_name,
        title: raw.title || o.title,
        applyUrl: raw.applyUrl || o.apply_url,
        listingUrl: raw.listingUrl || o.listing_url,
        verificationStatus: raw.verificationStatus || o.verification_status,
        eligibilityStatus: raw.eligibilityStatus || o.eligibility_status,
        isExpired: Boolean(o.is_expired)
      };
    }),
    userWorkspaces: {}
  };

  const bookmarksByUser = new Map();
  for (const b of bookmarksRes.rows) {
    if (!bookmarksByUser.has(b.user_id)) bookmarksByUser.set(b.user_id, new Set());
    bookmarksByUser.get(b.user_id).add(b.opportunity_id);
  }
  const ownerBm = bookmarksByUser.get('usr_101') || new Set();
  for (const opp of db.opportunities) {
    if (ownerBm.has(opp.id)) opp.bookmarked = true;
  }

  const snapByUser = new Map();
  for (const s of snapRes.rows) {
    snapByUser.set(s.user_id, safeJson(s.state_json, {}));
  }

  const getTarget = (userId) => {
    if (userId === 'usr_101') return db;
    if (!db.userWorkspaces[userId]) {
      db.userWorkspaces[userId] = {
        profile: { id: userId, name: 'CareerOS Candidate', email: '', skills: [], targetRoles: [], preferences: {} },
        applications: [],
        originalResumes: [],
        resumeAnalyses: [],
        tailoredResumes: [],
        tailoredResumeVersions: [],
        submittedResumeArchives: [],
        learningPlans: [],
        topicProgress: [],
        customDsaProblems: [],
        dailyChallenges: [],
        challengeAttempts: [],
        revisionSchedules: [],
        revisionSessions: [],
        studyNotes: [],
        jobPrepWorkspaces: [],
        customPrepSessions: [],
        interviewSimulations: [],
        codeSubmissions: [],
        hintEvents: [],
        csExerciseAttempts: [],
        sdExerciseSubmissions: [],
        dailyChallengeHistory: [],
        codeDrafts: [],
        applicationIntents: [],
        activityLog: [],
        bookmarkedIds: Array.from(bookmarksByUser.get(userId) || [])
      };
    }
    return db.userWorkspaces[userId];
  };

  for (const u of usersRes.rows) {
    if (u.id !== 'usr_101') getTarget(u.id);
  }

  for (const p of profilesRes.rows) {
    const t = getTarget(p.user_id);
    const pd = safeJson(p.profile_data, {});
    t.profile = { ...pd, id: p.user_id, name: p.name || pd.name || '', email: p.email || pd.email || '', skills: safeJson(p.skills, pd.skills || []) };
  }

  const resetUserArrays = (t) => {
    t.originalResumes = [];
    t.tailoredResumes = [];
    t.tailoredResumeVersions = [];
    t.submittedResumeArchives = [];
    t.applications = [];
    t.learningPlans = [];
    t.topicProgress = [];
    t.dailyChallenges = [];
    t.codeSubmissions = [];
    t.revisionSchedules = [];
    t.studyNotes = [];
    t.customPrepSessions = [];
  };
  resetUserArrays(db);
  Object.values(db.userWorkspaces).forEach(resetUserArrays);

  for (const r of origRes.rows) {
    getTarget(r.user_id).originalResumes.push({
      id: r.id,
      userId: r.user_id,
      filename: r.filename,
      storageKey: r.storage_key,
      storageProvider: r.storage_provider,
      mimeType: r.mime_type,
      fileSize: r.size_bytes,
      sha256: r.sha256,
      atsScore: r.ats_score,
      isDefault: Boolean(r.is_default),
      parsedContent: safeJson(r.parsed_content, {}),
      rawTextPreview: (r.raw_text || '').slice(0, 12000),
      uploadedAt: r.created_at
    });
  }
  db.resumes = db.originalResumes;

  for (const tr of tailoredRes.rows) {
    getTarget(tr.user_id).tailoredResumes.push({
      id: tr.id,
      originalResumeId: tr.original_resume_id,
      opportunityId: tr.opportunity_id,
      filename: tr.filename,
      jobTitle: tr.job_title,
      company: tr.company,
      lifecycleStatus: tr.lifecycle_status,
      atsScore: tr.ats_score,
      originalScore: tr.original_score,
      scoreDelta: tr.score_delta,
      content: safeJson(tr.content, {}),
      jobAnalysis: safeJson(tr.analysis, {}),
      createdAt: tr.created_at
    });
  }

  for (const v of trvRes.rows) {
    const snap = safeJson(v.snapshot, {});
    getTarget(v.user_id).tailoredResumeVersions.push({ ...snap, id: v.id, tailoredResumeId: v.tailored_resume_id, versionNumber: v.version_number });
  }

  for (const a of archivesRes.rows) {
    const snap = safeJson(a.snapshot, {});
    getTarget(a.user_id).submittedResumeArchives.push({ ...snap, id: a.id, applicationId: a.application_id, submittedFilename: a.filename });
  }

  for (const app of appsRes.rows) {
    const meta = safeJson(app.metadata, {});
    getTarget(app.user_id).applications.push({
      ...meta,
      id: app.id,
      opportunityId: app.opportunity_id,
      company: app.company,
      role: app.role,
      stage: app.stage,
      status: app.status,
      appliedUrl: app.applied_url,
      notes: app.notes
    });
  }

  for (const lp of plansRes.rows) {
    const pd = safeJson(lp.plan_data, {});
    getTarget(lp.user_id).learningPlans.push({ ...pd, id: lp.id, track: lp.track, level: lp.level, durationDays: lp.duration_days });
  }

  for (const tp of tpRes.rows) {
    const d = safeJson(tp.data, {});
    getTarget(tp.user_id).topicProgress.push({ ...d, topicKey: tp.topic_key, track: tp.track, status: tp.status, masteryScore: tp.mastery_score });
  }

  for (const dc of dcRes.rows) {
    const d = safeJson(dc.data, {});
    getTarget(dc.user_id).dailyChallenges.push({ ...d, id: dc.id, date: dc.challenge_date, track: dc.track });
  }

  for (const cs of subsRes.rows) {
    const rd = safeJson(cs.result_data, {});
    getTarget(cs.user_id).codeSubmissions.push({ ...rd, id: cs.id, problemId: cs.problem_id, topicKey: cs.topic_key, language: cs.language, status: cs.status, verdict: cs.verdict });
  }

  for (const rs of revRes.rows) {
    const d = safeJson(rs.data, {});
    getTarget(rs.user_id).revisionSchedules.push({ ...d, id: rs.id, topicKey: rs.topic_key, dueDate: rs.due_date, status: rs.status, intervalDays: rs.interval_days });
  }

  for (const n of notesRes.rows) {
    getTarget(n.user_id).studyNotes.push({ id: n.id, topicKey: n.topic_key, filename: n.filename, storageKey: n.storage_key, mimeType: n.mime_type, sizeBytes: n.size_bytes, extractedText: n.extracted_text, createdAt: n.created_at });
  }

  for (const cp of customPrepRes.rows) {
    const sd = safeJson(cp.session_data, {});
    getTarget(cp.user_id).customPrepSessions.push({
      ...sd,
      id: cp.id,
      userId: cp.user_id,
      companyName: cp.company_name,
      jobRole: cp.job_role,
      jobDescription: cp.job_description,
      jdHash: cp.jd_hash,
      createdAt: sd.createdAt || toIsoOrNull(cp.created_at),
      updatedAt: sd.updatedAt || toIsoOrNull(cp.updated_at)
    });
  }

  for (const [uid, snap] of snapByUser.entries()) {
    const t = getTarget(uid);
    for (const k of ['activityLog', 'challengeAttempts', 'hintEvents', 'codeDrafts', 'dailyChallengeHistory', 'jobPrepWorkspaces', 'interviewSimulations', 'applicationIntents', 'resumeAnalyses']) {
      if (snap[k] !== undefined) t[k] = snap[k];
    }
    if (uid === 'usr_101') {
      if (snap.sourceHealth) db.sourceHealth = snap.sourceHealth;
      if (snap.sourceSyncRuns) db.sourceSyncRuns = snap.sourceSyncRuns;
    }
  }

  return db;
}

export async function syncStateToPostgres(rawDb) {
  if (!isPostgresConfigured() || !rawDb) return;
  const userIds = ['usr_101', ...Object.keys(rawDb.userWorkspaces || {})];

  await withPgTransaction(async (client) => {
    const oppRes = await client.query('SELECT id FROM opportunities');
    const validOppIds = new Set(oppRes.rows.map((r) => r.id));

    for (const userId of userIds) {
      const ws = userId === 'usr_101' ? rawDb : rawDb.userWorkspaces[userId];
      if (!ws) continue;

      const u = (rawDb.users || []).find((x) => x.id === userId);
      if (u) {
        await client.query(
          `INSERT INTO users (id, email, password_hash, role, is_demo, display_name)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, display_name = EXCLUDED.display_name, updated_at = NOW()`,
          [u.id, u.email, u.passwordHash, u.role, Boolean(u.isDemo), u.displayName || '']
        );
      } else if (userId === 'usr_101') {
        const chk = await client.query('SELECT 1 FROM users WHERE id = $1', ['usr_101']);
        if (chk.rowCount === 0) continue;
      } else {
        continue;
      }

      // Sessions for this user
      const userSessions = (rawDb.sessions || []).filter((s) => s.userId === userId);
      for (const s of userSessions) {
        await client.query(
          `INSERT INTO sessions (id, user_id, token_hash, csrf_token, expires_at, revoked_at)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (id) DO UPDATE SET revoked_at = EXCLUDED.revoked_at, expires_at = EXCLUDED.expires_at`,
          [s.id, s.userId, s.tokenHash, s.csrfToken, s.expiresAt, s.revokedAt || null]
        );
      }

      // Profile
      const prof = ws.profile || {};
      await client.query(
        `INSERT INTO candidate_profiles (user_id, name, headline, email, skills, preferences, target_roles, profile_data, updated_at)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, $8::jsonb, NOW())
         ON CONFLICT (user_id) DO UPDATE SET name = EXCLUDED.name, email = EXCLUDED.email, skills = EXCLUDED.skills, profile_data = EXCLUDED.profile_data, updated_at = NOW()`,
        [userId, prof.name || '', prof.headline || '', prof.email || '', JSON.stringify(prof.skills || []), JSON.stringify(prof.preferences || {}), JSON.stringify(prof.targetRoles || []), JSON.stringify(prof)]
      );

      // Original resumes (upsert + delete removed)
      const origList = ws.originalResumes || [];
      const origIds = origList.map((r) => String(r.id));
      for (const r of origList) {
        await client.query(
          `INSERT INTO original_resumes (id, user_id, filename, storage_key, storage_provider, mime_type, size_bytes, sha256, ats_score, is_default, parsed_content, raw_text, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, $12, COALESCE($13::timestamptz, NOW()))
           ON CONFLICT (id) DO UPDATE SET ats_score = EXCLUDED.ats_score, is_default = EXCLUDED.is_default, parsed_content = EXCLUDED.parsed_content, storage_key = COALESCE(EXCLUDED.storage_key, original_resumes.storage_key), updated_at = NOW()`,
          [String(r.id), userId, String(r.filename || 'resume.pdf'), r.storageKey || r.storagePath || null, String(r.storageProvider || 'local'), String(r.mimeType || 'application/pdf'), Number(r.fileSize || r.sizeBytes || 0), r.sha256 || null, Number(r.atsScore || 0), Boolean(r.isDefault), JSON.stringify(r.parsedContent || {}), String(r.rawTextPreview || ''), toIsoOrNull(r.uploadedAt)]
        );
      }
      await client.query('DELETE FROM original_resumes WHERE user_id = $1 AND NOT (id = ANY($2::text[]))', [userId, origIds]);
      const validOrigSet = new Set(origIds);

      // Tailored resumes (upsert + delete removed)
      const trList = ws.tailoredResumes || [];
      const trIds = trList.map((t) => String(t.id));
      for (const t of trList) {
        const origFk = t.originalResumeId && validOrigSet.has(String(t.originalResumeId)) ? String(t.originalResumeId) : null;
        const oppFk = t.opportunityId && validOppIds.has(String(t.opportunityId)) ? String(t.opportunityId) : null;
        await client.query(
          `INSERT INTO tailored_resumes (id, user_id, original_resume_id, opportunity_id, filename, job_title, company, lifecycle_status, ats_score, original_score, score_delta, content, analysis, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13::jsonb, COALESCE($14::timestamptz, NOW()))
           ON CONFLICT (id) DO UPDATE SET lifecycle_status = EXCLUDED.lifecycle_status, ats_score = EXCLUDED.ats_score, content = EXCLUDED.content, analysis = EXCLUDED.analysis, updated_at = NOW()`,
          [String(t.id), userId, origFk, oppFk, String(t.filename || 'tailored.pdf'), String(t.jobTitle || ''), String(t.company || ''), String(t.lifecycleStatus || 'Active'), Number(t.atsScore || 0), Number(t.originalScore || 0), Number(t.scoreDelta || 0), JSON.stringify(t.content || {}), JSON.stringify(t.jobAnalysis || t.analysis || {}), toIsoOrNull(t.createdAt)]
        );
      }
      await client.query('DELETE FROM tailored_resumes WHERE user_id = $1 AND NOT (id = ANY($2::text[]))', [userId, trIds]);
      const validTrSet = new Set(trIds);

      // Tailored resume versions
      const trvList = (ws.tailoredResumeVersions || []).filter((v) => v?.tailoredResumeId && validTrSet.has(String(v.tailoredResumeId)));
      for (const v of trvList) {
        await client.query(
          `INSERT INTO tailored_resume_versions (id, tailored_resume_id, user_id, version_number, storage_key, format, ats_score, snapshot, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, COALESCE($9::timestamptz, NOW()))
           ON CONFLICT (id) DO NOTHING`,
          [String(v.id), String(v.tailoredResumeId), userId, Number(v.versionNumber || 1), v.storageKey || null, String(v.format || 'json'), Number(v.atsScore || 0), JSON.stringify(v), toIsoOrNull(v.createdAt)]
        );
      }

      // Immutable submitted resume archives
      for (const a of ws.submittedResumeArchives || []) {
        const trFk = a.tailoredResumeId && validTrSet.has(String(a.tailoredResumeId)) ? String(a.tailoredResumeId) : null;
        const origFk = a.originalResumeId && validOrigSet.has(String(a.originalResumeId)) ? String(a.originalResumeId) : null;
        await client.query(
          `INSERT INTO submitted_resume_archives (id, user_id, application_id, tailored_resume_id, original_resume_id, storage_key, filename, snapshot, submitted_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, COALESCE($9::timestamptz, NOW()))
           ON CONFLICT (id) DO NOTHING`,
          [String(a.id), userId, a.applicationId ? String(a.applicationId) : null, trFk, origFk, a.storageKey || a.immutableFilePath || null, String(a.submittedFilename || a.filename || ''), JSON.stringify(a), toIsoOrNull(a.submittedAt || a.createdAt)]
        );
      }

      // Applications (upsert + delete removed)
      const appList = ws.applications || [];
      const appIds = appList.map((a) => String(a.id));
      for (const app of appList) {
        const oppFk = app.opportunityId && validOppIds.has(String(app.opportunityId)) ? String(app.opportunityId) : null;
        const trFk = app.tailoredResumeId && validTrSet.has(String(app.tailoredResumeId)) ? String(app.tailoredResumeId) : null;
        await client.query(
          `INSERT INTO applications (id, user_id, opportunity_id, company, role, stage, status, applied_url, tailored_resume_id, notes, metadata)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb)
           ON CONFLICT (id) DO UPDATE SET stage = EXCLUDED.stage, status = EXCLUDED.status, notes = EXCLUDED.notes, tailored_resume_id = EXCLUDED.tailored_resume_id, metadata = EXCLUDED.metadata, updated_at = NOW()`,
          [String(app.id), userId, oppFk, String(app.company || ''), String(app.role || ''), String(app.stage || 'Saved'), String(app.status || app.stage || 'Saved'), app.appliedUrl || null, trFk, String(app.notes || ''), JSON.stringify(app)]
        );
      }
      await client.query('DELETE FROM applications WHERE user_id = $1 AND NOT (id = ANY($2::text[]))', [userId, appIds]);

      // Learning plans (upsert + delete removed)
      const planList = ws.learningPlans || [];
      const planIds = planList.map((p) => String(p.id));
      for (const lp of planList) {
        await client.query(
          `INSERT INTO learning_plans (id, user_id, track, level, duration_days, plan_data)
           VALUES ($1, $2, $3, $4, $5, $6::jsonb)
           ON CONFLICT (id) DO UPDATE SET plan_data = EXCLUDED.plan_data, updated_at = NOW()`,
          [String(lp.id), userId, String(lp.track || 'dsa'), String(lp.level || 'Intermediate'), Number(lp.durationDays || 30), JSON.stringify(lp)]
        );
      }
      await client.query('DELETE FROM learning_plans WHERE user_id = $1 AND NOT (id = ANY($2::text[]))', [userId, planIds]);

      // Topic progress
      const tpList = Array.isArray(ws.topicProgress) ? ws.topicProgress : Object.values(ws.topicProgress || {});
      for (const tp of tpList) {
        if (!tp?.topicKey) continue;
        await client.query(
          `INSERT INTO topic_progress (id, user_id, topic_key, track, status, mastery_score, data, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, NOW())
           ON CONFLICT (user_id, topic_key) DO UPDATE SET status = EXCLUDED.status, mastery_score = EXCLUDED.mastery_score, data = EXCLUDED.data, updated_at = NOW()`,
          [`tp_${userId}_${tp.topicKey}`, userId, String(tp.topicKey), String(tp.track || 'dsa'), String(tp.status || 'Not Started'), Number(tp.masteryScore || 0), JSON.stringify(tp)]
        );
      }

      // Daily challenges
      const dcList = Array.isArray(ws.dailyChallenges) ? ws.dailyChallenges : Object.values(ws.dailyChallenges || {});
      for (const dc of dcList) {
        if (!dc?.id) continue;
        await client.query(
          `INSERT INTO daily_challenges (id, user_id, challenge_date, track, problems, data)
           VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb)
           ON CONFLICT (user_id, challenge_date, track) DO UPDATE SET problems = EXCLUDED.problems, data = EXCLUDED.data`,
          [String(dc.id), userId, String(dc.date || dc.challengeDate || 'unknown'), String(dc.track || 'dsa'), JSON.stringify(dc.problems || dc.items || []), JSON.stringify(dc)]
        );
      }

      // Code submissions
      for (const cs of (ws.codeSubmissions || []).slice(0, 200)) {
        if (!cs?.id) continue;
        await client.query(
          `INSERT INTO code_submissions (id, user_id, problem_id, topic_key, language, status, verdict, code, result_data)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb)
           ON CONFLICT (id) DO NOTHING`,
          [String(cs.id), userId, String(cs.problemId || ''), String(cs.topicKey || ''), String(cs.language || 'C++17'), String(cs.status || ''), String(cs.verdict || ''), String(cs.code || ''), JSON.stringify(cs)]
        );
      }

      // Revision schedules (upsert + delete removed)
      const revList = ws.revisionSchedules || [];
      const revIds = revList.map((r) => String(r.id));
      for (const rs of revList) {
        await client.query(
          `INSERT INTO revision_schedules (id, user_id, topic_key, due_date, status, interval_days, data)
           VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
           ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, due_date = EXCLUDED.due_date, interval_days = EXCLUDED.interval_days, data = EXCLUDED.data, updated_at = NOW()`,
          [String(rs.id), userId, String(rs.topicKey || ''), String(rs.dueDate || ''), String(rs.status || 'PENDING'), Number(rs.intervalDays || 3), JSON.stringify(rs)]
        );
      }
      await client.query('DELETE FROM revision_schedules WHERE user_id = $1 AND NOT (id = ANY($2::text[]))', [userId, revIds]);

      // Uploaded study notes (upsert + delete removed)
      const noteList = ws.studyNotes || [];
      const noteIds = noteList.map((n) => String(n.id));
      for (const n of noteList) {
        await client.query(
          `INSERT INTO uploaded_notes (id, user_id, topic_key, filename, storage_key, mime_type, size_bytes, extracted_text)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           ON CONFLICT (id) DO NOTHING`,
          [String(n.id), userId, String(n.topicKey || ''), String(n.filename || 'note.txt'), String(n.storageKey || n.filename || ''), String(n.mimeType || 'text/plain'), Number(n.sizeBytes || 0), String(n.extractedText || '')]
        );
      }
      await client.query('DELETE FROM uploaded_notes WHERE user_id = $1 AND NOT (id = ANY($2::text[]))', [userId, noteIds]);

      // Custom JD preparation sessions (upsert + delete removed)
      const customPrepList = ws.customPrepSessions || [];
      const customPrepIds = customPrepList.map((s) => String(s.id));
      for (const cp of customPrepList) {
        if (!cp?.id) continue;
        await client.query(
          `INSERT INTO custom_prep_sessions (id, user_id, company_name, job_role, job_description, jd_hash, session_data, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, COALESCE($8::timestamptz, NOW()), COALESCE($9::timestamptz, NOW()))
           ON CONFLICT (id) DO UPDATE SET
             company_name = EXCLUDED.company_name,
             job_role = EXCLUDED.job_role,
             job_description = EXCLUDED.job_description,
             jd_hash = EXCLUDED.jd_hash,
             session_data = EXCLUDED.session_data,
             updated_at = NOW()
           WHERE custom_prep_sessions.user_id = EXCLUDED.user_id`,
          [
            String(cp.id),
            userId,
            String(cp.companyName || ''),
            String(cp.jobRole || ''),
            String(cp.jobDescription || ''),
            String(cp.jdHash || ''),
            JSON.stringify(cp),
            cp.createdAt || null,
            cp.updatedAt || null
          ]
        );
      }
      await client.query('DELETE FROM custom_prep_sessions WHERE user_id = $1 AND NOT (id = ANY($2::text[]))', [userId, customPrepIds]);

      // Bookmarks (sync additions + removals)
      const bmIds = userId === 'usr_101'
        ? (rawDb.opportunities || []).filter((o) => o.bookmarked).map((o) => String(o.id))
        : (ws.bookmarkedIds || []).map((id) => String(id));
      for (const oppId of bmIds) {
        if (!validOppIds.has(oppId)) continue;
        await client.query(
          `INSERT INTO bookmarks (id, user_id, opportunity_id)
           VALUES ($1, $2, $3) ON CONFLICT (user_id, opportunity_id) DO NOTHING`,
          [`bm_${userId}_${oppId}`, userId, oppId]
        );
      }
      await client.query('DELETE FROM bookmarks WHERE user_id = $1 AND NOT (opportunity_id = ANY($2::text[]))', [userId, bmIds]);

      // Auxiliary per-user state snapshot
      await client.query(
        `INSERT INTO app_state_snapshots (user_id, state_json, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (user_id) DO UPDATE SET state_json = EXCLUDED.state_json, updated_at = NOW()`,
        [
          userId,
          JSON.stringify({
            activityLog: ws.activityLog || [],
            challengeAttempts: ws.challengeAttempts || [],
            hintEvents: ws.hintEvents || [],
            codeDrafts: ws.codeDrafts || [],
            dailyChallengeHistory: ws.dailyChallengeHistory || [],
            jobPrepWorkspaces: ws.jobPrepWorkspaces || [],
            interviewSimulations: ws.interviewSimulations || [],
            applicationIntents: ws.applicationIntents || [],
            resumeAnalyses: ws.resumeAnalyses || [],
            ...(userId === 'usr_101' ? { sourceHealth: rawDb.sourceHealth || [], sourceSyncRuns: rawDb.sourceSyncRuns || [] } : {})
          })
        ]
      );
    }
  });

  syncStatus = {
    lastSyncSuccessAt: new Date().toISOString(),
    lastSyncError: null,
    consecutiveFailures: 0
  };
}

export function schedulePostgresSync(rawDb) {
  if (!isPostgresConfigured() || process.env.NODE_ENV === 'test') return;
  lastDbSnapshot = rawDb;
  if (syncInFlight) {
    syncPending = true;
    return;
  }
  syncInFlight = (async () => {
    do {
      syncPending = false;
      try {
        await syncStateToPostgres(lastDbSnapshot);
      } catch (err) {
        syncStatus = {
          lastSyncSuccessAt: syncStatus.lastSyncSuccessAt,
          lastSyncError: err.message,
          consecutiveFailures: syncStatus.consecutiveFailures + 1
        };
        console.error('[CareerOS PG Write-Through Sync FAILED]', err.message);
      }
    } while (syncPending);
    syncInFlight = null;
  })();
}

export async function flushPostgresSync() {
  if (syncInFlight) {
    await syncInFlight;
  }
  if (syncStatus.lastSyncError) {
    throw new Error(`PostgreSQL persistence error: ${syncStatus.lastSyncError}`);
  }
}
