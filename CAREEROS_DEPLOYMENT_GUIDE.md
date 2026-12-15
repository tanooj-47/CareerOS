# CAREEROS — DEPLOYMENT GUIDE

## 1. Local Development Setup

```bash
npm install
cp .env.example .env
# Start Judge0 CE locally (requires Docker Desktop with Linux containers):
docker compose -f judge0/docker-compose.yml up -d
# Start Express (port 5000) + Vite (port 3000):
npm run dev
```

## 2. Database Migration (JSON -> PostgreSQL 17)

1. Provision PostgreSQL 17 (e.g. Neon) and set `DATABASE_URL` in `.env`.
2. Run the idempotent migration utility:
   ```bash
   npm run migrate:pg
   ```
   This creates a SHA-256-verified backup in `backups/pg_migrations/`, applies `server/db/migrations/001_initial_schema.sql`, imports all tables in dependency order, and verifies zero row-count mismatches or orphaned foreign keys.

## 3. Production Deployment (Docker Compose + Caddy + Judge0)

1. Provision a Linux VPS (4 vCPU, 8 GB RAM recommended for Judge0 `isolate` + Postgres + Redis).
2. Configure `.env` with `NODE_ENV=production`, `DATABASE_URL`, `CORS_ORIGINS`, `JUDGE0_API_KEY`, and `ORBIT_STORAGE_PROVIDER` (`local` persistent volume `/var/data/orbit` or `s3`).
3. Launch the full stack:
   ```bash
   docker compose -f docker-compose.prod.yml up -d --build
   ```
4. Verify `GET https://your-domain/api/health` returns `"status": "ok"` and `"judge0": { "reachable": true, "status": "HEALTHY" }`.

## 4. Managed PaaS Alternative (`render.yaml`)

Deploy the Express + Vite container on Render with a persistent `/var/data/orbit` disk using `render.yaml`, paired with Neon PostgreSQL and a dedicated Linux Judge0 VPS.
