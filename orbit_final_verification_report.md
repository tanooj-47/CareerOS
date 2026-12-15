# Orbit — Post-Optimization Final Verification Report

**Date:** 2026-11-26  
**Workspace:** `c:\Users\TANOOJ\OneDrive\Desktop\new_paing`  
**Verification Method:** Live Express + Vite server checks, direct Vite-proxied HTTP API integration probes (`http://localhost:3000/api/*`), headless Google Chrome DevTools Protocol (CDP) DOM & runtime inspection (`C:\Program Files\Google\Chrome\Application\chrome.exe --headless=new --remote-debugging-port=9292`), and full test/build execution (`npm test`, `npm run build`).  
*(Note: The built-in `browser` subagent terminated with an external TLS error `x509: certificate signed by unknown authority` and was not retried.)*

---

## 1. Server Startup & Configuration Results

- **Configuration Checked:**
  - [package.json](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/package.json): `dev` runs `concurrently "npm run dev:server" "npm run dev:client"` (`node server/index.js` + `vite`); `build` runs `vite build`; `test` runs `node tests/run_tests.js && node tests/job_discovery_tests.js && node tests/e2e_workflow_test.js`.
  - [vite.config.js](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/vite.config.js): Frontend listens on port `3000` with `/api` proxied to `http://localhost:5000` (`changeOrigin: true`).
- **Port Conflict Check:** `Get-NetTCPConnection -LocalPort 3000,5000` returned no existing listeners prior to startup.
- **Startup Output (`npm run dev`):**
  - Backend: `[Orbit Backend] Running on http://localhost:5000` (HTTP `200` on `http://localhost:5000/api/stats`)
  - Frontend: `VITE v5.4.21 ready in 562 ms`, `Local: http://localhost:3000/` (HTTP `200`, contains `<div id="root">`, title `Orbit — Career Intelligence & Command Center`)

---

## 2. Live API Results (Via Vite Frontend Proxy `:3000/api/*`)

All tested endpoints responded cleanly with HTTP `200` through Vite proxy (`http://localhost:3000/api/*` -> `http://localhost:5000/api/*`):

| Endpoint | HTTP Status | Observed Result |
| --- | --- | --- |
| `GET /api/stats` | `200` | Returned live aggregated metrics from `data/database.json` |
| `GET /api/profile` | `200` | Returned June 2027 BTech CSE IIIT Nagpur profile (`CGPA: 7.86`, `tanooj-47`, `tanooj_kumar`) |
| `GET /api/opportunities?limit=2500` | `200` | Returned `1770` scored and priority-ranked opportunities |
| `GET /api/recommendations` | `200` | Returned `topMatches` (`6` actionable items), `recommendedJobs`, `recommendedInternships` |
| `GET /api/applications` | `200` | Returned `3` deduplicated tracked applications |
| `PATCH /api/internships/:id/save` | `200` | Toggled and persisted bookmark state across subsequent `GET /api/internships?limit=500` |
| `POST / PATCH / DELETE /api/applications` | `201` / `200` | Verified create, duplicate deduplication (`deduplicated: true`), multi-stage update, reload persistence, and clean delete |

*(Also covered in `npm test`: `GET /api/opportunities/sources`, `POST /api/opportunities/sync`, `POST /api/opportunities/:id/verify`, `PUT /api/profile`, `GET /api/companies`, `GET /api/recruiters`, `GET /api/mass-hiring`, prep, and roadmaps.)*

---

## 3. UI Verification (Headless Chrome CDP at `1440x900`)

Visited `http://localhost:3000/` after initial data hydration (`IIIT Nagpur` visible) and navigated across every target view via UI clicks:

