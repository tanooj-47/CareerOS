import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { authContextStorage } from './services/authContext.js';
import { hydrateDatabaseFromPostgres, schedulePostgresSync } from './db/postgresSync.js';
import { isPostgresConfigured } from './db/postgresPool.js';
import { REGISTERED_SOURCES_CONFIG } from './services/jobSources/SourceRegistry.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, '..', 'data');
const PROD_DB_FILE = path.join(DATA_DIR, 'database.json');
const TEST_DB_FILE = path.join(DATA_DIR, 'test_database.json');
const PROD_UPLOADS_DIR = path.join(__dirname, 'uploads');
const TEST_UPLOADS_DIR = path.join(__dirname, 'uploads_test');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export function getStoragePaths() {
  const root = process.env.ORBIT_UPLOADS_DIR
    ? path.resolve(process.env.ORBIT_UPLOADS_DIR)
    : (process.env.NODE_ENV === 'test' ? TEST_UPLOADS_DIR : PROD_UPLOADS_DIR);
  const originalsDir = path.join(root, 'originals');
  const tailoredDir = path.join(root, 'tailored');
  const archivesDir = path.join(root, 'archives');
  const notesDir = path.join(root, 'notes');
  for (const dir of [root, originalsDir, tailoredDir, archivesDir, notesDir]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
  return { root, originalsDir, tailoredDir, archivesDir, notesDir };
}

export function migrateDatabaseSchema(db) {
  let changed = false;
  if (!Array.isArray(db.originalResumes)) {
    db.originalResumes = [];
    changed = true;
  }
  // Backwards-compatible migration from legacy db.resumes -> db.originalResumes
  if (Array.isArray(db.resumes) && db.resumes.length > 0 && db.originalResumes.length === 0) {
    db.originalResumes = db.resumes.map((r, idx) => ({
      ...r,
      fileType: r.fileType || (r.filename?.endsWith('.pdf') ? 'pdf' : r.filename?.endsWith('.docx') ? 'docx' : 'txt'),
      fileSize: r.fileSize || Buffer.byteLength(r.rawContent || '', 'utf-8'),
      isDefault: r.isDefault ?? r.isPrimary ?? (idx === 0),
      immutable: true,
      parsingStatus: r.parsingStatus || 'PARSED'
    }));
    changed = true;
  }
  if (!Array.isArray(db.resumes)) {
    db.resumes = db.originalResumes;
    changed = true;
  }
  if (!Array.isArray(db.resumeAnalyses)) {
    db.resumeAnalyses = [];
    changed = true;
  }
  if (!Array.isArray(db.tailoredResumes)) {
    db.tailoredResumes = [];
    changed = true;
  }
  if (!Array.isArray(db.tailoredResumeVersions)) {
    db.tailoredResumeVersions = [];
    changed = true;
  }
  if (!Array.isArray(db.submittedResumeArchives)) {
    db.submittedResumeArchives = [];
    changed = true;
  }
  // Schema v3: Preparation, Learning Plans, Shared Progress, Revision Center & Job Source Health
  const v3Arrays = [
    'learningPlans',
    'topicProgress',
    'customDsaProblems',
    'dailyChallenges',
    'challengeAttempts',
    'revisionSchedules',
    'revisionSessions',
    'studyNotes',
    'jobPrepWorkspaces',
    'customPrepSessions',
    'interviewSimulations',
    'customJobSources',
    'codeSubmissions',
    'codeDrafts',
    'hintEvents',
    'csExerciseAttempts',
    'sdExerciseSubmissions',
    'dailyChallengeHistory',
    'discoveredCompanies'
  ];
  for (const key of v3Arrays) {
    if (!Array.isArray(db[key])) {
      db[key] = [];
      changed = true;
    }
  }
  if (!db.discoveryMetrics || typeof db.discoveryMetrics !== 'object' || Array.isArray(db.discoveryMetrics)) {
    db.discoveryMetrics = {};
    changed = true;
  }
  if (!db.sourceHealth || typeof db.sourceHealth !== 'object' || Array.isArray(db.sourceHealth)) {
    db.sourceHealth = {};
    changed = true;
  }
  if ((db.schemaVersion || 1) < 3) {
    db.schemaVersion = 3;
    changed = true;
  }
  return changed;
}

let dbState = null;
let loadedPath = null;

export function getDbFilePath() {
  if (process.env.ORBIT_DB_FILE) {
    return path.resolve(process.env.ORBIT_DB_FILE);
  }
  return process.env.NODE_ENV === 'test' ? TEST_DB_FILE : PROD_DB_FILE;
}

export function resetDatabaseCache() {
  dbState = null;
  loadedPath = null;
}

const USER_SCOPED_KEYS = new Set([
  'profile',
  'applications',
  'originalResumes',
  'resumeAnalyses',
  'tailoredResumes',
  'tailoredResumeVersions',
  'submittedResumeArchives',
  'learningPlans',
  'topicProgress',
  'customDsaProblems',
  'dailyChallenges',
  'challengeAttempts',
  'revisionSchedules',
  'revisionSessions',
  'studyNotes',
  'jobPrepWorkspaces',
  'customPrepSessions',
  'interviewSimulations',
  'codeSubmissions',
  'hintEvents',
  'csExerciseAttempts',
  'sdExerciseSubmissions',
  'dailyChallengeHistory',
  'codeDrafts',
  'applicationIntents',
  'activityLog'
]);

const SCOPED_RAW_SYMBOL = Symbol('orbit_raw_db');
const SCOPED_WS_SYMBOL = Symbol('orbit_user_workspace');

function ensureUserWorkspace(rawDb, userId) {
  rawDb.userWorkspaces = rawDb.userWorkspaces && typeof rawDb.userWorkspaces === 'object' ? rawDb.userWorkspaces : {};
  if (!rawDb.userWorkspaces[userId]) {
    rawDb.userWorkspaces[userId] = {
      profile: { id: userId, name: 'CareerOS Candidate', email: '', skills: [], targetRoles: [], preferences: {} },
      applications: [],
      originalResumes: [],
      resumeAnalyses: [],
      tailoredResumes: [],
      tailoredResumeVersions: [],
      submittedResumeArchives: [],
      learningPlans: [],
      topicProgress: [],
      customDsaProblems: [],
      dailyChallenges: [],
      challengeAttempts: [],
      revisionSchedules: [],
      revisionSessions: [],
      studyNotes: [],
      jobPrepWorkspaces: [],
      customPrepSessions: [],
      interviewSimulations: [],
      codeSubmissions: [],
      hintEvents: [],
      csExerciseAttempts: [],
      sdExerciseSubmissions: [],
      dailyChallengeHistory: [],
      codeDrafts: [],
      applicationIntents: [],
      activityLog: [],
      bookmarkedIds: []
    };
  }
  return rawDb.userWorkspaces[userId];
}

function createScopedDatabaseView(rawDb, userId) {
  const ws = ensureUserWorkspace(rawDb, userId);
  let cachedOppsRef = null;
  let cachedBmKey = null;
  let cachedProjectedOpps = null;

  return new Proxy(rawDb, {
    get(target, prop) {
      if (prop === SCOPED_RAW_SYMBOL) return target;
      if (prop === SCOPED_WS_SYMBOL) return ws;
      if (USER_SCOPED_KEYS.has(prop)) {
        return ws[prop];
      }
      if (prop === 'opportunities') {
        const bmList = Array.isArray(ws.bookmarkedIds) ? ws.bookmarkedIds : [];
        const bmKey = bmList.join(',');
        const src = target.opportunities || [];
        if (cachedOppsRef === src && cachedBmKey === bmKey && cachedProjectedOpps) {
          return cachedProjectedOpps;
        }
        const bmSet = new Set(bmList);
        cachedProjectedOpps = src.map((opp) => {
          const isBm = bmSet.has(opp.id);
          return Boolean(opp.bookmarked) === isBm ? opp : { ...opp, bookmarked: isBm };
        });
        cachedOppsRef = src;
        cachedBmKey = bmKey;
        return cachedProjectedOpps;
      }
      return target[prop];
    },
    set(target, prop, value) {
      if (USER_SCOPED_KEYS.has(prop)) {
        ws[prop] = value;
        return true;
      }
      if (prop === 'opportunities') {
        // Non-owner users cannot overwrite global opportunities catalog; sync bookmark changes only
        if (Array.isArray(value)) {
          ws.bookmarkedIds = value.filter((o) => o?.bookmarked).map((o) => o.id);
        }
        return true;
      }
      target[prop] = value;
      return true;
    }
  });
}

export function loadRawDatabase() {
  const targetFile = getDbFilePath();
  if (dbState && loadedPath === targetFile) return dbState;

  if (fs.existsSync(targetFile)) {
    try {
      const content = fs.readFileSync(targetFile, 'utf-8');
      dbState = JSON.parse(content);
      loadedPath = targetFile;
      // Ensure new collections exist in older databases
      if (!dbState.opportunities) {
        dbState = getInitialSeedData();
        saveRawDatabase(dbState);
      } else if (migrateDatabaseSchema(dbState)) {
        saveRawDatabase(dbState);
      }
      return dbState;
    } catch (e) {
      console.error('Error reading database file:', e);
      if (process.env.NODE_ENV !== 'test') {
        const backupCorruptPath = `${targetFile}.corrupt.${Date.now()}`;
        try {
          fs.copyFileSync(targetFile, backupCorruptPath);
          console.error(`Preserved unreadable database at ${backupCorruptPath} instead of overwriting.`);
        } catch {}
        throw new Error(`Refusing to overwrite unreadable production database (${targetFile}): ${e.message}`);
      }
    }
  }

  dbState = getInitialSeedData();
  saveRawDatabase(dbState);
  return dbState;
}

export async function initDatabaseFromPostgres() {
  if (!isPostgresConfigured() || process.env.NODE_ENV === 'test') return false;
  const hydrated = await hydrateDatabaseFromPostgres(getInitialSeedData());
  if (hydrated) {
    dbState = hydrated;
    loadedPath = getDbFilePath();
    return true;
  }
  return false;
}

export function saveRawDatabase(data) {
  const targetFile = getDbFilePath();
  dbState = data;
  loadedPath = targetFile;
  const tempFile = `${targetFile}.tmp`;
  const payload = JSON.stringify(dbState, null, 2);
  fs.writeFileSync(tempFile, payload, 'utf-8');
  try {
    fs.renameSync(tempFile, targetFile);
  } catch (err) {
    if (err && (err.code === 'EPERM' || err.code === 'EBUSY')) {
      fs.writeFileSync(targetFile, payload, 'utf-8');
      try { fs.unlinkSync(tempFile); } catch {}
    } else {
      throw err;
    }
  }
  schedulePostgresSync(dbState);
}

export function loadDatabase() {
  const rawDb = loadRawDatabase();
  const ctx = authContextStorage.getStore();
  if (ctx?.userId && ctx.userId !== 'usr_101') {
    return createScopedDatabaseView(rawDb, ctx.userId);
  }
  return rawDb;
}

export function saveDatabase(data) {
  const rawDb = data?.[SCOPED_RAW_SYMBOL] || data;
  return saveRawDatabase(rawDb);
}

export function getInitialSeedData() {
  const profile = {
    id: "usr_101",
    name: "Tanooj Kumar",
    title: "BTech Computer Science and Engineering (Pre-Final Year)",
    email: "tanooj.kumar@example.com",
    phone: "+91 98765 43210",
    location: "Nagpur / Bengaluru, India",
    degree: "BTech Computer Science and Engineering",
    institution: "IIIT Nagpur",
    graduationMonth: "June",
    graduationYear: 2027,
    academicYear: "Third Year (Pre-final year)",
    cgpa: "7.86",
    preferredRoles: [
      "Software Development Engineer (SDE)",
      "Software Engineer",
      "Backend Developer",
      "Full-Stack Developer",
      "AI/ML Engineer"
    ],
    preferredLocations: ["Bengaluru", "Hyderabad", "Remote", "Pune", "Nagpur"],
    preferredWorkModes: ["Remote", "Hybrid", "Onsite"],
    expectedSalaryLpa: "12 - 24 LPA",
    targetCompanies: ["Google", "Microsoft", "Amazon", "Cloudflare", "Stripe", "Elastic", "Dropbox", "Meesho", "CRED"],
    technicalSkills: [
      "C++",
      "Python",
      "Java",
      "JavaScript",
      "HTML/CSS",
      "Databases",
      "REST APIs",
      "Backend development",
      "Full-stack development",
      "AI/ML"
    ],
    toolsAndFrameworks: ["React", "Node.js", "Express", "PostgreSQL", "MongoDB", "Docker", "Git"],
    bio: "BTech CSE undergraduate at IIIT Nagpur (Expected graduation: June 2027, CGPA: 7.86). Focused on Backend development, Full-stack systems, REST APIs, Databases, and AI/ML.",
    githubUsername: "tanooj-47",
    leetcodeUsername: "tanooj_kumar",
    portfolioUrl: "https://github.com/tanooj-47",
    linkedInUrl: "https://linkedin.com/in/tanoojkumar"
  };

  const opportunities = [
    // 1. Google Internship (Official Portal)
    {
      id: "opp_goog_int_2026",
      sourceJobId: "GOOG-SWE-INT-26",
      source: "Google Student & University Recruiting",
      sourceType: "official_portal",
      company: "Google",
      companyLogo: "https://images.unsplash.com/photo-1572021335469-31706a17aaef?w=128&auto=format&fit=crop&q=80",
      title: "Software Engineering Intern (Summer 2026/2027)",
      opportunityType: "internship",
      seniorityLevel: "Internship",
      roleCategory: "Software Engineering",
      location: "Bengaluru / Hyderabad, India",
      workMode: "Hybrid",
      experience: "Currently pursuing Bachelor's / Master's",
      experienceMinYears: 0,
      graduationBatchEligibility: ["2026", "2027"],
      batch: "2026 / 2027",
      season: "Summer",
      duration: null,
      ppoAvailable: true,
      compensation: null,
      stipendMin: null,
      stipendMax: null,
      skills: ["C++", "Java", "Python", "Data Structures", "Algorithms"],
      description: "Google Software Engineering Interns work on core products and cloud services. Open to students graduating in 2026 or 2027.",
      responsibilities: [],
      requirements: [
        "Currently pursuing a B.Tech/B.E in Computer Science or related field graduating in 2026 or 2027",
        "Experience programming in C++, Java, or Python"
      ],
      originalListingUrl: "https://www.google.com/about/careers/applications/jobs/results/?q=software%20engineering%20intern",
      actualApplicationUrl: "https://www.google.com/about/careers/applications/jobs/results/?q=software%20engineering%20intern",
      destinationDomain: "www.google.com",
      postedDate: null,
      deadline: null,
      verificationStatus: "VERIFIED_ACTIVE",
      sourceAvailable: true,
      lastVerified: new Date().toISOString(),
      isSaved: true,
      applicationStatus: "Preparing"
    },
    // 2. Cloudflare Live Greenhouse Intern (Real Verified Posting)
    {
      id: "gh_cloudflare_8245197",
      sourceJobId: "8245197",
      source: "Greenhouse (Cloudflare)",
      sourceType: "greenhouse",
      company: "Cloudflare",
      companyLogo: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80",
      title: "Software Engineer Intern (2027)",
      opportunityType: "internship",
      seniorityLevel: "Internship",
      roleCategory: "Software Engineering",
      location: "Hybrid",
      workMode: "Hybrid",
      experience: "Student / Intern",
      experienceMinYears: 0,
      graduationBatchEligibility: ["2027"],
      batch: "2027",
      compensation: null,
      skills: [],
      description: null,
      responsibilities: [],
      requirements: [],
      originalListingUrl: "https://boards.greenhouse.io/cloudflare/jobs/8245197?gh_jid=8245197",
      actualApplicationUrl: "https://boards.greenhouse.io/cloudflare/jobs/8245197?gh_jid=8245197#app",
      destinationDomain: "boards.greenhouse.io",
      postedDate: null,
      deadline: null,
      verificationStatus: "VERIFIED_ACTIVE",
      sourceAvailable: true,
      lastVerified: new Date().toISOString(),
      isSaved: false,
      applicationStatus: null
    },
    // 3. Stripe Live Greenhouse Backend Role (Real Verified Posting)
    {
      id: "gh_stripe_8353516",
      sourceJobId: "8353516",
      source: "Greenhouse (Stripe)",
      sourceType: "greenhouse",
      company: "Stripe",
      companyLogo: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80",
      title: "Backend Engineer, Internationalisation",
      opportunityType: "job",
      seniorityLevel: "Full-time",
      roleCategory: "Backend",
      location: "Remote / Dublin / Hybrid",
      workMode: "Remote",
      experience: null,
      experienceMinYears: null,
      graduationBatchEligibility: [],
      batch: null,
      compensation: null,
      skills: [],
      description: null,
      responsibilities: [],
      requirements: [],
      originalListingUrl: "https://stripe.com/jobs/search?gh_jid=8353516",
      actualApplicationUrl: "https://stripe.com/jobs/search?gh_jid=8353516#app",
      destinationDomain: "stripe.com",
      postedDate: null,
      deadline: null,
      verificationStatus: "VERIFIED_ACTIVE",
      sourceAvailable: true,
      lastVerified: new Date().toISOString(),
      isSaved: false,
      applicationStatus: null
    },
    // 4. Amazon SDE-1 (Official Search)
    {
      id: "opp_amzn_sde1_01",
      sourceJobId: "AMZN-SDE1-IN",
      source: "Amazon Student Programs",
      sourceType: "official_portal",
      company: "Amazon",
      companyLogo: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80",
      title: "Software Development Engineer 1 (SDE-1)",
      opportunityType: "job",
      seniorityLevel: "Entry-level",
      roleCategory: "Software Engineering",
      location: "Hyderabad / Bengaluru, India",
      workMode: "Hybrid",
      experience: "0-2 years",
      experienceMinYears: 0,
      graduationBatchEligibility: ["2024", "2025", "2026"],
      batch: "2024 / 2025 / 2026",
      compensation: null,
      skills: ["Java", "C++", "Data Structures", "Algorithms", "AWS"],
      description: "Build reliable distributed web services for Amazon e-commerce and AWS platforms.",
      responsibilities: [],
      requirements: [
        "Graduating with B.Tech/B.E in Computer Science (2024-2026)",
        "Proficiency in Java or C++"
      ],
      originalListingUrl: "https://www.amazon.jobs/en/search?base_query=Software+Development+Engineer&country=IND",
      actualApplicationUrl: "https://www.amazon.jobs/en/search?base_query=Software+Development+Engineer&country=IND",
      destinationDomain: "www.amazon.jobs",
      postedDate: null,
      deadline: null,
      verificationStatus: "VERIFIED_ACTIVE",
      sourceAvailable: true,
      lastVerified: new Date().toISOString(),
      isSaved: false,
      applicationStatus: null
    },
    // 5. Microsoft SWE Intern (Official Recruiting)
    {
      id: "opp_msft_int_2026",
      sourceJobId: "MSFT-INT-2026",
      source: "Microsoft University Recruiting",
      sourceType: "official_portal",
      company: "Microsoft",
      companyLogo: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80",
      title: "Software Engineering Intern (University Recruiting)",
      opportunityType: "internship",
      seniorityLevel: "Internship",
      roleCategory: "Software Engineering",
      location: "Hyderabad / Bengaluru / Noida, India",
      workMode: "Hybrid",
      experience: "Intern / Student",
      experienceMinYears: 0,
      graduationBatchEligibility: ["2026", "2027"],
      batch: "2026 / 2027",
      ppoAvailable: true,
      compensation: null,
      skills: ["C++", "C#", "Python", "Java", "Data Structures", "Algorithms", "Azure"],
      description: "Internship program for pre-final year students (2026/2027 batch) across Azure and Developer Division teams.",
      responsibilities: [],
      requirements: [
        "Currently pursuing B.Tech in CS/IT graduating in 2026 or 2027"
      ],
      originalListingUrl: "https://careers.microsoft.com/v2/global/en/home.html",
      actualApplicationUrl: "https://careers.microsoft.com/v2/global/en/home.html",
      destinationDomain: "careers.microsoft.com",
      postedDate: null,
      deadline: null,
      verificationStatus: "VERIFIED_ACTIVE",
      sourceAvailable: true,
      lastVerified: new Date().toISOString(),
      isSaved: false,
      applicationStatus: null
    },
    // 6. TCS NQT National Drive
    {
      id: "opp_tcs_nqt_01",
      sourceJobId: "TCS-NQT-2026",
      source: "TCS National Qualifier Test (NQT)",
      sourceType: "official_portal",
      company: "TCS",
      companyLogo: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80",
      title: "TCS NQT National Drive (Ninja, Digital & Prime Tracks)",
      opportunityType: "job",
      seniorityLevel: "Graduate trainee",
      roleCategory: "Software Engineering",
      location: "Pan-India (Multiple Locations)",
      workMode: "Onsite",
      experience: "Fresher (0 yrs)",
      experienceMinYears: 0,
      graduationBatchEligibility: ["2025", "2026", "2027"],
      batch: "2025 / 2026 / 2027",
      compensation: "3.36 - 11.5 LPA",
      salaryMin: 3.36,
      salaryMax: 11.5,
      salaryCurrency: "LPA",
      skills: ["C++", "Java", "Python", "SQL", "Data Structures"],
      description: "Nationwide campus hiring drive for B.E./B.Tech graduates.",
      responsibilities: [],
      requirements: [
        "B.E. / B.Tech / MCA (60%+ aggregate)"
      ],
      originalListingUrl: "https://learning.tcsionhub.in/hub/national-qualifier-test/",
      actualApplicationUrl: "https://learning.tcsionhub.in/hub/national-qualifier-test/",
      destinationDomain: "learning.tcsionhub.in",
      postedDate: null,
      deadline: "2026-12-10",
      verificationStatus: "UNKNOWN",
      sourceAvailable: null,
      lastVerified: null,
      isSaved: false,
      applicationStatus: null
    }
  ];

  // Derive initial jobs and internships for backward compatibility
  const jobs = opportunities.filter(o => o.opportunityType === 'job');
  const internships = opportunities.filter(o => o.opportunityType === 'internship');

  return {
    profile,
    opportunities,
    jobs,
    internships,
    sourceSyncRuns: [
      {
        id: "sync_init",
        timestamp: new Date().toISOString(),
        durationMs: 420,
        totalFetched: opportunities.length,
        newAdded: opportunities.length,
        updatedCount: 0,
        totalOpportunities: opportunities.length,
        errors: []
      }
    ],
    opportunitySources: REGISTERED_SOURCES_CONFIG.map(s => ({
      id: s.id,
      name: s.name,
      type: s.type,
      company: s.company,
      enabled: s.enabled,
      lastSync: new Date().toISOString(),
      lastError: null,
      syncCount: opportunities.filter(o => o.company === s.company).length
    })),
    companies: [
      {
        id: "comp_01",
        name: "Razorpay",
        logo: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80",
        category: "Product Based",
        industry: "FinTech / Payments Infrastructure",
        headquarters: "Bengaluru, India",
        size: "3,000+ employees",
        fundingStage: "Series F ($7.5B Valuation)",
        website: "https://razorpay.com",
        description: "India's leading payments and banking platform for businesses, powering online checkouts, payroll, credit lines, and payment links.",
        hiringProcess: "4 Rounds: Online Assessment -> Technical Round 1 (DSA & Problem Solving) -> Technical Round 2 (Low-Level Design & Core CS) -> Hiring Manager / Culture Round.",
        interviewRounds: [
          { round: 1, name: "Online Assessment", focus: "3 DSA Coding questions (Strings, Dynamic Programming, Graphs) + 15 Core CS MCQs" },
          { round: 2, name: "Technical Round 1", focus: "Live coding on Data Structures, binary trees, recursion, and time complexity proofs" },
          { round: 3, name: "Technical Round 2", focus: "Low-Level Design (e.g. Parking Lot, Rate Limiter) and SQL queries / schema design" },
          { round: 4, name: "Hiring Manager", focus: "Past projects, system scalability challenges, cultural fit, and ownership principles" }
        ],
        openRolesCount: 8,
        prepQuestionsCount: 42,
        personalNotes: "Top priority target company. Brush up on MySQL indexing and rate limiter low-level design."
      },
      {
        id: "comp_02",
        name: "Google",
        logo: "https://images.unsplash.com/photo-1572021335469-31706a17aaef?w=128&auto=format&fit=crop&q=80",
        category: "Product Based",
        industry: "Big Tech / Internet / Cloud",
        headquarters: "Mountain View, CA (Bengaluru/Hyderabad centers)",
        size: "180,000+ employees",
        fundingStage: "Public (NASDAQ: GOOGL)",
        website: "https://google.com",
        description: "Global technology leader in search, cloud computing, ads, software, and artificial intelligence.",
        hiringProcess: "Online Challenge -> 3 to 4 Technical Coding Interviews -> Googleyness & Leadership Round.",
        interviewRounds: [
          { round: 1, name: "Google Online Challenge", focus: "2 algorithmic problems on graphs/DP (60 mins)" },
          { round: 2, name: "Tech Interview 1 & 2", focus: "DSA problem solving on Google Docs or CoderPad without compiler" },
          { round: 3, name: "Tech Interview 3", focus: "Advanced algorithms, space-time tradeoffs, edge cases" },
          { round: 4, name: "Googleyness", focus: "Ethical decision making, bias for action, intellectual humility" }
        ],
        openRolesCount: 14,
        prepQuestionsCount: 86,
        personalNotes: "Focus on graph traversals, Dijkstra, and dynamic programming memoization."
      },
      {
        id: "comp_03",
        name: "Postman",
        logo: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80",
        category: "Product Based",
        industry: "Developer Tools / SaaS",
        headquarters: "San Francisco, CA / Bengaluru, India",
        size: "1,000+ employees",
        fundingStage: "Series D ($5.6B Valuation)",
        website: "https://postman.com",
        description: "Leading API development platform used by 30+ million developers and 500,000 companies globally.",
        hiringProcess: "Recruiter Screen -> Machine Coding / Practical Project -> System Design -> Founder/Culture.",
        interviewRounds: [
          { round: 1, name: "Take-home API project", focus: "Build a functioning API client or mock server" },
          { round: 2, name: "Tech Deep Dive", focus: "JavaScript internals, async event loop, HTTP protocols" }
        ],
        openRolesCount: 6,
        prepQuestionsCount: 30,
        personalNotes: "Prepare for API protocol questions and electron/browser performance."
      }
    ],
    recruiters: [
      {
        id: "rec_01",
        name: "Ananya Sharma",
        avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=128&auto=format&fit=crop&q=80",
        title: "Lead Technical Recruiter - Engineering & Product",
        company: "Razorpay",
        domain: "Backend, SDE-1, Platform Engineering",
        email: "ananya.sharma@razorpay.com",
        linkedin: "https://linkedin.com/in/ananya-sharma-recruiter",
        isRevealed: true,
        outreachStatus: "Contacted",
        lastContacted: "2026-11-18",
        followUpDate: "2026-11-25",
        notes: "Sent cold email with portfolio and resume highlighting payment processing project. Waiting for reply."
      },
      {
        id: "rec_02",
        name: "Vikram Malhotra",
        avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=128&auto=format&fit=crop&q=80",
        title: "Senior University Talent Partner",
        company: "Google India",
        domain: "SWE Campus, 2026/2027 Interns",
        email: "vikram.malhotra@google.com",
        linkedin: "https://linkedin.com/in/vikram-google-talent",
        isRevealed: true,
        outreachStatus: "Follow-up Required",
        lastContacted: "2026-11-15",
        followUpDate: "2026-11-24",
        notes: "Connected on LinkedIn; replied mentioning the next campus pipeline opens early December."
      }
    ],
    massHiring: [
      {
        id: "drive_01",
        company: "Tata Consultancy Services (TCS)",
        logo: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80",
        driveTitle: "TCS National Qualifier Test (NQT) - Prime & Digital Track",
        batch: "2025, 2026 & 2027 Batch",
        eligibility: "B.E. / B.Tech / M.E. / M.Tech / MCA / M.Sc with 60%+ throughout",
        streams: "All Engineering Branches (CSE, IT, ECE, EEE, Mech, Civil)",
        packageDetails: "Ninja: 3.36 LPA | Digital: 7.0 LPA | Prime: 9.0 - 11.5 LPA",
        deadline: "2026-12-10",
        hiringStages: [
          { stage: "Registration", date: "Nov 15 - Dec 10, 2026", status: "Active" },
          { stage: "Online NQT Assessment", date: "Dec 18 - Dec 20, 2026", status: "Upcoming" },
          { stage: "Technical Interview", date: "Jan 05 - Jan 15, 2027", status: "Upcoming" },
          { stage: "HR & Document Verification", date: "Jan 20, 2027", status: "Upcoming" }
        ],
        registrationUrl: "https://learning.tcsionhub.in/hub/national-qualifier-test/",
        status: "Registration Open",
        personalStatus: "Applied"
      }
    ],
    applications: [
      {
        id: "app_01",
        opportunityId: "gh_cloudflare_8245197",
        opportunityType: "internship",
        title: "Software Engineer Intern (2027)",
        company: "Cloudflare",
        logo: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80",
        location: "Hybrid",
        compensation: "Not disclosed",
        actualApplicationUrl: "https://boards.greenhouse.io/cloudflare/jobs/8245197?gh_jid=8245197#app",
        destinationDomain: "boards.greenhouse.io",
        stage: "Saved",
        appliedDate: null,
        deadline: null,
        interviewDate: null,
        recruiterContact: "",
        nextAction: "Review Cloudflare systems engineering fundamentals",
        notes: "Verified Greenhouse direct listing for 2027 Summer Intern.",
        reminders: [],
        timeline: [
          { date: "2026-11-24", status: "Saved", note: "Bookmarked from Greenhouse live feed." }
        ]
      },
      {
        id: "app_02",
        opportunityId: "opp_goog_int_2026",
        opportunityType: "internship",
        title: "Software Engineering Intern (Summer 2026/2027)",
        company: "Google",
        logo: "https://images.unsplash.com/photo-1572021335469-31706a17aaef?w=128&auto=format&fit=crop&q=80",
        location: "Bengaluru / Hyderabad, India",
        compensation: "Not disclosed",
        actualApplicationUrl: "https://www.google.com/about/careers/applications/jobs/results/?q=software%20engineering%20intern",
        destinationDomain: "www.google.com",
        stage: "Interested",
        appliedDate: null,
        deadline: null,
        interviewDate: null,
        recruiterContact: "Vikram Malhotra (vikram.malhotra@google.com)",
        nextAction: "Complete DSA graph & dynamic programming revision",
        notes: "Practicing coding without IDE autocomplete.",
        reminders: [],
        timeline: [
          { date: "2026-11-19", status: "Interested", note: "Added to prep focus list." }
        ]
      }
    ],
    dsaQuestions: [
      {
        id: "dsa_01",
        title: "Trapping Rain Water",
        difficulty: "Hard",
        topic: "Two Pointers",
        companies: ["Google", "Amazon", "Microsoft", "Razorpay"],
        description: "Given n non-negative integers representing an elevation map where the width of each bar is 1, compute how much water it can trap after raining.",
        sampleInput: "height = [0,1,0,2,1,0,1,3,2,1,2,1]",
        sampleOutput: "6",
        constraints: "n == height.length; 1 <= n <= 2 * 10^4; 0 <= height[i] <= 10^5",
        optimalTime: "O(N)",
        optimalSpace: "O(1)",
        codeSolution: `function trap(height) {
  let left = 0, right = height.length - 1;
  let leftMax = 0, rightMax = 0, trappedWater = 0;
  while (left < right) {
    if (height[left] < height[right]) {
      if (height[left] >= leftMax) leftMax = height[left];
      else trappedWater += leftMax - height[left];
      left++;
    } else {
      if (height[right] >= rightMax) rightMax = height[right];
      else trappedWater += rightMax - height[right];
      right--;
    }
  }
  return trappedWater;
}`,
        rubricChecklist: [
          "Identifies that water at any bar is bounded by min(maxLeft, maxRight) - currentHeight",
          "Explains why two-pointer approach maintains correct boundaries without extra space"
        ],
        commonMistakes: [
          "Using O(N) space auxiliary arrays when interviewer asked for O(1) space optimization"
        ],
        solved: true,
        notes: "Mastered two-pointer boundary invariant."
      }
    ],
    interviewQuestions: [
      {
        id: "iq_01",
        track: "Backend",
        category: "System Design & Architecture",
        question: "How would you design a distributed rate limiter that handles 100,000 requests per second across multiple data centers?",
        context: "Asked in SDE-1 / SDE-2 interviews at Razorpay, CRED, and Stripe.",
        strongAnswerScript: "I would implement a Token Bucket or Sliding Window Counter algorithm backed by Redis. To support 100k RPS with low latency, local in-memory token buckets reserve batches of tokens (e.g. 500 tokens) from Redis via atomic Lua scripts.",
        whatToHit: [
          "Comparison of algorithms: Token Bucket vs Leaky Bucket vs Sliding Window Counter",
          "Atomic operations in Redis using Lua scripts to prevent race conditions"
        ],
        commonMistakes: [
          "Suggesting a naive database query (SELECT COUNT(*) WHERE timestamp > ...) which collapses under 100k RPS"
        ],
        likelyFollowUps: [
          "How would you handle a distributed DDoS attack targeted at a single IP?"
        ],
        solved: true
      }
    ],
    aptitudeQuestions: [
      {
        id: "apt_01",
        category: "Quantitative",
        subtopic: "Time & Work",
        question: "A can complete a piece of work in 12 days, and B can complete the same work in 16 days. They work together for 4 days, and then A leaves. In how many more days will B finish the remaining work alone?",
        options: ["5 1/3 days", "6 2/3 days", "7 days", "8 1/2 days"],
        correctAnswerIndex: 1,
        explanation: "1) Let total work = LCM(12, 16) = 48 units.\n2) A's 1-day work = 48 / 12 = 4 units/day.\n3) B's 1-day work = 48 / 16 = 3 units/day.\n4) Combined 1-day work = 4 + 3 = 7 units/day.\n5) Work done in 4 days = 4 * 7 = 28 units.\n6) Remaining work = 48 - 28 = 20 units.\n7) Time taken by B alone = 20 / 3 = 6 2/3 days.",
        difficulty: "Medium",
        timeLimitSeconds: 90
      }
    ],
    roadmaps: [
      {
        id: "rd_01",
        title: "Software Development Engineer (SDE-1) Roadmap",
        slug: "sde-1",
        icon: "Code",
        description: "Comprehensive step-by-step master plan for landing SDE-1 roles at tier-1 product companies.",
        estimatedMonths: "6 Months",
        targetRoles: ["SDE-1", "Backend Developer", "Software Engineer Fresher"],
        milestones: [
          {
            id: "m_01",
            title: "Phase 1: DSA Foundations & Language Fluency",
            order: 1,
            completed: true,
            topics: ["Time & Space Complexity", "Arrays, Strings & Two Pointers", "Hashing & HashMaps"],
            projects: ["Build an in-memory Key-Value store with LRU eviction"],
            resources: ["NeetCode 150", "Striver A2Z DSA Sheet"]
          }
        ]
      }
    ],
    schemaVersion: 3,
    originalResumes: [],
    resumes: [],
    resumeAnalyses: [],
    tailoredResumes: [],
    tailoredResumeVersions: [],
    submittedResumeArchives: [],
    learningPlans: [],
    topicProgress: [],
    customDsaProblems: [],
    dailyChallenges: [],
    challengeAttempts: [],
    revisionSchedules: [],
    revisionSessions: [],
    studyNotes: [],
    jobPrepWorkspaces: [],
    customPrepSessions: [],
    interviewSimulations: [],
    customJobSources: [],
    sourceHealth: {},
    activityLog: [
      { id: "act_01", action: "Discovered", type: "job", title: "Ingested verified positions from Greenhouse and Lever", timestamp: new Date().toISOString() }
    ]
  };
}
