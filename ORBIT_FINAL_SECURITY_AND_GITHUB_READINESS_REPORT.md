# ORBIT — FINAL SECURITY, DATA-INTEGRITY & GITHUB READINESS REPORT

**Date:** 2026-12-15  
**Branch:** `main` (preserved commit `565bf63`; new hardening commit created separately)  
**Classification Legend:** `VERIFIED` | `FIXED AND VERIFIED` | `PARTIALLY VERIFIED` | `BLOCKED`

---

## 1. Security Review Results

| Control | Classification | Findings & Verification |
|---|---|---|
| **Password Hashing & API Redaction** | `VERIFIED` | `crypto.scryptSync` (16-byte random salt) + `crypto.timingSafeEqual`; `sanitizeUser()` strips `passwordHash` from all API responses (`authService.js`). |
| **Session Tokens & Cookies** | `VERIFIED` | 32-byte random tokens stored only as SHA-256 `tokenHash`; `HttpOnly; SameSite=Lax; Path=/` (+ `Secure` in `NODE_ENV=production`). |
| **Session Expiration & Logout** | `VERIFIED` | `resolveSessionSync` rejects expired (`expiresAt <= now`) and logged-out (`revokedAt != null`) sessions with `401` (`final_security_gate_tests.js` checks 6–7). |
| **CSRF Protection** | `VERIFIED` | Double-submit `orbit_csrf` cookie + `X-CSRF-Token` header enforced on mutating cookie-authenticated requests (`403 CSRF_INVALID` on missing/wrong token). |
| **Production CORS Allowlist** | `FIXED AND VERIFIED` | `server/index.js` previously allowed any `Origin` with `credentials: true` when `CORS_ORIGINS` was empty. Fixed to reject cross-origin requests in `NODE_ENV=production` unless explicitly listed in `CORS_ORIGINS`. |
| **Auth Rate Limiting** | `VERIFIED` | `registerLimiter` (`10 / 15m`) and `loginLimiter` (`20 / 15m`) return `429` (`phase3_auth_isolation_tests.js` check 7). |
| **Owner Setup Protection** | `FIXED AND VERIFIED` | `POST /api/auth/setup-owner` in `server/routes/authRoutes.js` now requires `ORBIT_OWNER_SETUP_SECRET` when `NODE_ENV=production` (`403` otherwise), preventing public-internet claiming races. |
| **Demo Account Restrictions** | `FIXED AND VERIFIED` | `usr_demo` uses isolated synthetic `userWorkspaces.usr_demo` and is blocked (`403`) from global catalog sync (`POST /api/opportunities/sync`). |
| **Judge0 URL Redaction** | `FIXED AND VERIFIED` | `getJudgeCapabilities()` in `server/services/judgeService.js` no longer exposes `JUDGE0_URL` in API responses. |
| **Workspace Array Shape (`codeDrafts`)** | `FIXED AND VERIFIED` | Fixed `codeDrafts: {}` -> `[]` in `authService.js` and `db.js` (`ensureUserWorkspace`), eliminating `(db.codeDrafts || []).filter is not a function` on `/api/prep/problem/:id`. |

---

## 2. Cross-User Isolation Test Matrix (`tests/final_security_gate_tests.js`)

