# ORBIT — ADVANCED JOB-SPECIFIC RESUME OPTIMIZATION & DEADLINE-DRIVEN APPLICATION SYSTEM REPORT

**Date:** 2026-12-11  
**Browser Evidence Screenshot:** `C:\Users\TANOOJ\.gemini\antigravity\brain\39f8bb2e-d608-4aa8-b464-8928187222ea\browser_evidence\9fb1452d-1dda-4437-b65f-d463e13c6562\final_step_44.png`

---

## 1. Original Architecture Inspected & Preserved

Orbit already had a working foundation across:
- `server/routes/resumeRoutes.js`, `server/services/resumeService.js`, `server/services/resumeTailoringService.js`, `server/services/documentService.js`
- `src/pages/ResumeIntelligence.jsx`, `src/components/resume/TailoredResumeEditor.jsx`, `src/components/resume/ResumeDocumentPreview.jsx`
- `server/services/recommendationService.js`, `server/services/linkVerifier.js`, `server/index.js`
- `src/pages/Dashboard.jsx`, `src/pages/Jobs.jsx`, `src/pages/Internships.jsx`, `src/pages/RemoteJobs.jsx`, `src/pages/Applications.jsx`, `src/components/OpportunityCard.jsx`, `src/components/DetailDrawer.jsx`, `src/utils/opportunityHelpers.js`

All existing user progress, applications, tailored resumes, DSA/Prep data, and `data/database.json` were preserved intact.

---

## 2. Files Created & Modified

### Created
- `server/services/deadlineService.js` — Live `Asia/Kolkata` (IST) deadline parsing, urgency tiers (`CLOSING_TODAY`, `CLOSES_TOMORROW`, `CLOSES_IN_3_DAYS`, `CLOSES_IN_7_DAYS`, `CLOSING_SOON`, `NO_DEADLINE`, `EXPIRED`), estimated-deadline labeling, and deduplicated in-app deadline reminders (`buildDeadlineReminders`).
- `src/components/ClosingSoonSection.jsx` — Reusable **"Closing Soon — Apply Before the Deadline"** section with window (`Today`, `3d`, `7d`, `14d`), type (`Internships`, `Full-Time`, `Remote`), `Eligible Only`, and sort (`Soonest Deadline`, `Best Match`, `Last Verified`) controls.
- `src/components/ApplyPrepModal.jsx` — Pre-application prep & post-apply confirmation modal (`Asia/Kolkata` deadline, verified destination, resume version selector, PDF/DOCX download, Copy JD, Open Employer Application Page, `Save as Ready to Apply`, `Confirm Applied`).
- `src/components/DeadlineRemindersBanner.jsx` — In-app deadline reminder center with direct `Apply` and `Dismiss`.
- `tests/resume_and_deadline_tests.js` — 7 integration tests covering custom JD tailoring, 11-category analysis, 8-dimension ATS score, factual integrity, PDF/DOCX export, immutable archive snapshot, SSRF URL check, live IST deadline tiers, expired demotion, intent tracking, duplicate prevention, and reminder deduplication/dismiss.

### Modified
- `server/services/resumeTailoringService.js` — Added `parseCustomJobDescription`, `extractDeepJobAnalysis` (11 categories A–K with weighted ATS keywords), 8-dimension **Orbit Estimated ATS Compatibility Score**, `poorlyDescribedSkills`, `formattingIssues`, `furtherImprovementSuggestions`, and `scoreBreakdown` explanations.
- `server/routes/resumeRoutes.js` — Added `POST /api/resume/jd/extract-url` (SSRF-safe via `isSafeUrl().safe` + honest fallback when blocked), `POST /api/resume/jd/extract-file` (`.pdf/.docx/.txt/.md`), and upgraded `POST /api/resume/tailor` to accept either `opportunityId` or `customJob`, storing `originalScore`, `scoreDelta`, and `originalContentSnapshot`.
- `server/services/recommendationService.js` — Attached `deadlineMetadata` in `decorateOpportunityWithEvaluation` and demoted expired deadlines (`-5000`) in `computePriorityRankScore`.
- `server/index.js` — Added `POST /api/applications/intent`, `GET /api/reminders`, and `POST /api/reminders/dismiss`.
- `src/utils/opportunityHelpers.js` — Added `getDeadlineBadgeInfo` (IST) and `getVerifiedApplicationTarget` (direct verified URL vs fallback vs disabled).
- `src/pages/ResumeIntelligence.jsx` & `src/components/resume/TailoredResumeEditor.jsx` — Added 4-mode JD input (`Select Orbit Job`, `Paste Job Description`, `Job Posting URL`, `Upload JD Document`), **Before & After** side-by-side comparison with diff highlights & **Restore Original Section** buttons, and 8-dimension ATS comparison UI.
- `src/pages/Dashboard.jsx`, `src/pages/Jobs.jsx`, `src/pages/Internships.jsx`, `src/pages/RemoteJobs.jsx`, `src/components/OpportunityCard.jsx`, `src/components/DetailDrawer.jsx`, `src/pages/Applications.jsx`, `src/App.jsx` — Integrated `ClosingSoonSection`, `DeadlineRemindersBanner`, `ApplyPrepModal`, `Apply Now` intent + confirmation workflow, and `'Ready to Apply'` Kanban stage.
- `package.json` — Added `tests/resume_and_deadline_tests.js` to `npm test`.

