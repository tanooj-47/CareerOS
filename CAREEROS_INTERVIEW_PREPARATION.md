# CAREEROS — SDE INTERVIEW PREPARATION & PORTFOLIO GUIDE

## 0. 90-Second Project Introduction
CareerOS is a full-stack Career Intelligence, Resume Engineering, and Interview Preparation platform built with **React 18**, **Vite**, **Node.js**, **Express**, **PostgreSQL 17 (Neon)**, and self-hosted **Judge0 CE 1.13.1**. Candidates normally lose track of deadlines, resume versions, and DSA progress across disconnected tools. CareerOS unifies three production workflows in one multi-user platform: (1) **38-source job discovery** with `Asia/Kolkata` deadline tracking and eligibility separation, (2) **evidence-grounded PDF/DOCX resume parsing and tailoring** with immutable submitted snapshots, and (3) a **32-topic DSA/CS/System Design curriculum** with a Monaco coding workspace executing C++17, C++20, Python, and Java in isolated Judge0 containers.

## 1. Three-Minute Technical Explanation
CareerOS uses an Express REST API (`server/index.js`) with `HttpOnly` session cookies (`scrypt` password hashing, SHA-256 session token hashes, and `X-CSRF-Token` validation) and `AsyncLocalStorage` tenant scoping (`server/services/authContext.js`) so every private resource is isolated per authenticated user. Persistence combines an atomic `.tmp` + `renameSync` local JSON store for zero-setup unit/demo runs with an 18-table Neon PostgreSQL 17 schema (`001_initial_schema.sql`) and an idempotent dependency-ordered migration utility (`migrateJsonToPostgres.js`). File uploads are protected by `StorageService` (Local + AWS SigV4 S3) with 10 MB limits, MIME + magic-byte verification, and user-scoped keys. Code execution routes through `practiceService.js` and `judgeService.js`, which discovers language IDs from Judge0's `/languages` endpoint, wraps function-only code with language drivers, strips hidden test cases from client responses, and keeps infrastructure errors (`JUDGE_UNAVAILABLE`) separate from failed attempts.

## 1B. Difficult Bugs Solved & Testing Strategy
- **Multi-Line PDF Resume Splitting:** `pdf-parse` wraps date headers and bullets across lines, which originally split 3 projects into 16 fragments. Fixed in `resumeService.js` by pre-merging wrapped headers/bullets, attaching `Technologies:`/`GitHub:` lines to the active parent record, and assigning stable IDs (`edu_1..N`, `proj_1..N`).
- **C++ Function-Only `Run` & Editor Remounting:** `runCustomCode()` previously sent function-only code without `main()`, causing `undefined reference to main`, while `TopicLearningPage` set `loading=true` on submission and unmounted the verdict panel. Fixed by executing visible sample cases via the function driver and adding silent topic refresh (`loadTopic(true)`).
- **Workspace Type Mismatch Across Tenants:** Isolated user workspaces initialized `topicProgress`, `dailyChallenges`, and `codeDrafts` as `{}` instead of `[]`, which broke `.map`/`.filter` on `/api/stats` and `/api/prep/problem/:id`. Caught by E2E and security gate tests and fixed across `authService.js` and `db.js`.
- **Testing Strategy:** 14 automated suites (`npm test`) covering API contracts, SSRF/eligibility, PDF/DOCX structural parsing, Judge0 mock/live contracts, storage security, and cross-user isolation (`final_security_gate_tests.js`), plus Vite production build verification.

## 2. Five-Minute Technical Walkthrough
1. **Auth & Multi-User Isolation:** Requests hit Express (`server/index.js`), pass through `attachAuthContext` (`server/middleware/authMiddleware.js`), which verifies `HttpOnly` `orbit_session` cookies (SHA-256 hashed in storage) and `X-CSRF-Token` headers, then binds `req.user.id` into `AsyncLocalStorage` (`server/services/authContext.js`). `loadDatabase()` returns a user-scoped workspace proxy so private collections are isolated per user without trusting client-supplied `userId`s.
2. **Persistence & Migration:** Development/unit suites use atomic `.tmp` + `renameSync` JSON storage (`server/db.js`), while production uses Neon PostgreSQL 17 (`server/db/migrations/001_initial_schema.sql`) via `pg.Pool` (`postgresPool.js`) and an idempotent dependency-ordered migration utility (`migrateJsonToPostgres.js`).
3. **Discovery & Scheduling:** `SyncSchedulerService` runs on a 5-minute interval with a `tickInFlight` overlap lock and per-adapter exponential backoff.
4. **Resume Pipeline:** `resumeService.js` parses PDFs/DOCX into normalized sections (`edu_1..N`, `proj_1..N`) with pre-merged wrapped headers/bullets, `resumeTailoringService.js` builds a requirement-to-evidence table, and `documentService.js` renders PDF (`pdfkit` with `ensureSpace()`) and DOCX (`docx`).
5. **Judge0 Pipeline:** `practiceService.js` routes `Run` (visible sample tests or custom `stdin`) and `Submit` (visible + hidden tests) to `judgeService.js`, which discovers language IDs from Judge0's `/languages` endpoint, wraps function-only code with language-specific drivers, strips hidden inputs/outputs from responses, and skips incrementing failed-attempt counters on `JUDGE_UNAVAILABLE`.

