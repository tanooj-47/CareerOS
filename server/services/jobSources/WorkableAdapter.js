import { BaseJobSourceAdapter } from './BaseJobSourceAdapter.js';

/**
 * Workable Public Widget API Adapter
 * Endpoint: https://apply.workable.com/api/v1/widget/accounts/{slug}
 */
export class WorkableAdapter extends BaseJobSourceAdapter {
  constructor(sourceConfig) {
    super(sourceConfig);
    this.accountSlug = sourceConfig.config?.accountSlug || sourceConfig.config?.boardToken || sourceConfig.company.toLowerCase().replace(/[^a-z0-9-]/g, '');
  }

  async validateBoard() {
    const url = `https://apply.workable.com/api/v1/widget/accounts/${this.accountSlug}`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return { valid: false, status: res.status };
    const data = await res.json();
    return { valid: Array.isArray(data?.jobs), count: data?.jobs?.length || 0 };
  }

  async fetchJobs() {
    const url = `https://apply.workable.com/api/v1/widget/accounts/${this.accountSlug}`;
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
        rawJobs = Array.isArray(data?.jobs) ? data.jobs : [];
        isLive = true;
      } else {
        throw new Error(`Workable API responded with HTTP ${res.status}`);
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
    const title = job.title || 'Software Role';
    const loc = [job.city, job.state, job.country].filter(Boolean).join(', ') || (job.telecommuting ? 'Remote' : 'Location Not Disclosed');
    const isRemote = Boolean(job.telecommuting) || /remote/i.test(loc);
    const applyUrl = job.url || job.shortlink || `https://apply.workable.com/${this.accountSlug}/j/${job.shortcode}/`;
    const oppType = this.classifyType(title, job.employment_type || '');
    const seniorityLevel = this.classifySeniorityLevel(title, job.department || '', oppType);
    const roleCategory = this.classifyRoleCategory(title, job.department || '');
    const expInfo = this.extractExperienceRequirement(title, '');
    const batchInfo = this.extractBatchEligibility(title, '');

    return {
      id: `workable_${this.accountSlug}_${job.shortcode || job.id}`,
      sourceJobId: String(job.shortcode || job.id || ''),
      sourceId: this.id,
      sourceName: this.name,
      sourceType: 'workable',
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
      employmentType: oppType === 'internship' ? 'Internship' : (job.employment_type || 'Full-time'),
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
      description: `${title} at ${this.company} (${job.department || 'General'}).`,
      postedAt: job.published_on ? new Date(job.published_on).toISOString() : null,
      deadline: null,
      originalListingUrl: applyUrl,
      actualApplicationUrl: applyUrl,
      destinationDomain: 'apply.workable.com',
      verificationStatus: 'PENDING_VERIFICATION',
      isVerifiedActive: true,
      lastVerifiedAt: null,
      discoveredAt: new Date().toISOString()
    };
  }
}
