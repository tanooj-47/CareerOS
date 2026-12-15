# Orbit — Post-Implementation Content Quality & Functional Acceptance Audit

Audit executed across the live Orbit Career Command Center (`c:\Users\TANOOJ\OneDrive\Desktop\new_paing`) on **2026-11-27** covering backend services, curriculum data banks, REST APIs, persistence across server restart, Node VM code isolation, all 25 registered job source adapters, and rendered desktop (`1440x920`) & mobile (`390x844`) browser views.

Every finding below separates **verified facts** (observed in tool runs, database snapshots, HTTP calls, and Chrome DevTools screenshots) from **identified gaps/weaknesses** and **reproducible defects**.

---

## 1. Verified Functionality Summary

- **Automated Test Suite (`npm test`, run post-fix in `task-2081`)**: **58 PASSED, 0 FAILED** across all 5 suites (`tests/run_tests.js` 12/12, `tests/job_discovery_tests.js` 21/21, `tests/e2e_workflow_test.js` 8/8, `tests/resume_intelligence_tests.js` 8/8, `tests/prep_learning_tests.js` 9/9).
- **Production Bundle Build (`npm run build`, run post-fix in `task-2085`)**: Built cleanly (`1603 modules` transformed in `21.78s`; emitted `dist/index.html` 0.91 kB, `dist/assets/index-Cmy1CFm6.css` 53.00 kB, `dist/assets/index-B5b3u8Bd.js` 556.19 kB).
- **Live Persistence & Restart Integrity**: Verified topic completion, +3 local calendar day revision scheduling (`2026-11-27 -> 2026-11-30`), uploaded notes, and adaptive weak-score scheduling survived killing Express/Vite (`task-1832`) and booting a fresh server (`task-1929`).
- **Live Browser Rendering (`task-1980` & post-fix `task-2095`)**: Verified `0` console errors, `0` uncaught page exceptions, and `0` failed local HTTP requests across all audited desktop and mobile (`390x844`) views.

---

## 2. Curriculum Completeness Audit (DSA, CS Fundamentals, System Design)

### 2.1 DSA Curriculum ([`server/data/dsaCurriculum.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/data/dsaCurriculum.js) & [`server/data/dsaProblemBank.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/data/dsaProblemBank.js))

Direct inspection of all **23 topic units across all 16 requested modules** and all **44 problems** confirmed:

| Dimension | Empirical Finding |
| :--- | :--- |
| Modules Covered | **16 / 16** (Complexity Foundations, Arrays, Strings, Searching & Sorting, Linked Lists, Stacks & Queues, Hashing, Recursion & Backtracking, Trees, Heaps, Greedy, Graphs, Dynamic Programming, Bit Manipulation, Advanced DS, Additional Interview Topics) |
| Meaningful Explanations | **23 / 23** topics contain substantive technical explanations (349–616 chars each — zero empty headings/placeholders) |
| Learning Objectives | **23 / 23** topics define 2–3 actionable objectives |
| Worked Dry-Run Examples | **23 / 23** topics include `dryRunExample` with input, intermediate steps, and output |
| Pseudocode & C++ Code | **23 / 23** topics contain both pseudocode and runnable C++ reference implementations |
| Time & Space Complexity | **23 / 23** topics specify `complexity.time` and `complexity.space` |
| Practice Problems & Interview App | **23 / 23** topics have >= 1 mapped bank problem (`44` total), `whenToUse`, `commonMistakes`, `edgeCases`, `conceptualChallenge`, and references |
| Difficulty vs Interview Relevance | **44 / 44** problems store two separate attributes: `difficulty` (`9 Easy`, `23 Medium`, `12 Hard`) and `interviewLevel` (`7 Foundational`, `16 Internship Interview`, `19 SDE-1 Interview`, `2 Advanced Interview`) |

