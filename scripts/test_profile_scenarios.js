import { computeOpportunityMatch } from '../server/services/recommendationService.js';
import { loadDatabase } from '../server/db.js';

function runProfileScenarios() {
  console.log("======================================================================");
  console.log("  ORBIT — INTELLIGENT PROFILE MATCHING & JUNE 2027 CONSTRAINT AUDIT   ");
  console.log("======================================================================\n");

  const db = loadDatabase();
  const baseProfile = db.profile || {
    name: "Tanooj Kumar",
    graduationYear: "2027",
    graduationMonth: "June",
    degree: "B.Tech in Computer Science and Engineering",
    currentYear: "3rd Year",
    preferredRoles: ["Software Development Engineer", "Backend Engineer", "Full Stack Engineer"],
    technicalSkills: [
      "C++", "Python", "JavaScript", "Java", "HTML", "CSS", "React",
      "Node.js", "Express", "REST APIs", "SQL", "PostgreSQL", "MongoDB",
      "Docker", "Git", "Data Structures", "Algorithms", "System Design"
    ],
    preferredLocations: ["Bengaluru", "Hyderabad", "Remote"],
    preferredWorkModes: ["Remote", "Hybrid", "In-office"]
  };

  console.log("Candidate Profile Baseline:");
  console.log(`  Name:            ${baseProfile.name}`);
  console.log(`  Graduation:      ${baseProfile.graduationMonth} ${baseProfile.graduationYear} (${baseProfile.degree})`);
  console.log(`  Core Tech Stack: ${baseProfile.technicalSkills.slice(0, 6).join(', ')}... (${baseProfile.technicalSkills.length} skills total)`);
  console.log(`  Preferred Hubs:  ${baseProfile.preferredLocations.join(', ')}\n`);

  const scenarios = [
    // Scenario 1: Eligible 2027 Graduate + Strong Technical Match
    {
      scenarioName: "Scenario 1: Eligible 2027 Graduate + Strong Technical Match",
      opportunity: {
        id: "test_opp_1",
        title: "Software Development Engineer Intern (Summer 2027)",
        company: "Amazon",
        opportunityType: "internship",
        roleCategory: "Software Engineering",
        location: "Bengaluru, India",
        workMode: "Hybrid",
        graduationBatchEligibility: ["2027"],
        skills: ["Java", "Python", "Data Structures", "Algorithms", "Git"],
        experience: "Pre-final Year (Graduation 2027)"
      },
      expectedEligibility: true,
      minScore: 70
    },

    // Scenario 2: Ineligible Graduation Batch (Mandates 2024 / Senior)
    {
      scenarioName: "Scenario 2: Ineligible Graduation Batch (Strict 2024 Mandate)",
      opportunity: {
        id: "test_opp_2",
        title: "Staff Systems Engineer (2024 Batch Only)",
        company: "Stripe",
        opportunityType: "job",
        roleCategory: "Backend",
        location: "Bengaluru, India",
        workMode: "Hybrid",
        graduationBatchEligibility: ["2024"],
        skills: ["Java", "Python", "Distributed Systems", "SQL", "Docker", "Git"],
        experience: "3+ years / Graduated 2024"
      },
      expectedEligibility: false,
      maxScore: 38 // Strictly capped penalty
    },

    // Scenario 3: Unknown Graduation Eligibility (No batch specified)
    {
      scenarioName: "Scenario 3: Unknown Graduation Eligibility (Unspecified Batch)",
      opportunity: {
        id: "test_opp_3",
        title: "Full Stack Engineer (API Platform)",
        company: "Cloudflare",
        opportunityType: "job",
        roleCategory: "Fullstack",
        location: "Remote (India)",
        workMode: "Remote",
        graduationBatchEligibility: null, // Unknown/open
        skills: ["JavaScript", "TypeScript", "React", "Node.js", "Docker"],
        experience: "Fresher to Early Career"
      },
      expectedEligibility: true, // Unknown must NOT auto-disqualify
      minScore: 65
    },

    // Scenario 4: Missing Mandatory Skill (e.g., Rust / Embedded C)
    {
      scenarioName: "Scenario 4: Missing Mandatory Skill (Heavy Niche Tech Gap)",
      opportunity: {
        id: "test_opp_4",
        title: "Embedded Kernel Developer",
        company: "Intel",
        opportunityType: "job",
        roleCategory: "Software Engineering",
        location: "Bengaluru, India",
        workMode: "Onsite",
        graduationBatchEligibility: ["2026", "2027"],
        skills: ["Rust", "Assembly", "Kernel Drivers", "FPGA", "Verilog"],
        experience: "Fresher"
      },
      expectedEligibility: true, // Batch is fine, but skills mismatch
      maxScore: 45 // Low score due to missing skills
    },

    // Scenario 5: Strong Technical Match + Remote Mode
    {
      scenarioName: "Scenario 5: Strong Technical Match + Remote Opportunity",
      opportunity: {
        id: "test_opp_5",
        title: "Backend Engineer - Core Platform (Node.js & Postgres)",
        company: "Elastic",
        opportunityType: "job",
        roleCategory: "Backend",
        location: "Remote (India)",
        workMode: "Remote",
        graduationBatchEligibility: ["2026", "2027"],
        skills: ["Node.js", "Express", "PostgreSQL", "Docker", "Git", "REST APIs", "SQL"],
        experience: "Fresher / 0-1 yrs"
      },
      expectedEligibility: true,
      minScore: 75
    },

    // Scenario 6: Location Mismatch (Onsite in Tokyo / London)
    {
      scenarioName: "Scenario 6: Location Mismatch (Onsite in Tokyo, Non-Remote)",
      opportunity: {
        id: "test_opp_6",
        title: "Software Engineer (Tokyo Onsite)",
        company: "Rakuten",
        opportunityType: "job",
        roleCategory: "Software Engineering",
        location: "Tokyo, Japan",
        workMode: "Onsite",
        graduationBatchEligibility: ["2026", "2027"],
        skills: ["Java", "Python", "SQL", "Git"],
        experience: "Fresher"
      },
      expectedEligibility: true,
      note: "Location penalty applied while preserving academic eligibility"
    }
  ];

  let passed = 0;

  for (const s of scenarios) {
    const match = computeOpportunityMatch(s.opportunity, baseProfile);
    console.log(`[TEST] ${s.scenarioName}`);
    console.log(`  Mandatory Eligible:  ${match.isMandatoryEligible} (Expected: ${s.expectedEligibility})`);
    console.log(`  Compatibility Score: ${match.matchScore}%`);
    console.log(`  Eligibility Status:  ${match.eligibilityStatus}`);
    console.log(`  Batch Explanation:   "${match.batchReason}"`);
    console.log(`  Matched Skills (${match.matchedSkills.length}):   ${match.matchedSkills.join(', ') || 'None'}`);
    console.log(`  Missing Skills (${match.missingSkills.length}):   ${match.missingSkills.join(', ') || 'None'}`);
    console.log(`  Why Recommended:     ${match.whyRecommended.join(' | ')}`);

    let isOk = true;
    if (match.isMandatoryEligible !== s.expectedEligibility) {
      isOk = false;
      console.log(`  ❌ Failed: Expected eligibility ${s.expectedEligibility}, got ${match.isMandatoryEligible}`);
    }
    if (s.maxScore !== undefined && match.matchScore > s.maxScore) {
      isOk = false;
      console.log(`  ❌ Failed: Score ${match.matchScore}% exceeded maximum allowed cap of ${s.maxScore}%`);
    }
    if (s.minScore !== undefined && match.matchScore < s.minScore) {
      isOk = false;
      console.log(`  ❌ Failed: Score ${match.matchScore}% fell below expected minimum of ${s.minScore}%`);
    }

    if (isOk) {
      console.log(`  ✓ VERDICT: PASS`);
      passed++;
    }
    console.log("----------------------------------------------------------------------\n");
  }

  console.log(`=== PROFILE MATCHING AUDIT: ${passed}/${scenarios.length} SCENARIOS PASSED ===`);
  if (passed === scenarios.length) {
    console.log("All matching constraints, penalty caps, and eligibility separations strictly verified!");
  }
}

runProfileScenarios();