| View / Component | Heading Observed (`main h1`) | Layout Overflow (`scrollWidth > innerWidth`) | Verified UI Elements |
| --- | --- | --- | --- |
| **Dashboard** | `Welcome back, Tanooj Kumar` | `false` (`1434 <= 1440`) | Rendered `IIIT Nagpur`, `June 2027`, `7.86`, `Upcoming Deadlines`, `Eligibility` & `Compatibility:` pills, `Not disclosed` compensation fallback |
| **Jobs** | `Jobs Explorer` | `false` (`1434 <= 1440`) | Rendered `ELIGIBLE`/`INELIGIBLE`/`UNKNOWN` + `Compatibility: <N>/100`, `Not disclosed`, Ineligible filter card (`INELIGIBLE` + `Compatibility: 25/100`), Expired filter card (`Expired` badge + disabled Apply `<button disabled>`) |
| **Internships** | `Internships & Campus Cycles` | `false` (`1434 <= 1440`) | Rendered eligibility & compatibility badges, `Not disclosed`, `June 2027` header metadata |
| **Detail Drawer** | *(Modal overlay opened from Internships card)* | Verified in overlay | Independent `ELIGIBILITY` card & `COMPATIBILITY` breakdown (`Skills Alignment`, `Target Role Fit`), batch/deadline fields, `Apply on www.google.com` (`https://www.google.com/about/careers/applications/jobs/results/?q=software%20engineering%20intern`) |
| **Remote Jobs** | `Remote Engineering Opportunities` | `false` (`1434 <= 1440`) | Rendered separated Eligibility + Compatibility cards & `Not disclosed` |
| **Applications** | `Application Command Center (3 Tracked)` | `false` (`1440 <= 1440`) | Confirmed all 8 core stage headers present (`Saved`, `Interested`, `Applied`, `Assessment`, `Interview`, `Offer`, `Rejected`, `Withdrawn`) |
| **Profile Settings** | `Career Profile & Targeting Matrix` | `false` (`1434 <= 1440`) | Form inputs populated with `IIIT Nagpur`, `BTech Computer Science and Engineering`, `June` (`2027`), `7.86`, target roles including `Software Development Engineer (SDE)`, skills including `C++` and `AI/ML`, GitHub `tanooj-47`, LeetCode `tanooj_kumar` |

---

## 4. Defect Found and Fixed During Verification

