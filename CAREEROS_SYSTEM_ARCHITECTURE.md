# CAREEROS — SYSTEM ARCHITECTURE

## 1. High-Level Architecture

CareerOS is a full-stack career intelligence, ATS-tailored resume engineering, and interview preparation platform built with React 18, Vite, Node.js, Express, PostgreSQL 17 (Neon), and Judge0 CE 1.13.1.

```mermaid
flowchart TB
    User["Candidate Browser (React 18 + Vite + Monaco)"] -->|HTTPS + Cookies + X-CSRF-Token| Proxy["Caddy / Reverse Proxy"]
    Proxy --> API["Express API Server (server/index.js)"]
    API --> Auth["Auth & Isolation (scrypt, Sessions, AsyncLocalStorage)"]
    API --> Discovery["Job Discovery & SyncSchedulerService"]
    API --> Resume["Resume Intelligence (PDF/DOCX Parse, Tailor, Export)"]
    API --> Prep["DSA Planner, Daily Challenges & Revision Engine"]
    Discovery --> Adapters["38 Registered Sources (Greenhouse, Lever, Ashby, SmartRecruiters, Public Feeds)"]
    Prep --> Judge0["Judge0 CE 1.13.1 (C++17, C++20, Python 3, Java)"]
    API --> DB["PostgreSQL 17 (Neon) + JSON Atomic Store"]
    Resume --> Storage["StorageService (Local Persistent Volume / S3 SigV4)"]
```

## 2. Job Ingestion & Verification Pipeline

```mermaid
flowchart LR
    Tick["SyncSchedulerService (5-min tick + tickInFlight lock)"] --> Due["Select Due Sources (backoff-aware)"]
    Due --> Fetch["Adapter Fetch (Greenhouse / Lever / Ashby / SmartRecruiters)"]
    Fetch --> Norm["Normalize Title, URL, Location, EmploymentType"]
    Norm --> Dedup["Deduplicate by Normalized URL + Company + Title"]
    Dedup --> Verify["LinkVerifier + SSRF Guard + Eligibility Classifier"]
    Verify --> Persist["Persist Opportunities + SourceHealth + SyncRun"]
```

## 3. Coding Submission & Judge0 Execution Pipeline

```mermaid
sequenceDiagram
    participant UI as CodingWorkspace (Monaco)
    participant API as Express (/api/prep/problem/:id/submit)
    participant PS as practiceService
    participant JS as judgeService
    participant J0 as Judge0 CE 1.13.1

    UI->>API: POST code, language (C++17/C++20/Python/Java)
    API->>PS: submitPracticeAttempt(db, problemId, payload)
    PS->>JS: executeCodeSubmission(visible + hidden testCases)
    JS->>J0: POST /submissions (function driver + stdin)
    J0-->>JS: Status, stdout, stderr, time, memory
    JS-->>PS: Verdict (ACCEPTED / WRONG_ANSWER / COMPILE_ERROR / JUDGE_UNAVAILABLE)
    Note over PS: Strip hidden inputs/outputs; skip failed-attempt count on JUDGE_UNAVAILABLE
    PS-->>API: Aggregate visible + hidden summary
    API-->>UI: Render verdict without remounting editor
```
