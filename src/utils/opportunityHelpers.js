// Shared formatting, filtering, and multi-factor priority sorting helpers for opportunities

export function formatCompensation(item) {
  if (!item) return 'Not disclosed';
  if (item.compensation) return item.compensation;
  if (item.opportunityType === 'job' && item.salaryMax) {
    return `${item.salaryMin} - ${item.salaryMax} ${item.salaryCurrency || 'LPA'}`;
  }
  if (item.stipendMax) {
    return `₹${item.stipendMin?.toLocaleString()} - ₹${item.stipendMax?.toLocaleString()} / mo`;
  }
  return 'Not disclosed';
}

export function formatExperience(item) {
  return item?.experience || 'Experience requirement not specified';
}

export function formatBatch(item) {
  if (Array.isArray(item?.graduationBatchEligibility) && item.graduationBatchEligibility.length > 0) {
    return item.graduationBatchEligibility.join(' / ');
  }
  if (item?.batch) return item.batch;
  return 'Batch requirement not specified';
}

export function formatDeadline(item) {
  if (item?.deadlineMetadata?.deadlineDisplayIST) return item.deadlineMetadata.deadlineDisplayIST;
  return item?.deadline || 'Deadline not specified';
}

export function getDeadlineBadgeInfo(item) {
  const dm = item?.deadlineMetadata;
  if (dm && dm.hasDeadline) {
    return {
      hasDeadline: true,
      isExpired: Boolean(dm.isExpired),
      isClosingSoon: Boolean(dm.isClosingSoon),
      urgencyTier: dm.urgencyTier,
      urgencyLabel: dm.urgencyLabel,
      displayIST: dm.deadlineDisplayIST,
      daysRemaining: dm.daysRemaining,
      isEstimated: dm.deadlineStatus === 'ESTIMATED'
    };
  }
  if (!item?.deadline || String(item.deadline).toLowerCase().includes('not specified')) {
    return {
      hasDeadline: false,
      isExpired: false,
      isClosingSoon: false,
      urgencyTier: 'NO_DEADLINE',
      urgencyLabel: 'No deadline published',
      displayIST: 'Deadline not specified',
      daysRemaining: null,
      isEstimated: false
    };
  }
  const str = String(item.deadline).trim();
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(str) ? new Date(`${str}T23:59:59+05:30`) : new Date(str);
  if (Number.isNaN(parsed.getTime())) {
    return {
      hasDeadline: false,
      isExpired: false,
      isClosingSoon: false,
      urgencyTier: 'NO_DEADLINE',
      urgencyLabel: 'No deadline published',
      displayIST: str,
      daysRemaining: null,
      isEstimated: false
    };
  }
  const diffMs = parsed.getTime() - Date.now();
  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  const istStr = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: 'short', day: 'numeric'
  }).format(parsed);
  if (diffMs < 0) {
    return { hasDeadline: true, isExpired: true, isClosingSoon: false, urgencyTier: 'EXPIRED', urgencyLabel: 'Deadline passed', displayIST: istStr, daysRemaining: days, isEstimated: false };
  }
  const label = days <= 0 ? 'Closing today' : days === 1 ? 'Closes tomorrow' : days <= 7 ? `Closes in ${days} days` : `Closing soon (${days}d)`;
  return { hasDeadline: true, isExpired: false, isClosingSoon: days <= 14, urgencyTier: days <= 0 ? 'CLOSING_TODAY' : days === 1 ? 'CLOSES_TOMORROW' : days <= 3 ? 'CLOSES_IN_3_DAYS' : days <= 7 ? 'CLOSES_IN_7_DAYS' : 'CLOSING_SOON', urgencyLabel: label, displayIST: istStr, daysRemaining: days, isEstimated: false };
}

