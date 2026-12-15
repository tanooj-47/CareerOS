# ORBIT — Learning Experience, Topic-Wise Practice & Daily Challenge Upgrade Report

## 1. Executive Summary

Orbit's Interview Preparation & Learning System has been upgraded from a curriculum checklist and inline textarea into a complete, structured learning and practice environment across all three tracks (**DSA**, **CS Fundamentals**, and **System Design**), while preserving all existing topic keys, database records, and core Orbit features.

---

## 2. Implemented Capabilities

### A. 13-Section Topic-Wise Learning Workspace (`TopicLearningPage.jsx` + `practiceService.js`)
- Accessible from **DSA Planner**, **CS Fundamentals**, and **System Design** via **"Open Full Learning Workspace"** or **"Learn Topic"** in the Curriculum Map.
- Renders 13 collapsible structured sections per topic:
  1. Topic Overview & Why It Matters
  2. Learning Objectives
  3. Prerequisites & Readiness
  4. Core Terminology & Mental Models
  5. Deep Concept Explanation
  6. Curated Learning Resources (`server/data/topicResources.js`)
  7. Worked Example / Architecture / Code Trace
  8. Time, Space & Trade-off Analysis
  9. Common Mistakes & Edge Cases
  10. Real-World & Interview Relevance
  11. Progressive Practice Ladder (Stages A–D / CS Exercises / SD Exercises)
  12. Active Recall & Revision Prompts
  13. Mastery Evidence & Next Step
- Preserves the existing rule that viewing a topic promotes `Not Started` -> `In Progress` only, and **"Mark Learned (+3d Revision)"** schedules the first spaced revision exactly `+3` calendar days later.

### B. Curated Learning Resources (`server/data/topicResources.js`)
- Every topic across all **32 DSA topics**, **9 CS Fundamentals topics**, and **8 System Design topics** has verified external resources with `url`, `title`, `type` (`article`, `book`, `interactive`, `docs`, `video`), `level` (`Beginner`, `Intermediate`, `Advanced`), and `description`.

### C. Progressive LeetCode Problem Catalog (`server/data/leetcodeProblemCatalog.js`)
- All **32 DSA topics** have problems across **Stages A (Foundational), B (Pattern Recognition), C (Logic Building), and D (Interview-Level)** with real verified LeetCode problem slugs (`https://leetcode.com/problems/{slug}/`), `whyThisTopic`, `skillDeveloped`, complexity targets, hints, and C++17/Python starter templates.

### D. LeetCode-Style Coding Workspace with Monaco Editor (`CodingWorkspace.jsx`)
- Split-panel layout using `@monaco-editor/react` (`vs-dark` theme).
- **C++17** set as the primary default language alongside **JavaScript**, **Python 3**, and **Java**.
- Includes custom **Stdin** toggle, **Run** (`POST /api/prep/problem/:problemId/run`), **Submit** (`POST /api/prep/problem/:problemId/submit`), **Open on LeetCode** link, and **Submission History** tab.
- Integrated into both `TopicLearningPage.jsx` and `DailyChallengePanel.jsx` (**"Open in Monaco Workspace"**).

### E. Honest Isolated Code Execution (`server/services/judgeService.js`)
- **JavaScript**: Executed inside Node.js's isolated `vm` context (`codeGeneration: { strings: false, wasm: false }`) with timeout enforcement, zero filesystem/network access, and structured test-case validation (`ACCEPTED`, `WRONG_ANSWER`, `COMPILE_ERROR`, `RUNTIME_ERROR`, `TLE`).
- **C++17 / Python 3 / Java**: Routed through `Judge0HttpJudge` when `JUDGE0_URL` (and optional `JUDGE0_API_KEY`) is configured in the environment. When `JUDGE0_URL` is not configured or unreachable, the engine returns an honest `JUDGE_UNAVAILABLE` (`Execution Engine Unavailable`) verdict and never fakes compilation or execution.

### F. 5-Level Progressive Hint & Solution System (`practiceService.js` + `CodingWorkspace.jsx`)
- `GET /api/prep/problem/:problemId/hint/:level` serves levels 1–5:
  - **L1**: Conceptual Nudge
  - **L2**: Pattern & Data Structure Hint
  - **L3**: Step-by-Step Approach
  - **L4**: Key Invariant & Pseudocode
  - **L5**: Complete Solution & Complexity Analysis (explicitly requested; never auto-revealed)
- All hint and solution reveal events are logged in `db.hintEvents` and factored into mastery calculation.

### G. CS Fundamentals & System Design Progressive Practice (`CsTopicPractice.jsx`, `SdExerciseWorkspace.jsx`)
- **CS Fundamentals (`server/data/csExerciseCatalog.js`)**: Progressive exercises across all 9 CS topics covering 6 formats (`mcq`, `predict_output`, `find_bug`, `explain_why`, `scenario`, `compare_trace`) evaluated via `evaluateEvidenceRubric`.
- **System Design (`server/data/sdExerciseCatalog.js`)**: Staged exercises (Stages A–D) across all 8 SD topics evaluated against architectural rubric criteria with hints and model answers.

### H. 7-State Evidence-Based Mastery Tracking (`server/services/learningEngineService.js`)
- Added `MASTERY_STATES`: `Not Started`, `Learning`, `Practising`, `Needs Revision`, `Developing`, `Proficient`, `Strong`.
- `computeTopicMastery(db, topicKey)` computes mastery strictly from recorded evidence (`codeSubmissions`, `csExerciseAttempts`, `sdExerciseSubmissions`, `challengeAttempts`, `hintEvents`, `revisionSchedules`) rather than button clicks.

### I. Daily Challenge Rework (`server/services/dailyChallengeService.js`)
- Logs assigned problems in `db.dailyChallengeHistory` to avoid repeating recent problems across days.
- Prioritizes weak/due topics and failed attempts while preserving the strict `1 Easy + 2 Medium + 1 Conceptual` rule and learned-topic gating.

---

## 3. Verification Results

- **Automated Tests (`npm test`)**: All 6 test suites verified (`run_tests.js` 12/12, `job_discovery_tests.js` 21/21, `e2e_workflow_test.js` 8/8, `resume_intelligence_tests.js` 8/8, `prep_learning_tests.js` 12/12, `learning_experience_tests.js` 8/8 — **69/69 passed**).
- **Production Build (`npm run build`)**: Vite build succeeded cleanly (`1619` modules transformed).
- **Browser Validation (`http://localhost:3000`)**:
  - Verified Module 2 `TopicLearningPage` renders all 13 sections, Section 6 curated resources, Section 8 complexity analysis, and Section 11 Stages A–D ladder with zero console errors.
  - Verified `CodingWorkspace` for *Two Sum* (`Open on LeetCode`, Monaco Editor with C++17, `Hint L1` reveal, and honest `Execution Engine Unavailable` verdict on C++17 submit).
  - Verified CS Fundamentals `TopicLearningPage` and interactive `CsTopicPractice` MCQ/explanation tabs.

---

## 4. Judge0 Setup Note (For Local C++/Python/Java Execution)

To enable isolated execution for **C++17**, **Python 3**, and **Java** in `CodingWorkspace`:
1. Run a local Judge0 CE instance (e.g., via Docker on port `2358`).
2. Set `JUDGE0_URL=http://localhost:2358` (and `JUDGE0_API_KEY` if required) before starting the Orbit backend (`npm run dev`).
3. JavaScript execution works out of the box with zero external setup via Orbit's isolated Node `vm` sandbox.
