# Orbit — Preparation, Learning Planner, Spaced Revision & Job Source Expansion Report

## 1. Modules Implemented

The expanded preparation, interview readiness, and live source ingestion capabilities were integrated directly into Orbit's existing React + Vite + Express + JSON-database architecture without adding a competing navigation hierarchy or removing legacy Interview/DSA/Aptitude/Roadmap workflows:

- **Preparation Workspace UI (`src/pages/InterviewPrep.jsx`, `src/components/prep/`)**: Unified 7-tab workspace inside the existing `/prep` route (`Applied Job Prep`, `DSA Planner`, `Daily Challenges`, `CS Fundamentals`, `System Design`, `Revision Center`, and `Progress & Analytics`), preserving legacy interview/DSA rubric checklists as a sub-view.
- **Learning Progress & Spaced Engine (`server/services/learningEngineService.js`)**: Shared curriculum registry, timezone-aware local calendar arithmetic, progress status transitions (`Not Started`, `In Progress`, `Learned`, `Needs Practice`, `Revision Due`, `Revising`, `Mastered`), evidence-gated mastery rules, weak-concept tracking, and unified preparation analytics.
- **Adaptive Study Planner (`server/services/learningPlannerService.js`)**: Personalized plan generator, prerequisite DAG scheduler, short-timeline compressor, progress-preserving replanner, pause/resume/restart lifecycle manager, and study-day completion handler for DSA, CS Fundamentals, and System Design.
- **Progress-Gated Daily Challenge Engine (`server/services/dailyChallengeService.js`)**: Learned-topic challenge generator, isolated JavaScript Node `vm` test runner, transparent non-JS/conceptual rubric auditor, progressive hints, and reveal-on-demand reference solutions.
- **3-Day Spaced Revision & Study Notes Center (`server/services/revisionService.js`)**: Scheduled +3 local calendar day revision buckets, PDF/DOCX/TXT/MD study-note ingestion reusing `documentService.js`, failed-parse exclusion guard, and 3-turn active-recall revision interview evaluator.
- **Applied Job Prep & Mock Simulator (`server/services/appliedJobPrepService.js`)**: Opportunity-grounded prep workspaces spanning 16 question categories and 7 configurable interview rounds, frozen `submittedResumeArchives` integration, deadline/stage prioritization, and multi-turn mock interview sessions.
- **Expanded Job Discovery & Runtime Scheduler (`server/services/jobSources/`, `server/services/ingestionService.js`, `server/services/schedulerService.js`)**: Added `AshbyAdapter.js`, `SmartRecruitersAdapter.js`, `PublicFeedAdapter.js` (Remotive & Arbeitnow), custom board registration, multi-source deduplication, per-source health/backoff persistence, continuous background scheduling (`SyncSchedulerService`), `SourceCoverageModal.jsx`, and `skills` / `employmentType` filtering.
- **API Layer (`server/routes/prepRoutes.js`, `server/index.js`)**: Registered all `/api/prep/*`, `/api/opportunities/coverage`, and `/api/opportunities/sources` endpoints plus live telemetry in `/api/stats`.

---

## 2. Curriculum Coverage

