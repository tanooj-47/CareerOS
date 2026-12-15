# Orbit — Resume Intelligence, ATS Analysis & Job-Specific Resume Studio Implementation Report

## 1. Features Implemented

### A. Career Section — Immutable Original Resume Library
- Multi-resume management under **Career Intelligence & Tools -> Resume Intelligence & ATS (`Resume Library`)**, integrated into Orbit's existing navigation without duplicating pages (`src/pages/ResumeIntelligence.jsx`, `src/components/Sidebar.jsx`).
- Supports PDF (`.pdf`), DOCX (`.docx`), plain text (`.txt`), and Markdown (`.md`) uploads via `multipart/form-data` (`multer`) as well as pasted resume text (`POST /api/resume/upload`).
- Displays original filename, upload date, file type, file size, master/default status, extraction status badge (`Extracted`, `Partial`, or `Failed`), and extracted candidate signals (`name`, `email`, `phone`, `degree`, `institution`, `graduationDate`, `cgpa`).
- Strictly preserves factual integrity: missing or unextracted fields display `"Not found in resume"` instead of fabricating data.
- Supports renaming, setting default/master original, previewing extracted text & structured resume view (`GET /api/resume/originals/:id/preview`), downloading the untouched original binary (`GET /api/resume/originals/:id/download`), manually replacing/updating an original (`POST /api/resume/originals/:id/replace`), correcting extracted metadata overrides (`PATCH /api/resume/originals/:id`), and explicit deletion (`DELETE /api/resume/originals/:id`).

### B. Real General ATS Resume Analyzer (8 Explained Dimensions)
- Multi-dimensional general ATS analyzer (`evaluateGeneralAts` in `server/services/resumeService.js`, rendered in `ResumeIntelligence.jsx -> ATS Analyzer` and triggerable via `POST /api/resume/originals/:id/analyze`).
- Computes an overall estimated score (0–100) clearly labeled as Orbit's estimated ATS compatibility assessment across **8 explicit dimensions**:
  1. Contact & Header Completeness
  2. Section Completeness
  3. Technical Skills Coverage
  4. Role Alignment
  5. Experience & Project Impact
  6. Quantified Metrics & Evidence
  7. Action Verb Quality
  8. Structure & Readability
- Includes structured quality diagnostics (contact completeness, generic summary phrasing, passive bullets, weak verbs, missing quantified impact, short bullets, duplicate phrasing, missing dates/stack, missing education CGPA/date, sparse length) and actionable non-fabricated improvement suggestions.

