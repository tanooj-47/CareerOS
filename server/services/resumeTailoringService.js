// Job-Specific Resume Tailoring, Analysis, Before/After Suggestions, and Explicit User-Approved Patching

import { evaluateEligibility } from './recommendationService.js';
import { COMMON_TECH_SKILLS, extractCategorizedSkills } from './resumeService.js';
import { renderPlainTextFromEditorContent } from './documentService.js';

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasSkillInText(skill, text = '') {
  if (!skill || !text) return false;
  const pattern = `(?:^|[^a-z0-9+#])${escapeRegex(skill)}(?=$|[^a-z0-9+#])`;
  return new RegExp(pattern, 'i').test(text);
}

export function extractJobSkillSignals(opportunity = {}) {
  const title = opportunity.title || '';
  const desc = opportunity.description || '';
  const reqList = Array.isArray(opportunity.requirements) ? opportunity.requirements.join('\n') : '';
  const respList = Array.isArray(opportunity.responsibilities) ? opportunity.responsibilities.join('\n') : '';
  const listedSkills = Array.isArray(opportunity.skills) ? opportunity.skills : [];

  const fullJobText = `${title}\n${desc}\n${reqList}\n${respList}\n${listedSkills.join(', ')}`;

  // Detect preferred / bonus / nice-to-have blocks inside description
  const preferredSectionMatch = fullJobText.match(/(?:preferred|nice\s+to\s+have|bonus|desired|good\s+to\s+have)\s*(?:qualifications|skills)?\s*[:\-\n]([\s\S]{0,1200})/i);
  const preferredText = preferredSectionMatch ? preferredSectionMatch[1] : '';

  const requiredSkills = [];
  const preferredSkills = [];

  const allKnown = Array.from(new Set([...listedSkills, ...COMMON_TECH_SKILLS]));
  const seen = new Set();

  for (const sk of allKnown) {
    const key = sk.toLowerCase();
    if (seen.has(key)) continue;

    const inListed = listedSkills.some(l => l.toLowerCase() === key);
    const inFull = hasSkillInText(sk, `${title}\n${desc}\n${reqList}\n${respList}`);
    if (!inListed && !inFull) continue;

    seen.add(key);
    if (preferredText && hasSkillInText(sk, preferredText) && !hasSkillInText(sk, `${title} ${reqList} ${desc.split(/preferred|nice to have|bonus/i)[0] || ''}`)) {
      preferredSkills.push(sk);
    } else {
      requiredSkills.push(sk);
    }
  }

  // Extract domain keywords (microservices, distributed systems, scalability, testing, API, cloud)
  const domainTerms = [
    "REST APIs", "Distributed Systems", "Microservices", "Scalability", "Unit Testing",
    "Integration Testing", "Cloud", "Backend", "Full-Stack", "CI/CD", "Agile", "Databases",
    "Concurrency", "Low Latency", "System Design", "Machine Learning", "LLM"
  ];
  const jobKeywords = domainTerms.filter(t => hasSkillInText(t, fullJobText));

  return {
    requiredSkills,
    preferredSkills,
    jobKeywords,
    fullJobText
  };
}

/**
 * Parses pasted, URL-extracted, or document-uploaded job descriptions into an Orbit opportunity shape.
 */
