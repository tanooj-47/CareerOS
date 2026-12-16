import crypto from 'crypto';
import { loadRawDatabase, saveRawDatabase } from '../db.js';
import { isPostgresConfigured, initPgPool } from '../db/postgresPool.js';
export { authContextStorage } from './authContext.js';

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export function hashPassword(password) {
  if (typeof password !== 'string' || password.length < 8) {
    throw new Error('Password must be at least 8 characters long');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!password || !storedHash || !storedHash.startsWith('scrypt$')) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3) return false;
  const [, salt, expectedHex] = parts;
  const derived = crypto.scryptSync(String(password), salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function hashSessionToken(token) {
  return crypto.createHash('sha256').update(String(token || '')).digest('hex');
}

export function normalizeEmail(email) {
  const e = String(email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) {
    throw new Error('Valid email address is required');
  }
  return e;
}

export function createEmptyUserWorkspace({ userId, displayName, email }) {
  return {
    profile: {
      id: userId,
      name: displayName || 'CareerOS Candidate',
      email: email || '',
      headline: 'Software Engineering Candidate',
      skills: [],
      targetRoles: ['Software Engineer', 'SDE Intern'],
      preferences: {}
    },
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

export function createSyntheticDemoWorkspace() {
  const now = new Date().toISOString();
  const demoResumeId = 'orig_demo_1';
  const demoTailoredId = 'tail_demo_1';
  return {
    profile: {
      id: 'usr_demo',
      name: 'Aarav Sharma (Demo)',
      email: 'demo@orbit.dev',
      headline: 'B.Tech CSE Final Year • Full-Stack & Distributed Systems',
      skills: ['C++', 'TypeScript', 'React', 'Node.js', 'PostgreSQL', 'Docker', 'Redis'],
      targetRoles: ['Software Development Engineer 1', 'Backend Engineer', 'SDE Intern'],
      preferences: { workMode: 'Hybrid / Remote', preferredLanguage: 'cpp17' }
    },
    applications: [
      {
        id: 'app_demo_1',
        company: 'Stripe',
        role: 'Software Engineer, New Grad (Demo)',
        stage: 'Technical Interview',
        status: 'Interview',
        appliedDate: now.slice(0, 10),
        deadline: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
        interviewDate: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
        appliedUrl: 'https://stripe.com/jobs/university',
        tailoredResumeId: demoTailoredId,
        notes: 'Synthetic demo application record — isolated from owner data.',
        isDemo: true,
        createdAt: now
      },
      {
        id: 'app_demo_2',
        company: 'Atlassian',
        role: 'Backend Engineering Intern (Demo)',
        stage: 'Ready to Apply',
        status: 'Ready to Apply',
        deadline: new Date(Date.now() + 9 * 86400000).toISOString().slice(0, 10),
        appliedUrl: 'https://www.atlassian.com/company/careers/students',
        notes: 'Synthetic demo deadline item.',
        isDemo: true,
        createdAt: now
      }
    ],
    originalResumes: [
      {
        id: demoResumeId,
        filename: 'Aarav_Sharma_Demo_Resume.pdf',
        mimeType: 'application/pdf',
        atsScore: 76,
        isDefault: true,
        uploadedAt: now,
        parsedContent: {
          personalInfo: { name: 'Aarav Sharma', email: 'demo@orbit.dev', phone: '+91-90000-00000', location: 'Bengaluru, India' },
          summary: 'Computer Science undergraduate building high-throughput Node.js/PostgreSQL services and C++ algorithmic systems.',
          education: [
            { id: 'edu_demo_1', institution: 'Demo Institute of Technology', degree: 'B.Tech', branch: 'Computer Science & Engineering', startYear: '2023', graduationDate: '2027', cgpa: '8.7/10', additionalDetails: 'Operating Systems, DBMS, Computer Networks' }
          ],
          experience: [
            { id: 'exp_demo_1', company: 'CloudScale Labs (Demo)', role: 'Backend Engineering Intern', duration: 'May 2025 - Jul 2025', bullets: ['Built Redis-backed rate limiter reducing p99 API latency by 38% across 12 microservices.'] }
          ],
          projects: [
            { id: 'proj_demo_1', title: 'Distributed Task Queue Engine', technologies: ['C++17', 'PostgreSQL', 'Docker'], bullets: ['Implemented persistent worker queue with exponential backoff and dead-letter recovery.'] },
            { id: 'proj_demo_2', title: 'Realtime Telemetry Dashboard', technologies: ['React', 'TypeScript', 'Node.js'], bullets: ['Designed WebSocket ingestion pipeline rendering 5,000 metrics/sec with zero frame drops.'] }
          ],
          skills: { all: ['C++', 'TypeScript', 'React', 'Node.js', 'PostgreSQL', 'Docker', 'Redis'] },
          certifications: ['AWS Cloud Practitioner (Demo)']
        }
      }
    ],
    resumeAnalyses: [],
    tailoredResumes: [
      {
        id: demoTailoredId,
        originalResumeId: demoResumeId,
        filename: 'Aarav_Sharma_Stripe_Demo.pdf',
        jobTitle: 'Software Engineer, New Grad',
        company: 'Stripe',
        lifecycleStatus: 'Active',
        atsScore: 88,
        originalScore: 76,
        scoreDelta: 12,
        content: {
          personalInfo: { name: 'Aarav Sharma', email: 'demo@orbit.dev', location: 'Bengaluru, India' },
          summary: 'Backend-focused CSE candidate experienced in PostgreSQL, Redis, Docker, and fault-tolerant task queues.',
          education: [{ id: 'edu_demo_1', institution: 'Demo Institute of Technology', degree: 'B.Tech', branch: 'Computer Science & Engineering', cgpa: '8.7/10' }],
          experience: [{ id: 'exp_demo_1', company: 'CloudScale Labs (Demo)', role: 'Backend Engineering Intern', duration: 'May 2025 - Jul 2025', bullets: ['Engineered Redis-backed sliding-window rate limiter improving p99 latency by 38%.'] }],
          projects: [{ id: 'proj_demo_1', title: 'Distributed Task Queue Engine', technologies: ['C++17', 'PostgreSQL', 'Docker'], bullets: ['Implemented persistent worker queue with exponential backoff and dead-letter recovery.'] }],
          skills: { all: ['C++', 'Node.js', 'PostgreSQL', 'Redis', 'Docker', 'TypeScript', 'React'] }
        },
        createdAt: now
      }
    ],
    tailoredResumeVersions: [],
    submittedResumeArchives: [],
    learningPlans: [
      {
        id: 'plan_demo_dsa',
        track: 'dsa',
        level: 'Intermediate',
        durationDays: 30,
        createdAt: now,
        modules: []
      }
    ],
    topicProgress: [
      { topicKey: 'dsa_complexity_foundations', track: 'dsa', status: 'Mastered', masteryScore: 92, practiceCompletedCount: 3, challengeAttempts: 3, challengeSolved: 3 },
      { topicKey: 'dsa_arrays_prefix_two_pointers', track: 'dsa', status: 'In Progress', masteryScore: 68, practiceCompletedCount: 2, challengeAttempts: 2, challengeSolved: 1 }
    ],
    customDsaProblems: [],
    dailyChallenges: [],
    challengeAttempts: [],
    revisionSchedules: [
      { id: 'rev_demo_1', topicKey: 'dsa_arrays_prefix_two_pointers', dueDate: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10), status: 'PENDING', intervalDays: 3 }
    ],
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
    activityLog: [{ id: 'act_demo_1', type: 'DEMO_INIT', message: 'Demo workspace initialized with synthetic records', timestamp: now }],
    bookmarkedIds: []
  };
}

function ensureAuthStore(db) {
  db.users = Array.isArray(db.users) ? db.users : [];
  db.sessions = Array.isArray(db.sessions) ? db.sessions : [];
  db.userWorkspaces = db.userWorkspaces && typeof db.userWorkspaces === 'object' ? db.userWorkspaces : {};
}

async function syncUserToPostgres(user) {
  if (!isPostgresConfigured()) return;
  try {
    const pool = await initPgPool();
    await pool.query(
      `INSERT INTO users (id, email, password_hash, role, is_demo, display_name)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (id) DO UPDATE SET
         email = EXCLUDED.email,
         password_hash = EXCLUDED.password_hash,
         role = EXCLUDED.role,
         display_name = EXCLUDED.display_name,
         updated_at = NOW()`,
      [user.id, user.email, user.passwordHash, user.role, Boolean(user.isDemo), user.displayName || '']
    );
  } catch (err) {
    console.warn('[Orbit Auth PG Sync]', err.message);
  }
}

async function syncSessionToPostgres(session) {
  if (!isPostgresConfigured()) return;
  try {
    const pool = await initPgPool();
    await pool.query(
      `INSERT INTO sessions (id, user_id, token_hash, csrf_token, expires_at, revoked_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (id) DO UPDATE SET revoked_at = EXCLUDED.revoked_at`,
      [session.id, session.userId, session.tokenHash, session.csrfToken, session.expiresAt, session.revokedAt || null]
    );
  } catch (err) {
    console.warn('[Orbit Session PG Sync]', err.message);
  }
}

function createSessionRecord(db, userId) {
  ensureAuthStore(db);
  const rawToken = crypto.randomBytes(32).toString('hex');
  const csrfToken = crypto.randomBytes(24).toString('hex');
  const now = Date.now();
  const session = {
    id: `sess_${crypto.randomUUID()}`,
    userId,
    tokenHash: hashSessionToken(rawToken),
    csrfToken,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + SESSION_TTL_MS).toISOString(),
    revokedAt: null
  };
  db.sessions.push(session);
  return { rawToken, session };
}

export async function registerUser({ email, password, displayName }) {
  const normEmail = normalizeEmail(email);
  const passwordHash = hashPassword(password);
  const db = loadRawDatabase();
  ensureAuthStore(db);

  if (db.users.some((u) => u.email === normEmail)) {
    const err = new Error('An account with this email already exists');
    err.statusCode = 409;
    throw err;
  }

  const user = {
    id: `usr_${crypto.randomUUID().slice(0, 12)}`,
    email: normEmail,
    passwordHash,
    role: 'user',
    isDemo: false,
    displayName: String(displayName || normEmail.split('@')[0]).trim().slice(0, 80),
    createdAt: new Date().toISOString()
  };

  db.users.push(user);
  db.userWorkspaces[user.id] = createEmptyUserWorkspace({
    userId: user.id,
    displayName: user.displayName,
    email: user.email
  });

  const { rawToken, session } = createSessionRecord(db, user.id);
  saveRawDatabase(db);
  await syncUserToPostgres(user);
  await syncSessionToPostgres(session);

  return {
    user: sanitizeUser(user),
    token: rawToken,
    csrfToken: session.csrfToken,
    expiresAt: session.expiresAt
  };
}

export async function loginUser({ email, password }) {
  const normEmail = normalizeEmail(email);
  const db = loadRawDatabase();
  ensureAuthStore(db);

  const user = db.users.find((u) => u.email === normEmail);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    const err = new Error('Invalid email or password');
    err.statusCode = 401;
    throw err;
  }

  const { rawToken, session } = createSessionRecord(db, user.id);
  saveRawDatabase(db);
  await syncSessionToPostgres(session);

  return {
    user: sanitizeUser(user),
    token: rawToken,
    csrfToken: session.csrfToken,
    expiresAt: session.expiresAt
  };
}

