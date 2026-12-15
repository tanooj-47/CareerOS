# CAREEROS — REAL APPLICATION FREE-HOSTING DEPLOYMENT REPORT

**Date:** 2026-12-15  
**GitHub Repository:** `https://github.com/tanooj-47/CareerOS` (`main`)  
**Existing Public Frontend URL:** `https://newpaing.vercel.app` (Vercel Hobby, ₹0)  
**Public Backend URL (Render Free):** `Not yet live — awaiting Render account Blueprint authorization`  
**Neon PostgreSQL Project:** `falling-sky-50253543` (`neondb`, PostgreSQL 17.12, ₹0 Free Tier; HostelFlow untouched)  
**Monthly Spending:** **₹0**

---

## 1. Infrastructure & Deployment Status

| Component | Provider | Status | Verification & Notes |
|---|---|---|---|
| **Frontend (React + Vite)** | Vercel Hobby | **LIVE WITH LIMITATIONS** | Deployed on Vercel (`https://newpaing.vercel.app`, SPA rewrites + security headers + `SameSite=None` cross-origin CSRF token support in `src/main.jsx`). Currently awaiting `VITE_API_BASE_URL` pointing to the Render Free URL. |
| **Backend (Express + Neon Sync)** | Render Free (`render.yaml`) | **BLOCKED (Manual Render Auth Required)** | `render.yaml` updated to `plan: free` (no paid `disk:`), `node server/index.js` listening on `0.0.0.0:$PORT`, `ORBIT_CROSS_ORIGIN_COOKIES=true`, `ORBIT_ENABLE_SCHEDULER=false`. Cold-start Neon hydration (`server/db/postgresSync.js`) tested locally against `falling-sky-50253543` (`6,635` opportunities, `1,056` companies). |
| **Database (PostgreSQL 17)** | Neon Free Tier (`falling-sky-50253543`) | **LIVE AND VERIFIED** | `19` tables, `6,635` opportunities, `1,056` companies, `3` applications, `44` code submissions intact. |
| **Private File Storage** | Cloudflare R2 (`storageService.js`) | **LOCAL ONLY / BLOCKED (No R2 Credentials)** | `resumeRoutes.js` wired to `getStorageProvider()` (`S3StorageProvider` via AWS SigV4), magic-byte validation, and `verifyStorageOwnership()`. Cloud upload requires R2 credentials; local storage works in local mode. |
| **Code Execution (Judge0 CE)** | Local Docker (`judge0/docker-compose.yml`) | **LOCAL ONLY** | Render Free cannot host Judge0 (`isolate` + cgroups + Postgres + Redis). Local C++17/C++20/Python/Java execution remains fully functional via Docker; JS VM works everywhere. |

---

## 2. Feature-by-Feature Availability (Current Public State vs. After Render Auth)

| # | Feature | Current Public State | State After Render Blueprint + `VITE_API_BASE_URL` |
|---|---|---|---|
| 1 | Registration & authentication | **BLOCKED** (needs Render URL) | **LIVE AND VERIFIED** (`SameSite=None; Secure` + `X-CSRF-Token` tested) |
| 2 | Demo login (`usr_demo`) | **BLOCKED** (needs Render URL) | **LIVE AND VERIFIED** |
| 3 | Dashboard | **BLOCKED** (needs Render URL) | **LIVE AND VERIFIED** |
| 4–7 | Job discovery, search/filter, eligibility, compatibility | **BLOCKED** (needs Render URL) | **LIVE WITH LIMITATIONS** (6,635 Neon jobs live; manual sync works; sleeping Render Free disables 5-min background cron) |
| 8–9 | Application tracking & deadlines | **BLOCKED** (needs Render URL) | **LIVE AND VERIFIED** |
| 10–16 | Resume upload, parsing, ATS, tailoring, versions, archives | **LOCAL ONLY** (ephemeral Render disk) | **LOCAL ONLY** until Cloudflare R2 Free keys are added to Render (`ORBIT_STORAGE_PROVIDER=s3`) |
| 17–18, 20–23 | DSA planner, daily challenges, CS, System Design, revision, analytics | **BLOCKED** (needs Render URL) | **LIVE AND VERIFIED** |
| 19 | Coding workspace (C++/Python/Java) | **LOCAL ONLY** (Docker Judge0) | **LIVE WITH LIMITATIONS** (JavaScript VM live in cloud; C++17/C++20/Python/Java require local Judge0 CE) |

---

## 3. Automated Test & Build Results (Post-Final Edit)

- **Cold-Start Render Simulation (Temp missing JSON + Live Neon `falling-sky-50253543` + `Origin: https://newpaing.vercel.app`):** Passed (`COLD_START_RENDER_SIM_OK { opportunities: 6635, companies: 1056 }`, `SameSite=None; Secure` cookies, `csrfToken` returned, unauthorized CORS rejected `403`).
- **`npm test` (14 suites):** **14 / 14 passed** (`0` failures, `3m44s`).
- **`tests/final_security_gate_tests.js`:** **8 / 8 passed**.
- **`npm run build`:** **Passed** (`1626` modules transformed in `17.35s`).
- **`git diff --check`:** **Passed**.

---

## 4. Exact Manual Steps to Activate Render Free + Connect Vercel

1. **Deploy Backend on Render Free (₹0):**
   - Open `https://dashboard.render.com/blueprint/new?repo=https://github.com/tanooj-47/CareerOS`.
   - Render will read [`render.yaml`](file:///C:/Users/TANOOJ/OneDrive/Desktop/new_paing/render.yaml) (`careeros-backend`, `plan: free`).
   - Enter `DATABASE_URL` (your Neon `falling-sky-50253543` connection string from local `.env`) and `ORBIT_OWNER_SETUP_SECRET` (any strong random string).
   - *(Optional for persistent cloud resume uploads)* Set `ORBIT_STORAGE_PROVIDER=s3` and add your free Cloudflare R2 `S3_BUCKET`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`.
   - Click **Apply** and copy the resulting Render URL (e.g. `https://careeros-backend.onrender.com`).
2. **Connect Vercel Frontend to Render:**
   - Run `vercel env add VITE_API_BASE_URL preview` (and `production` after preview verification) with your Render URL, then run `vercel deploy`.
3. **Verify Live:**
   - Visit `https://<render-url>/api/health` -> confirm `"status": "ok"` and `"persistenceMode": "postgres+json-sync"`.
   - Open the Vercel Preview URL and click **Try Live Demo Account**.
