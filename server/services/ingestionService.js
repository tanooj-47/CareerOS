import { SourceRegistry } from './jobSources/SourceRegistry.js';
import { verifyOpportunity, VERIFICATION_STATUS } from './linkVerifier.js';
import { runCompanyDiscoveryPass } from './companyDiscoveryService.js';

export function normalizeTitle(title) {
  if (!title) return '';
  return title
    .toLowerCase()
    .replace(/\b(i{1,3}|1|2|3)\b/g, (m) => m === 'i' || m === '1' ? '1' : m === 'ii' || m === '2' ? '2' : '3')
    .replace(/[–—\-_/\\()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeUrl(rawUrl) {
  if (!rawUrl) return '';
  try {
    const parsed = new URL(rawUrl);
    const trackingParams = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'ref', 'source', 'gh_src'];
    trackingParams.forEach(p => parsed.searchParams.delete(p));
    let p = parsed.pathname;
    if (p.length > 1 && p.endsWith('/')) {
      p = p.slice(0, -1);
    }
    return `${parsed.protocol}//${parsed.hostname}${p}${parsed.search ? parsed.search : ''}`;
  } catch (e) {
    return rawUrl.trim();
  }
}

const DIRECT_ATS_DOMAINS = new Set([
  'boards.greenhouse.io',
  'job-boards.greenhouse.io',
  'jobs.lever.co',
  'jobs.ashbyhq.com',
  'jobs.smartrecruiters.com'
]);

const AUTHORITATIVE_LIVE_TYPES = new Set(['greenhouse', 'lever', 'ashby', 'smartrecruiters']);

export class IngestionService {
  constructor(sourceRegistry = new SourceRegistry()) {
    this.sourceRegistry = sourceRegistry;
    this.isSyncing = false;
    this.lastSyncRun = null;
  }

  // Deduplication check usable on individual objects or tests
  findDuplicateOpportunity(newOpp, existingOpportunities) {
    if (!newOpp || !existingOpportunities) return null;
    const newId = newOpp.id;
    const newCompany = (newOpp.company || '').toLowerCase().trim();
    const newSourceJobId = newOpp.sourceJobId ? String(newOpp.sourceJobId) : null;
    const newNormUrl = normalizeUrl(newOpp.actualApplicationUrl || newOpp.originalListingUrl);
    const newNormTitle = normalizeTitle(newOpp.title);
    const newLocation = (newOpp.location || '').toLowerCase().trim();

    for (const existing of existingOpportunities) {
      if (newId && existing.id === newId) {
        return existing;
      }

      const existingCompany = (existing.company || '').toLowerCase().trim();
      if (newCompany && newSourceJobId && existing.sourceJobId && newCompany === existingCompany && newSourceJobId === String(existing.sourceJobId)) {
        return existing;
      }

      const existingNormUrl = normalizeUrl(existing.actualApplicationUrl || existing.originalListingUrl);
      if (newNormUrl && existingNormUrl && newNormUrl === existingNormUrl) {
        return existing;
      }

      const existingNormTitle = normalizeTitle(existing.title);
      const existingLocation = (existing.location || '').toLowerCase().trim();
      if (newCompany === existingCompany && newNormTitle === existingNormTitle && newLocation === existingLocation) {
        if (newOpp.opportunityType === existing.opportunityType && newOpp.roleCategory === existing.roleCategory) {
          return existing;
        }
      }
    }

    return null;
  }

  async runSync(db, options = { verifyLinks: true }) {
    if (this.isSyncing) {
      return { status: 'ALREADY_RUNNING', message: 'A sync run is currently in progress.' };
    }

    this.isSyncing = true;
    const startTime = new Date();
    const syncRunId = `sync_${Date.now()}`;

    // Register any user-added custom company boards safely
    if (Array.isArray(db.customJobSources) && db.customJobSources.length > 0 && typeof this.sourceRegistry.registerCustomSources === 'function') {
      this.sourceRegistry.registerCustomSources(db.customJobSources);
    }

    const adapters = Array.isArray(options.adapters)
      ? options.adapters
      : this.sourceRegistry.getEnabledAdapters();

    const rateLimitDelayMs = Number(options.rateLimitDelayMs || 0);

    let totalFetched = 0;
    let newAdded = 0;
    let updatedCount = 0;
    let expiredCount = 0;
    const errors = [];

    db.opportunities = db.opportunities || [];
    db.sourceHealth = db.sourceHealth && typeof db.sourceHealth === 'object' ? db.sourceHealth : {};

    // Build O(1) lookup indices for fast deduplication across thousands of records
    const byId = new Map();
    const bySourceKey = new Map();
    const byNormUrl = new Map();
    const byTitleLoc = new Map();

    const indexOpp = (opp) => {
      if (!opp) return;
      if (opp.id) byId.set(opp.id, opp);
      const comp = (opp.company || '').toLowerCase().trim();
      if (comp && opp.sourceJobId) {
        bySourceKey.set(`${comp}::${String(opp.sourceJobId)}`, opp);
      }
      const normUrl = normalizeUrl(opp.actualApplicationUrl || opp.originalListingUrl);
      if (normUrl) byNormUrl.set(normUrl, opp);
      const titleLocKey = `${comp}::${normalizeTitle(opp.title)}::${(opp.location || '').toLowerCase().trim()}::${opp.opportunityType}::${opp.roleCategory}`;
      byTitleLoc.set(titleLocKey, opp);
    };

    db.opportunities.forEach(indexOpp);

    for (let idx = 0; idx < adapters.length; idx++) {
      const adapter = adapters[idx];
      if (rateLimitDelayMs > 0 && idx > 0) {
        await new Promise(r => setTimeout(r, rateLimitDelayMs));
      }

      const prevHealth = db.sourceHealth[adapter.id] || {};
      const nowIso = new Date().toISOString();

      try {
        const fetchedOpps = await adapter.fetchJobs(options);

        // If adapter encountered a network/HTTP error, log failure without aborting healthy sources
        if (adapter.lastError) {
          errors.push({
            sourceId: adapter.id,
            sourceName: adapter.name,
            error: adapter.lastError
          });
          const failures = (prevHealth.consecutiveFailures || 0) + 1;
          const backoffMs = Math.min(6 * 3600000, Math.pow(2, failures - 1) * 60000);
          db.sourceHealth[adapter.id] = {
            ...prevHealth,
            lastAttemptAt: nowIso,
            lastError: adapter.lastError,
            consecutiveFailures: failures,
            nextAllowedSyncAt: new Date(Date.now() + backoffMs).toISOString(),
            lastFetchedCount: fetchedOpps.length,
            totalSyncRuns: (prevHealth.totalSyncRuns || 0) + 1
          };
        } else {
          const intervalMs = Number(adapter.syncIntervalMinutes || 60) * 60000;
          db.sourceHealth[adapter.id] = {
            ...prevHealth,
            lastAttemptAt: nowIso,
            lastSuccessAt: nowIso,
            lastError: null,
            consecutiveFailures: 0,
            nextAllowedSyncAt: new Date(Date.now() + intervalMs).toISOString(),
            lastFetchedCount: fetchedOpps.length,
            totalSyncRuns: (prevHealth.totalSyncRuns || 0) + 1
          };
        }

        totalFetched += fetchedOpps.length;
        const activeIdsInFeed = new Set();

        for (const opp of fetchedOpps) {
          activeIdsInFeed.add(opp.id);

          const comp = (opp.company || '').toLowerCase().trim();
          const sourceKey = `${comp}::${String(opp.sourceJobId || '')}`;
          const normUrl = normalizeUrl(opp.actualApplicationUrl || opp.originalListingUrl);
          const titleLocKey = `${comp}::${normalizeTitle(opp.title)}::${(opp.location || '').toLowerCase().trim()}::${opp.opportunityType}::${opp.roleCategory}`;

          const existing = byId.get(opp.id) ||
            (opp.sourceJobId ? bySourceKey.get(sourceKey) : null) ||
            (normUrl ? byNormUrl.get(normUrl) : null) ||
            byTitleLoc.get(titleLocKey) ||
            null;

          if (existing) {
            existing.lastUpdated = new Date().toISOString();
            existing.sourceAvailable = true;
            existing.title = opp.title || existing.title;
            existing.opportunityType = opp.opportunityType || existing.opportunityType;
            existing.employmentType = opp.employmentType || existing.employmentType;
            existing.seniorityLevel = opp.seniorityLevel || existing.seniorityLevel;
            existing.roleCategory = opp.roleCategory || existing.roleCategory;
            existing.location = opp.location || existing.location;
            existing.workMode = opp.workMode || existing.workMode;
            existing.experience = opp.experience ?? existing.experience ?? null;
            existing.experienceMinYears = opp.experienceMinYears ?? existing.experienceMinYears ?? null;
            existing.graduationBatchEligibility = Array.isArray(opp.graduationBatchEligibility) ? opp.graduationBatchEligibility : [];
            existing.batch = opp.batch ?? null;
            existing.compensation = opp.compensation ?? existing.compensation ?? null;
            existing.salaryMin = opp.salaryMin ?? existing.salaryMin ?? null;
            existing.salaryMax = opp.salaryMax ?? existing.salaryMax ?? null;
            existing.stipendMin = opp.stipendMin ?? existing.stipendMin ?? null;
            existing.stipendMax = opp.stipendMax ?? existing.stipendMax ?? null;
            existing.postedDate = opp.postedDate ?? existing.postedDate ?? null;
            existing.deadline = opp.deadline ?? existing.deadline ?? null;
            existing.description = opp.description || existing.description;
            existing.skills = Array.isArray(opp.skills) ? opp.skills : [];
            existing.actualApplicationUrl = opp.actualApplicationUrl || existing.actualApplicationUrl;
            existing.originalListingUrl = opp.originalListingUrl || existing.originalListingUrl;
            existing.destinationDomain = opp.destinationDomain || existing.destinationDomain;
            if (opp.companyType) existing.companyType = opp.companyType;

            // Track multiple originating source references without duplicating rows
            existing.sourceReferences = Array.from(new Set([...(existing.sourceReferences || [existing.source]), opp.source].filter(Boolean)));

            if (existing.deadline && new Date(existing.deadline) < startTime) {
              existing.verificationStatus = VERIFICATION_STATUS.EXPIRED;
            } else if (options.verifyLinks && [VERIFICATION_STATUS.PENDING_VERIFICATION, VERIFICATION_STATUS.UNKNOWN].includes(existing.verificationStatus)) {
              const ver = await verifyOpportunity(existing);
              existing.verificationStatus = ver.status;
              existing.lastVerified = ver.lastVerified;
              existing.destinationDomain = ver.destinationDomain;
            } else if (opp.isLiveSource) {
              const domain = (existing.destinationDomain || '').toLowerCase();
              if (DIRECT_ATS_DOMAINS.has(domain)) {
                existing.verificationStatus = VERIFICATION_STATUS.VERIFIED_ACTIVE;
                existing.lastVerified = new Date().toISOString();
              } else if (existing.verificationStatus === VERIFICATION_STATUS.PENDING_VERIFICATION) {
                existing.verificationStatus = VERIFICATION_STATUS.UNKNOWN;
              }
            }

            updatedCount++;
          } else {
            opp.firstDiscovered = new Date().toISOString();
            opp.lastUpdated = new Date().toISOString();
            opp.sourceAvailable = opp.isLiveSource ?? true;
            opp.isSaved = false;
            opp.sourceReferences = [opp.source].filter(Boolean);

            if (opp.deadline && new Date(opp.deadline) < startTime) {
              opp.verificationStatus = VERIFICATION_STATUS.EXPIRED;
            } else if (options.verifyLinks) {
              const ver = await verifyOpportunity(opp);
              opp.verificationStatus = ver.status;
              opp.lastVerified = ver.lastVerified;
              opp.destinationDomain = ver.destinationDomain;
            } else {
              const domain = (opp.destinationDomain || '').toLowerCase();
              if (opp.verificationStatus && opp.verificationStatus !== VERIFICATION_STATUS.PENDING_VERIFICATION) {
                // Keep official portal verification status
              } else if (opp.isLiveSource && DIRECT_ATS_DOMAINS.has(domain)) {
                opp.verificationStatus = VERIFICATION_STATUS.VERIFIED_ACTIVE;
                opp.lastVerified = new Date().toISOString();
              } else {
                opp.verificationStatus = VERIFICATION_STATUS.UNKNOWN;
                opp.lastVerified = null;
              }
            }

            db.opportunities.unshift(opp);
            indexOpp(opp);
            newAdded++;
          }
        }

        // Closed / expired job detection for authoritative single-company ATS feeds
        if (adapter.isLive && !adapter.lastError && fetchedOpps.length > 0 && AUTHORITATIVE_LIVE_TYPES.has(adapter.type)) {
          const adapterCompLower = (adapter.company || '').toLowerCase();
          for (const existing of db.opportunities) {
            if (
              existing.sourceType === adapter.type &&
              (existing.company || '').toLowerCase() === adapterCompLower &&
              !activeIdsInFeed.has(existing.id) &&
              existing.verificationStatus !== VERIFICATION_STATUS.EXPIRED &&
              existing.verificationStatus !== VERIFICATION_STATUS.VERIFIED_CLOSED
            ) {
              existing.sourceAvailable = false;
              existing.verificationStatus = VERIFICATION_STATUS.EXPIRED;
              existing.lastUpdated = new Date().toISOString();
              expiredCount++;
            }
          }
        }
      } catch (err) {
        console.error(`Error syncing source ${adapter.name}:`, err);
        errors.push({ sourceId: adapter.id, sourceName: adapter.name, error: err.message });
        const failures = (prevHealth.consecutiveFailures || 0) + 1;
        const backoffMs = Math.min(6 * 3600000, Math.pow(2, failures - 1) * 60000);
        db.sourceHealth[adapter.id] = {
          ...prevHealth,
          lastAttemptAt: nowIso,
          lastError: err.message,
          consecutiveFailures: failures,
          nextAllowedSyncAt: new Date(Date.now() + backoffMs).toISOString(),
          totalSyncRuns: (prevHealth.totalSyncRuns || 0) + 1
        };
      }
    }

    const endTime = new Date();
    const durationMs = endTime - startTime;

    const syncRunRecord = {
      id: syncRunId,
      timestamp: startTime.toISOString(),
      durationMs,
      sourcesPolled: adapters.length,
      totalFetched,
      totalIngested: totalFetched,
      newAdded,
      updated: updatedCount,
      updatedCount,
      expiredMarked: expiredCount,
      totalOpportunities: db.opportunities.length,
      failedSources: errors,
      errors
    };

    db.sourceSyncRuns = [syncRunRecord, ...(db.sourceSyncRuns || [])].slice(0, 20);
    db.opportunitySources = this.sourceRegistry.getSourcesSummary(db.sourceHealth, db.opportunities);

    // Keep discovered companies & per-company active counts in sync
    try {
      await runCompanyDiscoveryPass(db, { validateBoards: false });
    } catch (discErr) {
      console.error('Company discovery pass warning:', discErr.message);
    }

    this.lastSyncRun = syncRunRecord;
    this.isSyncing = false;

    return syncRunRecord;
  }
}

export const ingestionService = new IngestionService();
