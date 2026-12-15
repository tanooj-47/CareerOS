// Base interface and authentic metadata extraction helpers for all job source adapters

export class BaseJobSourceAdapter {
  constructor(sourceConfig) {
    this.id = sourceConfig.id;
    this.name = sourceConfig.name;
    this.type = sourceConfig.type; // 'greenhouse' | 'lever' | 'ashby' | 'smartrecruiters' | 'official'
    this.company = sourceConfig.company;
    this.companyLogo = sourceConfig.companyLogo;
    this.config = sourceConfig.config || {};
    this.enabled = sourceConfig.enabled !== false;
    this.lastSync = null;
    this.lastError = null;
    this.syncCount = 0;
    this.isLive = false;
  }

  async fetchJobs() {
    throw new Error("fetchJobs() must be implemented by source adapter subclass.");
  }

  // Extract genuine technical skills mentioned in employer title/description (never invent fallback skills)
  extractSkills(text) {
    if (!text) return [];
    const knownSkills = [
      "JavaScript", "TypeScript", "Python", "Java", "C++", "C#", "Golang", "Rust",
      "React", "Next.js", "Vue.js", "Angular", "Node.js", "Express", "FastAPI", "Django", "Spring Boot",
      "Tailwind CSS", "HTML", "CSS", "SQL", "PostgreSQL", "MySQL", "MongoDB", "Redis",
      "Docker", "Kubernetes", "AWS", "GCP", "Azure", "Terraform", "Git", "Linux", "CI/CD",
      "Kafka", "RabbitMQ", "REST APIs", "GraphQL", "gRPC", "WebSockets",
      "PyTorch", "TensorFlow", "NLP", "LLMs", "LangChain", "Vector Databases",
      "Data Structures", "Algorithms", "System Design", "Microservices"
    ];

    const found = knownSkills.filter(s => {
      const escaped = s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const pattern = `(?:^|[^a-z0-9])${escaped}(?=$|[^a-z0-9+#])`;
      return new RegExp(pattern, 'i').test(text);
    });

    // Also match standalone "Go" carefully only when case-sensitive "Go" alongside backend context
    if (!found.includes("Golang") && /\bGo\b/.test(text) && /(backend|systems|api|microservices|kubernetes|docker)/i.test(text)) {
      found.push("Go");
    }

    return Array.from(new Set(found));
  }

  // Strictly classify Internship vs Full-time Job using word boundaries (never match "Internals"/"Internal"/"International")
  classifyType(title = "", commitment = "") {
    const titleLower = title.toLowerCase();
    const commitmentLower = commitment.toLowerCase();
    // Guard: explicit senior/lead/principal/director/manager titles without intern keyword are never internships
    const explicitSeniorTitle = /\b(sr\.?|senior|principal|staff|director|vp|vice\s+president|chief|architect)\b/i;
    const internPattern = /\b(intern|internship|internships|co[\s-]?op|summer\s+analyst|student\s+trainee|student\s+developer|apprentice|apprenticeship|technical\s+trainee|engineering\s+trainee)\b/i;

    if (internPattern.test(titleLower)) {
      return "internship";
    }
    if (explicitSeniorTitle.test(titleLower)) {
      return "job";
    }
    if (internPattern.test(commitmentLower)) {
      return "internship";
    }
    return "job";
  }

