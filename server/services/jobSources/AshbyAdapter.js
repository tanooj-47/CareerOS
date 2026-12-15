import { BaseJobSourceAdapter } from './BaseJobSourceAdapter.js';

export class AshbyAdapter extends BaseJobSourceAdapter {
  constructor(sourceConfig) {
    super(sourceConfig);
    this.boardSlug = sourceConfig.config?.boardSlug || sourceConfig.company.toLowerCase().replace(/\s+/g, '');
    this.companyType = sourceConfig.companyType || 'Startup / Product';
  }

  async fetchJobs() {
    const url = `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(this.boardSlug)}?includeCompensation=true`;
    let rawJobs = [];
    let isLive = false;
    this.lastError = null;

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 9000);
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'Orbit-Career-Discovery/2.0 (Mozilla/5.0)',
          'Accept': 'application/json'
        },
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        rawJobs = (data.jobs || []).filter(j => j.isListed !== false);
        isLive = true;
      } else {
        throw new Error(`Ashby API responded with HTTP ${res.status}`);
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

  normalizeJob(job, isLive = false) {
    const title = (job.title || '').trim();
    const department = [job.department, job.team].filter(Boolean).join(' / ');
    const plainText = (job.descriptionPlain || '')
      .replace(/\s+/g, ' ')
      .trim();

    const locationName = job.location || job.address?.postalAddress?.addressCountry || null;
    const commitment = job.employmentType || '';
    const opportunityType = this.classifyType(title, commitment);
    const seniorityLevel = this.classifySeniorityLevel(title, plainText, opportunityType);
    const workMode = job.workplaceType
      ? (job.workplaceType.toLowerCase() === 'remote' || job.isRemote ? 'Remote'
        : job.workplaceType.toLowerCase() === 'hybrid' ? 'Hybrid'
          : 'Onsite')
      : (job.isRemote ? 'Remote' : this.classifyWorkMode(locationName || '', plainText));

    const roleCategory = this.classifyRoleCategory(title, department);
    const skills = this.extractSkills(`${title} ${plainText}`);
    const batchInfo = this.extractBatchEligibility(title, plainText);
    const expInfo = this.extractExperienceRequirement(title, plainText);
    const compInfo = this.extractCompensation(
      job.compensation?.compensationTierSummary || plainText
    );

    const originalListingUrl = job.jobUrl || `https://jobs.ashbyhq.com/${this.boardSlug}/${job.id}`;
    const actualApplicationUrl = job.applyUrl || `${originalListingUrl}/application`;
    let destinationDomain = 'jobs.ashbyhq.com';
    try {
      destinationDomain = new URL(originalListingUrl).hostname;
    } catch {}

    const employerPostedDate = job.publishedAt ? String(job.publishedAt).split('T')[0] : null;

    return {
      id: `ashby_${this.boardSlug}_${job.id}`,
      sourceJobId: String(job.id),
      source: `Ashby (${this.company})`,
      sourceType: 'ashby',
      company: this.company,
      companyType: this.companyType,
      companyLogo: this.companyLogo,
      title: title || 'Untitled Role',
      opportunityType,
      employmentType: commitment === 'PartTime' ? 'Part-time' : (opportunityType === 'internship' ? 'Internship' : 'Full-time'),
      seniorityLevel,
      roleCategory,
      department: department || null,
      location: locationName || 'Location not specified',
      workMode,
      experience: expInfo.experience,
      experienceMinYears: expInfo.experienceMinYears,
      graduationBatchEligibility: batchInfo.graduationBatchEligibility,
      batch: batchInfo.batch,
      compensation: compInfo.compensation,
      salaryMin: compInfo.salaryMin,
      salaryMax: compInfo.salaryMax,
      salaryCurrency: compInfo.salaryCurrency,
      stipendMin: compInfo.stipendMin,
      stipendMax: compInfo.stipendMax,
      description: plainText ? plainText.slice(0, 2000) : null,
      skills,
      originalListingUrl,
      actualApplicationUrl,
      destinationDomain,
      postedDate: employerPostedDate,
      deadline: null,
      verificationStatus: 'PENDING_VERIFICATION',
      sourceAvailable: isLive,
      lastVerified: null,
      isSaved: false,
      isLiveSource: isLive
    };
  }
}
