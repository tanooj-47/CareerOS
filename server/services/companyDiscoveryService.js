import { COMPANY_SEED_DIRECTORY } from '../data/companySeedDirectory.js';
import { REGISTERED_SOURCES_CONFIG, instantiateAdapter } from './jobSources/SourceRegistry.js';
import { isSafeUrl } from './linkVerifier.js';

export const COMPANY_QUEUE_STATUSES = [
  'DISCOVERED',
  'AWAITING_CAREER_VALIDATION',
  'AWAITING_ATS_ID',
  'READY_FOR_INGESTION',
  'FAILED_SOURCE_DETECTION',
  'REQUIRES_REVERIFICATION'
];

export const COMPANY_SIZE_CATEGORIES = [
  'Early-stage startup',
  'Small company',
  'Medium-sized company',
  'Large company',
  'Enterprise',
  'Unknown size'
];

export function normalizeCompanyName(name = '') {
  return String(name)
    .toLowerCase()
    .replace(/\b(inc|llc|ltd|pvt|private|limited|corp|corporation|technologies|software|solutions)\b\.?/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function extractDomain(rawUrl = '') {
  if (!rawUrl) return '';
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return '';
  }
}

/**
 * Detects ATS provider and exact board identifier from a career or application URL.
 * Never guesses board IDs; only returns matches from explicit ATS URL patterns.
 */
export function detectATSFromUrl(rawUrl = '') {
  if (!rawUrl) return null;
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }
  const host = parsed.hostname.toLowerCase();
  const pathParts = parsed.pathname.split('/').filter(Boolean);

  if ((host === 'boards.greenhouse.io' || host === 'job-boards.greenhouse.io') && pathParts[0]) {
    return { atsProvider: 'greenhouse', atsBoardId: pathParts[0] };
  }
  if (host === 'jobs.lever.co' && pathParts[0]) {
    return { atsProvider: 'lever', atsBoardId: pathParts[0], region: 'global' };
  }
  if (host === 'jobs.eu.lever.co' && pathParts[0]) {
    return { atsProvider: 'lever', atsBoardId: pathParts[0], region: 'eu' };
  }
  if (host === 'jobs.ashbyhq.com' && pathParts[0]) {
    return { atsProvider: 'ashby', atsBoardId: pathParts[0] };
  }
  if (host === 'jobs.smartrecruiters.com' && pathParts[0]) {
    return { atsProvider: 'smartrecruiters', atsBoardId: pathParts[0] };
  }
  if (host === 'apply.workable.com' && pathParts[0] && pathParts[0] !== 'j') {
    return { atsProvider: 'workable', atsBoardId: pathParts[0] };
  }
  if (host.endsWith('.recruitee.com')) {
    const slug = host.replace('.recruitee.com', '');
    if (slug && slug !== 'www') return { atsProvider: 'recruitee', atsBoardId: slug };
  }
  if (host.endsWith('.breezy.hr')) {
    const slug = host.replace('.breezy.hr', '');
    if (slug && slug !== 'www') return { atsProvider: 'breezy', atsBoardId: slug };
  }
  if (host.endsWith('.pinpointhq.com')) {
    const slug = host.replace('.pinpointhq.com', '');
    if (slug && slug !== 'www') return { atsProvider: 'pinpoint', atsBoardId: slug };
  }
  if (host === 'ats.rippling.com' && pathParts[0]) {
    return { atsProvider: 'rippling', atsBoardId: pathParts[0] };
  }
  if (/\.wd\d+\.myworkdayjobs\.com$/.test(host)) {
    const tenant = host.split('.')[0];
    const wdHost = host.split('.')[1];
    const site = pathParts[0] || null;
    if (tenant && site) return { atsProvider: 'workday', atsBoardId: `${tenant}:${wdHost}:${site}`, tenant, wdHost, site };
  }
  if (host.endsWith('.jobs.personio.de')) {
    const slug = host.replace('.jobs.personio.de', '');
    if (slug) return { atsProvider: 'personio', atsBoardId: slug };
  }
  return null;
}

/**
 * Fetches a safe public careers/homepage URL and scans links/embeds for ATS boards.
 */
