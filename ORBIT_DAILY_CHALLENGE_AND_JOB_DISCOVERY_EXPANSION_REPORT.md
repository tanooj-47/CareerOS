# ORBIT — Daily Challenge Coding Workspace & Job/Internship Discovery Expansion Report

**Report Timestamp:** `2026-12-06T04:03:30+05:30` (`2026-12-05T22:33:30Z`)  
**Workspace:** `C:\Users\TANOOJ\OneDrive\Desktop\new_paing`

---

## 1. Daily Challenge Environment Changes
- Replaced the inline `<textarea>` flow in `src/components/prep/DailyChallengePanel.jsx` so clicking any coding challenge card opens the full shared `CodingWorkspace.jsx` directly, and clicking any conceptual/debugging/counterexample/CS challenge opens the dedicated `ConceptualWorkspace.jsx`.
- Added persistent code drafts and elapsed-time tracking (`POST /api/prep/problem/:problemId/draft` stored in `db.codeDrafts` + `localStorage` fallback) so leaving and returning to a challenge restores the learner's latest code and timer.
- Synced Daily Challenge submissions in `practiceService.js` (`submitPracticeAttempt`) back to `db.challengeAttempts` so solved counts, attempt counts, and streaks stay consistent across both Daily Challenges and DSA Planner.

## 2. Components Reused from DSA Planner
- **Shared Coding UI:** `src/components/prep/CodingWorkspace.jsx` (Monaco Editor via `@monaco-editor/react`, C++17 default, JavaScript/Python/Java selector, Reset, Stdin, Run, Submit, Submission History, 5-level Assistance).
- **Shared Backend Pipeline:** `server/services/practiceService.js` (`getProblemDetail`, `runCustomCode`, `submitPracticeAttempt`, `getProgressiveHint`, `saveCodeDraft`) and `server/services/judgeService.js` (`LocalJsVmJudge` + `Judge0HttpJudge`).
- **Conceptual Evaluation:** `src/components/prep/ConceptualWorkspace.jsx` reuses `submitDailyChallengeAttempt` and `evaluateEvidenceRubric` from `dailyChallengeService.js` / `learningEngineService.js` without simulating code execution.

## 3. Problem Description Rendering Behavior
- Updated `getProblemDetail` in `server/services/practiceService.js` to normalize `dsaProblemBank.js` fields (`statement` -> `prompt`, `expectedApproach` -> `approachOutline`, `optimalApproach` -> `solutionExplanation`, `referenceSolutionCpp` -> `solutionCodeCpp`) alongside `topicTitle`, `subtopics`, `inputFormat`, `outputFormat`, `constraints`, `examples`, and `jsTestCases`.
- `CodingWorkspace.jsx` renders the complete, untruncated, scrollable problem description, constraints, I/O formats, function signature, interview relevance, complexity targets, and visible test cases.

## 4. Coding Judge Integration
- **JavaScript:** Executed in Node's isolated `vm` context (`codeGeneration: { strings: false, wasm: false }`, strict timeout, zero fs/network access). Updated `judgeService.js` to support both `problem.expectedValidator(actual, expected, ...args)` and per-case `tc.expectedValidator(args, actual)` from `dsaProblemBank.js`.
- **C++17 / Python 3 / Java:** Routed via `Judge0HttpJudge` when `process.env.JUDGE0_URL` is configured. When unconfigured or unreachable, returns `JUDGE_UNAVAILABLE` (`Execution Engine Unavailable`) honestly.
- **Progressive 5-Level Assistance:** `L1 Small Hint`, `L2 Approach`, `L3 Algorithm` (relates to `userCode` and first failing visible test case when provided), `L4 Dry Run`, `L5 Solution` (never auto-revealed on wrong submission).

## 5. Company Discovery Architecture
- Implemented `server/services/companyDiscoveryService.js` and `server/data/companySeedDirectory.js` backed by `db.discoveredCompanies` and `db.discoveryMetrics` in `server/db.js`.
- **Pipeline:** `DISCOVERY -> COMPANY IDENTIFICATION (normalized name + domain deduplication) -> OFFICIAL WEBSITE / CAREERS PAGE RESOLUTION -> ATS DETECTION (detectATSFromUrl) -> BOARD VALIDATION (validateBoard) -> JOB INGESTION -> RECOMPUTE COMPANY STATS`.
- **Queue States:** `DISCOVERED`, `AWAITING_CAREER_VALIDATION`, `AWAITING_ATS_ID`, `READY_FOR_INGESTION`, `FAILED_SOURCE_DETECTION`, `REQUIRES_REVERIFICATION`.
- **Coverage API & UI:** Exposed `GET /api/companies/coverage`, `POST /api/companies/discover`, `GET /api/companies/:id/openings`, and upgraded `src/pages/Companies.jsx` with the Coverage Dashboard, size/industry filters, and Company Detail Modal.

