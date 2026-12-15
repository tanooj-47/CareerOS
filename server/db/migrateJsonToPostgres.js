import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { initPgPool, withPgTransaction } from './postgresPool.js';
import { runMigrations } from './migrateRunner.js';

function toIsoOrNull(val) {
  if (!val) return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function hashPlaceholderPassword(raw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(raw, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function createJsonBackup(jsonPath, backupDir) {
  if (!fs.existsSync(jsonPath)) {
    throw new Error(`Source JSON database not found: ${jsonPath}`);
  }
  fs.mkdirSync(backupDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(backupDir, `database.pre_pg_migration.${stamp}.json`);
  fs.copyFileSync(jsonPath, backupPath);
  const srcHash = crypto.createHash('sha256').update(fs.readFileSync(jsonPath)).digest('hex');
  const dstHash = crypto.createHash('sha256').update(fs.readFileSync(backupPath)).digest('hex');
  if (srcHash !== dstHash) {
    throw new Error('Backup checksum verification failed');
  }
  return { backupPath, sha256: srcHash };
}

export async function migrateJsonToPostgres({
  jsonPath = path.resolve(process.cwd(), 'data', 'database.json'),
  backupDir = path.resolve(process.cwd(), 'backups', 'pg_migrations'),
  ownerUserId = 'usr_101',
  ownerEmail = process.env.ORBIT_OWNER_EMAIL || 'owner@orbit.local',
  ownerPassword = null
} = {}) {
  const backup = createJsonBackup(jsonPath, backupDir);
  const rawJson = fs.readFileSync(jsonPath, 'utf-8');
  const db = JSON.parse(rawJson);

  await runMigrations();

  const failedRecords = [];
  const duplicatesSkipped = { companies: 0, opportunities: 0 };

  const companiesSrc = [
    ...(Array.isArray(db.companies) ? db.companies : []),
    ...(Array.isArray(db.discoveredCompanies) ? db.discoveredCompanies : [])
  ];
  const companyMap = new Map();
  for (const c of companiesSrc) {
    const name = String(c?.name || c?.company || '').trim();
    if (!name) continue;
    const norm = name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (companyMap.has(norm)) {
      duplicatesSkipped.companies += 1;
      continue;
    }
    companyMap.set(norm, {
      id: String(c.id || `cmp_${crypto.createHash('md5').update(norm).digest('hex').slice(0, 12)}`),
      name,
      normalized_name: norm,
      careers_url: c.careersUrl || c.url || null,
      ats_provider: c.atsProvider || c.ats || null,
      ats_board_token: c.atsBoardToken || c.boardToken || null,
      company_size: c.size || c.companySize || null,
      industry: c.industry || null,
      metadata: c
    });
  }
  const uniqueCompanies = Array.from(companyMap.values());
  const companyIds = new Set(uniqueCompanies.map((c) => c.id));
  const companyNameToId = new Map(uniqueCompanies.map((c) => [c.normalized_name, c.id]));

  const oppsRaw = Array.isArray(db.opportunities) ? db.opportunities : [];
  const oppMap = new Map();
  for (const o of oppsRaw) {
    if (!o?.id) continue;
    const id = String(o.id);
    if (oppMap.has(id)) {
      duplicatesSkipped.opportunities += 1;
      continue;
    }
    oppMap.set(id, o);
  }
  const uniqueOpps = Array.from(oppMap.values());
  const oppIds = new Set(uniqueOpps.map((o) => String(o.id)));

  await withPgTransaction(async (client) => {
    // 1. Owner user & candidate profile
    const existingOwner = await client.query('SELECT id FROM users WHERE id = $1', [ownerUserId]);
    if (existingOwner.rowCount === 0) {
      // If no ownerPassword provided, use a locked random hash until owner sets password via setup
      const initialSecret = ownerPassword || crypto.randomBytes(32).toString('hex');
      await client.query(
        `INSERT INTO users (id, email, password_hash, role, is_demo, display_name)
         VALUES ($1, $2, $3, 'owner', FALSE, $4)
         ON CONFLICT (id) DO NOTHING`,
        [ownerUserId, ownerEmail.toLowerCase(), hashPlaceholderPassword(initialSecret), db.profile?.name || 'Orbit Owner']
      );
    }

    const prof = db.profile || {};
    await client.query(
      `INSERT INTO candidate_profiles (user_id, name, headline, email, skills, preferences, target_roles, profile_data, updated_at)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, $8::jsonb, NOW())
       ON CONFLICT (user_id) DO UPDATE SET
         name = EXCLUDED.name,
         headline = EXCLUDED.headline,
         email = EXCLUDED.email,
         skills = EXCLUDED.skills,
         preferences = EXCLUDED.preferences,
         target_roles = EXCLUDED.target_roles,
         profile_data = EXCLUDED.profile_data,
         updated_at = NOW()`,
      [
        ownerUserId,
        prof.name || '',
        prof.headline || prof.role || '',
        prof.email || ownerEmail,
        JSON.stringify(prof.skills || []),
        JSON.stringify(prof.preferences || {}),
        JSON.stringify(prof.targetRoles || []),
        JSON.stringify(prof)
      ]
    );

    // 2. Companies (batched)
    const BATCH = 250;
    for (let i = 0; i < uniqueCompanies.length; i += BATCH) {
      const slice = uniqueCompanies.slice(i, i + BATCH);
      await client.query(
        `INSERT INTO companies (id, name, normalized_name, careers_url, ats_provider, ats_board_token, company_size, industry, metadata)
         SELECT * FROM UNNEST($1::text[], $2::text[], $3::text[], $4::text[], $5::text[], $6::text[], $7::text[], $8::text[], $9::jsonb[])
         ON CONFLICT (normalized_name) DO UPDATE SET
           careers_url = COALESCE(EXCLUDED.careers_url, companies.careers_url),
           ats_provider = COALESCE(EXCLUDED.ats_provider, companies.ats_provider),
           ats_board_token = COALESCE(EXCLUDED.ats_board_token, companies.ats_board_token),
           company_size = COALESCE(EXCLUDED.company_size, companies.company_size),
           industry = COALESCE(EXCLUDED.industry, companies.industry),
           metadata = EXCLUDED.metadata,
           updated_at = NOW()`,
        [
          slice.map((c) => c.id),
          slice.map((c) => c.name),
          slice.map((c) => c.normalized_name),
          slice.map((c) => c.careers_url),
          slice.map((c) => c.ats_provider),
          slice.map((c) => c.ats_board_token),
          slice.map((c) => c.company_size),
          slice.map((c) => c.industry),
          slice.map((c) => JSON.stringify(c.metadata))
        ]
      );
    }

    // Re-read authoritative company IDs in case normalized_name merged with existing rows
    const dbCmpRes = await client.query('SELECT id, normalized_name FROM companies');
    const authCompanyIds = new Set(dbCmpRes.rows.map((r) => r.id));
    const authCompanyByName = new Map(dbCmpRes.rows.map((r) => [r.normalized_name, r.id]));

    // 3. Opportunities (batched)
    for (let i = 0; i < uniqueOpps.length; i += BATCH) {
      const slice = uniqueOpps.slice(i, i + BATCH);
      const cIds = slice.map((o) => {
        if (o.companyId && authCompanyIds.has(String(o.companyId))) return String(o.companyId);
        const norm = String(o.company || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
        return authCompanyByName.get(norm) || null;
      });
      await client.query(
        `INSERT INTO opportunities (
          id, company_id, company_name, title, role_type, employment_type, location, work_mode,
          source, source_type, apply_url, listing_url, verification_status, eligibility_status,
          deadline_at, is_expired, description, required_skills, preferred_skills, raw_data
        )
        SELECT * FROM UNNEST(
          $1::text[], $2::text[], $3::text[], $4::text[], $5::text[], $6::text[], $7::text[], $8::text[],
          $9::text[], $10::text[], $11::text[], $12::text[], $13::text[], $14::text[],
          $15::timestamptz[], $16::boolean[], $17::text[], $18::jsonb[], $19::jsonb[], $20::jsonb[]
        )
        ON CONFLICT (id) DO UPDATE SET
          company_id = EXCLUDED.company_id,
          title = EXCLUDED.title,
          apply_url = EXCLUDED.apply_url,
          verification_status = EXCLUDED.verification_status,
          eligibility_status = EXCLUDED.eligibility_status,
          deadline_at = EXCLUDED.deadline_at,
          is_expired = EXCLUDED.is_expired,
          raw_data = EXCLUDED.raw_data,
          updated_at = NOW()`,
        [
          slice.map((o) => String(o.id)),
          cIds,
          slice.map((o) => String(o.company || '')),
          slice.map((o) => String(o.title || '')),
          slice.map((o) => String(o.roleType || o.category || '')),
          slice.map((o) => String(o.employmentType || '')),
          slice.map((o) => String(o.location || '')),
          slice.map((o) => String(o.workMode || '')),
          slice.map((o) => String(o.source || '')),
          slice.map((o) => String(o.sourceType || '')),
          slice.map((o) => o.applyUrl || o.url || null),
          slice.map((o) => o.listingUrl || o.url || null),
          slice.map((o) => String(o.verificationStatus || 'UNVERIFIED')),
          slice.map((o) => String(o.eligibilityStatus || 'UNKNOWN')),
          slice.map((o) => toIsoOrNull(o.deadline || o.deadlineAt)),
          slice.map((o) => Boolean(o.isExpired)),
          slice.map((o) => String(o.description || '')),
          slice.map((o) => JSON.stringify(o.requiredSkills || [])),
          slice.map((o) => JSON.stringify(o.preferredSkills || [])),
          slice.map((o) => JSON.stringify(o))
        ]
      );
    }

    // 4. Bookmarks (from opportunities where bookmarked === true)
    for (const o of uniqueOpps) {
      if (o.bookmarked) {
        await client.query(
          `INSERT INTO bookmarks (id, user_id, opportunity_id)
           VALUES ($1, $2, $3) ON CONFLICT (user_id, opportunity_id) DO NOTHING`,
          [`bm_${ownerUserId}_${o.id}`, ownerUserId, String(o.id)]
        );
      }
    }

    // 5. Original resumes
    const origResumes = Array.isArray(db.originalResumes) ? db.originalResumes : [];
    const origIds = new Set();
    for (const r of origResumes) {
      try {
        const id = String(r.id);
        origIds.add(id);
        await client.query(
          `INSERT INTO original_resumes (id, user_id, filename, storage_key, storage_provider, mime_type, size_bytes, sha256, ats_score, is_default, parsed_content, raw_text, created_at)
           VALUES ($1, $2, $3, $4, 'local', $5, $6, $7, $8, $9, $10::jsonb, $11, COALESCE($12::timestamptz, NOW()))
           ON CONFLICT (id) DO UPDATE SET
             parsed_content = EXCLUDED.parsed_content,
             ats_score = EXCLUDED.ats_score,
             is_default = EXCLUDED.is_default,
             updated_at = NOW()`,
          [
            id,
            ownerUserId,
            String(r.filename || 'resume.pdf'),
            r.storedFilename ? `originals/${r.storedFilename}` : (r.filePath || null),
            String(r.mimeType || 'application/pdf'),
            Number(r.sizeBytes || 0),
            r.sha256 || null,
            Number(r.atsScore || 0),
            Boolean(r.isDefault),
            JSON.stringify(r.parsedContent || {}),
            String(r.rawText || ''),
            toIsoOrNull(r.uploadedAt || r.createdAt)
          ]
        );
      } catch (err) {
        failedRecords.push({ table: 'original_resumes', id: r?.id, error: err.message });
      }
    }

    // 6. Tailored resumes
    const tailored = Array.isArray(db.tailoredResumes) ? db.tailoredResumes : [];
    const tailoredIds = new Set();
    for (const t of tailored) {
      try {
        const id = String(t.id);
        tailoredIds.add(id);
        const origId = t.originalResumeId && origIds.has(String(t.originalResumeId)) ? String(t.originalResumeId) : null;
        const oppId = t.opportunityId && oppIds.has(String(t.opportunityId)) ? String(t.opportunityId) : null;
        await client.query(
          `INSERT INTO tailored_resumes (id, user_id, original_resume_id, opportunity_id, filename, job_title, company, lifecycle_status, ats_score, original_score, score_delta, content, analysis, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13::jsonb, COALESCE($14::timestamptz, NOW()))
           ON CONFLICT (id) DO UPDATE SET
             lifecycle_status = EXCLUDED.lifecycle_status,
             ats_score = EXCLUDED.ats_score,
             content = EXCLUDED.content,
             analysis = EXCLUDED.analysis,
             updated_at = NOW()`,
          [
            id,
            ownerUserId,
            origId,
            oppId,
            String(t.filename || 'tailored-resume.pdf'),
            String(t.jobTitle || ''),
            String(t.company || ''),
            String(t.lifecycleStatus || 'Active'),
            Number(t.atsScore || 0),
            Number(t.originalScore || 0),
            Number(t.scoreDelta || 0),
            JSON.stringify(t.content || {}),
            JSON.stringify(t.analysis || {}),
            toIsoOrNull(t.createdAt)
          ]
        );
      } catch (err) {
        failedRecords.push({ table: 'tailored_resumes', id: t?.id, error: err.message });
      }
    }

    // 7. Tailored resume versions
    const trVersions = Array.isArray(db.tailoredResumeVersions) ? db.tailoredResumeVersions : [];
    for (const v of trVersions) {
      try {
        const tId = String(v.tailoredResumeId || '');
        if (!tailoredIds.has(tId)) {
          failedRecords.push({ table: 'tailored_resume_versions', id: v?.id, error: `Missing parent tailoredResumeId ${tId}` });
          continue;
        }
        await client.query(
          `INSERT INTO tailored_resume_versions (id, tailored_resume_id, user_id, version_number, storage_key, format, ats_score, snapshot, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, COALESCE($9::timestamptz, NOW()))
           ON CONFLICT (id) DO NOTHING`,
          [
            String(v.id),
            tId,
            ownerUserId,
            Number(v.versionNumber || 1),
            v.storedFilename ? `tailored/${v.storedFilename}` : null,
            String(v.format || 'json'),
            Number(v.atsScore || 0),
            JSON.stringify(v),
            toIsoOrNull(v.createdAt)
          ]
        );
      } catch (err) {
        failedRecords.push({ table: 'tailored_resume_versions', id: v?.id, error: err.message });
      }
    }

    // 8. Submitted resume archives
    const archives = Array.isArray(db.submittedResumeArchives) ? db.submittedResumeArchives : [];
    const archiveIds = new Set();
    for (const a of archives) {
      try {
        const id = String(a.id);
        archiveIds.add(id);
        const tId = a.tailoredResumeId && tailoredIds.has(String(a.tailoredResumeId)) ? String(a.tailoredResumeId) : null;
        const oId = a.originalResumeId && origIds.has(String(a.originalResumeId)) ? String(a.originalResumeId) : null;
        await client.query(
          `INSERT INTO submitted_resume_archives (id, user_id, application_id, tailored_resume_id, original_resume_id, storage_key, filename, snapshot, submitted_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, COALESCE($9::timestamptz, NOW()))
           ON CONFLICT (id) DO NOTHING`,
          [
            id,
            ownerUserId,
            a.applicationId ? String(a.applicationId) : null,
            tId,
            oId,
            a.storedFilename ? `archives/${a.storedFilename}` : null,
            String(a.filename || ''),
            JSON.stringify(a),
            toIsoOrNull(a.submittedAt || a.createdAt)
          ]
        );
      } catch (err) {
        failedRecords.push({ table: 'submitted_resume_archives', id: a?.id, error: err.message });
      }
    }

    // 9. Applications
    const apps = Array.isArray(db.applications) ? db.applications : [];
    for (const app of apps) {
      try {
        const oppId = app.opportunityId && oppIds.has(String(app.opportunityId)) ? String(app.opportunityId) : null;
        const tId = app.tailoredResumeId && tailoredIds.has(String(app.tailoredResumeId)) ? String(app.tailoredResumeId) : null;
        const archId = app.submittedArchiveId && archiveIds.has(String(app.submittedArchiveId)) ? String(app.submittedArchiveId) : null;
        await client.query(
          `INSERT INTO applications (id, user_id, opportunity_id, company, role, stage, status, applied_url, applied_at, deadline_at, interview_date, tailored_resume_id, submitted_archive_id, notes, metadata, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15::jsonb, COALESCE($16::timestamptz, NOW()))
           ON CONFLICT (id) DO UPDATE SET
             stage = EXCLUDED.stage,
             status = EXCLUDED.status,
             notes = EXCLUDED.notes,
             metadata = EXCLUDED.metadata,
             updated_at = NOW()`,
          [
            String(app.id),
            ownerUserId,
            oppId,
            String(app.company || ''),
            String(app.role || ''),
            String(app.stage || app.status || 'Saved'),
            String(app.status || app.stage || 'Saved'),
            app.appliedUrl || app.applyUrl || null,
            toIsoOrNull(app.appliedDate || app.appliedAt),
            toIsoOrNull(app.deadline),
            toIsoOrNull(app.interviewDate),
            tId,
            archId,
            String(app.notes || ''),
            JSON.stringify(app),
            toIsoOrNull(app.createdAt)
          ]
        );
      } catch (err) {
        failedRecords.push({ table: 'applications', id: app?.id, error: err.message });
      }
    }

    // 10. Learning plans
    const plans = Array.isArray(db.learningPlans) ? db.learningPlans : [];
    for (const p of plans) {
      await client.query(
        `INSERT INTO learning_plans (id, user_id, track, level, duration_days, plan_data, created_at)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, COALESCE($7::timestamptz, NOW()))
         ON CONFLICT (id) DO UPDATE SET plan_data = EXCLUDED.plan_data, updated_at = NOW()`,
        [
          String(p.id),
          ownerUserId,
          String(p.track || 'dsa'),
          String(p.level || 'Intermediate'),
          Number(p.durationDays || 30),
          JSON.stringify(p),
          toIsoOrNull(p.createdAt)
        ]
      );
    }

    // 11. Topic progress (object or array)
    const tpEntries = Array.isArray(db.topicProgress)
      ? db.topicProgress.map((v) => [v.topicKey, v])
      : Object.entries(db.topicProgress || {});
    for (const [key, val] of tpEntries) {
      const topicKey = String(val?.topicKey || key);
      await client.query(
        `INSERT INTO topic_progress (id, user_id, topic_key, track, status, mastery_score, practice_completed_count, challenge_attempts, challenge_solved, data, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, NOW())
         ON CONFLICT (user_id, topic_key) DO UPDATE SET
           status = EXCLUDED.status,
           mastery_score = EXCLUDED.mastery_score,
           practice_completed_count = EXCLUDED.practice_completed_count,
           challenge_attempts = EXCLUDED.challenge_attempts,
           challenge_solved = EXCLUDED.challenge_solved,
           data = EXCLUDED.data,
           updated_at = NOW()`,
        [
          `tp_${ownerUserId}_${topicKey}`,
          ownerUserId,
          topicKey,
          String(val?.track || 'dsa'),
          String(val?.status || 'Not Started'),
          Number(val?.masteryScore || 0),
          Number(val?.practiceCompletedCount || 0),
          Number(val?.challengeAttempts || 0),
          Number(val?.challengeSolved || 0),
          JSON.stringify(val || {})
        ]
      );
    }

    // 12. Daily challenges
    const dcList = Array.isArray(db.dailyChallenges)
      ? db.dailyChallenges
      : Object.values(db.dailyChallenges || {});
    for (const dc of dcList) {
      if (!dc?.id) continue;
      await client.query(
        `INSERT INTO daily_challenges (id, user_id, challenge_date, track, problems, data, created_at)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, COALESCE($7::timestamptz, NOW()))
         ON CONFLICT (user_id, challenge_date, track) DO UPDATE SET
           problems = EXCLUDED.problems,
           data = EXCLUDED.data`,
        [
          String(dc.id),
          ownerUserId,
          String(dc.date || dc.challengeDate || 'unknown'),
          String(dc.track || 'dsa'),
          JSON.stringify(dc.problems || dc.items || []),
          JSON.stringify(dc),
          toIsoOrNull(dc.createdAt)
        ]
      );
    }

    // 13. Code submissions
    const subs = Array.isArray(db.codeSubmissions) ? db.codeSubmissions : [];
    for (const s of subs) {
      await client.query(
        `INSERT INTO code_submissions (id, user_id, problem_id, topic_key, daily_challenge_id, language, status, verdict, passed_count, total_count, execution_time_ms, memory_kb, code, result_data, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14::jsonb, COALESCE($15::timestamptz, NOW()))
         ON CONFLICT (id) DO NOTHING`,
        [
          String(s.id),
          ownerUserId,
          String(s.problemId || ''),
          String(s.topicKey || ''),
          s.dailyChallengeId ? String(s.dailyChallengeId) : null,
          String(s.language || 'cpp17'),
          String(s.status || ''),
          String(s.verdict || ''),
          Number(s.passedCount || 0),
          Number(s.totalCount || 0),
          Number(s.executionTimeMs || 0),
          s.memoryKb != null ? Number(s.memoryKb) : null,
          String(s.code || ''),
          JSON.stringify(s),
          toIsoOrNull(s.createdAt)
        ]
      );
    }

    // 14. Revision schedules
    const revs = Array.isArray(db.revisionSchedules) ? db.revisionSchedules : [];
    for (const r of revs) {
      await client.query(
        `INSERT INTO revision_schedules (id, user_id, topic_key, due_date, status, interval_days, data, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, COALESCE($8::timestamptz, NOW()))
         ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, due_date = EXCLUDED.due_date, data = EXCLUDED.data, updated_at = NOW()`,
        [
          String(r.id),
          ownerUserId,
          String(r.topicKey || ''),
          String(r.dueDate || ''),
          String(r.status || 'PENDING'),
          Number(r.intervalDays || 3),
          JSON.stringify(r),
          toIsoOrNull(r.createdAt)
        ]
      );
    }

    // 15. Study notes
    const notes = Array.isArray(db.studyNotes) ? db.studyNotes : [];
    for (const n of notes) {
      await client.query(
        `INSERT INTO uploaded_notes (id, user_id, topic_key, filename, storage_key, mime_type, size_bytes, extracted_text, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, COALESCE($9::timestamptz, NOW()))
         ON CONFLICT (id) DO NOTHING`,
        [
          String(n.id),
          ownerUserId,
          String(n.topicKey || ''),
          String(n.filename || 'note.txt'),
          String(n.storedFilename ? `notes/${n.storedFilename}` : (n.storageKey || n.filename || '')),
          String(n.mimeType || 'text/plain'),
          Number(n.sizeBytes || 0),
          String(n.extractedText || n.content || ''),
          toIsoOrNull(n.createdAt)
        ]
      );
    }

    // 16. Auxiliary app state snapshot
    await client.query(
      `INSERT INTO app_state_snapshots (user_id, state_json, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (user_id) DO UPDATE SET state_json = EXCLUDED.state_json, updated_at = NOW()`,
      [
        ownerUserId,
        JSON.stringify({
          activityLog: db.activityLog || [],
          challengeAttempts: db.challengeAttempts || [],
          hintEvents: db.hintEvents || [],
          codeDrafts: db.codeDrafts || {},
          dailyChallengeHistory: db.dailyChallengeHistory || [],
          jobPrepWorkspaces: db.jobPrepWorkspaces || [],
          interviewSimulations: db.interviewSimulations || [],
          applicationIntents: db.applicationIntents || [],
          sourceHealth: db.sourceHealth || [],
          sourceSyncRuns: db.sourceSyncRuns || []
        })
      ]
    );
  });

  // Reconciliation & FK validation
  const pool = await initPgPool();
  const countRes = await pool.query(`
    SELECT
      (SELECT COUNT(*)::int FROM companies) AS companies,
      (SELECT COUNT(*)::int FROM opportunities) AS opportunities,
      (SELECT COUNT(*)::int FROM applications WHERE user_id = $1) AS applications,
      (SELECT COUNT(*)::int FROM original_resumes WHERE user_id = $1) AS original_resumes,
      (SELECT COUNT(*)::int FROM tailored_resumes WHERE user_id = $1) AS tailored_resumes,
      (SELECT COUNT(*)::int FROM tailored_resume_versions WHERE user_id = $1) AS tailored_resume_versions,
      (SELECT COUNT(*)::int FROM submitted_resume_archives WHERE user_id = $1) AS submitted_resume_archives,
      (SELECT COUNT(*)::int FROM learning_plans WHERE user_id = $1) AS learning_plans,
      (SELECT COUNT(*)::int FROM topic_progress WHERE user_id = $1) AS topic_progress,
      (SELECT COUNT(*)::int FROM daily_challenges WHERE user_id = $1) AS daily_challenges,
      (SELECT COUNT(*)::int FROM code_submissions WHERE user_id = $1) AS code_submissions,
      (SELECT COUNT(*)::int FROM revision_schedules WHERE user_id = $1) AS revision_schedules,
      (SELECT COUNT(*)::int FROM uploaded_notes WHERE user_id = $1) AS uploaded_notes
  `, [ownerUserId]);

  const orphanCheck = await pool.query(`
    SELECT
      (SELECT COUNT(*)::int FROM tailored_resume_versions v LEFT JOIN tailored_resumes t ON v.tailored_resume_id = t.id WHERE t.id IS NULL) AS orphan_versions,
      (SELECT COUNT(*)::int FROM applications a LEFT JOIN users u ON a.user_id = u.id WHERE u.id IS NULL) AS orphan_apps
  `);

  const sourceCounts = {
    companies: uniqueCompanies.length,
    opportunities: uniqueOpps.length,
    applications: (db.applications || []).length,
    original_resumes: (db.originalResumes || []).length,
    tailored_resumes: (db.tailoredResumes || []).length,
    tailored_resume_versions: (db.tailoredResumeVersions || []).length,
    submitted_resume_archives: (db.submittedResumeArchives || []).length,
    learning_plans: (db.learningPlans || []).length,
    topic_progress: Array.isArray(db.topicProgress) ? db.topicProgress.length : Object.keys(db.topicProgress || {}).length,
    daily_challenges: Array.isArray(db.dailyChallenges) ? db.dailyChallenges.length : Object.keys(db.dailyChallenges || {}).length,
    code_submissions: (db.codeSubmissions || []).length,
    revision_schedules: (db.revisionSchedules || []).length,
    uploaded_notes: (db.studyNotes || []).length
  };

  const destCounts = countRes.rows[0];
  const mismatches = Object.keys(sourceCounts).filter((k) => sourceCounts[k] !== destCounts[k]);

  return {
    backup,
    duplicatesSkipped,
    failedRecords,
    sourceCounts,
    destCounts,
    mismatches,
    orphans: orphanCheck.rows[0],
    reconciled: mismatches.length === 0 && failedRecords.length === 0 && orphanCheck.rows[0].orphan_versions === 0 && orphanCheck.rows[0].orphan_apps === 0
  };
}

export async function rollbackOwnerMigration(ownerUserId = 'usr_101') {
  return withPgTransaction(async (client) => {
    await client.query('DELETE FROM users WHERE id = $1', [ownerUserId]);
    await client.query('DELETE FROM opportunities');
    await client.query('DELETE FROM companies');
    return { rolledBack: true, ownerUserId };
  });
}
