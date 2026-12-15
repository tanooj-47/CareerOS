import { BaseJobSourceAdapter } from './BaseJobSourceAdapter.js';

export class PublicFeedAdapter extends BaseJobSourceAdapter {
  constructor(sourceConfig) {
    super(sourceConfig);
    this.feedKind = sourceConfig.config?.feedKind || 'remotive'; // 'remotive' | 'arbeitnow'
    this.feedUrl = sourceConfig.config?.feedUrl;
    this.limit = Number(sourceConfig.config?.limit || 50);
  }

  async fetchJobs() {
    const urls = this.feedUrl
      ? [this.feedUrl]
      : this.feedKind === 'arbeitnow'
        ? [
            'https://www.arbeitnow.com/api/job-board-api?page=1',
            'https://www.arbeitnow.com/api/job-board-api?page=2',
            'https://www.arbeitnow.com/api/job-board-api?page=3'
          ]
        : [
            `https://remotive.com/api/remote-jobs?category=software-dev&limit=${this.limit}`,
            `https://remotive.com/api/remote-jobs?category=data&limit=25`
          ];

    let rawJobs = [];
    let isLive = false;
    this.lastError = null;

    try {
      const seenIds = new Set();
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
          const data = await res.json();
          if (this.feedKind === 'arbeitnow') {
            const all = Array.isArray(data.data) ? data.data : [];
            const engPattern = /\b(software|developer|engineer|backend|frontend|fullstack|full-stack|devops|data|ai|ml|intern|student|qa|cloud|product|werkstudent|trainee|apprentice)\b/i;
            for (const item of all) {
              if (engPattern.test(`${item.title || ''} ${(item.tags || []).join(' ')}`) && !seenIds.has(item.slug)) {
                seenIds.add(item.slug);
                rawJobs.push(item);
              }
            }
          } else {
            for (const item of (Array.isArray(data.jobs) ? data.jobs : [])) {
              if (!seenIds.has(item.id)) {
                seenIds.add(item.id);
                rawJobs.push(item);
              }
            }
          }
          isLive = true;
        } else if (!isLive) {
          throw new Error(`${this.feedKind} feed responded with HTTP ${res.status}`);
        }
      }
      rawJobs = rawJobs.slice(0, this.feedKind === 'arbeitnow' ? Math.max(this.limit, 180) : Math.max(this.limit, 75));
    } catch (err) {
      this.lastError = err.message;
      rawJobs = [];
    }

    this.lastSync = new Date().toISOString();
    this.syncCount = rawJobs.length;
    this.isLive = isLive;

    return rawJobs.map(item => this.normalizeJob(item, isLive));
  }

  stripHtml(rawHtml = '') {
    return String(rawHtml)
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"')
      .replace(/<[^>]*>?/gm, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  normalizeJob(job, isLive = false) {
    if (this.feedKind === 'arbeitnow') {
      const title = (job.title || '').trim();
      const company = (job.company_name || 'Startup Employer').trim();
      const plainText = this.stripHtml(job.description || '');
      const tagsText = Array.isArray(job.tags) ? job.tags.join(' ') : '';
      const jobTypesText = Array.isArray(job.job_types) ? job.job_types.join(' ') : '';
      const opportunityType = this.classifyType(title, jobTypesText);
      const seniorityLevel = this.classifySeniorityLevel(title, plainText, opportunityType);
      const workMode = job.remote ? 'Remote' : this.classifyWorkMode(job.location || '', plainText);
      const roleCategory = this.classifyRoleCategory(title, tagsText);
      const skills = this.extractSkills(`${title} ${tagsText} ${plainText}`);
      const batchInfo = this.extractBatchEligibility(title, plainText);
      const expInfo = this.extractExperienceRequirement(title, plainText);
      const compInfo = this.extractCompensation(plainText);
      const originalListingUrl = job.url || '';
      let destinationDomain = 'www.arbeitnow.com';
      try { destinationDomain = new URL(originalListingUrl).hostname; } catch {}

      return {
        id: `abn_${job.slug}`,
        sourceJobId: String(job.slug),
        source: 'Arbeitnow Public Feed',
        sourceType: 'arbeitnow',
        company,
        companyType: 'Startup / SMB',
        companyLogo: this.companyLogo,
        title: title || 'Untitled Role',
        opportunityType,
        employmentType: /part/i.test(jobTypesText) ? 'Part-time' : (opportunityType === 'internship' ? 'Internship' : 'Full-time'),
        seniorityLevel,
        roleCategory,
        department: tagsText || null,
        location: job.location || (job.remote ? 'Remote' : 'Location not specified'),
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
        actualApplicationUrl: originalListingUrl,
        destinationDomain,
        postedDate: job.created_at ? new Date(Number(job.created_at) * 1000).toISOString().split('T')[0] : null,
        deadline: null,
        verificationStatus: 'PENDING_VERIFICATION',
        sourceAvailable: isLive,
        lastVerified: null,
        isSaved: false,
        isLiveSource: isLive
      };
    }

    // Remotive normalization
    const title = (job.title || '').trim();
    const company = (job.company_name || 'Remote Employer').trim();
    const plainText = this.stripHtml(job.description || '');
    const tagsText = Array.isArray(job.tags) ? job.tags.join(' ') : '';
    const jobTypeRaw = job.job_type || '';
    const opportunityType = this.classifyType(title, jobTypeRaw);
    const seniorityLevel = this.classifySeniorityLevel(title, plainText, opportunityType);
    const roleCategory = this.classifyRoleCategory(title, `${job.category || ''} ${tagsText}`);
    const skills = this.extractSkills(`${title} ${tagsText} ${plainText}`);
    const batchInfo = this.extractBatchEligibility(title, plainText);
    const expInfo = this.extractExperienceRequirement(title, plainText);
    const compInfo = this.extractCompensation(job.salary || plainText);
    const originalListingUrl = job.url || '';
    let destinationDomain = 'remotive.com';
    try { destinationDomain = new URL(originalListingUrl).hostname; } catch {}

    return {
      id: `remotive_${job.id}`,
      sourceJobId: String(job.id),
      source: 'Remotive Public API',
      sourceType: 'remotive',
      company,
      companyType: 'Remote Startup / Product',
      companyLogo: job.company_logo || this.companyLogo,
      title: title || 'Untitled Role',
      opportunityType,
      employmentType: /part/i.test(jobTypeRaw) ? 'Part-time' : (/contract/i.test(jobTypeRaw) ? 'Contract' : (opportunityType === 'internship' ? 'Internship' : 'Full-time')),
      seniorityLevel,
      roleCategory,
      department: job.category || null,
      location: job.candidate_required_location || 'Remote (Worldwide)',
      workMode: 'Remote',
      experience: expInfo.experience,
      experienceMinYears: expInfo.experienceMinYears,
      graduationBatchEligibility: batchInfo.graduationBatchEligibility,
      batch: batchInfo.batch,
      compensation: compInfo.compensation || (job.salary ? String(job.salary).trim() : null),
      salaryMin: compInfo.salaryMin,
      salaryMax: compInfo.salaryMax,
      salaryCurrency: compInfo.salaryCurrency,
      stipendMin: compInfo.stipendMin,
      stipendMax: compInfo.stipendMax,
      description: plainText ? plainText.slice(0, 2000) : null,
      skills,
      originalListingUrl,
      actualApplicationUrl: originalListingUrl,
      destinationDomain,
      postedDate: job.publication_date ? String(job.publication_date).split('T')[0] : null,
      deadline: null,
      verificationStatus: 'PENDING_VERIFICATION',
      sourceAvailable: isLive,
      lastVerified: null,
      isSaved: false,
      isLiveSource: isLive
    };
  }
}
