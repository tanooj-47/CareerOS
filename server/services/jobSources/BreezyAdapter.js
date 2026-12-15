import { BaseJobSourceAdapter } from './BaseJobSourceAdapter.js';

/**
 * Breezy HR Public JSON Feed Adapter
 * Endpoint: https://{slug}.breezy.hr/json
 */
export class BreezyAdapter extends BaseJobSourceAdapter {
  constructor(sourceConfig) {
    super(sourceConfig);
    this.companySlug = sourceConfig.config?.companySlug || sourceConfig.config?.boardToken || sourceConfig.company.toLowerCase().replace(/[^a-z0-9-]/g, '');
  }

  async fetchJobs() {
    const url = `https://${this.companySlug}.breezy.hr/json`;
    let rawJobs = [];
    let isLive = false;
    this.lastError = null;

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 9000);
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Orbit-Career-Discovery/2.0', Accept: 'application/json' },
        signal: controller.signal
      });
      clearTimeout(timer);

      if (res.ok) {
        const data = await res.json();
        rawJobs = Array.isArray(data) ? data : [];
        isLive = true;
      } else {
        throw new Error(`Breezy HR API responded with HTTP ${res.status}`);
      }
    } catch (err) {
      this.lastError = err.message;
      rawJobs = [];
    }

    this.lastSync = new Date().toISOString();
    this.syncCount = rawJobs.length;
    this.isLive = isLive;

    return rawJobs.map(job => this.normalizeJob(job, isLive));
  }

  normalizeJob(job, isLive = true) {
    const title = job.name || 'Software Role';
    const loc = job.location?.name || [job.location?.city, job.location?.country?.name].filter(Boolean).join(', ') || (job.location?.is_remote ? 'Remote' : 'Location Not Disclosed');
    const isRemote = Boolean(job.location?.is_remote) || /remote/i.test(loc);
    const applyUrl = job.url || `https://${this.companySlug}.breezy.hr/p/${job.friendly_id || job.id}`;
    const oppType = this.classifyType(title, job.type?.name || '');
    const seniorityLevel = this.classifySeniorityLevel(title, job.department || '', oppType);
    const roleCategory = this.classifyRoleCategory(title, job.department || '');
    const expInfo = this.extractExperienceRequirement(title, '');
    const batchInfo = this.extractBatchEligibility(title, '');

    return {
      id: `breezy_${this.companySlug}_${job.id}`,
      sourceJobId: String(job.id),
      sourceId: this.id,
      sourceName: this.name,
      sourceType: 'breezy',
      isLiveSource: isLive,
      company: this.company,
      companyLogo: this.companyLogo || (this.company || 'C').slice(0, 2).toUpperCase(),
      title,
      opportunityType: oppType,
      seniorityLevel,
      roleCategory,
      department: job.department || null,
      location: loc,
      isRemote,
      workMode: isRemote ? 'Remote' : 'On-site',
      employmentType: oppType === 'internship' ? 'Internship' : (job.type?.name || 'Full-time'),
      compensation: null,
      compensationType: null,
      stipendAmount: null,
      duration: null,
      experienceMinYears: expInfo.experienceMinYears,
      experienceMaxYears: expInfo.experienceMaxYears,
      experienceText: expInfo.experienceText,
      eligibleBatches: batchInfo.eligibleBatches,
      eligibilitySummary: batchInfo.eligibilitySummary,
      skills: this.extractSkills(`${title} ${job.department || ''}`),
      description: `${title} at ${this.company} (${job.department || 'Engineering'}).`,
      postedAt: job.published_date ? new Date(job.published_date).toISOString() : null,
      deadline: null,
      originalListingUrl: applyUrl,
      actualApplicationUrl: applyUrl,
      destinationDomain: `${this.companySlug}.breezy.hr`,
      verificationStatus: 'PENDING_VERIFICATION',
      isVerifiedActive: true,
      lastVerifiedAt: null,
      discoveredAt: new Date().toISOString()
    };
  }
}
