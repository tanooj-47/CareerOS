# ORBIT — PHASE 4 PRODUCTION DEPLOYMENT REPORT

**Date:** 2026-12-15  
**Scope:** Hosting architecture, containerization, PostgreSQL provisioning, Judge0 production topology, and staging verification.

---

## 1. Selected Production Architecture

Because Orbit runs an in-process background opportunity sync scheduler, persistent file/database state, and Judge0 CE (`isolate` + cgroups + Postgres + Redis), a **containerized persistent-host topology** is used instead of serverless-only hosting:

1. **Frontend + Backend (`Dockerfile`):** Multi-stage `node:22-alpine` container serving Express API + Vite production `dist/` static assets behind Caddy HTTPS (`docker-compose.prod.yml`, `Caddyfile`) or Render persistent-disk Web Service (`render.yaml`).
2. **PostgreSQL Database (`IMPLEMENTED AND VERIFIED`):** Provisioned **Neon PostgreSQL 17.12** (`orbit-prod`, project `falling-sky-50253543`, `aws-ap-southeast-1`) with full schema (`001_initial_schema.sql`) and 100% reconciled data (`1,056` companies, `6,635` opportunities, `3` applications, `44` submissions).
3. **File Storage (`IMPLEMENTED AND VERIFIED`):** `storageService.js` supports persistent `/var/data/orbit/uploads` (`local`) or private S3-compatible bucket (`s3` via SigV4).
4. **Background Sync Worker:** `SyncSchedulerService` runs on the primary backend instance (`ORBIT_ENABLE_SCHEDULER=true`, `tickInFlight` lock, per-adapter backoff).
5. **Judge0 Execution Service:** Dedicated Linux container stack (`judge0-server`, `judge0-workers`, `judge0-db`, `judge0-redis`) in `docker-compose.prod.yml` on internal Docker network (`http://judge0-server:2358`), never exposed publicly without auth.

---

## 2. Deployment & Staging Verification Status

| Component | Status | Notes |
|---|---|---|
| **Neon PostgreSQL 17 (`orbit-prod`)** | `IMPLEMENTED AND VERIFIED` | Live cloud PostgreSQL provisioned, schema applied, JSON data migrated & reconciled (`0` mismatches). |
| **Staging Production Server (`NODE_ENV=production`)** | `IMPLEMENTED AND VERIFIED` | Serves `dist/` SPA (`200`), `/api/health` (`200`, `persistenceMode: "postgres+json-sync"`), and enforces `401` on unauthenticated `/api/profile`. |
| **Deployment Manifests (`Dockerfile`, `docker-compose.prod.yml`, `Caddyfile`, `render.yaml`)** | `IMPLEMENTED AND VERIFIED` | Ready for single-command VPS (`docker compose -f docker-compose.prod.yml up -d`) or Render Blueprint deploy. |
| **Public Cloud VPS / PaaS Cutover** | `BLOCKED` (Awaiting Authorization & External Host Credentials) | Per Execution Rules 11 & 13, live external VPS/domain deployment is paused until the user supplies target VPS/S3 credentials and authorizes deployment. |