## 3–12. Technical Deep Dives

- **3. Architecture:** Modular Express REST API + React 18 SPA + PostgreSQL 17 + Judge0 CE (`isolate` + Postgres + Redis) + `StorageService` (Local / S3 SigV4).
- **4. Database Design & Indexing:** 18 tables with foreign keys (`ON DELETE CASCADE` / `SET NULL`), unique constraints (`users.email`, `bookmarks(user_id, opportunity_id)`, `topic_progress(user_id, topic_key)`), and partial indexes (`idx_opportunities_deadline WHERE is_expired = FALSE`).
- **5. Job Ingestion & Deduplication:** Normalizes URLs/titles/companies, deduplicates against existing records, verifies links with SSRF protection (`isSafeUrl`), and isolates adapter failures.
- **6. Eligibility vs Compatibility:** Eligibility (`ELIGIBLE` / `INELIGIBLE` / `UNKNOWN`) evaluates graduation batch/degree/experience gates separately from skill compatibility scoring so missing batch info is never misrepresented.
- **7. Resume Parsing & Tailoring:** Structure-aware line grouping keeps multi-line education and project blocks intact; tailoring reorders relevance and improves phrasing using only existing evidence.
- **8. Judge0 Integration & Sandboxing:** Runs untrusted code strictly in Judge0 containers (`ORBIT_ENABLE_LOCAL_COMPILER=false`), discovers language IDs dynamically, and separates infrastructure errors (`JUDGE_UNAVAILABLE`) from user verdicts (`ACCEPTED`, `WRONG_ANSWER`, `COMPILE_ERROR`).
- **9. Authentication & User Isolation:** `crypto.scryptSync` + `timingSafeEqual`, 32-byte random session tokens hashed with SHA-256, `HttpOnly` + `SameSite=Lax` cookies, CSRF double-submit token, and `AsyncLocalStorage` tenant scoping.
- **10. Background Workers & Scheduling:** Single-instance `SyncSchedulerService` with `tickInFlight` mutex and `ORBIT_ENABLE_SCHEDULER` flag to prevent duplicate workers in multi-replica deployments.
- **11. Error Handling & Reliability:** Corrupt DB preservation (`.corrupt.<timestamp>`), production error handler hiding stack traces, and `/api/health` probing DB + Judge0 + scheduler.
- **12. Scalability Limitations & Future Improvements:** Full asynchronous SQL queries across all route handlers (replacing in-memory hydration on horizontal scale), S3 pre-signed URLs for direct client downloads, and dedicated BullMQ/worker queue for ingestion.

---

## 13. 30 Technical Interview Questions & Answers

1. **Q: Why did you choose `AsyncLocalStorage` for per-user workspace isolation?**
   A: It binds `req.user.id` at the middleware boundary and flows implicitly into `loadDatabase()`/`saveDatabase()`, eliminating the risk of a single route handler forgetting a user filter while keeping `usr_101` and `usr_demo` isolated.
2. **Q: Why hash session tokens with SHA-256 before storing them?**
   A: If the database or backup is leaked, raw session cookies cannot be replayed because only `sha256(token)` is persisted.
3. **Q: Why use `scryptSync` + `timingSafeEqual` for passwords?**
   A: `scrypt` is memory-hard (resistant to GPU/ASIC brute force) and built into Node `crypto` with zero external dependency risk; `timingSafeEqual` prevents timing side-channel leaks.
