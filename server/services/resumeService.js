// Comprehensive Resume Parsing, Section Extraction, and 8-Dimension General ATS Intelligence Engine

import { renderPlainTextFromEditorContent } from './documentService.js';

export const ROLE_KEYWORD_TAXONOMY = {
  "Software Development Engineer (SDE)": [
    "Data Structures", "Algorithms", "C++", "Java", "Python", "JavaScript", "SQL", "Databases",
    "Git", "OOP", "System Design", "Operating Systems", "REST APIs", "Backend development"
  ],
  "Software Development Engineer (SDE-1)": [
    "Data Structures", "Algorithms", "Java", "C++", "Python", "SQL", "Git", "OOP",
    "System Design", "Operating Systems", "Computer Networks", "DBMS", "REST APIs", "Unit Testing"
  ],
  "Software Engineer": [
    "Data Structures", "Algorithms", "C++", "Python", "Java", "JavaScript", "Databases",
    "REST APIs", "Git", "Testing", "Linux", "Cloud"
  ],
  "Backend Developer": [
    "Node.js", "Express", "Python", "Java", "C++", "PostgreSQL", "MySQL", "MongoDB", "Redis",
    "REST APIs", "Databases", "Docker", "Microservices", "Authentication", "Git"
  ],
  "Backend Engineer": [
    "Node.js", "Express", "Python", "Go", "Java", "PostgreSQL", "MongoDB", "Redis",
    "Docker", "Kafka", "Microservices", "RESTful APIs", "gRPC", "AWS", "CI/CD"
  ],
  "Full-Stack Developer": [
    "JavaScript", "TypeScript", "HTML", "CSS", "React", "Node.js", "Express", "PostgreSQL",
    "MongoDB", "Databases", "REST APIs", "Git", "Docker"
  ],
  "Full Stack Developer": [
    "React", "Node.js", "TypeScript", "PostgreSQL", "MongoDB", "Express", "Docker",
    "Git", "REST APIs", "Tailwind CSS", "Next.js", "Authentication", "Cloud Deployment"
  ],
  "Frontend Engineer": [
    "JavaScript", "TypeScript", "React", "Next.js", "HTML", "CSS", "Tailwind CSS",
    "Redux", "Web Performance", "Responsive Design", "Jest", "Vite", "GraphQL"
  ],
  "AI/ML Engineer": [
    "Python", "PyTorch", "TensorFlow", "Scikit-Learn", "NLP", "LLMs", "LangChain",
    "Vector Databases", "FastAPI", "Docker", "Pandas", "NumPy", "AI/ML"
  ],
  "DevOps Engineer": [
    "Docker", "Kubernetes", "AWS", "Linux", "Terraform", "CI/CD", "GitHub Actions",
    "Prometheus", "Grafana", "Bash", "Nginx"
  ]
};

const SKILL_CATALOG = {
  languages: [
    "C++", "Python", "Java", "JavaScript", "TypeScript", "C#", "Go", "Golang", "Rust",
    "SQL", "HTML", "HTML5", "CSS", "CSS3", "Bash", "PHP", "Ruby"
  ],
  frameworks: [
    "React", "Next.js", "Vue.js", "Angular", "Node.js", "Express", "FastAPI", "Django",
    "Flask", "Spring Boot", "Tailwind CSS", "Bootstrap", "Redux", "PyTorch", "TensorFlow",
    "Scikit-Learn", "LangChain", "Pandas", "NumPy", "Jest", "Vite"
  ],
  databases: [
    "PostgreSQL", "MySQL", "MongoDB", "Redis", "SQLite", "DynamoDB", "Vector Databases", "DBMS", "Databases"
  ],
  tools: [
    "Docker", "Kubernetes", "AWS", "GCP", "Azure", "Terraform", "Linux", "Git", "GitHub Actions",
    "CI/CD", "Kafka", "RabbitMQ", "GraphQL", "REST APIs", "RESTful APIs", "gRPC", "WebSockets",
    "Postman", "Microservices", "Data Structures", "Algorithms", "System Design", "OOP",
    "Operating Systems", "Computer Networks", "Backend development", "Full-stack development", "AI/ML"
  ]
};

export const COMMON_TECH_SKILLS = Array.from(new Set([
  ...SKILL_CATALOG.languages,
  ...SKILL_CATALOG.frameworks,
  ...SKILL_CATALOG.databases,
  ...SKILL_CATALOG.tools
]));

export function extractTextFromContent(rawContent) {
  if (typeof rawContent === 'string') return rawContent;
  if (Buffer.isBuffer(rawContent)) {
    return rawContent.toString('utf-8').replace(/[^\x09\x0A\x0D\x20-\x7E]/g, ' ');
  }
  return '';
}

function matchSkillInText(skill, text) {
  const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = `(?:^|[^a-z0-9+#])${escaped}(?=$|[^a-z0-9+#])`;
  return new RegExp(pattern, 'i').test(text);
}

export function extractCategorizedSkills(text = "") {
  const result = { languages: [], frameworks: [], databases: [], tools: [], all: [] };
  if (!text) return result;

  const seen = new Set();
  for (const [cat, list] of Object.entries(SKILL_CATALOG)) {
    for (const sk of list) {
      if (matchSkillInText(sk, text)) {
        result[cat].push(sk);
        if (!seen.has(sk.toLowerCase())) {
          seen.add(sk.toLowerCase());
          result.all.push(sk);
        }
      }
    }
  }
  return result;
}

