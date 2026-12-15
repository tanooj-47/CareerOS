process.env.NODE_ENV = 'test';
import app from '../server/index.js';
import { EventEmitter } from 'events';
import { isSafeUrl, VERIFICATION_STATUS, classifyHttpVerificationResponse, verifyOpportunity } from '../server/services/linkVerifier.js';
import {
  evaluateEligibility,
  computeOpportunityMatch,
  decorateOpportunityWithEvaluation,
  computePriorityRankScore
} from '../server/services/recommendationService.js';
import { BaseJobSourceAdapter } from '../server/services/jobSources/BaseJobSourceAdapter.js';
import { IngestionService } from '../server/services/ingestionService.js';

function dispatch(app, method, url, body = null) {
  return new Promise((resolve) => {
    const req = new EventEmitter();
    req.method = method;
    req.url = url;
    req.headers = { 'content-type': 'application/json' };
    req.body = body || {};

    const res = new EventEmitter();
    res.statusCode = 200;
    res.headers = {};
    let responseData = '';

    res.setHeader = (key, value) => { res.headers[key.toLowerCase()] = value; };
    res.getHeader = (key) => res.headers[key.toLowerCase()];
    res.status = (code) => { res.statusCode = code; return res; };
    res.send = (chunk) => {
      if (chunk !== undefined) {
        responseData = typeof chunk === 'object' ? JSON.stringify(chunk) : String(chunk);
      }
      res.end();
      return res;
    };
    res.json = (obj) => {
      res.setHeader('content-type', 'application/json');
      responseData = JSON.stringify(obj);
      res.end();
      return res;
    };
    res.end = (chunk) => {
      if (chunk) responseData += chunk;
      let parsed = null;
      try { parsed = JSON.parse(responseData); } catch (e) { parsed = responseData; }
      resolve({ status: res.statusCode, headers: res.headers, body: parsed });
    };

    app.handle(req, res);
  });
}

