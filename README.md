<p align="center">
  <img src="public/career-os-logo.svg" alt="CareerOS Logo" width="420" />
</p>

# CareerOS — AI-Powered Career Operating System

> **Your Career. Your Intelligence. Your Growth.**

An AI-powered career operating system for intelligent job discovery, resume optimization, application tracking, and personalized interview preparation—built with **React 18**, **Vite**, **Node.js**, **Express**, **PostgreSQL 17 (Neon)**, and **Judge0 CE 1.13.1**.

## Problem Statement
Job seekers and SDE candidates normally fragment their workflow across job boards, spreadsheets, generic resume editors, and separate coding judges—losing track of deadlines, which resume version was submitted where, and which CS/DSA concepts still need revision. **CareerOS** unifies job discovery, evidence-grounded resume tailoring, application tracking, and isolated code execution in one multi-user workspace.

## Core Features
- **Multi-Source Job & Internship Discovery:** Normalizes, deduplicates, and verifies listings across 38 configured ATS/feed sources (Greenhouse, Lever, Ashby, SmartRecruiters, public feeds) with `Asia/Kolkata` deadline reminders and direct **Apply Now** intent tracking.
- **Resume Intelligence & ATS Tailoring:** Structure-aware PDF/DOCX parser with stable IDs (`edu_1..N`, `proj_1..N`), 11-category JD analysis, 8-dimension compatibility scoring without skill fabrication, Before/After diff editor, synchronized PDF/DOCX export, and immutable submitted archives.
- **DSA Planner, CS Fundamentals, System Design & Daily Challenges:** 32-topic curriculum across 16 modules, learned-topic-gated Daily Challenges, spaced-repetition Revision Center, and Applied Job Prep mock interviews.
- **Isolated Judge0 Code Execution:** Monaco editor supporting `C++17`, `C++20`, `Python 3`, and `Java` with function drivers, custom `stdin`, and hidden server-side test cases.
- **Multi-User Auth & Data Isolation:** `scrypt` password hashing, `HttpOnly` sessions, CSRF protection, rate limiting, `AsyncLocalStorage` workspace isolation, and a one-click **Demo Account** with synthetic data.

## Technology Stack
- **Frontend:** React 18, Vite 5, Tailwind CSS, Monaco Editor (`@monaco-editor/react`), Lucide Icons
- **Backend:** Node.js 24, Express 4, `pg` (PostgreSQL 17), `multer`, `pdf-parse`, `mammoth`, `pdfkit`, `docx`
- **Execution & Infrastructure:** Docker, Judge0 CE 1.13.1 (PostgreSQL + Redis), Caddy HTTPS reverse proxy, Neon PostgreSQL, Local / S3 SigV4 storage

## Architecture & Engineering Decisions
- [System Architecture & Mermaid Diagrams](CAREEROS_SYSTEM_ARCHITECTURE.md)
- [Database Design & Migration](CAREEROS_DATABASE_DESIGN.md)
- [Security Design](CAREEROS_SECURITY_DESIGN.md)
- [API Documentation](CAREEROS_API_DOCUMENTATION.md)
- [Deployment Guide](CAREEROS_DEPLOYMENT_GUIDE.md)
- [Interview Preparation & 30+ Q&As](CAREEROS_INTERVIEW_PREPARATION.md)

## Quick Local Setup
```bash
npm install
cp .env.example .env
# Optional: start local Judge0 CE containers
docker compose -f judge0/docker-compose.yml up -d
# Start backend (:5000) + frontend (:3000)
npm run dev
```

## Demo Access
Start CareerOS and click **Try Live Demo Account (Synthetic Data)** on the sign-in screen (`POST /api/auth/demo`) to explore an isolated candidate workspace without exposing owner data.

## Testing
```bash
npm test
npm run build
```

## Known Limitations
- Route handlers still hydrate per-user state via `server/db.js` alongside PostgreSQL relational persistence; high-concurrency multi-replica scaling will benefit from migrating every route to direct async SQL queries.
- Public cloud VPS deployment (`docker-compose.prod.yml`) requires external VPS + S3 credentials and explicit deployment authorization.

## License
[MIT](LICENSE)
