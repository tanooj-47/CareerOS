# CAREEROS — CUSTOM JOB DESCRIPTION-BASED INTERVIEW PREPARATION REPORT

**Date:** 2026-12-16  
**Project:** `C:\Users\TANOOJ\OneDrive\Desktop\new_paing`  
**GitHub:** `https://github.com/tanooj-47/CareerOS` (`main`)  
**Production Frontend:** `https://newpaing.vercel.app`  
**Production Backend:** `https://careeros-backend-miwc.onrender.com`  

---

## 1. Architecture Changes & Reused Services

- **Shared Question & Simulation Engine (`server/services/appliedJobPrepService.js`):**
  - Extracted `generateQuestionsForJobContext()` from `buildOrGetAppliedJobWorkspace()` so both **Option A: Applied Job Prep** (`APPLICATION`) and **Option B: Custom JD Prep** (`CUSTOM_JD`) use the exact same role-archetype, domain-signal, and skill-grounded question generation engine without code duplication.
  - Extended `startAppliedJobSimulation()` and `submitJobSimulationAnswer()` to support `mode: 'custom_jd'` with `customSessionId`, preserving deterministic rubric evaluation, turn feedback, and weakness-to-revision bridging.
- **Custom JD Prep Service (`server/services/customJdPrepService.js`):**
  - Reuses `parseCustomJobDescription()` and `extractDeepJobAnalysis()` from `server/services/resumeTailoringService.js` and `extractCategorizedSkills()` from `server/services/resumeService.js`.
  - Reuses `DSA_PROBLEM_BANK`, `CS_CURRICULUM_TOPICS`, `SYSTEM_DESIGN_CURRICULUM_TOPICS`, and `COMPANY_SEED_DIRECTORY` to generate:
    - **JD Analysis** (explicit requirements vs. inferred preparation topics, required vs. preferred skills, languages, frameworks/tools, databases, experience, education, responsibilities, candidate skill gaps, editable notes).
    - **Technical Interview Questions** (filterable by category/difficulty, hints, answer frameworks, concepts to mention, follow-ups, progress status & personal notes).
    - **DSA Preparation** (8 real problems from `DSA_PROBLEM_BANK` with live practice status and jump to DSA Planner).
    - **Core CS Preparation** (prioritized topics from `CS_CURRICULUM_TOPICS`).
    - **System Design Preparation** (seniority-calibrated; internship roles focus on API/DB/caching fundamentals without forcing distributed-systems trivia unless in JD).
    - **Company Preparation** (distinguishes verified CareerOS directory info vs. general role-based prep; explicitly discloses when company metadata is unavailable and never invents rounds or claims leaked questions).
    - **HR & Behavioral Preparation** (role-contextualized questions + STAR/answer frameworks encouraging genuine experience).
    - **Personalized Roadmap** (`7`, `14`, or `30` days, switchable, day completion checkboxes, editable notes).
    - **Mock Interview** (reuses `interviewSimulations` with `mode: 'custom_jd'`).
  - Enforces input validation (company 2–120 chars, role 2–150 chars, JD 40–25,000 chars) and SHA-256 JD hash deduplication, and never creates an application record.

---

## 2. Database Schema & Persistence Changes

- **Migration (`server/db/migrations/002_custom_prep_sessions.sql`):**
  - Added `custom_prep_sessions (id, user_id, company_name, job_role, job_description, jd_hash, session_data, created_at, updated_at)` with user and hash indexes, `ON DELETE CASCADE` to `users(id)`.
- **User Scoping & Postgres Sync (`server/db.js`, `server/db/postgresSync.js`, `server/services/authService.js`):**
  - Registered `customPrepSessions` in `USER_SCOPED_KEYS`, `ensureUserWorkspace()`, `migrateDatabaseSchema()`, `hydrateDatabaseFromPostgres()`, and transactional upsert + delete sync in `syncDatabaseToPostgres()`.

---

## 3. API Endpoints Introduced / Modified

- `GET /api/prep/custom-jd` — List authenticated user's saved Custom JD sessions & custom mock simulations.
- `POST /api/prep/custom-jd` — Validate, deduplicate (or create), and persist a new Custom JD preparation workspace (`sourceType: 'CUSTOM_JD'`, `applicationId: null`).
- `GET /api/prep/custom-jd/:sessionId` — Retrieve a single owned Custom JD session (`404` if not owned).
- `PATCH /api/prep/custom-jd/:sessionId` — Update editable JD analysis notes, question status/notes, roadmap duration (`7`/`14`/`30`), or roadmap day completion/notes.
- `DELETE /api/prep/custom-jd/:sessionId` — Delete an owned Custom JD session (`404` if not owned).
- `POST /api/prep/custom-jd/:sessionId/simulation/start` — Start a role-specific Mock Interview for a Custom JD session.
- `POST /api/prep/custom-jd/simulation/:simId/answer` — Submit and evaluate a Mock Interview answer.

---

## 4. Frontend Changes

- **`src/pages/InterviewPrep.jsx`:**
  - Added **Custom JD Prep** tab alongside **Applied Job Prep**.
  - Added a two-entry-point switcher (**Option A: Prepare for Applied Jobs** vs **Option B: Prepare Using Custom JD**) on the Interview Preparation landing view.
- **`src/components/prep/CustomJdPrepPanel.jsx`:**
  - Built Custom JD History sidebar (search/filter, progress bar, open/continue, delete), Custom JD creation form (character count, validation, loading state, duplicate prevention, safe JSON error handling), and 10-tab Preparation Workspace.

---

## 5. Automated Test & Build Results (After Final Code Edit)

| Suite / Check | Result | Details |
|---|---|---|
| `node tests/custom_jd_prep_tests.js` | **PASS** | Input validation (missing company/role/short/long JD), generation without creating application record, SHA-256 deduplication, roadmap/question persistence, mock interview start & answer, multi-user isolation (`404`/`400` across User B), Applied Job Prep functional, owner deletion. |
| `node tests/final_security_gate_tests.js` | **PASS (`8/8`)** | Cross-user isolation, CSRF `403`, expired/logged-out `401`, demo sync `403`, prod DB fail-fast. |
| `npm run build` | **PASS** | `1627` modules built cleanly. |
| `git diff --check` | **PASS** | `0` whitespace errors. |

---

## 6. Deployment & Production Browser Verification

- **Frontend (`https://newpaing.vercel.app`):** Deployed to Vercel Production.
- **Production Browser Verification (`37061539-3199-4612-90a0-bc02264c608d`):**
  - Verified Demo Login (`HTTP 200`), Interview Preparation navigation, both **Option A: Prepare for Applied Jobs** and **Option B: Prepare Using Custom JD** entry cards, and form input/validation (`Amazon` / `Software Development Engineer Intern` / `237 / 25,000 chars`).
  - **Blocked on backend redeploy:** `POST https://careeros-backend-miwc.onrender.com/api/prep/custom-jd` returned `HTTP 404` (`Cannot POST /api/prep/custom-jd`) because Render Free has not yet redeployed the newly pushed backend commit.
  - Added `safeReadJson()` in `CustomJdPrepPanel.jsx` so non-JSON `404`/`502` backend responses display a clear message instead of a JSON parse error.

### Remaining Action
- Trigger **Manual Deploy → Deploy latest commit** on Render (`careeros-backend`) so the new `/api/prep/custom-jd` routes and `002_custom_prep_sessions.sql` migration become live on `https://careeros-backend-miwc.onrender.com`.
