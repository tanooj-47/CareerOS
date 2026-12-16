# CAREEROS — COMPLETE PRODUCTION ACCEPTANCE REPORT

**Date / Time:** 2026-12-15 / 2026-12-16 IST  
**Production Frontend:** `https://newpaing.vercel.app` (Vercel Hobby, deployment `dpl_3b95w8JLgPLdUACBKtu4roSsDKjX`)  
**Production Backend:** `https://careeros-backend-miwc.onrender.com` (Render Free Web Service)  
**GitHub Repository:** `https://github.com/tanooj-47/CareerOS` (`main`, latest code commit `fe4d401df1c01616867947d7b31a9415c8f643c2`)  
**Database:** Neon PostgreSQL 17.12 (`falling-sky-50253543`, `neondb`, HostelFlow untouched)  
**Browser & Viewports:** Chromium WebView (`1440x900` Desktop, `390x844` Mobile) via Demo Account (`usr_demo`)

---

## 1. Module-by-Module Acceptance Matrix

| Phase / Module | Workflow Tested | Status | Notes / Evidence |
|---|---|---|---|
| **Phase 1 — Production Baseline** | Initial load, `/api/health`, CORS, cold-start latency | **PASS (with Cold-Start / 502 Friction)** | `GET /` `200 OK`; `/api/health` `200 OK` (`database.status: "HEALTHY"`). Cold hits take ~20s+. |
| **Phase 2 — Authentication** | Demo login, reload persistence, CSRF token, logout, post-logout guard | **PASS** | `POST /api/auth/demo` `200`, `SameSite=None; Secure`, `X-CSRF-Token` enforced (`403` missing/invalid), `POST /api/auth/logout` `204` clears session. |
| **Phase 3 — Dashboard & Navigation** | Summary cards, Closing Soon, Upcoming Deadlines, all 13 nav routes | **PASS (with Minor UI Notes)** | All 13 routes render cleanly (`3723` Verified Active, `6465` Jobs, `170` Internships). Minor: `Companies` sidebar badge (`3`) vs view (`0 Employers`); `Jobs` (6,465 items) heavy DOM filtering. |
| **Phase 4 — Job Discovery** | Search, filters, sorting, DetailDrawer, Eligibility vs Compatibility, Apply URLs | **PASS** (Internships) / **PARTIAL** (Jobs 6,465 DOM lag) | Remote/India/Microsoft/Eligibility filters & sorting verified on 170 internships; DetailDrawer separates Eligibility vs Compatibility with real `jobs.ashbyhq.com` URL. |
| **Phase 5 — Resume Intelligence** | Synthetic upload (`QA_Synthetic_Resume.txt`), parsing, 8-dim ATS, preview, original download | **PASS** | Upload (`200`, 95/100 ATS), preview, non-fabrication recommendations passed. Original download fixed to use `fetch()` to Render (`fe4d401`), returning `404` on ephemeral Render disk when binary is absent. |
| **Phase 6 — Resume Tailoring** | Custom JD (`Node.js, PostgreSQL, Kubernetes`), non-fabrication, Before/After edit, PDF/DOCX download | **PASS** | `POST /api/resume/tailor` (`201`, 83/100), `Kubernetes` flagged as gap (never fabricated), versions `v2–v4` saved, PDF & DOCX downloads succeeded, original untouched. |
| **Phase 7 — Application Tracker & Deadlines** | `Apply Now` intent, create application, stage/note update, reload persistence | **PASS** | `POST /api/applications/intent` (`200`) did NOT falsely mark Applied; `QA Disposable Corp` (`Saved` -> `Assessment`, updated notes) persisted across reload. |
| **Phase 8 — Preparation Workspace** | All 7 Prep tabs (DSA Planner, Daily Challenges, CS, System Design, Revision, Applied Job Prep, Analytics) | **PASS** | All 7 tabs loaded & rendered (`200 OK`); DSA Planner `45-Day Intermediate Plan · Python` created & persisted across reload (`072b1d1`). |
| **Phase 9 — Code Execution** | Judge0 health, C++17 Run, JavaScript Isolated VM Run | **NOT CONFIGURED** (Judge0) / **PASS** (JS VM) | `/api/health` reports `judge0.status: "UNCONFIGURED"`. C++17 Run returns `JUDGE_UNAVAILABLE` honestly; JavaScript VM runs (`[1,3,6,10]`, `2 ms`). |
| **Phase 10 — Storage & Persistence** | Neon persistence vs Render ephemeral disk | **LIVE WITH LIMITATIONS** | Metadata, plans, applications, and tailored JSON persist in Neon (`falling-sky-50253543`). Binary resume uploads on Render Free are **ephemeral** until Cloudflare R2 (`ORBIT_STORAGE_PROVIDER=s3`) is configured. |
| **Phase 11 — Responsiveness & Error Audit** | Desktop (`1440x900`) & Mobile (`390x844`) overflow, console/HTTP errors | **PASS** (Layout) / **PARTIAL** (Render 502s) | Zero horizontal overflow (`384.8px <= 390px`) at `390x844`; mobile drawer works cleanly. Residual `502` CORS errors on secondary Wave-3 endpoints (`roadmaps`, `prep/dsa`, `resume/templates`, `reminders`, `prep/interview`) on Render Free. |