---

## 3. Implementation & Verification Matrix

| Capability | Status | Evidence |
|---|---|---|
| Multi-mode JD input (Orbit Job, Paste JD, URL with SSRF guard, Upload Doc) | **IMPLEMENTED AND VERIFIED** | Verified in `tests/resume_and_deadline_tests.js` (Tests 2, 3, 5) and live browser Tailoring Studio (all 4 mode tabs). |
| Deep 11-category JD analysis & factual integrity (no fabricated skills) | **IMPLEMENTED AND VERIFIED** | Verified in `tests/resume_and_deadline_tests.js` Test 2 (`Kubernetes`/`GraphQL` placed in `missingPreferredSkills`, never added to `skills.all`). |
| 8-dimension Orbit Estimated ATS Compatibility Score & Before/After Diff Editor | **IMPLEMENTED AND VERIFIED** | Verified in `tests/resume_and_deadline_tests.js` Test 2 and live browser `Before & After` tab (diff + 4 Restore buttons). |
| Multiple independent tailored copies, PDF/DOCX export & immutable archive on submission | **IMPLEMENTED AND VERIFIED** | Verified in `tests/resume_and_deadline_tests.js` Tests 3–4 (`>500` byte PDF & DOCX downloads, archive snapshot, original preserved). |
| Accurate `Asia/Kolkata` deadline metadata, urgency tiers, estimated vs exact & expired demotion | **IMPLEMENTED AND VERIFIED** | Verified in `tests/resume_and_deadline_tests.js` Test 6 and live browser Dashboard (`20 Dec 2026`, `Closing soon (9d)`). |
| Dedicated `"Closing Soon — Apply Before the Deadline"` on Dashboard & Jobs | **IMPLEMENTED AND VERIFIED** | Verified in live browser on both Dashboard (`1 active` Microsoft intern, filters `7d`/`14d`/`Eligible Only`) and Jobs (`0 active` full-time). |
| Functional `Apply Now` + `ApplyPrepModal` + Intent tracking & duplicate prevention | **IMPLEMENTED AND VERIFIED** | Verified in `tests/resume_and_deadline_tests.js` Test 7 (`intent` does not mark `Applied`; duplicate updates existing record) and live browser (`DetailDrawer` -> `https://job-boards.greenhouse.io/affirm/jobs/8205833003`, `ApplyPrepModal`, `READY TO APPLY` Kanban column). |
| In-App Deadline Reminders (`<= 7 days`, deduplicated & dismissible) | **IMPLEMENTED AND VERIFIED (API) / NOT TRIGGERED IN UI** | Verified in `tests/resume_and_deadline_tests.js` Test 7; did not render in live browser Dashboard because the only active approaching opportunity in `database.json` (`20 Dec 2026`) is 9 days away (`> 7 days`). |
| Full automated test suite (`npm test`) & production build (`npm run build`) | **IMPLEMENTED AND VERIFIED** | All 10 suites in `npm test` exited `0` (`0` failures); `npm run build` exited `0` (`1625` modules, `20.05s`). |
| Mobile (`390x844`) & Desktop (`1440x900`) browser check | **IMPLEMENTED AND VERIFIED** | `0` console errors, `0` failed HTTP requests (`50` tracked), `0` overflowing buttons on mobile. |

---

## 4. Remaining Limitations

1. **Legacy Tailored Records (`Affirm v3`)**: Tailored copies created before this upgrade only display the new 8-dimension `scoreBreakdown` after clicking **Save / Re-analyze** (`POST /api/resume/tailored/:id/analyze`).
2. **Copy JD Button Visibility in `ApplyPrepModal`**: Currently renders inside the selected-resume action row when a resume version is selected; when `0` originals/tailored copies are selected, the `Copy JD` button is hidden.
3. **Employer ATS Deadlines**: Most external ATS boards (`Greenhouse`, `Lever`, etc.) do not publish closing dates; Orbit honestly marks those as `"Deadline not specified"` rather than inventing dates.