#### Verified Curriculum & Problem-Bank Gaps (Honest Assessment)
1. **Condensed Topic Bundling in Specialized Modules**:
   - Module 15 (`dsa_advanced_range_queries`) bundles Fenwick Tree, Segment Tree, Lazy Propagation, Sparse Table, Bitwise Trie, and Mo's Algorithm into **1 topic unit** (`cppCode` implements `Fenwick`, leaving Segment Tree Lazy Propagation / Sparse Table / Mo's conceptual without full C++ code in `dsaCurriculum.js`) backed by **1 problem** (`pb_adv_1` Fenwick Tree).
   - Module 16 (`dsa_math_number_theory_geometry`) bundles Euclidean/Extended GCD, Prime Sieve, Modular Inverse, Combinatorics (`nCr`), and 2D Computational Geometry into **1 unit** backed by **1 problem** (`pb_math_1` Count Primes).
   - Several non-core units (`dsa_arrays_kadane_matrix_bsa`, `dsa_strings_kmp_z_trie`, `dsa_trees_core`, `dsa_graphs_dsu_bridges_scc`, `dsa_dp_2d_lcs_edit_grid_partition`, `dsa_dp_trees_graphs_bitmask`, `dsa_bit_manipulation`) have only **1 problem each** in `DSA_PROBLEM_BANK`.
2. **Placeholder `referenceSolutionCpp` Pointers (Fixed During Audit)**:
   - Initially **9 coding problems** lacked self-contained C++ reference implementations (including 6 explicit `'// See Module ...'` placeholders in `pb_sq_3`, `pb_graph_2`, `pb_graph_3`, `pb_dp_3`, `pb_bit_1`, `pb_adv_1`, and 1-line comments in `pb_hash_2`, `pb_rec_2`, `pb_greedy_1`). **Fixed**: replaced all 9 with complete C++ implementations (`0` placeholders remain).
3. **JS Sandbox Test Case Coverage Gap (Open Content Scope)**:
   - Out of **37 coding problems** in `DSA_PROBLEM_BANK`, **25** include executable `jsTestCases` while **12 coding problems** (`pb_ll_1`, `pb_ll_2`, `pb_tree_1`, `pb_tree_3`, `pb_heap_1`, `pb_heap_2`, `pb_greedy_1`, `pb_graph_2`, `pb_graph_3`, `pb_graph_5`, `pb_dp_5`, `pb_adv_1`) lack `jsTestCases` (mostly data-structure class/pointer designs such as ListNode/TreeNode/LRU/Heap/Fenwick). Submitting those 12 in JavaScript falls back to `TRANSPARENT_RUBRIC_AUDIT` rather than runtime test execution.
4. **Thin Non-Coding Conceptual Pool in `DSA_PROBLEM_BANK`**:
   - Only **7 of 44** problems (`pb_comp_2`, `pb_arr_4`, `pb_sort_3`, `pb_tree_2`, `pb_greedy_2`, `pb_graph_4`, `pb_dp_4`) are typed `conceptual` / `counterexample` / `debugging`. Eleven modules have zero standalone conceptual/debugging items inside `DSA_PROBLEM_BANK` (though `dsaCurriculum.js` stores a `conceptualChallenge` per topic for Revision).

### 2.2 CS Fundamentals & System Design Curricula

- **CS Fundamentals ([`server/data/csCurriculum.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/data/csCurriculum.js))**: **9 / 9** topic units across all **6 subjects** (`Operating Systems`, `DBMS`, `Computer Networks`, `Object-Oriented Programming`, `Programming Language Fundamentals`, `Software Engineering`) contain complete explanations (493–677 chars), diagrams/SQL/memory code examples, 2 interview practice prompts, and 1 graded `assessmentQuiz`.
  - *Gap Fixed During Audit*: `cs_os_virtual_memory_paging_fs` initially had `0` items in `CS_CHALLENGE_BANK` (`8/9` topics covered). Added `cs_chal_os_vm_1` (`TLB Misses, Thrashing & Why Belady Anomaly Skips LRU`) so all **9 / 9** CS topics unlock CS Daily Challenges.
- **System Design ([`server/data/systemDesignCurriculum.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/data/systemDesignCurriculum.js))**: **8 / 8** units include architecture diagrams and practice prompts; Units 6–8 provide `tenStepFramework`.
  - *Identified Content Compression Gap*: Units 6–8 compress **10 separate practical design problems** into 3 combined units (`sd_case_feed_ecommerce_streaming_ride_scheduler` packs News Feed, E-Commerce, Video Streaming, Ride-Hailing, and Job Scheduler into one 338-char explanation + one 10-step block rather than 10 separate deep-dives).