- **DSA Curriculum ([`server/data/dsaCurriculum.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/data/dsaCurriculum.js))**: Covers all **16 modules** across **23 structured curriculum topic units**, including prerequisites, deep concept explanations, textual dry runs, pseudocode, C++ STL reference code with time/space complexity, edge cases, common mistakes, interview thought challenges, and reputable external references:
  1. `Programming and Complexity Foundations`
  2. `Arrays`
  3. `Strings`
  4. `Searching and Sorting`
  5. `Linked Lists`
  6. `Stacks and Queues`
  7. `Hashing`
  8. `Recursion and Backtracking`
  9. `Trees`
  10. `Heaps`
  11. `Greedy Algorithms`
  12. `Graphs`
  13. `Dynamic Programming`
  14. `Bit Manipulation`
  15. `Advanced Data Structures and Algorithms`
  16. `Additional Interview-Oriented Topics`
- **DSA Problem Bank ([`server/data/dsaProblemBank.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/data/dsaProblemBank.js))**: **44 structured problems** spanning all 16 modules (including coding problems with automated JS `vm` test cases, C++ references, hints, plus conceptual/counterexample/debugging/complexity-trap slots).
- **CS Fundamentals Curriculum ([`server/data/csCurriculum.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/data/csCurriculum.js))**: Covers **6 core CS subjects** across **9 curriculum topic units** plus `CS_CHALLENGE_BANK` and per-topic concept verification quizzes (`assessmentQuiz`):
  1. `Operating Systems`
  2. `DBMS`
  3. `Computer Networks`
  4. `Object-Oriented Programming`
  5. `Programming Language Fundamentals`
  6. `Software Engineering`
- **System Design Curriculum ([`server/data/systemDesignCurriculum.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/data/systemDesignCurriculum.js))**: Covers **8 curriculum topic units** progressing from Scalability Foundations/Architecture Trade-offs into practical 10-step interview case studies (`tenStepFramework`, ASCII architecture & data-flow diagrams, production system usage, and failure/bottleneck trade-offs).

---

## 3. Scheduling Algorithm

Implemented in [`server/services/learningPlannerService.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/services/learningPlannerService.js):

1. **Topological Dependency Ordering (`topologicalOrderTopics`)**: Builds an in-degree graph over `topic.prerequisites` so foundation modules always precede dependent modules. Within eligible ready nodes, priority scores apply `level` (`Beginner` favors lower module numbers; `Advanced` promotes advanced modules within DAG order), boosts user `weaknesses` (`+25`), and de-prioritizes `strengths` / already completed topics (`-8`).
2. **Adaptive Time & Depth Allocation (`allocateTopicsAcrossDays`)**: Adjusts daily capacity using `dailyStudyMinutes` and `intensity` (`Relaxed` `0.85x`, `Balanced` `1.0x`, `Intensive` `1.2x`), weighting each topic (`0.25x`–`0.35x` trim on strengths/already-mastered items for Intermediate/Advanced users; `1.35x` boost on weaknesses).
3. **Zero-Drop Short-Timeline Compression**: When `remainingTargetDays < pendingTopics.length` (e.g., a 15-day DSA sprint), adjacent topics in topological order are packed using balanced ceil-chunking (`Math.ceil(remainingTopicsCount / daysLeft)`) rather than deleting topics. Any compressed or specialized modules are tagged `"Accelerated Exposure (Needs Further Practice)"` with an explicit `realismNotice` comparing available study hours vs. full curriculum recommended hours.
4. **Progress-Preserving Replanning & Lifecycle**: `replanExistingPlan` locks `existingCompletedDays` untouched and redistributes only pending topics across remaining days. `managePlanLifecycle` supports `pause`, `resume`, and `restart` (requiring `confirmedRestart === true` and preserving `topicProgress` and `revisionSchedules`).
5. **Anti-False-Mastery Evidence Guard (`transitionTopicStatus` in [`server/services/learningEngineService.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/services/learningEngineService.js))**: Reading topic material transitions `Not Started -> In Progress` only. Transitioning directly to `Mastered` is rejected unless verified evidence exists (`challengeSolved > 0`, `revisionCycleCount > 0`, `practiceCompletedCount > 0`, `verifiedAttempt`, or `userConfirmedWithActivity`).

---

## 4. Daily Challenge Generation Logic

