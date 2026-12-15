import React, { useState, useMemo, useEffect } from 'react';
import {
  GraduationCap, Search, LayoutGrid, List, ShieldCheck, HelpCircle, XCircle,
  RefreshCw, Bookmark, ExternalLink, RotateCcw, SlidersHorizontal
} from 'lucide-react';
import OpportunityCard from '../components/OpportunityCard';
import QuickDiscoveryBar from '../components/QuickDiscoveryBar';
import {
  filterAndSortOpportunities,
  formatCompensation,
  formatBatch,
  formatDeadline,
  getDestinationDomain
} from '../utils/opportunityHelpers';

export default function Internships({
  internships = [],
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
  const [roleFilter, setRoleFilter] = useState('All');
  const [companyFilter, setCompanyFilter] = useState('All');
  const [companySizeFilter, setCompanySizeFilter] = useState('All');
  const [quickSection, setQuickSection] = useState('All');
  const [locationFilter, setLocationFilter] = useState('');
  const [workModeFilter, setWorkModeFilter] = useState('All');
  const [eligibilityFilter, setEligibilityFilter] = useState('All');
  const [seasonFilter, setSeasonFilter] = useState('All');
  const [batchFilter, setBatchFilter] = useState('All');
  const [ppoOnly, setPpoOnly] = useState(false);
  const [minStipend, setMinStipend] = useState(0);
  const [minCompatibility, setMinCompatibility] = useState(0);
  const [dateFilter, setDateFilter] = useState('All');
  const [verificationFilter, setVerificationFilter] = useState('All');
  const [sourceFilter, setSourceFilter] = useState('All');
  const [hideIneligible, setHideIneligible] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [sortBy, setSortBy] = useState('recommended_priority');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [visibleCount, setVisibleCount] = useState(48);
  const [internStats, setInternStats] = useState(null);

  useEffect(() => {
    fetch('/api/internships/stats')
      .then(r => r.json())
      .then(data => { if (data && typeof data.activeInternships === 'number') setInternStats(data); })
      .catch(() => {});
  }, [internships.length]);

  const companies = useMemo(() => {
    const uniq = Array.from(new Set(internships.map(i => i.company).filter(Boolean))).sort((a, b) => a.localeCompare(b));
    return ['All', ...uniq];
  }, [internships]);

  const roleCategories = useMemo(() => {
    const uniq = Array.from(new Set(internships.map(i => i.roleCategory).filter(Boolean))).sort();
    return ['All', ...uniq];
  }, [internships]);

  const filteredInternships = useMemo(() => {
    return filterAndSortOpportunities(internships, {
      searchTerm,
      skillsFilter,
      roleFilter,
      companyFilter,
      companySizeFilter,
      quickSection,
      locationFilter,
      workModeFilter,
      eligibilityFilter,
      seasonFilter,
      batchFilter,
      ppoOnly,
      minStipend: Number(minStipend) || 0,
      minCompatibility: Number(minCompatibility) || 0,
      dateFilter,
      verificationFilter,
      sourceFilter,
      hideIneligible,
      savedOnly,
      sortBy
    });
  }, [
    internships, searchTerm, skillsFilter, roleFilter, companyFilter, companySizeFilter, quickSection, locationFilter, workModeFilter,
    eligibilityFilter, seasonFilter, batchFilter, ppoOnly, minStipend,
    minCompatibility, dateFilter, verificationFilter, sourceFilter, hideIneligible, savedOnly, sortBy
  ]);

  const summary = useMemo(() => ({
    eligible: internships.filter(i => i.eligibilityStatus === 'ELIGIBLE').length,
    unknown: internships.filter(i => !i.eligibilityStatus || i.eligibilityStatus === 'UNKNOWN').length,
    ineligible: internships.filter(i => i.eligibilityStatus === 'INELIGIBLE').length,
    verifiedActive: internships.filter(i => i.verificationStatus === 'VERIFIED_ACTIVE').length
  }), [internships]);

  const displayedInternships = filteredInternships.slice(0, visibleCount);

  const resetFilters = () => {
    setSearchTerm('');
    setSkillsFilter('');
    setRoleFilter('All');
    setCompanyFilter('All');
    setLocationFilter('');
    setWorkModeFilter('All');
    setEligibilityFilter('All');
    setSeasonFilter('All');
    setBatchFilter('All');
    setPpoOnly(false);
    setMinStipend(0);
    setMinCompatibility(0);
    setDateFilter('All');
    setVerificationFilter('All');
    setSourceFilter('All');
    setHideIneligible(false);
    setSavedOnly(false);
    setSortBy('recommended_priority');
    setVisibleCount(48);
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-white flex items-center space-x-2">
              <GraduationCap className="w-6 h-6 text-brand-emerald" />
              <span>Internships &amp; Campus Cycles</span>
            </h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-brand-emerald/10 text-brand-emerald border border-brand-emerald/20 font-medium">
              {filteredInternships.length} of {internships.length} internships
            </span>
          </div>
          <p className="text-gray-400 text-xs mt-1">
            True student internship and trainee programs screened with strict word-boundary classification and honest eligibility signals.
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

      {/* Quick Eligibility Strip */}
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
          onClick={() => setVerificationFilter(verificationFilter === 'VERIFIED_ACTIVE' ? 'All' : 'VERIFIED_ACTIVE')}
          className={`px-3 py-1 rounded-full text-xs border transition-colors ${
            verificationFilter === 'VERIFIED_ACTIVE'
              ? 'bg-brand-emerald/20 text-brand-emerald border-brand-emerald/40 font-semibold'
              : 'bg-[#111420] text-gray-400 border-[#1f2430] hover:border-[#2a3347]'
          }`}
        >
          Verified Active ({summary.verifiedActive})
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
      </div>

      {/* Quick Discovery Sections & External Portals */}
      <QuickDiscoveryBar
        quickSection={quickSection}
        onSelectQuickSection={(s) => { setQuickSection(s); setVisibleCount(48); }}
        companySizeFilter={companySizeFilter}
        onSelectCompanySize={(sz) => { setCompanySizeFilter(sz); setVisibleCount(48); }}
      />

      {/* DB-Backed Internship Dashboard */}
      {internStats && (
        <div className="p-3.5 rounded-xl bg-[#111420] border border-[#1f2430] space-y-2.5">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
            {[
              { label: 'Internship Employers', value: internStats.distinctInternshipEmployers },
              { label: 'Active Internships', value: internStats.activeInternships },
              { label: 'New (7 Days)', value: internStats.newLast7Days },
              { label: 'Remote Internships', value: internStats.remoteInternships },
              { label: 'Paid Disclosed', value: internStats.paidCount },
              { label: 'With Deadlines', value: internStats.withDeadlines },
              { label: 'Eligible (Profile)', value: internStats.eligibilityCounts?.ELIGIBLE || 0 },
              { label: 'Unknown Eligibility', value: internStats.eligibilityCounts?.UNKNOWN || 0 }
            ].map(st => (
              <div key={st.label} className="p-2.5 rounded-lg bg-[#0d1018] border border-[#1c2233]">
                <div className="text-[10px] text-gray-400">{st.label}</div>
                <div className="text-base font-bold text-white mt-0.5">{st.value}</div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-3 text-[10px] text-gray-400">
            <span>
              <strong className="text-gray-300">By Source:</strong>{' '}
              {Object.entries(internStats.bySource || {}).map(([k, v]) => `${k} (${v})`).join(' · ') || 'None'}
            </span>
            <span>
              <strong className="text-gray-300">By Company Size:</strong>{' '}
              {Object.entries(internStats.byCompanySize || {}).map(([k, v]) => `${k} (${v})`).join(' · ') || 'None'}
            </span>
          </div>
        </div>
      )}

      {/* Primary Filter Bar */}
      <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-gray-500 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search internship, company, stack..."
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
            value={batchFilter}
            onChange={(e) => { setBatchFilter(e.target.value); setVisibleCount(48); }}
            className="bg-[#161a26] border border-[#23293a] rounded-lg px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-brand-emerald"
          >
            <option value="All">All Graduation Batches</option>
            <option value="2027">2027 Batch</option>
            <option value="2028">2028 Batch</option>
            <option value="2026">2026 Batch</option>
            <option value="Unspecified">Batch Not Specified</option>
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
            <option value="deadline_asc">Sort: Earliest Deadline</option>
            <option value="newest">Sort: Recently Posted</option>
            <option value="stipend_desc">Sort: Disclosed Stipend High-Low</option>
          </select>
        </div>

        {/* Toggle Advanced Filters Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#1f2430]/70">
          <button
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="text-xs text-gray-400 hover:text-white flex items-center gap-1.5 py-1"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-brand-emerald" />
            <span>{showAdvanced ? 'Hide Advanced Filters' : 'More Filters (Company, Location, Season, PPO, Stipend, Source)'}</span>
          </button>

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-1.5 text-xs text-gray-300 cursor-pointer">
              <input
                type="checkbox"
                checked={ppoOnly}
                onChange={(e) => setPpoOnly(e.target.checked)}
                className="rounded border-gray-600 bg-[#161a26] text-brand-emerald"
              />
              <span>PPO Likely</span>
            </label>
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
              placeholder="Location (e.g. Bengaluru, Remote)..."
              value={locationFilter}
              onChange={(e) => { setLocationFilter(e.target.value); setVisibleCount(48); }}
              className="bg-[#161a26] border border-[#23293a] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-emerald"
            />

            <select
              value={seasonFilter}
              onChange={(e) => { setSeasonFilter(e.target.value); setVisibleCount(48); }}
              className="bg-[#161a26] border border-[#23293a] rounded-lg px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-brand-emerald"
            >
              <option value="All">All Seasons</option>
              <option value="Summer">Summer</option>
              <option value="Winter">Winter</option>
              <option value="Spring">Spring</option>
            </select>

            <select
              value={minStipend}
              onChange={(e) => { setMinStipend(Number(e.target.value)); setVisibleCount(48); }}
              className="bg-[#161a26] border border-[#23293a] rounded-lg px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-brand-emerald"
            >
              <option value={0}>Any Disclosed Stipend</option>
              <option value={40000}>Disclosed &ge; &#8377;40k/mo</option>
              <option value={75000}>Disclosed &ge; &#8377;75k/mo</option>
              <option value={100000}>Disclosed &ge; &#8377;1L/mo</option>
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
              placeholder="Skills (e.g. C++, Python, JS)..."
              value={skillsFilter}
              onChange={(e) => { setSkillsFilter(e.target.value); setVisibleCount(48); }}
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
          </div>
        )}
      </div>

      {/* Results View */}
      {displayedInternships.length === 0 ? (
        <div className="p-12 text-center rounded-xl bg-[#111420] border border-[#1f2430] text-gray-400 text-sm">
          No internship listings match your current filters.
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayedInternships.map(intern => (
            <OpportunityCard
              key={intern.id}
              item={intern}
              type="internship"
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
                <th className="py-3 px-4">Program &amp; Company</th>
                <th className="py-3 px-4">Eligibility</th>
                <th className="py-3 px-4">Compatibility</th>
                <th className="py-3 px-4">Batch &amp; Deadline</th>
                <th className="py-3 px-4">Stipend / Pay</th>
                <th className="py-3 px-4">Verification</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1f2430] text-xs">
              {displayedInternships.map(intern => {
                const status = intern.verificationStatus || 'UNKNOWN';
                const elig = intern.eligibilityStatus || 'UNKNOWN';
                const compScore = intern.compatibilityScore ?? intern.matchScore ?? 0;
                const domain = getDestinationDomain(intern);
                return (
                  <tr key={intern.id} className="hover:bg-[#161a26]/60 transition-colors">
                    <td className="py-3 px-4">
                      <button
                        onClick={() => onOpenItem(intern, 'internship')}
                        className="font-semibold text-white hover:text-brand-emerald text-left block"
                      >
                        {intern.title}
                      </button>
                      <div className="text-[11px] text-gray-400 mt-0.5">
                        {intern.company} &bull; {intern.location || 'Location not specified'}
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
                      <div className="text-gray-200">{formatBatch(intern)}</div>
                      <div className="text-[10px] text-gray-500">{formatDeadline(intern)}</div>
                    </td>
                    <td className="py-3 px-4 text-gray-300">
                      {formatCompensation(intern)}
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
                        onClick={() => onToggleSave(intern.id, 'internship')}
                        className={`p-1.5 rounded bg-[#161a26] border border-[#23293a] ${intern.isSaved ? 'text-brand-emerald border-brand-emerald' : 'text-gray-400 hover:text-white'}`}
                        title="Save Internship"
                      >
                        <Bookmark className="w-3.5 h-3.5 fill-current" />
                      </button>
                      <button
                        onClick={() => onOpenItem(intern, 'internship')}
                        className="px-2.5 py-1.5 rounded bg-brand-emerald/15 hover:bg-brand-emerald/25 text-brand-emerald font-semibold inline-flex items-center gap-1"
                      >
                        <span>Details</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                      {onCreateTailoredResume && (
                        <button
                          onClick={() => onCreateTailoredResume(intern)}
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
      {filteredInternships.length > visibleCount && (
        <div className="flex justify-center pt-2">
          <button
            onClick={() => setVisibleCount(prev => prev + 48)}
            className="px-5 py-2 rounded-lg bg-[#111420] hover:bg-[#161a26] border border-[#23293a] text-xs font-semibold text-white transition-colors"
          >
            Load More Internships ({filteredInternships.length - visibleCount} remaining)
          </button>
        </div>
      )}
    </div>
  );
}
