import { BaseJobSourceAdapter } from './BaseJobSourceAdapter.js';

/**
 * Recruitee Public Offers API Adapter
 * Endpoint: https://{slug}.recruitee.com/api/offers/
 */
export class RecruiteeAdapter extends BaseJobSourceAdapter {
  constructor(sourceConfig) {
    super(sourceConfig);
    this.companySlug = sourceConfig.config?.companySlug || sourceConfig.config?.boardToken || sourceConfig.company.toLowerCase().replace(/[^a-z0-9-]/g, '');
  }

  async fetchJobs() {
    const url = `https://${this.companySlug}.recruitee.com/api/offers/`;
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
        rawJobs = Array.isArray(data?.offers) ? data.offers : [];
        isLive = true;
      } else {
        throw new Error(`Recruitee API responded with HTTP ${res.status}`);
      }
    } catch (err) {
      this.lastError = err.message;
      rawJobs = [];
    }

    this.lastSync = new Date().toISOString();
    this.syncCount = rawJobs.length;
    this.isLive = isLive;

    return rawJobs.filter(j => !j.status || j.status === 'published').map(job => this.normalizeJob(job, isLive));
  }

  normalizeJob(job, isLive = true) {
    const title = job.title || 'Software Role';
    const plainDesc = (job.description || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const loc = job.location || [job.city, job.country].filter(Boolean).join(', ') || (job.remote ? 'Remote' : 'Location Not Disclosed');
    const isRemote = Boolean(job.remote) || /remote/i.test(loc);
    const applyUrl = job.careers_apply_url || job.careers_url || `https://${this.companySlug}.recruitee.com/o/${job.slug}`;
    const oppType = this.classifyType(title, job.employment_type_code || '');
    const seniorityLevel = this.classifySeniorityLevel(title, plainDesc, oppType);
    const roleCategory = this.classifyRoleCategory(title, job.department || '');
    const expInfo = this.extractExperienceRequirement(title, plainDesc);
    const batchInfo = this.extractBatchEligibility(title, plainDesc);

    return {
      id: `recruitee_${this.companySlug}_${job.id}`,
      sourceJobId: String(job.id),
      sourceId: this.id,
      sourceName: this.name,
      sourceType: 'recruitee',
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
      workMode: isRemote ? 'Remote' : (job.hybrid ? 'Hybrid' : 'On-site'),
      employmentType: oppType === 'internship' ? 'Internship' : 'Full-time',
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
      deadline: job.close_at ? new Date(job.close_at).toISOString() : null,
      originalListingUrl: job.careers_url || applyUrl,
      actualApplicationUrl: applyUrl,
      destinationDomain: `${this.companySlug}.recruitee.com`,
      verificationStatus: 'PENDING_VERIFICATION',
      isVerifiedActive: true,
      lastVerifiedAt: null,
      discoveredAt: new Date().toISOString()
    };
  }
}