Implemented in [`server/services/dailyChallengeService.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/services/dailyChallengeService.js):

- **Strict Learned-Topic Gate**: Queries `getLearnedTopicKeys(db, track)` (only topics in `LEARNED_ELIGIBLE_STATUSES`: `Learned`, `Needs Practice`, `Revision Due`, `Revising`, `Mastered` or belonging to completed planner days) and checks all `problem.prerequisites` are also satisfied. Advanced modules such as Graphs or Dynamic Programming cannot appear until learned.
- **Zero-Progress Fallback**: If zero topics are learned yet, `scopeStatus` becomes `'limited_intro_scope'`, restricting exclusively to Module 1 intro (`dsa_complexity_foundations` or `cs_os_processes_threads_cpu`) with an explicit UI scope banner. Optional unlearned preview slots are returned separately only when explicitly requested (`?preview=true`).
- **DSA Daily Composition**: Selects **1 Easy coding problem + 2 Medium problems + 1 Conceptual/Thought/Counterexample/Debugging problem** (re-prioritizing previously failed attempts `+35`, weak topics `+20`, unsolved problems `+15`, and penalizing recent picks `-25`).
- **Evaluation & Solution Privacy**:
  - Responses strip `referenceSolutionCpp` and `solutionExplanation` until explicitly revealed via `GET /api/prep/daily-challenge/solution/:problemId` or unlocked upon accepted solution.
  - JavaScript coding submissions execute inside an isolated `vm.runInNewContext(..., Object.create(null), { timeout: 120 })` sandbox (`LOCAL_JS_SANDBOX`) validating actual input/output cases.
  - C++, Python, Java coding and conceptual answers run through `TRANSPARENT_RUBRIC_AUDIT` against expected algorithmic invariants/keywords and return an explicit `executionDisclosure` stating that live C++/Python/Java compiler execution is not running locally.

---

## 5. Revision Scheduling Logic

Implemented in [`server/services/learningEngineService.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/services/learningEngineService.js) and [`server/services/revisionService.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/services/revisionService.js):

- **Strict +3 Local Calendar Day Scheduling**: `toLocalDateString(dateInput, timezoneOffsetMinutes)` shifts timestamps into the user's local timezone before invoking `addCalendarDays(learnedLocalDate, 3)`, guaranteeing that even late-night UTC boundary completions schedule **exactly 3 local calendar days later** while deduplicating identical same-day active schedules.
- **Actionable Buckets (`computeRevisionBuckets`)**: Classifies schedules into `dueToday`, `overdue`, `upcoming`, `completed`, and `needsAdditional` dynamically against current local date.
- **Personal Study Notes Upload (`processAndStoreStudyNote`)**: Supports `.pdf`, `.docx`, `.txt`, `.md` uploads (`multer`, 12 MB limit) as well as raw Markdown/text notes stored under `notesDir` (`server/uploads/notes/`). Text extraction reuses `documentService.js`. Files with failed/empty extraction are marked `extractionStatus: 'FAILED'` and are strictly excluded from revision prompt generation.
- **Adaptive Revision Interview Loop (`startRevisionInterviewSession`, `submitRevisionInterviewTurn`)**: Runs a 3-question active-recall loop combining official curriculum conceptual probes, parsed uploaded study notes (`extractionStatus !== 'FAILED'`), and prior failed/weak concepts. Grading compares responses against `expectedConcepts` and reasoning markers:
  - `avgScore < 65%`: records weak concepts (`Needs Practice`) and schedules accelerated follow-up reinforcement **`+2 days`** (`status: 'needs_extra_revision'`).
  - `avgScore >= 65%`: schedules next spaced checkpoint **`+7 days`**, and promotes topics to `Mastered` when `avgScore >= 80 && allMissing.length <= 1`.

---

## 6. Question Generation Approach

- **Grounded Deterministic Curriculum & Rubric Synthesis**: Rather than hallucinating unverified external API facts or unparsed file contents, questions in `dailyChallengeService.js`, `revisionService.js`, and `appliedJobPrepService.js` are assembled deterministically from curated problem/curriculum objects, parsed study-note keyword/excerpt extraction (`extractedKeywords` + validated excerpt lines), captured application records, linked job descriptions, and frozen resume snapshots (`immutableContentSnapshot`).
- **Interview Readiness Evaluators**: Candidate text submissions in Revision Sessions (`evaluateRevisionResponseText`) and Applied Job Mock Simulations (`submitJobSimulationAnswer`) score concept token coverage, structural/causal reasoning markers (`because`, `complexity`, `invariant`, `trade-off`, `race`, `lock`, etc.), and word depth, generating targeted follow-up probes on missed concepts alongside the model explanation after submission.

---

## 7. Applied Job Preparation Integration

Implemented in [`server/services/appliedJobPrepService.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/services/appliedJobPrepService.js) and [`src/components/prep/AppliedJobPrepPanel.jsx`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/src/components/prep/AppliedJobPrepPanel.jsx):