---

## 2. Defects Discovered, Root Causes & Fixes Applied (`fe4d401`)

1. **Post-Login 14-Request `502` Burst (`server/db.js`, `src/App.jsx`):**
   - **Root Cause:** `createScopedDatabaseView()` cloned all `6,635` opportunity objects on every `db.opportunities` access while `refreshAllData()` fired 14 requests simultaneously, spiking Render Free's 512 MB RAM.
   - **Fix:** Cached projected opportunities per `(rawOpps, bmKey)` reusing unchanged objects (`server/db.js`), and staggered `refreshAllData()` into 3 smaller waves (`src/App.jsx`). Core dashboard endpoints now load `200 OK` without the 14-request burst.
2. **Original Resume Download Hitting Vercel SPA Fallback (`src/pages/ResumeIntelligence.jsx`):**
   - **Root Cause:** `<a href="/api/resume/originals/:id/download">` bypassed `window.fetch` `VITE_API_BASE_URL` and hit Vercel.
   - **Fix:** Replaced with authenticated `fetch()` + Blob download directly against `https://careeros-backend-miwc.onrender.com`.
3. **Demo Workspace Missing Synthetic Seed (`server/services/authService.js`):**
   - **Root Cause:** Existing empty `usr_demo` row prevented `createSyntheticDemoWorkspace()` from seeding.
   - **Fix:** Re-seed `usr_demo` when `originalResumes`, `applications`, and `profile.email` are all empty.
4. **Refresh Sources Stuck on `"Syncing..."` (`src/App.jsx`):**
   - **Root Cause:** `handleSyncSources()` did not handle `403` response cleanly.
   - **Fix:** Added `!res.ok` toast handling; verified button returns to enabled state with `"Demo accounts cannot trigger global catalog synchronization."`

---

## 3. Verification & Commits

- **Targeted Tests (Post-Edit `fe4d401`):**
  - `tests/final_security_gate_tests.js`: **8 / 8 passed**.
  - `tests/phase3_auth_isolation_tests.js`: **7 / 7 passed**.
  - `tests/resume_intelligence_tests.js`: **8 / 8 passed**.
  - `npm run build`: **Passed** (`5.93s`).
- **Commits & Redeployments:**
  - `072b1d1` (CSRF fix) -> deployed to Vercel (`dpl_7TUW5DWYugAtdxuPutxFf95WcmBz`).
  - `fe4d401` (OOM/burst fix, original download fix, demo seed, sync button fix) -> pushed to `main` and deployed to Vercel (`dpl_3b95w8JLgPLdUACBKtu4roSsDKjX`).
- **Browser Evidence Screenshots:**
  - Phases 1–4 & Mobile: `browser_evidence/4816a347-7a96-4533-b8e0-70537dff2fde/final_step_112.png`
  - Phases 5–10 (JS VM + Tailoring + Applications): `browser_evidence/2b259b55-4a51-4a51-9d60-ce06f79faef9/final_step_137.png`
  - Post-fix verification: `browser_evidence/88400599-e31e-4cfb-bc89-52776545fdf6/final_step_20.png`

---

## 4. Remaining Limitations (Free-Tier Infrastructure)

1. **Judge0 CE (`NOT CONFIGURED`):** Cloud Render Free cannot run Judge0 (`isolate` + cgroups + Postgres + Redis); C++17/C++20/Python/Java require local Docker Judge0 (`npm run interview:start`). JavaScript VM runs in cloud.
2. **Binary File Storage (`LOCAL ONLY / EPHEMERAL ON RENDER`):** Cloudflare R2 (`S3_*`) credentials are not yet configured on Render; binary resume downloads return `404` after Render container restarts.
3. **Render Free 512 MB / 0.1 CPU Concurrency:** Wave-3 secondary endpoints (`roadmaps`, `prep/dsa`, `resume/templates`, `reminders`, `prep/interview`) still intermittently return `502` during initial load burst on Render Free (and Render requires a manual deploy / auto-deploy sync for `fe4d401`).
