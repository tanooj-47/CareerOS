# ORBIT — FINAL PRODUCTION READINESS REPORT

**Project:** Orbit Career Intelligence Command Center (`C:\Users\TANOOJ\OneDrive\Desktop\new_paing`)  
**Scope:** Deployment readiness audit, safe production hardening, verification checks, and deployment plan.  
**Status Legend:** `READY` | `READY WITH LIMITATIONS` | `NEEDS FIX` | `BLOCKED`

---

## 1. Current Architecture

| Layer | Implementation | Classification | Notes |
|---|---|---|---|
| **Frontend** | React + Vite (`npm run build` -> `dist/`) | `READY` | Built cleanly (`1625` modules, `dist/index.html` `0.91 kB`, CSS `60.97 kB`, JS `679.23 kB`). Served statically by Express in production. |
| **Backend API** | Node.js + Express (`server/index.js`) | `READY WITH LIMITATIONS` | Single-process API server with `GET /api/health`, security headers, configurable `CORS_ORIGINS`, sliding-window rate limiter, optional `ORBIT_ACCESS_TOKEN` write guard, and graceful shutdown. Assumes single-owner or reverse-proxy-gated reads. |
| **Database / Persistence** | JSON file (`server/db.js`, `data/database.json`) | `READY WITH LIMITATIONS` | Atomic `.tmp` + `renameSync` writes, schema v3 (`6,635` opportunities, `1,056` companies, `3` applications, `1` original resume, `3` tailored resumes, `3` learning plans, `44` submissions). Safe on 1 persistent-disk instance; unsafe for multi-replica scaling. |
| **File Storage** | Local filesystem (`ORBIT_UPLOADS_DIR`, `server/uploads/`) | `READY WITH LIMITATIONS` | Stores `originals/`, `tailored/`, `archives/`, `notes/`. Requires a persistent volume mount on deployment; no per-user isolation. |
| **Background Sync Worker** | In-process `SyncSchedulerService` (`server/services/schedulerService.js`) | `READY WITH LIMITATIONS` | 5-minute tick with per-adapter backoff, failure isolation, `tickInFlight` overlap lock, and `ORBIT_ENABLE_SCHEDULER` toggle. Must run on at most 1 instance. |
| **Code Execution (Judge0)** | Self-hosted Judge0 CE 1.13.1 (`judge0/docker-compose.yml`) | `NEEDS FIX` | Currently configured as `JUDGE0_URL=http://localhost:2358` in `.env` (`judge0/docker-compose.yml`). Requires dedicated Linux/Docker hosting with HTTPS + auth token for production. |
| **Containerization** | Multi-stage `Dockerfile` (`node:22-alpine`) | `READY` | Builds `dist/`, packages `/app/server`, exposes `/var/data/orbit` volume path, and includes Docker `HEALTHCHECK` against `/api/health`. |

---

## 2. Deployment Blockers

1. **Multi-User Authentication & Tenant Isolation (`BLOCKED` for public multi-user SaaS / `READY WITH LIMITATIONS` for single-owner private deployment)**
   - Orbit currently operates on a single-user profile (`usr_101`) without user accounts, password hashing, session/JWT authentication, or per-user DB/file isolation.
   - Added `ORBIT_ACCESS_TOKEN` Bearer/header guard for mutating `/api/*` endpoints (`POST`, `PUT`, `PATCH`, `DELETE`), verified to return `401` when omitted and `200` when valid. However, `GET` endpoints remain readable unless protected behind a reverse proxy (e.g., Cloudflare Access, VPN, or Basic Auth) or full authentication is built.
2. **Production Judge0 Endpoint (`NEEDS FIX`)**
   - `.env` points `JUDGE0_URL` to `http://localhost:2358`. In production smoke testing without a running Judge0 container, `/api/health` accurately reported `judge0.status: "UNREACHABLE"`. Production requires a hosted Judge0 instance over HTTPS with `JUDGE0_API_KEY` / `JUDGE0_AUTH_HEADER`.
3. **Ephemeral Filesystem Risk (`NEEDS FIX` if deployed without persistent disk)**
   - Deploying Orbit to a platform with an ephemeral filesystem (such as serverless functions or unmounted containers) will wipe `data/database.json` and uploaded resumes on redeploy. Both `ORBIT_DB_FILE` and `ORBIT_UPLOADS_DIR` must point to a mounted persistent volume (e.g., `/var/data/orbit/database.json` and `/var/data/orbit/uploads`).

---

## 3. Security Findings