---

## 3. Question Quality & Weakness Audit

Inspected samples across all 7 requested categories:

- **Strong Examples Verified**:
  - *DSA & Conceptual*: `pb_comp_2` (Harmonic bound proof explaining why nested divisor loops are $\Theta(N \log N)$ rather than $O(N^2)$), `pb_arr_4` (two-pointer counterexample with negatives breaking monotonicity), `pb_graph_4` (3-node negative-edge DAG without cycles breaking Dijkstra), `pb_dp_4` (backward 0/1 Knapsack loop invariant debugging).
  - *CS Fundamentals*: `cs_chal_dbms_1` (spots BOTH `WHERE o.status = 'COMPLETED'` turning `LEFT JOIN` into `INNER JOIN` AND `COUNT(*)` miscounting `NULL` rows as 1), `cs_chal_os_2` (circular-wait deadlock trace in concurrent bank transfer), `cs_chal_lang_1` (`std::vector` capacity reallocation iterator invalidation).
  - *System Design*: Token Bucket Redis Lua race-condition question, hybrid fan-out celebrity write-amplification question, 4MB SHA-256 block delta sync.
  - *Resume & Revision (with notes)*: When `submittedResumeArchives` is linked, generates project-specific schema/bottleneck/50x-scale prompts naming exact archived project, stack, and bullet text; Revision Q2 integrates extracted keywords & snippet lines directly from parsed uploaded study notes.
- **Weak / Repetitive Patterns Observed**:
  1. **Cross-Company Applied Job Prep Templating ([`server/services/appliedJobPrepService.js`](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/services/appliedJobPrepService.js))**: Testing all 3 real DB applications (`Google Grad`, `Razorpay Saved`, `Google Intern`) showed `DSA & Coding` ("server latencies/requests sliding window"), `Practical Debugging` ("binary-search capacity allocator"), `Database & SQL`, `DBMS`, `OS`, `Networks`, `OOP`, and `Behavioral` emit **near-identical canonical prompts** across unrelated backend/grad/intern roles, differing primarily in company name, `isIntern`/`isFrontend`/`isAiMl` flags, and `primaryLang`.
  2. **Skill-Extraction Fallback Noise When JD Skills Missing**: Real application `app_1795456807626` (`Google Early Career`) had `requiredSkills: []`, causing Category #16 (`Job-Description Stack Specific`) to fall back to `"REST APIs"` alongside `"SQL"` rather than stating skills were undisclosed in the archived record.
  3. **Generic Stopword Tokens & Substring False Credits in Revision Grading (Fixed During Audit)**:
     - Testing a weak 10-word guess (`"Not completely sure, maybe unordered_map just hashes strings automatically."`) on `dsa_hashing` initially scored `21%` AND **falsely listed `"anti-hash"` and `"std::map..."` under `conceptsUnderstood` / `strongAreas`** because `lower.includes(tok)` matched `"hashes" -> "hash"` and `"unordered_map" -> "map"`.
     - **Fixed**: Upgraded `evaluateRevisionResponseText` to word-boundary token matching and filtered noisy keywords (`test`, `cases`, `using`, `based`) in `extractKeywordsFromNotes`; re-running the weak answer produced a **`2%`** score with empty strong concepts (`needs_extra_revision` `+2 days`).

---

## 4. Daily Challenge & Sandbox Verification