export function parseCustomJobDescription(input = {}) {
  const rawDesc = String(input.description || input.rawText || '').trim();
  const title = String(input.title || '').trim() || (rawDesc.split(/\r?\n/)[0] || '').slice(0, 80).trim() || 'Target Software Role';
  const company = String(input.company || '').trim() || 'Target Company';
  const lines = rawDesc.split(/\r?\n/).map(l => l.trim()).filter(Boolean);

  const requirements = Array.isArray(input.requirements) && input.requirements.length > 0
    ? input.requirements
    : lines.filter(l => /(?:must|required|minimum|bachelor|b\.?tech|degree|experience|proficient|strong\s+knowledge)/i.test(l)).slice(0, 12);

  const responsibilities = Array.isArray(input.responsibilities) && input.responsibilities.length > 0
    ? input.responsibilities
    : lines.filter(l => /(?:design|build|develop|architect|collaborate|maintain|implement|deploy|optimize|write|debug)/i.test(l)).slice(0, 12);

  const expMatch = rawDesc.match(/(\d+\s*(?:\+|to|-|–)?\s*\d*\s*(?:years?|yrs?)\s+(?:of\s+)?(?:experience|relevant|software|industry)?|fresher|entry[\s-]?level|new\s+grad|intern)/i);
  const experience = String(input.experience || '').trim() || (expMatch ? expMatch[0] : '');

  const signals = extractJobSkillSignals({
    title,
    description: rawDesc,
    requirements,
    responsibilities,
    skills: Array.isArray(input.skills) ? input.skills : []
  });

  return {
    id: input.id || `custom_job_${Date.now()}_${Math.round(Math.random() * 1e4)}`,
    title,
    company,
    description: rawDesc,
    requirements,
    responsibilities,
    skills: Array.from(new Set([...signals.requiredSkills, ...signals.preferredSkills])),
    preferredSkills: signals.preferredSkills,
    experience: experience || null,
    location: input.location || 'Not specified',
    workMode: input.workMode || 'Unspecified',
    actualApplicationUrl: input.url || input.actualApplicationUrl || null,
    originalListingUrl: input.url || input.originalListingUrl || null,
    source: input.source || (input.url ? 'External Job URL' : 'Custom Job Description'),
    isCustomJob: true
  };
}

/**
 * Deep 11-category job description analysis (A-K) with weighted recurring ATS keywords.
 */
export function extractDeepJobAnalysis(opportunity = {}) {
  const signals = extractJobSkillSignals(opportunity);
  const text = signals.fullJobText || '';
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const categorized = extractCategorizedSkills([...signals.requiredSkills, ...signals.preferredSkills].join(', '));

  const mandatoryQualifications = [
    ...(Array.isArray(opportunity.requirements) ? opportunity.requirements : []),
    ...lines.filter(l => /(?:mandatory|must\s+have|required|minimum\s+qualification|cgpa|batch|graduat|b\.?tech|b\.?e\.?|bachelor|master)/i.test(l))
  ].filter((v, i, a) => v && a.indexOf(v) === i).slice(0, 10);

  const educationalRequirements = lines
    .filter(l => /(?:b\.?tech|b\.?e\.?|bachelor|master|m\.?tech|degree|computer science|cgpa|gpa|202\d)/i.test(l))
    .slice(0, 6);

  const experienceRequirements = [
    ...(opportunity.experience ? [opportunity.experience] : []),
    ...lines.filter(l => /(\d+\+?\s*(?:years?|yrs?)|intern|fresher|entry[\s-]?level|new\s+grad)/i.test(l))
  ].filter((v, i, a) => v && a.indexOf(v) === i).slice(0, 6);

  const communicationTerms = [
    'Communication', 'Collaboration', 'Teamwork', 'Leadership', 'Mentorship',
    'Problem Solving', 'Ownership', 'Cross-functional', 'Agile', 'Documentation'
  ].filter(t => hasSkillInText(t, text));

  const weightedKeywordCounts = [];
  for (const term of Array.from(new Set([...signals.requiredSkills, ...signals.preferredSkills, ...signals.jobKeywords]))) {
    const matches = text.match(new RegExp(`(?:^|[^a-z0-9+#])${escapeRegex(term)}(?=$|[^a-z0-9+#])`, 'gi'));
    const count = matches ? matches.length : 1;
    const isRequired = signals.requiredSkills.some(s => s.toLowerCase() === term.toLowerCase());
    weightedKeywordCounts.push({
      keyword: term,
      occurrences: count,
      priority: isRequired ? 'mandatory' : signals.preferredSkills.some(s => s.toLowerCase() === term.toLowerCase()) ? 'preferred' : 'domain',
      weight: (isRequired ? 3 : 1.5) + Math.min(3, count - 1)
    });
  }
  weightedKeywordCounts.sort((a, b) => b.weight - a.weight);

  return {
    mandatoryQualifications,
    requiredTechnicalSkills: signals.requiredSkills,
    preferredTechnicalSkills: signals.preferredSkills,
    languagesAndFrameworks: Array.from(new Set([...(categorized.languages || []), ...(categorized.frameworks || [])])),
    toolsAndTechnologies: Array.from(new Set([...(categorized.databases || []), ...(categorized.tools || [])])),
    responsibilities: (Array.isArray(opportunity.responsibilities) && opportunity.responsibilities.length > 0
      ? opportunity.responsibilities
      : lines.filter(l => /(?:design|build|develop|implement|optimize|maintain|test|deploy|collaborate)/i.test(l))).slice(0, 10),
    domainKnowledge: signals.jobKeywords,
    experienceRequirements,
    educationalRequirements,
    communicationAndSoftSkills: communicationTerms,
    atsKeywords: weightedKeywordCounts.slice(0, 20)
  };
}