| Area | Status | Details |
|---|---|---|
| **HTTP Security Headers** | `READY` | Disabled `x-powered-by`; added `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: strict-origin-when-cross-origin` in `server/index.js`. Verified in production smoke test. |
| **CORS Policy** | `READY` | Configurable `CORS_ORIGINS` allowlist in `server/index.js` (documented in `.env.example`). |
| **API Rate Limiting** | `READY` | Global `/api` sliding-window rate limiter configured via `ORBIT_API_RATE_LIMIT_PER_MIN` (default `300`). |
| **Secrets & Git Hygiene** | `READY` | Created `.gitignore` excluding `.env*`, `data/database.json*`, `server/uploads/`, `dist/`, and `node_modules/`. Created `.env.example` with no real secrets. |
| **Error Handling** | `READY` | Global Express error handler suppresses stack traces in `NODE_ENV=production` and `/api/health` exposes only non-sensitive operational flags. |
| **Hidden Test Protection** | `READY` | Hidden test inputs and expected outputs stay server-side; frontend receives aggregate pass/fail counts only. |
| **Write Access Guard** | `READY WITH LIMITATIONS` | Optional `ORBIT_ACCESS_TOKEN` blocks unauthenticated mutating `/api/*` requests (`401`). Full user auth + RBAC + per-user file ACLs are still `BLOCKED` until multi-user accounts are introduced. |
| **Code Execution Isolation** | `READY` | Express does not execute C++/Python/Java directly on the host (`ORBIT_ENABLE_LOCAL_COMPILER=false` in `.env`); execution delegates to isolated Judge0 containers. |

---

## 4. Database Migration Requirements

- **Current State (`READY WITH LIMITATIONS`):**
  - `server/db.js` loads the entire JSON database into memory (`dbState`) and persists changes atomically via `.tmp` + `renameSync`.
  - Hardened `loadDatabase()` in `server/db.js`: when `NODE_ENV !== 'test'`, a corrupt `database.json` is backed up to `.corrupt.<timestamp>` and throws an error rather than silently overwriting live data with `getInitialSeedData()`.
  - Verified live data integrity: `schemaVersion: 3`, `opps: 6635`, `companies: 1056`, `apps: 3`, `originals: 1`, `tailored: 3`, `plans: 3`, `submissions: 44`.
- **When PostgreSQL Migration Is Required (`NEEDS FIX` for multi-instance / multi-user scale):**
  - Safe for **single-owner, single-instance** deployment with regular volume snapshots/backups of `ORBIT_DB_FILE`.
  - Required before horizontal scaling (multiple backend replicas) or multi-user concurrent writes: migrate `opportunities`, `companies`, `applications`, `resumes`, `learningPlans`, and `submissions` to PostgreSQL with row-level `user_id` ownership and transactional updates, importing existing `data/database.json` records during cutover.

---

## 5. File Storage Requirements

- **Current State (`READY WITH LIMITATIONS`):**
  - Resumes (`originals/`, `tailored/`, `archives/`) and revision notes (`notes/`) are written under `ORBIT_UPLOADS_DIR` (`server/uploads/` by default).
- **Production Requirements:**
  - Mount a persistent disk at `/var/data/orbit` (matching `Dockerfile`) and set `ORBIT_UPLOADS_DIR=/var/data/orbit/uploads` and `ORBIT_DB_FILE=/var/data/orbit/database.json`.
  - Include `/var/data/orbit` in automated daily backups.
  - Before multi-user public launch, migrate to private object storage (e.g., S3 or Cloudflare R2) with per-user prefixes and authenticated signed/proxied downloads.

---

## 6. Judge0 Hosting Requirements

- **Current State (`NEEDS FIX` for production):**
  - Local `judge0/docker-compose.yml` targets Judge0 CE 1.13.1 on `http://localhost:2358` with PostgreSQL and Redis.
  - Serverless platforms (Vercel, Netlify, Cloud Run without privileged `isolate`/cgroups) **cannot** host Judge0.
- **Production Requirements:**
  - Host Judge0 CE on a dedicated Linux VM/VPS (2+ vCPU, 4 GB RAM minimum, Docker with cgroup/privileged support for `isolate`).
  - Place Judge0 behind a reverse proxy (Caddy/Nginx) with TLS (`https://judge0.yourdomain.com`) and enforce `X-Auth-Token` (`JUDGE0_API_KEY`, `JUDGE0_AUTH_HEADER=X-Auth-Token`) so only the Orbit backend can submit jobs.
  - Restrict direct public access to port `2358`.

