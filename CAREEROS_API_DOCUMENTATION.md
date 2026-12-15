# CAREEROS — API DOCUMENTATION

All user-private `/api/*` endpoints require a valid `orbit_session` cookie (plus `X-CSRF-Token` on `POST`, `PUT`, `PATCH`, `DELETE`) or `Authorization: Bearer <token>`.

## Authentication (`/api/auth`)
- `GET /api/auth/me` — Returns `{ authenticated, user, csrfToken, ownerInitialized }`.
- `POST /api/auth/register` — Registers a new isolated user (`email`, `password`, `displayName`). Rate-limited (`10 / 15m`).
- `POST /api/auth/login` — Authenticates credentials and sets `HttpOnly` session + CSRF cookies. Rate-limited (`20 / 15m`).
- `POST /api/auth/demo` — Launches isolated `usr_demo` session with synthetic data.
- `POST /api/auth/setup-owner` — One-time initialization to claim `usr_101` owner account if unclaimed.
- `POST /api/auth/logout` — Revokes active session and clears cookies.

## Health & Discovery
- `GET /api/health` — Public health probe (`status`, `persistenceMode`, `schedulerRunning`, `judge0`).
- `GET /api/opportunities` — Filterable opportunity catalog (`role`, `location`, `eligibility`, `workMode`).
- `POST /api/opportunities/sync` — Triggers manual ingestion across enabled ATS/feed adapters.
- `GET /api/stats` — Dashboard KPIs, `upcomingDeadlines`, and source health summary.
- `GET /api/reminders` / `POST /api/reminders/dismiss` — Deadline reminders (`<= 7 days`, IST).

## Applications & Resume Intelligence
- `GET /api/applications` / `POST /api/applications` / `PATCH /api/applications/:id` — Pipeline tracking.
- `POST /api/applications/intent` — Records `Apply Now` click without prematurely marking `Applied`.
- `GET /api/resume` — Lists user's original resumes, tailored copies, and immutable submitted archives.
- `POST /api/resume/upload` — Uploads and structurally parses PDF/DOCX resume (`validateUploadFile`).
- `POST /api/resume/jd/extract-url` — SSRF-safe job description extraction from public URLs.
- `POST /api/resume/tailor` — Generates requirement-to-evidence tailored copy + 8-dimension ATS score.
- `GET /api/resume/tailored/:id/download?format=pdf|docx` — Exports synchronized PDF/DOCX from saved content.

## Preparation, DSA & Judge0 (`/api/prep`)
- `GET /api/prep/judge/health` — Checks live Judge0 CE connectivity and supported languages.
- `GET /api/prep/plans` / `POST /api/prep/plans` — Personalized DSA, CS, and System Design learning plans.
- `GET /api/prep/daily-challenge` — Daily challenge scoped strictly to learned topics.
- `POST /api/prep/problem/:id/run` — Executes code against custom `stdin` or visible sample cases via Judge0.
- `POST /api/prep/problem/:id/submit` — Executes visible + hidden tests via Judge0 without exposing hidden inputs/outputs.
- `GET /api/prep/revisions` / `POST /api/prep/notes` — Spaced-repetition revision schedules and note-grounded review.
