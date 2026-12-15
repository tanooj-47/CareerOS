# ORBIT — FINAL JUDGE0 FRONTEND ACCEPTANCE REPORT

**Date:** 2026-12-10  
**Environment:**
- Judge0 CE `1.13.1` (`http://localhost:2358`, 47 languages)
- Orbit Backend (`http://localhost:5000`, `/api/prep/judge/health` -> `HEALTHY`)
- Orbit Frontend (`http://localhost:3000`)
- Browser Evidence Screenshots:
  - Preserved DSA Planner verdict panel: `C:\Users\TANOOJ\.gemini\antigravity\brain\39f8bb2e-d608-4aa8-b464-8928187222ea\browser_sandbox\screenshots\step_39_shot_1_verdict_cpp17.png`
  - Temporary Judge0 outage (`JUDGE_UNAVAILABLE`) & recovery (`ACCEPTED`): `C:\Users\TANOOJ\.gemini\antigravity\brain\39f8bb2e-d608-4aa8-b464-8928187222ea\browser_evidence\b3a7d595-7306-4378-aa46-12306d264992\final_step_102.png`

---

## 1. Defects Resolved & Root Causes

| Defect | Root Cause | Files Changed | Fix Implemented |
|---|---|---|---|
| **Defect 1 — C++ `Run` Button** | `runCustomCode()` in `practiceService.js` always passed `testCases: []`, causing Judge0 to compile raw function-only code without `#include` headers or a `main()` driver (`undefined reference to main`). | `server/services/practiceService.js` | When `stdin` is empty and `problem.jsTestCases` is non-empty, `runCustomCode()` executes visible sample cases (`hiddenTestCases: []`) using the exact same function driver as `Submit`, while keeping custom `stdin` working when provided. |
| **Defect 2 — Daily Challenges Stale Progress** | `DailyChallengePanel.jsx` did not refresh challenge data in `onSubmissionSuccess` and fetched `/api/prep/daily-challenge` without `cache: 'no-store'`. | `src/components/prep/DailyChallengePanel.jsx` | Added `{ cache: 'no-store' }` to `loadChallenge` and invoked `loadChallenge(track, false, showOptionalPreview)` in `onSubmissionSuccess` as well as `onBack`. |
| **Defect 3 — DSA Planner Verdict Panel Disappears** | `TopicLearningPage.jsx` called `loadTopic()` on `onSubmissionSuccess`, setting `loading = true` and replacing `<CodingWorkspace />` with `"Loading structured learning workspace..."`, unmounting the editor and wiping `execResult`. | `src/components/prep/TopicLearningPage.jsx` | Added `loadTopic(silent = false)` and called `loadTopic(true)` on `onSubmissionSuccess` / `onBack` so topic progress updates silently without unmounting `CodingWorkspace`. |
| **Defect 4 — Hidden Test Summary Investigation** | `server/data/dsaProblemBank.js` defines `jsTestCases` only; **0 problems** in `dsaProblemBank.js` currently configure a `hiddenTestCases` array (`hiddenTotal: 0` is genuine, not a backend/UI bug). | *(No fabricated hidden tests added)* | Verified via `judge0_live_tests.js` and `judge0_mock_contract_tests.js` that when `hiddenTestCases` are present, hidden inputs/outputs stay server-side and `hiddenPassed`/`hiddenTotal` aggregates render in `CodingWorkspace`. |
| **Defect 5 — Temporary Judge0 Outage & Recovery** | Verified live by stopping `judge0-server-1` (`docker stop judge0-server-1`), submitting in browser, then restarting `judge0-server-1` (`docker start judge0-server-1`) and retrying. | *(Verified existing implementation)* | Returned `JUDGE_UNAVAILABLE`, retained Monaco editor code, stopped loading spinner cleanly, left Daily Challenge `Recent Challenge Attempts` unchanged, and recovered to `ACCEPTED` on retry. |
| **Defect 6 — Daily Challenge Original Problem Source Links** | `DailyChallengePanel.jsx` had no external source badge/link, and `CodingWorkspace.jsx` only handled `problem.leetcodeUrl` with no fallback message. | `src/utils/problemSource.js`, `src/components/prep/CodingWorkspace.jsx`, `src/components/prep/DailyChallengePanel.jsx`, `src/components/prep/TopicLearningPage.jsx` | Created shared `getProblemSourceInfo()` (HTTP/HTTPS protocol validation, platform inference, no fabricated URLs) and rendered consistent platform badges, `"Open Original Problem"` (`target="_blank" rel="noopener noreferrer"`), and `"Original problem link unavailable"` fallback. |

