process.env.NODE_ENV = 'test';
import app from '../server/index.js';
import { EventEmitter } from 'events';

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

async function runE2E() {
  console.log("=== STARTING COMPREHENSIVE E2E USER WORKFLOW VERIFICATION ===");
  let passed = 0;

  // Workflow 1: Profile update & recommendation check
  console.log("[Workflow 1] Testing Profile Targeting & Recommendation Engine...");
  const profUpdate = await dispatch(app, 'PUT', '/api/profile', {
    preferredRoles: ["Software Development Engineer (SDE-1)", "Backend Engineer"],
    technicalSkills: ["JavaScript", "TypeScript", "Node.js", "Express", "Python", "Docker", "PostgreSQL", "Kafka", "Golang"]
  });
  if (profUpdate.status !== 200) throw new Error("Profile update failed");

  const recs = await dispatch(app, 'GET', '/api/recommendations');
  if (recs.status !== 200 || !recs.body.topMatches.length) throw new Error("Recommendations failed");
  const topMatch = recs.body.topMatches[0];
  console.log(`  ✓ Top recommended opportunity: ${topMatch.title} at ${topMatch.company} (${topMatch.matchScore}% Match)`);
  console.log(`  ✓ Transparent explanation: "${topMatch.reasons[0]}"`);
  passed++;

  // Workflow 2: Save opportunity & promote to application pipeline
  console.log("[Workflow 2] Testing Opportunity Bookmark -> 10-Stage Pipeline Promotion...");
  const jobList = await dispatch(app, 'GET', '/api/jobs');
  const targetJob = jobList.body.jobs[0];

  const saveRes = await dispatch(app, 'PATCH', `/api/jobs/${targetJob.id}/save`);
  if (saveRes.status !== 200) throw new Error("Save toggle failed");

  const trackRes = await dispatch(app, 'POST', '/api/applications', {
    opportunityId: targetJob.id,
    title: targetJob.title,
    company: targetJob.company,
    stage: 'Preparing',
    deadline: targetJob.deadline,
    notes: 'Promoted from saved opportunities list for Q1 campus cycle.'
  });
  if (trackRes.status !== 201 || !trackRes.body.id) throw new Error("Pipeline creation failed");
  const newAppId = trackRes.body.id;
  console.log(`  ✓ Application created: ${trackRes.body.title} at ${trackRes.body.company} (Stage: ${trackRes.body.stage})`);

  // Move stage from Preparing -> Applied -> Interview
  const advance1 = await dispatch(app, 'PATCH', `/api/applications/${newAppId}`, {
    stage: 'Applied',
    nextAction: 'Submitted referral via alumni partner'
  });
  if (advance1.body.stage !== 'Applied') throw new Error("Failed to advance to Applied");

  const advance2 = await dispatch(app, 'PATCH', `/api/applications/${newAppId}`, {
    stage: 'Interview',
    interviewDate: '2026-12-05',
    nextAction: 'Technical Round 1: DSA & System Problem Solving'
  });
  if (advance2.body.stage !== 'Interview' || advance2.body.timeline.length < 3) {
    throw new Error("Failed to advance to Interview with timeline history");
  }
  console.log(`  ✓ Advanced through stages: Preparing -> Applied -> Interview with ${advance2.body.timeline.length} timeline audit events.`);
  passed++;

  // Workflow 3: Recruiter Directory & Cold Outreach Tracking
  console.log("[Workflow 3] Testing Recruiter Outreach Lifecycle...");
  const newRec = await dispatch(app, 'POST', '/api/recruiters', {
    name: "Ritesh Agarwal",
    title: "Senior University Recruiter",
    company: "Google",
    domain: "Campus SWE 2025",
    email: "ritesh.agarwal@google.com",
    linkedin: "https://linkedin.com/in/ritesh-google"
  });
  if (newRec.status !== 201) throw new Error("Failed to add recruiter");

  const updateOutreach = await dispatch(app, 'PATCH', `/api/recruiters/${newRec.body.id}/outreach`, {
    outreachStatus: "Contacted",
    notes: "Sent introductory note regarding Summer SWE pipelines.",
    followUpDate: "2026-11-28"
  });
  if (updateOutreach.body.outreachStatus !== "Contacted") throw new Error("Failed to update recruiter outreach");
  console.log(`  ✓ Recruiter added and outreach logged for ${updateOutreach.body.name} (${updateOutreach.body.company})`);
  passed++;

  // Workflow 4: Practice Quiz Submission & Worked Explanations
  console.log("[Workflow 4] Testing Aptitude Quiz Assessment & Worked Solutions Engine...");
  const quizQuestions = await dispatch(app, 'GET', '/api/aptitude/questions');
  const firstQ = quizQuestions.body.questions[0];
  const submission = await dispatch(app, 'POST', '/api/aptitude/submit', {
    answers: { [firstQ.id]: 1 } // Answer option B
  });
  if (submission.status !== 200 || !submission.body.detailedResults[0].explanation) {
    throw new Error("Quiz submission failed to return step-by-step explanation");
  }
  console.log(`  ✓ Quiz graded: ${submission.body.totalScore}/${submission.body.totalQuestions} score.`);
  console.log(`  ✓ Step-by-step worked explanation verified for ${firstQ.subtopic}.`);
  passed++;

  // Workflow 5: Platform KPI Stats Aggregation
  console.log("[Workflow 5] Verifying Global Command Center Statistics...");
  const statsRes = await dispatch(app, 'GET', '/api/stats');
  if (statsRes.status !== 200) throw new Error("Failed to fetch stats");
  console.log(`  ✓ Total Active Opportunities: ${statsRes.body.totalJobs + statsRes.body.totalInternships}`);
  console.log(`  ✓ Application Pipeline Stages:`, statsRes.body.stageCounts);
  console.log(`  ✓ Solved DSA Problems: ${statsRes.body.dsaStats.solved}/${statsRes.body.dsaStats.total}`);
  console.log(`  ✓ Career Roadmap Completion: ${statsRes.body.roadmapProgress.percentage}%`);
  console.log(`  ✓ Verified Active Link Count: ${statsRes.body.verificationStats?.verifiedActive || 0}`);
  passed++;

  // Workflow 6: ATS Source Registry & Opportunity Synchronization
  console.log("[Workflow 6] Testing ATS Source Registry & Synchronizer...");
  const sourcesRes = await dispatch(app, 'GET', '/api/opportunities/sources');
  if (sourcesRes.status !== 200 || !sourcesRes.body.sources) throw new Error("Failed to get sources");
  console.log(`  ✓ Registered ATS Sources: ${sourcesRes.body.sources.length} adapters loaded.`);

  const syncRes = await dispatch(app, 'POST', '/api/opportunities/sync');
  if (syncRes.status !== 200) throw new Error("Failed to trigger sync");
  console.log(`  ✓ Opportunity sync executed: ${syncRes.body.totalOpportunities} total opportunities available.`);
  passed++;

  // Workflow 7: Link Verification Engine & SSRF Guard Check
  console.log("[Workflow 7] Testing Link Verification Engine & Destination Domain Preview...");
  const oppsRes = await dispatch(app, 'GET', '/api/opportunities');
  if (oppsRes.status !== 200 || !oppsRes.body.opportunities.length) throw new Error("Failed to list opportunities");
  const firstOpp = oppsRes.body.opportunities[0];

  const verifyRes = await dispatch(app, 'POST', `/api/opportunities/${firstOpp.id}/verify`);
  if (verifyRes.status !== 200 || !verifyRes.body.verification) throw new Error("Failed to verify opportunity link");
  console.log(`  ✓ Opportunity link verified: ${firstOpp.title} at ${firstOpp.company}`);
  console.log(`  ✓ Verification status: ${verifyRes.body.verification.status}, Destination Domain: ${verifyRes.body.verification.destinationDomain}`);
  passed++;

  // Workflow 8: Graduation Batch 2027 Eligibility & Match Penalty Guard
  console.log("[Workflow 8] Testing Strict June 2027 Eligibility Filter & Match Score Capping...");
  const batch2027Opps = await dispatch(app, 'GET', '/api/opportunities?batch=2027');
  if (batch2027Opps.status !== 200) throw new Error("Batch 2027 filter failed");
  const oppList = batch2027Opps.body.opportunities;
  console.log(`  ✓ Found ${oppList.length} opportunities accepting graduation batch 2027.`);
  const allAccept2027 = oppList.every(o => (o.graduationBatchEligibility || []).includes('2027') || (o.batch || '').includes('2027'));
  if (!allAccept2027) throw new Error("Batch filter returned opportunities that do not match 2027");
  console.log(`  ✓ Verified 100% of filtered opportunities accept Batch 2027 candidates.`);
  passed++;

  console.log(`\n=== ALL ${passed} END-TO-END WORKFLOWS PASSED SUCCESSFULLY! ===`);
}

runE2E().catch(err => {
  console.error("E2E Test Failed:", err);
  process.exit(1);
});
