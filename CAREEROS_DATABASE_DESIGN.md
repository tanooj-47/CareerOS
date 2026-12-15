# CAREEROS — DATABASE DESIGN & MIGRATION ARCHITECTURE

## 1. Relational Schema (PostgreSQL 17)

Defined in [`server/db/migrations/001_initial_schema.sql`](file:///C:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/db/migrations/001_initial_schema.sql) and managed via transactional runner [`server/db/migrateRunner.js`](file:///C:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/db/migrateRunner.js):

- **Identity & Access:** `users`, `sessions` (SHA-256 `token_hash`, `csrf_token`, `expires_at`, `revoked_at`), `candidate_profiles`.
- **Job Discovery:** `companies` (`UNIQUE normalized_name`, `ats_provider`), `opportunities` (`FK company_id`, partial index `idx_opportunities_deadline WHERE is_expired = FALSE`, `idx_opportunities_eligibility`), `bookmarks` (`UNIQUE (user_id, opportunity_id)`).
- **Resume Intelligence & Applications:** `original_resumes`, `tailored_resumes`, `tailored_resume_versions` (`UNIQUE (tailored_resume_id, version_number)`), `submitted_resume_archives`, `applications` (`FK opportunity_id`, `FK tailored_resume_id`, `FK submitted_archive_id`).
- **Preparation & Revision:** `learning_plans`, `topic_progress` (`UNIQUE (user_id, topic_key)`), `daily_challenges` (`UNIQUE (user_id, challenge_date, track)`), `code_submissions` (`idx_code_submissions_user_problem`), `revision_schedules` (`idx_revision_schedules_user_due`), `uploaded_notes`, `app_state_snapshots`.

## 2. Application & Submitted-Resume Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Opportunity: Verified Employer Listing
    Opportunity --> ReadyToApply: User clicks Apply Now (records intent)
    ReadyToApply --> TailoredVersion: Select/Tailor Resume (PDF/DOCX)
    TailoredVersion --> SubmittedArchive: User confirms submission (immutable snapshot)
    SubmittedArchive --> Applied: Application linked to archive + appliedAt
    Applied --> Interview: Stage progression + Job Prep Workspace
    Interview --> Offer
    Interview --> Rejected
```

## 3. Idempotent JSON-to-PostgreSQL Migration

[`server/db/migrateJsonToPostgres.js`](file:///C:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/db/migrateJsonToPostgres.js):
1. Creates a SHA-256-verified backup of `data/database.json` before reading.
2. Imports records in strict foreign-key dependency order inside a single transaction (`withPgTransaction`) using batched `UNNEST` upserts (`250` rows/batch) for `companies` and `opportunities`.
3. Reconciles source vs. destination row counts and checks for orphaned foreign keys (`reconciled: true`, `0` mismatches on `6,635` opportunities and `1,056` companies).
