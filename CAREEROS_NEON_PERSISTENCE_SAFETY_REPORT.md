# CAREEROS — NEON PERSISTENCE SAFETY AUDIT REPORT

**Date:** 2026-12-15  
**Audited Commit:** `bd7a87d037e8ba3929e7475afe8e4c5e12dbb5a2`  
**Target Environment:** Render Free Web Service (`render.yaml`) + Neon PostgreSQL 17 (`falling-sky-50253543`) + Vercel Hobby (`https://newpaing.vercel.app`)

---

## 1. Investigation of Previous `task-4543` Exit Code 1

- **Root Cause:** `task-4543` printed `COLD_START_RENDER_SIM_OK { opportunities: 6635, companies: 1056 }` (the Node.js script succeeded and exited `0`). The PowerShell wrapper exited `1` because `Remove-Item $tmpDb, "$tmpDb.tmp" -Force` ran on a temporary file path that `initDatabaseFromPostgres()` never created on disk.
- **Rerun Result:** Re-ran the exact cold-start simulation with `if (Test-Path $tmpDb)` guard plus full CRUD, restart, and deletion checks (`task-4576`): **Exited with code `0`** (`AUDIT_PERSISTENCE_PASS { opportunities: 6635, dbHealth: 'HEALTHY' }`).

---

## 2. Critical Defects Discovered & Fixed (`server/db/postgresSync.js`, `server/index.js`)

| Finding | Risk Before Fix | Fix Implemented | Status |
|---|---|---|---|
| **Missing Entity Sync** | `syncStateToPostgres()` only synced `users`, `candidate_profiles`, `applications`, `learning_plans`, `topic_progress`, `code_submissions`, and `app_state_snapshots`. New `original_resumes`, `tailored_resumes`, `tailored_resume_versions`, `submitted_resume_archives`, `daily_challenges`, `revision_schedules`, `uploaded_notes`, `bookmarks`, and `sessions` would be lost on Render restart. | Added full transactional upsert sync in `syncStateToPostgres()` for all 14 user-owned tables, preserving foreign-key dependency order. | **FIXED AND VERIFIED** |
| **Missing Deletion Propagation** | `ON CONFLICT DO UPDATE` never removed deleted applications, resumes, learning plans, revision schedules, notes, or unbookmarked opportunities from Neon. | Added scoped `DELETE FROM <table> WHERE user_id = $1 AND NOT (id = ANY($2::text[]))` inside the transaction for mutable collections (`applications`, `original_resumes`, `tailored_resumes`, `learning_plans`, `revision_schedules`, `uploaded_notes`, `bookmarks`). | **FIXED AND VERIFIED** |
| **Silent PG Write Failures** | `schedulePostgresSync()` caught errors with `console.warn` and gave `/api/health` no visibility. | Added `getPostgresSyncStatus()` tracking `lastSyncError` / `consecutiveFailures`, made `flushPostgresSync()` throw on error, and wired `SELECT 1` + sync status into `GET /api/health` (`503` if DB unreachable). | **FIXED AND VERIFIED** |

---

## 3. Verification Checklist (All 10 Controls)

1. **All persisted entities hydrated & synced:** Verified across `6,635` opportunities, `1,056` companies, and disposable user CRUD (`registerUser` + `applications` + `originalResumes` + `tailoredResumes`) across simulated container restarts.
2. **Deletion propagation:** Verified `ws.applications = []` + `flushPostgresSync()` + `initDatabaseFromPostgres()` persisted `0` applications in Neon.
3. **Concurrent writes & initial hydration:** `initDatabaseFromPostgres()` completes before `app.listen(...)` (no partial-state HTTP races); `schedulePostgresSync()` serializes writes with `syncInFlight` + `syncPending` loop.
4. **Transactions, FKs & unique constraints:** `withPgTransaction` wraps each sync pass (`BEGIN ... COMMIT / ROLLBACK`) with FK checks (`validOrigSet`, `validTrSet`, `validOppIds`).
5. **Cross-origin Session & CSRF:** Verified `SameSite=None; Secure` cookies, `csrfToken` JSON delivery, `CORS_ORIGINS=https://newpaing.vercel.app` (`200`), and unauthorized origin rejection (`403`).
6. **Render Free Configuration (`render.yaml`):** `plan: free`, no paid `disk:`, `ORBIT_ENABLE_SCHEDULER=false`, `ORBIT_ENABLE_LOCAL_COMPILER=false`, `ORBIT_CROSS_ORIGIN_COOKIES=true`.

---

## 4. Exact Test Commands & Results (Post-Final Edit)

| Command | Result | Details |
|---|---|---|
| Cold-start + CRUD + restart + deletion audit (`node --env-file=.env --input-type=module`) | **PASS** (Exit `0`) | `AUDIT_PERSISTENCE_PASS { opportunities: 6635, dbHealth: 'HEALTHY' }`; disposable test user deleted cleanly afterward. |
| `npm test` (14 suites) | **PASS** (Exit `0`) | All 14 suites passed (`0` failures, `3m22s`). |
| `node tests/final_security_gate_tests.js` | **PASS** (Exit `0`) | `8 / 8` security & isolation checks passed. |
| `npm run build` | **PASS** (Exit `0`) | `1626` modules built in `15.00s`. |
| `git diff --check` | **PASS** (Exit `0`) | Clean. |

---

## 5. Remaining Risks (Honest Assessment)

1. **Async Write-Through Latency Window:** `saveRawDatabase()` schedules `schedulePostgresSync()` asynchronously so synchronous route handlers do not block; an abrupt `SIGKILL` (OOM) within milliseconds of a write before `flushPostgresSync()` finishes could drop that in-flight write. (`SIGTERM` graceful shutdown awaits `flushPostgresSync()`.)
2. **Single-Instance Assumption:** `dbState` hydration + `schedulePostgresSync` is safe for **1** Render Free instance, not multiple horizontal replicas.
3. **Ephemeral Binary Uploads Without R2:** Metadata persists in Neon, while binary resume files on Render Free require `ORBIT_STORAGE_PROVIDER=s3` + Cloudflare R2 credentials to survive container restarts.

**Verdict:** **SAFE FOR SINGLE-INSTANCE RENDER FREE DEPLOYMENT** (with Cloudflare R2 recommended for binary resume uploads).