- **Prioritized Applied Job Workspaces (`getPrioritizedAppliedJobs`)**: Reads actual `db.applications` joined to `db.opportunities`, ranking active applications by pipeline stage (`STAGE_PRIORITY_WEIGHT`: `Interview: 100`, `HR Round: 95`, `Assessment: 85`, `Applied: 70`, etc.), upcoming verified `interviewDate` proximity (`+120` within 3 days, `+80` within 14 days, `+40` beyond 14 days; remaining `null` if not recorded), and overlap with user weak topics (`+15`).
- **16 Categories & 7 Configurable Interview Rounds**: `PREP_QUESTION_CATEGORIES` (all 16 technical/project/resume/behavioral/debugging/JD-stack categories) and `CONFIGURABLE_INTERVIEW_ROUNDS` (`Online Assessment`, `Coding Round`, `Technical Interview 1`, `Technical Interview 2`, `Project Deep Dive`, `System Design`, `HR / Behavioral`) with an explicit process disclaimer.
- **Exact Frozen Resume Binding**: Checks `appItem.submittedResumeArchiveId` against `db.submittedResumeArchives`. When present (`FROZEN_SUBMITTED_ARCHIVE`), resume/project questions reference actual projects/experience/skills captured in that exact submission. When absent (`NOT_RECORDED`), workspaces disclose `"Not recorded"` without fabricating resume claims or projects.
- **Multi-Turn Mock Simulator**: `startAppliedJobSimulation` strips solutions (`sanitizeSimQuestion`) until answers are submitted via `submitJobSimulationAnswer`, tracking per-turn evaluations and final readiness score.

---

## 8. Job Source Integrations and Actual Limitations

