import React, { useState, useMemo, useEffect } from 'react';
import {
  Briefcase, Search, LayoutGrid, List, ShieldCheck, HelpCircle, XCircle,
  RefreshCw, Bookmark, ExternalLink, RotateCcw, SlidersHorizontal
} from 'lucide-react';
import OpportunityCard from '../components/OpportunityCard';
import QuickDiscoveryBar from '../components/QuickDiscoveryBar';
import ClosingSoonSection from '../components/ClosingSoonSection';
import {
  filterAndSortOpportunities,
  formatCompensation,
  formatExperience,
  formatPostedDate,
  getDestinationDomain
} from '../utils/opportunityHelpers';

export default function Jobs({
  jobs = [],
  onOpenItem,
  onToggleSave,
  onTrackApplication,
  onCreateTailoredResume,
  onApplyNow,
  onOpenApplyPrep,
  onSyncSources,
  onOpenSourceCoverage,
  isSyncing = false,
  lastSyncTime = null
}) {
  const [viewMode, setViewMode] = useState('grid');
  const [searchTerm, setSearchTerm] = useState('');
  const [skillsFilter, setSkillsFilter] = useState('');
  const [employmentTypeFilter, setEmploymentTypeFilter] = useState('All');
  const [roleFilter, setRoleFilter] = useState('All');
  const [companyFilter, setCompanyFilter] = useState('All');
  const [companySizeFilter, setCompanySizeFilter] = useState('All');
  const [quickSection, setQuickSection] = useState('All');
  const [locationFilter, setLocationFilter] = useState('');
  const [workModeFilter, setWorkModeFilter] = useState('All');
  const [seniorityFilter, setSeniorityFilter] = useState('All');
  const [eligibilityFilter, setEligibilityFilter] = useState('All');
  const [minCompatibility, setMinCompatibility] = useState(0);
  const [dateFilter, setDateFilter] = useState('All');
  const [batchFilter, setBatchFilter] = useState('All');
  const [verificationFilter, setVerificationFilter] = useState('All');
  const [sourceFilter, setSourceFilter] = useState('All');
  const [hideIneligible, setHideIneligible] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [sortBy, setSortBy] = useState('recommended_priority');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [visibleCount, setVisibleCount] = useState(48);
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [debouncedLocation, setDebouncedLocation] = useState('');
  const [debouncedSkills, setDebouncedSkills] = useState('');

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setDebouncedLocation(locationFilter);
      setDebouncedSkills(skillsFilter);
      setVisibleCount(48);
    }, 180);
    return () => clearTimeout(t);
  }, [searchTerm, locationFilter, skillsFilter]);

  const indexedJobs = useMemo(() => {
    return jobs.map(j => ({
      ...j,
      _searchHaystack: `${j.title || ''} ${j.company || ''} ${j.location || ''} ${(j.skills || []).join(' ')} ${j.descriptionSnippet || j.description || ''}`.toLowerCase()
    }));
  }, [jobs]);

  const companies = useMemo(() => {
    const uniq = Array.from(new Set(jobs.map(j => j.company).filter(Boolean))).sort((a, b) => a.localeCompare(b));
    return ['All', ...uniq];
  }, [jobs]);

  const roleCategories = useMemo(() => {
    const uniq = Array.from(new Set(jobs.map(j => j.roleCategory).filter(Boolean))).sort();
    return ['All', ...uniq];
  }, [jobs]);

  const filteredJobs = useMemo(() => {
    return filterAndSortOpportunities(indexedJobs, {
      searchTerm: debouncedSearch,
      skillsFilter: debouncedSkills,
      employmentTypeFilter,
      roleFilter,
      companyFilter,
      companySizeFilter,
      quickSection,
      locationFilter: debouncedLocation,
      workModeFilter,
      seniorityFilter,
      eligibilityFilter,
      minCompatibility: Number(minCompatibility) || 0,
      dateFilter,
      batchFilter,
      verificationFilter,
      sourceFilter,
      hideIneligible,
      savedOnly,
      sortBy
    });
  }, [
    indexedJobs, debouncedSearch, debouncedSkills, employmentTypeFilter, roleFilter, companyFilter, companySizeFilter, quickSection, debouncedLocation, workModeFilter,
    seniorityFilter, eligibilityFilter, minCompatibility, dateFilter, batchFilter,
    verificationFilter, sourceFilter, hideIneligible, savedOnly, sortBy
  ]);

  const summary = useMemo(() => ({
    eligible: jobs.filter(j => j.eligibilityStatus === 'ELIGIBLE').length,
    unknown: jobs.filter(j => !j.eligibilityStatus || j.eligibilityStatus === 'UNKNOWN').length,
    ineligible: jobs.filter(j => j.eligibilityStatus === 'INELIGIBLE').length,
    verifiedActive: jobs.filter(j => j.verificationStatus === 'VERIFIED_ACTIVE').length
  }), [jobs]);

  const displayedJobs = filteredJobs.slice(0, visibleCount);

  const resetFilters = () => {
    setSearchTerm('');
    setSkillsFilter('');
    setEmploymentTypeFilter('All');
    setRoleFilter('All');
    setCompanyFilter('All');
    setLocationFilter('');
    setWorkModeFilter('All');
    setSeniorityFilter('All');
    setEligibilityFilter('All');
    setMinCompatibility(0);
    setDateFilter('All');
    setBatchFilter('All');
    setVerificationFilter('All');
    setSourceFilter('All');
    setHideIneligible(false);
    setSavedOnly(false);
    setSortBy('recommended_priority');
    setVisibleCount(48);
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Closing Soon Section */}
      <ClosingSoonSection
        opportunities={jobs}
        onOpenItem={onOpenItem}
        onApplyNow={onApplyNow}
        onOpenApplyPrep={onOpenApplyPrep}
        onCreateTailoredResume={onCreateTailoredResume}
      />

      {/* Header Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-white flex items-center space-x-2">
              <Briefcase className="w-6 h-6 text-brand-emerald" />
              <span>Jobs Explorer</span>
            </h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-brand-emerald/10 text-brand-emerald border border-brand-emerald/20 font-medium">
              {filteredJobs.length} of {jobs.length} matched
            </span>
          </div>
          <p className="text-gray-400 text-xs mt-1">
            Prioritizes verified active, eligible roles matched to your BTech CSE 2027 profile without capping skill compatibility.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenSourceCoverage && (
            <button
              onClick={onOpenSourceCoverage}
              className="px-3 py-1.5 rounded-lg bg-[#161a26] hover:bg-[#1f2433] border border-[#23293a] text-xs font-semibold text-sky-300 transition-colors"
            >
              Source Coverage
            </button>
          )}
          <button
            onClick={() => onSyncSources && onSyncSources()}
            disabled={isSyncing}
            className="px-3 py-1.5 rounded-lg bg-[#161a26] hover:bg-[#1f2433] border border-[#23293a] text-xs font-semibold text-white flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-brand-emerald ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Syncing...' : 'Refresh Sources'}</span>
          </button>

          {lastSyncTime && (
            <span className="text-[11px] text-gray-500 font-mono hidden sm:inline">
              Synced: {new Date(lastSyncTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}

          <div className="flex items-center bg-[#111420] border border-[#1f2430] rounded-lg p-1">
            <button
              onClick={() => setViewMode('grid')}
              className={`px-2.5 py-1 rounded-md text-xs flex items-center gap-1.5 transition-all ${
                viewMode === 'grid' ? 'bg-brand-emerald/20 text-brand-emerald font-semibold' : 'text-gray-400 hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Grid</span>
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`px-2.5 py-1 rounded-md text-xs flex items-center gap-1.5 transition-all ${
                viewMode === 'table' ? 'bg-brand-emerald/20 text-brand-emerald font-semibold' : 'text-gray-400 hover:text-white'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Table</span>
            </button>
          </div>
        </div>
      </div>

      {/* Quick Eligibility & Verification Strip */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setEligibilityFilter(eligibilityFilter === 'ELIGIBLE' ? 'All' : 'ELIGIBLE')}
          className={`px-3 py-1 rounded-full text-xs border transition-colors ${
            eligibilityFilter === 'ELIGIBLE'
              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 font-semibold'
              : 'bg-[#111420] text-gray-300 border-[#1f2430] hover:border-[#2a3347]'
          }`}
        >
          Eligible ({summary.eligible})
        </button>
        <button
          onClick={() => setEligibilityFilter(eligibilityFilter === 'UNKNOWN' ? 'All' : 'UNKNOWN')}
          className={`px-3 py-1 rounded-full text-xs border transition-colors ${
            eligibilityFilter === 'UNKNOWN'
              ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 font-semibold'
              : 'bg-[#111420] text-gray-300 border-[#1f2430] hover:border-[#2a3347]'
          }`}
        >
          Unknown Eligibility ({summary.unknown})
        </button>
        <button
          onClick={() => setEligibilityFilter(eligibilityFilter === 'INELIGIBLE' ? 'All' : 'INELIGIBLE')}
          className={`px-3 py-1 rounded-full text-xs border transition-colors ${
            eligibilityFilter === 'INELIGIBLE'
              ? 'bg-red-500/20 text-red-300 border-red-500/40 font-semibold'
              : 'bg-[#111420] text-gray-400 border-[#1f2430] hover:border-[#2a3347]'
          }`}
        >
          Ineligible ({summary.ineligible})
        </button>
        <button
          onClick={() => setSeniorityFilter(seniorityFilter === 'Actionable Entry/Intern' ? 'All' : 'Actionable Entry/Intern')}
          className={`px-3 py-1 rounded-full text-xs border transition-colors ${
            seniorityFilter === 'Actionable Entry/Intern'
              ? 'bg-brand-emerald/20 text-brand-emerald border-brand-emerald/40 font-semibold'
              : 'bg-[#111420] text-gray-300 border-[#1f2430] hover:border-[#2a3347]'
          }`}
        >
          Entry / Graduate Only
        </button>
        <button
          onClick={() => setHideIneligible(!hideIneligible)}
          className={`px-3 py-1 rounded-full text-xs border transition-colors ${
            hideIneligible
              ? 'bg-sky-500/20 text-sky-300 border-sky-500/40 font-semibold'
              : 'bg-[#111420] text-gray-400 border-[#1f2430] hover:border-[#2a3347]'
          }`}
        >
          {hideIneligible ? '✓ Hiding Ineligible' : 'Hide Ineligible'}
        </button>
        <button
          onClick={() => setVerificationFilter(verificationFilter === 'VERIFIED_ACTIVE' ? 'All' : 'VERIFIED_ACTIVE')}
          className={`px-3 py-1 rounded-full text-xs border transition-colors ${
            verificationFilter === 'VERIFIED_ACTIVE'
              ? 'bg-brand-emerald/20 text-brand-emerald border-brand-emerald/40 font-semibold'
              : 'bg-[#111420] text-gray-400 border-[#1f2430] hover:border-[#2a3347]'
          }`}
        >
          Verified Active ({summary.verifiedActive})
        </button>
      </div>

      {/* Quick Discovery Sections & External Portals */}
      <QuickDiscoveryBar
        quickSection={quickSection}
        onSelectQuickSection={(s) => { setQuickSection(s); setVisibleCount(48); }}
        companySizeFilter={companySizeFilter}
        onSelectCompanySize={(sz) => { setCompanySizeFilter(sz); setVisibleCount(48); }}
      />

      {/* Primary Filter Bar */}
      <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-gray-500 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search role, company, skill, location..."
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setVisibleCount(48); }}
              className="w-full bg-[#161a26] border border-[#23293a] rounded-lg pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-brand-emerald"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => { setRoleFilter(e.target.value); setVisibleCount(48); }}
            className="bg-[#161a26] border border-[#23293a] rounded-lg px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-brand-emerald"
          >
            <option value="All">All Roles</option>
            {roleCategories.filter(r => r !== 'All').map(r => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>

          <select
            value={seniorityFilter}
            onChange={(e) => { setSeniorityFilter(e.target.value); setVisibleCount(48); }}
            className="bg-[#161a26] border border-[#23293a] rounded-lg px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-brand-emerald"
          >
            <option value="All">All Seniority</option>
            <option value="Actionable Entry/Intern">Entry / Graduate / Intern</option>
            <option value="Entry-level">Entry-level</option>
            <option value="Graduate trainee">Graduate trainee</option>
            <option value="Internship">Internship</option>
            <option value="Full-time">Full-time (Unspecified)</option>
            <option value="Experienced professional">Experienced professional</option>
            <option value="Senior-level">Senior-level</option>
          </select>

          <select
            value={eligibilityFilter}
            onChange={(e) => { setEligibilityFilter(e.target.value); setVisibleCount(48); }}
            className="bg-[#161a26] border border-[#23293a] rounded-lg px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-brand-emerald"
          >
            <option value="All">All Eligibility</option>
            <option value="ELIGIBLE">Eligible Only</option>
            <option value="UNKNOWN">Unknown Eligibility</option>
            <option value="INELIGIBLE">Ineligible</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="bg-[#161a26] border border-[#23293a] rounded-lg px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-brand-emerald"
          >
            <option value="recommended_priority">Sort: Priority Rank</option>
            <option value="compatibility_desc">Sort: Highest Compatibility</option>
            <option value="newest">Sort: Recently Posted</option>
            <option value="deadline_asc">Sort: Earliest Deadline</option>
            <option value="salary_desc">Sort: Disclosed Salary High-Low</option>
          </select>
        </div>

        {/* Toggle Advanced Filters Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#1f2430]/70">
          <button
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="text-xs text-gray-400 hover:text-white flex items-center gap-1.5 py-1"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-brand-emerald" />
            <span>{showAdvanced ? 'Hide Advanced Filters' : 'More Filters (Company, Location, Compatibility, Source, Date)'}</span>
          </button>

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-1.5 text-xs text-gray-300 cursor-pointer">
              <input
                type="checkbox"
                checked={savedOnly}
                onChange={(e) => setSavedOnly(e.target.checked)}
                className="rounded border-gray-600 bg-[#161a26] text-brand-emerald"
              />
              <span>Saved Only</span>
            </label>
            <button
              onClick={resetFilters}
              className="text-xs text-gray-400 hover:text-brand-emerald flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {showAdvanced && (
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3 pt-2">
            <select
              value={companyFilter}
              onChange={(e) => { setCompanyFilter(e.target.value); setVisibleCount(48); }}
              className="bg-[#161a26] border border-[#23293a] rounded-lg px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-brand-emerald"
            >
              <option value="All">All Companies ({companies.length - 1})</option>
              {companies.filter(c => c !== 'All').map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <input
              type="text"
              placeholder="Location (e.g. Bengaluru, India)..."
              value={locationFilter}
              onChange={(e) => { setLocationFilter(e.target.value); setVisibleCount(48); }}
              className="bg-[#161a26] border border-[#23293a] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-emerald"
            />

            <select
              value={workModeFilter}
              onChange={(e) => { setWorkModeFilter(e.target.value); setVisibleCount(48); }}
              className="bg-[#161a26] border border-[#23293a] rounded-lg px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-brand-emerald"
            >
              <option value="All">All Work Modes</option>
              <option value="Remote">Remote</option>
              <option value="Hybrid">Hybrid</option>
              <option value="Onsite">Onsite</option>
            </select>

            <select
              value={minCompatibility}
              onChange={(e) => { setMinCompatibility(Number(e.target.value)); setVisibleCount(48); }}
              className="bg-[#161a26] border border-[#23293a] rounded-lg px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-brand-emerald"
            >
              <option value={0}>Any Compatibility</option>
              <option value={40}>Compatibility &ge; 40/100</option>
              <option value={60}>Compatibility &ge; 60/100</option>
              <option value={75}>Compatibility &ge; 75/100</option>
            </select>

            <select
              value={dateFilter}
              onChange={(e) => { setDateFilter(e.target.value); setVisibleCount(48); }}
              className="bg-[#161a26] border border-[#23293a] rounded-lg px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-brand-emerald"
            >
              <option value="All">Any Date / Deadline</option>
              <option value="posted_7d">Posted in Last 7 Days</option>
              <option value="posted_30d">Posted in Last 30 Days</option>
              <option value="deadline_30d">Deadline Within 30 Days</option>
            </select>

            <select
              value={sourceFilter}
              onChange={(e) => { setSourceFilter(e.target.value); setVisibleCount(48); }}
              className="bg-[#161a26] border border-[#23293a] rounded-lg px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-brand-emerald"
            >
              <option value="All">All Sources</option>
              <option value="Greenhouse">Greenhouse ATS</option>
              <option value="Lever">Lever ATS</option>
              <option value="Ashby">Ashby ATS</option>
              <option value="SmartRecruiters">SmartRecruiters ATS</option>
              <option value="Remotive">Remotive Public API</option>
              <option value="Arbeitnow">Arbeitnow Public API</option>
              <option value="Official">Official Career Pages</option>
            </select>

            <input
              type="text"
              placeholder="Skills (e.g. C++, Python, React)..."
              value={skillsFilter}
              onChange={(e) => { setSkillsFilter(e.target.value); setVisibleCount(48); }}
              className="bg-[#161a26] border border-[#23293a] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-emerald"
            />

            <select
              value={employmentTypeFilter}
              onChange={(e) => { setEmploymentTypeFilter(e.target.value); setVisibleCount(48); }}
              className="bg-[#161a26] border border-[#23293a] rounded-lg px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-brand-emerald"
            >
              <option value="All">All Employment Types</option>
              <option value="Full-time">Full-time</option>
              <option value="Part-time">Part-time</option>
              <option value="Contract">Contract</option>
            </select>
          </div>
        )}
      </div>

      {/* Results View */}
      {displayedJobs.length === 0 ? (
        <div className="p-12 text-center rounded-xl bg-[#111420] border border-[#1f2430] text-gray-400 text-sm">
          No job listings match your current filters. Try clearing filters or running <span className="text-white font-semibold">Refresh Sources</span>.
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayedJobs.map(job => (
            <OpportunityCard
              key={job.id}
              item={job}
              type="job"
              onOpenItem={onOpenItem}
              onToggleSave={onToggleSave}
              onTrackApplication={onTrackApplication}
              onCreateTailoredResume={onCreateTailoredResume}
              onApplyNow={onApplyNow}
              onOpenApplyPrep={onOpenApplyPrep}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-xl bg-[#111420] border border-[#1f2430] overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1f2430] text-[11px] font-semibold text-gray-400 uppercase bg-[#161a26]/50">
                <th className="py-3 px-4">Role &amp; Company</th>
                <th className="py-3 px-4">Eligibility</th>
                <th className="py-3 px-4">Compatibility</th>
                <th className="py-3 px-4">Level &amp; Posted</th>
                <th className="py-3 px-4">Compensation</th>
                <th className="py-3 px-4">Verification</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1f2430] text-xs">
              {displayedJobs.map(job => {
                const status = job.verificationStatus || 'UNKNOWN';
                const elig = job.eligibilityStatus || 'UNKNOWN';
                const compScore = job.compatibilityScore ?? job.matchScore ?? 0;
                const domain = getDestinationDomain(job);
                return (
                  <tr key={job.id} className="hover:bg-[#161a26]/60 transition-colors">
                    <td className="py-3 px-4">
                      <button
                        onClick={() => onOpenItem(job, 'job')}
                        className="font-semibold text-white hover:text-brand-emerald text-left block"
                      >
                        {job.title}
                      </button>
                      <div className="text-[11px] text-gray-400 mt-0.5">
                        {job.company} &bull; {job.location || 'Location not specified'}
                      </div>
                      <div className="text-[10px] text-gray-500 mt-0.5">{domain}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                        elig === 'ELIGIBLE'
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                          : elig === 'INELIGIBLE'
                          ? 'bg-red-500/10 text-red-400 border-red-500/30'
                          : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                      }`}>
                        {elig}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-bold font-mono text-white">
                      {compScore}/100
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-gray-200">{job.seniorityLevel || 'Full-time'}</div>
                      <div className="text-[10px] text-gray-500">{formatExperience(job)} &bull; Posted: {formatPostedDate(job)}</div>
                    </td>
                    <td className="py-3 px-4 text-gray-300">
                      {formatCompensation(job)}
                    </td>
                    <td className="py-3 px-4">
                      {status === 'VERIFIED_ACTIVE' ? (
                        <span className="inline-flex items-center gap-1 text-brand-emerald text-[11px] font-medium">
                          <ShieldCheck className="w-3.5 h-3.5" /> Verified
                        </span>
                      ) : status === 'BROKEN_LINK' || status === 'VERIFIED_CLOSED' || status === 'EXPIRED' ? (
                        <span className="inline-flex items-center gap-1 text-red-400 text-[11px]">
                          <XCircle className="w-3.5 h-3.5" /> {status}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-sky-400 text-[11px]">
                          <HelpCircle className="w-3.5 h-3.5" /> {status}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        onClick={() => onToggleSave(job.id, 'job')}
                        className={`p-1.5 rounded bg-[#161a26] border border-[#23293a] ${job.isSaved ? 'text-brand-emerald border-brand-emerald' : 'text-gray-400 hover:text-white'}`}
                        title="Save Opportunity"
                      >
                        <Bookmark className="w-3.5 h-3.5 fill-current" />
                      </button>
                      <button
                        onClick={() => onOpenItem(job, 'job')}
                        className="px-2.5 py-1.5 rounded bg-brand-emerald/15 hover:bg-brand-emerald/25 text-brand-emerald font-semibold inline-flex items-center gap-1"
                      >
                        <span>Details</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                      {onCreateTailoredResume && (
                        <button
                          onClick={() => onCreateTailoredResume(job)}
                          className="px-2.5 py-1.5 rounded bg-[#161a26] hover:bg-[#1f2433] border border-[#23293a] text-gray-200 font-semibold"
                        >
                          Tailor
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Load More Pagination */}
      {filteredJobs.length > visibleCount && (
        <div className="flex justify-center pt-2">
          <button
            onClick={() => setVisibleCount(prev => prev + 48)}
            className="px-5 py-2 rounded-lg bg-[#111420] hover:bg-[#161a26] border border-[#23293a] text-xs font-semibold text-white transition-colors"
          >
            Load More Jobs ({filteredJobs.length - visibleCount} remaining)
          </button>
        </div>
      )}
    </div>
  );
}