export function getVerifiedApplicationTarget(item) {
  if (!item) return { isDisabled: true, targetUrl: null, fallbackUrl: null, isFallbackOnly: false, label: 'Unavailable', reason: 'Missing opportunity' };
  const status = item.verificationStatus || 'UNKNOWN';
  const dm = getDeadlineBadgeInfo(item);
  if (status === 'BROKEN_LINK' || status === 'VERIFIED_CLOSED' || status === 'EXPIRED' || dm.isExpired) {
    return {
      isDisabled: true,
      targetUrl: null,
      fallbackUrl: null,
      isFallbackOnly: false,
      label: dm.isExpired || status === 'EXPIRED' ? 'Expired' : status === 'VERIFIED_CLOSED' ? 'Closed' : 'Broken Link',
      reason: 'Application window closed or destination broken.'
    };
  }
  const isSafe = (u) => {
    try { const p = new URL(u); return p.protocol === 'http:' || p.protocol === 'https:'; } catch { return false; }
  };
  const direct = isSafe(item.actualApplicationUrl) ? item.actualApplicationUrl : null;
  const fallback = isSafe(item.originalListingUrl) ? item.originalListingUrl : null;

  if (status === 'VERIFIED_ACTIVE' && direct) {
    return { isDisabled: false, targetUrl: direct, fallbackUrl: fallback, isFallbackOnly: false, label: 'Apply Now', reason: 'Verified employer application link' };
  }
  if (direct && status !== 'REDIRECTED_TO_GENERIC_PAGE') {
    return { isDisabled: false, targetUrl: direct, fallbackUrl: fallback, isFallbackOnly: false, label: 'Apply Now', reason: status === 'UNKNOWN' ? 'Application link unverified — opens employer link' : 'Direct employer link' };
  }
  if (fallback) {
    return { isDisabled: false, targetUrl: fallback, fallbackUrl: fallback, isFallbackOnly: true, label: 'View Posting', reason: 'Application link could not be verified — opening original posting' };
  }
  return { isDisabled: true, targetUrl: null, fallbackUrl: null, isFallbackOnly: false, label: 'Unverified', reason: 'Application link could not be verified' };
}

export function formatPostedDate(item) {
  return item?.postedDate || 'Not disclosed';
}

