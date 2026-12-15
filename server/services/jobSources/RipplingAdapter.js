import { BaseJobSourceAdapter } from './BaseJobSourceAdapter.js';

/**
 * Rippling ATS Public Board Adapter
 * Endpoint: https://api.rippling.com/platform/api/ats/v1/board/{slug}/jobs
 */
export class RipplingAdapter extends BaseJobSourceAdapter {
  constructor(sourceConfig) {
    super(sourceConfig);
    this.boardSlug = sourceConfig.config?.boardSlug || sourceConfig.config?.boardToken || sourceConfig.company.toLowerCase().replace(/[^a-z0-9-]/g, '');
  }

  async fetchJobs() {
    const url = `https://api.rippling.com/platform/api/ats/v1/board/${this.boardSlug}/jobs`;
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
        rawJobs = Array.isArray(data) ? data : (Array.isArray(data?.items) ? data.items : []);
        isLive = true;
      } else {
        throw new Error(`Rippling ATS responded with HTTP ${res.status}`);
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
    const title = job.name || job.title || 'Software Role';
    const loc = job.workLocation?.label || job.location || 'Location Not Disclosed';
    const isRemote = /remote/i.test(loc) || Boolean(job.isRemote);
    const applyUrl = job.url || `https://ats.rippling.com/${this.boardSlug}/jobs/${job.uuid || job.id}`;
    const oppType = this.classifyType(title, '');
    const seniorityLevel = this.classifySeniorityLevel(title, '', oppType);
    const roleCategory = this.classifyRoleCategory(title, job.department?.label || '');

    return {
      id: `rippling_${this.boardSlug}_${job.uuid || job.id}`,
      sourceJobId: String(job.uuid || job.id),
      sourceId: this.id,
      sourceName: this.name,
      sourceType: 'rippling',
      isLiveSource: isLive,
      company: this.company,
      companyLogo: this.companyLogo || (this.company || 'C').slice(0, 2).toUpperCase(),
      title,
      opportunityType: oppType,
      seniorityLevel,
      roleCategory,
      department: job.department?.label || null,
      location: loc,
      isRemote,
      workMode: isRemote ? 'Remote' : 'On-site',
      employmentType: oppType === 'internship' ? 'Internship' : 'Full-time',
      compensation: null,
      compensationType: null,
      stipendAmount: null,
      duration: null,
      experienceMinYears: null,
      experienceMaxYears: null,
      experienceText: null,
      eligibleBatches: [],
      eligibilitySummary: 'Undisclosed in listing',
      skills: this.extractSkills(title),
      description: `${title} at ${this.company}.`,
      postedAt: null,
      deadline: null,
      originalListingUrl: applyUrl,
      actualApplicationUrl: applyUrl,
      destinationDomain: 'ats.rippling.com',
      verificationStatus: 'PENDING_VERIFICATION',
      isVerifiedActive: true,
      lastVerifiedAt: null,
      discoveredAt: new Date().toISOString()
    };
  }
}