- **Strict Learned-Topic Gate & Composition**:
  - With zero progress, restricts to Module 1 intro (`limited_intro_scope`); with Module 1 + Arrays learned (`simDb2`), generates **1 Easy + 2 Medium + 1 Conceptual/Counterexample** (`{ easyCount: 1, mediumCount: 2, conceptualCount: 1 }`), excluding Graphs/DP cleanly.
  - Previously failed problems receive `+35` weight boost in `scoreCandidate` (`reappearedInRefresh: true` verified).
  - Completing/failing challenges never marks a topic `Mastered`; `challengeAttempts` persist to `database.json` and survive page reload (`solved` / `userAttemptsCount` retained).
- **Reproducible Defect Found & Fixed (Empty Daily Challenge on Mid-Curriculum Completion)**:
  - Initially, completing **only** a mid/late module directly (`dsa_hashing` in Chrome E2E `07_desktop_daily_challenges.png`, or `dsa_trees_core` in `audit_step2.mjs`) produced **`0/0 Solved Today`** (`0 eligible problems`) because `problemIsEligibleForScope` required every prerequisite ancestor to also be marked `Learned`.
  - **Fixed** in `dailyChallengeService.js`: eligible pool draws strictly from `effectiveScopeSet.has(p.topicKey)` (boosting prereq-complete matches by `+10`). Verified in Chrome (`fix_04_desktop_hashing_challenge.png`) and test #9: completing `dsa_hashing` alone unlocks `pb_hash_1` & `pb_hash_2` (`2` problems) without leaking Graphs/DP.
- **Code Execution Isolation & Language Limitations**:
  - **Timeout Guard**: Infinite loop `while(true){}` terminated cleanly at `120ms` (`Script execution timed out after 120ms`).
  - **Host-Realm Prototype Leak Caught & Fixed**: Initially, passing host-allocated `argsClone` arrays into `vm.runInNewContext` allowed `nums.constructor.constructor("return typeof process")()` on `pb_arr_1` to return **`"object"`** (exposing host Node `Function`/`process`). **Fixed** by using a single `vm.createContext(Object.create(null), { codeGeneration: { strings: false, wasm: false } })` realm with JSON-string serialization parsed inside the VM; re-testing returned `"Code generation from strings disallowed for this context"`.
  - **Supported Language Boundaries**: Only **JavaScript** coding solutions execute live automated test cases (`LOCAL_JS_SANDBOX`); **C++, Python, and Java** run through `TRANSPARENT_RUBRIC_AUDIT` and explicitly disclose that no local native compiler/interpreter executed the code. Note also `GET /api/prep/daily-challenge/solution/:problemId` does not enforce an attempt count server-side if the user explicitly clicks *"Reveal Optimal Solution (After Attempt)"*.

---

## 5. Revision Verification (Persistence & Restart Test)

Executed live workflow against `http://localhost:3000/` across an actual Express/Vite server restart (`task-1832` -> killed -> restarted `task-1929`):

1. **Pre-Restart Scheduling & Mastery Guard (`audit_revision_phase1.mjs`)**:
   - `PATCH /api/prep/topic/dsa_hashing/status` (`Learned`, `timezoneOffsetMinutes: -330`): scheduled `rev_1795764898690_9135` with `learnedLocalDate: "2026-11-27"` and `dueLocalDate: "2026-11-30"` (**exact +3 local calendar days**).
   - Immediate `PATCH` to `Mastered` returned **HTTP 400** (`"Cannot mark topic Mastered solely by reading study material..."`).
2. **Post-Restart Persistence, Note Upload & Failure Handling (`audit_revision_phase2.mjs`)**:
   - After server restart (`task-1929`), `GET /api/prep/revisions?timezoneOffsetMinutes=-330` still returned `rev_1795764898690_9135` (`dueLocalDate: "2026-11-30"`).
   - Valid text note `HashingCollisionsNotes.txt` uploaded cleanly (`extractionStatus: "PARSED"`) and generated Q2 `"Personal Notes Probe & Application"` referencing exact uploaded content (`splitmix64`, `unordered_map`).
   - Corrupt binary PDF `CorruptBinaryNotes.pdf` returned `extractionStatus: "FAILED"`, `"Could not extract readable text from file; note stored but excluded from question generation."`, and was strictly excluded from `session.usedPersonalNotes`.