export async function setupOwnerAccount({ email, password, displayName }) {
  const normEmail = normalizeEmail(email);
  const passwordHash = hashPassword(password);
  const db = loadRawDatabase();
  ensureAuthStore(db);

  const existingOwner = db.users.find((u) => u.id === 'usr_101');
  if (existingOwner) {
    const err = new Error('Owner account usr_101 has already been initialized');
    err.statusCode = 409;
    throw err;
  }
  if (db.users.some((u) => u.email === normEmail)) {
    const err = new Error('Email is already registered to another account');
    err.statusCode = 409;
    throw err;
  }

  const owner = {
    id: 'usr_101',
    email: normEmail,
    passwordHash,
    role: 'owner',
    isDemo: false,
    displayName: String(displayName || db.profile?.name || 'CareerOS Owner').trim().slice(0, 80),
    createdAt: new Date().toISOString()
  };

  db.users.push(owner);
  const { rawToken, session } = createSessionRecord(db, owner.id);
  saveRawDatabase(db);
  await syncUserToPostgres(owner);
  await syncSessionToPostgres(session);

  return {
    user: sanitizeUser(owner),
    token: rawToken,
    csrfToken: session.csrfToken,
    expiresAt: session.expiresAt
  };
}

export async function createDemoSession() {
  const db = loadRawDatabase();
  ensureAuthStore(db);

  let demoUser = db.users.find((u) => u.id === 'usr_demo');
  if (!demoUser) {
    demoUser = {
      id: 'usr_demo',
      email: 'demo@orbit.dev',
      passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
      role: 'demo',
      isDemo: true,
      displayName: 'Aarav Sharma (Demo)',
      createdAt: new Date().toISOString()
    };
    db.users.push(demoUser);
  }
  const demoWs = db.userWorkspaces.usr_demo;
  const needsDemoSeed =
    !demoWs ||
    ((demoWs.originalResumes || []).length === 0 &&
      (demoWs.applications || []).length === 0 &&
      !demoWs.profile?.email);
  if (needsDemoSeed) {
    db.userWorkspaces.usr_demo = createSyntheticDemoWorkspace();
  }

  const { rawToken, session } = createSessionRecord(db, demoUser.id);
  saveRawDatabase(db);
  await syncUserToPostgres(demoUser);
  await syncSessionToPostgres(session);

  return {
    user: sanitizeUser(demoUser),
    token: rawToken,
    csrfToken: session.csrfToken,
    expiresAt: session.expiresAt
  };
}