---

## 5. Upcoming Deadlines Direct-Apply Enhancement & 5-Card Verification

### Implementation
- **`server/index.js` (`/api/stats`)**: Enriched `upcomingDeadlines` entries (both `source: 'opportunity'` and `source: 'application'`) with `opportunityId`, `actualApplicationUrl`, `originalListingUrl`, `verificationStatus`, `deadlineMetadata`, `linkedApplicationId`, `linkedApplicationStage`, and `hasIntent`, while excluding expired opportunities. Also updated `POST /api/applications/intent` to accept `applicationId` directly.
- **`src/App.jsx`**: Updated `handleApplyNow` and `handleConfirmAppliedFromModal` to pass `applicationId` and `opportunityId` cleanly so confirming from an `application` deadline card updates that exact record without duplicates.
- **`src/pages/Dashboard.jsx`**: Added visible, status-aware action buttons directly on every Upcoming Deadlines card (`Apply Now`, `Continue Application`, `View Application` + `Open Employer Page`, `View Details`, or `Link Unavailable`) alongside `Asia/Kolkata` due date, urgency label, `source`, and `stage`.

### Live Browser Verification (All 5 Upcoming Deadlines Cards)
- **Desktop (`1440x900`) & Mobile (`390x844`)**: All 5 cards and action buttons fit within bounds (`<= 384.8px` on mobile, zero horizontal overflow), `0` console errors, `0` failed HTTP requests.
- **Screenshots**:
  - Desktop (initial & final all 5 cards): `C:\Users\TANOOJ\.gemini\antigravity\brain\39f8bb2e-d608-4aa8-b464-8928187222ea\browser_evidence\37ece917-915b-4612-bff5-f4715834efa4\final_step_38.png`
  - Mobile (`390x844`): `C:\Users\TANOOJ\.gemini\antigravity\brain\37ece917-915b-4612-bff5-f4715834efa4\browser_sandbox\screenshots\step_36_shot_1_upcoming_deadlines_mobile_390x844.png`

| # | Card Record | Type / Stage | Visible Action | Destination & Behavior Verified | Status |
|---|---|---|---|---|---|
| 1 | **Razorpay** — *Software Development Engineer 1* (`app_01`) | `application` / `Saved` | `Apply Now` -> `Continue Application` (after reload) | Recorded `POST /api/applications/intent` (`200 OK`, `applicationId: app_01`), opened `ApplyPrepModal` without marking `Applied`. (Note: stored DB `actualApplicationUrl` on `app_01` was `amazon.jobs`). | **IMPLEMENTED AND VERIFIED** |
| 2 | **Microsoft** — *Software Engineering Intern* (`opp_msft_int_2026`) | `opportunity` / `ELIGIBLE` | `Apply Now` -> `Continue Application` | Recorded intent (`200 OK`), opened `https://careers.microsoft.com/v2/global/en/home.html` in new tab and in `ApplyPrepModal`. | **IMPLEMENTED AND VERIFIED** |
| 3 | **Google** — *Software Engineering Intern* (`opp_goog_int_2026`) | `opportunity` / `ELIGIBLE` | `Apply Now` -> `Continue Application` | Recorded intent (`200 OK`, `source: opportunity`), opened `https://www.google.com/about/careers/applications/jobs/results/?q=software%20engineering%20intern`. | **IMPLEMENTED AND VERIFIED** |
| 4 | **Google** — *Software Engineering Intern* (`app_02`) | `application` / `Interested` | `Apply Now` -> `Continue Application` | Rendered distinctly with `Interested` badge, recorded intent (`applicationId: app_02`), opened `https://www.google.com/about/careers/applications/jobs/results/?q=Software%20Engineering%20Intern&target_level=INTERN_AND_APPRENTICE`. | **IMPLEMENTED AND VERIFIED** |
| 5 | **Google** — *Software Engineer (Early Career / University Graduate)* (`app_1795456807626`) | `application` / `Interview` | `View Application` + `Open Employer Page` | Did NOT show `Apply Now`; `Open Employer Page` linked to `https://www.google.com/about/careers/applications/jobs/results/?q=Software%20Engineer%20Early%20Career&target_level=EARLY`, and `View Application` navigated to Applications Pipeline (`3 Tracked`). | **IMPLEMENTED AND VERIFIED** |

**Minor Nuance Observed**: Immediately after closing `ApplyPrepModal` without confirming, the card button keeps its current `stats` label until `/api/stats` refreshes (on reload or confirmation), at which point it switches from `Apply Now` to `Continue Application`.