const SECTION_HEADER_PATTERNS = [
  { key: 'summary', regex: /^(?:#+\s*)?(?:professional\s+summary|career\s+summary|summary|profile|objective|career\s+objective|about(?:\s+me)?)\s*:?\s*$/i },
  { key: 'education', regex: /^(?:#+\s*)?(?:education|academic\s+background|academics|educational\s+qualifications)\s*:?\s*$/i },
  { key: 'skills', regex: /^(?:#+\s*)?(?:technical\s+skills|skills|core\s+competencies|skills\s*(?:&|and)\s*tools|technologies|tech\s+stack)\s*:?\s*$/i },
  { key: 'experience', regex: /^(?:#+\s*)?(?:work\s+experience|experience|professional\s+experience|internships|employment(?:\s+history)?|experience\s*(?:&|and)\s*internships)\s*:?\s*$/i },
  { key: 'projects', regex: /^(?:#+\s*)?(?:projects|academic\s+projects|personal\s+projects|key\s+projects|technical\s+projects)\s*:?\s*$/i },
  { key: 'certifications', regex: /^(?:#+\s*)?(?:certifications?(?:\s*(?:&|and)\s*(?:achievements?|awards?|licenses?|courses?))?|licenses?\s*(?:&|and)\s*certifications?|courses?\s*(?:&|and)\s*certifications?)\s*:?\s*$/i },
  { key: 'achievements', regex: /^(?:#+\s*)?(?:achievements|honors?\s*(?:&|and)\s*awards?|awards?|extracurricular(?:\s+activities)?|leadership(?:\s*(?:&|and)\s*extracurriculars?)?|achievements\s*(?:&|and)\s*extracurriculars?)\s*:?\s*$/i }
];

function detectSectionHeader(line) {
  const cleaned = line.replace(/^[\*_\-\s]+|[\*_\-\s]+$/g, '').trim();
  if (!cleaned || cleaned.length > 55) return null;
  for (const h of SECTION_HEADER_PATTERNS) {
    if (h.regex.test(cleaned)) return h.key;
  }
  return null;
}

const DATE_RANGE_REGEX = /\b((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}\s*(?:-|–|—|to)\s*(?:Present|Current|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\d{4})|(?:Expected\s+(?:Graduation\s*:?\s*)?)?(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+20\d{2}|20\d{2}\s*(?:-|–|—|to)\s*(?:20\d{2}|Present|Current))\b/i;

function parseBulletsAndEntries(lines = [], kind = 'experience') {
  const entries = [];
  let current = null;

  const isBullet = (l) => /^[•\-\*▪◦‣]\s+/.test(l);
  const stripBullet = (l) => l.replace(/^[•\-\*▪◦‣]\s+/, '').trim();
  const isMetaLine = (l) => /^(?:tech(?:nologies|nology|\s*stack)?|tools?|stack|built\s+with|skills?|links?|github|repo(?:sitory)?|demo|live(?:\s+link)?|url|description|summary|overview|outcome|impact|team)\s*[:\-]/i.test(l);
  const isUrlOnly = (l) => /^https?:\/\/\S+$/i.test(l.trim());

  const looksLikeEntryHeader = (line) => {
    if (isBullet(line) || isMetaLine(line) || isUrlOnly(line)) return false;
    // Lowercase fragment or trailing punctuation fragment like "retrieval." or "coordination."
    if (/^[a-z]/.test(line) || /[.;]$/.test(line)) return false;
    // Standalone date-only line (belongs to previous header!)
    const dateMatch = line.match(DATE_RANGE_REGEX);
    if (dateMatch) {
      const rem = line.replace(dateMatch[0], '').replace(/[\(\)\|\-–—,\s]+/g, '').trim();
      if (rem.length < 3) return false;
      return true;
    }
    if (/\s*\|\s*/.test(line) || /\s+—\s+/.test(line) || /\s+@\s+/.test(line)) return true;
    if (kind === 'projects' && /^.{2,65}\s*\([^)]{2,60}\)\s*$/.test(line)) return true;
    // Short title-like line (<= 75 chars, >= 2 words, capitalized, no trailing period)
    if (line.length <= 75 && line.split(/\s+/).length >= 2 && line.split(/\s+/).length <= 10) {
      return true;
    }
    return false;
  };

  // Pre-merge wrapped date-only lines or month-split lines (e.g., "... January" + "2026 - February 2026")
  const mergedLines = [];
  for (const rawLine of lines) {
    const l = rawLine.trim();
    if (!l) continue;
    const dateMatch = l.match(DATE_RANGE_REGEX);
    const rem = dateMatch ? l.replace(dateMatch[0], '').replace(/[\(\)\|\-–—,\s]+/g, '').trim() : l;
    if (dateMatch && rem.length < 3 && mergedLines.length > 0 && !isBullet(mergedLines[mergedLines.length - 1])) {
      mergedLines[mergedLines.length - 1] = `${mergedLines[mergedLines.length - 1]} ${l}`;
    } else if (/^20\d{2}\s*(?:-|–|—|to)/i.test(l) && mergedLines.length > 0 && /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?$/i.test(mergedLines[mergedLines.length - 1])) {
      mergedLines[mergedLines.length - 1] = `${mergedLines[mergedLines.length - 1]} ${l}`;
    } else {
      mergedLines.push(l);
    }
  }

  for (const line of mergedLines) {

    if (isBullet(line)) {
      const bulletText = stripBullet(line);
      if (!current) {
        current = kind === 'projects'
          ? { id: `proj_${entries.length + 1}`, name: 'Project Entry', description: '', techStack: [], duration: '', url: '', bullets: [], confidence: 70, needsReview: true }
          : { id: `exp_${entries.length + 1}`, role: 'Role / Position', company: '', duration: '', bullets: [], confidence: 70, needsReview: true };
        entries.push(current);
      }
      current.bullets.push(bulletText);
      continue;
    }

    if (current && isUrlOnly(line)) {
      if (kind === 'projects' && !current.url) current.url = line;
      continue;
    }

    if (current && isMetaLine(line)) {
      const urlInLine = line.match(/https?:\/\/[^\s|,)]+/i);
      if (urlInLine && kind === 'projects' && !current.url) {
        current.url = urlInLine[0];
      }
      if (/^(?:tech(?:nologies|nology|\s*stack)?|tools?|stack|built\s+with|skills?)\s*[:\-]/i.test(line)) {
        const val = line.replace(/^[^:\-]+[:\-]\s*/, '').trim();
        const parsedTech = val.split(/[,|•]\s*/).map(s => s.trim()).filter(Boolean);
        if (kind === 'projects') {
          current.techStack = Array.from(new Set([...(current.techStack || []), ...parsedTech]));
        } else {
          current.bullets.push(line);
        }
      } else if (/^(?:description|summary|overview)\s*[:\-]/i.test(line)) {
        const val = line.replace(/^[^:\-]+[:\-]\s*/, '').trim();
        if (kind === 'projects') {
          current.description = current.description ? `${current.description} ${val}` : val;
        } else if (val) {
          current.bullets.push(val);
        }
      } else if (!urlInLine) {
        current.bullets.push(line);
      }
      continue;
    }

    // If current entry already has bullets or a title and this line looks like a wrapped sentence continuation
    if (current && !looksLikeEntryHeader(line)) {
      if (current.bullets.length > 0) {
        current.bullets[current.bullets.length - 1] = `${current.bullets[current.bullets.length - 1]} ${line}`.trim();
      } else if (kind === 'projects') {
        current.description = current.description ? `${current.description} ${line}` : line;
      } else {
        current.bullets.push(line);
      }
      continue;
    }

    // Genuine new entry header
    const urlInHeader = line.match(/https?:\/\/[^\s|,)]+/i);
    let cleanedTitle = line.replace(/\*\*/g, '').trim();
    if (urlInHeader) cleanedTitle = cleanedTitle.replace(urlInHeader[0], '').replace(/[\(\)\|\-–—]+$/g, '').trim();

    const dateMatch = cleanedTitle.match(DATE_RANGE_REGEX);
    const duration = dateMatch ? dateMatch[0].trim() : '';
    const withoutDate = duration ? cleanedTitle.replace(dateMatch[0], '').replace(/[\(\)\|\-–—]+$/g, '').trim() : cleanedTitle;

    if (kind === 'projects') {
      let name = withoutDate;
      let techStack = [];
      const parenMatch = withoutDate.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
      const pipeParts = withoutDate.split(/\s*\|\s*/);
      const emDashParts = withoutDate.split(/\s+—\s+/);
      if (parenMatch) {
        name = parenMatch[1].trim();
        techStack = parenMatch[2].split(/,\s*/).map(s => s.trim()).filter(Boolean);
      } else if (pipeParts.length >= 2) {
        name = pipeParts[0].trim();
        techStack = pipeParts.slice(1).join(', ').split(/,\s*/).map(s => s.trim()).filter(Boolean);
      } else if (emDashParts.length >= 2) {
        name = emDashParts[0].trim();
        techStack = emDashParts.slice(1).join(', ').split(/,\s*/).map(s => s.trim()).filter(Boolean);
      }
      current = {
        id: `proj_${entries.length + 1}`,
        name: name || cleanedTitle,
        description: '',
        techStack,
        duration,
        url: urlInHeader ? urlInHeader[0] : '',
        bullets: [],
        confidence: (name && (techStack.length > 0 || duration)) ? 92 : 82,
        needsReview: !name
      };
      entries.push(current);
    } else {
      const parts = withoutDate.split(/\s*(?:\||—|@| at )\s*/i).map(p => p.trim()).filter(Boolean);
      current = {
        id: `exp_${entries.length + 1}`,
        role: parts[0] || cleanedTitle,
        company: parts[1] || '',
        duration,
        bullets: [],
        confidence: (parts[0] && parts[1]) ? 92 : 78,
        needsReview: !parts[0] || !parts[1]
      };
      entries.push(current);
    }
  }

  // Deduplicate identical entries while preserving order
  const seen = new Set();
  const deduped = [];
  for (const e of entries) {
    if (!(e.role || e.name || e.bullets.length > 0 || e.description)) continue;
    const key = kind === 'projects'
      ? `${(e.name || '').toLowerCase()}::${e.bullets.join('|').toLowerCase()}`
      : `${(e.role || '').toLowerCase()}::${(e.company || '').toLowerCase()}::${e.duration.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    e.id = `${kind === 'projects' ? 'proj' : 'exp'}_${deduped.length + 1}`;
    deduped.push(e);
  }
  return deduped;
}

function parseEducationLines(lines = []) {
  const combined = lines.join('\n');
  if (!combined.trim()) return [];

  const entries = [];
  let current = null;

  const extractBranchFromDegree = (degStr = '') => {
    if (!degStr || degStr === 'Not found in resume') return '';
    const m = degStr.match(/\b(?:in|—|-)\s+([A-Za-z][A-Za-z\s&,]{3,55})$/i);
    return m ? m[1].trim() : '';
  };

  for (const rawLine of lines) {
    const line = rawLine.replace(/\*\*/g, '').replace(/^[•\-\*]\s+/, '').trim();
    if (!line) continue;

    const cgpaMatch = line.match(/(?:CGPA|GPA|Percentage|Score)(?:\s*\/\s*[A-Za-z\s]{2,25})?\s*:?\s*([0-9]+(?:\.[0-9]{1,2})?(?:\s*\/\s*(?:10(?:\.0)?|4(?:\.0)?)|%)?)|(\b\d\.\d{1,2}\s*\/\s*(?:10(?:\.0)?|4(?:\.0)?)\b)/i);
    const dateMatch = line.match(DATE_RANGE_REGEX);
    const hasDegree = /\b(b\.?tech|b\.?e\.?|bachelor(?:'s)?|m\.?tech|m\.?s\.?|master(?:'s)?|bca|mca|b\.?sc|m\.?sc|phd|diploma|class\s*(?:xii|x|12|10)|intermediate|high\s+school)\b/i.test(line);
    const hasInst = /\b(iiit|iit|nit|bits|university|institute|college|school|academy)\b/i.test(line);
    const isDetailLine = /^(?:relevant\s+coursework|coursework|courses|honors?|awards?|activities|minor|specialization)\s*[:\-]/i.test(line);

    const cleanedLine = dateMatch
      ? line.replace(new RegExp(`\\(?${dateMatch[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\)?`), '').replace(/[\|\-–—,\s]+$/g, '').trim()
      : line;

    const parts = cleanedLine.split(/\s*(?:\||—|–|\s-\s)\s*/).map(p => p.trim()).filter(Boolean);
    let lineInst = '';
    let lineDeg = '';
    for (const p of parts) {
      if (/\b(iiit|iit|nit|bits|university|institute|college|school|academy)\b/i.test(p) && !lineInst) {
        lineInst = p;
      } else if (/\b(b\.?tech|b\.?e\.?|bachelor|m\.?tech|m\.?s\.?|master|bca|mca|b\.?sc|m\.?sc|phd|diploma|class\s*(?:xii|x|12|10)|computer\s+science|engineering)\b/i.test(p) && !lineDeg) {
        lineDeg = p;
      }
    }
    if (!lineInst && hasInst) lineInst = cleanedLine;
    if (lineInst && cgpaMatch) {
      lineInst = lineInst.replace(cgpaMatch[0], '').replace(/[\|\-–—,\s]+$/g, '').trim();
    }
    if (!lineDeg && hasDegree) lineDeg = cleanedLine;

    // Decide whether to merge into current education record or start a new one
    const shouldStartNew =
      !current ||
      (!isDetailLine && hasInst && current.institution !== 'Not found in resume') ||
      (!isDetailLine && hasDegree && current.degree !== 'Not found in resume' && !hasInst) ||
      (!isDetailLine && hasInst && hasDegree && (current.institution !== 'Not found in resume' || current.degree !== 'Not found in resume'));

    if (shouldStartNew) {
      const gradStr = dateMatch ? dateMatch[0].trim() : '';
      const rangeYears = gradStr.match(/(20\d{2})\s*(?:-|–|—|to)\s*(20\d{2}|Present|Current)/i);
      const degVal = lineDeg || 'Not found in resume';
      current = {
        id: `edu_${entries.length + 1}`,
        institution: lineInst || 'Not found in resume',
        degree: degVal,
        branch: extractBranchFromDegree(degVal),
        startYear: rangeYears ? rangeYears[1] : '',
        graduationDate: gradStr,
        cgpa: cgpaMatch ? (cgpaMatch[1] || cgpaMatch[2]).trim() : '',
        additionalDetails: isDetailLine ? line : '',
        confidence: (lineInst && lineDeg) ? 95 : 80,
        needsReview: !lineInst || degVal === 'Not found in resume'
      };
      entries.push(current);
    } else if (current) {
      if (lineInst && current.institution === 'Not found in resume') {
        current.institution = lineInst;
      }
      if (lineDeg && current.degree === 'Not found in resume') {
        // Strip CGPA snippet from degree text if present on the same line
        const degOnly = cgpaMatch ? lineDeg.replace(cgpaMatch[0], '').replace(/[\|\-–—,\s]+$/g, '').trim() : lineDeg;
        current.degree = degOnly || lineDeg;
        if (!current.branch) current.branch = extractBranchFromDegree(current.degree);
      }
      if (dateMatch && !current.graduationDate) {
        current.graduationDate = dateMatch[0].trim();
        const rangeYears = current.graduationDate.match(/(20\d{2})\s*(?:-|–|—|to)\s*(20\d{2}|Present|Current)/i);
        if (rangeYears && !current.startYear) current.startYear = rangeYears[1];
      }
      if (cgpaMatch && !current.cgpa) {
        current.cgpa = (cgpaMatch[1] || cgpaMatch[2]).trim();
      }
      if (isDetailLine || (!lineInst && !lineDeg && !cgpaMatch && !dateMatch)) {
        current.additionalDetails = current.additionalDetails ? `${current.additionalDetails}; ${line}` : line;
      }
      current.needsReview = current.institution === 'Not found in resume' || current.degree === 'Not found in resume';
      current.confidence = current.needsReview ? 75 : 95;
    }
  }

  return entries;
}

export function parseResumeStructured(text = "", metadata = {}) {
  const normalized = (text || '').replace(/\r\n/g, '\n');
  const lines = normalized.split('\n').map(l => l.trim()).filter(l => l && !/^--\s*\d+\s+of\s+\d+\s*--$/i.test(l));

  // 1. Contact Info
  const emailMatch = normalized.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneRegex = /(?:\+\d{1,3}[\s.-]?)?(?:\(\d{3}\)[\s.-]?\d{3}[\s.-]?\d{4}|\d{5}[\s.-]?\d{5}|\d{3,4}[\s.-]?\d{3,4}[\s.-]?\d{3,4})/g;
  let validPhone = null;
  const phoneMatches = normalized.match(phoneRegex) || [];
  for (const pm of phoneMatches) {
    const digits = pm.replace(/\D/g, '');
    if (digits.length >= 10 && digits.length <= 15) {
      validPhone = pm.trim();
      break;
    }
  }

  const linkedinMatch = normalized.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+/i);
  const githubMatch = normalized.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[a-zA-Z0-9_-]+/i);
  const portfolioMatch = normalized.match(/https?:\/\/(?!(?:www\.)?(?:linkedin|github)\.com)[a-zA-Z0-9.-]+\.[a-z]{2,}(?:\/[^\s|,]*)?/i);

  let name = "Not found in resume";
  for (let i = 0; i < Math.min(lines.length, 5); i++) {
    const candidate = lines[i].replace(/^#+\s*/, '').replace(/\*\*/g, '').trim();
    if (
      candidate.length >= 2 &&
      candidate.length <= 45 &&
      !candidate.includes('@') &&
      !candidate.includes('http') &&
      !/\d{4,}/.test(candidate) &&
      !detectSectionHeader(candidate)
    ) {
      name = candidate;
      break;
    }
  }

  let location = "Not found in resume";
  for (let i = 0; i < Math.min(lines.length, 6); i++) {
    const locMatch = lines[i].match(/\b(Bengaluru|Bangalore|Hyderabad|Nagpur|Pune|Mumbai|Delhi|Noida|Gurugram|Chennai|Kolkata|India|San Francisco|Seattle|New York|London|Remote)\b[^|•\n]*/i);
    if (locMatch) {
      location = locMatch[0].trim();
      break;
    }
  }

  // 2. Partition document into structured sections
  const buckets = {
    preamble: [],
    summary: [],
    education: [],
    skills: [],
    experience: [],
    projects: [],
    certifications: [],
    achievements: []
  };
  let activeSection = 'preamble';
  const rawHeadings = [];

  for (const line of lines) {
    const detected = detectSectionHeader(line);
    if (detected) {
      activeSection = detected;
      rawHeadings.push(line.replace(/^#+\s*/, '').trim());
      continue;
    }
    buckets[activeSection].push(line);
  }

  // Fallback parse outside explicit headings if single-block resume text was supplied
  const summaryText = buckets.summary.join(' ').trim() || "Not found in resume";

  let education = parseEducationLines(buckets.education);
  if (education.length === 0) {
    const inlineEduLines = lines.filter(l => /\b(b\.?tech|m\.?tech|bachelor|master|cgpa|iiit|nit|iit|university)\b/i.test(l) && !detectSectionHeader(l));
    if (inlineEduLines.length > 0) education = parseEducationLines(inlineEduLines);
  }

  // Extract genuine skills strictly from document text (never invent)
  const skillsSource = buckets.skills.length > 0
    ? `${buckets.skills.join('\n')}\n${normalized}`
    : normalized;
  const skills = extractCategorizedSkills(skillsSource);

  const experience = parseBulletsAndEntries(buckets.experience, 'experience');
  let projects = parseBulletsAndEntries(buckets.projects, 'projects');
  if (projects.length === 0) {
    const inlineProj = lines.filter(l => /^projects?\s*:/i.test(l));
    if (inlineProj.length > 0) {
      projects = inlineProj.map((p, idx) => ({
        id: `proj_${idx + 1}`,
        name: p.replace(/^projects?\s*:\s*/i, '').slice(0, 60) || 'Project',
        techStack: extractCategorizedSkills(p).all,
        duration: '',
        bullets: [p.replace(/^projects?\s*:\s*/i, '').trim()]
      }));
    }
  }

  const certifications = buckets.certifications
    .map(l => l.replace(/^[•\-\*]\s+/, '').trim())
    .filter(Boolean);
  const achievements = buckets.achievements
    .map(l => l.replace(/^[•\-\*]\s+/, '').trim())
    .filter(Boolean);

  // Extract global CGPA and graduation summary cleanly without hallucinating
  const primaryEdu = education[0] || {};
  const globalCgpa = primaryEdu.cgpa
    || (normalized.match(/\bCGPA(?:\s*\/\s*[A-Za-z\s]{2,25})?\s*:?\s*([0-9]\.[0-9]{1,2}(?:\s*\/\s*10(?:\.0)?)?)/i)?.[1])
    || "Not found in resume";
  const globalDegree = (primaryEdu.degree && primaryEdu.degree !== 'Not found in resume')
    ? primaryEdu.degree
    : "Not found in resume";

  return {
    heading: {
      name,
      email: emailMatch ? emailMatch[0] : "Not found in resume",
      phone: validPhone || "Not found in resume",
      location,
      linkedin: linkedinMatch ? linkedinMatch[0] : "Not found in resume",
      github: githubMatch ? githubMatch[0] : "Not found in resume",
      portfolio: portfolioMatch ? portfolioMatch[0] : "Not found in resume"
    },
    summary: summaryText,
    sectionOrder: ['summary', 'education', 'skills', 'experience', 'projects', 'certifications', 'achievements'],
    sectionTitles: {
      summary: 'Professional Summary',
      education: 'Education',
      skills: 'Technical Skills',
      experience: 'Experience & Internships',
      projects: 'Projects',
      certifications: 'Certifications',
      achievements: 'Achievements & Extracurricular Activities'
    },
    education,
    skills,
    experience,
    projects,
    certifications,
    achievements,
    customSections: [],
    extractedSignals: {
      name,
      email: emailMatch ? emailMatch[0] : "Not found in resume",
      phone: validPhone || "Not found in resume",
      degree: globalDegree,
      institution: primaryEdu.institution || "Not found in resume",
      graduationDate: primaryEdu.graduationDate || "Not found in resume",
      cgpa: globalCgpa
    },
    rawHeadings,
    templateId: 'professional_ats',
    parsingMeta: {
      overallConfidence: Math.round(
        ([...education, ...experience, ...projects].reduce((acc, r) => acc + (r.confidence || 85), 0) || 85) /
        Math.max(1, education.length + experience.length + projects.length)
      ),
      needsReviewCount: [...education, ...experience, ...projects].filter(r => r.needsReview).length,
      counts: {
        education: education.length,
        experience: experience.length,
        projects: projects.length
      }
    },
    pageCount: metadata.pageCount || Math.max(1, Math.ceil(lines.length / 42))
  };
}

// Backwards-compatible helper preserved for existing callers and tests
export function parseResumeText(text) {
  const structured = parseResumeStructured(text || '');
  return {
    name: structured.heading.name,
    email: structured.heading.email === 'Not found in resume' ? null : structured.heading.email,
    phone: structured.heading.phone === 'Not found in resume' ? null : structured.heading.phone,
    degree: structured.extractedSignals.degree,
    cgpa: structured.extractedSignals.cgpa,
    skills: structured.skills.all,
    structured
  };
}

const WEAK_VERBS = ['worked on', 'helped with', 'responsible for', 'did', 'made', 'assisted in', 'handled'];
const STRONG_VERBS_REGEX = /^(built|engineered|designed|implemented|architected|developed|optimized|reduced|improved|scaled|automated|deployed|integrated|created|launched|refactored)\b/i;

export function evaluateGeneralAts(parsedOrEditorContent = {}, targetRole = "Software Development Engineer (SDE)", rawTextInput = "") {
  const isAlreadyStructured = !!parsedOrEditorContent.heading || !!parsedOrEditorContent.skills;
  const content = isAlreadyStructured ? parsedOrEditorContent : parseResumeStructured(rawTextInput || '');
  const fullText = rawTextInput && rawTextInput.trim().length > 0
    ? rawTextInput
    : renderPlainTextFromEditorContent(content);

  const flatSkills = Array.isArray(content.skills)
    ? content.skills
    : (content.skills?.all || [
        ...(content.skills?.languages || []),
        ...(content.skills?.frameworks || []),
        ...(content.skills?.databases || []),
        ...(content.skills?.tools || [])
      ]);

  const roleKeywords = ROLE_KEYWORD_TAXONOMY[targetRole]
    || ROLE_KEYWORD_TAXONOMY["Software Development Engineer (SDE)"]
    || ROLE_KEYWORD_TAXONOMY["Software Development Engineer (SDE-1)"];

  const skillSetLower = new Set(flatSkills.map(s => s.toLowerCase()));
  const matchedKeywords = [];
  const missingKeywords = [];

  for (const kw of roleKeywords) {
    if (skillSetLower.has(kw.toLowerCase()) || matchSkillInText(kw, fullText)) {
      matchedKeywords.push(kw);
    } else {
      missingKeywords.push(kw);
    }
  }

  // 1. Structure & Readability (15 pts)
  const headingsFound = [
    content.summary && content.summary !== 'Not found in resume',
    (content.education || []).length > 0,
    flatSkills.length > 0,
    (content.experience || []).length > 0,
    (content.projects || []).length > 0
  ].filter(Boolean).length;
  const structureScore = Math.min(15, headingsFound * 3);

  // 2. Section Completeness (15 pts)
  let completenessScore = 0;
  if (content.heading?.name && content.heading.name !== 'Not found in resume') completenessScore += 2;
  if (content.summary && content.summary !== 'Not found in resume') completenessScore += 3;
  if ((content.education || []).length > 0) completenessScore += 3;
  if (flatSkills.length > 0) completenessScore += 3;
  if ((content.projects || []).length > 0 || (content.experience || []).length > 0) completenessScore += 4;
  completenessScore = Math.min(15, completenessScore);

  // 3. Skills Coverage (15 pts)
  const skillsScore = flatSkills.length === 0 ? 0 : Math.min(15, Math.round((flatSkills.length / 10) * 15));

  // 4. Experience & Project Relevance (15 pts)
  const allEntries = [...(content.experience || []), ...(content.projects || [])];
  const allBullets = allEntries.flatMap(e => e.bullets || []);
  let expProjScore = 0;
  if (allEntries.length >= 1) expProjScore += 5;
  if (allEntries.length >= 2) expProjScore += 4;
  const hasMetrics = allBullets.some(b => /\b\d+(?:\.\d+)?(%|k|m|\+|ms|s|x)\b/i.test(b)) || /\b\d+(?:\.\d+)?(%|k|ms|x)\b/i.test(fullText);
  if (hasMetrics) expProjScore += 4;
  if (allBullets.some(b => STRONG_VERBS_REGEX.test(b.trim()))) expProjScore += 2;
  expProjScore = Math.min(15, expProjScore);

  // 5. Keyword Usage for Target Role (10 pts)
  const kwRatio = roleKeywords.length > 0 ? matchedKeywords.length / roleKeywords.length : 0;
  const keywordScore = Math.round(kwRatio * 10);

  // 6. Education Information (10 pts)
  let educationScore = 0;
  if ((content.education || []).length > 0) {
    educationScore += 5;
    if (content.education.some(e => e.graduationDate)) educationScore += 3;
    if (content.education.some(e => e.cgpa) || (content.extractedSignals?.cgpa && content.extractedSignals.cgpa !== 'Not found in resume')) educationScore += 2;
  }

  // 7. Formatting & Parsing Compatibility (10 pts)
  const lineCount = fullText.split('\n').filter(Boolean).length;
  const formattingScore = lineCount >= 8 ? 10 : lineCount >= 4 ? 6 : lineCount > 0 ? 3 : 0;

  // 8. Contact Information & Document Quality (10 pts)
  let contactScore = 0;
  if (content.heading?.email && content.heading.email !== 'Not found in resume') contactScore += 4;
  if (content.heading?.phone && content.heading.phone !== 'Not found in resume') contactScore += 3;
  if (
    (content.heading?.linkedin && content.heading.linkedin !== 'Not found in resume') ||
    (content.heading?.github && content.heading.github !== 'Not found in resume')
  ) {
    contactScore += 3;
  }

  const atsScore = Math.max(0, Math.min(100,
    structureScore + completenessScore + skillsScore + expProjScore + keywordScore + educationScore + formattingScore + contactScore
  ));

  const scoreBreakdown = [
    { key: 'structureAndReadability', label: 'Structure & Readability', score: structureScore, maxScore: 15, explanation: `${headingsFound}/5 core ATS sections organized with clean line hierarchy.` },
    { key: 'sectionCompleteness', label: 'Section Completeness', score: completenessScore, maxScore: 15, explanation: 'Measures presence of Header, Summary, Education, Skills, and Projects/Experience.' },
    { key: 'skillsCoverage', label: 'Technical Skills Coverage', score: skillsScore, maxScore: 15, explanation: `${flatSkills.length} verified technical skills extracted from resume content.` },
    { key: 'experienceAndProjects', label: 'Experience & Project Impact', score: expProjScore, maxScore: 15, explanation: hasMetrics ? 'Projects/experience present with measurable engineering metrics.' : 'Evaluates depth of bullets, action verbs, and quantifiable outcomes.' },
    { key: 'keywordUsage', label: 'Role Keyword Alignment', score: keywordScore, maxScore: 10, explanation: `Matched ${matchedKeywords.length}/${roleKeywords.length} common terms for ${targetRole}.` },
    { key: 'educationInformation', label: 'Education Details', score: educationScore, maxScore: 10, explanation: (content.education || []).length > 0 ? 'Institution, degree, graduation timeline, and/or CGPA detected.' : 'Education section missing or unclear.' },
    { key: 'formattingCompatibility', label: 'ATS Formatting Compatibility', score: formattingScore, maxScore: 10, explanation: 'Single-column selectable text readability without corrupt encodings.' },
    { key: 'contactAndDocumentQuality', label: 'Contact & Links Quality', score: contactScore, maxScore: 10, explanation: 'Presence of email, phone, GitHub, and LinkedIn contact signals.' }
  ];

  // Quality Findings (Section 4B)
  const qualityFindings = [];
  if (!content.summary || content.summary === 'Not found in resume') {
    qualityFindings.push({
      category: 'Missing Section',
      severity: 'medium',
      title: 'Missing Professional Summary',
      detail: 'No explicit summary or profile section was detected.',
      whyItMatters: 'Recruiters and ATS screeners rely on the top summary for immediate role alignment in the first 6 seconds.'
    });
  } else if (/\b(hardworking|quick learner|passionate|seeking challenging|dynamic environment)\b/i.test(content.summary) && flatSkills.length > 0) {
    qualityFindings.push({
      category: 'Generic Summary',
      severity: 'medium',
      title: 'Summary Uses Generic Phrasing',
      detail: 'Current summary includes generic soft phrases instead of concrete engineering stack focus.',
      whyItMatters: 'Replacing generic filler with verified languages, architecture domains, and degree status raises ATS relevance.'
    });
  }

  if ((content.experience || []).length === 0 && (content.projects || []).length === 0) {
    qualityFindings.push({
      category: 'Missing Section',
      severity: 'high',
      title: 'No Structured Projects or Experience Entries Found',
      detail: 'Parser did not detect dedicated Experience or Projects entries with bullet points.',
      whyItMatters: 'ATS systems and hiring managers need verifiable project or internship execution evidence.'
    });
  }

  const passiveBullets = allBullets.filter(b => WEAK_VERBS.some(v => b.toLowerCase().trim().startsWith(v)));
  if (passiveBullets.length > 0) {
    qualityFindings.push({
      category: 'Action Verbs',
      severity: 'medium',
      title: 'Weak / Passive Bullet Openings',
      detail: `Found ${passiveBullets.length} bullet(s) beginning with passive phrasing such as "${passiveBullets[0].slice(0, 60)}..."`,
      whyItMatters: 'Starting bullets with direct engineering verbs (Engineered, Implemented, Optimized) clarifies technical ownership.'
    });
  }

  if (allBullets.length > 0 && !hasMetrics) {
    qualityFindings.push({
      category: 'Measurable Outcomes',
      severity: 'medium',
      title: 'Missing Quantifiable Results in Bullets',
      detail: 'Project/experience bullets lack measurable scale indicators (latency, users, coverage, throughput).',
      whyItMatters: 'Measurable engineering metrics distinguish implementation impact from generic task descriptions without fabricating facts.'
    });
  }

  const repeatedVerbs = {};
  for (const b of allBullets) {
    const firstWord = b.trim().split(/\s+/)[0]?.toLowerCase();
    if (firstWord) repeatedVerbs[firstWord] = (repeatedVerbs[firstWord] || 0) + 1;
  }
  const overused = Object.entries(repeatedVerbs).find(([, count]) => count >= 3);
  if (overused) {
    qualityFindings.push({
      category: 'Repetition',
      severity: 'low',
      title: `Repeated Bullet Opener ("${overused[0]}")`,
      detail: `Multiple bullets (${overused[1]}) start with the same word.`,
      whyItMatters: 'Varying engineering action verbs improves readability across automated and human reviews.'
    });
  }

  if ((content.education || []).length === 0) {
    qualityFindings.push({
      category: 'Unclear Education / Dates',
      severity: 'high',
      title: 'Education Section or Dates Incomplete',
      detail: 'No structured education entry with graduation timeline was extracted.',
      whyItMatters: 'Internships and new-grad roles filter strictly by graduation batch and degree.'
    });
  }

  if (missingKeywords.length > 0) {
    qualityFindings.push({
      category: 'Missing Keywords',
      severity: 'medium',
      title: `Missing Target Role Keywords (${missingKeywords.slice(0, 5).join(', ')})`,
      detail: `${missingKeywords.length} common keywords for ${targetRole} did not appear in the resume.`,
      whyItMatters: 'If you actually have experience in any of these areas, state them explicitly so keyword screeners register the match.'
    });
  }

  // Actionable Recommendations (Never invent achievements or missing skills; optional auto-apply to working copy)
  const recommendations = [];

  if (!Array.isArray(content.skills) && flatSkills.length > 0 && (content.skills?.languages?.length === 0 || content.skills?.tools?.length === 0)) {
    recommendations.push({
      id: 'rec_categorize_skills',
      category: 'Organization',
      priority: 'medium',
      title: 'Organize skills into Languages, Frameworks, Databases & Tools',
      reason: 'Grouping extracted skills by category lets both ATS parsers and hiring engineers scan stack depth faster without adding unverified skills.',
      canAutoApplyToWorkingCopy: true,
      patchType: 'CATEGORIZE_SKILLS'
    });
  }

  if ((!content.summary || content.summary === 'Not found in resume' || /\b(hardworking|seeking challenging)\b/i.test(content.summary)) && flatSkills.length > 0) {
    const eduPart = content.extractedSignals?.degree && content.extractedSignals.degree !== 'Not found in resume'
      ? `${content.extractedSignals.degree} candidate`
      : 'Computer Science candidate';
    const topSk = flatSkills.slice(0, 5).join(', ');
    const suggestedSummary = `${eduPart} experienced in ${topSk}, focused on ${targetRole} systems and clean backend/full-stack delivery.`;
    recommendations.push({
      id: 'rec_improve_summary',
      category: 'Summary',
      priority: 'high',
      title: 'Replace missing/generic summary with role-aligned engineering summary',
      reason: 'Uses only verified degree and skills already present in your resume while immediately anchoring ATS context.',
      beforeExample: content.summary || 'Not found in resume',
      afterSuggestion: suggestedSummary,
      canAutoApplyToWorkingCopy: true,
      patchType: 'UPDATE_SUMMARY',
      patchPayload: { summary: suggestedSummary }
    });
  }

  if (passiveBullets.length > 0) {
    const originalBullet = passiveBullets[0];
    const improvedBullet = originalBullet
      .replace(/^worked on\s+/i, 'Engineered ')
      .replace(/^helped with\s+/i, 'Collaborated to implement ')
      .replace(/^responsible for\s+/i, 'Owned and delivered ')
      .replace(/^made\s+/i, 'Built ');
    recommendations.push({
      id: 'rec_strong_verbs',
      category: 'Impact & Verbs',
      priority: 'high',
      title: 'Strengthen passive bullet phrasing without altering facts',
      reason: 'Clear engineering verbs highlight ownership and technical execution better for ATS ranking and engineering reviewers.',
      beforeExample: originalBullet,
      afterSuggestion: improvedBullet,
      canAutoApplyToWorkingCopy: true,
      patchType: 'STRENGTHEN_BULLETS'
    });
  }

  if (!hasMetrics && allBullets.length > 0) {
    recommendations.push({
      id: 'rec_add_real_metrics',
      category: 'Measurable Outcomes',
      priority: 'medium',
      title: 'Quantify actual scale/outcomes on existing projects where known',
      reason: 'Adding true benchmark numbers you measured (e.g., latency, requests handled, test coverage) increases clarity—only add metrics you genuinely observed.',
      canAutoApplyToWorkingCopy: false
    });
  }

  if (missingKeywords.length > 0) {
    recommendations.push({
      id: 'rec_missing_keywords',
      category: 'Keyword Gaps',
      priority: 'medium',
      title: `Review unverified ${targetRole} keywords: ${missingKeywords.slice(0, 6).join(', ')}`,
      reason: 'Do not add skills you have not used. Only add items from this list if you have authentic project or coursework experience supporting them.',
      canAutoApplyToWorkingCopy: false
    });
  }

  return {
    assessmentLabel: "CareerOS Estimated ATS Compatibility Assessment",
    disclaimer: "This score is CareerOS's estimated ATS compatibility assessment based on structure, formatting, and keyword overlap. Proprietary employer ATS algorithms vary.",
    targetRole,
    atsScore,
    scoreBreakdown,
    matchedKeywords,
    missingKeywords,
    qualityFindings,
    recommendations
  };
}

// Legacy wrapper preserving old analyzeAtsScore call signature for existing unit tests
export function analyzeAtsScore(resumeSkills = [], targetRole = "Software Development Engineer (SDE-1)", fullText = "") {
  const parsed = parseResumeStructured(fullText || resumeSkills.join(', '));
  // Merge explicitly passed skills cleanly for legacy calls
  const mergedSet = new Set([...(parsed.skills?.all || []), ...resumeSkills]);
  parsed.skills.all = Array.from(mergedSet);
  const res = evaluateGeneralAts(parsed, targetRole, fullText);
  return {
    ...res,
    suggestions: res.recommendations.map(r => `${r.title} — ${r.reason}`)
  };
}

export const RESUME_TEMPLATES = [
  {
    id: "tpl_sde_fresher",
    title: "Software Engineer Fresher Resume",
    category: "Software Engineering",
    experienceLevel: "Fresher / New Grad",
    description: "One-page single-column ATS-safe template for BTech pre-final and final-year SDE candidates.",
    markdownContent: `# Candidate Name
City, India | email@example.com | +91 XXXXX XXXXX | github.com/handle | linkedin.com/in/handle

## SUMMARY
Undergraduate Computer Science candidate with experience in C++, Python, JavaScript, REST APIs, and relational databases.

## EDUCATION
**Institution Name** | BTech Computer Science and Engineering | CGPA: X.XX / 10.0 | Expected June 2027

## TECHNICAL SKILLS
- **Languages:** C++, Python, Java, JavaScript, SQL
- **Frameworks & Tools:** React, Node.js, Express, PostgreSQL, MongoDB, Docker, Git

## PROJECTS
**Backend API Service (Node.js, PostgreSQL, Docker)**
- Designed RESTful endpoints with structured validation and indexed relational queries.
`
  }
];