| # | Scenario | Result | Classification |
|---|---|---|---|
| 1 | User A cannot read or `PATCH` User B's application (`404`) | **PASS** | `VERIFIED` |
| 2 | User A cannot download User B's original resume by ID (`404`) | **PASS** | `VERIFIED` |
| 3 | User A cannot modify User B's learning plan lifecycle by ID (`404`) | **PASS** | `VERIFIED` |
| 4 | User A cannot retrieve User B's code submission (`0` leaked) | **PASS** | `VERIFIED` |
| 5 | Demo user blocked from owner/global sync (`403`) | **PASS** | `VERIFIED` |
| 6 | Expired session rejected (`401`) | **PASS** | `VERIFIED` |
| 7 | Missing/invalid `X-CSRF-Token` rejected (`403`) and logged-out session rejected (`401`) | **PASS** | `VERIFIED` |
| 8 | Production startup refuses to run without `DATABASE_URL` | **FIXED AND VERIFIED` | `FIXED AND VERIFIED` |

---

## 3. PostgreSQL, Migration & File Storage Findings

- **PostgreSQL Fail-Fast (`server/index.js`):** Added `validateProductionStartupConfig()` so `NODE_ENV=production` refuses to start without `DATABASE_URL` (unless `ORBIT_ALLOW_JSON_IN_PROD=true` is explicitly set for local staging).
- **Neon PostgreSQL 17 Integrity:** Re-verified live connection (`tests/phase2_db_and_storage_tests.js` check 4) with `opps: 6635`, `cmps: 1056`, `apps: 3` intact. Schema uses 18 relational tables, FKs, unique constraints, partial indexes, and `pg.Pool` SSL + transactional migrations (`001_initial_schema.sql`).
- **Storage Security (`server/services/storageService.js`):** `VERIFIED` — 10 MB upload cap, MIME + magic-byte signature validation (`%PDF`, `PK\x03\x04`), user-scoped keys (`<userId>/<category>/...`), `verifyStorageOwnership()`, path-traversal guard, and private S3 SigV4 support (`LocalStorageProvider` / `S3StorageProvider`).

---

## 4. Test & Build Results (Post-Final Edit)

| Check | Outcome | Details |
|---|---|---|
| `node tests/final_security_gate_tests.js` | **PASS** (`8/8`) | Cross-user isolation, CSRF, expired/logged-out sessions, demo restriction, prod DB fail-fast. |
| `node --env-file=.env tests/phase2_db_and_storage_tests.js` | **PASS** (`4/4`) | Storage validation/isolation + live Neon PostgreSQL counts (`6635` opps, `1056` companies, `3` apps). |
| `npm test` (all 13 suites) | **PASS** (`13/13` suites, `0` failures) | Exit code `0` (`3m46s`). |
| `npm run build` | **PASS** | Exit code `0` (`1626` modules transformed in `19.12s`). |

---

## 5. Secrets & Git Hygiene Results

- **Tracked Files & `.gitignore`:** `.env`, `data/database.json`, `server/uploads/`, `backups/`, `dist/`, and `node_modules/` are all excluded by `.gitignore` and **not tracked** in Git.
- **Secret History Finding (`BLOCKED` until rotated):**
  - `git grep` found a Neon database password substring inside `tests/phase5_demo_e2e_acceptance.js:40` (introduced in local commit `55d2811`).
  - **Working-tree fix applied:** Replaced with a generic regex (`!/npg_[A-Za-z0-9]{10,}/`) in `tests/phase5_demo_e2e_acceptance.js`.
  - **Action Required Before Push:** Because commit `55d2811` remains in local Git history (preserved per gate rules), **rotate the `neondb_owner` password in the Neon Console** (and update `.env`) before pushing to GitHub, OR rewrite/squash local commit `55d2811` before pushing.

---

## 6. Files Changed in This Gate

- [`server/index.js`](file:///C:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/index.js) — Strict production CORS, demo user guard on `/api/opportunities/sync`, and `validateProductionStartupConfig()` fail-fast.
- [`server/routes/authRoutes.js`](file:///C:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/routes/authRoutes.js) — Require `ORBIT_OWNER_SETUP_SECRET` for `/api/auth/setup-owner` in production.
- [`server/services/judgeService.js`](file:///C:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/services/judgeService.js) — Redact `JUDGE0_URL` from `getJudgeCapabilities()`.
- [`server/services/authService.js`](file:///C:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/services/authService.js) & [`server/db.js`](file:///C:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/db.js) — Fix `codeDrafts: []` array shape in isolated workspaces.
- [`tests/phase5_demo_e2e_acceptance.js`](file:///C:/Users/TANOOJ/OneDrive/Desktop/new_paing/tests/phase5_demo_e2e_acceptance.js) — Remove secret substring and add `ORBIT_ALLOW_JSON_IN_PROD=true` for temp staging test.
- [`tests/final_security_gate_tests.js`](file:///C:/Users/TANOOJ/OneDrive/Desktop/new_paing/tests/final_security_gate_tests.js) — New 8-check cross-user isolation & security boundary suite.

---

## 7. Exact GitHub Push Readiness

**VERDICT: `BLOCKED`** (1 required action before `git push`):  
Rotate the Neon `neondb_owner` password (because a substring of it exists in preserved local commit `55d2811` inside `tests/phase5_demo_e2e_acceptance.js`) before pushing `main` to GitHub. All application security controls, tenant isolation checks, PostgreSQL integrity, and automated tests (`13/13` suites + `final_security_gate_tests.js` `8/8` + `npm run build`) are **VERIFIED**.