4. **Q: How does CareerOS prevent CSRF attacks when using cookies?**
   A: Login issues an `HttpOnly` `orbit_session` cookie plus a readable `orbit_csrf` cookie; the frontend (`src/main.jsx`) echoes `orbit_csrf` in `X-CSRF-Token`, and `requireCsrf` rejects mutating cookie requests missing a matching header (`403`).
5. **Q: Why not trust `userId` sent in `req.body` or `req.query`?**
   A: That causes IDOR vulnerabilities. CareerOS derives identity strictly from the verified server-side session (`req.user.id`).
6. **Q: How do you prevent race conditions in the background job sync scheduler?**
   A: `SyncSchedulerService` guards each 5-minute tick with a `tickInFlight` boolean lock, isolates failures per adapter with exponential backoff, and exposes `ORBIT_ENABLE_SCHEDULER=false` for extra web replicas.
7. **Q: How did you make the JSON-to-PostgreSQL migration idempotent?**
   A: `migrateJsonToPostgres.js` wraps imports in `withPgTransaction`, inserts in FK dependency order using `ON CONFLICT ... DO UPDATE/NOTHING`, and reconciles source vs. destination row counts and orphan FKs.
8. **Q: Why did you batch `opportunities` inserts with `UNNEST` instead of single-row inserts?**
   A: Inserting `6,635` rows over a remote TLS connection (Neon) one by one causes ~6,635 network round-trips; batching `250` rows with `UNNEST` reduces that to ~27 queries.
9. **Q: Why use a partial index on `opportunities(deadline_at) WHERE is_expired = FALSE`?**
   A: Most queries filter for active, non-expired deadlines; a partial index keeps index size small and speeds up `Closing Soon` queries.
10. **Q: How do you protect against corrupt JSON writes in `server/db.js`?**
    A: `saveRawDatabase` writes to a `.tmp` file first and atomically renames (`renameSync`). On `JSON.parse` failure in non-test mode, `loadRawDatabase` backs up `.corrupt.<timestamp>` and throws rather than overwriting with seed data.
11. **Q: Why is serverless hosting (e.g. Vercel) unsuitable for Judge0?**
    A: Judge0 uses `isolate` sandboxing requiring Linux cgroups, privileged containers, PostgreSQL, and Redis, which exceed serverless execution and privilege constraints.
12. **Q: How does `judgeService.js` avoid hardcoding brittle Judge0 language IDs?**
    A: It queries Judge0's `/languages` endpoint, caches the discovered IDs (`C++17`, `C++20`, `Python`, `Java`), and maps compiler flags like `-std=c++2a` when needed.
13. **Q: Why did C++ `Run` initially fail on function-only starter code, and how was it fixed?**
    A: `runCustomCode()` previously passed `testCases: []`, sending raw function code without `main()`. Fixing it to run visible `jsTestCases` via the function driver when `stdin` is empty resolved `undefined reference to main`.
14. **Q: How are hidden test cases protected from leaking to the client?**
    A: `practiceService.js` merges `hiddenTestCases` server-side for Judge0 execution, strips hidden inputs/outputs before returning, and sends only `hiddenPassed` / `hiddenTotal` counts.
15. **Q: What happens to a user's Daily Challenge progress if Judge0 goes down mid-submission?**
    A: `JUDGE_UNAVAILABLE` is excluded from incrementing `challengeAttempts` and `challengeIncorrect` in `practiceService.js`, and Monaco retains the user's code.
16. **Q: Why did `TopicLearningPage` lose the verdict panel on `ACCEPTED`, and how was it fixed?**
    A: Calling `loadTopic()` set `loading = true`, unmounting `<CodingWorkspace />`. Adding `loadTopic(true)` silent refresh preserves the mounted editor and verdict console.
17. **Q: How did you fix multi-line education and project splitting in `resumeService.js`?**
    A: Pre-merged wrapped date headers and bullet continuations, kept `Technologies:`/`GitHub:` lines attached to the active parent record, added combined section headers like `Certifications & Achievements`, and assigned stable IDs (`edu_1..N`, `proj_1..N`).
18. **Q: How does CareerOS prevent AI/tailoring hallucinations on resumes?**
    A: `resumeTailoringService.js` builds a `requirementEvidenceMap` linking JD requirements strictly to existing resume bullets/projects; missing skills (e.g. `Kubernetes`) are reported as gaps, never injected into `skills`.
19. **Q: Why preserve `submittedResumeArchives` separately from `tailoredResumes`?**
    A: Users continue editing tailored drafts after applying. Storing an immutable snapshot at confirmation time guarantees Applied Job Prep interviews match the exact resume sent to that employer.
