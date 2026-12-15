import React, { useState, useMemo } from 'react';
import { Globe, Search, RotateCcw } from 'lucide-react';
import OpportunityCard from '../components/OpportunityCard';
import QuickDiscoveryBar from '../components/QuickDiscoveryBar';
import { filterAndSortOpportunities } from '../utils/opportunityHelpers';

export default function RemoteJobs({
  jobs = [],
  internships = [],
  onOpenItem,
  onToggleSave,
  onTrackApplication,
  onCreateTailoredResume,
  onApplyNow,
  onOpenApplyPrep,
  onOpenSourceCoverage
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [skillsFilter, setSkillsFilter] = useState('');
  const [roleType, setRoleType] = useState('All');
  const [eligibilityFilter, setEligibilityFilter] = useState('All');
  const [seniorityFilter, setSeniorityFilter] = useState('All');
  const [companySizeFilter, setCompanySizeFilter] = useState('All');
  const [quickSection, setQuickSection] = useState('All');
  const [hideIneligible, setHideIneligible] = useState(false);
  const [sortBy, setSortBy] = useState('recommended_priority');
  const [visibleCount, setVisibleCount] = useState(48);

  const combinedRemote = useMemo(() => {
    const remoteJobs = jobs.filter(
      j => (j.workMode || '').toLowerCase().includes('remote') || (j.location || '').toLowerCase().includes('remote')
    );
    const remoteInternships = internships.filter(
      i => (i.workMode || '').toLowerCase().includes('remote') || (i.location || '').toLowerCase().includes('remote')
    );
    return [
      ...remoteJobs.map(j => ({ ...j, opportunityType: j.opportunityType || 'job' })),
      ...remoteInternships.map(i => ({ ...i, opportunityType: i.opportunityType || 'internship' }))
    ];
  }, [jobs, internships]);

  const filtered = useMemo(() => {
    const typeScoped = combinedRemote.filter(item => {
      if (roleType === 'Jobs') return item.opportunityType === 'job';
      if (roleType === 'Internships') return item.opportunityType === 'internship';
      return true;
    });

    return filterAndSortOpportunities(typeScoped, {
      searchTerm,
      skillsFilter,
      eligibilityFilter,
      seniorityFilter,
      companySizeFilter,
      quickSection,
      hideIneligible,
      sortBy
    });
  }, [combinedRemote, roleType, searchTerm, skillsFilter, eligibilityFilter, seniorityFilter, companySizeFilter, quickSection, hideIneligible, sortBy]);

  const summary = useMemo(() => ({
    eligible: combinedRemote.filter(i => i.eligibilityStatus === 'ELIGIBLE').length,
    unknown: combinedRemote.filter(i => !i.eligibilityStatus || i.eligibilityStatus === 'UNKNOWN').length
  }), [combinedRemote]);

  const displayed = filtered.slice(0, visibleCount);

  return (
    <div className="space-y-6 pb-12 animate-fadeIn">
      {/* Banner */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-[#121624] via-[#172033] to-[#121624] border border-[#222b40] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-xs font-semibold text-brand-emerald uppercase tracking-wider mb-1">
            <Globe className="w-4 h-4" />
            <span>Work From Anywhere &bull; Verified ATS Boards</span>
          </div>
          <h1 className="text-xl md:text-2xl font-bold text-white tracking-tight font-serif">
            Remote Engineering Opportunities
          </h1>
          <p className="text-xs text-gray-400 mt-1 max-w-xl">
            Verified remote positions prioritized by verified status, real eligibility, and uncapped compatibility with your profile.
          </p>
        </div>

        <div className="flex items-center space-x-3 text-xs shrink-0">
          <div className="px-3 py-2 rounded-xl bg-[#0e121e] border border-[#1f2638] text-center">
            <div className="text-lg font-bold text-brand-emerald font-mono">{combinedRemote.length}</div>
            <div className="text-[10px] text-gray-400">Remote Listings</div>
          </div>
          <div className="px-3 py-2 rounded-xl bg-[#0e121e] border border-[#1f2638] text-center">
            <div className="text-lg font-bold text-emerald-400 font-mono">{summary.eligible}</div>
            <div className="text-[10px] text-gray-400">Eligible</div>
          </div>
          <div className="px-3 py-2 rounded-xl bg-[#0e121e] border border-[#1f2638] text-center">
            <div className="text-lg font-bold text-amber-300 font-mono">{summary.unknown}</div>
            <div className="text-[10px] text-gray-400">Unknown Elig.</div>
          </div>
          {onOpenSourceCoverage && (
            <button
              onClick={onOpenSourceCoverage}
              className="px-3 py-2 rounded-xl bg-[#161a26] border border-[#23293a] hover:border-brand-emerald text-xs font-semibold text-sky-300"
            >
              Source Coverage
            </button>
          )}
        </div>
      </div>

      {/* Quick Discovery Sections & External Portals */}
      <QuickDiscoveryBar
        quickSection={quickSection}
        onSelectQuickSection={(s) => { setQuickSection(s); setVisibleCount(48); }}
        companySizeFilter={companySizeFilter}
        onSelectCompanySize={(sz) => { setCompanySizeFilter(sz); setVisibleCount(48); }}
      />

      {/* Filter Bar */}
      <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-3 items-center">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-gray-500 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search remote roles, companies, stack..."
            value={searchTerm}
            onChange={(e) => { setSearchTerm(e.target.value); setVisibleCount(48); }}
            className="w-full bg-[#161a26] border border-[#23293a] rounded-lg pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-brand-emerald"
          />
        </div>
        <input
          type="text"
          placeholder="Skills (e.g. Go, React, ML)..."
          value={skillsFilter}
          onChange={(e) => { setSkillsFilter(e.target.value); setVisibleCount(48); }}
          className="bg-[#161a26] border border-[#23293a] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-emerald"
        />

        <select
          value={roleType}
          onChange={(e) => { setRoleType(e.target.value); setVisibleCount(48); }}
          className="bg-[#161a26] border border-[#23293a] rounded-lg px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-brand-emerald"
        >
          <option value="All">All Types</option>
          <option value="Jobs">Remote Jobs</option>
          <option value="Internships">Remote Internships</option>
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
          value={seniorityFilter}
          onChange={(e) => { setSeniorityFilter(e.target.value); setVisibleCount(48); }}
          className="bg-[#161a26] border border-[#23293a] rounded-lg px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-brand-emerald"
        >
          <option value="All">All Seniority</option>
          <option value="Actionable Entry/Intern">Entry / Graduate / Intern</option>
          <option value="Entry-level">Entry-level</option>
          <option value="Internship">Internship</option>
          <option value="Experienced professional">Experienced professional</option>
          <option value="Senior-level">Senior-level</option>
        </select>

        <div className="flex items-center justify-between gap-2">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="flex-1 bg-[#161a26] border border-[#23293a] rounded-lg px-2.5 py-2 text-xs text-gray-200 focus:outline-none focus:border-brand-emerald"
          >
            <option value="recommended_priority">Priority Rank</option>
            <option value="compatibility_desc">Highest Compatibility</option>
            <option value="newest">Recently Posted</option>
          </select>
          <button
            onClick={() => {
              setSearchTerm('');
              setSkillsFilter('');
              setRoleType('All');
              setEligibilityFilter('All');
              setSeniorityFilter('All');
              setHideIneligible(false);
              setSortBy('recommended_priority');
              setVisibleCount(48);
            }}
            className="p-2 rounded-lg bg-[#161a26] border border-[#23293a] text-gray-400 hover:text-brand-emerald"
            title="Reset Filters"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-gray-400">
        <span>Showing {displayed.length} of {filtered.length} remote opportunities</span>
        <label className="flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={hideIneligible}
            onChange={(e) => setHideIneligible(e.target.checked)}
            className="rounded border-gray-600 bg-[#161a26] text-brand-emerald"
          />
          <span>Hide Ineligible</span>
        </label>
      </div>

      {displayed.length === 0 ? (
        <div className="p-12 text-center rounded-xl bg-[#111420] border border-[#1f2430] text-gray-400 text-sm">
          No remote opportunities match your filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayed.map(item => (
            <OpportunityCard
              key={item.id}
              item={item}
              type={item.opportunityType || 'job'}
              onOpenItem={onOpenItem}
              onToggleSave={onToggleSave}
              onTrackApplication={onTrackApplication}
              onCreateTailoredResume={onCreateTailoredResume}
              onApplyNow={onApplyNow}
              onOpenApplyPrep={onOpenApplyPrep}
            />
          ))}
        </div>
      )}

      {filtered.length > visibleCount && (
        <div className="flex justify-center pt-2">
          <button
            onClick={() => setVisibleCount(prev => prev + 48)}
            className="px-5 py-2 rounded-lg bg-[#111420] hover:bg-[#161a26] border border-[#23293a] text-xs font-semibold text-white transition-colors"
          >
            Load More Remote ({filtered.length - visibleCount} remaining)
          </button>
        </div>
      )}
    </div>
  );
}