### C. Job-Specific Resume Tailoring Studio & In-App Editor
- One-click tailoring launch from **Jobs**, **Internships**, **Remote Roles**, and **Opportunity Detail Drawer** (`Tailor` / `Create Tailored Resume` in `src/pages/Jobs.jsx`, `src/pages/Internships.jsx`, `src/pages/RemoteJobs.jsx`, `src/components/OpportunityCard.jsx`, `src/components/DetailDrawer.jsx`).
- Tailoring Workspace wizard creates an independent job-specific copy (`POST /api/resume/tailor`) linked strictly to one original resume and one target opportunity.
- Job-specific matcher (`analyzeResumeAgainstJob` in `server/services/resumeTailoringService.js`) scores `tailoredScore` (0–100) while **separating mandatory eligibility** (`eligibilityStatus`: `ELIGIBLE` / `INELIGIBLE` / `UNKNOWN` + concerns) from ATS compatibility, separating:
  - Matched job keywords
  - Missing required vs preferred skills
  - `profileSupportedGaps` (skills present in the candidate's Orbit profile that are missing or under-emphasized in the resume copy)
  - `unverifiedSkillGaps` (skills not evidenced in the resume or profile — warned not to fabricate)
  - Before/after section tailoring suggestions approvable individually (`POST /api/resume/tailored/:id/apply-suggestion`).
- Full split-view in-app editor + live ATS preview (`src/components/resume/TailoredResumeEditor.jsx`, `src/components/resume/ResumeDocumentPreview.jsx`) supporting Undo/Redo (`past`/`future`), lifecycle state (`Draft`, `Analyzed`, `Editing`, `Ready to Apply`, `Archived`), contact/heading, summary, categorized skills, education entries, experience/internship roles + bullets + reordering, projects + tech stack + bullets + reordering, certifications, achievements, custom sections, section reordering, version history snapshots (`tailoredResumeVersions`), and live PDF/DOCX export (`GET /api/resume/tailored/:id/download?format=pdf|docx`).

### D. Confirmed Application Submission, Immutable Archive & Pipeline Integration
- External **Apply** links in the studio (`employerUrl`) open the actual verified employer URL without automatically marking the opportunity as Applied.
- Explicit user submission confirmation modal (`"I've submitted this application"` -> `POST /api/applications/confirm-submission`) atomically:
  1. Verifies job consistency (HTTP `409 Conflict` cross-job guard if `opportunityId` mismatches the tailored copy's `opportunityId`) and guards against duplicate archiving.
  2. Freezes an immutable binary file snapshot in `archives/` and frozen JSON/text snapshot in `submittedResumeArchives`.
  3. Moves the active tailored working copy out of the active workspace (`activeInWorkspace: false`, `lifecycleStatus: 'Archived'`).
  4. Links the archive to an existing matching application or creates/updates the application stage to `Applied` inside the Application Pipeline (`src/pages/Applications.jsx`).
- **Applications (`Submitted History` & `Pipeline List`)**: displays submitted resume filename, timestamp, ATS score at submission, and `"View Submitted Resume"` modal showing the frozen read-only `ResumeDocumentPreview` plus `"Download Exact Snapshot"` (`GET /api/resume/archives/:archiveId/download`). Legacy applications without recorded submission archives show `"Not recorded"` and allow attaching/archiving (`POST /api/applications/:id/attach-resume`) or launching job-specific tailoring instead of misattributing current originals.
- **Dashboard Command Center (`src/pages/Dashboard.jsx`)**: displays live database-driven `resumeMetrics` (`GET /api/stats`) covering stored originals, active tailored copies, applications with recorded resumes, submitted archives, average ATS score, and recently edited tailored drafts.

---

## 2. Files Created and Modified

### Created Files
- `server/services/documentService.js` (628 lines) — File signature/extension validation, safe path traversal containment, PDF/DOCX/TXT/MD text extraction, plain-text rendering, and single-column PDF/DOCX document export.
- `server/services/resumeTailoringService.js` (379 lines) — Job requirement signal extraction, profile-aware job ATS analysis with eligibility separation, and controlled suggestion application.
- `server/routes/resumeRoutes.js` (1,209 lines) — Express API routes (`registerResumeRoutes`) for immutable originals CRUD, ATS re-evaluation, independent tailored workspace CRUD, PDF/DOCX download exports, transactional submission archiving, retroactive attachment, and immutable archive retrieval/download.
- `src/components/resume/ResumeDocumentPreview.jsx` (219 lines) — Clean single-column ATS document preview component used across the editor, preview modals, and immutable archive viewer.
- `src/components/resume/TailoredResumeEditor.jsx` (831 lines) — Interactive split-view resume editor, Undo/Redo stack, section/entry/bullet reordering, job analysis & before/after approval tabs, version restore, PDF/DOCX downloads, Apply redirect, and submission confirmation modal.
- `tests/resume_intelligence_tests.js` — Dedicated automated test suite (8 end-to-end backend/API/file-roundtrip integration tests).

### Modified Files
- `package.json` (35 lines) — Added `pdf-parse`, `mammoth`, `pdfkit`, and `docx` dependencies and appended `tests/resume_intelligence_tests.js` to `"test"`.
- `server/db.js` (717 lines) — Added `getStoragePaths()`, idempotent `migrateDatabaseSchema(db)` (`schemaVersion: 2`), and Windows OneDrive `EPERM`/`EBUSY` save fallback.
- `server/index.js` — Registered `registerResumeRoutes(app, logActivity)` and live `resumeMetrics` computation inside `GET /api/stats`.
- `server/services/resumeService.js` (744 lines) — Implemented `parseResumeStructured`, `evaluateGeneralAts` (8 dimensions + 10-category diagnostics), categorized skill extraction, and compatibility helpers (`parseResumeText`, `analyzeAtsScore`, `ROLE_KEYWORD_TAXONOMY`, `RESUME_TEMPLATES`).
- `src/App.jsx` (659 lines) — Wired `resumes`, `tailoredResumes`, `handleUploadResume`, `handleStartTailorForOpportunity`, `handleConfirmSubmission`, `handleAttachResumeToApplication`, and live resume telemetry refresh.
- `src/pages/ResumeIntelligence.jsx` (1,334 lines) — Built 4-tab studio (`Resume Library`, `ATS Analyzer`, `Tailoring Workspace`, `Templates`) plus extracted metadata override modal and original/tailored previews.
- `src/pages/Applications.jsx` (1,001 lines) — Added `Submitted History` view, immutable archive viewer/download modal, `"Not recorded"` legacy badge, and retroactive attach-resume modal.
- `src/pages/Dashboard.jsx` — Added live Resume Intelligence command center card and quick links driven by `/api/stats -> resumeMetrics`.
- `src/pages/Jobs.jsx` (525 lines), `src/pages/Internships.jsx` (549 lines), `src/pages/RemoteJobs.jsx` (212 lines), `src/components/OpportunityCard.jsx` (234 lines), `src/components/DetailDrawer.jsx` — Added `"Tailor"` / `"Create Tailored Resume"` actions forwarding the exact opportunity into `ResumeIntelligence`.

---

## 3. Database Changes and Migrations

- Handled idempotently in `migrateDatabaseSchema(db)` (`server/db.js`) with `schemaVersion: 2`.
- Preserves existing `opportunities`, `applications`, `profile`, `companies`, `recruiters`, `massHiring`, `prep`, `roadmaps`, `sources`, and `syncLogs` while adding/normalizing:
  - `originalResumes`: Canonical store of immutable source resumes (synced with legacy `resumes` collection for backward compatibility).
  - `resumeAnalyses`: General 8-dimension and job-specific ATS analysis records linked to originals and tailored copies.
  - `tailoredResumes`: Independent per-opportunity working copies (`originalResumeId`, `opportunityId`, `filename`, `filePath`, `fileType`, `editorContent`, `lifecycleStatus`, `activeInWorkspace`, `currentVersion`, `tailoredScore`, `jobAnalysis`, `submittedArchiveId`).
  - `tailoredResumeVersions`: Immutable version history snapshots created on creation, manual edits, and suggestion approvals.
  - `submittedResumeArchives`: Frozen immutable submission snapshots referencing `applicationId`, `opportunityId`, `originalResumeId`, `tailoredResumeId`, `submittedFilename`, `immutableFilePath`, `immutableContentSnapshot`, `immutablePlainTextSnapshot`, `atsScoreAtSubmission`, and `submittedAt`.
- Storage isolation via `getStoragePaths()` (`server/db.js`): uses `server/uploads/{originals,tailored,archives}` in normal mode and `server/uploads_test/{originals,tailored,archives}` when `NODE_ENV === 'test'`.

---

## 4. Parsing and Export Libraries Used

- **PDF Extraction**: `pdf-parse` (`^2.4.5`, ESM `PDFParse` class with `.getText()` and `.destroy()` cleanup).
- **DOCX Extraction**: `mammoth` (`^1.13.0`, `mammoth.extractRawText`).
- **PDF Generation / Export**: `pdfkit` (`^0.21.0`, `exportEditorContentToPdf`) generating single-column clean ATS PDFs with pagination and vector typography.
- **DOCX Generation / Export**: `docx` (`^9.16.1`, `exportEditorContentToDocx`) generating clean ATS Word `.docx` files (`Document`, `Packer.toBuffer`, `Paragraph`, `TextRun`).
- **Multipart Upload Handling**: `multer` (`^1.4.5-lts.1`) with size and file signature (`%PDF-`, `PK\x03\x04`) checks in `validateResumeFile` plus `safeResolveStoragePath` path traversal guards (`documentService.js`).

---

## 5. Original Resume Protection Strategy

1. Originals are uploaded into `server/uploads/originals/` with unique timestamped filenames and stored as immutable master metadata in `originalResumes`.
2. Creating a tailored resume via `POST /api/resume/tailor` clones `parsedContent` into a brand-new `tailoredResumes` record and renders an independent binary file under `server/uploads/tailored/`.
3. Editing, applying tailoring suggestions, reordering sections, exporting PDF/DOCX files, restoring versions, or deleting tailored copies **only mutates the specific `tailoredResumes` record and its `tailored/` files** — siblings tailored from the same original and the source `originalResumes` document/binary remain untouched.
4. Originals can only change if the user explicitly replaces (`POST /api/resume/originals/:id/replace`), edits extracted metadata overrides (`PATCH /api/resume/originals/:id`), or deletes (`DELETE /api/resume/originals/:id`).

---

## 6. Tailored Resume Lifecycle

1. **Creation**: Select any original resume + target job/internship (or click `Tailor` directly on an opportunity card/drawer) -> independent working copy initialized as `Draft` / `Editing` (`v1`).
2. **Tailoring & Versioning**: Review separated `eligibilityStatus`, matched/missing skills (`profileSupportedGaps` vs `unverifiedSkillGaps`), approve individual suggestions, or edit any section directly with Undo/Redo. Saving or applying suggestions persists `v2+` snapshots in `tailoredResumeVersions` and refreshes exported artifacts.
3. **Export & External Apply**: Download live-edited PDF or DOCX reflecting the newest editor state; click `Apply` to open the real external application URL in a new tab without prematurely changing pipeline stage.
4. **Workspace Cleanup on Confirmation**: Once `"I've submitted this application"` is confirmed, `activeInWorkspace` flips to `false` and `lifecycleStatus` becomes `Archived`, removing the draft from the active workspace while preserving full application history.

---

## 7. Application Archive Strategy

- Submission confirmation (`POST /api/applications/confirm-submission`) enforces:
  - **Cross-job integrity**: Rejects with HTTP `409` if the confirmed `opportunityId` does not match `tailored.opportunityId`.
  - **Duplicate guard**: Returns existing archive idempotently (`deduplicated: true`) if the tailored copy already produced an archive.
  - **Immutable artifact copy**: Exports/copies the exact latest tailored document into `server/uploads/archives/` and captures `immutableContentSnapshot` + `immutablePlainTextSnapshot` in `submittedResumeArchives`.
  - **Pipeline linkage**: Sets `submittedResumeArchiveId` on the `applications` row (updating or creating the `Applied` record) so future edits or deletions of originals or workspace drafts cannot alter what was submitted for that application.
- Legacy application rows created before submission tracking show `"Not recorded"` instead of guessing or silently linking current originals, and expose an explicit attach/tailor workflow (`POST /api/applications/:id/attach-resume`).

---

## 8. Test Results (`npm test`)

Ran `npm test` in Standard Sandbox after all parser and test edits:

| Suite | Result | Details |
| :--- | :--- | :--- |
| `tests/run_tests.js` | **12 PASSED, 0 FAILED** | Stats, profile/recommendations, jobs, internships, companies, recruiters, mass-hiring, applications CRUD, text resume upload, GitHub analysis (synthetic offline fallback in sandbox), prep, roadmaps |
| `tests/job_discovery_tests.js` | **21 PASSED, 0 FAILED** | SSRF link verifier guard, June 2027 eligibility & compatibility separation, ATS adapter schema & deduplication, Summer 2026/2027 regression |
| `tests/e2e_workflow_test.js` | **8 / 8 WORKFLOWS PASSED** | Profile targeting, 10-stage pipeline promotion, recruiter outreach, aptitude grading, command center stats, 12 ATS adapters sync, link verifier, strict 2027 batch filtering |
| `tests/resume_intelligence_tests.js` | **8 PASSED, 0 FAILED** | Real PDF upload & parse (including email, phone, IIIT Nagpur, BTech degree, CGPA `7.86`), real DOCX upload without overwriting PDF original, sparse `"Not found in resume"` non-fabrication, malformed PDF / `.exe` error handling, multi-copy isolation, valid PDF/DOCX exports, cross-job `409` + immutable submission archive lifecycle, live `/api/stats` `resumeMetrics` |
| **Total** | **49 / 49 CHECKS PASSED** | **Exit code 0** |

---

## 9. Build Results (`npm run build`)

- Executed `vite build` after final source edits:
  - **Result**: Exited with code `0` in `7.01s`.
  - **Output**: `1,597` modules transformed (`dist/index.html` `0.91 kB`, `dist/assets/index-MM1eH9ll.css` `41.50 kB`, `dist/assets/index-DD6GyFZA.js` `452.95 kB`).

---

## 10. Browser Verification Results

Executed headless Chrome CDP end-to-end verification against live Orbit Express (`http://localhost:5000`) + Vite (`http://localhost:3000`) with a clean pre-E2E database (`0` leftover test uploads):

- **Console errors / Page exceptions / Failed localhost HTTP requests (`>= 400`)**: `0` (`[]`, `[]`, `[]`).
- **Dashboard (`/` -> Command Center)**: `dashboardMetricsRendered: true` (Resume Intelligence telemetry card rendered live database metrics).
- **Upload & Parse (`Career -> Resume Intelligence & ATS -> Resume Library`)**: Uploaded real binary `Tanooj_E2E_Source.pdf` via `<input type="file">`:
  - `hasUploadedFilename: true`, `hasMasterBadge: true`, `hasParsedEmail: true`, `hasExtractedBadge: true`, `apiOriginalCount: 1`.
  - Extracted signals verified in browser API/DOM: `name: "Tanooj Kumar"`, `email: "tanooj.kumar@iiitn.ac.in"`, `phone: "+91 98765 43210"`, `degree: "BTech Computer Science and Engineering"`, `institution: "IIIT Nagpur"`, `graduationDate: "June 2027"`, `cgpa: "7.86"`.
  - `firstOrigAnalysisCount: 8` (Estimated ATS `88/100`).
- **ATS Analyzer Tab**: `hasDimensions: true` (`Structure & Readability`, `Technical Skills Coverage`), `hasDisclaimer: true`, `hasQualityDiagnostics: true`.
- **Job Tailoring Entry & Split Editor**: Clicked `Tailor` from `Opportunities -> Internships` -> navigated directly to tailoring wizard (`navigatedFromJobTailor: true`) -> created independent copy -> edited summary textarea -> live preview updated (`previewUpdatedLive: true`), `Save & Score` persisted changes, verified Apply URL (`https://www.google.com/about/careers/applications/jobs/results/?q=software%20engineering%20intern`), fetched `/api/resume/tailored/:id/download?format=pdf` (`%PDF-` valid header) and `?format=docx` (`10,382` bytes).
- **Submission Confirmation & Immutable Archive Flow**: Clicked `"I've submitted this application"` -> opened modal (`hasHeading: true`) -> submitted `"Confirm & Archive Submitted Resume"` -> toast confirmed archival -> active workspace decremented (`Active Tailoring Workspace (0)`, `movedOutOfWorkspace: true`) -> confirmed source original in Resume Library contained zero edits from tailored summary (`originalStillSafe: true`) -> navigated to `Opportunities -> Application Pipeline -> Submitted History` -> clicked `"View Submitted Resume"` -> verified `"Immutable Submitted Resume Snapshot"` header (`hasImmutableArchiveHeader: true`), exact edited summary text in read-only preview (`hasExactEditedSnapshotText: true`), and snapshot download link (`hasDownloadSnapshotLink: true`).
- **Clean Restoration Post-Verification**: Restored pre-E2E `data/database.json` (`1,770` opportunities, `3` applications, `0` synthetic resumes/archives), cleared all `7` temporary E2E upload files from `server/uploads/`, restarted the dev server cleanly, and verified live `/api/resume` returned `0` originals/tailored/archives.

---

## 11. Known Limitations

1. **Image-only / Scanned PDFs**: `pdf-parse` extracts text layers only; scanned image-only PDFs without an embedded text layer yield `FAILED`/`PARTIAL` status with `"Not found in resume"` placeholders (no OCR engine integrated).
2. **ATS Score Estimation**: Orbit's 8-dimension general and job-specific ATS scores evaluate parsing readability, structure, quantified evidence, profile alignment, and keyword overlap deterministically rather than replicating proprietary third-party ATS filtering rules (explicitly disclosed in the UI).
3. **Document Preview Fidelity vs DOCX Styling**: In-app preview (`ResumeDocumentPreview`) renders structured parsed content into a clean ATS layout; original binary layout styling (multi-column graphics, custom tables/fonts) is preserved untouched in `uploads/originals/` for binary download, while exported PDF/DOCX artifacts use clean single-column ATS formatting.
4. **Browser Click Coverage Scope**: End-to-end headless Chrome testing verified the full PDF upload, ATS analysis, internship-to-editor tailoring, live editing, PDF/DOCX exports, submission confirmation, and archived snapshot viewer workflow; secondary workflows (sparse resume `"Not found in resume"` rendering, DOCX upload alongside PDF, duplicate/malformed rejection, and cross-job `409` / retroactive attach API routes) were directly verified through automated integration tests (`tests/resume_intelligence_tests.js`) rather than separate browser clicks.
