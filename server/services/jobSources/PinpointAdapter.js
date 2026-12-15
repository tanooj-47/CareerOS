import { BaseJobSourceAdapter } from './BaseJobSourceAdapter.js';

/**
 * Pinpoint HQ Public Postings JSON Adapter
 * Endpoint: https://{slug}.pinpointhq.com/postings.json
 */
export class PinpointAdapter extends BaseJobSourceAdapter {
  constructor(sourceConfig) {
    super(sourceConfig);
    this.companySlug = sourceConfig.config?.companySlug || sourceConfig.config?.boardToken || sourceConfig.company.toLowerCase().replace(/[^a-z0-9-]/g, '');
  }

  async fetchJobs() {
    const url = `https://${this.companySlug}.pinpointhq.com/postings.json`;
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
        rawJobs = Array.isArray(data?.data) ? data.data : (Array.isArray(data) ? data : []);
        isLive = true;
      } else {
        throw new Error(`Pinpoint API responded with HTTP ${res.status}`);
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
    const plainDesc = (job.description || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const loc = job.location?.name || job.location?.city || (job.workplace_type === 'remote' ? 'Remote' : 'Location Not Disclosed');
    const isRemote = job.workplace_type === 'remote' || /remote/i.test(loc);
    const applyUrl = job.url || `https://${this.companySlug}.pinpointhq.com/postings/${job.id}`;
    const oppType = this.classifyType(title, job.employment_type_text || '');
    const seniorityLevel = this.classifySeniorityLevel(title, plainDesc, oppType);
    const roleCategory = this.classifyRoleCategory(title, job.department?.name || '');
    const expInfo = this.extractExperienceRequirement(title, plainDesc);
    const batchInfo = this.extractBatchEligibility(title, plainDesc);

    return {
      id: `pinpoint_${this.companySlug}_${job.id}`,
      sourceJobId: String(job.id),
      sourceId: this.id,
      sourceName: this.name,
      sourceType: 'pinpoint',
      isLiveSource: isLive,
      company: this.company,
      companyLogo: this.companyLogo || (this.company || 'C').slice(0, 2).toUpperCase(),
      title,
      opportunityType: oppType,
      seniorityLevel,
      roleCategory,
      department: job.department?.name || null,
      location: loc,
      isRemote,
      workMode: isRemote ? 'Remote' : (job.workplace_type === 'hybrid' ? 'Hybrid' : 'On-site'),
      employmentType: oppType === 'internship' ? 'Internship' : (job.employment_type_text || 'Full-time'),
      compensation: null,
      compensationType: null,
      stipendAmount: null,
      duration: null,
      experienceMinYears: expInfo.experienceMinYears,
      experienceMaxYears: expInfo.experienceMaxYears,
      experienceText: expInfo.experienceText,
      eligibleBatches: batchInfo.eligibleBatches,
      eligibilitySummary: batchInfo.eligibilitySummary,
      skills: this.extractSkills(`${title} ${plainDesc}`),
      description: plainDesc.slice(0, 2000),
      postedAt: job.published_at ? new Date(job.published_at).toISOString() : null,
      deadline: job.deadline_at ? new Date(job.deadline_at).toISOString() : null,
      originalListingUrl: applyUrl,
      actualApplicationUrl: applyUrl,
      destinationDomain: `${this.companySlug}.pinpointhq.com`,
      verificationStatus: 'PENDING_VERIFICATION',
      isVerifiedActive: true,
      lastVerifiedAt: null,
      discoveredAt: new Date().toISOString()
    };
  }
}