3. **Revision Interview Report & Adaptive Interval**:
   - Submitting 3 weak responses finalized `session.finalReport`, flagged weak concepts, and created an adaptive `+2 days` reinforcement schedule (`dueLocalDate: "2026-11-29"`, `status: "needs_extra_revision"`).
   - *UI Visibility Defect Caught & Fixed*: `RevisionCenterPanel.jsx` displayed `NEEDS EXTRA PRACTICE: 1` KPI without any UI tab to open/start that bucket (`08_desktop_revision_center.png`); **fixed** by adding an interactive `Extra Practice` bucket tab and clickable KPI (`fix_05_desktop_revision_extra_tab.png`).

---

## 6. Applied Job Preparation Audit

Audited against Orbit's real database applications (`appsCount: 3`: Google University Grad, Razorpay Backend SDE-1, Google Intern) plus an in-memory archive-linked verification (`audit_applied_archive.mjs`):

- **Priority Ordering Verified**: Applications ranked `[180] Google (Stage: Interview, verified interviewDate: 2026-12-05, daysUntilInterview: 8)` > `[45] Razorpay (Saved, interviewDate: null)` > `[35] Google Intern (Interested, interviewDate: null)`.
- **No Unverified Process Fabrication**: Displays explicit disclaimer (`"Rounds are configurable templates; actual company interview stages vary by team/location and are never asserted unless verified."`) and keeps `interviewDate: Not set` when null.
- **Exact Submitted Archive vs `"Not recorded"` Verified**:
  - Without `submittedResumeArchiveId` (clean DB apps): workspace marks `resumeSourceStatus: "NOT_RECORDED"` and omits fabricated projects (`15/16` categories generated; UI badge `Submitted Resume: Not recorded`).
  - With frozen `submittedResumeArchives` linked (`audit_applied_archive.mjs` with `Tanooj_Google_SDE_Tailored.pdf`): generated **16/16 categories**, adding `Project-Based Questions` citing `"Distributed Rate Limiter Gateway"` (`C++, Redis, Lua` bullet) and `Resume-Based Questions` citing `"Software Engineering Intern at FinScale Labs"`.
- **Mock Interview Simulator**: Verified `startAppliedJobSimulation` strips `solutionOrApproach` (`questionExposedEarlySolution: false`) and `submitJobSimulationAnswer` evaluates multi-dimensionally (`technicalCorrectness`, `reasoning`, `clarity`, `completeness`) before revealing `referenceExplanation`.

---

## 7. Job Discovery Coverage Audit (All 25 Registered Adapters)

Telemetry inspected via `GET /api/opportunities/coverage` and `data/database.json` after live startup sync (`3,973` stored opportunities, `3,946` reported active via API, `3,973` with valid `https://` `actualApplicationUrl`, `3,951` updated `2026-11-27`, `27` detected expired/closed, `0` multi-source overlaps in current snapshot):