## 6. ATS Integrations
- **Retained Live Public API Adapters:** `GreenhouseAdapter`, `LeverAdapter` (enhanced with `api.eu.lever.co` fallback), `AshbyAdapter`, `SmartRecruitersAdapter`, `PublicFeedAdapter` (Remotive, Arbeitnow), `OfficialEnterpriseAdapter`.
- **Added Adapters (`server/services/jobSources/`):**
  - `WorkableAdapter.js` (`apply.workable.com/api/v1/widget/accounts/{slug}`)
  - `RecruiteeAdapter.js` (`{slug}.recruitee.com/api/offers/`)
  - `BreezyAdapter.js` (`{slug}.breezy.hr/json`)
  - `PinpointAdapter.js` (`{slug}.pinpointhq.com/postings.json`)
  - `RipplingAdapter.js` (`api.rippling.com/platform/api/ats/v1/board/{slug}/jobs`)
  - `WorkdayAdapter.js` (tenant/site/wdHost CXS endpoint — `CONFIG_REQUIRED`, never guesses tenants)
- **URL Detection (`detectATSFromUrl`):** Detects 11 ATS patterns including Greenhouse, Lever (Global/EU), Ashby, SmartRecruiters, Workable, Recruitee, Breezy, Pinpoint, Rippling, Workday, and Personio.

## 7. Job Platform Integrations
- Distinguished live public feeds from auth/anti-bot-gated external search platforms in `PLATFORM_COVERAGE_MATRIX` (`SourceRegistry.js`) and `src/components/QuickDiscoveryBar.jsx`.
- **External Search Only (`SEARCH_REDIRECT_ONLY`, never ingested as fake DB records):** Internshala, Wellfound, Cutshort, Naukri, Foundit, Indeed, LinkedIn, Hirist, Instahyre, TimesJobs, Freshersworld, Apna, Unstop, AICTE Internship Portal, National Career Service (NCS).

## 8. Internship-Specific Discovery Strategy
- Expanded `BaseJobSourceAdapter.classifyType` and `classifySeniorityLevel` to recognize `Co-op`, `Apprenticeship`, `Student Developer`, `Technical Trainee`, `Engineering Trainee`, `Associate Software Engineer`, `Software Engineer I`, `Backend/Frontend Engineer I`, `Graduate Engineer Trainee`, `Application Developer`, `Programmer Analyst`, `Technology Analyst`, `Early Careers` while keeping word-boundary protection against `"Internal"` / `"International"`.
- Expanded `src/utils/opportunityHelpers.js` (`expandRoleSearchQueries`) and `src/components/QuickDiscoveryBar.jsx` with database-powered quick discovery sections (`Latest Internships`, `Startups Hiring`, `Small Companies Hiring`, `Fresher Opportunities`, `2027 Graduate Opportunities`, `Remote Internships`, `AI/ML Internships`, `Backend & Full-Stack Internships`, `Lesser-Known Companies Hiring`).

---

## 9–20. Exact Database & Sync Metrics

**Verification Queries & Timestamps:**
- Company Discovery Pass & Coverage API (`POST /api/companies/discover` with `validateBoards: true, maxProbes: 8, syncNewBoards: true`): **`2026-12-05T22:29:21.137Z`**
- Direct `data/database.json` Opportunity Aggregation Query: **`2026-12-05T22:33:17.911Z`**

| Metric | Exact Count | Source / Query Basis |
|---|---:|---|
| **9. Discovered companies (`totalDiscoveredCompanies`)** | **158** | `db.discoveredCompanies.length` (deduplicated) |
| **10. Validated career pages / ATS-mapped companies** | **51** / **34** | `careersPageUrl != null` (51) / `atsProvider && atsBoardId` (34) |
| **11. Companies publishing active jobs** | **113** | `c.activeJobCount > 0` |
| **12. Companies publishing active internships** | **23** | `c.activeInternshipCount > 0` |
| **Total opportunity records in DB** | **4,554** | `db.opportunities.length` |
| **13. Unique active listings (`!EXPIRED/VERIFIED_CLOSED/BROKEN_LINK`)** | **4,045** | Active jobs: **3,966** · Active internships: **79** |
| **14. Active internship listings** | **79** | `opportunityType === 'internship'` & active |
| **15. Fresher / 2027-eligible active opportunities** | **58** | `Entry-level` / `Graduate trainee` / batch `2027` (across **18** companies) |
| **16. Remote active opportunities** | **1,206** | `isRemote || workMode === 'Remote'` (across **59** companies) |
| **19. Expired / closed / broken listings** | **509** | `VERIFIED_CLOSED` / `EXPIRED` / `BROKEN_LINK` (6 newly expired in latest sync) |