20. **Q: How does CareerOS validate uploaded files beyond checking the `.pdf`/`.docx` extension?**
    A: `validateUploadFile()` in `storageService.js` enforces a 10 MB limit, MIME allowlist, and magic-byte header verification (`%PDF` for PDF, `PK\x03\x04` for DOCX, null-byte rejection for text).
21. **Q: How does `StorageService` prevent path traversal and cross-user file reads?**
    A: Keys are prefixed with `<userId>/<category>/`, `verifyStorageOwnership()` checks key ownership, and `LocalStorageProvider._resolve()` rejects `..` and paths escaping `baseDir`.
22. **Q: How does `S3StorageProvider` authenticate without heavy AWS SDK dependencies?**
    A: It signs HTTP `PUT`/`GET`/`DELETE` requests using native Node `crypto` AWS Signature Version 4 (`AWS4-HMAC-SHA256`).
23. **Q: How do you prevent SSRF when users paste a job posting URL?**
    A: `isSafeUrl()` in `linkVerifier.js` blocks `localhost`, loopback (`127.0.0.1`), link-local, and private RFC1918 IP ranges before fetching.
24. **Q: How do `Apply Now` and `Confirm Applied` prevent false application records?**
    A: Clicking `Apply Now` logs an `applicationIntents` event and opens the verified employer URL; the application only moves to `Applied` with an archived resume when the user explicitly confirms submission.
25. **Q: How does CareerOS handle `Asia/Kolkata` deadlines?**
    A: `deadlineService.js` computes urgency tiers (`CLOSING_TODAY`, `CLOSES_TOMORROW`, `CLOSES_IN_3_DAYS`, `CLOSES_IN_7_DAYS`, `EXPIRED`) in `Asia/Kolkata` and demotes expired listings in ranking.
26. **Q: Why does `DailyChallengePanel` restrict questions to learned topics?**
    A: Serving Graph/DP problems to a learner still on Arrays breaks progressive mastery; the challenge generator filters strictly by `topicProgress` status.
27. **Q: How does spaced repetition adapt when a user fails a revision session?**
    A: `revisionService.js` schedules initial revision `+3` local calendar days after topic completion and shortens/reschedules intervals after weak revision scores.
28. **Q: How does CareerOS protect the demo account from exposing owner data?**
    A: `createDemoSession()` logs into `usr_demo`, whose `userWorkspaces.usr_demo` is seeded with synthetic records (`Aarav Sharma (Demo)`) completely separate from `usr_101`.
29. **Q: What security headers and hardening did you add for Express in production?**
    A: Disabled `x-powered-by`, added `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `CORS_ORIGINS` allowlist, `/api` rate limiting, `trust proxy`, and production error masking.
30. **Q: What would you change first to scale CareerOS to 10,000+ concurrent users?**
    A: Replace in-memory `dbState` hydration with direct async PostgreSQL queries per request, move `SyncSchedulerService` to a dedicated worker queue, and serve S3 objects via short-lived pre-signed URLs.

---

## 14. ATS-Friendly Resume Project Description

**CareerOS — Full-Stack Career Intelligence, Resume Engineering & Coding Judge Platform** | *React 18, Node.js, Express, PostgreSQL 17, Docker, Judge0 CE*
- Engineered a multi-user career platform integrating **38** job discovery adapters (**6,635+** normalized listings, **1,056** companies) with `Asia/Kolkata` deadline tracking, SSRF-safe URL verification, and backoff-isolated background sync (`SyncSchedulerService`).
- Built a structure-aware **PDF/DOCX Resume Parser & Tailoring Engine** with stable-ID section grouping, requirement-to-evidence mapping, 8-dimension ATS compatibility scoring, synchronized PDF/DOCX export, and immutable submission archives.
- Integrated self-hosted **Judge0 CE 1.13.1** (`C++17`, `C++20`, `Python 3`, `Java`) into a shared Monaco coding workspace supporting custom `stdin`, hidden server-side test suites, and topic-gated DSA/CS/System Design learning plans.
- Designed a **PostgreSQL 17** relational schema (18 tables, FKs, partial indexes) with an idempotent JSON-to-Postgres migration tool, `scrypt` + `HttpOnly`/CSRF multi-user authentication, `AsyncLocalStorage` tenant isolation, and local/S3 SigV4 file storage.
