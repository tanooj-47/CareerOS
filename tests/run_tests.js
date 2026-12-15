process.env.NODE_ENV = 'test';
import app from '../server/index.js';
import { EventEmitter } from 'events';

// Lightweight in-process request simulator for Express app
function dispatch(app, method, url, body = null) {
  return new Promise((resolve) => {
    const req = new EventEmitter();
    req.method = method;
    req.url = url;
    req.headers = {
      'content-type': 'application/json'
    };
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
      try {
        parsed = JSON.parse(responseData);
      } catch (e) {
        parsed = responseData;
      }
      resolve({
        status: res.statusCode,
        headers: res.headers,
        body: parsed
      });
    };

    app.handle(req, res);
  });
}

async function runAllTests() {
  console.log("=== STARTING ORBIT CAREER PLATFORM BACKEND TESTS ===");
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

  // 1. Stats
  await test("GET /api/stats returns complete dashboard metrics", async () => {
    const res = await dispatch(app, 'GET', '/api/stats');
    if (res.status !== 200) throw new Error(`Status ${res.status}`);
    if (!res.body.totalJobs || !res.body.stageCounts || res.body.dsaStats.total === undefined) {
      throw new Error("Missing required stats fields");
    }
  });

  // 2. Profile & Recommendations
  await test("GET /api/profile and GET /api/recommendations", async () => {
    const pRes = await dispatch(app, 'GET', '/api/profile');
    if (pRes.status !== 200 || !pRes.body.name) throw new Error("Failed to get profile");

    const rRes = await dispatch(app, 'GET', '/api/recommendations');
    if (rRes.status !== 200 || !rRes.body.topMatches || rRes.body.topMatches.length === 0) {
      throw new Error("Recommendations missing topMatches");
    }
    if (!rRes.body.topMatches[0].matchedSkills || !rRes.body.topMatches[0].reasons) {
      throw new Error("Recommendation missing transparent reasoning");
    }
  });

  // 3. Jobs module & save
  await test("GET /api/jobs filtering and PATCH save", async () => {
    const jRes = await dispatch(app, 'GET', '/api/jobs?role=Backend');
    if (jRes.status !== 200 || !jRes.body.jobs) throw new Error("Jobs query failed");
    const testJobId = jRes.body.jobs[0].id;

    const sRes = await dispatch(app, 'PATCH', `/api/jobs/${testJobId}/save`);
    if (sRes.status !== 200 || sRes.body.isSaved === undefined) throw new Error("Save job toggle failed");
  });

  // 4. Internships module
  await test("GET /api/internships and save toggle", async () => {
    const iRes = await dispatch(app, 'GET', '/api/internships?category=Software+Engineering');
    if (iRes.status !== 200 || !iRes.body.internships) throw new Error("Internships query failed");
    const internId = iRes.body.internships[0].id;

    const sRes = await dispatch(app, 'PATCH', `/api/internships/${internId}/save`);
    if (sRes.status !== 200 || sRes.body.isSaved === undefined) throw new Error("Save intern toggle failed");
  });

  // 5. Companies module
  await test("GET /api/companies and GET /api/companies/:id", async () => {
    const cRes = await dispatch(app, 'GET', '/api/companies');
    if (cRes.status !== 200 || cRes.body.companies.length === 0) throw new Error("Companies listing failed");
    const compId = cRes.body.companies[0].id;

    const singleRes = await dispatch(app, 'GET', `/api/companies/${compId}`);
    if (singleRes.status !== 200 || !singleRes.body.hiringProcess) throw new Error("Company detail failed");
  });

  // 6. Recruiters module
  await test("GET /api/recruiters and outreach update", async () => {
    const rRes = await dispatch(app, 'GET', '/api/recruiters');
    if (rRes.status !== 200 || rRes.body.recruiters.length === 0) throw new Error("Recruiters listing failed");
    const recId = rRes.body.recruiters[0].id;

    const patchRes = await dispatch(app, 'PATCH', `/api/recruiters/${recId}/outreach`, {
      outreachStatus: "Contacted",
      notes: "Automated test note verification"
    });
    if (patchRes.status !== 200 || patchRes.body.outreachStatus !== "Contacted") {
      throw new Error("Recruiter outreach update failed");
    }
  });

  // 7. Mass Hiring
  await test("GET /api/mass-hiring and status update", async () => {
    const mRes = await dispatch(app, 'GET', '/api/mass-hiring');
    if (mRes.status !== 200 || mRes.body.drives.length === 0) throw new Error("Mass hiring listing failed");
    const driveId = mRes.body.drives[0].id;

    const patchRes = await dispatch(app, 'PATCH', `/api/mass-hiring/${driveId}/status`, { personalStatus: "Applied" });
    if (patchRes.status !== 200 || patchRes.body.personalStatus !== "Applied") {
      throw new Error("Mass drive status update failed");
    }
  });

  // 8. Application Tracking Pipeline
  await test("POST, PATCH, and DELETE /api/applications", async () => {
    const createRes = await dispatch(app, 'POST', '/api/applications', {
      title: "Test Platform Engineer",
      company: "Stripe",
      stage: "Interested",
      notes: "E2E tracking test"
    });
    if (createRes.status !== 201 || !createRes.body.id) throw new Error("Failed to create application");
    const appId = createRes.body.id;

    const stageRes = await dispatch(app, 'PATCH', `/api/applications/${appId}`, {
      stage: "Interview",
      nextAction: "System design preparation"
    });
    if (stageRes.status !== 200 || stageRes.body.stage !== "Interview") {
      throw new Error("Application stage update failed");
    }

    const delRes = await dispatch(app, 'DELETE', `/api/applications/${appId}`);
    if (delRes.status !== 200 || !delRes.body.success) throw new Error("Application delete failed");
  });

  // 9. Resume Intelligence & ATS analysis
  await test("POST /api/resume/upload with text content", async () => {
    const sampleResume = `
      Tanooj Kumar
      tanooj.kumar@example.com | +91 98765 43210
      Education: B.Tech Computer Science 2025 CGPA 8.85
      Skills: JavaScript, TypeScript, React, Node.js, Express, Python, Docker, PostgreSQL, SQL, Git
      Projects: Built payment service handling 50k requests with 35% latency improvement
    `;
    const res = await dispatch(app, 'POST', '/api/resume/upload', {
      resumeText: sampleResume,
      targetRole: "Software Development Engineer (SDE-1)"
    });
    if (res.status !== 200 || !res.body.resume || res.body.resume.atsScore === undefined) {
      throw new Error("Resume parsing or ATS scoring failed");
    }
    if (res.body.resume.skillsExtracted.length < 5) {
      throw new Error("Skills extraction extracted too few skills");
    }
  });

  // 10. GitHub Intelligence
  await test("GET /api/github/analyze/:username", async () => {
    const res = await dispatch(app, 'GET', '/api/github/analyze/tanoojkumar');
    if (res.status !== 200 || !res.body.profile || !res.body.languageBreakdown || !res.body.checklist) {
      throw new Error("GitHub profile analysis failed");
    }
  });

  // 11. Prep & Aptitude
  await test("GET /api/prep/dsa, /api/prep/interview and /api/aptitude", async () => {
    const dsaRes = await dispatch(app, 'GET', '/api/prep/dsa');
    if (dsaRes.status !== 200 || dsaRes.body.questions.length === 0) throw new Error("DSA questions failed");

    const aptRes = await dispatch(app, 'GET', '/api/aptitude/questions');
    if (aptRes.status !== 200 || aptRes.body.questions.length === 0) throw new Error("Aptitude questions failed");

    const submitRes = await dispatch(app, 'POST', '/api/aptitude/submit', {
      answers: { [aptRes.body.questions[0].id]: 1 }
    });
    if (submitRes.status !== 200 || submitRes.body.totalQuestions === undefined) {
      throw new Error("Aptitude submission failed");
    }
  });

  // 12. Roadmaps
  await test("GET /api/roadmaps and milestone toggle", async () => {
    const rRes = await dispatch(app, 'GET', '/api/roadmaps');
    if (rRes.status !== 200 || rRes.body.roadmaps.length === 0) throw new Error("Roadmaps query failed");
    const roadmapId = rRes.body.roadmaps[0].id;
    const milestoneId = rRes.body.roadmaps[0].milestones[0].id;

    const toggleRes = await dispatch(app, 'PATCH', `/api/roadmaps/${roadmapId}/milestones/${milestoneId}`);
    if (toggleRes.status !== 200) throw new Error("Roadmap milestone toggle failed");
  });

  console.log(`\n=== TEST SUITE COMPLETED: ${passed} PASSED, ${failed} FAILED ===`);
  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runAllTests().catch(err => {
  console.error("Fatal test error:", err);
  process.exit(1);
});
