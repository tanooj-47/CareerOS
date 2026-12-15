import { isPostgresConfigured, initPgPool, withPgTransaction } from './postgresPool.js';
import { runMigrations } from './migrateRunner.js';

let syncInFlight = null;
let syncPending = false;
let lastDbSnapshot = null;

function safeJson(val, fallback) {
  if (val == null) return fallback;
  if (typeof val === 'object') return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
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
    pool.query('SELECT user_id, state_json FROM app_state_snapshots')
  ]);

  // If Neon has no opportunities yet (fresh empty PG), fall back cleanly to seed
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

async function syncStateToPostgres(rawDb) {
  if (!isPostgresConfigured() || !rawDb) return;
  const userIds = ['usr_101', ...Object.keys(rawDb.userWorkspaces || {})];

  await withPgTransaction(async (client) => {
    for (const userId of userIds) {
      const ws = userId === 'usr_101' ? rawDb : rawDb.userWorkspaces[userId];
      if (!ws) continue;

      // Ensure user exists if in rawDb.users
      const u = (rawDb.users || []).find((x) => x.id === userId);
      if (u) {
        await client.query(
          `INSERT INTO users (id, email, password_hash, role, is_demo, display_name)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, display_name = EXCLUDED.display_name, updated_at = NOW()`,
          [u.id, u.email, u.passwordHash, u.role, Boolean(u.isDemo), u.displayName || '']
        );
      } else if (userId === 'usr_101') {
        // Skip if usr_101 hasn't been created in users yet
        const chk = await client.query('SELECT 1 FROM users WHERE id = $1', ['usr_101']);
        if (chk.rowCount === 0) continue;
      } else {
        continue;
      }

      const prof = ws.profile || {};
      await client.query(
        `INSERT INTO candidate_profiles (user_id, name, headline, email, skills, preferences, target_roles, profile_data, updated_at)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, $8::jsonb, NOW())
         ON CONFLICT (user_id) DO UPDATE SET name = EXCLUDED.name, email = EXCLUDED.email, skills = EXCLUDED.skills, profile_data = EXCLUDED.profile_data, updated_at = NOW()`,
        [userId, prof.name || '', prof.headline || '', prof.email || '', JSON.stringify(prof.skills || []), JSON.stringify(prof.preferences || {}), JSON.stringify(prof.targetRoles || []), JSON.stringify(prof)]
      );

      for (const app of (ws.applications || []).slice(0, 100)) {
        await client.query(
          `INSERT INTO applications (id, user_id, company, role, stage, status, applied_url, notes, metadata)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb)
           ON CONFLICT (id) DO UPDATE SET stage = EXCLUDED.stage, status = EXCLUDED.status, notes = EXCLUDED.notes, metadata = EXCLUDED.metadata, updated_at = NOW()`,
          [String(app.id), userId, String(app.company || ''), String(app.role || ''), String(app.stage || 'Saved'), String(app.status || app.stage || 'Saved'), app.appliedUrl || null, String(app.notes || ''), JSON.stringify(app)]
        );
      }

      for (const lp of (ws.learningPlans || []).slice(0, 20)) {
        await client.query(
          `INSERT INTO learning_plans (id, user_id, track, level, duration_days, plan_data)
           VALUES ($1, $2, $3, $4, $5, $6::jsonb)
           ON CONFLICT (id) DO UPDATE SET plan_data = EXCLUDED.plan_data, updated_at = NOW()`,
          [String(lp.id), userId, String(lp.track || 'dsa'), String(lp.level || 'Intermediate'), Number(lp.durationDays || 30), JSON.stringify(lp)]
        );
      }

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

      for (const cs of (ws.codeSubmissions || []).slice(0, 100)) {
        if (!cs?.id) continue;
        await client.query(
          `INSERT INTO code_submissions (id, user_id, problem_id, topic_key, language, status, verdict, code, result_data)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb)
           ON CONFLICT (id) DO NOTHING`,
          [String(cs.id), userId, String(cs.problemId || ''), String(cs.topicKey || ''), String(cs.language || 'C++17'), String(cs.status || ''), String(cs.verdict || ''), String(cs.code || ''), JSON.stringify(cs)]
        );
      }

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
        console.warn('[CareerOS PG Write-Through Sync]', err.message);
      }
    } while (syncPending);
    syncInFlight = null;
  })();
}

export async function flushPostgresSync() {
  if (syncInFlight) {
    await syncInFlight.catch(() => {});
  }
}
