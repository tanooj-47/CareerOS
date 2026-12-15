# ORBIT — Phase 2: Internship Coverage Expansion + Real Coding Judge Report

**Report Timestamp:** `2026-12-06T04:56:00+05:30` (`2026-12-05T23:26:00Z`)  
**Workspace:** `C:\Users\TANOOJ\OneDrive\Desktop\new_paing`

---

## 1. Before-and-After Distinct Company & Internship Counts

All "After" counts were queried directly from `data/database.json` at **`2026-12-05T23:21:59.680Z`** following the live ATS discovery & sync run (`sync_1796512782620`, `2026-12-05T23:19:42.619Z` to `2026-12-05T23:20:20.349Z`).

| Metric | Before (Phase 1) | After (Phase 2) | Delta |
|---|---:|---:|---:|
| **Discovered Distinct Companies** | 158 | **787** | +629 |
| **Validated Career Pages** | 51 | **622** | +571 |
| **ATS-Mapped Companies** | 34 | **193** | +159 |
| **Companies Publishing Active Internships** | 23 | **36** | +13 |
| **Active Internship Listings** | 79 | **94** | +15 |
| **Total DB Opportunities (incl. expired)** | 4,554 | **5,597** | +1,043 |
| **Unique Active Opportunities** | 4,045 | **5,078** | +1,033 |
| **Profile-Eligible Internships (2027 BTech CSE)** | 26 | **30** | +4 |
| **Unknown-Eligibility Internships** | 30 | **41** | +11 |
| **Ineligible Internships** | 23 | **23** | 0 |

### Company Size Distribution (`2026-12-05T23:20:20.349Z`)
| Company Size | Companies | Active Listings |
|---|---:|---:|
| Early-stage startup | 78 | 157 |
| Small company | 201 | 145 |
| Medium-sized company | 185 | 1,130 |
| Large company | 112 | 1,144 |
| Enterprise | 43 | 835 |
| Unknown size (not fabricated) | 168 | 1,667 |

---

## 2. New Companies Discovered & Internship Source Coverage

- **New Companies Discovered:** Added `server/data/expandedCompanies.js` (`648` total entries across `BASE_SEED_DIRECTORY` + `EXPANDED_COMPANIES`) covering Indian fintech, SaaS, AI/ML startups, cybersecurity, EdTech, healthcare tech, logistics, small software firms, IT services, and global remote startups. Combined with Arbeitnow & Remotive feeds, `db.discoveredCompanies` reached **787 distinct employers**.
- **Live Board Validation (`maxProbes: 80`):** Validated **23** new live ATS boards (`boardsValidated: 23`), polled **38** live sources, and ingested **5,302** listings (`1,043` new, `4,259` updated, `15` expired marked).

### Internship Source-by-Source Coverage (`2026-12-05T23:21:59.680Z`)
| Source / Platform | Integration Mode | Active Internships | Active Jobs | Notes |
|---|---|---:|---:|---|
| **Greenhouse** | Official Public API | 53 | 4,060+ | Primary live internship & engineering supply |
| **Arbeitnow** | Permitted Public JSON Feed (3 pages) | 24 | 200+ | Expanded to 3 pages; supplies SMB/startup internships & Werkstudent roles |
| **Ashby** | Official Public Posting API | 7 | 400+ | Modern AI/SaaS startups (Atlan, LangChain, Modal, PostHog, etc.) |
| **Lever** | Official Public API (Global + EU) | 5 | 170+ | Supports `api.lever.co` & `api.eu.lever.co` |
| **Official Enterprise Portals** | Permitted Portal Links | 3 | 3 | Google, Microsoft, Amazon, TCS NQT |
| **SmartRecruiters** | Official Public API | 2 | 33 | Fixed Bosch Group senior consultant misclassification (3 -> 2) |
| **Remotive** | Permitted Public JSON Feed (`software-dev`, `data`) | 0 | 20+ | Supplies remote full-time roles; currently 0 intern-tagged listings |
| **Workable / Recruitee / Breezy / Pinpoint / Rippling** | Official Public API Adapters | 0 | 0 | Adapters implemented & unit-tested; no active boards mapped in current 38 polled sources |
| **Workday** | Config-Required (`tenant`/`site`/`wdHost`) | 0 | 0 | Requires per-employer tenant/site configuration |
| **Internshala / Unstop / Wellfound / Cutshort / Naukri / Hirist / AICTE / NCS / LinkedIn / Indeed** | `SEARCH_REDIRECT_ONLY` (External Search) | N/A | N/A | Login/anti-bot-gated; surfaced as honest External Search links, never scraped or fake-ingested |

### Source Failures (Observed Honestly)
- `src_greenhouse_razorpay`: HTTP 404 (Migrated/Retired board)
- `src_lever_postman`: HTTP 404 (Migrated/Retired board)
- **10** unverified/retired candidate boards during live discovery probing (`failedOrInaccessibleSources: 10`), cleanly isolated in `FAILED_SOURCE_DETECTION` without interrupting other sources.

---

