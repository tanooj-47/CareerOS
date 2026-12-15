import { BaseJobSourceAdapter } from './BaseJobSourceAdapter.js';

export class SmartRecruitersAdapter extends BaseJobSourceAdapter {
  constructor(sourceConfig) {
    super(sourceConfig);
    this.companyIdentifier = sourceConfig.config?.companyIdentifier || sourceConfig.company.replace(/\s+/g, '');
    this.limit = Number(sourceConfig.config?.limit || 40);
    this.companyType = sourceConfig.companyType || 'Enterprise / Consulting / Global Tech';
  }

  async fetchJobs() {
    const url = `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(this.companyIdentifier)}/postings?limit=${this.limit}`;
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
        rawJobs = Array.isArray(data.content) ? data.content : [];
        isLive = true;
      } else {
        throw new Error(`SmartRecruiters API responded with HTTP ${res.status}`);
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
    const title = (job.name || '').trim();
    const deptLabel = [job.department?.label, job.function?.label, job.industry?.label].filter(Boolean).join(' / ');
    const expLabel = job.experienceLevel?.label || '';
    const employmentRaw = job.typeOfEmployment?.label || '';
    const locObj = job.location || {};
    const locationName = locObj.fullLocation || [locObj.city, locObj.region, locObj.country?.toUpperCase()].filter(Boolean).join(', ') || null;

    const opportunityType = this.classifyType(title, `${employmentRaw} ${expLabel}`);
    const syntheticBody = `${title} ${deptLabel} ${expLabel} ${employmentRaw}`.trim();
    const seniorityLevel = this.classifySeniorityLevel(title, syntheticBody, opportunityType);
    const workMode = locObj.remote
      ? 'Remote'
      : locObj.hybrid
        ? 'Hybrid'
        : this.classifyWorkMode(locationName || '', syntheticBody);

    const roleCategory = this.classifyRoleCategory(title, deptLabel);
    const skills = this.extractSkills(`${title} ${deptLabel}`);
    const batchInfo = this.extractBatchEligibility(title, syntheticBody);
    const expInfo = this.extractExperienceRequirement(title, expLabel || syntheticBody);

    const companyName = job.company?.name || this.company;
    const slug = job.company?.identifier || this.companyIdentifier;
    const originalListingUrl = `https://jobs.smartrecruiters.com/${slug}/${job.id}`;
    const employerPostedDate = job.releasedDate ? String(job.releasedDate).split('T')[0] : null;

    return {
      id: `sr_${this.companyIdentifier}_${job.id}`,
      sourceJobId: String(job.id),
      source: `SmartRecruiters (${companyName})`,
      sourceType: 'smartrecruiters',
      company: companyName,
      companyType: this.companyType,
      companyLogo: this.companyLogo,
      title: title || 'Untitled Role',
      opportunityType,
      employmentType: /part/i.test(employmentRaw) ? 'Part-time' : (opportunityType === 'internship' ? 'Internship' : 'Full-time'),
      seniorityLevel,
      roleCategory,
      department: deptLabel || null,
      location: locationName || 'Location not specified',
      workMode,
      experience: expInfo.experience || (expLabel || null),
      experienceMinYears: expInfo.experienceMinYears,
      graduationBatchEligibility: batchInfo.graduationBatchEligibility,
      batch: batchInfo.batch,
      compensation: null,
      salaryMin: null,
      salaryMax: null,
      salaryCurrency: null,
      stipendMin: null,
      stipendMax: null,
      description: deptLabel ? `Department/Function: ${deptLabel}. Employment: ${employmentRaw || 'Not specified'}. Experience Level: ${expLabel || 'Not specified'}.` : null,
      skills,
      originalListingUrl,
      actualApplicationUrl: originalListingUrl,
      destinationDomain: 'jobs.smartrecruiters.com',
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