| # | Adapter ID | Source Name | Type | Integration Method | Operational Now | Auth Needed | Last Success (UTC) | Active Opps | Known Limitations |
| :-: | :--- | :--- | :--- | :--- | :---: | :---: | :--- | :---: | :--- |
| 1 | `src_greenhouse_cloudflare` | Cloudflare Greenhouse Board | `greenhouse` | Public JSON API (`OFFICIAL_API`) | Yes | No | `2026-11-27T06:49:18Z` | 506 | Occasional transient socket timeouts under burst load |
| 2 | `src_greenhouse_stripe` | Stripe Greenhouse Board | `greenhouse` | Public JSON API (`OFFICIAL_API`) | Yes | No | `2026-11-27T06:49:21Z` | 759 | High payload size (~760 jobs); relies on JD regex for batch/skills |
| 3 | `src_greenhouse_dropbox` | Dropbox Greenhouse Board | `greenhouse` | Public JSON API (`OFFICIAL_API`) | Yes | No | `2026-11-27T06:49:23Z` | 49 | Batch eligibility frequently undisclosed (`UNKNOWN`) |
| 4 | `src_greenhouse_elastic` | Elastic Greenhouse Board | `greenhouse` | Public JSON API (`OFFICIAL_API`) | Yes | No | `2026-11-27T06:49:23Z` | 373 | Mostly mid/senior global roles; filtered client/match-side |
| 5 | `src_greenhouse_groww` | Groww Greenhouse Board | `greenhouse` | Public JSON API (`OFFICIAL_API`) | Yes | No | `2026-11-27T06:45:32Z` | 9 | Low public board volume (9 roles) |
| 6 | `src_greenhouse_figma` | Figma Greenhouse Board | `greenhouse` | Public JSON API (`OFFICIAL_API`) | Yes | No | `2026-11-27T06:45:40Z` | 141 | Undisclosed INR/USD compensation on many postings |
| 7 | `src_greenhouse_vercel` | Vercel Greenhouse Board | `greenhouse` | Public JSON API (`OFFICIAL_API`) | Yes | No | `2026-11-27T06:45:41Z` | 86 | Remote/US-heavy; batch criteria mostly undisclosed |
| 8 | `src_greenhouse_discord` | Discord Greenhouse Board | `greenhouse` | Public JSON API (`OFFICIAL_API`) | Yes | No | `2026-11-27T06:45:42Z` | 30 | Location-specific US/hybrid postings |
| 9 | `src_greenhouse_databricks` | Databricks Greenhouse Board | `greenhouse` | Public JSON API (`OFFICIAL_API`) | Yes | No | `2026-11-27T06:45:43Z` | 870 | Large global board including non-SWE GTM roles |
| 10 | `src_greenhouse_anthropic` | Anthropic Greenhouse Board | `greenhouse` | Public JSON API (`OFFICIAL_API`) | Yes | No | `2026-11-27T06:45:46Z` | 634 | High senior/research concentration |
| 11 | `src_greenhouse_razorpay` | Razorpay Greenhouse Board (Migrated/Retired) | `greenhouse` | Public JSON API (`OFFICIAL_API`) | **No (404)** | No | `null` | 1 (cached prior/seed) | Board slug retired (`HTTP 404`); isolated with backoff (`6` failures) |
| 12 | `src_lever_meesho` | Meesho Lever Board | `lever` | Public JSON API (`OFFICIAL_API`) | Yes | No | `2026-11-27T06:45:50Z` | 59 | External ATS may migrate slugs without warning |
| 13 | `src_lever_cred` | CRED Lever Board | `lever` | Public JSON API (`OFFICIAL_API`) | Yes | No | `2026-11-27T06:45:54Z` | 10 | Small active role count; batch tags sparse |
| 14 | `src_lever_spotify` | Spotify Lever Board | `lever` | Public JSON API (`OFFICIAL_API`) | Yes | No | `2026-11-27T06:45:55Z` | 96 | Mix of product/business roles alongside SWE |
| 15 | `src_lever_postman` | Postman Lever Board (Migrated/Retired) | `lever` | Public JSON API (`OFFICIAL_API`) | **No (404)** | No | `null` | 0 | Board slug retired (`HTTP 404`); isolated with backoff (`6` failures) |
| 16 | `src_ashby_linear` | Linear Ashby Board | `ashby` | Public Posting API (`OFFICIAL_API`) | Yes | No | `2026-11-27T06:46:05Z` | 30 | Requires valid Ashby `organizationHostedJobsPageName` slug |
| 17 | `src_ashby_ramp` | Ramp Ashby Board | `ashby` | Public Posting API (`OFFICIAL_API`) | Yes | No | `2026-11-27T06:46:06Z` | 183 | Compensation fields depend on board disclosure settings |
| 18 | `src_ashby_posthog` | PostHog Ashby Board | `ashby` | Public Posting API (`OFFICIAL_API`) | Yes | No | `2026-11-27T06:46:07Z` | 9 | Niche remote startup hiring volume |
| 19 | `src_smart_bosch` | Bosch Group SmartRecruiters Board | `smartrecruiters` | Public Posting API (`OFFICIAL_API`) | Yes | No | `2026-11-27T06:46:08Z` | 32 | Multi-language postings; description fetched lazily or summary-only |
| 20 | `src_feed_remotive` | Remotive Software-Dev Public API | `remotive` | Public JSON Feed (`PUBLIC_FEED`) | Yes | No | `2026-11-27T06:46:08Z` | 15 | Feed-capped slice; external apply links may redirect through tracking |
| 21 | `src_feed_arbeitnow` | Arbeitnow Public Job Board API | `arbeitnow` | Public JSON Feed (`PUBLIC_FEED`) | Yes | No | `2026-11-27T06:46:09Z` | 48 | Heavy EU/remote startup bias |
| 22 | `src_google_careers` | Google Student & University Recruiting | `official` | Curated Official Portal (`OFFICIAL_PORTAL`) | Yes | No | `2026-11-27T06:46:10Z` | 2 | Portal search URL (`postedDate: null`); Google Careers has no open unauthenticated job JSON API |
| 23 | `src_amazon_jobs` | Amazon Student Programs | `official` | Curated Official Portal (`OFFICIAL_PORTAL`) | Yes | No | `2026-11-27T06:46:10Z` | 2 | Filtered `amazon.jobs` search link; deep-link requisition IDs rotate per cycle |
| 24 | `src_microsoft_careers` | Microsoft University Recruiting | `official` | Curated Official Portal (`OFFICIAL_PORTAL`) | Yes | No | `2026-11-27T06:46:10Z` | 1 | Official university portal entry; no open unauthenticated requisition feed |
| 25 | `src_tcs_nqt` | TCS National Qualifier Test (NQT) | `official` | Curated Official Portal (`OFFICIAL_PORTAL`) | Yes | No | `2026-11-27T06:46:10Z` | 1 | Official NextStep portal reference; test dates/drives update manually |

