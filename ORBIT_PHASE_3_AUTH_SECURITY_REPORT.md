# ORBIT — PHASE 3 MULTI-USER AUTHENTICATION & SECURITY REPORT

**Date:** 2026-12-15  
**Scope:** Multi-user registration, login, logout, session security, CSRF protection, rate limiting, owner setup, demo account, and per-user data isolation.

---

## 1. Authentication & Security Architecture

- **Password Hashing (`server/services/authService.js`):**
  - Uses Node.js built-in `crypto.scryptSync` with 16-byte random salt (`scrypt$<salt>$<hex>`) and constant-time `crypto.timingSafeEqual` verification; minimum 8-character password enforced.
- **Session Management & Cookies (`server/middleware/authMiddleware.js`):**
  - 32-byte cryptographically random session token stored only as SHA-256 `tokenHash` (7-day TTL, explicit `revokedAt` on logout).
  - Delivered via `HttpOnly; SameSite=Lax; Path=/` cookie (`orbit_session`, plus `Secure` in `NODE_ENV=production`).
- **CSRF Protection:**
  - Per-session random `csrfToken` issued in `orbit_csrf` cookie and validated via `X-CSRF-Token` header on mutating cookie-authenticated requests (`403 CSRF_INVALID` when missing/mismatched).
  - `src/main.jsx` automatically attaches `credentials: 'include'` and `X-CSRF-Token` for `/api/*` requests.
- **Rate Limiting (`server/routes/authRoutes.js`):**
  - `POST /api/auth/register`: 10 requests / 15 min per IP.
  - `POST /api/auth/login`, `/api/auth/demo`, `/api/auth/setup-owner`: 20 requests / 15 min per IP (`429` on excess).
- **Owner Account Initialization (`POST /api/auth/setup-owner`):**
  - Claims existing `usr_101` owner workspace only when uninitialized, without inventing default credentials.
- **Demo Account (`POST /api/auth/demo`):**
  - Issues an isolated session for `usr_demo` (`demo@orbit.dev`, `role: 'demo'`) populated with synthetic data (`Aarav Sharma (Demo)`, synthetic resume & applications). Never exposes `usr_101` private data.

---

## 2. User Data Isolation

- Implemented `AsyncLocalStorage` request-scoped context (`server/services/authContext.js`) combined with a user-scoped workspace proxy in `server/db.js` (`createScopedDatabaseView`).
- Private collections (`profile`, `applications`, `originalResumes`, `tailoredResumes`, `tailoredResumeVersions`, `submittedResumeArchives`, `learningPlans`, `topicProgress`, `dailyChallenges`, `codeSubmissions`, `revisionSchedules`, `studyNotes`, `codeDrafts`, `bookmarks`) are strictly scoped to `req.user.id`.
- Frontend-supplied `userId` parameters in query/body are ignored.

---

## 3. Verification (`tests/phase3_auth_isolation_tests.js`)

| # | Check | Result |
|---|---|---|
| 1 | Unauthenticated `/api/profile`, `/api/applications`, `/api/resume`, `/api/prep/plans` return `401`; `/api/health` returns `200` | **PASS** |
| 2 | User registration issues `orbit_session` + `orbit_csrf` cookies (`201`) | **PASS** |
| 3 | CSRF guard blocks cookie POST without `X-CSRF-Token` (`403`) and allows valid token (`201`) | **PASS** |
| 4 | Cross-user isolation: User B sees `0` of User A / `usr_101` records even with `?userId=usr_101` | **PASS** |
| 5 | Demo account serves isolated synthetic workspace (`Aarav Sharma (Demo)`) | **PASS** |
| 6 | Logout revokes session (`401` on subsequent request with old cookie) | **PASS** |
| 7 | Login rate limiter returns `429` on brute-force attempts | **PASS** |
| 8 | Production frontend build (`npm run build`) with `AuthGate.jsx` & `main.jsx` wrapper | **PASS** (`1626` modules) |
