# ORBIT — RESUME INTELLIGENCE QUALITY OVERHAUL REPORT

**Date:** 2026-12-11  
**Browser Evidence Screenshot:** `C:\Users\TANOOJ\.gemini\antigravity\brain\39f8bb2e-d608-4aa8-b464-8928187222ea\browser_evidence\c871f7a3-f0ff-4fb9-998f-f161dd2d36d3\final_step_41.png`

---

## 1. Root Causes Discovered (Phase 1 Audit)

1. **Education Splitting (`server/services/resumeService.js` `parseEducationLines`)**:
   - `if (hasInst || hasDegree || !current)` created a brand-new Education entry on every line mentioning an institution OR a degree. Multi-line entries (e.g. `IIIT Nagpur` on line 1, `B.Tech in CSE | CGPA: 7.86/10` on line 2, `Coursework:` on line 3) were split into multiple broken records with `'Not found in resume'` placeholders.
   - `extractBranchFromDegree` matched `'in resume'` inside `'Not found in resume'` (fixed with explicit sentinel guard).
2. **Project & Experience Splitting (`server/services/resumeService.js` `parseBulletsAndEntries`)**:
   - Any non-bullet line fell into `else` and created a new Project or Experience entry. In real PDFs (`Yenne_Tanooj_Kumar_Resume.pdf`), `Technologies:`, `GitHub:`, project descriptions, standalone date lines (`November 2025 – December 2025`), wrapped month headers (`January` / `2026 – February 2026`), and wrapped bullet fragments (`"retrieval."`, `"responses."`, `"coordination."`) were turned into **16 fragmented project entries** instead of **3**.
   - `SECTION_HEADER_PATTERNS` missed combined headers like `"Certifications & Achievements"`, causing certifications to leak into `projects`.
3. **Array-Index Editing & Missing Stable IDs (`TailoredResumeEditor.jsx`)**:
   - Education records lacked stable `id`s and were edited/deleted by array index (`idx`) rather than `ed.id`, with no per-record Restore button.
4. **PDF Page Breaks & Template Consistency (`documentService.js`, `ResumeDocumentPreview.jsx`)**:
   - `exportEditorContentToPdf` lacked `ensureSpace()` checks before section headers and entry titles, risking orphaned headings across page boundaries.
   - Only one hardcoded visual style existed; the 3 document templates were not wired across Preview, PDF, and DOCX.

---

## 2. Improvements Implemented

- **Normalized Data Model & Structure-Aware Parser (`server/services/resumeService.js`)**:
  - Stable IDs (`edu_1..N`, `exp_1..N`, `proj_1..N`) with `branch`, `startYear`, `additionalDetails`, `description`, `url`, `confidence`, `needsReview`, and `parsingMeta` (`overallConfidence`, `needsReviewCount`, `counts`).
  - Pre-merges wrapped month/date headers, keeps `Technologies:` / `GitHub:` / `Description:` / standalone URLs / wrapped bullet continuations attached to their parent record, deduplicates identical entries, strips `pdf-parse` `-- X of Y --` page markers, and recognizes `"Certifications & Achievements"`.
  - Verified directly on the user's real PDF (`Yenne_Tanooj_Kumar_Resume.pdf`): cleanly grouped into **2 Education entries** (`IIIT Nagpur` + `B.Tech in CSE` + `7.86/10` in `edu_1`, `Class XII: 98.5%` in `edu_2`), **3 Projects** (`Legal Case Intelligence`, `Multimodal Disaster Intelligence`, `AI Codebase Intelligence`, each with 4 bullets and extracted tech stack), and **8 Certifications**.
- **Requirement-to-Evidence Tailoring (`server/services/resumeTailoringService.js`)**:
  - Added `requirementEvidenceMap` mapping required/preferred skills and responsibilities to candidate evidence, exact section location, and action (`Highlight`, `Include if useful`, `Strengthen in bullets`, `Rewrite accurately`, or `Report gap`).
  - Respects `proj.hidden` visibility without deleting from original resume; never invents unsupported skills or metrics.
- **Structured Editor, Live Preview & PDF/DOCX Rendering (`TailoredResumeEditor.jsx`, `ResumeDocumentPreview.jsx`, `documentService.js`)**:
  - Stable-ID editing (`ed.id`, `exp.id`, `proj.id`), per-record **Restore Original**, project **Hide/Include** visibility toggle, and 3 synchronized templates (**Professional ATS**, **Modern Professional**, **Technical / Fresher**) across Live Preview, PDF (`ensureSpace()` page-break protection), and DOCX.

---

## 3. Verification Matrix

| Area / Requirement | Status | Evidence |
|---|---|---|
| Structural Parsing (Education, Projects, Experience, Certifications, Multi-page, Real PDF) | **IMPLEMENTED AND VERIFIED** | `tests/resume_structural_overhaul_tests.js` checks 1–9 (`15/15` passed) + direct parse of `Yenne_Tanooj_Kumar_Resume.pdf` (3 projects, 2 education, 8 certs). |
| Job-Specific Tailoring & Requirement-to-Evidence Mapping | **IMPLEMENTED AND VERIFIED** | `tests/resume_structural_overhaul_tests.js` checks 10–15 + live browser `Job Match & ATS` tab (`Kubernetes`/`GraphQL` flagged as gaps, never fabricated). |
| Structured Editor (Stable IDs, Per-Record Restore, Visibility, Undo/Redo) | **IMPLEMENTED AND VERIFIED** | `tests/resume_structural_overhaul_tests.js` checks 16–18 + live browser verification (`Restore Original` on Education #1, Project `Hide`/`Include`). |
| 3 Templates & Synchronized PDF/DOCX Export + Page-Break Protection | **IMPLEMENTED AND VERIFIED** | `tests/resume_structural_overhaul_tests.js` checks 19–21 + live browser `Modern Professional` preview switch + `200 OK` PDF & DOCX downloads. |
| Versioning, Immutable Archives & Applied Jobs Integration | **IMPLEMENTED AND VERIFIED** | `tests/resume_structural_overhaul_tests.js` checks 22–25 + `Yenne_Tanooj_Kumar_Resume.pdf` preserved intact in Resume Library. |
| All Resume Test Suites (`resume_intelligence_tests`, `resume_and_deadline_tests`, `resume_structural_overhaul_tests`) | **IMPLEMENTED AND VERIFIED** | All 3 suites passed (`0` failures). |
| Production Build (`npm run build`) | **IMPLEMENTED AND VERIFIED** | Exited `0` (`1625` modules transformed). |
| Unrelated Pre-Existing Suite Note (`phase2_internship_and_judge_tests.js` B2) | **PARTIALLY VERIFIED** | 10/11 suites in `npm test` passed; `phase2_internship_and_judge_tests.js` B2 (local `g++` subprocess when `ORBIT_ENABLE_LOCAL_COMPILER=true`) failed on this Windows host (live code execution uses Judge0 CE 1.13.1 instead). |

---

## 4. Remaining Limitations

1. **Pre-existing Parsed Records in `database.json`**: Existing `originalResumes` uploaded before this overhaul retain their previously saved `parsedContent` JSON unless re-uploaded or reparsed.
2. **Tailored Working Copy Deletion in UI**: Users can archive a tailored working copy via `Lifecycle Status: Archived`, though a dedicated Delete button on Active Tailoring Workspace cards is not currently exposed in the UI.
3. **Preview Header Badge Width**: On very long working-copy filenames at `1280x800`, the right-aligned template badge in `ResumeDocumentPreview` can clip slightly at the right edge.