  // Explicitly distinguish seniority and hiring track without labeling senior/sales jobs as fresher
  classifySeniorityLevel(title = "", text = "", opportunityType = "job") {
    const titleLower = (title || "").toLowerCase();
    const body = `${text || ""}`;

    if (opportunityType === "internship") {
      return "Internship";
    }
    if (/\b(phd|ph\.d\.?|principal|distinguished|fellow|vp|vice\s+president|director|head\s+of|chief)\b/i.test(titleLower)) {
      return "Senior-level";
    }
    if (/\b(senior|sr\.?|staff|architect)\b/i.test(titleLower)) {
      return "Senior-level";
    }
    if (/\b(manager|lead)\b/i.test(titleLower)) {
      return "Senior-level";
    }
    if (/\b(iii|iv|sde\s*-?\s*2|sde\s*-?\s*ii|sde\s*-?\s*3|sde\s*-?\s*iii|engineer\s+ii|engineer\s+iii|experienced)\b/i.test(titleLower)) {
      return "Experienced professional";
    }
    if (
      /\b(graduate\s+engineer\s+trainee|graduate\s+trainee|university\s+graduate|new\s+grad|campus\s+drive|campus\s+hire|national\s+qualifier)\b/i.test(titleLower) ||
      /\bGET\b/.test(title || "") ||
      /\b(university\s+graduate\s+(?:program|role)|new\s+grad\s+(?:software|engineer|program|role)|campus\s+(?:recruitment|hiring)\s+drive|graduate\s+engineer\s+trainee)\b/i.test(body)
    ) {
      return "Graduate trainee";
    }
    if (
      /\b(fresher|entry[\s-]*level|junior|jr\.?|sde[\s-]*1|sde[\s-]*i|swe[\s-]*1|software\s+engineer\s+(?:i|1)\b|backend\s+engineer\s+(?:i|1)\b|frontend\s+engineer\s+(?:i|1)\b|associate\s+software|associate\s+developer|application\s+developer|programmer\s+analyst|technology\s+analyst|software\s+development\s+associate|trainee\s+engineer|early\s+careers?)\b/i.test(titleLower) ||
      /\b(entry[\s-]*level\s+(?:role|engineer|position)|0\s*-\s*[12]\s*(?:years?|yrs?)|recent\s+graduate|fresh\s+graduate)\b/i.test(body)
    ) {
      return "Entry-level";
    }

    // Check explicit numeric years in description text
    const expInfo = this.extractExperienceRequirement(title, text);
    if (expInfo.experienceMinYears !== null) {
      if (expInfo.experienceMinYears >= 4) return "Senior-level";
      if (expInfo.experienceMinYears >= 2) return "Experienced professional";
      return "Entry-level";
    }

    return "Full-time";
  }

  // Classify role category with strict word boundaries
  classifyRoleCategory(title = "", department = "") {
    const combined = `${title} ${department}`.toLowerCase();

    // Non-engineering check first if title explicitly denotes business/sales/ops/finance/legal/HR
    const nonTechTitle = /\b(account\s+executive|sales|recruiter|recruiting|talent\s+partner|people\s+team|payroll|legal|counsel|attorney|copywriter|marketing|abm|collections?|finance|financial\s+analyst|accountant|audit|compliance|operations?\s+manager|customer\s+success|customer\s+support|business\s+development|partner\s+development|executive\s+assistant|workplace|facilities|real\s+estate|tax|treasury|procurement)\b/i;
    const isExplicitEng = /\b(software|developer|engineer|engineering|sde|swe|programmer|devops|sre|architect|machine\s+learning|data\s+scientist|ai\s+engineer|ml\s+engineer)\b/i;

    if (nonTechTitle.test(title) && !isExplicitEng.test(title)) {
      return "Non-Engineering";
    }

    if (/\b(full[\s-]*stack|fullstack)\b/i.test(combined)) return "Fullstack";
    if (/\b(front[\s-]*end|frontend|ui\s+engineer|web\s+developer)\b/i.test(combined)) return "Frontend";
    if (/\b(back[\s-]*end|backend|server\s+engineer|distributed\s+systems|core\s+payments)\b/i.test(combined)) return "Backend";
    if (/\b(ai|ml|machine\s+learning|deep\s+learning|data\s+scien\w*|applied\s+scientist|llm|nlp|computer\s+vision|agentic)\b/i.test(combined)) return "AI/ML";
    if (/\b(devops|sre|site\s+reliability|cloud\s+engineer|infrastructure|platform\s+reliability|security\s+engineer)\b/i.test(combined)) return "DevOps";
    if (/\b(qa|quality\s+assurance|sdet|test\s+engineer)\b/i.test(combined)) return "QA";
    if (/\b(software|developer|engineer|sde|swe|programmer|application\s+developer)\b/i.test(combined)) return "Software Engineering";

    return "Other / Business";
  }

  classifyWorkMode(location = "", text = "") {
    const combined = `${location} ${text}`;
    if (/\b(remote|work\s+from\s+anywhere|wfh)\b/i.test(combined)) {
      return "Remote";
    }
    if (/\bhybrid\b/i.test(combined)) {
      return "Hybrid";
    }
    if (location && location.trim() && !/not\s+specified|unknown/i.test(location)) {
      return "Onsite";
    }
    return "Unspecified";
  }