export function analyzeResumeAgainstJob(editorContent = {}, opportunity = {}, profile = {}) {
  const resumeText = renderPlainTextFromEditorContent(editorContent);
  const flatResumeSkills = Array.isArray(editorContent.skills)
    ? editorContent.skills
    : (editorContent.skills?.all || [
        ...(editorContent.skills?.languages || []),
        ...(editorContent.skills?.frameworks || []),
        ...(editorContent.skills?.databases || []),
        ...(editorContent.skills?.tools || [])
      ]);
  const resumeSkillSet = new Set(flatResumeSkills.map(s => s.toLowerCase()));
  const profileSkillsSet = new Set((profile?.technicalSkills || []).map(s => s.toLowerCase()));

  const jobSignals = extractJobSkillSignals(opportunity);
  const allJobSkills = [...jobSignals.requiredSkills, ...jobSignals.preferredSkills];

  const matchedSkills = [];
  const missingRequiredSkills = [];
  const missingPreferredSkills = [];
  const profileSupportedGaps = [];
  const unverifiedSkillGaps = [];

  for (const sk of jobSignals.requiredSkills) {
    if (resumeSkillSet.has(sk.toLowerCase()) || hasSkillInText(sk, resumeText)) {
      matchedSkills.push(sk);
    } else {
      missingRequiredSkills.push(sk);
      if (profileSkillsSet.has(sk.toLowerCase()) || hasSkillInText(sk, resumeText)) {
        profileSupportedGaps.push(sk);
      } else {
        unverifiedSkillGaps.push(sk);
      }
    }
  }

  for (const sk of jobSignals.preferredSkills) {
    if (resumeSkillSet.has(sk.toLowerCase()) || hasSkillInText(sk, resumeText)) {
      if (!matchedSkills.some(m => m.toLowerCase() === sk.toLowerCase())) {
        matchedSkills.push(sk);
      }
    } else {
      missingPreferredSkills.push(sk);
    }
  }

  // Evaluate project & experience relevance against this exact job
  const scoreEntryRelevance = (entry, isProject = true) => {
    const entryText = [
      isProject ? entry.name : `${entry.role} ${entry.company}`,
      isProject ? (entry.description || '') : '',
      Array.isArray(entry.techStack) ? entry.techStack.join(' ') : (entry.techStack || ''),
      ...(entry.bullets || [])
    ].join(' ');
    const overlapping = allJobSkills.filter(sk => hasSkillInText(sk, entryText));
    const kwOverlap = jobSignals.jobKeywords.filter(k => hasSkillInText(k, entryText));
    return {
      id: entry.id,
      title: isProject ? entry.name : `${entry.role} at ${entry.company || 'Company'}`,
      overlapScore: overlapping.length * 15 + kwOverlap.length * 8,
      matchedTerms: Array.from(new Set([...overlapping, ...kwOverlap])),
      bulletCount: (entry.bullets || []).length
    };
  };

  const visibleProjects = (editorContent.projects || []).filter(p => !p.hidden);
  const scoredProjects = visibleProjects.map((p, idx) => ({ ...scoreEntryRelevance(p, true), originalIndex: idx }))
    .sort((a, b) => b.overlapScore - a.overlapScore);
  const scoredExperience = (editorContent.experience || []).map((e, idx) => ({ ...scoreEntryRelevance(e, false), originalIndex: idx }))
    .sort((a, b) => b.overlapScore - a.overlapScore);

  const relevantProjects = scoredProjects.filter(p => p.overlapScore > 0);
  const relevantExperience = scoredExperience.filter(e => e.overlapScore > 0);
  const weakOrUnrelatedContent = [
    ...scoredProjects.filter(p => p.overlapScore === 0).map(p => ({ section: 'Projects', title: p.title, reason: 'Zero keyword overlap with target job description' })),
    ...scoredExperience.filter(e => e.overlapScore === 0).map(e => ({ section: 'Experience', title: e.title, reason: 'Limited technical keyword alignment with target role' }))
  ];

  // Relevant keywords matched across resume text
  const relevantKeywords = jobSignals.jobKeywords.filter(k => hasSkillInText(k, resumeText));

  // Separate Eligibility Evaluation (never alter/invent degree, CGPA, batch, or experience!)
  const eligEval = evaluateEligibility(opportunity, profile);
  const resumeGrad = editorContent.extractedSignals?.graduationDate || editorContent.education?.[0]?.graduationDate || 'Not found in resume';
  const resumeDegree = editorContent.extractedSignals?.degree || editorContent.education?.[0]?.degree || 'Not found in resume';
  const expectedBatches = opportunity.graduationBatchEligibility || [];

  const potentialEligibilityConcerns = [];
  if (eligEval.eligibilityStatus === 'INELIGIBLE') {
    potentialEligibilityConcerns.push(eligEval.eligibilityReason);
  } else if (eligEval.eligibilityStatus === 'UNKNOWN') {
    potentialEligibilityConcerns.push(eligEval.eligibilityReason);
  }
  if (expectedBatches.length > 0 && resumeGrad !== 'Not found in resume' && !expectedBatches.some(b => resumeGrad.includes(b))) {
    potentialEligibilityConcerns.push(`Resume education date (${resumeGrad}) does not explicitly show required batch (${expectedBatches.join(', ')}). Do not fabricate graduation dates.`);
  }
  if (resumeDegree === 'Not found in resume') {
    potentialEligibilityConcerns.push('Degree title missing from resume text; confirm authentic degree appears in Education section.');
  }

  // Compute Job-Specific Orbit Estimated ATS Compatibility Score (0-100 across 8 dimensions)
  const deepJobAnalysis = extractDeepJobAnalysis(opportunity);
  const allBulletsText = [
    ...(editorContent.experience || []).flatMap(e => e.bullets || []),
    ...(editorContent.projects || []).flatMap(p => p.bullets || [])
  ].join(' ');

  // Skills present in Skills section but poorly evidenced in bullets/projects
  const poorlyDescribedSkills = matchedSkills.filter(sk =>
    resumeSkillSet.has(sk.toLowerCase()) && !hasSkillInText(sk, allBulletsText)
  );

  const reqTotal = jobSignals.requiredSkills.length || 1;
  const matchedReqCount = matchedSkills.filter(m => jobSignals.requiredSkills.some(r => r.toLowerCase() === m.toLowerCase())).length;
  const technicalSkillAlignment = jobSignals.requiredSkills.length > 0
    ? Math.round((matchedReqCount / reqTotal) * 25)
    : Math.min(20, flatResumeSkills.length * 3);

  const totalKw = jobSignals.jobKeywords.length + jobSignals.preferredSkills.length;
  const matchedKwCount = relevantKeywords.length + (jobSignals.preferredSkills.length - missingPreferredSkills.length);
  const keywordAlignment = totalKw > 0
    ? Math.round((matchedKwCount / totalKw) * 15)
    : 8;

  const educationAlignmentScore = eligEval.eligibilityStatus === 'INELIGIBLE' ? 2 : ((editorContent.education || []).length > 0 ? 10 : 4);
  const experienceAlignment = relevantExperience.length > 0 ? 10 : ((editorContent.experience || []).length > 0 ? 6 : 3);
  const projectRelevance = relevantProjects.length >= 2 ? 15 : relevantProjects.length === 1 ? 11 : ((editorContent.projects || []).length > 0 ? 5 : 0);

  const titleWords = String(opportunity.title || '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 2 && !['and', 'the', 'for', 'with'].includes(w));
  const titleHits = titleWords.filter(w => resumeText.toLowerCase().includes(w)).length;
  const roleTitleAlignment = titleWords.length > 0 ? Math.round((titleHits / titleWords.length) * 10) : 5;

  const hasSummary = Boolean(editorContent.summary && editorContent.summary !== 'Not found in resume');
  const hasEdu = (editorContent.education || []).length > 0;
  const hasSkills = flatResumeSkills.length >= 3;
  const structureAndParsingQuality = (hasSummary ? 2 : 0) + (hasEdu ? 3 : 0) + (hasSkills ? 2 : 0);

  const quantifiedBullets = [
    ...(editorContent.experience || []).flatMap(e => e.bullets || []),
    ...(editorContent.projects || []).flatMap(p => p.bullets || [])
  ].filter(b => /\d+%|\d+x|\d+\s*(?:ms|s|users|requests|kb|mb|rows|hours)/i.test(b)).length;
  const evidencedSkillBonus = Math.max(0, matchedSkills.length - poorlyDescribedSkills.length);
  const achievementAndEvidenceQuality = Math.min(8, (quantifiedBullets > 0 ? 4 : 1) + (evidencedSkillBonus >= 2 ? 4 : evidencedSkillBonus * 2));

  const tailoredScore = Math.max(0, Math.min(100,
    technicalSkillAlignment +
    keywordAlignment +
    educationAlignmentScore +
    experienceAlignment +
    projectRelevance +
    roleTitleAlignment +
    structureAndParsingQuality +
    achievementAndEvidenceQuality
  ));

  const scoreBreakdown = {
    keywordAlignment: { score: keywordAlignment, max: 15, explanation: `Matched ${matchedKwCount}/${totalKw || 0} domain keywords & preferred skills.` },
    technicalSkillAlignment: { score: technicalSkillAlignment, max: 25, explanation: `Matched ${matchedReqCount}/${jobSignals.requiredSkills.length} mandatory technical skills.` },
    educationAlignment: { score: educationAlignmentScore, max: 10, explanation: eligEval.eligibilityReason },
    experienceAlignment: { score: experienceAlignment, max: 10, explanation: relevantExperience.length > 0 ? `${relevantExperience.length} experience entry aligned with job terms.` : 'Experience entries have limited direct keyword overlap.' },
    projectRelevance: { score: projectRelevance, max: 15, explanation: `${relevantProjects.length} project(s) demonstrate target stack evidence.` },
    roleTitleAlignment: { score: roleTitleAlignment, max: 10, explanation: `Role terminology alignment with "${opportunity.title || 'Target Role'}".` },
    structureAndParsingQuality: { score: structureAndParsingQuality, max: 7, explanation: 'Evaluates presence of Summary, Education, and structured Skills.' },
    achievementAndEvidenceQuality: { score: achievementAndEvidenceQuality, max: 8, explanation: `Credits demonstrated bullet evidence (${evidencedSkillBonus} skills evidenced in bullets) and quantified impact, not keyword stuffing.` }
  };

  const keywordCoveragePct = (jobSignals.requiredSkills.length + jobSignals.jobKeywords.length) > 0
    ? Math.round(((matchedReqCount + relevantKeywords.length) / (jobSignals.requiredSkills.length + jobSignals.jobKeywords.length)) * 100)
    : 100;

  const formattingIssues = [];
  if (!hasSummary) formattingIssues.push('Missing tailored Professional Summary.');
  if (!hasEdu) formattingIssues.push('Education section not detected.');
  if (poorlyDescribedSkills.length > 0) {
    formattingIssues.push(`Skills listed without project/experience bullet evidence: ${poorlyDescribedSkills.slice(0, 5).join(', ')}.`);
  }

  const furtherImprovementSuggestions = [];
  if (missingRequiredSkills.length > 0) {
    furtherImprovementSuggestions.push(`Address mandatory skill gaps honestly (build projects or learn): ${missingRequiredSkills.slice(0, 5).join(', ')}.`);
  }
  if (poorlyDescribedSkills.length > 0) {
    furtherImprovementSuggestions.push(`Add concrete project/experience bullets demonstrating ${poorlyDescribedSkills.slice(0, 4).join(', ')} instead of only listing them in Skills.`);
  }
  if (quantifiedBullets === 0) {
    furtherImprovementSuggestions.push('Add truthful, verifiable engineering metrics (latency, throughput, test coverage) only where you actually measured them.');
  }

  // Build specific before-and-after Tailoring Recommendations (never invent skills/achievements)
  const recommendations = [];

  if (scoredProjects.length >= 2 && scoredProjects[0].originalIndex !== 0 && scoredProjects[0].overlapScore > scoredProjects.find(p => p.originalIndex === 0)?.overlapScore) {
    const bestProj = scoredProjects[0];
    recommendations.push({
      id: 'tailor_reorder_projects',
      category: 'Project Ordering',
      priority: 'high',
      title: `Move most job-relevant project ("${bestProj.title}") to top of Projects`,
      reason: `Matches ${bestProj.matchedTerms.join(', ')} required by ${opportunity.company}, placing strongest evidence first for recruiters.`,
      beforeExample: `Current first project: ${editorContent.projects[0]?.name}`,
      afterSuggestion: `First project becomes: ${bestProj.title} (${bestProj.matchedTerms.join(', ')})`,
      canAutoApply: true,
      patchType: 'REORDER_PROJECTS',
      patchPayload: { bestProjectId: bestProj.id }
    });
  }

  if (matchedSkills.length > 0 && flatResumeSkills.length > 2) {
    recommendations.push({
      id: 'tailor_prioritize_skills',
      category: 'Skills Emphasis',
      priority: 'medium',
      title: `Prioritize matched ${opportunity.company} keywords first in Technical Skills`,
      reason: `Places verified skills (${matchedSkills.slice(0, 6).join(', ')}) at the front of each skill category.`,
      beforeExample: flatResumeSkills.slice(0, 6).join(', '),
      afterSuggestion: [...matchedSkills.slice(0, 6), ...flatResumeSkills.filter(s => !matchedSkills.some(m => m.toLowerCase() === s.toLowerCase()))].slice(0, 8).join(', '),
      canAutoApply: true,
      patchType: 'PRIORITIZE_SKILLS',
      patchPayload: { matchedSkills }
    });
  }

  if (profileSupportedGaps.length > 0) {
    recommendations.push({
      id: 'tailor_surface_verified_skills',
      category: 'Verified Profile Skills',
      priority: 'high',
      title: `Add profile-verified skills missing from resume: ${profileSupportedGaps.join(', ')}`,
      reason: `These required skills appear in your verified CareerOS Candidate Profile (${profile?.institution || 'Profile'}) and match this job. Add only those you are confident discussing in interviews.`,
      beforeExample: `Current skills count: ${flatResumeSkills.length}`,
      afterSuggestion: `Include verified profile skills: ${profileSupportedGaps.join(', ')}`,
      canAutoApply: true,
      patchType: 'ADD_VERIFIED_SKILLS',
      patchPayload: { skillsToAdd: profileSupportedGaps }
    });
  }

  const verifiedIntersection = matchedSkills.length > 0 ? matchedSkills.slice(0, 5) : flatResumeSkills.slice(0, 5);
  if (verifiedIntersection.length > 0) {
    const degLabel = resumeDegree !== 'Not found in resume' ? resumeDegree : (profile?.degree || 'Computer Science student');
    const roleSummary = `${degLabel} targeting ${opportunity.title} at ${opportunity.company}, bringing hands-on engineering experience with ${verifiedIntersection.join(', ')}.`;
    if ((editorContent.summary || '').trim() !== roleSummary.trim()) {
      recommendations.push({
        id: 'tailor_summary',
        category: 'Tailored Summary',
        priority: 'high',
        title: `Align Professional Summary to ${opportunity.company} — ${opportunity.title}`,
        reason: 'Connects your genuine degree and matched technologies directly to this vacancy without fabricating experience.',
        beforeExample: editorContent.summary || 'Not found in resume',
        afterSuggestion: roleSummary,
        canAutoApply: true,
        patchType: 'UPDATE_SUMMARY',
        patchPayload: { summary: roleSummary }
      });
    }
  }

  const passiveBullet = [...(editorContent.projects || []), ...(editorContent.experience || [])]
    .flatMap(e => e.bullets || [])
    .find(b => /^(worked on|helped with|responsible for|did|made)\b/i.test(b.trim()));
  if (passiveBullet) {
    const strengthened = passiveBullet
      .replace(/^worked on\s+/i, 'Engineered ')
      .replace(/^helped with\s+/i, 'Collaborated to build ')
      .replace(/^responsible for\s+/i, 'Designed and delivered ')
      .replace(/^made\s+/i, 'Implemented ');
    recommendations.push({
      id: 'tailor_strengthen_bullets',
      category: 'Bullet Clarity',
      priority: 'medium',
      title: 'Convert passive bullet opening into active engineering phrasing',
      reason: 'Improves technical clarity while preserving exact factual scope.',
      beforeExample: passiveBullet,
      afterSuggestion: strengthened,
      canAutoApply: true,
      patchType: 'STRENGTHEN_BULLETS'
    });
  }

  if (unverifiedSkillGaps.length > 0) {
    recommendations.push({
      id: 'tailor_unverified_gap_warning',
      category: 'Unverified Skill Gaps',
      priority: 'low',
      title: `Unverified employer skills not found in resume or profile: ${unverifiedSkillGaps.slice(0, 6).join(', ')}`,
      reason: 'CareerOS will never fabricate missing skills. Learn or build experience with these technologies rather than adding unverified keywords.',
      canAutoApply: false
    });
  }

  // Requirement-to-Evidence Mapping Table
  const requirementEvidenceMap = [];
  const findEvidenceLocation = (term) => {
    for (const exp of (editorContent.experience || [])) {
      const text = `${exp.role} ${exp.company} ${(exp.bullets || []).join(' ')}`;
      if (hasSkillInText(term, text)) return { evidence: `${exp.role} (${exp.company || 'Experience'})`, location: 'Experience' };
    }
    for (const proj of visibleProjects) {
      const text = `${proj.name} ${proj.description || ''} ${(proj.techStack || []).join(' ')} ${(proj.bullets || []).join(' ')}`;
      if (hasSkillInText(term, text)) return { evidence: proj.name, location: 'Projects' };
    }
    if (resumeSkillSet.has(term.toLowerCase())) {
      return { evidence: `Listed in Skills (${term})`, location: 'Technical Skills' };
    }
    return null;
  };

  for (const sk of jobSignals.requiredSkills.slice(0, 10)) {
    const ev = findEvidenceLocation(sk);
    requirementEvidenceMap.push({
      requirement: sk,
      requirementType: 'Required skill',
      evidence: ev ? ev.evidence : 'No evidence in resume',
      location: ev ? ev.location : 'None',
      action: ev ? (ev.location === 'Technical Skills' ? 'Strengthen in bullets' : 'Highlight') : 'Report gap'
    });
  }
  for (const sk of jobSignals.preferredSkills.slice(0, 6)) {
    const ev = findEvidenceLocation(sk);
    requirementEvidenceMap.push({
      requirement: sk,
      requirementType: 'Preferred skill',
      evidence: ev ? ev.evidence : 'No evidence in resume',
      location: ev ? ev.location : 'None',
      action: ev ? 'Include if useful' : 'Optional gap'
    });
  }
  for (const resp of (deepJobAnalysis.responsibilities || []).slice(0, 4)) {
    const relExp = relevantExperience[0] || relevantProjects[0] || null;
    requirementEvidenceMap.push({
      requirement: resp.slice(0, 90),
      requirementType: 'Responsibility',
      evidence: relExp ? relExp.title : 'No directly aligned entry',
      location: relevantExperience[0] ? 'Experience' : (relevantProjects[0] ? 'Projects' : 'None'),
      action: relExp ? 'Rewrite accurately' : 'Report gap'
    });
  }

  return {
    tailoredScore,
    scoreLabel: "CareerOS Estimated ATS Compatibility Score",
    assessmentDisclaimer: "CareerOS's estimated job-specific ATS compatibility score (not an actual employer ATS score). Credits demonstrated evidence and does not alter mandatory employer eligibility criteria.",
    scoreBreakdown,
    requirementEvidenceMap,
    keywordCoveragePct,
    missingMandatoryRequirements: deepJobAnalysis.mandatoryQualifications.filter((_, idx) => idx < 3 && missingRequiredSkills.length > 0),
    poorlyDescribedSkills,
    formattingIssues,
    furtherImprovementSuggestions,
    deepJobAnalysis,
    eligibilityStatus: eligEval.eligibilityStatus,
    eligibilityReason: eligEval.eligibilityReason,
    eligibilityDetails: eligEval.eligibilityDetails,
    potentialEligibilityConcerns,
    educationAlignment: {
      resumeDegree,
      resumeGraduationDate: resumeGrad,
      requiredBatches: expectedBatches,
      aligned: eligEval.eligibilityStatus !== 'INELIGIBLE'
    },
    matchedSkills,
    missingRequiredSkills,
    missingPreferredSkills,
    profileSupportedGaps,
    unverifiedSkillGaps,
    relevantKeywords,
    relevantProjects,
    relevantExperience,
    weakOrUnrelatedContent,
    recommendations,
    analyzedAt: new Date().toISOString()
  };
}

export function applyTailoringSuggestionToContent(editorContent = {}, suggestion = {}) {
  const next = JSON.parse(JSON.stringify(editorContent));

  if (suggestion.patchType === 'REORDER_PROJECTS' && suggestion.patchPayload?.bestProjectId && Array.isArray(next.projects)) {
    const idx = next.projects.findIndex(p => p.id === suggestion.patchPayload.bestProjectId);
    if (idx > 0) {
      const [picked] = next.projects.splice(idx, 1);
      next.projects.unshift(picked);
    }
  } else if (suggestion.patchType === 'PRIORITIZE_SKILLS' && suggestion.patchPayload?.matchedSkills) {
    const matchedLower = new Set(suggestion.patchPayload.matchedSkills.map(s => s.toLowerCase()));
    const sortByMatch = (arr = []) => [
      ...arr.filter(s => matchedLower.has(s.toLowerCase())),
      ...arr.filter(s => !matchedLower.has(s.toLowerCase()))
    ];
    if (next.skills && !Array.isArray(next.skills)) {
      next.skills.languages = sortByMatch(next.skills.languages);
      next.skills.frameworks = sortByMatch(next.skills.frameworks);
      next.skills.databases = sortByMatch(next.skills.databases);
      next.skills.tools = sortByMatch(next.skills.tools);
      next.skills.all = sortByMatch(next.skills.all);
    }
  } else if (suggestion.patchType === 'ADD_VERIFIED_SKILLS' && Array.isArray(suggestion.patchPayload?.skillsToAdd)) {
    const added = suggestion.patchPayload.skillsToAdd;
    const categorized = extractCategorizedSkills(added.join(', '));
    if (!next.skills || Array.isArray(next.skills)) {
      const existing = Array.isArray(next.skills) ? next.skills : [];
      next.skills = { languages: [], frameworks: [], databases: [], tools: [], all: existing };
    }
    for (const cat of ['languages', 'frameworks', 'databases', 'tools', 'all']) {
      const curr = new Set((next.skills[cat] || []).map(s => s.toLowerCase()));
      for (const s of (cat === 'all' ? added : categorized[cat])) {
        if (!curr.has(s.toLowerCase())) {
          next.skills[cat] = [...(next.skills[cat] || []), s];
          curr.add(s.toLowerCase());
        }
      }
    }
  } else if (suggestion.patchType === 'CATEGORIZE_SKILLS') {
    const flat = Array.isArray(next.skills) ? next.skills : (next.skills?.all || []);
    const categorized = extractCategorizedSkills(flat.join(', '));
    const mergedAll = Array.from(new Set([...categorized.all, ...flat]));
    next.skills = { ...categorized, all: mergedAll };
  } else if (suggestion.patchType === 'UPDATE_SUMMARY' && suggestion.patchPayload?.summary) {
    next.summary = suggestion.patchPayload.summary;
    if (Array.isArray(next.sectionOrder) && !next.sectionOrder.includes('summary')) {
      next.sectionOrder.unshift('summary');
    }
  } else if (suggestion.patchType === 'STRENGTHEN_BULLETS') {
    const strengthen = (b) => b
      .replace(/^worked on\s+/i, 'Engineered ')
      .replace(/^helped with\s+/i, 'Collaborated to implement ')
      .replace(/^responsible for\s+/i, 'Designed and delivered ')
      .replace(/^did\s+/i, 'Executed ')
      .replace(/^made\s+/i, 'Built ');
    for (const exp of (next.experience || [])) {
      exp.bullets = (exp.bullets || []).map(strengthen);
    }
    for (const proj of (next.projects || [])) {
      proj.bullets = (proj.bullets || []).map(strengthen);
    }
  }

  return next;
}
