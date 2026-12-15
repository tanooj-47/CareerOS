# ORBIT — PHASE 2 DATABASE & FILE STORAGE REPORT

**Date:** 2026-12-15  
**PostgreSQL Provider:** Neon PostgreSQL 17.12 (`orbit-prod`, project `falling-sky-50253543`, region `aws-ap-southeast-1`)

---

## 1. Relational Schema & Migration Architecture

- **Schema Migration (`server/db/migrations/001_initial_schema.sql`):**
  - 18 normalized relational tables with primary keys, foreign keys (`ON DELETE CASCADE` / `ON DELETE SET NULL`), unique constraints, and targeted indexes (`idx_opportunities_deadline`, `idx_opportunities_eligibility`, `idx_sessions_token_hash`, `idx_code_submissions_user_problem`, etc.).
  - Models: `users`, `sessions`, `candidate_profiles`, `companies`, `opportunities`, `bookmarks`, `original_resumes`, `tailored_resumes`, `tailored_resume_versions`, `submitted_resume_archives`, `applications`, `learning_plans`, `topic_progress`, `daily_challenges`, `code_submissions`, `revision_schedules`, `uploaded_notes`, `app_state_snapshots`, and `schema_migrations`.
- **Connection Pooling & Migration Runner (`server/db/postgresPool.js`, `server/db/migrateRunner.js`):**
  - Configurable `DATABASE_URL` and `ORBIT_PG_POOL_MAX`, SSL support, transactional `withPgTransaction()`, graceful `closePgPool()`, and DNS fallback for restricted local resolvers.
  - Transactional SQL migration runner tracking applied versions in `schema_migrations`.

---

## 2. Idempotent JSON-to-PostgreSQL Migration & Reconciliation

Executed `migrateJsonToPostgres()` twice consecutively against Neon PostgreSQL (`data/database.json` untouched; pre-migration SHA-256 backup saved to `backups/pg_migrations/database.pre_pg_migration.2026-12-15T08-39-50-177Z.json`):

| Table | Source Count | Neon Dest Count (Run 1) | Neon Dest Count (Run 2) | Status |
|---|---|---|---|---|
| `companies` | 1,056 | 1,056 | 1,056 | `IMPLEMENTED AND VERIFIED` |
| `opportunities` | 6,635 | 6,635 | 6,635 | `IMPLEMENTED AND VERIFIED` |
| `applications` | 3 | 3 | 3 | `IMPLEMENTED AND VERIFIED` |
| `original_resumes` | 1 | 1 | 1 | `IMPLEMENTED AND VERIFIED` |
| `tailored_resumes` | 3 | 3 | 3 | `IMPLEMENTED AND VERIFIED` |
| `tailored_resume_versions` | 14 | 14 | 14 | `IMPLEMENTED AND VERIFIED` |
| `submitted_resume_archives` | 0 | 0 | 0 | `IMPLEMENTED AND VERIFIED` |
| `learning_plans` | 3 | 3 | 3 | `IMPLEMENTED AND VERIFIED` |
| `topic_progress` | 18 | 18 | 18 | `IMPLEMENTED AND VERIFIED` |
| `daily_challenges` | 7 | 7 | 7 | `IMPLEMENTED AND VERIFIED` |
| `code_submissions` | 44 | 44 | 44 | `IMPLEMENTED AND VERIFIED` |
| `revision_schedules` | 4 | 4 | 4 | `IMPLEMENTED AND VERIFIED` |
| `uploaded_notes` | 0 | 0 | 0 | `IMPLEMENTED AND VERIFIED` |

- **Duplicates skipped:** `3` legacy seed company duplicates merged cleanly into `companies`.
- **Failed records:** `0`.
- **Orphaned foreign keys (`orphan_versions`, `orphan_apps`):** `0`.
- **Rollback utility:** `rollbackOwnerMigration()` provided in `server/db/migrateJsonToPostgres.js`.

---

## 3. File Storage Abstraction (`server/services/storageService.js`)

- **`LocalStorageProvider`:** Persistent directory storage under `ORBIT_UPLOADS_DIR` with path-traversal protection.
- **`S3StorageProvider`:** AWS SigV4-signed private S3-compatible object storage (`S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`).
- **Security Controls:** `10 MB` size cap, MIME + magic-byte signature validation (`%PDF` for PDF, `PK\x03\x04` for DOCX, null-byte check for TXT/MD), user-scoped unique storage keys (`<userId>/<category>/<ts>-<uuid>-<name>`), and `verifyStorageOwnership()` enforcing per-user access.
- **Verification (`tests/phase2_db_and_storage_tests.js`):** `4/4` checks passed (`Command exited with code 0`).
