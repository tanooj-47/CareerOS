// Intelligent Profile Matching Engine with Independent Eligibility & Uncapped Compatibility Scoring

import { evaluateDeadlineMetadata } from './deadlineService.js';

const SKILL_ALIASES = {
  "html/css": ["html", "html5", "css", "css3", "tailwind css", "tailwind", "scss"],
  "databases": ["database", "databases", "sql", "postgresql", "postgres", "mysql", "mongodb", "redis", "nosql", "dynamodb", "sqlite"],
  "rest apis": ["rest api", "rest apis", "restful", "rest", "api", "apis", "http", "graphql"],
  "backend development": ["backend", "backend development", "back-end", "node.js", "express", "fastapi", "django", "spring boot", "microservices", "distributed systems", "server"],
  "full-stack development": ["fullstack", "full stack", "full-stack", "full-stack development", "react", "next.js", "node.js", "express"],
  "ai/ml": ["ai/ml", "ai", "ml", "machine learning", "deep learning", "nlp", "llm", "llms", "pytorch", "tensorflow", "data science", "computer vision", "generative ai", "genai"]
};

const KNOWN_TECH_KEYWORDS = [
  "c++", "python", "java", "javascript", "typescript", "golang", "go", "rust", "c#",
  "html", "css", "react", "next.js", "node.js", "express", "fastapi", "django", "spring boot",
  "sql", "postgresql", "mysql", "mongodb", "redis", "docker", "kubernetes", "aws", "gcp", "azure",
  "git", "rest apis", "graphql", "kafka", "microservices", "data structures", "algorithms",
  "pytorch", "tensorflow", "machine learning", "deep learning", "nlp", "llms"
];

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function textMatchesTerm(text, term) {
  if (!text || !term) return false;
  const escaped = escapeRegex(term.toLowerCase());
  // Use custom word-ish boundary so c++ matches cleanly while java doesn't match javascript
  const pattern = `(?:^|[^a-z0-9])${escaped}(?=$|[^a-z0-9+#])`;
  return new RegExp(pattern, 'i').test(text);
}

function expandCandidateSkills(technicalSkills = [], toolsAndFrameworks = []) {
  const rawSkills = [...(technicalSkills || []), ...(toolsAndFrameworks || [])];
  const expandedMap = new Map(); // canonicalDisplay -> Set(searchTerms)

  for (const raw of rawSkills) {
    const clean = String(raw).trim();
    if (!clean) continue;
    const lower = clean.toLowerCase();
    const terms = new Set([lower]);
    if (SKILL_ALIASES[lower]) {
      SKILL_ALIASES[lower].forEach(alias => terms.add(alias));
    }
    if (lower.includes('/')) {
      lower.split('/').map(p => p.trim()).filter(Boolean).forEach(p => terms.add(p));
    }
    expandedMap.set(clean, terms);
  }
  return expandedMap;
}

function extractMinimumExperienceYears(opportunity) {
  if (typeof opportunity.experienceMinYears === 'number' && !isNaN(opportunity.experienceMinYears)) {
    return opportunity.experienceMinYears;
  }
  const combined = `${opportunity.experience || ''} ${opportunity.requirements?.join(' ') || ''} ${opportunity.description || ''}`;
  // Match patterns like "3+ years", "at least 2 years", "minimum 5 years", "2-4 yrs"
  const matches = [...combined.matchAll(/(?:minimum\s+(?:of\s+)?|at\s+least\s+)?(\d+)\s*(?:\+|to|-|–)?\s*(?:\d+)?\s*(?:\+\s*)?(?:years?|yrs?)\s+(?:of\s+)?(?:experience|relevant|work|software|industry|professional)?/gi)];
  let minFound = null;
  for (const m of matches) {
    const num = parseInt(m[1], 10);
    if (!isNaN(num) && num >= 0 && num <= 25) {
      if (minFound === null || num > minFound) {
        minFound = num;
      }
    }
  }
  return minFound;
}