- **Direct Integrations vs Redirect-Only Sources**: Only the `OFFICIAL_API` (`greenhouse`, `lever`, `ashby`, `smartrecruiters`), `PUBLIC_FEED` (`remotive`, `arbeitnow`), and `OFFICIAL_PORTAL` entries above are auto-ingested. Auth/terms/anti-bot-gated portals (**Workday & iCIMS**, **LinkedIn Jobs**, **Indeed**, **Naukri & Foundit**, **Internshala**, and **Wellfound / Cutshort / Instahyre / HiringCafe**) are explicitly surfaced in `PLATFORM_COVERAGE_MATRIX` as **`REDIRECT ONLY (NO BYPASS)`** (`SEARCH_REDIRECT_ONLY`) with zero unauthorized scraping.

---

## 8. Actual Browser Verification (Desktop `1440x920` & Mobile `390x844`)

Inspected live rendered screenshots and DOM overflow telemetry across all 9 required surfaces:

- **Desktop (`1440x920`, `task-1980` & `task-2095`)**:
  - All 9 views (`Dashboard`, `Source Coverage`, `Applied Job Prep`, `DSA Planner`, `CS Fundamentals`, `System Design`, `Daily Challenges`, `Revision Center`, `Progress & Analytics`) rendered cleanly with `scrollWidth <= 1440` (`docOverflow: false`, `offending: []`), `consoleErrors: []`, `pageExceptions: []`, and `failedRequests: []`.
  - **Initial Loading Flash Observed**: Opening `Dashboard` or `SourceCoverageModal` immediately (`01`/`02` pre-wait screenshots) briefly displays `Candidate / 0 Verified Active` and `Loading source telemetry...` until initial API responses settle (particularly on synchronous ~4MB `database.json` load/write ticks), and `AppliedJobPrepPanel` initially showed blank space below cards during workspace `POST` (**fixed** by adding a loading indicator).