  // Extract genuinely disclosed graduation batch eligibility (return [] when undisclosed)
  extractBatchEligibility(title = "", text = "") {
    const combined = `${title} ${text}`;
    const batches = new Set();

    // Only capture years explicitly tied to batch / class / graduating / pass-out / internship cohorts (supports lists like 2026/2027)
    const pattern1 = /(?:batch\s*(?:of|:)?|class\s*of|graduating\s*(?:in|by)?|pass[\s-]*out|summer|spring|winter|fall|intern(?:ship)?)\s*(?:of|\()?\s*((?:202[3-9])(?:\s*(?:\/|,|&|-|\bor\b|\band\b)\s*202[3-9])*)/gi;
    const pattern2 = /((?:202[3-9])(?:\s*(?:\/|,|&|-|\bor\b|\band\b)\s*202[3-9])*)\s*(?:batch|graduates?|grads?|pass[\s-]*out|intern(?:ship)?|cohort|summer|spring|winter|fall)/gi;

    let m;
    while ((m = pattern1.exec(combined)) !== null) {
      for (const y of (m[1].match(/202[3-9]/g) || [])) batches.add(y);
    }
    while ((m = pattern2.exec(combined)) !== null) {
      for (const y of (m[1].match(/202[3-9]/g) || [])) batches.add(y);
    }

    // Check "(2027)" or "(Summer 2026/2027)" directly in internship titles
    if (/\bintern/i.test(title)) {
      const parenGroups = title.match(/\([^)]*\)/g) || [];
      for (const grp of parenGroups) {
        for (const y of (grp.match(/\b202[4-9]\b/g) || [])) batches.add(y);
      }
    }

    const sorted = Array.from(batches).sort();
    return {
      graduationBatchEligibility: sorted,
      batch: sorted.length > 0 ? sorted.join(' / ') : null
    };
  }

  // Extract genuinely disclosed experience requirement (never invent defaults)
  extractExperienceRequirement(title = "", text = "") {
    const combined = `${text || ""}`;
    // Explicit year patterns from description
    const yearMatch = combined.match(/(?:minimum\s+(?:of\s+)?|at\s+least\s+)?(\d+\s*(?:\+|to|-|–)?\s*(?:\d+)?\s*(?:\+)?\s*(?:years?|yrs?))\s+(?:of\s+)?(?:relevant\s+|industry\s+|software\s+|professional\s+|work\s+)?experience/i)
      || combined.match(/experience\s*[:\-]?\s*(\d+\s*(?:\+|to|-|–)?\s*(?:\d+)?\s*(?:years?|yrs?))/i);

    if (yearMatch) {
      const minNumMatch = yearMatch[1].match(/\d+/);
      const minNum = minNumMatch ? parseInt(minNumMatch[0], 10) : null;
      return {
        experience: yearMatch[1].trim(),
        experienceMinYears: !isNaN(minNum) ? minNum : null,
        experienceSource: "employer_disclosed"
      };
    }

    if (/\b(fresher|0\s*-\s*1\s*yrs?|0\s*-\s*2\s*yrs?|entry[\s-]*level)\b/i.test(`${title} ${combined}`)) {
      return {
        experience: "Fresher / Entry-level",
        experienceMinYears: 0,
        experienceSource: "employer_disclosed"
      };
    }

    if (/\b(intern|internship|co[\s-]?op)\b/i.test(title)) {
      return {
        experience: "Student / Intern",
        experienceMinYears: 0,
        experienceSource: "title_disclosed"
      };
    }

    if (/\b(senior|sr\.?|staff|principal|lead|manager|director|vp|head\s+of|architect|iii|iv|sde[\s-]*[23]|engineer\s+ii+)\b/i.test(title)) {
      return {
        experience: "Senior / Experienced role (years not specified in summary)",
        experienceMinYears: null,
        experienceSource: "title_seniority"
      };
    }

    return {
      experience: null,
      experienceMinYears: null,
      experienceSource: "not_specified"
    };
  }

  // Extract genuinely disclosed compensation only (return null when undisclosed)
  extractCompensation(text = "") {
    if (!text) {
      return { compensation: null, salaryMin: null, salaryMax: null, salaryCurrency: null, stipendMin: null, stipendMax: null };
    }
    const lpaMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:-|to|–)\s*(\d+(?:\.\d+)?)\s*LPA/i);
    if (lpaMatch) {
      return {
        compensation: `${lpaMatch[1]} - ${lpaMatch[2]} LPA`,
        salaryMin: parseFloat(lpaMatch[1]),
        salaryMax: parseFloat(lpaMatch[2]),
        salaryCurrency: "LPA",
        stipendMin: null,
        stipendMax: null
      };
    }

    const usdMatch = text.match(/\$\s?(\d{2,3}(?:,\d{3})+)\s*(?:-|to|–|—)\s*\$?\s?(\d{2,3}(?:,\d{3})+)/i);
    if (usdMatch) {
      return {
        compensation: `$${usdMatch[1]} - $${usdMatch[2]}`,
        salaryMin: null,
        salaryMax: null,
        salaryCurrency: "USD",
        stipendMin: null,
        stipendMax: null
      };
    }

    return { compensation: null, salaryMin: null, salaryMax: null, salaryCurrency: null, stipendMin: null, stipendMax: null };
  }
}