---

## 2. Regression Test Matrix (Post-Fix)

| # | Test Case | Status | Evidence |
|---|---|---|---|
| 1 | C++17 `Run` on function-based problem (`pb_comp_1`) | **PASS** | `200 ACCEPTED`, 3/3 visible cases passed (`Case 1: PASS`, `Case 2: PASS`, `Case 3: PASS`; no `undefined reference to main`). |
| 2 | C++17 `Submit` on same problem (`pb_comp_1`) | **PASS** | `200 ACCEPTED`, 3/3 cases passed, `3 ms • 3208 KB`. |
| 3 | C++20 `Run` and `Submit` (`pb_comp_1`) | **PASS** | `Run`: `ACCEPTED` (3/3, `3 ms • 3180 KB`); `Submit`: `ACCEPTED` (3/3, `4 ms • 3332 KB`). |
| 4 | Python 3 `Run` and `Submit` (`pb_comp_1`) | **PASS** | `Run`: `ACCEPTED` (3/3, `42 ms • 9016 KB`); `Submit`: `ACCEPTED` (3/3, `31 ms • 9044 KB`). |
| 5 | Java `Run` and `Submit` (`pb_comp_1`) | **PASS** | `Run`: `ACCEPTED` (3/3, `82 ms • 35496 KB`); `Submit`: `ACCEPTED` (3/3, `63 ms • 35496 KB`). |
| 6 | Daily Challenge accepted submission & immediate progress refresh | **PASS** | Unsolved Challenge #4 progressed from `3/4 Solved Today` -> `4/4 Solved Today` and `✓ Verified Solved` immediately upon clicking `Back` without clicking `Refresh Scope`. |
| 7 | Daily Challenge failed submission (`pb_comp_4` & #4) | **PASS** | `WRONG_ANSWER` (`0/2`, `pb_comp_4`) and incorrect conceptual answer (`#4`, `Needs Improvement (25% alignment)`) did not mark challenge complete. |
| 8 | DSA Planner `ACCEPTED` submission with verdict panel preserved | **PASS** | `loadingWipeCount: 0`; `"Solved"` badge appeared while the bottom-right verdict console remained visible. |
| 9 | Hidden test aggregate display | **NOT TESTED (UI)** | `dsaProblemBank.js` has `0` `hiddenTestCases` configured on existing bank problems (verified in backend `judge0_live_tests.js` and `judge0_mock_contract_tests.js`). |
| 10 | Temporary Judge0 outage and recovery | **PASS** | Outage: toolbar showed `Judge0 unreachable (UNREACHABLE)`, Submit returned `JUDGE_UNAVAILABLE`, editor code retained, spinner stopped, Daily Challenge attempts not incremented. Recovery: retry Submit returned `ACCEPTED` (`2/2`, `5 ms • 3268 KB`). |
| 11 | Editor contents & language selection persistence | **PASS** | Retained code across failed submissions, outage, and language switching. |
| 12 | Daily Challenge & DSA Planner original problem source links | **PASS** | `pb_comp_1` & Daily Challenges displayed `Orbit Problem Bank` + `Original problem link unavailable` + clarifying Judge0 note; `lc_complexity_a1` displayed `LeetCode` + `Open Original Problem` (`target="_blank"`). |
| 13 | Browser console & network health | **PASS** | `0` failed HTTP requests (`50` checked), `0` CORS errors, `0` JS exceptions in CodingWorkspace. |
| 14 | Full automated test suite (`npm test`) & production build (`npm run build`) | **PASS** | All 9 suites in `npm test` exited `0`; `npm run build` exited `0` (`1622` modules transformed, built in `7.05s`). |

---

## 3. Remaining Limitations

1. **No `hiddenTestCases` in `dsaProblemBank.js`**: Current bank problems define visible `jsTestCases` only (`hiddenTotal: 0`), so the `"Hidden Tests: X/Y passed"` aggregate banner is only exercised when problems define `hiddenTestCases`.
2. **Health Badge Refresh on Recovery**: The CodingWorkspace toolbar status badge checks `/api/prep/judge/health` on mount/reload, so after a live Judge0 recovery without reloading, the verdict succeeds (`ACCEPTED`) while the toolbar badge stays `UNREACHABLE` until reload.
3. **CodingWorkspace `Submissions` Tab on Outage**: While Daily Challenges `Recent Challenge Attempts` and `challengeAttempts` do not count `JUDGE_UNAVAILABLE`, `practiceService.js` still appends a `JUDGE_UNAVAILABLE` entry to `codeSubmissions` history.