- **Mobile (`390x844`, Pre-Fix vs Post-Fix)**:
  - *Before Fix (`task-1980`, `10`–`15` screenshots)*: Fixed `w-64` desktop `<aside>` sidebar remained pinned open on mobile screens, expanding layout width to **`592px–600px`** and squeezing `<main>` into an unreadable ~130px strip while clipping modal headers (`14_mobile_dashboard.png`, `15_mobile_source_coverage.png`).
  - *After Fix (`task-2095`, `fix_01`–`fix_03` screenshots)*: Added responsive `hidden md:flex` drawer + `Header` hamburger toggle (`Open Navigation Menu`); re-testing verified **`innerWidth: 390, scrollWidth: 390, docOverflow: false`** across Dashboard, Applied Job Prep, System Design, Daily Challenges, and Revision Center with zero console/network errors.

---

## 9. Reproducible Defects & Prioritized Recommendations

### 9.1 Defects Fixed & Re-Tested During This Audit
1. **Host-Realm JS Prototype Leak in Challenge VM (`server/services/dailyChallengeService.js`)** — Passing host array references exposed host `Function` / `typeof process === 'object'`. *Fixed* via single `Object.create(null)` context with `codeGeneration: { strings: false, wasm: false }` and JSON-string boundary parsing.
2. **Broken Mobile Viewport Responsive Squeeze (`src/components/Sidebar.jsx`, `Header.jsx`, `App.jsx`)** — Pinned desktop sidebar squeezed mobile content to ~130px (`597px` layout width). *Fixed* via responsive slide-over drawer (`innerWidth: 390, docOverflow: false`).
3. **Empty `0/0` Daily Challenge on Mid-Curriculum Completion (`server/services/dailyChallengeService.js`)** — Learning `dsa_hashing` / `dsa_trees_core` directly without prior prerequisite toggles blocked all questions. *Fixed* so learned topics unlock their own bank items immediately while never leaking unlearned modules.
4. **False Positive Substring Crediting in Revision Evaluator (`server/services/revisionService.js`)** — Weak 10-word guesses received false `anti-hash` / `std::map` credits via substring matching. *Fixed* with word-boundary token matching and note stopword filtering.
5. **Missing `Extra Practice` UI Bucket Tab (`src/components/prep/RevisionCenterPanel.jsx`)** — Adaptive `+2d` reinforcement schedules counted in header KPI (`NEEDS EXTRA PRACTICE: 1`) had no dedicated tab. *Fixed*.
6. **6 `'// See Module ...'` C++ Reference Placeholders & Missing OS Virtual Memory Challenge (`server/data/dsaProblemBank.js`, `csCurriculum.js`)** — Replaced all 9 short/placeholder `referenceSolutionCpp` strings with self-contained C++ code and added `cs_chal_os_vm_1`.
7. **Raw Enum Label & Workspace Loading State (`src/components/prep/TrackPlannerPanel.jsx`, `AppliedJobPrepPanel.jsx`)** — Replaced `'Full SYSTEM_DESIGN Map'` with `'Full System Design Map'` and added workspace loading banner.

### 9.2 Open Gaps & Prioritized Next Recommendations (Not Rebuilt in This Pass)
1. **[High] Expand DSA Conceptual Bank & Module 15/16 Granularity**: Split Module 15 (Segment Tree + Lazy Prop, Sparse Table, Trie) and Module 16 into standalone topic units with runnable C++/JS problems, add `jsTestCases` to the 12 tree/list/graph/heap problems using serialization helpers, and add conceptual/debugging items per module beyond the current 7.
2. **[Medium] Split System Design Unit 8 Case Studies**: Expand `sd_case_feed_ecommerce_streaming_ride_scheduler` (currently 5 architectures merged into 1 record) into dedicated 10-step study records.
3. **[Medium] De-Duplicate Applied Job Prep Technical Prompts**: Vary `DSA & Coding`, `Debugging`, and `DBMS/OS` prompts dynamically by role seniority (`Intern` vs `Grad`), extracted company domain keywords, and required stack instead of serving identical core templates across companies.
4. **[Low] Retire Dead ATS Slugs & Debounce Synchronous DB Writes**: Replace/disable retired 404 boards (`src_greenhouse_razorpay`, `src_lever_postman`) or look up their current career portals, and batch/async-debounce ~4MB `data/database.json` disk flushes on read/view endpoints (`GET /api/prep/topic/:topicKey`) to improve UI latency.