---

## 7. Background Worker Requirements

- **Current State (`READY WITH LIMITATIONS`):**
  - `SyncSchedulerService` (`server/services/schedulerService.js`) runs on 5-minute intervals inside the Express process (`ORBIT_ENABLE_SCHEDULER !== 'false'`), with `this.tickInFlight` preventing overlapping ticks and per-adapter failure/backoff isolation.
- **Production Requirements:**
  - Exactly **one** backend instance may run with `ORBIT_ENABLE_SCHEDULER=true`. Any additional web replicas must set `ORBIT_ENABLE_SCHEDULER=false`, or the scheduler must be extracted into a dedicated worker process once PostgreSQL is adopted.

---

## 8. Environment Variables

All production variables are documented in [`.env.example`](file:///C:/Users/TANOOJ/OneDrive/Desktop/new_paing/.env.example):

| Variable | Purpose | Production Requirement |
|---|---|---|
| `NODE_ENV` | Runtime mode | Set to `production` |
| `PORT` | HTTP listen port | Platform-provided or `5000` |
| `CORS_ORIGINS` | Comma-separated allowed origins | Set to exact production origin(s) |
| `ORBIT_DB_FILE` | JSON database file path | Persistent path, e.g. `/var/data/orbit/database.json` |
| `ORBIT_UPLOADS_DIR` | Resume/notes upload directory | Persistent path, e.g. `/var/data/orbit/uploads` |
| `ORBIT_ENABLE_SCHEDULER` | Background opportunity sync toggle | `true` on 1 primary instance, `false` on replicas |
| `JUDGE0_URL` | Judge0 API base URL | HTTPS URL of dedicated Judge0 host (not `localhost`) |
| `JUDGE0_API_KEY` | Judge0 auth token | Required secret for production Judge0 |
| `JUDGE0_AUTH_HEADER` | Auth header name | `X-Auth-Token` (or RapidAPI equivalent) |
| `ORBIT_ENABLE_LOCAL_COMPILER` | Host compiler fallback | Keep `false` in production |
| `ORBIT_API_RATE_LIMIT_PER_MIN` | Per-IP `/api` rate limit | Default `300` |
| `ORBIT_ACCESS_TOKEN` | Write-guard Bearer/header token | Strong random secret (until full user auth is added) |

---

## 9. Hosting Recommendations & Estimated Costs

Serverless hosting (e.g., Vercel/Netlify) is **not recommended** for the full stack because Orbit relies on persistent local file storage (`ORBIT_DB_FILE`, `ORBIT_UPLOADS_DIR`), an in-process background sync scheduler, and Judge0 (`isolate` + cgroups + Postgres + Redis).

| Option | Topology | Est. Monthly Cost | Suitability |
|---|---|---|---|
| **Recommended: Single VPS + Persistent Disk (Private/Single-Owner)** | 1x Linux VPS (4 vCPU, 8 GB RAM, 80 GB SSD — e.g., Hetzner CX32 / DigitalOcean) running Orbit Docker container + Judge0 Docker Compose behind Caddy/Nginx HTTPS + Cloudflare Access | **~$10–$24 / mo** | `READY WITH LIMITATIONS` — Lowest cost, supports persistent `/var/data/orbit`, 1 scheduler, and full Judge0 CE on private Docker network. |
| **Split PaaS + Dedicated Judge0 VPS** | Render/Railway/Fly.io persistent-disk service (`1` instance, ~$7–$15/mo) + separate 4 GB Linux VPS for Judge0 (~$6–$12/mo) | **~$13–$27 / mo** | `READY WITH LIMITATIONS` — Managed Orbit deploys + isolated Judge0. |
| **Public Multi-User SaaS** | Managed PostgreSQL + S3/R2 + Web/Worker split + Judge0 cluster | **~$45+ / mo** | `BLOCKED` — Requires multi-user auth and PostgreSQL migration first. |

---

## 10. Tests and Actual Results

All checks below ran after the final production-hardening edits on the existing workspace without resetting `data/database.json`:

| Check | Command / Scope | Result | Observed Output |
|---|---|---|---|
| **Database Integrity** | `node -e "import('./server/db.js')..."` | `READY` (PASS) | `DB OK: { schemaVersion: 3, opps: 6635, companies: 1056, apps: 3, originals: 1, tailored: 3, plans: 3, submissions: 44 }` |
| **Production Frontend Build** | `npm run build` | `READY` (PASS) | Exit code `0`; `1625` modules transformed in `10.27s`; `dist/index.html` (`0.91 kB`), CSS (`60.97 kB`), JS (`679.23 kB`). |
| **Complete Automated Suite** | `npm test` (11 suites, `2m47s`) | `READY` (PASS) | Exit code `0`: `run_tests.js` (12/12), `job_discovery_tests.js` (21/21), `e2e_workflow_test.js` (8/8), `resume_intelligence_tests.js` (8/8), `prep_learning_tests.js` (12/12), `learning_experience_tests.js` (8/8), `daily_challenge_and_discovery_tests.js` (7/7), `phase2_internship_and_judge_tests.js` (8/8), `judge0_mock_contract_tests.js` (8/8), `resume_and_deadline_tests.js` (7/7), `resume_structural_overhaul_tests.js` (15/15). |
| **Production Mode Smoke Test** | Ephemeral `NODE_ENV=production` server with temp DB & `ORBIT_ACCESS_TOKEN` | `READY` (PASS) | `/api/health` -> `200`, `x-content-type-options: nosniff`, `x-frame-options: DENY`, `x-powered-by: null`, unauthenticated `POST /api/applications` -> `401`, authenticated `PUT /api/profile` -> `200`. |
| **Live Judge0 Connectivity** | Production smoke `/api/health` check | `NEEDS FIX` | `judge0: { configured: true, reachable: false, status: "UNREACHABLE" }` (expected locally while Docker Judge0 is stopped; must point to hosted Judge0 in prod). |

---

## 11. Outstanding Defects

All 10 previously tracked functional items (C++ function-based Run, Daily Challenge progress refresh, DSA Planner verdict persistence, Daily Challenge original problem links, hidden test aggregate display, Judge0 outage handling, resume education/project grouping, job-specific resume tailoring, Upcoming Deadlines Apply buttons, and employer destinations) were verified as resolved in earlier acceptance reports (`ORBIT_JUDGE0_FRONTEND_ACCEPTANCE_REPORT.md`, `ORBIT_RESUME_OPTIMIZATION_AND_DEADLINE_APPLICATION_REPORT.md`, `ORBIT_RESUME_INTELLIGENCE_QUALITY_OVERHAUL_REPORT.md`).

Remaining **deployment-only** gaps:
1. **No multi-user authentication / read-route protection (`BLOCKED` for public multi-user launch):** `ORBIT_ACCESS_TOKEN` protects writes; reads require reverse-proxy auth for private deployment or full user auth for public launch.
2. **Production Judge0 endpoint not yet provisioned (`NEEDS FIX`):** `JUDGE0_URL` in `.env` still points to `http://localhost:2358`.
3. **JSON single-node persistence (`READY WITH LIMITATIONS`):** Sufficient for single-instance deployment with volume backups; PostgreSQL migration required before multi-instance scaling.

---

## 12. Recommended Deployment Sequence

1. **Provision Infrastructure:** Provision a Linux VPS (or persistent-disk PaaS + Judge0 VPS) with at least 4 GB RAM for Judge0 and a persistent volume `/var/data/orbit`.
2. **Deploy & Secure Judge0:** Start `judge0/docker-compose.yml` on the Linux host, configure `AUTHN_HEADER` / `AUTHN_TOKEN` in `judge0/judge0.conf`, and expose it only over HTTPS (or internal Docker network) to the Orbit backend.
3. **Seed Persistent Storage:** Copy `data/database.json` and `server/uploads/` to `/var/data/orbit/database.json` and `/var/data/orbit/uploads/` (never overwrite or reset existing user data).
4. **Configure Production Environment:** Populate `.env` from [`.env.example`](file:///C:/Users/TANOOJ/OneDrive/Desktop/new_paing/.env.example) with `NODE_ENV=production`, `ORBIT_DB_FILE`, `ORBIT_UPLOADS_DIR`, `CORS_ORIGINS`, `JUDGE0_URL`, `JUDGE0_API_KEY`, and a strong `ORBIT_ACCESS_TOKEN`.
5. **Put Read Access Behind Reverse-Proxy Auth:** Configure Cloudflare Access, Nginx Basic Auth, or VPN in front of Orbit while Orbit remains single-user.
6. **Build & Launch Container:** Build and run [`Dockerfile`](file:///C:/Users/TANOOJ/OneDrive/Desktop/new_paing/Dockerfile) with `/var/data/orbit` mounted, verify `GET /api/health` returns `status: "ok"` and `judge0.reachable: true`, and enable daily automated backups of `/var/data/orbit`.