async function runJobDiscoveryTests() {
  console.log("=== STARTING JOB DISCOVERY & LINK VERIFICATION TEST SUITE ===");
  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      await fn();
      console.log(`[PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`[FAIL] ${name}:`, err.message);
      failed++;
    }
  }

  // Test 1: SSRF Protection
  await test("Link Verifier SSRF Protection blocks loopback, private IPs & cloud metadata", () => {
    const loopback = isSafeUrl('http://127.0.0.1:5000/admin');
    if (loopback.safe) throw new Error("Failed to block 127.0.0.1 loopback");

    const localhost = isSafeUrl('http://localhost:3000');
    if (localhost.safe) throw new Error("Failed to block localhost");

    const awsMeta = isSafeUrl('http://169.254.169.254/latest/meta-data/');
    if (awsMeta.safe) throw new Error("Failed to block AWS metadata address");

    const private10 = isSafeUrl('http://10.0.1.5/api');
    if (private10.safe) throw new Error("Failed to block private 10.x IP");

    const publicUrl = isSafeUrl('https://boards.greenhouse.io/razorpay/jobs/5412891');
    if (!publicUrl.safe) throw new Error("Blocked legitimate public URL");
  });

  // Test 2: Mandatory Eligibility Separation
  await test("Match Engine enforces strict graduation batch constraint (2027 vs 2024)", () => {
    const userProfile2027 = {
      graduationYear: 2027,
      degree: "B.Tech in Computer Science & Engineering",
      technicalSkills: ["C++", "Python", "Java", "Data Structures", "Algorithms"]
    };

    const eligibleSummerInternship = {
      title: "Software Engineering Intern (Summer 2026/2027)",
      graduationBatchEligibility: ["2026", "2027"],
      skills: ["C++", "Python", "Data Structures"]
    };

    const ineligible2024GradRole = {
      title: "Software Engineer (2024 Graduates Only)",
      graduationBatchEligibility: ["2024"],
      skills: ["C++", "Python", "Data Structures"]
    };

    const evalEligible = evaluateEligibility(eligibleSummerInternship, userProfile2027);
    if (!evalEligible.isMandatoryEligible || evalEligible.batchStatus !== "ELIGIBLE") {
      throw new Error("Failed to mark Summer 2027 internship as eligible");
    }

    const evalIneligible = evaluateEligibility(ineligible2024GradRole, userProfile2027);
    if (evalIneligible.eligibilityStatus !== "INELIGIBLE" || evalIneligible.isMandatoryEligible) {
      throw new Error("Failed to detect INELIGIBLE for 2024 graduate role");
    }

    // Compatibility score must remain uncapped and reflect skill overlap even when ineligible
    const matchIneligible = computeOpportunityMatch(ineligible2024GradRole, userProfile2027);
    if (matchIneligible.compatibilityScore < 40) {
      throw new Error(`Ineligible role compatibility should NOT be artificially capped; got ${matchIneligible.compatibilityScore}`);
    }
  });

  // Test 3: Opportunities API Query
  await test("GET /api/opportunities returns real-source opportunities with verification badges", async () => {
    const res = await dispatch(app, 'GET', '/api/opportunities');
    if (res.status !== 200 || !res.body.opportunities || res.body.opportunities.length === 0) {
      throw new Error("Failed to retrieve opportunities");
    }

    const sample = res.body.opportunities[0];
    if (!sample.actualApplicationUrl || !sample.destinationDomain || !sample.verificationStatus) {
      throw new Error("Opportunity missing destination domain or verification status");
    }
  });

  // Test 4: Opportunities Filtering by Verification Status & Source
  await test("GET /api/opportunities filters by verificationStatus and sort=best_match", async () => {
    const res = await dispatch(app, 'GET', '/api/opportunities?verificationStatus=VERIFIED_ACTIVE&sort=best_match');
    if (res.status !== 200) throw new Error("Filter request failed");

    // All returned items must be VERIFIED_ACTIVE
    const nonActive = res.body.opportunities.find(o => o.verificationStatus !== 'VERIFIED_ACTIVE');
    if (nonActive) throw new Error("Filter returned non-active opportunity");

    // Verify sort order descending
    for (let i = 0; i < res.body.opportunities.length - 1; i++) {
      if (res.body.opportunities[i].matchScore < res.body.opportunities[i + 1].matchScore) {
        throw new Error("Opportunities not sorted by best match score descending");
      }
    }
  });

  // Test 5: Source Registry API
  await test("GET /api/opportunities/sources returns enabled sources (Greenhouse, Lever, Official)", async () => {
    const res = await dispatch(app, 'GET', '/api/opportunities/sources');
    if (res.status !== 200 || !res.body.sources || res.body.sources.length === 0) {
      throw new Error("Source registry returned empty list");
    }

    const types = res.body.sources.map(s => s.type);
    if (!types.includes('greenhouse') || !types.includes('lever') || !types.includes('official')) {
      throw new Error("Source registry missing primary source types");
    }
  });

  // Test 6: Ingestion Sync Endpoint
  await test("POST /api/opportunities/sync triggers synchronization run", async () => {
    const res = await dispatch(app, 'POST', '/api/opportunities/sync');
    if (res.status !== 200 || !res.body.success || !res.body.syncRun) {
      throw new Error("Sync endpoint failed");
    }
  });

  // Test 7: Single Link Verification Endpoint
  await test("POST /api/opportunities/:id/verify executes link verification", async () => {
    const list = await dispatch(app, 'GET', '/api/opportunities');
    const firstId = list.body.opportunities[0].id;

    const res = await dispatch(app, 'POST', `/api/opportunities/${firstId}/verify`);
    if (res.status !== 200 || !res.body.verification || !res.body.verification.status) {
      throw new Error("Opportunity verify endpoint failed");
    }
  });

  const june2027Profile = {
    degree: "BTech Computer Science and Engineering",
    institution: "IIIT Nagpur",
    graduationMonth: "June",
    graduationYear: 2027,
    cgpa: 7.86,
    preferredRoles: [
      "Software Development Engineer (SDE)",
      "Software Engineer",
      "Backend Developer",
      "Full-Stack Developer",
      "AI/ML Engineer"
    ],
    technicalSkills: [
      "C++", "Python", "Java", "JavaScript", "HTML/CSS",
      "Databases", "REST APIs", "Backend development", "Full-stack development", "AI/ML"
    ],
    preferredLocations: ["Bengaluru", "Hyderabad", "Remote"]
  };

  // Test 8 (Scenario 1): Senior 6+ years role vs 2027 student -> INELIGIBLE, uncapped compatibility
  await test("Scenario 1 & 6: Senior 6+ years role is INELIGIBLE while compatibility stays uncapped", () => {
    const seniorBackend = {
      title: "Senior Backend Software Engineer",
      seniorityLevel: "Senior-level",
      experienceMinYears: 6,
      experience: "6+ years",
      roleCategory: "Backend",
      skills: ["C++", "Python", "PostgreSQL", "REST APIs", "Backend development"],
      location: "Bengaluru"
    };
    const dec = decorateOpportunityWithEvaluation(seniorBackend, june2027Profile);
    if (dec.eligibilityStatus !== "INELIGIBLE") {
      throw new Error(`Expected INELIGIBLE for 6+ yrs senior role, got ${dec.eligibilityStatus}`);
    }
    if (dec.compatibilityScore < 65) {
      throw new Error(`Expected high uncapped compatibility (>=65) for matching skills, got ${dec.compatibilityScore}`);
    }
  });

  // Test 9 (Scenario 2): 2025/2026 graduate-only full-time role -> INELIGIBLE
  await test("Scenario 2: 2025/2026 batch-restricted role is INELIGIBLE for June 2027 candidate", () => {
    const batch2025Role = {
      title: "Software Engineer - University Graduate",
      graduationBatchEligibility: ["2025", "2026"],
      seniorityLevel: "Graduate trainee",
      skills: ["Java", "REST APIs"]
    };
    const elig = evaluateEligibility(batch2025Role, june2027Profile);
    if (elig.eligibilityStatus !== "INELIGIBLE") {
      throw new Error(`Expected INELIGIBLE for 2025/2026 batch role, got ${elig.eligibilityStatus}`);
    }
  });

  // Test 10 (Scenario 3): 2027 student internship -> ELIGIBLE
  await test("Scenario 3: 2027 Software Engineering Internship is ELIGIBLE", () => {
    const intern2027 = {
      title: "Software Engineering Intern (Summer 2027)",
      opportunityType: "internship",
      seniorityLevel: "Internship",
      graduationBatchEligibility: ["2027"],
      experienceMinYears: 0,
      roleCategory: "Software Engineering",
      skills: ["C++", "Python", "REST APIs", "Databases"],
      location: "Bengaluru"
    };
    const dec = decorateOpportunityWithEvaluation(intern2027, june2027Profile);
    if (dec.eligibilityStatus !== "ELIGIBLE") {
      throw new Error(`Expected ELIGIBLE for 2027 internship, got ${dec.eligibilityStatus}`);
    }
  });

  // Test 11 (Scenario 4): Entry-level backend engineering role (2027 eligible) -> ELIGIBLE + high compatibility
  await test("Scenario 4: Entry-level Backend SDE (2027 eligible) is ELIGIBLE with high compatibility", () => {
    const entryBackend = {
      title: "Backend Developer (Entry Level)",
      opportunityType: "job",
      seniorityLevel: "Entry-level",
      graduationBatchEligibility: ["2027"],
      experienceMinYears: 0,
      roleCategory: "Backend",
      skills: ["Python", "Java", "PostgreSQL", "REST APIs", "Backend development"],
      location: "Bengaluru"
    };
    const dec = decorateOpportunityWithEvaluation(entryBackend, june2027Profile);
    if (dec.eligibilityStatus !== "ELIGIBLE" || dec.compatibilityScore < 70) {
      throw new Error(`Expected ELIGIBLE and compatibility >= 70, got ${dec.eligibilityStatus}, ${dec.compatibilityScore}`);
    }
  });

  // Test 12 (Scenario 5): Missing/undisclosed constraints -> UNKNOWN eligibility
  await test("Scenario 5: Undisclosed batch & experience produces UNKNOWN eligibility without failing", () => {
    const undisclosed = {
      title: "Software Engineer",
      opportunityType: "job",
      seniorityLevel: "Full-time",
      graduationBatchEligibility: [],
      experienceMinYears: null,
      skills: ["JavaScript", "HTML", "CSS", "REST APIs"],
      location: "Remote"
    };
    const dec = decorateOpportunityWithEvaluation(undisclosed, june2027Profile);
    if (dec.eligibilityStatus !== "UNKNOWN") {
      throw new Error(`Expected UNKNOWN eligibility when constraints missing, got ${dec.eligibilityStatus}`);
    }
    if (dec.compatibilityScore <= 0) {
      throw new Error("Expected positive skill compatibility on matching undisclosed role");
    }
  });

  // Test 13 (Scenario 7): Eligible but low compatibility role stays ELIGIBLE with low score
  await test("Scenario 7: Low-compatibility but ELIGIBLE role keeps ELIGIBLE status and low score", () => {
    const lowOverlapEligible = {
      title: "SAP ABAP Campus Trainee (2027 Batch)",
      opportunityType: "job",
      seniorityLevel: "Graduate trainee",
      graduationBatchEligibility: ["2027"],
      experienceMinYears: 0,
      roleCategory: "Other / Business",
      skills: ["SAP ABAP", "Salesforce Apex"],
      location: "Mumbai"
    };
    const dec = decorateOpportunityWithEvaluation(lowOverlapEligible, june2027Profile);
    if (dec.eligibilityStatus !== "ELIGIBLE") {
      throw new Error(`Expected ELIGIBLE, got ${dec.eligibilityStatus}`);
    }
    if (dec.compatibilityScore >= 50) {
      throw new Error(`Expected low compatibility (< 50) for zero skill/role overlap, got ${dec.compatibilityScore}`);
    }
  });

  // Test 14 (Scenario 8): Word-boundary fix ("Internals", "Internal", "International" != Internship)
  await test("Scenario 8: Word-boundary classification avoids false internship matches and 'get' bug", () => {
    const adapter = new BaseJobSourceAdapter({ id: 'test', name: 'Test' });
    const titles = [
      "Senior Software Engineer - Storage Engine, Database Internals",
      "Product Designer, Internal Tools",
      "Partner Development Manager, International Bank Partnerships"
    ];
    for (const t of titles) {
      if (adapter.classifyType(t, "") === "internship") {
        throw new Error(`Misclassified "${t}" as internship`);
      }
    }
    if (adapter.classifyType("Software Engineering Intern (2027)", "") !== "internship") {
      throw new Error("Failed to classify genuine Software Engineering Intern title");
    }
    const sen = adapter.classifySeniorityLevel("Senior Account Executive", "You will get to work with enterprise customers.", "job");
    if (sen === "Graduate trainee") {
      throw new Error("False Graduate trainee trigger on common English word 'get'");
    }
  });

  // Test 15 (Scenario 9): Non-engineering business roles ranked below eligible engineering roles
  await test("Scenario 9: Non-engineering roles classified accurately and ranked below eligible SDE roles", () => {
    const adapter = new BaseJobSourceAdapter({ id: 'test', name: 'Test' });
    const cat = adapter.classifyRoleCategory("Mid Market Account Executive", "Sales");
    if (cat !== "Non-Engineering") {
      throw new Error(`Expected Non-Engineering category, got ${cat}`);
    }
    const salesRole = decorateOpportunityWithEvaluation({
      title: "Mid Market Account Executive",
      roleCategory: cat,
      seniorityLevel: "Full-time",
      verificationStatus: "VERIFIED_ACTIVE",
      skills: []
    }, june2027Profile);
    const sdeIntern = decorateOpportunityWithEvaluation({
      title: "Software Engineer Intern (2027)",
      opportunityType: "internship",
      seniorityLevel: "Internship",
      roleCategory: "Software Engineering",
      graduationBatchEligibility: ["2027"],
      verificationStatus: "VERIFIED_ACTIVE",
      skills: ["C++", "Python", "REST APIs"]
    }, june2027Profile);
    if (computePriorityRankScore(sdeIntern) <= computePriorityRankScore(salesRole)) {
      throw new Error("Eligible SDE intern must rank higher than Non-Engineering business role");
    }
  });

  // Test 16 (Scenario 10): Deduplication merges duplicate company+title+location/canonical URL records
  await test("Scenario 10: Ingestion deduplication prevents duplicate records for identical canonical role", async () => {
    const ingestion = new IngestionService();
    const fakeDb = {
      opportunities: [
        {
          id: "dup_1",
          company: "Acme Corp",
          title: "Software Engineer Intern",
          location: "Bengaluru, India",
          opportunityType: "internship",
          roleCategory: "Software Engineering",
          actualApplicationUrl: "https://boards.greenhouse.io/acme/jobs/12345",
          skills: ["Python"]
        }
      ],
      syncHistory: []
    };
    const fakeAdapter = {
      id: "src_test_dup",
      name: "Acme Greenhouse",
      type: "greenhouse",
      enabled: true,
      fetchJobs: async () => [
        {
          id: "dup_2",
          sourceJobId: "12345",
          company: "Acme Corp",
          title: "Software Engineer Intern",
          location: "Bengaluru, India",
          opportunityType: "internship",
          roleCategory: "Software Engineering",
          actualApplicationUrl: "https://boards.greenhouse.io/acme/jobs/12345?gh_jid=12345#app",
          skills: ["Python", "C++"]
        }
      ]
    };
    ingestion.sourceRegistry = { getEnabledAdapters: () => [fakeAdapter], getSourcesSummary: () => [] };
    await ingestion.runSync(fakeDb, { verifyLinks: false });
    if (fakeDb.opportunities.length !== 1) {
      throw new Error(`Expected deduplication to maintain 1 record, found ${fakeDb.opportunities.length}`);
    }
  });

  // Test 17 (Scenario 11): Link status classification handles 404, 403 bot challenge, closed, expired, active
  await test("Scenario 11: Link verifier distinguishes BROKEN_LINK (404), UNKNOWN (403), EXPIRED, VERIFIED_CLOSED, VERIFIED_ACTIVE", async () => {
    const s404 = classifyHttpVerificationResponse(404, "Not Found", {}, "https://example.com/jobs/1", "https://example.com/jobs/1");
    const s403 = classifyHttpVerificationResponse(403, "Cloudflare challenge", {}, "https://example.com/jobs/1", "https://example.com/jobs/1");
    const sExp = classifyHttpVerificationResponse(200, "Sorry, this job posting has expired.", {}, "https://example.com/jobs/1", "https://example.com/jobs/1");
    const sClosed = classifyHttpVerificationResponse(200, "We are no longer accepting applications for this position.", {}, "https://example.com/jobs/1", "https://example.com/jobs/1");
    const sOk = classifyHttpVerificationResponse(200, "Apply now for Software Engineer", {}, "https://example.com/jobs/1", "https://example.com/jobs/1");
    const missingUrl = await verifyOpportunity({});
    if (s404.status !== VERIFICATION_STATUS.BROKEN_LINK) throw new Error("404 must be BROKEN_LINK");
    if (s403.status !== VERIFICATION_STATUS.UNKNOWN) throw new Error("403 must be UNKNOWN");
    if (sExp.status !== VERIFICATION_STATUS.EXPIRED) throw new Error("Expired text must be EXPIRED");
    if (sClosed.status !== VERIFICATION_STATUS.VERIFIED_CLOSED) throw new Error("Closed text must be VERIFIED_CLOSED");
    if (sOk.status !== VERIFICATION_STATUS.VERIFIED_ACTIVE) throw new Error("Active 200 must be VERIFIED_ACTIVE");
    if (missingUrl.status !== VERIFICATION_STATUS.BROKEN_LINK) throw new Error("Missing URL must be BROKEN_LINK");
  });

  // Test 18 (Scenario 12): Undisclosed salary/stipend/batch/experience return null/empty instead of fabricated defaults
  await test("Scenario 12: BaseJobSourceAdapter returns null/empty when compensation, batch, or experience are undisclosed", () => {
    const adapter = new BaseJobSourceAdapter({ id: 'test', name: 'Test' });
    const comp = adapter.extractCompensation("Join our core systems team in Bengaluru.");
    const batch = adapter.extractBatchEligibility("Software Engineer", "Build reliable cloud APIs.");
    const exp = adapter.extractExperienceRequirement("Software Engineer", "Build reliable cloud APIs.");
    if (comp.compensation !== null || comp.salaryMin !== null || comp.stipendMin !== null) {
      throw new Error("Fabricated compensation when undisclosed");
    }
    if (batch.graduationBatchEligibility.length !== 0 || batch.batch !== null) {
      throw new Error("Fabricated graduation batch when undisclosed");
    }
    if (exp.experience !== null || exp.experienceMinYears !== null) {
      throw new Error("Fabricated experience years when undisclosed");
    }
  });

  // Test 19 (Scenario 13): Editing candidate profile dynamically changes API scores/eligibility
  await test("Scenario 13: Profile update dynamically recalculates eligibility and compatibility scores", async () => {
    const origRes = await dispatch(app, 'GET', '/api/profile');
    const originalProfile = origRes.body;

    // Pick an explicit 2027-only batch opportunity
    const initial2027 = await dispatch(app, 'GET', '/api/opportunities?batch=2027');
    const target2027Only = initial2027.body.opportunities.find(
      o => Array.isArray(o.graduationBatchEligibility) && o.graduationBatchEligibility.length === 1 && o.graduationBatchEligibility[0] === '2027'
    );
    if (!target2027Only) {
      throw new Error("Expected at least one 2027-only opportunity in seed/sync dataset");
    }

    // Update profile to graduationYear 2025 -> must turn target2027Only into INELIGIBLE
    await dispatch(app, 'PUT', '/api/profile', { graduationYear: 2025, cgpa: "6.10" });
    const afterChange = await dispatch(app, 'GET', '/api/opportunities?batch=2027');
    const updatedOpp = afterChange.body.opportunities.find(o => o.id === target2027Only.id);
    if (!updatedOpp || updatedOpp.eligibilityStatus !== 'INELIGIBLE') {
      await dispatch(app, 'PUT', '/api/profile', originalProfile);
      throw new Error(`Expected ${target2027Only.id} to become INELIGIBLE for 2025 profile, got ${updatedOpp?.eligibilityStatus}`);
    }

    // Restore original profile and confirm ELIGIBLE again
    await dispatch(app, 'PUT', '/api/profile', originalProfile);
    const afterRestore = await dispatch(app, 'GET', '/api/opportunities?batch=2027');
    const restoredOpp = afterRestore.body.opportunities.find(o => o.id === target2027Only.id);
    if (!restoredOpp || restoredOpp.eligibilityStatus !== 'ELIGIBLE') {
      throw new Error(`Expected restored June 2027 profile to mark ${target2027Only.id} ELIGIBLE, got ${restoredOpp?.eligibilityStatus}`);
    }
  });

  // Test 20 (Scenario 14): Duplicate application tracking returns existing record cleanly without creating duplicate rows
  await test("Scenario 14: POST /api/applications deduplicates repeated tracking of same opportunity and updates stage/details", async () => {
    const initialList = await dispatch(app, 'GET', '/api/applications');
    const countBefore = initialList.body.applications.length;

    const payload = {
      opportunityId: "test_dedup_opp_101",
      company: "TestCloud",
      title: "Backend Intern (2027)",
      actualApplicationUrl: "https://boards.greenhouse.io/testcloud/jobs/98765",
      stage: "Saved"
    };
    const firstCreate = await dispatch(app, 'POST', '/api/applications', payload);
    if (firstCreate.status !== 201 || !firstCreate.body.id) {
      throw new Error("Expected 201 on first tracked application");
    }

    const secondCreate = await dispatch(app, 'POST', '/api/applications', {
      ...payload,
      stage: "Applied",
      recruiterContact: "hr@testcloud.example",
      interviewDate: "2026-12-10"
    });
    if (secondCreate.status !== 200 || !secondCreate.body.deduplicated || secondCreate.body.id !== firstCreate.body.id) {
      throw new Error("Expected 200 deduplicated update returning existing application id");
    }
    if (secondCreate.body.stage !== "Applied" || secondCreate.body.recruiterContact !== "hr@testcloud.example") {
      throw new Error("Expected deduplicated application update to persist stage and recruiterContact");
    }

    const afterList = await dispatch(app, 'GET', '/api/applications');
    if (afterList.body.applications.length !== countBefore + 1) {
      throw new Error(`Expected ${countBefore + 1} applications, found ${afterList.body.applications.length}`);
    }

    // Clean up test application
    await dispatch(app, 'DELETE', `/api/applications/${firstCreate.body.id}`);
  });

  // Test 21: Slash-paired graduation batches (e.g. Summer 2026/2027) include all listed years
  await test("Defect regression: Summer 2026/2027 captures both 2026 and 2027 batches for eligibility", () => {
    const adapter = new BaseJobSourceAdapter({ id: 'test', name: 'Test' });
    const batchInfo = adapter.extractBatchEligibility("Software Engineering Intern (Summer 2026/2027)", "");
    if (!batchInfo.graduationBatchEligibility.includes("2026") || !batchInfo.graduationBatchEligibility.includes("2027")) {
      throw new Error(`Expected both 2026 and 2027 batches, got ${JSON.stringify(batchInfo.graduationBatchEligibility)}`);
    }
    const evalRes = evaluateEligibility({
      title: "Software Engineering Intern (Summer 2026/2027)",
      opportunityType: "internship"
    }, june2027Profile);
    if (evalRes.eligibilityStatus !== "ELIGIBLE") {
      throw new Error(`Expected ELIGIBLE for Summer 2026/2027, got ${evalRes.eligibilityStatus}`);
    }
  });

  console.log(`\n=== JOB DISCOVERY TEST SUITE: ${passed} PASSED, ${failed} FAILED ===`);
  if (failed > 0) process.exit(1);
}

runJobDiscoveryTests().catch(err => {
  console.error("Test error:", err);
  process.exit(1);
});