- **Defect Discovered:** In initial live verification, [Google Software Engineering Intern (Summer 2026/2027)](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/db.js) (`opp_goog_int_2026`) was classified as `INELIGIBLE` (`graduationBatchEligibility: ["2026"]`) because the batch regex in `BaseJobSourceAdapter.extractBatchEligibility` and `recommendationService.evaluateEligibility` matched only the first year before the `/` in `Summer 2026/2027`.
- **Surgical Fix Applied:**
  - Updated paired-year regexes and parenthetical group parsing in [BaseJobSourceAdapter.js](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/services/jobSources/BaseJobSourceAdapter.js#L148-L162) and [recommendationService.js](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/server/services/recommendationService.js#L107-L119).
  - Updated `3` affected records in `data/database.json`, added regression test (`Defect regression: Summer 2026/2027 captures both 2026 and 2027 batches for eligibility`) in [job_discovery_tests.js](file:///c:/Users/TANOOJ/OneDrive/Desktop/new_paing/tests/job_discovery_tests.js#L517-L532), and re-ran live verification, `npm test`, and `npm run build`.
- **Post-Fix Result:** `opp_goog_int_2026` now parses `graduationBatchEligibility: ["2026", "2027"]` and evaluates to `ELIGIBLE` (`Compatibility: 82/100`).

---

## 5. Eligibility & Compatibility Verification Results

Concrete live API records returned by `GET /api/opportunities?limit=2500`:

| Test Case | Record (`company` — `title`) | `eligibilityStatus` | `compatibilityScore` | Reason / Classification |
| --- | --- | --- | --- | --- |
| **1. Eligible 2027 graduate** | `Google` — `Software Engineering Intern (Summer 2026/2027)` (`opp_goog_int_2026`) | `ELIGIBLE` | `82/100` | `Explicitly accepts 2027 graduation batch (listed: 2026, 2027). Experience criteria (Student / Intern) matches student/fresher level.` |
| **2. Explicitly ineligible batch** | `Google` — `Software Engineer (Early Career / University Graduate)` (`goog_swe_grad_2025`) | `INELIGIBLE` | `50/100` | `Employer explicitly requires graduation batch [2024, 2025], whereas candidate profile expects June 2027.` |
| **3. Unknown batch requirement** | `Stripe` — `Software Engineer, Intern (Summer or Winter)` (`gh_stripe_8097801`) | `UNKNOWN` | `50/100` | `Insufficient explicit criteria in posting (graduation batch not specified).` |
| **4. High skill match, ineligible** | `Stripe` — `Master's Machine Learning Engineer, Intern` (`gh_stripe_8333074`) | `INELIGIBLE` | `85/100` | `Employer restricts posting to Master's students (candidate degree: BTech Computer Science and Engineering).` *(Compatibility uncapped at 85)* |
| **5. Senior-level position** | `Stripe` — `Staff Software Engineer, Batch Compute` (`gh_stripe_8417797`) | `INELIGIBLE` | `85/100` | `Position title indicates Staff/Architect level beyond entry-level / fresher eligibility.` (`Senior-level`) |
| **6. Active internship** | `Cloudflare` — `Software Engineer Intern (2027) - London, UK` (`gh_cloudflare_8245211`) | `ELIGIBLE` | `73/100` | `VERIFIED_ACTIVE`, `Internship`, batch `["2027"]` |

---

## 6. Data Accuracy Verification Results

Across `1,770` live indexed opportunities (`GET /api/opportunities?limit=2500` & `GET /api/recommendations`):

- **Undisclosed Compensation:** `1,591` listings carry `compensation: null` (rendered as `"Not disclosed"`); `0` occurrences of legacy fabricated defaults (`20 - 35 LPA` or `50,000 - 75,000 / mo`).
- **Undisclosed Deadlines:** `1,767` listings carry `deadline: null` (rendered as `"Deadline not specified"`, never fabricated).
- **Undisclosed Batches:** `1,753` listings carry empty `graduationBatchEligibility: []` and `batch: null` (evaluated as `UNKNOWN` rather than fabricated `2025/2026/2027`).
- **Expired & Closed Filtering:** `21` listings have `verificationStatus: "EXPIRED"` (e.g., `gh_cloudflare_8300518`, `Cloudflare — Capacity Planning Engineer`); `0` expired/broken items appear in the top 10 priority-ranked results or in the `6` `topMatches` recommendations.
- **Disabled Apply Guard:** Both `OpportunityCard.jsx` and `DetailDrawer.jsx` disable Apply controls for `BROKEN_LINK`, `EXPIRED`, and `VERIFIED_CLOSED`; confirmed in headless Chrome DOM (`hasExpiredBadge: true`, `hasDisabledApplyButton: true`).

---

## 7. Application Workflow Persistence Results

Tested end-to-end against live Vite-proxied `http://localhost:3000/api/*` (and restored cleanly after verification):

- **Bookmark Toggle:** `PATCH /api/internships/gh_cloudflare_8245211/save` persisted `isSaved: true` in fresh `GET /api/internships?limit=500`, then cleanly toggled back to original `false`.
- **Pipeline Creation & Deduplication:**
  - `POST /api/applications` for temporary test item returned HTTP `201` (`appsCount` `3 -> 4`).
  - Immediate duplicate `POST /api/applications` with same `opportunityId` returned HTTP `200` with `deduplicated: true` and did **not** create a duplicate row (total stayed `4`).
- **Stage Progression, Recruiter Contact, Interview Date & Refresh Check:**
  - `PATCH` updated `stage` (`Saved` -> `Applied` -> `Interview`), `recruiterContact: "university-recruiting@cloudflare.example"`, `interviewDate: "2026-12-15"`, and `notes`.
  - Fresh `GET /api/applications` confirmed persisted stage `"Interview"`, `recruiterContact`, `interviewDate`, and `4` timeline events.
  - Temporary test application deleted via `DELETE` (`200`), cleanly restoring `applications` count to `3`.

---

## 8. Destination URL Verification (No Submissions Performed)

Verified live employer destination pages via direct HTTP `GET` and headless Chrome navigation (read-only):

1. **Cloudflare — Software Engineer Intern (2027) - London, UK** (`gh_cloudflare_8245211`):
   - Stored URL: `https://boards.greenhouse.io/cloudflare/jobs/8245211?gh_jid=8245211#app`
   - Resolved Final URL: `https://job-boards.greenhouse.io/cloudflare/jobs/8245211?gh_jid=8245211`
   - HTTP Status: `200`
   - Headless Chrome Page Title: `Job Application for Software Engineer Intern (2027) - London, UK at Cloudflare`
   - Heading (`h1`): `Software Engineer Intern (2027) - London, UK`
   - Application Form Detected: `true`; 404/Error Text Detected: `false`.
2. **Stripe — Software Engineer, Intern (Summer or Winter)** (`gh_stripe_8097801`):
   - Stored URL: `https://stripe.com/jobs/search?gh_jid=8097801#app`
   - Resolved Final URL: `https://stripe.com/careers/listing/software-engineer-intern-summer-or-winter/8097801?gh_jid=8097801`
   - HTTP Status: `200`
   - Page Title: `Stripe Careers | Software Engineer, Intern (Summer or Winter)`
   - Application Content Detected: `true`; 404 Text Detected: `false`.

---

## 9. Console, Runtime, and Network Errors

In headless Chrome CDP across all 7 inspected views (`Dashboard`, `Jobs`, `Internships`, `DetailDrawer`, `RemoteJobs`, `Applications`, `ProfileSettings`) and external Cloudflare navigation:

- **Console Errors:** `0` (`[]`)
- **Uncaught Page Exceptions:** `0` (`[]`)
- **Local API/Asset Network Errors (>= 400):** `0` application API errors (note: Chrome reported `404 http://localhost:3000/favicon.ico` on initial favicon request because no static `favicon.ico` exists in `public/`).

---

## 10. Final Automated Test Suite & Build Outputs

Both commands executed in Standard Sandbox Mode **after** the final defect fix:

- **`npm test`:** Exited `0` (**41 / 41 checks passed, 0 failed**)
  - `tests/run_tests.js`: `12 PASSED, 0 FAILED` (note: live GitHub test fell back gracefully offline for `tanoojkumar`)
  - `tests/job_discovery_tests.js`: `21 PASSED, 0 FAILED` (all 14 quality/eligibility scenarios + `Summer 2026/2027` regression check passed)
  - `tests/e2e_workflow_test.js`: `8/8 END-TO-END WORKFLOWS PASSED SUCCESSFULLY`
- **`npm run build` (`vite build`):** Exited `0` (**Built cleanly in 19.84s**)
  - `✓ 1595 modules transformed.`
  - `dist/index.html 0.91 kB | gzip: 0.52 kB`
  - `dist/assets/index-DgVeH2-H.css 37.81 kB | gzip: 6.82 kB`
  - `dist/assets/index-DcJBjXjx.js 357.64 kB | gzip: 84.06 kB`

---

## 11. Executed vs. Not Completed & Manual Browser Checklist

### Completed Verification
- Full server startup & `:3000` -> `:5000` Vite proxy check.
- Live HTTP API check across stats, profile, `1,770` opportunities, recommendations, applications, bookmark persistence, duplicate guard, stage progression, recruiter/interview fields, and clean restore.
- Headless Chrome CDP DOM inspection across Dashboard, Jobs, Internships, DetailDrawer, RemoteJobs, Applications, ProfileSettings, and Cloudflare Greenhouse destination.
- Post-fix `npm test` (`41/41`) and `npm run build`.

### Could Not Be Completed Automatedly
- Built-in `browser` subagent execution (failed at subagent TLS startup).
- Human visual confirmation of interactive drag/click modal form typing & responsive mobile viewport in a visible desktop browser window (Applications Add/Edit modal interactive form inputs and Stage `<select>` change via pointer interaction were verified via API integration & JSX/headless DOM inspection, not interactive pointer submission in a visible browser).

### Manual Browser Verification Checklist (Remaining Interactive Checks)
*(Dev server `npm run dev` is currently running on `http://localhost:3000/`)*
1. Open `http://localhost:3000/` in Chrome/Edge and confirm zero DevTools Console errors.
2. In **Career Profile**, verify fields show `IIIT Nagpur`, `June` `2027`, `7.86`, `tanooj-47`, `tanooj_kumar`; edit and save one field temporarily, confirm Dashboard & Jobs counts update, then restore it.
3. In **Jobs**, filter `Eligibility = INELIGIBLE`, sort by `Highest Compatibility`, and confirm high-match senior roles display e.g. `85/100` alongside `INELIGIBLE`.
4. In **Internships**, open **Cloudflare — Software Engineer Intern (2027)** (`ELIGIBLE`), click **Apply on boards.greenhouse.io**, and confirm the Cloudflare application form opens without submitting.
5. In **Application Pipeline**, click a card to open the edit modal, test editing **Recruiter Contact**, **Interview Date**, and moving Stage via the dropdown, reload `F5`, and confirm persistence.

---

## 12. Remaining Unresolved Issues

1. **Missing `public/favicon.ico`:** `http://localhost:3000/favicon.ico` returns HTTP `404` in browser network logs (cosmetic only).
2. **Retired Third-Party ATS Boards:** `src_greenhouse_razorpay` and `src_lever_postman` return HTTP `404` during live `Refresh Sources` sync and are isolated cleanly in `failedSources` without blocking working sources.
3. **Official Static Career Portal Entries:** Static official portal links (such as Microsoft `opp_msft_int_2026` -> `https://careers.microsoft.com/v2/global/en/home.html`) still point to general career/search pages rather than individual ATS job requisitions because those employers do not expose public Greenhouse/Lever APIs.
4. **Database Storage Engine:** Orbit uses an atomic JSON datastore (`data/database.json`) rather than SQLite (preserved per optimization constraints).