- **Live Permitted Public Adapters ([`server/services/jobSources/SourceRegistry.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/services/jobSources/SourceRegistry.js))**: **25 registered adapters** spanning:
  - **Greenhouse (`GreenhouseAdapter.js`)**: Cloudflare, Stripe, Dropbox, Elastic, Groww, Figma, Vercel, Discord, Databricks, Anthropic, Razorpay (retired board handled gracefully).
  - **Lever (`LeverAdapter.js`)**: Meesho, CRED, Spotify, Postman (retired board handled gracefully).
  - **Ashby (`AshbyAdapter.js`)**: Linear, Ramp, PostHog (`api.ashbyhq.com/posting-api/job-board/{slug}`).
  - **SmartRecruiters (`SmartRecruitersAdapter.js`)**: Bosch Group (`api.smartrecruiters.com/v1/companies/{id}/postings`).
  - **Public JSON Feeds (`PublicFeedAdapter.js`)**: Remotive (`remotive.com/api/remote-jobs?category=software-dev`), Arbeitnow (`www.arbeitnow.com/api/job-board-api`).
  - **Official Enterprise Portals (`OfficialEnterpriseAdapter.js`)**: Google Student Recruiting, Amazon Student Programs, Microsoft University Recruiting, TCS NQT.
  - **User-Added Boards**: `POST /api/opportunities/sources` supports Greenhouse, Lever, Ashby, and SmartRecruiters boards.
- **Background Scheduler & Resilience ([`server/services/schedulerService.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/services/schedulerService.js), [`server/services/ingestionService.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/services/ingestionService.js))**: Runs on a 5-minute tick (`tickIntervalMs: 300000`, initial startup delay `15000ms` unless `NODE_ENV === 'test'`), applies inter-request throttling (`rateLimitDelayMs`), persists `sourceHealth` + `nextAllowedSyncAt` backoff, preserves active cached opportunities when individual boards transient-fail, deduplicates multi-source postings (`sourceReferences`), and marks closed postings expired across Greenhouse, Lever, Ashby, and SmartRecruiters.
- **Observed Live Startup Sync Telemetry (`GET /api/opportunities/coverage`)**: After startup tick (`scheduler.running: true`, `lastTickAt: "2026-11-27T06:44:38.699Z"`), Orbit reported **3,940 total active opportunities** across live adapters including Databricks (870), Anthropic (634), Ramp Ashby (183), Figma (141), Spotify Lever (96), Vercel (86), Meesho (59), Arbeitnow (48), Bosch SmartRecruiters (32), Discord (30), Linear Ashby (30), Remotive (15), CRED (10), Groww (9), PostHog Ashby (9), plus Google/Amazon/Microsoft/TCS portals, while isolating `404` responses cleanly on retired boards (`src_greenhouse_razorpay`, `src_lever_postman`) and transient network failures on 4 boards without losing previously stored listings.
- **Actual Access Limitations (`PLATFORM_COVERAGE_MATRIX` & [`src/components/SourceCoverageModal.jsx`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/src/components/SourceCoverageModal.jsx))**: Auth/terms/anti-bot-gated platforms (**Workday & iCIMS**, **LinkedIn Jobs**, **Indeed**, **Naukri & Foundit**, **Internshala**, and **Wellfound / Cutshort / Instahyre / HiringCafe**) are explicitly labeled **`SEARCH_REDIRECT_ONLY` / `REDIRECT ONLY (NO BYPASS)`** with direct official search links rather than unauthorized scraping or CAPTCHA/login bypasses.

---

## 9. Database Changes

Upgraded idempotently via `migrateDatabaseSchema(db)` in [`server/db.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/db.js) from `schemaVersion: 2` to **`schemaVersion: 3`**, plus `notesDir` (`uploads/notes` / `uploads_test/notes`) in `getStoragePaths()`. Added 12 persisted collections:

1. `learningPlans`
2. `topicProgress`
3. `customDsaProblems`
4. `dailyChallenges`
5. `challengeAttempts`
6. `revisionSchedules`
7. `revisionSessions`
8. `studyNotes`
9. `jobPrepWorkspaces`
10. `interviewSimulations`
11. `customJobSources`
12. `sourceHealth`

---

## 10. Files Created and Modified

### Created Backend & Data
- [`server/data/dsaCurriculum.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/data/dsaCurriculum.js)
- [`server/data/dsaProblemBank.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/data/dsaProblemBank.js)
- [`server/data/csCurriculum.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/data/csCurriculum.js)
- [`server/data/systemDesignCurriculum.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/data/systemDesignCurriculum.js)
- [`server/services/learningEngineService.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/services/learningEngineService.js)
- [`server/services/learningPlannerService.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/services/learningPlannerService.js)
- [`server/services/dailyChallengeService.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/services/dailyChallengeService.js)
- [`server/services/revisionService.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/services/revisionService.js)
- [`server/services/appliedJobPrepService.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/services/appliedJobPrepService.js)
- [`server/services/schedulerService.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/services/schedulerService.js)
- [`server/services/jobSources/AshbyAdapter.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/services/jobSources/AshbyAdapter.js)
- [`server/services/jobSources/SmartRecruitersAdapter.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/services/jobSources/SmartRecruitersAdapter.js)
- [`server/services/jobSources/PublicFeedAdapter.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/services/jobSources/PublicFeedAdapter.js)
- [`server/routes/prepRoutes.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/routes/prepRoutes.js)

### Created Frontend
- [`src/components/prep/AppliedJobPrepPanel.jsx`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/src/components/prep/AppliedJobPrepPanel.jsx)
- [`src/components/prep/TrackPlannerPanel.jsx`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/src/components/prep/TrackPlannerPanel.jsx)
- [`src/components/prep/DailyChallengePanel.jsx`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/src/components/prep/DailyChallengePanel.jsx)
- [`src/components/prep/RevisionCenterPanel.jsx`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/src/components/prep/RevisionCenterPanel.jsx)
- [`src/components/prep/PrepAnalyticsPanel.jsx`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/src/components/prep/PrepAnalyticsPanel.jsx)
- [`src/components/SourceCoverageModal.jsx`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/src/components/SourceCoverageModal.jsx)

### Created Tests
- [`tests/prep_learning_tests.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/tests/prep_learning_tests.js)

### Modified Files
- [`package.json`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/package.json)
- [`server/db.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/db.js)
- [`server/index.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/index.js)
- [`server/services/jobSources/SourceRegistry.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/services/jobSources/SourceRegistry.js)
- [`server/services/ingestionService.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/services/ingestionService.js)
- [`src/utils/opportunityHelpers.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/src/utils/opportunityHelpers.js)
- [`src/pages/InterviewPrep.jsx`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/src/pages/InterviewPrep.jsx)
- [`src/pages/Jobs.jsx`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/src/pages/Jobs.jsx)
- [`src/pages/Internships.jsx`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/src/pages/Internships.jsx)
- [`src/pages/RemoteJobs.jsx`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/src/pages/RemoteJobs.jsx)
- [`src/pages/Dashboard.jsx`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/src/pages/Dashboard.jsx)
- [`src/App.jsx`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/src/App.jsx)

---

## 11. Tests Executed and Results

Executed `npm test` after restoring clean pre-E2E snapshot state and cleaning temporary artifacts (`task-1822`, exit code `0`):

- [`tests/run_tests.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/tests/run_tests.js): **12 PASSED, 0 FAILED**
- [`tests/job_discovery_tests.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/tests/job_discovery_tests.js): **21 PASSED, 0 FAILED** (regression checks, SSRF protection, eligibility, link verification, deduplication)
- [`tests/e2e_workflow_test.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/tests/e2e_workflow_test.js): **8 PASSED, 0 FAILED** (all 8 E2E backend workflows)
- [`tests/resume_intelligence_tests.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/tests/resume_intelligence_tests.js): **8 PASSED, 0 FAILED** (PDF/DOCX upload, tailoring isolation, export, archive freeze)
- [`tests/prep_learning_tests.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/tests/prep_learning_tests.js): **8 PASSED, 0 FAILED**:
  - Strict `+3` local calendar day revision across UTC midnight boundary & same-day multi-topic scheduling
  - Topic `In Progress` vs. evidence-gated `Mastered`
  - DSA plan compression (15 days, all 16 modules preserved) + progress-preserving replan
  - Daily challenge strict learned-topic gate + 1 Easy + 2 Medium + 1 Conceptual + isolated JS `vm` test pass
  - Separate CS Fundamentals & System Design plans + CS challenge gate
  - Revision Center PDF parsing, corrupt binary flag, and adaptive interval after weak score
  - Applied Job Prep archive grounding, `Not recorded` fallback, interview date prioritization, and multi-turn simulation
  - Ashby / SmartRecruiters / PublicFeed normalization, scheduler backoff isolation, coverage API, and `skills` / `employmentType` filters
- **Total**: **57 PASSED, 0 FAILED** (note: in sandboxed offline `npm test`, `GET /api/github/analyze/:username` fell back cleanly to synthetic analysis due to offline DNS/network restrictions inside the sandbox).

---

## 12. Production Build Result

Executed `npm run build` (`vite build`) cleanly after final edits (`task-1826`, exit code `0`):

- **Modules transformed**: `1603 modules` in `14.64s`
- **Artifacts emitted**:
  - `dist/index.html` (`0.91 kB | gzip: 0.52 kB`)
  - `dist/assets/index-DGh2MHeW.css` (`52.45 kB | gzip: 8.71 kB`)
  - `dist/assets/index-DEeaHHWg.js` (`554.13 kB | gzip: 124.08 kB`)
- Standard Rollup >500 kB chunk-size informational warning noted cleanly; zero TypeScript/Vite build errors.

---

## 13. Browser Verification

Validated live against `http://localhost:3000/` (`Vite`) proxying `http://localhost:5000` (`Express`) in headless Chromium via Chrome DevTools Protocol ([`prep_learning_browser_e2e.mjs`](file:///C:/Users/TANOOJ/.gemini/antigravity/brain/39f8bb2e-d608-4aa8-b464-8928187222ea/scratch/prep_learning_browser_e2e.mjs), `task-1811`):

- **Runtime Integrity**: `consoleErrors: []`, `pageExceptions: []`, `failedNetworkRequests: []` (earlier UI run also surfaced and resolved an HTML5 `stepMismatch` bug in `TrackPlannerPanel.jsx` where `min={20} step={15}` rejected default `dailyMinutes=90`).
- **Source Coverage Modal**: Verified scheduler active status, Ashby/SmartRecruiters/Remotive/Arbeitnow rows, and `REDIRECT ONLY (NO BYPASS)` listings for LinkedIn Jobs & Internshala (`sourceCoverageModal: { hasSchedulerActive: true, hasAshbyAndSmart: true, hasHonestRedirectOnly: true }`).
- **Jobs Skills Filter**: Verified More Filters -> `Skills` (`Python`) renders cleanly (`jobsSkillsFilterWorked: true`).
- **Applied Job Prep & Mock Simulator**: Verified Prioritized Applied Job Workspaces, 16-category selector, 7-round selector, and live mock interview turn evaluation (`appliedJobPrep` all `true`, `mockInterviewTurnEvaluated: true`).
- **DSA Planner (15-Day Sprint)**: Verified timeline realism notice + `Accelerated Exposure`, deep concept explanation, C++ STL reference code, all 15 days rendered, and Day 1 completion (`✓ Completed` + `Day Learned (Revision Scheduled)` badge) (`dsaPlanner` all `true`).
- **Daily Challenges**: Verified strict learned-topic scope banner, zero DP/Graph leak on Day 1 completion, `Easy`/`Medium`/conceptual composition, and live `3/3` JS sandbox execution pass (`dailyChallenge` all `true`).
- **CS Fundamentals & System Design**: Generated separate plans and verified curriculum study cards & quizzes/diagrams (`csPlanOk: true`, `sdPlanOk: true`).
- **Revision Center**: Verified `+3d` `Upcoming` scheduled item (`Asymptotic Analysis`), PDF study note upload (`ComplexArraysNotes.pdf`), 3-question interactive Revision Interview completion, and `Revision Report` generation (`revisionCenter` all `true`).
- **Progress & Analytics**: Verified `Today's Focus`, DSA/CS/System Design completion metrics, and `1d` streak (`analyticsTab` all `true`).
- **Exact Discrepancy Note**: In `task-1811`, `steps.dashboardRendered` evaluated `false` because the E2E script broke out of its initial load wait as soon as `'preparation, curriculum'` and `'source coverage'` appeared, then immediately asserted `t.includes('resume intelligence')` on the rendered Dashboard text (whereas `'Preparation, Curriculum & Spaced Revision Telemetry'` and `'Source Coverage'` rendered cleanly on Dashboard as confirmed both by the load wait and subsequent `SourceCoverageModal` check; in an earlier slower cold-Vite run `task-1741`, `dashboardRendered` evaluated `true`).

---

## 14. Known Limitations

1. **No Live C++ / Python / Java Compiler Execution**: Only JavaScript coding solutions execute automated input/output test cases in the local `vm` sandbox (`LOCAL_JS_SANDBOX`). C++, Python, and Java submissions undergo transparent structural/complexity rubric auditing (`TRANSPARENT_RUBRIC_AUDIT`) with explicit disclosure rather than fabricated execution results.
2. **Deterministic Curriculum & Evaluator Rules (No External LLM)**: Explanations, 16-category interview questions, and multi-turn revision/mock grading are deterministic heuristics anchored in the curated curricula, job descriptions, uploaded parsed notes, and frozen resume snapshots rather than free-form generative AI grading.
3. **Public Portal Access Boundaries**: Auth-walled, terms-restricted, or anti-bot portals (LinkedIn, Indeed, Naukri, Internshala, Wellfound, Workday/iCIMS) cannot be auto-ingested without private partner credentials and therefore open via official search redirect templates only. Occasional individual ATS boards (e.g., retired Greenhouse/Lever slugs returning HTTP 404 or transient host `fetch failed`) remain isolated while preserving prior valid database entries.
4. **JSON File Persistence Concurrency**: Orbit uses synchronous JSON persistence (`data/database.json`) loaded in memory per server process rather than multi-process SQL locking.
