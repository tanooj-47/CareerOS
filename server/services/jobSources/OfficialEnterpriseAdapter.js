import { BaseJobSourceAdapter } from './BaseJobSourceAdapter.js';

export class OfficialEnterpriseAdapter extends BaseJobSourceAdapter {
  constructor(sourceConfig) {
    super(sourceConfig);
    this.opportunitiesList = sourceConfig.config?.opportunities || [];
  }

  async fetchJobs() {
    this.lastSync = new Date().toISOString();
    this.syncCount = this.opportunitiesList.length;
    this.lastError = null;
    this.isLive = true;

    return this.opportunitiesList.map(opp => {
      const skills = Array.isArray(opp.skills) ? opp.skills : this.extractSkills(`${opp.title} ${opp.description || ''}`);
      const opportunityType = opp.opportunityType || this.classifyType(opp.title);
      const roleCategory = opp.roleCategory || this.classifyRoleCategory(opp.title);
      const seniorityLevel = opp.seniorityLevel || this.classifySeniorityLevel(opp.title, opp.description || '', opportunityType);
      const workMode = opp.workMode || this.classifyWorkMode(opp.location || '', opp.description || '');

      // Never invent compensation, batch, or posted dates when omitted
      let compensation = opp.compensation || null;
      if (!compensation) {
        if (opp.salaryMin && opp.salaryMax) {
          compensation = `${opp.salaryMin} - ${opp.salaryMax} ${opp.salaryCurrency || 'LPA'}`;
        } else if (opp.stipendMin && opp.stipendMax) {
          compensation = `₹${opp.stipendMin.toLocaleString()} - ₹${opp.stipendMax.toLocaleString()} / mo`;
        }
      }

      const batches = Array.isArray(opp.graduationBatchEligibility) ? opp.graduationBatchEligibility : [];

      return {
        id: opp.id,
        sourceJobId: opp.sourceJobId || opp.id,
        source: opp.source || this.name || `Official Portal (${this.company})`,
        sourceType: "official_portal",
        company: this.company,
        companyLogo: this.companyLogo,
        title: opp.title,
        opportunityType,
        seniorityLevel,
        roleCategory,
        location: opp.location || "Location not specified",
        workMode,
        experience: opp.experience || null,
        experienceMinYears: opp.experienceMinYears ?? null,
        graduationBatchEligibility: batches,
        batch: batches.length > 0 ? batches.join(' / ') : null,
        ppoAvailable: Boolean(opp.ppoAvailable),
        duration: opp.duration || null,
        season: opp.season || null,
        compensation,
        salaryMin: opp.salaryMin ?? null,
        salaryMax: opp.salaryMax ?? null,
        salaryCurrency: opp.salaryCurrency ?? null,
        stipendMin: opp.stipendMin ?? null,
        stipendMax: opp.stipendMax ?? null,
        description: opp.description || null,
        responsibilities: opp.responsibilities || [],
        requirements: opp.requirements || [],
        skills,
        originalListingUrl: opp.originalListingUrl,
        actualApplicationUrl: opp.actualApplicationUrl,
        destinationDomain: opp.destinationDomain || (() => {
          try { return new URL(opp.actualApplicationUrl).hostname; } catch (e) { return 'company.com'; }
        })(),
        postedDate: opp.postedDate || null, // Do NOT fabricate today's date if employer date unavailable
        deadline: opp.deadline || null,
        verificationStatus: opp.verificationStatus || "PENDING_VERIFICATION",
        lastVerified: opp.lastVerified || null,
        isSaved: Boolean(opp.isSaved)
      };
    });
  }
}
