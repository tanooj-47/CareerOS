import { BaseJobSourceAdapter } from './BaseJobSourceAdapter.js';

/**
 * Workday CXS Public Career Board Adapter (requires explicit tenant, site, and hostNumber wd1..wd5)
 * Never guesses tenant/site IDs; returns empty with honest error if unconfigured.
 */
export class WorkdayAdapter extends BaseJobSourceAdapter {
  constructor(sourceConfig) {
    super(sourceConfig);
    this.tenant = sourceConfig.config?.tenant || null;
    this.site = sourceConfig.config?.site || null;
    this.wdHost = sourceConfig.config?.wdHost || 'wd1';
  }

  async fetchJobs() {
    if (!this.tenant || !this.site) {
      this.lastError = 'Workday requires explicit tenant and site configuration.';
      this.lastSync = new Date().toISOString();
      this.isLive = false;
      return [];
    }

    const host = `${this.tenant}.${this.wdHost}.myworkdayjobs.com`;
    const url = `https://${host}/wday/cxs/${this.tenant}/${this.site}/jobs`;
    let rawJobs = [];
    let isLive = false;
    this.lastError = null;

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 9000);
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'User-Agent': 'Orbit-Career-Discovery/2.0',
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify({ appliedFacets: {}, limit: 20, offset: 0, searchText: '' }),
        signal: controller.signal
      });
      clearTimeout(timer);

      if (res.ok) {
        const data = await res.json();
        rawJobs = Array.isArray(data?.jobPostings) ? data.jobPostings : [];
        isLive = true;
      } else {
        throw new Error(`Workday CXS responded with HTTP ${res.status}`);
      }
    } catch (err) {
      this.lastError = err.message;
      rawJobs = [];
    }

    this.lastSync = new Date().toISOString();
    this.syncCount = rawJobs.length;
    this.isLive = isLive;

    return rawJobs.map(job => this.normalizeJob(job, host, isLive));
  }

  normalizeJob(job, host, isLive = true) {
    const title = job.title || 'Software Role';
    const loc = job.locationsText || 'Location Not Disclosed';
    const isRemote = /remote/i.test(loc);
    const extPath = job.externalPath || '';
    const applyUrl = extPath.startsWith('http') ? extPath : `https://${host}/${this.site}${extPath}`;
    const oppType = this.classifyType(title, '');
    const seniorityLevel = this.classifySeniorityLevel(title, '', oppType);
    const roleCategory = this.classifyRoleCategory(title, '');

    return {
      id: `workday_${this.tenant}_${(job.bulletFields && job.bulletFields[0]) || extPath.replace(/[^a-z0-9]/gi, '_')}`,
      sourceJobId: (job.bulletFields && job.bulletFields[0]) || extPath,
      sourceId: this.id,
      sourceName: this.name,
      sourceType: 'workday',
      isLiveSource: isLive,
      company: this.company,
      companyLogo: this.companyLogo || (this.company || 'C').slice(0, 2).toUpperCase(),
      title,
      opportunityType: oppType,
      seniorityLevel,
      roleCategory,
      department: null,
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
      description: `${title} at ${this.company} (${loc}).`,
      postedAt: null,
      deadline: null,
      originalListingUrl: applyUrl,
      actualApplicationUrl: applyUrl,
      destinationDomain: host,
      verificationStatus: 'PENDING_VERIFICATION',
      isVerifiedActive: true,
      lastVerifiedAt: null,
      discoveredAt: new Date().toISOString()
    };
  }
}