## 3. Eligibility Classification & Internship Dashboard Improvements
- **Misclassification Fix (`BaseJobSourceAdapter.js`):** Guarded `classifyType` so explicit `Senior` / `Sr.` / `Principal` / `Director` / `Architect` titles without an intern keyword are never misclassified as internships via secondary commitment fields (eliminating Bosch Group's false-positive internship).
- **Seniority & Batch Extraction Fix (`recommendationService.js`):**
  - `detectExplicitTitleSeniority` no longer flags internships containing project descriptors like `"Project Lead"` (`Business Operations Intern – New HQ Project Lead`) as senior `Manager/Lead` roles.
  - Updated `batchRegex` to capture `"2027 Summer Internship"` (year-before-cohort) in addition to `"Summer 2027"` / `"Class of 2027"`.
  - Preserved strict `ELIGIBLE` / `INELIGIBLE` / `UNKNOWN` separation without discarding undisclosed-batch internships.
- **DB-Backed Internship Dashboard (`GET /api/internships/stats` + `src/pages/Internships.jsx`):**
  - Displays live database-backed counts for Internship Employers (`36`), Active Internships (`94`), New (7 Days), Remote Internships (`21`), Paid Disclosed, With Deadlines (`2`), Eligible (`30`), Unknown Eligibility (`41`), Source Distribution, and Company Size Breakdown.

---

## 4. Coding Judge Architecture, Real C++17 Execution & Security
- **Provider Abstraction (`server/services/judgeService.js`):**
  1. **`LocalJsVmJudge`**: Node `vm` sandbox (`codeGeneration: { strings: false, wasm: false }`, timeout enforced, zero fs/network access) for JavaScript.
  2. **`Judge0HttpJudge` (`JUDGE0_URL`)**: Full async Judge0 submission creation (`POST /submissions?base64_encoded=false&wait=false`) + polling loop (`GET /submissions/{token}`) supporting **C++17** (`54`), **C++20** (`105`), **Python 3** (`71`), **Java** (`62`), and **JavaScript** (`63`) with `cpu_time_limit`, `wall_time_limit`, `memory_limit`, and `memoryKb` reporting.
  3. **`LocalSubprocessJudge` (`ORBIT_ENABLE_LOCAL_COMPILER=true`)**: Explicit opt-in isolated OS subprocess runner (`child_process.spawn` in `os.tmpdir()`, stripped `PATH`-only env, wall-clock timeout, 64 KB output cap, cleaned up in `finally`) supporting **C++17** (`g++ -std=c++1z`), **C++20** (`g++ -std=c++2a`), and **Python 3**.
  4. **Honest Fallback**: If neither `JUDGE0_URL` nor `ORBIT_ENABLE_LOCAL_COMPILER=true` is configured, returns `JUDGE_UNAVAILABLE` — never fakes compilation or execution.
- **Security & Hidden Test Isolation:**
  - Rate limiting (`25` submissions / 60s sliding window) and `64 KB` payload limits on code and stdin.
  - `practiceService.js` strips `hiddenTestCases` from `GET /api/prep/problem/:problemId` (exposing only `hiddenTestCaseCount`) and `runLocalJsJudge` evaluates hidden cases without returning hidden inputs or expected outputs in `caseResults`.
- **Real C++17 & Python Execution Test Results (`tests/phase2_internship_and_judge_tests.js`):**
  - **C++17 (`g++ -std=c++1z`)**: Verified `ACCEPTED` (real vector/stdin sum -> `42`), `WRONG_ANSWER`, `COMPILE_ERROR`, `RUNTIME_ERROR` (exit code 2), and `TLE` (infinite loop killed cleanly).
  - **Python 3 (`python 3.14.7`)**: Verified `ACCEPTED` and `WRONG_ANSWER`.
  - **Judge0 HTTP Contract**: Verified async token creation + multi-poll (`Processing` -> `Accepted`, `memoryKb: 3200`) against a local HTTP Judge0 mock server.
- **Configuration Documented:** Added `.env.example` with `JUDGE0_URL`, `JUDGE0_API_KEY`, `JUDGE0_AUTH_HEADER`, and `ORBIT_ENABLE_LOCAL_COMPILER`.

---

## 5. Verification Results (Tests, Build, Browser)
- **`npm test`** (all 8 suites): **84 passed, 0 failed**
  - `run_tests.js`: 12/12
  - `job_discovery_tests.js`: 21/21
  - `e2e_workflow_test.js`: 8/8
  - `resume_intelligence_tests.js`: 8/8
  - `prep_learning_tests.js`: 12/12
  - `learning_experience_tests.js`: 8/8
  - `daily_challenge_and_discovery_tests.js`: 7/7
  - `phase2_internship_and_judge_tests.js`: 8/8
- **`npm run build`**: Vite production build succeeded (`1621` modules transformed).
- **Browser Validation (`http://localhost:3000`):** Verified `Internships & Campus Cycles` (DB-backed dashboard + filters), `Companies` (`787 Employers`, `Early-stage startup` filter), and `Daily Challenges -> CodingWorkspace` (Monaco Editor, C++17, 5-level Assistance, Run/Submit) with **zero console errors**.

---

## 6. Security Limitations & Honest Remaining Work
- **Why `36` internship employers instead of `150`:** Many of the 787 discovered employers either do not currently have open internship requisitions on public JSON boards, or host internships on auth/anti-bot-gated portals (Internshala, Unstop, Wellfound, Cutshort, AICTE, Naukri) that Orbit respects as External Search links. Additionally, `113` of the `193` ATS-mapped boards remain queued for subsequent incremental `validateBoards` passes.
- **Public Judge0 CE (`ce.judge0.com`):** Returned HTTP 502 on unauthenticated `/submissions` during testing, and `LocalSubprocessJudge` requires `ORBIT_ENABLE_LOCAL_COMPILER=true` (OS subprocess isolation, not container-level cgroups). For production multi-tenant container sandboxing of C++/Python/Java, configure `JUDGE0_URL` to a self-hosted Judge0 CE Docker stack or authenticated Judge0 API key.