export function formatLastVerified(item) {
  if (!item?.lastVerified) return 'Destination not verified';
  try {
    return new Date(item.lastVerified).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (e) {
    return 'Destination not verified';
  }
}

export function getDestinationDomain(item) {
  if (item?.destinationDomain) return item.destinationDomain;
  const raw = item?.actualApplicationUrl || item?.originalListingUrl;
  if (!raw) return 'Destination not verified';
  try {
    return new URL(raw).hostname;
  } catch (e) {
    return 'Destination not verified';
  }
}

const ROLE_SEARCH_EXPANSIONS = {
  'software intern': ['software intern', 'sde intern', 'software development intern', 'software engineer intern', 'backend engineering intern', 'backend developer intern', 'frontend developer intern', 'full stack intern', 'application developer intern', 'student developer'],
  'sde intern': ['sde intern', 'software development intern', 'software engineer intern', 'software intern', 'backend intern', 'full stack intern'],
  'fresher software engineer': ['fresher', 'associate software engineer', 'software engineer i', 'software engineer 1', 'graduate software engineer', 'graduate engineer trainee', 'trainee engineer', 'entry-level', 'new grad', 'junior software developer'],
  'fresher': ['fresher', 'entry-level', 'graduate engineer trainee', 'associate software engineer', 'software engineer i', 'junior', 'new grad', 'campus hire']
};

export function expandRoleSearchQueries(rawQuery = '') {
  const q = String(rawQuery || '').toLowerCase().trim();
  if (!q) return [];
  const terms = new Set([q]);
  for (const [phrase, variants] of Object.entries(ROLE_SEARCH_EXPANSIONS)) {
    if (q.includes(phrase) || phrase.includes(q)) {
      variants.forEach(v => terms.add(v));
    }
  }
  return Array.from(terms);
}

export function filterAndSortOpportunities(items = [], filters = {}) {
  const {
    searchTerm = '',
    skillsFilter = '',
    employmentTypeFilter = 'All',
    roleFilter = 'All',
    companyFilter = 'All',
    companySizeFilter = 'All',
    industryFilter = 'All',
    quickSection = 'All',
    locationFilter = '',
    workModeFilter = 'All',
    seniorityFilter = 'All',
    eligibilityFilter = 'All',
    minCompatibility = 0,
    batchFilter = 'All',
    verificationFilter = 'All',
    sourceFilter = 'All',
    dateFilter = 'All',
    seasonFilter = 'All',
    ppoOnly = false,
    minSalary = 0,
    minStipend = 0,
    savedOnly = false,
    hideIneligible = false,
    sortBy = 'recommended_priority'
  } = filters;

  const now = Date.now();
  const searchVariants = expandRoleSearchQueries(searchTerm);
  const requestedSkills = String(skillsFilter || '')
    .split(',')
    .map(s => s.trim().toLowerCase())
    .filter(Boolean);

  return items
    .filter(item => {
      if (searchVariants.length > 0) {
        const haystack = item._searchHaystack || `${item.title || ''} ${item.company || ''} ${item.location || ''} ${(item.skills || []).join(' ')} ${item.descriptionSnippet || item.description || ''}`.toLowerCase();
        const hit = searchVariants.some(v => haystack.includes(v));
        if (!hit) return false;
      }

      if (quickSection && quickSection !== 'All') {
        if (quickSection === 'latest_internships' && item.opportunityType !== 'internship') return false;
        if (quickSection === 'startups_hiring' && item.companySizeCategory !== 'Early-stage startup') return false;
        if (quickSection === 'small_companies_hiring' && !['Early-stage startup', 'Small company'].includes(item.companySizeCategory)) return false;
        if (quickSection === 'fresher_opportunities' && !['Entry-level', 'Graduate trainee'].includes(item.seniorityLevel)) return false;
        if (quickSection === 'batch_2027' && !(item.graduationBatchEligibility || []).includes('2027')) return false;
        if (quickSection === 'remote_internships' && !(item.opportunityType === 'internship' && (item.isRemote || item.workMode === 'Remote'))) return false;
        if (quickSection === 'aiml_internships' && !(item.opportunityType === 'internship' && (item.roleCategory === 'AI/ML' || /\b(ai|ml|machine learning|data science)\b/i.test(item.title || '')))) return false;
        if (quickSection === 'backend_fullstack_internships' && !(item.opportunityType === 'internship' && ['Backend', 'Fullstack', 'Software Engineering'].includes(item.roleCategory))) return false;
        if (quickSection === 'lesser_known_companies' && ['Large company', 'Enterprise'].includes(item.companySizeCategory)) return false;
      }

      if (companySizeFilter !== 'All' && (item.companySizeCategory || 'Unknown size') !== companySizeFilter) return false;
      if (industryFilter !== 'All' && !(item.industry || '').toLowerCase().includes(industryFilter.toLowerCase())) return false;

      if (requestedSkills.length > 0) {
        const oppSkills = (item.skills || []).map(s => s.toLowerCase());
        const fallback = `${item.title || ''} ${item.description || ''}`.toLowerCase();
        const matchesSkill = requestedSkills.some(req => oppSkills.some(s => s.includes(req)) || fallback.includes(req));
        if (!matchesSkill) return false;
      }

      if (employmentTypeFilter && employmentTypeFilter !== 'All') {
        const empType = (item.employmentType || (item.opportunityType === 'internship' ? 'Internship' : 'Full-time')).toLowerCase();
        if (empType !== employmentTypeFilter.toLowerCase()) return false;
      }

      if (roleFilter !== 'All' && (item.roleCategory || '').toLowerCase() !== roleFilter.toLowerCase()) return false;
      if (companyFilter !== 'All' && (item.company || '').toLowerCase() !== companyFilter.toLowerCase()) return false;
      if (locationFilter && locationFilter !== 'All') {
        if (!(item.location || '').toLowerCase().includes(locationFilter.toLowerCase())) return false;
      }
      if (workModeFilter !== 'All' && (item.workMode || '').toLowerCase() !== workModeFilter.toLowerCase()) return false;

      if (seniorityFilter === 'Actionable Entry/Intern') {
        if (!['Internship', 'Graduate trainee', 'Entry-level'].includes(item.seniorityLevel) && item.opportunityType !== 'internship') {
          return false;
        }
      } else if (seniorityFilter !== 'All' && (item.seniorityLevel || '').toLowerCase() !== seniorityFilter.toLowerCase()) {
        return false;
      }

      if (eligibilityFilter !== 'All' && (item.eligibilityStatus || 'UNKNOWN') !== eligibilityFilter) return false;
      if (hideIneligible && item.eligibilityStatus === 'INELIGIBLE') return false;
      if (minCompatibility > 0 && (item.compatibilityScore ?? item.matchScore ?? 0) < minCompatibility) return false;

      if (batchFilter !== 'All') {
        const allowed = item.graduationBatchEligibility || [];
        if (batchFilter === 'Unspecified') {
          if (allowed.length > 0 || item.batch) return false;
        } else if (allowed.length > 0) {
          if (!allowed.includes(batchFilter)) return false;
        } else if (!item.batch || !item.batch.includes(batchFilter)) {
          return false;
        }
      }

      if (verificationFilter !== 'All' && item.verificationStatus !== verificationFilter) return false;
      if (sourceFilter !== 'All' && !(item.source || '').toLowerCase().includes(sourceFilter.toLowerCase())) return false;

      if (seasonFilter !== 'All' && (!item.season || !item.season.toLowerCase().includes(seasonFilter.toLowerCase()))) return false;
      if (ppoOnly && !item.ppoAvailable) return false;

      if (minSalary > 0 && (item.salaryMax || 0) < minSalary) return false;
      if (minStipend > 0 && (item.stipendMax || 0) < minStipend) return false;

      if (dateFilter === 'posted_7d') {
        if (!item.postedDate || (now - new Date(item.postedDate).getTime()) > 7 * 86400000) return false;
      } else if (dateFilter === 'posted_30d') {
        if (!item.postedDate || (now - new Date(item.postedDate).getTime()) > 30 * 86400000) return false;
      } else if (dateFilter === 'deadline_30d') {
        if (!item.deadline) return false;
        const t = new Date(item.deadline).getTime();
        if (t < (now - 86400000) || t > (now + 30 * 86400000)) return false;
      }

      if (savedOnly && !item.isSaved) return false;
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'compatibility_desc' || sortBy === 'best_match') {
        return (b.compatibilityScore ?? b.matchScore ?? 0) - (a.compatibilityScore ?? a.matchScore ?? 0);
      }
      if (sortBy === 'newest') {
        return new Date(b.postedDate || 0) - new Date(a.postedDate || 0);
      }
      if (sortBy === 'deadline_asc') {
        if (!a.deadline && !b.deadline) return 0;
        if (!a.deadline) return 1;
        if (!b.deadline) return -1;
        return new Date(a.deadline) - new Date(b.deadline);
      }
      if (sortBy === 'salary_desc') return (b.salaryMax || 0) - (a.salaryMax || 0);
      if (sortBy === 'salary_asc') return (a.salaryMin || 0) - (b.salaryMin || 0);
      if (sortBy === 'stipend_desc') return (b.stipendMax || 0) - (a.stipendMax || 0);
      if (sortBy === 'stipend_asc') return (a.stipendMin || 0) - (b.stipendMin || 0);

      // Default: Recommended Priority (Verified Active -> Eligible -> Compatibility -> Recency -> Deadline)
      return (b.priorityRank || 0) - (a.priorityRank || 0);
    });
}