function detectExplicitTitleSeniority(title = "") {
  const lower = title.toLowerCase();
  const isInternTitle = /\b(intern|internship|co[\s-]?op|apprentice|student\s+developer|student\s+trainee)\b/i.test(lower);
  if (/\b(phd|ph\.d\.?|doctorate)\b/i.test(lower)) return { level: "PhD", senior: true };
  if (/\b(master'?s|m\.tech|m\.s\.|ms\s+in)\b/i.test(lower) && /\b(intern|internship)\b/i.test(lower)) return { level: "Master's Intern", senior: false, degreeOnly: "Master's" };
  if (/\b(high\s+school)\b/i.test(lower)) return { level: "High School", senior: false, degreeOnly: "High School" };
  if (isInternTitle) return null;
  if (/\b(principal|distinguished|fellow|vp|vice\s+president|director|head\s+of)\b/i.test(lower)) return { level: "Executive/Principal", senior: true };
  if (/\b(staff|architect)\b/i.test(lower)) return { level: "Staff/Architect", senior: true };
  if (/\b(senior|sr\.?)\b/i.test(lower)) return { level: "Senior", senior: true };
  if (/\b(manager|lead)\b/i.test(lower)) return { level: "Manager/Lead", senior: true };
  if (/\b(iii|iv|l5|l6|l7|sde\s*-?\s*2|sde\s*-?\s*ii|sde\s*-?\s*3|sde\s*-?\s*iii|engineer\s+ii|engineer\s+iii)\b/i.test(lower)) return { level: "Experienced (Mid/Senior)", senior: true };
  return null;
}

export function evaluateEligibility(opportunity, profile = {}) {
  const userGradYear = profile?.graduationYear ? Number(profile.graduationYear) : null;
  const userDegree = (profile?.degree || "").toLowerCase();
  const userCgpa = profile?.cgpa ? parseFloat(String(profile.cgpa)) : null;
  const userExpYears = typeof profile?.experienceYears === 'number'
    ? profile.experienceYears
    : (userGradYear && userGradYear >= new Date().getFullYear() ? 0 : 0);

  const reqText = `${opportunity.title || ''} ${opportunity.requirements?.join(' ') || ''} ${opportunity.description || ''}`;
  const reqLower = reqText.toLowerCase();

  // 1. Graduation Batch Eligibility
  let batchStatus = "UNKNOWN";
  let batchReason = "Batch requirement not specified by employer.";
  let explicitBatches = Array.isArray(opportunity.graduationBatchEligibility) && opportunity.graduationBatchEligibility.length > 0
    ? opportunity.graduationBatchEligibility.map(String)
    : [];

  if (explicitBatches.length === 0 && opportunity.batch && typeof opportunity.batch === 'string' && !opportunity.batch.toLowerCase().includes('not specified')) {
    const yearMatches = opportunity.batch.match(/\b(202[2-9])\b/g);
    if (yearMatches) explicitBatches = Array.from(new Set(yearMatches));
  }

  // Also check explicit batch phrasing in text if array still empty (handles paired years like 2026/2027 and "2027 Summer Internship")
  if (explicitBatches.length === 0) {
    const textBatchMatches = [];
    const batchRegex = /(?:batch\s*(?:of|:)?|class\s*of|graduating\s*(?:in|by)?|pass[\s-]*out|summer|spring|winter|internship)\s*(?:of\s*)?((?:202[2-9])(?:\s*(?:\/|,|&|-|\bor\b|\band\b)\s*202[2-9])*)|((?:202[2-9])(?:\s*(?:\/|,|&|-|\bor\b|\band\b)\s*202[2-9])*)\s*(?:batch|graduates?|grads?|pass[\s-]*out|summer|spring|winter|intern|internship)/gi;
    let m;
    while ((m = batchRegex.exec(reqText)) !== null) {
      const grp = m[1] || m[2] || '';
      for (const y of (grp.match(/202[2-9]/g) || [])) textBatchMatches.push(y);
    }
    if (textBatchMatches.length > 0) {
      explicitBatches = Array.from(new Set(textBatchMatches));
    }
  }

  if (explicitBatches.length > 0) {
    if (userGradYear && explicitBatches.includes(String(userGradYear))) {
      batchStatus = "ELIGIBLE";
      batchReason = `Explicitly accepts ${userGradYear} graduation batch (listed: ${explicitBatches.join(', ')}).`;
    } else if (userGradYear) {
      batchStatus = "INELIGIBLE";
      batchReason = `Employer explicitly requires graduation batch [${explicitBatches.join(', ')}], whereas candidate profile expects ${profile.graduationMonth ? profile.graduationMonth + ' ' : ''}${userGradYear}.`;
    } else {
      batchStatus = "UNKNOWN";
      batchReason = `Employer requires batch [${explicitBatches.join(', ')}]; candidate graduation year is not set.`;
    }
  }

  // 2. Experience Eligibility
  let experienceStatus = "UNKNOWN";
  let experienceReason = "Experience requirement not specified.";
  const minYears = extractMinimumExperienceYears(opportunity);
  const titleSeniority = detectExplicitTitleSeniority(opportunity.title || "");
  const expText = (opportunity.experience || "").toLowerCase();

  if (minYears !== null && minYears > userExpYears) {
    experienceStatus = "INELIGIBLE";
    experienceReason = `Employer explicitly requires ${opportunity.experience || `${minYears}+ years of experience`} (candidate status: fresher/pre-final year student).`;
  } else if (titleSeniority?.senior) {
    experienceStatus = "INELIGIBLE";
    experienceReason = `Position title indicates ${titleSeniority.level} level beyond entry-level / fresher eligibility.`;
  } else if (opportunity.seniorityLevel && ["Senior-level", "Experienced professional"].includes(opportunity.seniorityLevel)) {
    experienceStatus = "INELIGIBLE";
    experienceReason = `Classified as ${opportunity.seniorityLevel} requiring prior full-time experience.`;
  } else if (
    opportunity.opportunityType === "internship" ||
    /\b(intern|internship|fresher|graduate trainee|entry[\s-]*level|0\s*-\s*[12]\s*yrs?|0\s*-\s*[12]\s*years?|new\s*grad|early\s*career|student|university\s*graduate)\b/i.test(`${opportunity.title || ''} ${expText}`) ||
    (minYears !== null && minYears <= userExpYears)
  ) {
    experienceStatus = "ELIGIBLE";
    experienceReason = opportunity.experience && !opportunity.experience.toLowerCase().includes("not specified")
      ? `Experience criteria (${opportunity.experience}) matches student/fresher level.`
      : `Role is explicitly positioned as ${opportunity.opportunityType === 'internship' ? 'an Internship' : 'entry-level / graduate hiring'}.`;
  }

  // 3. Degree & Academic (CGPA) Check
  let degreeStatus = "UNKNOWN";
  let degreeReason = "Degree requirement not explicitly stated.";

  const isBachelorsUser = /\b(b\.?tech|b\.?e\.?|bachelor|b\.?s\.?|cse|computer science|it|engineering)\b/i.test(userDegree);
  if (titleSeniority?.degreeOnly) {
    if (
      (titleSeniority.degreeOnly === "Master's" && isBachelorsUser && !/b\.?tech|bachelor/i.test(reqLower)) ||
      (titleSeniority.degreeOnly === "High School" && isBachelorsUser)
    ) {
      degreeStatus = "INELIGIBLE";
      degreeReason = `Employer restricts posting to ${titleSeniority.degreeOnly} students (candidate degree: ${profile.degree || 'BTech'}).`;
    }
  } else if (/\b(phd only|ph\.d\.? required|currently pursuing a phd)\b/i.test(reqLower) && !userDegree.includes('phd')) {
    degreeStatus = "INELIGIBLE";
    degreeReason = `Employer explicitly requires a Ph.D. degree (candidate degree: ${profile.degree || 'Undergraduate'}).`;
  } else if (/\b(ca pass[\s-]*out|chartered accountant|llb required|mba required)\b/i.test(reqLower) && !userDegree.includes('ca') && !userDegree.includes('mba')) {
    degreeStatus = "INELIGIBLE";
    degreeReason = `Employer requires non-engineering qualification (CA/MBA/LLB) vs ${profile.degree || 'BTech CSE'}.`;
  } else if (/\b(b\.?tech|b\.?e\.?|bachelor|computer science|cs\/it|stem|mca|engineering)\b/i.test(reqLower)) {
    degreeStatus = isBachelorsUser ? "ELIGIBLE" : "UNKNOWN";
    degreeReason = isBachelorsUser
      ? `Candidate degree (${profile.degree}) satisfies Computer Science / Engineering qualification.`
      : "Engineering qualification matched partially.";
  }

  // Check explicit CGPA cutoff if stated
  let academicStatus = "UNKNOWN";
  let academicReason = "CGPA threshold not specified.";
  const cgpaMatch = reqText.match(/(?:min(?:imum)?\s*cgpa(?:\s*of)?|cgpa\s*[>=:]+\s*)(\d+(?:\.\d+)?)/i) || reqText.match(/(\d+(?:\.\d+)?)\s*\+?\s*cgpa/i);
  const pctMatch = reqText.match(/(\d{2})\s*%\+?\s*(?:throughout|aggregate|cgpa)/i);

  if (cgpaMatch && userCgpa !== null) {
    const reqCgpa = parseFloat(cgpaMatch[1]);
    if (userCgpa < reqCgpa) {
      academicStatus = "INELIGIBLE";
      academicReason = `Employer requires minimum ${reqCgpa} CGPA (candidate CGPA: ${profile.cgpa}).`;
    } else {
      academicStatus = "ELIGIBLE";
      academicReason = `Candidate CGPA (${profile.cgpa}) meets minimum ${reqCgpa} requirement.`;
    }
  } else if (pctMatch && userCgpa !== null) {
    const reqPct = parseFloat(pctMatch[1]);
    // Standard 10-point scale approx equivalence (e.g. 7.86 ~= 78.6% or 73.6%)
    const approxPct = userCgpa * 10;
    if (approxPct < reqPct) {
      academicStatus = "INELIGIBLE";
      academicReason = `Employer requires ${reqPct}% aggregate (candidate CGPA ${profile.cgpa}).`;
    } else {
      academicStatus = "ELIGIBLE";
      academicReason = `Candidate CGPA (${profile.cgpa}) satisfies aggregate criteria (${reqPct}%+).`;
    }
  }

  // Combine Hard Eligibility Status (per Section 3 Specification Table)
  const failingChecks = [];
  if (batchStatus === "INELIGIBLE") failingChecks.push({ criterion: "Graduation Batch", reason: batchReason });
  if (experienceStatus === "INELIGIBLE") failingChecks.push({ criterion: "Experience", reason: experienceReason });
  if (degreeStatus === "INELIGIBLE") failingChecks.push({ criterion: "Degree", reason: degreeReason });
  if (academicStatus === "INELIGIBLE") failingChecks.push({ criterion: "CGPA/Academic", reason: academicReason });

  let overallEligibilityStatus = "UNKNOWN";
  let primaryReason = "";

  if (failingChecks.length > 0) {
    overallEligibilityStatus = "INELIGIBLE";
    primaryReason = failingChecks.map(f => f.reason).join(" ");
  } else if (batchStatus === "ELIGIBLE") {
    // Accepts candidate's graduation year and no failing hard requirements
    overallEligibilityStatus = "ELIGIBLE";
    primaryReason = batchReason + (experienceStatus === "ELIGIBLE" ? ` ${experienceReason}` : "");
  } else {
    // Batch requirement was NOT stated -> must remain UNKNOWN unless no batch restriction exists?
    // Section 3 Table strictly specifies: "Does not mention graduation batch -> UNKNOWN",
    // "Does not mention experience -> UNKNOWN unless other evidence establishes eligibility".
    overallEligibilityStatus = "UNKNOWN";
    const missingItems = [];
    if (batchStatus === "UNKNOWN") missingItems.push("graduation batch");
    if (experienceStatus === "UNKNOWN") missingItems.push("experience requirement");
    primaryReason = missingItems.length > 0
      ? `Insufficient explicit criteria in posting (${missingItems.join(' & ')} not specified).`
      : "Eligibility criteria partially specified.";
  }

  return {
    eligibilityStatus: overallEligibilityStatus,
    isMandatoryEligible: overallEligibilityStatus === "ELIGIBLE",
    primaryReason,
    batchStatus,
    batchReason,
    experienceStatus,
    experienceReason,
    degreeStatus,
    degreeReason,
    academicStatus,
    academicReason,
    failingChecks
  };
}

export function computeOpportunityMatch(opportunity, profile = {}) {
  const expandedUserSkills = expandCandidateSkills(profile?.technicalSkills, profile?.toolsAndFrameworks);
  const preferredRoles = (profile?.preferredRoles || []).map(r => r.toLowerCase());
  const preferredLocations = (profile?.preferredLocations || []).map(l => l.toLowerCase());
  const preferredWorkModes = (profile?.preferredWorkModes || []).map(w => w.toLowerCase());

  // Evaluate mandatory eligibility completely independently
  const eligibility = evaluateEligibility(opportunity, profile);

  // Build searchable opportunity text for genuine skill extraction / matching
  const oppText = `${opportunity.title || ''} ${opportunity.roleCategory || ''} ${opportunity.description || ''} ${(opportunity.requirements || []).join(' ')} ${(opportunity.skills || []).join(' ')}`;
  const explicitSkills = Array.isArray(opportunity.skills) ? opportunity.skills : [];

  // Extract actual required skills from listing (only what is listed or genuinely present in text)
  const effectiveOppSkills = explicitSkills.length > 0
    ? explicitSkills
    : KNOWN_TECH_KEYWORDS.filter(kw => textMatchesTerm(oppText, kw));

  // 1. Skills Compatibility (Weight: 45 points)
  const matchedSkills = [];
  const missingSkills = [];

  if (effectiveOppSkills.length > 0) {
    for (const reqSkill of effectiveOppSkills) {
      let matched = false;
      const reqLower = reqSkill.toLowerCase();
      for (const [userLabel, termsSet] of expandedUserSkills.entries()) {
        if (termsSet.has(reqLower) || [...termsSet].some(t => textMatchesTerm(reqSkill, t))) {
          matched = true;
          break;
        }
      }
      if (matched) {
        matchedSkills.push(reqSkill);
      } else {
        missingSkills.push(reqSkill);
      }
    }
  } else {
    // Fallback: check which candidate skills appear directly in opportunity title/description
    for (const [userLabel, termsSet] of expandedUserSkills.entries()) {
      if ([...termsSet].some(t => textMatchesTerm(oppText, t))) {
        matchedSkills.push(userLabel);
      }
    }
  }

  let skillsScore = 0;
  if (effectiveOppSkills.length > 0) {
    skillsScore = Math.round((matchedSkills.length / effectiveOppSkills.length) * 45);
  } else if (matchedSkills.length > 0) {
    skillsScore = Math.min(45, matchedSkills.length * 10);
  }

  // 2. Target Role Relevance (Weight: 25 points)
  let roleScore = 0;
  const titleLower = (opportunity.title || "").toLowerCase();
  const categoryLower = (opportunity.roleCategory || "").toLowerCase();

  const isNonEngineering = categoryLower.includes("non-engineering") ||
    /\b(account executive|sales|recruiter|collections|collection|copywriter|marketing|finance|legal|counsel|payroll|compliance|operations manager|hr\b)\b/i.test(titleLower);

  if (!isNonEngineering) {
    for (const pref of preferredRoles) {
      // Check core words overlap (e.g. "backend", "full-stack", "ai/ml", "sde", "software engineer")
      const prefKeywords = pref.split(/[\s\-()/]+/).filter(w => w.length >= 2 && !['developer', 'engineer', 'and'].includes(w));
      const directMatch = titleLower.includes(pref) ||
        categoryLower === pref ||
        (prefKeywords.some(k => titleLower.includes(k) || categoryLower.includes(k)));
      if (directMatch) {
        roleScore = 25;
        break;
      }
    }
    if (roleScore === 0 && /\b(software|developer|engineer|sde|swe|backend|frontend|full[\s-]*stack|ai|ml|data)\b/i.test(`${titleLower} ${categoryLower}`)) {
      roleScore = 16;
    }
  }

  // 3. Experience-Level Relevance (Weight: 10 points)
  let experienceScore = 0;
  if (isNonEngineering) {
    experienceScore = 0;
  } else if (eligibility.experienceStatus === "ELIGIBLE") {
    experienceScore = 10;
  } else if (eligibility.experienceStatus === "UNKNOWN") {
    experienceScore = 5;
  } else {
    // Experienced/Senior role still gets 0 experience relevance, without capping overall technical/role score!
    experienceScore = 0;
  }

  // 4. Location & Work Mode Preferences (Weight: 10 points)
  let locationScore = 0;
  const oppLoc = (opportunity.location || "").toLowerCase();
  const workMode = (opportunity.workMode || "").toLowerCase();

  if (workMode.includes("remote") || oppLoc.includes("remote") || oppLoc.includes("pan-india")) {
    locationScore = 10;
  } else if (preferredLocations.some(prefLoc => oppLoc.includes(prefLoc))) {
    locationScore = 10;
  } else if (oppLoc.includes("india")) {
    locationScore = 7;
  } else if (preferredWorkModes.includes(workMode) && workMode === "hybrid") {
    locationScore = 4;
  }

  // 5. Academic & Target Preferences Alignment (Weight: 10 points)
  let academicScore = 0;
  if (!isNonEngineering) {
    if (eligibility.degreeStatus === "ELIGIBLE") academicScore += 5;
    else if (eligibility.degreeStatus === "UNKNOWN") academicScore += 3;

    if (eligibility.batchStatus === "ELIGIBLE") academicScore += 5;
    else if (eligibility.batchStatus === "UNKNOWN") academicScore += 2;
    else {
      // Even on batch mismatch, check if target company matches candidate interest
      const targetCompanies = (profile?.targetCompanies || []).map(c => c.toLowerCase());
      if (targetCompanies.includes((opportunity.company || "").toLowerCase())) {
        academicScore += 2;
      }
    }
  }

  // Uncapped Composite Score (0 - 100) — NEVER artificially capped or floored!
  const compatibilityScore = Math.max(0, Math.min(100, skillsScore + roleScore + experienceScore + locationScore + academicScore));

  // Build Compatibility Reasoning (kept distinct from eligibility reasons)
  const compatibilityReasons = [];
  if (matchedSkills.length > 0) {
    compatibilityReasons.push(`Matches ${matchedSkills.length}${effectiveOppSkills.length > 0 ? '/' + effectiveOppSkills.length : ''} core skills: ${matchedSkills.slice(0, 5).join(', ')}.`);
  } else if (effectiveOppSkills.length > 0) {
    compatibilityReasons.push(`Skill gap identified across ${effectiveOppSkills.slice(0, 4).join(', ')}.`);
  } else {
    compatibilityReasons.push(`Skills requirement not explicitly listed in summary.`);
  }

  if (roleScore >= 20) {
    compatibilityReasons.push(`Strong target role alignment (${opportunity.roleCategory || opportunity.title}).`);
  } else if (isNonEngineering) {
    compatibilityReasons.push(`Non-engineering role outside targeted software/AI tracks.`);
  }

  if (locationScore === 10) {
    compatibilityReasons.push(workMode.includes("remote") ? "100% Remote flexibility aligns with preference." : `Preferred location match (${opportunity.location}).`);
  } else if (locationScore === 0) {
    compatibilityReasons.push(`Location (${opportunity.location}) outside preferred hubs.`);
  }

  let improvementAdvice = "Keep building production projects showcasing clean system design and tests.";
  if (missingSkills.length > 0) {
    improvementAdvice = `Skill gap to review: ${missingSkills.slice(0, 4).join(', ')}.`;
  }

  return {
    id: opportunity.id,
    // Independent outputs
    eligibilityStatus: eligibility.eligibilityStatus, // 'ELIGIBLE' | 'INELIGIBLE' | 'UNKNOWN'
    isMandatoryEligible: eligibility.isMandatoryEligible,
    eligibilityReason: eligibility.primaryReason,
    eligibilityDetails: {
      batchStatus: eligibility.batchStatus,
      batchReason: eligibility.batchReason,
      experienceStatus: eligibility.experienceStatus,
      experienceReason: eligibility.experienceReason,
      degreeStatus: eligibility.degreeStatus,
      degreeReason: eligibility.degreeReason,
      academicStatus: eligibility.academicStatus,
      academicReason: eligibility.academicReason,
      failingChecks: eligibility.failingChecks
    },
    matchScore: compatibilityScore, // Compatibility score 0-100 (uncapped)
    compatibilityScore,
    compatibilityBreakdown: {
      skillsScore,
      maxSkills: 45,
      roleScore,
      maxRole: 25,
      experienceScore,
      maxExperience: 10,
      locationScore,
      maxLocation: 10,
      academicScore,
      maxAcademic: 10
    },
    batchEligibility: eligibility.batchStatus,
    batchReason: eligibility.batchReason,
    matchedSkills,
    missingSkills,
    whyRecommended: [
      `Eligibility (${eligibility.eligibilityStatus}): ${eligibility.primaryReason}`,
      ...compatibilityReasons
    ],
    compatibilityReasons,
    improvementAdvice
  };
}

export function computePriorityRankScore(opp) {
  let score = 0;

  // 1. Verification Status Tier (Verified Active highest, Closed/Broken/Expired lowest)
  if (opp.verificationStatus === 'VERIFIED_ACTIVE') score += 4000;
  else if (opp.verificationStatus === 'UNKNOWN') score += 2000;
  else if (opp.verificationStatus === 'REDIRECTED_TO_GENERIC_PAGE') score += 1000;
  else if (opp.verificationStatus === 'NEEDS_REVIEW') score += 500;
  else score -= 5000; // BROKEN_LINK, VERIFIED_CLOSED, EXPIRED

  // 2. Eligibility Status Tier
  if (opp.eligibilityStatus === 'ELIGIBLE') score += 2000;
  else if (opp.eligibilityStatus === 'UNKNOWN') score += 1000;
  else score -= 1000; // INELIGIBLE

  // 3. Relevance Tier (Internships & Entry-level Tech prioritized for June 2027 undergrad)
  const isNonEng = (opp.roleCategory || '').toLowerCase().includes('non-engineering');
  if (!isNonEng && (opp.opportunityType === 'internship' || ['Internship', 'Graduate Trainee', 'Entry-level'].includes(opp.seniorityLevel))) {
    score += 1200;
  } else if (!isNonEng) {
    score += 400;
  } else {
    score -= 800;
  }

  // 4. Compatibility Score (0 - 500)
  score += (opp.compatibilityScore ?? opp.matchScore ?? 0) * 5;

  // 5. Recency of Employer Posting Date (0 - 150)
  if (opp.postedDate) {
    const daysOld = Math.max(0, (Date.now() - new Date(opp.postedDate).getTime()) / (1000 * 60 * 60 * 24));
    if (!isNaN(daysOld) && daysOld <= 60) {
      score += Math.round((60 - daysOld) * 2.5);
    }
  }

  // 6. Approaching Application Deadline (0 - 150) & Expired Demotion
  const dm = opp.deadlineMetadata || evaluateDeadlineMetadata(opp);
  if (dm.isExpired) {
    score -= 5000;
  } else if (dm.hasDeadline && dm.daysRemaining !== null && dm.daysRemaining >= 0 && dm.daysRemaining <= 30) {
    score += Math.round((31 - dm.daysRemaining) * 4);
  }

  return score;
}

export function decorateOpportunityWithEvaluation(opp, profile) {
  const match = computeOpportunityMatch(opp, profile);
  const deadlineMetadata = evaluateDeadlineMetadata(opp);
  const decorated = {
    ...opp,
    deadlineMetadata,
    isDeadlineExpired: deadlineMetadata.isExpired,
    eligibilityStatus: match.eligibilityStatus,
    isMandatoryEligible: match.isMandatoryEligible,
    eligibilityReason: match.eligibilityReason,
    eligibilityDetails: match.eligibilityDetails,
    matchScore: match.compatibilityScore,
    compatibilityScore: match.compatibilityScore,
    compatibilityBreakdown: match.compatibilityBreakdown,
    batchReason: match.batchReason,
    matchedSkills: match.matchedSkills,
    missingSkills: match.missingSkills,
    reasons: match.whyRecommended,
    compatibilityReasons: match.compatibilityReasons,
    improvementAdvice: match.improvementAdvice
  };
  decorated.priorityRank = computePriorityRankScore(decorated);
  return decorated;
}

const recommendationCache = new Map();
const MAX_REC_CACHE_ENTRIES = 12;

function buildProfileCacheKey(profile) {
  if (!profile) return 'anon';
  return JSON.stringify({
    id: profile.id || '',
    batch: profile.graduationBatch || profile.graduationYear || '',
    exp: profile.experienceYears ?? '',
    skills: profile.skills || [],
    roles: profile.preferredRoles || profile.targetRoles || [],
    locs: profile.preferredLocations || [],
    modes: profile.preferredWorkModes || [],
    companies: profile.targetCompanies || []
  });
}

export function computeRecommendations(profile, opportunities) {
  const dayBucket = new Date().toISOString().slice(0, 13); // hourly bucket for deadline/recency freshness
  const profKey = buildProfileCacheKey(profile);
  const cached = recommendationCache.get(profKey);
  if (
    cached &&
    cached.oppsRef === opportunities &&
    cached.oppsLen === opportunities.length &&
    cached.dayBucket === dayBucket
  ) {
    return cached.result;
  }

  const scoredOpportunities = opportunities.map(opp => decorateOpportunityWithEvaluation(opp, profile));

  // Default priority ranking: Verified -> Eligible -> Compatibility -> Recency -> Deadline
  scoredOpportunities.sort((a, b) => b.priorityRank - a.priorityRank);

  const actionable = scoredOpportunities.filter(o =>
    o.verificationStatus !== 'BROKEN_LINK' &&
    o.verificationStatus !== 'VERIFIED_CLOSED' &&
    o.verificationStatus !== 'EXPIRED'
  );

  const eligibleTop = actionable.filter(o => o.eligibilityStatus === 'ELIGIBLE');
  const jobs = actionable.filter(o => o.opportunityType === 'job');
  const internships = actionable.filter(o => o.opportunityType === 'internship');

  const result = {
    topMatches: (eligibleTop.length > 0 ? eligibleTop : actionable).slice(0, 6),
    recommendedJobs: jobs.slice(0, 6),
    recommendedInternships: internships.slice(0, 6),
    allScored: scoredOpportunities
  };

  if (recommendationCache.size >= MAX_REC_CACHE_ENTRIES) {
    const firstKey = recommendationCache.keys().next().value;
    recommendationCache.delete(firstKey);
  }
  recommendationCache.set(profKey, {
    oppsRef: opportunities,
    oppsLen: opportunities.length,
    dayBucket,
    result
  });

  return result;
}
