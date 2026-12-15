import { BaseJobSourceAdapter } from './BaseJobSourceAdapter.js';

export class GreenhouseAdapter extends BaseJobSourceAdapter {
  constructor(sourceConfig) {
    super(sourceConfig);
    this.boardToken = sourceConfig.config?.boardToken || sourceConfig.company.toLowerCase().replace(/\s+/g, '');
  }

  async fetchJobs(options = {}) {
    const includeContent = options.includeContent !== false;
    const contentUrl = `https://boards-api.greenhouse.io/v1/boards/${this.boardToken}/jobs?content=true`;
    const lightUrl = `https://boards-api.greenhouse.io/v1/boards/${this.boardToken}/jobs`;

    let rawJobs = [];
    let isLive = false;
    this.lastError = null;

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 9000);

      const res = await fetch(includeContent ? contentUrl : lightUrl, {
        headers: {
          'User-Agent': 'Orbit-Career-Discovery/2.0 (Mozilla/5.0)',
          'Accept': 'application/json'
        },
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        rawJobs = data.jobs || [];
        isLive = true;
      } else {
        throw new Error(`Greenhouse API responded with HTTP ${res.status}`);
      }
    } catch (err) {
      // If full-content request timed out on a massive board, retry lightweight endpoint before failing
      if (includeContent && (err.name === 'AbortError' || String(err.message).includes('aborted'))) {
        try {
          const fallbackRes = await fetch(lightUrl, {
            headers: {
              'User-Agent': 'Orbit-Career-Discovery/2.0 (Mozilla/5.0)',
              'Accept': 'application/json'
            }
          });
          if (fallbackRes.ok) {
            const data = await fallbackRes.json();
            rawJobs = data.jobs || [];
            isLive = true;
            this.lastError = null;
          } else {
            throw new Error(`Greenhouse API responded with HTTP ${fallbackRes.status}`);
          }
        } catch (retryErr) {
          this.lastError = retryErr.message;
          rawJobs = [];
        }
      } else {
        this.lastError = err.message;
        rawJobs = [];
      }
    }

    this.lastSync = new Date().toISOString();
    this.syncCount = rawJobs.length;
    this.isLive = isLive;

    return rawJobs.map(job => this.normalizeJob(job, isLive));
  }

  normalizeJob(job, isLive = false) {
    const title = (job.title || "").trim();
    // Decode HTML entities cleanly and strip tags
    const rawHtml = job.content || "";
    const decodedText = rawHtml
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"')
      .replace(/<[^>]*>?/gm, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const deptMeta = (job.metadata || [])
      .map(m => `${m.name || ''}: ${Array.isArray(m.value) ? m.value.join(', ') : (m.value || '')}`)
      .join(' | ');

    const locationName = job.location?.name || null;
    const workMode = this.classifyWorkMode(locationName || "", `${decodedText} ${deptMeta}`);
    const opportunityType = this.classifyType(title);
    const seniorityLevel = this.classifySeniorityLevel(title, decodedText, opportunityType);
    const roleCategory = this.classifyRoleCategory(title, deptMeta);

    const skills = this.extractSkills(`${title} ${decodedText}`);
    const batchInfo = this.extractBatchEligibility(title, decodedText);
    const expInfo = this.extractExperienceRequirement(title, decodedText);
    const compInfo = this.extractCompensation(decodedText);

    const originalListingUrl = job.absolute_url || `https://boards.greenhouse.io/${this.boardToken}/jobs/${job.id}`;
    let destinationDomain = "boards.greenhouse.io";
    try {
      destinationDomain = new URL(originalListingUrl).hostname;
    } catch (e) {
      destinationDomain = "boards.greenhouse.io";
    }

    const actualApplicationUrl = originalListingUrl.includes('#app') ? originalListingUrl : `${originalListingUrl}#app`;

    // Strictly distinguish employer posting date vs Orbit discovery time
    const employerPostedDate = job.first_published
      ? job.first_published.split('T')[0]
      : (job.updated_at ? job.updated_at.split('T')[0] : null);

    return {
      id: `gh_${this.boardToken}_${job.id}`,
      sourceJobId: String(job.id),
      source: `Greenhouse (${this.company})`,
      sourceType: "greenhouse",
      company: this.company,
      companyLogo: this.companyLogo,
      title: title || "Untitled Role",
      opportunityType,
      seniorityLevel,
      roleCategory,
      department: deptMeta || null,
      location: locationName || "Location not specified",
      workMode,
      experience: expInfo.experience, // null when undisclosed
      experienceMinYears: expInfo.experienceMinYears,
      graduationBatchEligibility: batchInfo.graduationBatchEligibility, // [] when undisclosed
      batch: batchInfo.batch, // null when undisclosed
      compensation: compInfo.compensation, // null when undisclosed
      salaryMin: compInfo.salaryMin,
      salaryMax: compInfo.salaryMax,
      salaryCurrency: compInfo.salaryCurrency,
      stipendMin: compInfo.stipendMin,
      stipendMax: compInfo.stipendMax,
      description: decodedText ? decodedText.slice(0, 2000) : null,
      skills, // [] when none explicitly found
      originalListingUrl,
      actualApplicationUrl,
      destinationDomain,
      postedDate: employerPostedDate,
      deadline: job.application_deadline ? job.application_deadline.split('T')[0] : null,
      verificationStatus: "PENDING_VERIFICATION",
      sourceAvailable: isLive,
      lastVerified: null,
      isSaved: false,
      isLiveSource: isLive
    };
  }
}
