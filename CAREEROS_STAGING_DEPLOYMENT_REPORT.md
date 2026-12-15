# CAREEROS — STAGING DEPLOYMENT & INFRASTRUCTURE REPORT

**Date:** 2026-12-15  
**GitHub Repository:** `https://github.com/tanooj-47/CareerOS` (`main` pushed at `c2a1d2716fe9f893b4fc21ed3def98714941597e`)  
**Local Staging Preparations Added (Uncommitted):** `vercel.json`, `.gitignore` (`.vercel/`), `render.yaml` (S3 + setup secret vars), `server/routes/resumeRoutes.js` (`getStorageProvider()` S3 upload/download wiring).

---

## 1. Component Deployment Status

| Component | Provider / Config | Status | Details |
|---|---|---|---|
| **Frontend (Static SPA + PWA)** | **Vercel Hobby** (`vercel.json`) | **Deployed and verified** | Live at `https://newpaing.vercel.app` (deployment `dpl_84Gt4gA5vuKFdnfJUnEXhfXmEcqu` / `https://newpaing-o26rrfob6-tanooj2.vercel.app`). Verified `200 OK`, `favicon.svg`, `manifest.webmanifest`, `0` `localhost` refs in `dist/`, and security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `HSTS`). Protected by Vercel Authentication by default. |
| **PostgreSQL 17 Database** | **Neon Free Tier** (`falling-sky-50253543`) | **Deployed and verified** | Existing CareerOS Neon database (`neondb`, PostgreSQL 17.12, `19` tables, `6,635` opportunities, `1,056` companies). HostelFlow database (`flat-frog-38104725`) untouched. |
| **Backend API + Scheduler** | **Render** (`render.yaml`) or **VPS** (`docker-compose.prod.yml`) | **Requires paid infrastructure approval / Blocked by credentials** | `render.yaml` (`plan: starter` + persistent disk) and `Dockerfile` are ready; no Render/VPS credentials are configured locally and paid provisioning requires approval. |
| **Private File Storage (S3)** | **Cloudflare R2 / AWS S3** (`server/services/storageService.js` + `resumeRoutes.js`) | **Configured but not deployed / Blocked by credentials** | Wired `getStorageProvider()` (`putObject`, `getObject`, `verifyStorageOwnership`, magic-byte validation, 10 MB cap) into `resumeRoutes.js`; awaiting S3/R2 bucket credentials (`S3_BUCKET`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`). |
| **Judge0 CE 1.13.1** | **Dedicated Linux VPS** (`docker-compose.prod.yml` + `Caddyfile`) | **Requires paid infrastructure approval / Blocked by credentials** | Requires Linux VM with Docker + `isolate` + cgroups + Postgres + Redis (`2+ vCPU, 4 GB RAM`). Cannot run on serverless platforms. |

---

## 2. Estimated Recurring Infrastructure Costs (Approval Required)

Per policy, **no paid services were provisioned**. Choose one option below to complete the live backend + S3 + Judge0 deployment:

| Option | Provider & Services | Purpose | Est. Monthly Cost |
|---|---|---|---|
| **Option A (Recommended): Single Linux VPS + Free Vercel + Free Neon + Free R2 Tier** | **Hetzner CX32 / DigitalOcean Droplet** (4 vCPU, 8 GB RAM, 80 GB SSD) + **Cloudflare R2** (10 GB free tier) + **Vercel Hobby** ($0) + **Neon Free** ($0) | Runs Express backend, `SyncSchedulerService`, Caddy HTTPS, and full Judge0 CE stack (`server`, `workers`, `postgres`, `redis`) on a private Docker network; R2 stores private resumes. | **~$7–$24 / mo** (VPS only; $0 R2 up to 10 GB) |
| **Option B: Split Render + Dedicated Judge0 VPS** | **Render Starter Web** ($7/mo) + **5 GB Persistent Disk** ($1.25/mo) + **4 GB Linux VPS for Judge0** (~$6–$12/mo) + **Cloudflare R2** ($0 free tier) | Managed Render deploys for CareerOS backend + isolated VPS for Judge0 CE. | **~$14–$20 / mo** |

---

## 3. Environment Variable Checklist (Placeholders Only)

- **Vercel Frontend (`VITE_API_BASE_URL`):** Set to deployed HTTPS backend origin (e.g. `https://api.careeros.yourdomain.com`) once backend is live, then redeploy Vercel.
- **Backend (`.env.example`):**
  - `NODE_ENV=production`, `PORT=5000`
  - `CORS_ORIGINS=https://newpaing.vercel.app` (plus any custom domain)
  - `DATABASE_URL=<neon-postgres-connection-string>`
  - `ORBIT_STORAGE_PROVIDER=s3`, `S3_BUCKET=`, `S3_REGION=auto`, `S3_ENDPOINT=`, `S3_ACCESS_KEY_ID=`, `S3_SECRET_ACCESS_KEY=`
  - `JUDGE0_URL=https://judge0.internal.yourdomain.com`, `JUDGE0_API_KEY=<secret>`, `JUDGE0_AUTH_HEADER=X-Auth-Token`, `ORBIT_ENABLE_LOCAL_COMPILER=false`
  - `ORBIT_ENABLE_SCHEDULER=true`, `ORBIT_API_RATE_LIMIT_PER_MIN=300`, `ORBIT_OWNER_SETUP_SECRET=<secret>`

---

## 4. Verification & Acceptance Results

- **Deployed Frontend (`https://newpaing.vercel.app`):** Verified `200 OK` via `vercel curl` for `/`, `/favicon.svg`, `/manifest.webmanifest`, and security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `HSTS`).
- **Local Pre-Deploy Checks (Post-Final Edit):**
  - `tests/branding_and_favicon_tests.js`: `4/4` passed.
  - `tests/resume_intelligence_tests.js`: `8/8` passed.
  - `tests/phase2_db_and_storage_tests.js`: `3/3` local storage checks passed.
  - `npm run build`: `0` `localhost`/`127.0.0.1` URLs in `dist/`, built in `4.83s`.
- **Full Deployed Backend + Judge0 + S3 E2E Acceptance:** **Blocked by credentials / paid infrastructure approval** (ready to execute against the live staging URLs immediately after backend, S3/R2, and Judge0 VPS are provisioned).

---

## 5. Remaining Blockers / Next Action Needed

1. **Approve Option A or Option B** above (paid VPS / Render hosting).
2. **Provide credentials** (securely, outside Git) for:
   - Target Linux VPS / Render account for Backend + Judge0 CE.
   - Private S3/Cloudflare R2 bucket (`S3_BUCKET`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`).
3. Once backend URL is live, set `VITE_API_BASE_URL` on Vercel and `CORS_ORIGINS` on backend, then run full deployed E2E acceptance with the Demo Account (`usr_demo`).
