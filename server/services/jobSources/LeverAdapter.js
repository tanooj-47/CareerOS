import { BaseJobSourceAdapter } from './BaseJobSourceAdapter.js';

export class LeverAdapter extends BaseJobSourceAdapter {
  constructor(sourceConfig) {
    super(sourceConfig);
    this.companySlug = sourceConfig.config?.companySlug || sourceConfig.company.toLowerCase().replace(/\s+/g, '');
  }

  async fetchJobs() {
    const region = this.config?.region === 'eu' ? 'eu' : 'global';
    const urls = region === 'eu'
      ? [`https://api.eu.lever.co/v0/postings/${this.companySlug}?mode=json`]
      : [
          `https://api.lever.co/v0/postings/${this.companySlug}?mode=json`,
          `https://api.eu.lever.co/v0/postings/${this.companySlug}?mode=json`
        ];
    let rawJobs = [];
    let isLive = false;
    this.lastError = null;

    try {
      let lastStatus = null;
      for (const url of urls) {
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
          rawJobs = await res.json();
          isLive = true;
          break;
        }
        lastStatus = res.status;
        if (res.status !== 404) {
          throw new Error(`Lever API responded with HTTP ${res.status}`);
        }
      }
      if (!isLive) {
        throw new Error(`Lever API responded with HTTP ${lastStatus || 404}`);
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
    const title = (job.text || "").trim();
    const categories = job.categories || {};
    const locationName = categories.location || null;
    const commitment = categories.commitment || "";
    const department = [categories.department, categories.team].filter(Boolean).join(' / ');

    // Combine descriptionPlain + structured requirement lists from Lever payload
    const listText = (job.lists || [])
      .map(l => `${l.text || ''}: ${(l.content || '').replace(/<[^>]*>?/gm, ' ')}`)
      .join('\n');
    const additionalText = (job.additionalPlain || "").trim();
    const plainText = [job.descriptionPlain || "", listText, additionalText]
      .filter(Boolean)
      .join('\n')
      .replace(/\s+/g, ' ')
      .trim();

    const opportunityType = this.classifyType(title, commitment);
    const seniorityLevel = this.classifySeniorityLevel(title, plainText, opportunityType);
    const workMode = job.workplaceType
      ? (job.workplaceType.toLowerCase() === 'remote' ? 'Remote' : job.workplaceType.toLowerCase() === 'hybrid' ? 'Hybrid' : job.workplaceType.toLowerCase() === 'onsite' ? 'Onsite' : this.classifyWorkMode(locationName || "", plainText))
      : this.classifyWorkMode(locationName || "", plainText);

    const roleCategory = this.classifyRoleCategory(title, department);
    const skills = this.extractSkills(`${title} ${plainText}`);
    const batchInfo = this.extractBatchEligibility(title, plainText);
    const expInfo = this.extractExperienceRequirement(title, plainText);

    // Check structured Lever salaryRange first, then disclosed text
    let compInfo = this.extractCompensation(plainText);
    if (!compInfo.compensation && job.salaryRange && (job.salaryRange.min || job.salaryRange.max)) {
      const curr = job.salaryRange.currency || '';
      const min = job.salaryRange.min;
      const max = job.salaryRange.max;
      compInfo = {
        compensation: min && max ? `${curr} ${min.toLocaleString()} - ${max.toLocaleString()}` : `${curr} ${(min || max).toLocaleString()}`,
        salaryMin: null,
        salaryMax: null,
        salaryCurrency: curr || null,
        stipendMin: null,
        stipendMax: null
      };
    }

    const originalListingUrl = job.hostedUrl || `https://jobs.lever.co/${this.companySlug}/${job.id}`;
    const actualApplicationUrl = job.applyUrl || `${originalListingUrl}/apply`;
    let destinationDomain = "jobs.lever.co";
    try {
      destinationDomain = new URL(originalListingUrl).hostname;
    } catch (e) {
      destinationDomain = "jobs.lever.co";
    }

    // Parse employer posting date accurately from createdAt epoch
    const employerPostedDate = job.createdAt ? new Date(job.createdAt).toISOString().split('T')[0] : null;

    return {
      id: `lever_${this.companySlug}_${job.id}`,
      sourceJobId: String(job.id),
      source: `Lever (${this.company})`,
      sourceType: "lever",
      company: this.company,
      companyLogo: this.companyLogo,
      title: title || "Untitled Role",
      opportunityType,
      seniorityLevel,
      roleCategory,
      department: department || null,
      location: locationName || "Location not specified",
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
      verificationStatus: "PENDING_VERIFICATION",
      sourceAvailable: isLive,
      lastVerified: null,
      isSaved: false,
      isLiveSource: isLive
    };
  }
}
