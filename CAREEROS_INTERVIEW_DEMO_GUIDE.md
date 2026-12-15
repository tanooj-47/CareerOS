# CAREEROS — 10-MINUTE LIVE INTERVIEW DEMO GUIDE

**Target Time:** ~10 minutes  
**Public Static Showcase:** `https://newpaing.vercel.app`  
**Local Full-Stack Startup:** `npm run interview:start` (opens Frontend `http://localhost:3000`, Express `http://localhost:5000`, Neon PostgreSQL 17, and Judge0 CE `http://localhost:2358` if Docker is running).

---

## 1. Product Introduction (0:00 – 0:45)
- **Screen:** `AuthGate` (`http://localhost:3000` or `https://newpaing.vercel.app`).
- **Action:** Point out the **CareerOS** branding, explain the problem (fragmented job boards, resume guesswork, untracked coding prep), and click **Try Live Demo Account (Synthetic Data)** (`POST /api/auth/demo`).
- **Expected Result:** Enters `usr_demo` (`Aarav Sharma (Demo)`) with `DEMO WORKSPACE (SYNTHETIC DATA)` badge; zero owner records exposed.
- **Infrastructure:** Local Express + Neon (`https://newpaing.vercel.app` shows Public Portfolio Showcase if local backend is off).

## 2. Dashboard & Job Discovery (0:45 – 2:00)
- **Screen:** `Dashboard` → `Jobs` / `Internships`.
- **Action:** Show live counts (`6,635+` listings, `1,056` discovered companies), `Closing Soon` (`Asia/Kolkata` deadlines), and filter by role/location/work mode.
- **Expected Result:** Instant filtered listings with verified employer ATS URLs (`Greenhouse`, `Lever`, `Ashby`, `SmartRecruiters`).
- **Infrastructure:** Local Express + Neon/JSON store.

## 3. Job Matching & Eligibility Separation (2:00 – 3:00)
- **Screen:** `DetailDrawer` on any job/internship.
- **Action:** Open a listing and point out **Eligibility** (`ELIGIBLE` / `INELIGIBLE` / `UNKNOWN`) vs. **Compatibility Score**.
- **Expected Result:** Transparent explanation separating mandatory graduation batch/experience rules from skill-match percentage.
- **Infrastructure:** Local Express.

## 4. Resume Upload & ATS Analysis (3:00 – 4:15)
- **Screen:** `Resume Intelligence` → `Resume Library`.
- **Action:** Show the parsed structured resume (`edu_1`, `proj_1`, `proj_2`) and run an ATS check.
- **Expected Result:** Education and projects stay grouped as coherent records (no line-splitting), missing fields are never invented, and 8-dimension compatibility breakdown renders.
- **Infrastructure:** Local Express + `StorageService` (magic-byte `%PDF`/`PK` validation).

## 5. Tailored Resume Creation & Version Protection (4:15 – 5:30)
- **Screen:** `Resume Intelligence` → `Tailoring Studio` → `Before & After`.
- **Action:** Tailor for a target JD, inspect the **Requirement-to-Evidence** table (note missing skills like `Kubernetes` stay flagged as gaps), toggle a section or click **Restore Original**, and export **PDF** & **DOCX**.
- **Expected Result:** Independent tailored copy created; original resume untouched; synchronized PDF/DOCX downloads cleanly.
- **Infrastructure:** Local Express + `pdfkit` / `docx`.

## 6. Application Tracking & Deadlines (5:30 – 6:30)
- **Screen:** `Dashboard` (`Upcoming Deadlines`) → `ApplyPrepModal` → `Applications`.
- **Action:** Click **Apply Now** on a deadline card, show how intent is recorded without falsely marking `Applied`, then show **Confirm Applied** archiving an immutable resume snapshot.
- **Expected Result:** Application moves to `Applied` linked to the frozen resume snapshot.
- **Infrastructure:** Local Express.

## 7. DSA Planner & Judge0 Coding Workspace (6:30 – 8:00)
- **Screen:** `Preparation` → `DSA Planner` / `Daily Challenges` → `CodingWorkspace`.
- **Action:** Open `pb_comp_1` (`Fast Exponentiation`), run **C++17** (`Run` executes visible sample tests; `Submit` executes visible + 2 hidden tests), and show an intentional `WRONG_ANSWER` in **Python**.
- **Expected Result:** Real Judge0 CE verdict (`ACCEPTED` / `WRONG_ANSWER`), execution time/memory, hidden test counts (`2/2`) without exposing hidden inputs/outputs, and editor code retained.
- **Infrastructure:** Local Express + Docker **Judge0 CE 1.13.1** (`http://localhost:2358`). *(JavaScript runs in isolated Node `vm` even if Docker is stopped.)*

## 8. CS Fundamentals, System Design & Revision Center (8:00 – 8:45)
- **Screen:** `CS Fundamentals`, `System Design`, `Revision Center`.
- **Action:** Show topic-gated Daily Challenges, `+3` day spaced-repetition schedule, and Applied Job Prep mock interview grounded in submitted resume snapshots.
- **Infrastructure:** Local Express.

## 9. Architecture & Database Walkthrough (8:45 – 9:30)
- **Screen:** `CAREEROS_SYSTEM_ARCHITECTURE.md` / `CAREEROS_DATABASE_DESIGN.md` (or `https://newpaing.vercel.app` links).
- **Action:** Walk through the Mermaid diagrams: Express + `AsyncLocalStorage` tenant scoping, 18-table Neon PostgreSQL 17 schema, `SyncSchedulerService` (`tickInFlight` lock), and Judge0 isolation.

## 10. Security & Engineering Trade-offs (9:30 – 10:00)
- **Talking Points:** `scrypt` + `HttpOnly` + `X-CSRF-Token`, magic-byte upload checks, SSRF protection, and honest trade-offs (JSON-sync hydration vs. full async SQL queries, local Docker Judge0 for ₹0 hosting).

---

## Fallback Procedure (If Internet, Docker, or Judge0 Is Unavailable)
1. **No Docker / Judge0 down:** `npm run interview:start` detects Judge0 is unavailable cleanly; switch `CodingWorkspace` language to **JavaScript** (runs in isolated Node `vm` with zero Docker dependency) and show `ORBIT_JUDGE0_FRONTEND_ACCEPTANCE_REPORT.md` for C++17/C++20/Python/Java evidence.
2. **No Internet / Neon unreachable:** Express automatically runs against local `data/database.json` (`ORBIT_USE_POSTGRES=false`), preserving all 6,635 opportunities and demo workflows.
3. **No Local Machine:** Open `https://newpaing.vercel.app` + `https://github.com/tanooj-47/CareerOS` to walk through the Public Portfolio Showcase, Mermaid architecture diagrams, and `CAREEROS_INTERVIEW_PREPARATION.md`.