### 17. Distribution by Company Size (`2026-12-05T22:29:21.137Z`)
| Company Size Category | Discovered Companies | Unique Active Listings |
|---|---:|---:|
| Early-stage startup | 4 | 0 |
| Small company | 10 | 40 |
| Medium-sized company | 17 | 757 |
| Large company | 10 | 82 |
| Enterprise | 4 | 833 |
| Unknown size (unverified size not fabricated) | 113 | 2,333 |

### 18. Distribution by Source (`2026-12-05T22:33:17.911Z`, Unique Active Listings)
| Source Type | Active Listings |
|---|---:|
| `greenhouse` | 3,445 |
| `lever` | 179 |
| `ashby` | 225 |
| `smartrecruiters` | 35 |
| `arbeitnow` | 139 |
| `remotive` | 16 |
| `official_portal` | 6 |

### 20. Source Failures & Limitations (Observed Honestly)
- Latest sync (`sync_1796509735037`) polled **26** sources, fetched **4,027** listings (`14` new, `4,013` updated), and reported **2** HTTP 404 board errors on retired/migrated boards (`src_greenhouse_razorpay`, `src_lever_postman`).
- Live board validation pass (`maxProbes: 8`) validated **4** boards and logged **4** failed detections (`failedOrInaccessibleSources: 4`).
- New adapters (`WorkableAdapter`, `RecruiteeAdapter`, `BreezyAdapter`, `PinpointAdapter`, `RipplingAdapter`, `WorkdayAdapter`) are unit/normalization-tested; live ingestion from those specific ATS platforms requires discovering/configuring companies actively publishing on them.

---

## 21. Test Results
- **`npm test`** (all 7 test suites run after final edits): **76 passed, 0 failed**
  - `tests/run_tests.js`: **12/12**
  - `tests/job_discovery_tests.js`: **21/21**
  - `tests/e2e_workflow_test.js`: **8/8**
  - `tests/resume_intelligence_tests.js`: **8/8**
  - `tests/prep_learning_tests.js`: **12/12**
  - `tests/learning_experience_tests.js`: **8/8**
  - `tests/daily_challenge_and_discovery_tests.js`: **7/7**

## 22. Build Results
- **`npm run build`**: Vite production build succeeded (`1621 modules transformed`, `dist/assets/index-Dmd_Yqq8.js` 630.32 kB).

## 23. Browser Verification (`http://localhost:3000`)
- Verified with `0` console errors and `0` failed HTTP requests (`>= 400`):
  - **Daily Challenges -> CodingWorkspace:** Clicking card `#1` (*Equilibrium Pivot Sum Without Division*) opened the full shared Monaco `CodingWorkspace` with complete problem statement, constraints, 3 visible test cases, C++17 starter code, `Reset`/`Stdin`/`Run`/`Submit`, and 5-level Assistance (`L1 Small Hint`..`L5 Solution`).
  - **Daily Challenges -> ConceptualWorkspace:** Clicking CS Fundamentals card `#1` (*Process Fork vs Thread Creation State Sharing*) opened `ConceptualWorkspace` with full question, 5 evaluation criteria, answer editor, and honest no-code-execution rubric banner.
  - **Internships:** Verified Quick Discovery Sections, External Search Portals, and `2027 Graduate Opportunities` filter (`40 of 99 internships`).
  - **Companies:** Verified Coverage Dashboard (`158` discovered companies, `51` career pages, `34` ATS boards, `Coverage by Size`) and Company Detail Modal (*Databricks* showing `832` active openings with Apply links).
  - **Mobile (`390x844`):** Verified responsive layout on both Daily Challenges and Internships with zero horizontal overflow (`384.8px < 390px`).

## 24. Configuration / Authorization Still Required
- **Judge0 (`JUDGE0_URL`, optional `JUDGE0_API_KEY`):** Required to enable isolated server-side compilation/execution for **C++17**, **Python 3**, and **Java** in `CodingWorkspace`. JavaScript executes locally out of the box.
- **Workday / Enterprise ATS Tenants:** `WorkdayAdapter` requires explicit per-company `tenant`, `site`, and `wdHost` config.
- **External Search Platforms (Internshala, Wellfound, Cutshort, Naukri, LinkedIn, Indeed, Unstop, Hirist, etc.):** Remain External Search redirect links unless official partner API credentials are obtained.