export async function logoutSession(rawToken) {
  if (!rawToken) return false;
  const tokenHash = hashSessionToken(rawToken);
  const db = loadRawDatabase();
  ensureAuthStore(db);

  const session = db.sessions.find((s) => s.tokenHash === tokenHash && !s.revokedAt);
  if (!session) return false;
  session.revokedAt = new Date().toISOString();
  saveRawDatabase(db);
  await syncSessionToPostgres(session);
  return true;
}

export function resolveSessionSync(rawToken) {
  if (!rawToken) return null;
  const tokenHash = hashSessionToken(rawToken);
  const db = loadRawDatabase();
  ensureAuthStore(db);

  const session = db.sessions.find((s) => s.tokenHash === tokenHash);
  if (!session || session.revokedAt) return null;
  if (new Date(session.expiresAt).getTime() <= Date.now()) return null;

  const user = db.users.find((u) => u.id === session.userId);
  if (!user) return null;
  return { user: sanitizeUser(user), session };
}

export function isOwnerInitialized() {
  const db = loadRawDatabase();
  ensureAuthStore(db);
  return db.users.some((u) => u.id === 'usr_101');
}

export function sanitizeUser(user) {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    isDemo: Boolean(user.isDemo),
    displayName: user.displayName || ''
  };
}