export async function discoverCareersAndATS(websiteUrl) {
  if (!websiteUrl || !isSafeUrl(websiteUrl)) {
    return { reachable: false, error: 'Unsafe or invalid URL' };
  }

  const directMatch = detectATSFromUrl(websiteUrl);
  if (directMatch) {
    return { reachable: true, careersPageUrl: websiteUrl, ...directMatch };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(websiteUrl, {
      headers: { 'User-Agent': 'Orbit-Career-Discovery/2.0' },
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!res.ok) {
      return { reachable: false, httpStatus: res.status, error: `HTTP ${res.status}` };
    }
    const html = await res.text();

    // Look for embedded ATS URLs in HTML
    const urlMatches = html.match(/https?:\/\/[^\s"'<>]+/g) || [];
    for (const candidate of urlMatches) {
      const ats = detectATSFromUrl(candidate);
      if (ats) {
        return { reachable: true, careersPageUrl: websiteUrl, ...ats };
      }
    }

    // Look for /careers or /jobs link on homepage
    const careerHrefMatch = html.match(/href=["']([^"']*(?:careers|jobs|join-us)[^"']*)["']/i);
    let discoveredCareersUrl = null;
    if (careerHrefMatch && careerHrefMatch[1]) {
      try {
        discoveredCareersUrl = new URL(careerHrefMatch[1], websiteUrl).toString();
      } catch {}
    }
    return {
      reachable: true,
      careersPageUrl: discoveredCareersUrl || websiteUrl,
      atsProvider: null,
      atsBoardId: null
    };
  } catch (err) {
    return { reachable: false, error: err.message };
  }
}

/**
 * Validates an ATS board against the actual public API.
 * Never treats an empty 404/HTML error as valid.
 */
export async function validateBoard(companyName, atsProvider, atsBoardId, extraConfig = {}) {
  if (!atsProvider || !atsBoardId) {
    return { valid: false, error: 'Missing ATS provider or board ID' };
  }
  const supported = new Set(['greenhouse', 'lever', 'ashby', 'smartrecruiters', 'workable', 'recruitee', 'breezy', 'pinpoint', 'rippling', 'workday']);
  if (!supported.has(atsProvider)) {
    return { valid: false, error: `Unsupported or config-only ATS: ${atsProvider}` };
  }

  const conf = {
    id: `validate_${atsProvider}_${atsBoardId}`,
    name: `${companyName} ${atsProvider}`,
    type: atsProvider,
    company: companyName,
    enabled: true,
    config: {
      boardToken: atsBoardId,
      companySlug: atsBoardId,
      accountSlug: atsBoardId,
      companyIdentifier: atsBoardId,
      boardSlug: atsBoardId,
      ...extraConfig
    }
  };
  const adapter = instantiateAdapter(conf);
  const jobs = await adapter.fetchJobs({ includeContent: false }).catch(() => []);
  return {
    valid: Boolean(adapter.isLive),
    jobCount: jobs.length,
    error: adapter.lastError || null
  };
}

export function registerDiscoveredCompany(db, input) {
  db.discoveredCompanies = Array.isArray(db.discoveredCompanies) ? db.discoveredCompanies : [];
  const normName = normalizeCompanyName(input.name);
  if (!normName) return null;

  const websiteDomain = extractDomain(input.officialWebsite || input.careersPageUrl);
  let existing = db.discoveredCompanies.find(c =>
    c.normalizedName === normName ||
    (websiteDomain && c.officialDomain && c.officialDomain === websiteDomain)
  );

  const nowIso = new Date().toISOString();
  const hasAts = Boolean(input.atsProvider && input.atsBoardId);
  const defaultQueueStatus = hasAts
    ? 'READY_FOR_INGESTION'
    : (input.careersPageUrl ? 'AWAITING_ATS_ID' : 'AWAITING_CAREER_VALIDATION');

  if (existing) {
    existing.officialWebsite = existing.officialWebsite || input.officialWebsite || null;
    existing.officialDomain = existing.officialDomain || websiteDomain || null;
    existing.careersPageUrl = existing.careersPageUrl || input.careersPageUrl || null;
    existing.country = existing.country || input.country || 'Unknown';
    existing.hiringLocations = Array.from(new Set([...(existing.hiringLocations || []), ...(input.hiringLocations || [])]));
    existing.industry = existing.industry && existing.industry !== 'Technology' ? existing.industry : (input.industry || existing.industry || 'Technology');
    if (existing.companySizeCategory === 'Unknown size' && input.companySizeCategory) {
      existing.companySizeCategory = input.companySizeCategory;
    }
    if (!existing.atsProvider && input.atsProvider) existing.atsProvider = input.atsProvider;
    if (!existing.atsBoardId && input.atsBoardId) existing.atsBoardId = input.atsBoardId;
    if (hasAts && existing.queueStatus !== 'FAILED_SOURCE_DETECTION') {
      existing.queueStatus = 'READY_FOR_INGESTION';
    }
    existing.lastCheckedAt = nowIso;
    return { company: existing, created: false };
  }

  const record = {
    id: `comp_${normName.replace(/\s+/g, '_')}_${Date.now().toString(36)}`,
    name: input.name,
    normalizedName: normName,
    officialWebsite: input.officialWebsite || null,
    officialDomain: websiteDomain || null,
    careersPageUrl: input.careersPageUrl || null,
    country: input.country || 'Unknown',
    hiringLocations: input.hiringLocations || [],
    industry: input.industry || 'Technology',
    companySizeCategory: COMPANY_SIZE_CATEGORIES.includes(input.companySizeCategory)
      ? input.companySizeCategory
      : 'Unknown size',
    atsProvider: input.atsProvider || null,
    atsBoardId: input.atsBoardId || null,
    sourceDiscoveryMethod: input.sourceDiscoveryMethod || 'Automated Discovery',
    queueStatus: input.queueStatus || defaultQueueStatus,
    verificationStatus: hasAts ? 'VALIDATED_ATS' : 'DISCOVERED',
    lastDiscoveredAt: nowIso,
    lastCheckedAt: nowIso,
    lastSuccessfulSyncAt: null,
    activeJobCount: 0,
    activeInternshipCount: 0,
    fresherOpportunityCount: 0,
    remoteCount: 0,
    sourceHealth: hasAts ? 'HEALTHY' : 'PENDING'
  };
  db.discoveredCompanies.push(record);
  return { company: record, created: true };
}

/**
 * Recomputes per-company active job, internship, fresher, and remote counts strictly from active DB listings.
 */
export function recomputeCompanyStats(db) {
  const companies = db.discoveredCompanies || [];
  const opps = (db.opportunities || []).filter(
    o => !['EXPIRED', 'VERIFIED_CLOSED', 'BROKEN_LINK'].includes(o.verificationStatus)
  );

  const byNormCompany = new Map();
  for (const o of opps) {
    const key = normalizeCompanyName(o.company);
    if (!key) continue;
    if (!byNormCompany.has(key)) byNormCompany.set(key, []);
    byNormCompany.get(key).push(o);
  }

  for (const c of companies) {
    const matched = byNormCompany.get(c.normalizedName) || [];
    const internships = matched.filter(o => o.opportunityType === 'internship');
    const jobs = matched.filter(o => o.opportunityType !== 'internship');
    const fresher = matched.filter(o =>
      ['Entry-level', 'Graduate trainee'].includes(o.seniorityLevel) ||
      (o.eligibleBatches || []).includes('2027')
    );
    const remote = matched.filter(o => o.isRemote || o.workMode === 'Remote');

    c.activeJobCount = jobs.length;
    c.activeInternshipCount = internships.length;
    c.fresherOpportunityCount = fresher.length;
    c.remoteCount = remote.length;

    // Tag opportunities with verified companySizeCategory without fabricating
    for (const o of matched) {
      if (!o.companySizeCategory || o.companySizeCategory === 'Unknown size') {
        o.companySizeCategory = c.companySizeCategory || 'Unknown size';
      }
      if (!o.industry && c.industry) {
        o.industry = c.industry;
      }
    }
  }
}

/**
 * Incremental Company Discovery Pass:
 * 1. Seeds from COMPANY_SEED_DIRECTORY + REGISTERED_SOURCES_CONFIG + existing opportunities.
 * 2. Detects ATS boards from any opportunity apply URLs.
 * 3. Optionally probes websites (`maxProbes`) and validates boards (`validateBoards`),
 *    registering validated live boards into `db.customJobSources`.
 */
export async function runCompanyDiscoveryPass(db, { validateBoards = false, maxProbes = 5 } = {}) {
  db.discoveredCompanies = Array.isArray(db.discoveredCompanies) ? db.discoveredCompanies : [];
  db.customJobSources = Array.isArray(db.customJobSources) ? db.customJobSources : [];

  let newlyDiscovered = 0;
  let boardsValidated = 0;
  let failedDetections = 0;

  // 1. Register from curated seed directory
  for (const seed of COMPANY_SEED_DIRECTORY) {
    const res = registerDiscoveredCompany(db, seed);
    if (res?.created) newlyDiscovered++;
  }

  // 2. Register from configured ATS adapters in SourceRegistry
  for (const src of REGISTERED_SOURCES_CONFIG) {
    if (['remotive', 'arbeitnow'].includes(src.type)) continue;
    const boardId = src.config?.boardToken || src.config?.companySlug || src.config?.companyIdentifier || null;
    const res = registerDiscoveredCompany(db, {
      name: src.company,
      industry: src.companyType || 'Technology',
      atsProvider: src.type,
      atsBoardId: boardId,
      sourceDiscoveryMethod: 'SourceRegistry Adapter'
    });
    if (res?.created) newlyDiscovered++;
  }

  // 3. Extract newly seen companies & ATS boards from ingested opportunities (e.g. Remotive/Arbeitnow feeds)
  for (const opp of (db.opportunities || [])) {
    if (!opp.company) continue;
    const ats = detectATSFromUrl(opp.actualApplicationUrl || opp.originalListingUrl);
    const res = registerDiscoveredCompany(db, {
      name: opp.company,
      hiringLocations: opp.location ? [opp.location] : [],
      atsProvider: ats?.atsProvider || null,
      atsBoardId: ats?.atsBoardId || null,
      careersPageUrl: ats ? (opp.originalListingUrl || opp.actualApplicationUrl) : null,
      sourceDiscoveryMethod: `Opportunity Feed (${opp.sourceType || opp.sourceName || 'Public'})`
    });
    if (res?.created) newlyDiscovered++;
  }

  // 4. Optional live career-page probing & board validation (batched with concurrency 6)
  if (validateBoards) {
    const candidates = db.discoveredCompanies
      .filter(c =>
        c.queueStatus === 'AWAITING_CAREER_VALIDATION' ||
        (c.queueStatus === 'READY_FOR_INGESTION' && c.verificationStatus !== 'VALIDATED_LIVE')
      )
      .slice(0, maxProbes);

    const processCandidate = async (c) => {
      if (!c.atsProvider && c.careersPageUrl) {
        const probe = await discoverCareersAndATS(c.careersPageUrl);
        if (probe.atsProvider && probe.atsBoardId) {
          c.atsProvider = probe.atsProvider;
          c.atsBoardId = probe.atsBoardId;
        } else if (!probe.reachable) {
          c.queueStatus = 'FAILED_SOURCE_DETECTION';
          c.sourceHealth = 'UNREACHABLE';
          failedDetections++;
          return;
        }
      }
      if (c.atsProvider && c.atsBoardId) {
        const check = await validateBoard(c.name, c.atsProvider, c.atsBoardId);
        if (check.valid) {
          c.verificationStatus = 'VALIDATED_LIVE';
          c.queueStatus = 'READY_FOR_INGESTION';
          c.sourceHealth = 'HEALTHY';
          c.lastSuccessfulSyncAt = new Date().toISOString();
          boardsValidated++;

          const srcId = `custom_${c.atsProvider}_${c.atsBoardId}`;
          if (!db.customJobSources.some(s => s.id === srcId) && !REGISTERED_SOURCES_CONFIG.some(s => (s.config?.boardToken || s.config?.companySlug || s.config?.companyIdentifier) === c.atsBoardId)) {
            db.customJobSources.push({
              id: srcId,
              name: `${c.name} (${c.atsProvider})`,
              type: c.atsProvider,
              company: c.name,
              companyType: c.industry,
              enabled: true,
              syncIntervalMinutes: 120,
              config: {
                boardToken: c.atsBoardId,
                companySlug: c.atsBoardId,
                accountSlug: c.atsBoardId,
                companyIdentifier: c.atsBoardId,
                boardSlug: c.atsBoardId
              }
            });
          }
        } else {
          c.sourceHealth = 'FAILED';
          c.queueStatus = 'FAILED_SOURCE_DETECTION';
          failedDetections++;
        }
      }
    };

    for (let i = 0; i < candidates.length; i += 6) {
      await Promise.all(candidates.slice(i, i + 6).map(processCandidate));
    }
  }

  recomputeCompanyStats(db);

  db.discoveryMetrics = {
    ...(db.discoveryMetrics || {}),
    totalDiscoveredCompanies: db.discoveredCompanies.length,
    newlyDiscoveredLastPass: newlyDiscovered,
    boardsValidatedLastPass: boardsValidated,
    failedDetectionsLastPass: failedDetections,
    lastDiscoveryRunAt: new Date().toISOString()
  };

  return {
    totalDiscovered: db.discoveredCompanies.length,
    newlyDiscovered,
    boardsValidated,
    failedDetections
  };
}

export function getCompanyCoverageDashboard(db) {
  const companies = db.discoveredCompanies || [];
  const activeOpps = (db.opportunities || []).filter(
    o => !['EXPIRED', 'VERIFIED_CLOSED', 'BROKEN_LINK'].includes(o.verificationStatus)
  );
  const sevenDaysAgo = Date.now() - 7 * 86400000;

  const bySize = {};
  for (const sz of COMPANY_SIZE_CATEGORIES) {
    const comps = companies.filter(c => (c.companySizeCategory || 'Unknown size') === sz);
    const listings = activeOpps.filter(o => (o.companySizeCategory || 'Unknown size') === sz);
    bySize[sz] = { companies: comps.length, activeListings: listings.length };
  }

  const byIndustry = {};
  for (const c of companies) {
    const ind = c.industry || 'Technology';
    byIndustry[ind] = (byIndustry[ind] || 0) + 1;
  }

  const byLocation = {};
  for (const c of companies) {
    const loc = c.country || 'Unknown';
    byLocation[loc] = (byLocation[loc] || 0) + 1;
  }

  const byAtsProvider = {};
  for (const c of companies) {
    const ats = c.atsProvider || 'Unmapped / Direct Career Page';
    byAtsProvider[ats] = (byAtsProvider[ats] || 0) + 1;
  }

  return {
    totalDiscoveredCompanies: companies.length,
    validatedCareerPages: companies.filter(c => Boolean(c.careersPageUrl)).length,
    workingAtsIntegrations: companies.filter(c => Boolean(c.atsProvider && c.atsBoardId)).length,
    companiesPublishingJobs: companies.filter(c => (c.activeJobCount || 0) > 0).length,
    companiesPublishingInternships: companies.filter(c => (c.activeInternshipCount || 0) > 0).length,
    companiesWithFresherRoles: companies.filter(c => (c.fresherOpportunityCount || 0) > 0).length,
    companiesWithRemoteRoles: companies.filter(c => (c.remoteCount || 0) > 0).length,
    addedLast7Days: companies.filter(c => c.lastDiscoveredAt && new Date(c.lastDiscoveredAt).getTime() >= sevenDaysAgo).length,
    failedOrInaccessibleSources: companies.filter(c => c.queueStatus === 'FAILED_SOURCE_DETECTION' || c.sourceHealth === 'FAILED').length,
    bySize,
    byIndustry,
    byLocation,
    byAtsProvider,
    lastDiscoveryRunAt: db.discoveryMetrics?.lastDiscoveryRunAt || null
  };
}
