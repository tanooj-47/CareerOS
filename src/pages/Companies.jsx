import React, { useState, useEffect, useMemo } from 'react';
import {
  Building2, Search, MapPin, Users, ExternalLink,
  Briefcase, RefreshCw, Globe, ShieldCheck, Layers, Sparkles, X
} from 'lucide-react';

const SIZE_OPTIONS = [
  'All',
  'Early-stage startup',
  'Small company',
  'Medium-sized company',
  'Large company',
  'Enterprise',
  'Unknown size'
];

export default function Companies({
  companies = [],
  onSelectCompany,
  onUpdateNotes
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [sizeFilter, setSizeFilter] = useState('All');
  const [industryFilter, setIndustryFilter] = useState('All');
  const [onlyWithOpenings, setOnlyWithOpenings] = useState(false);

  const [discoveredCompanies, setDiscoveredCompanies] = useState([]);
  const [coverage, setCoverage] = useState(null);
  const [discovering, setDiscovering] = useState(false);

  const [activeCompany, setActiveCompany] = useState(null);
  const [companyOpenings, setCompanyOpenings] = useState([]);
  const [loadingOpenings, setLoadingOpenings] = useState(false);
  const [editingNotes, setEditingNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

  const loadDiscoveryDirectory = async () => {
    try {
      const res = await fetch('/api/companies');
      const data = await res.json();
      if (Array.isArray(data.discoveredCompanies)) {
        setDiscoveredCompanies(data.discoveredCompanies);
      }
      if (data.coverage) setCoverage(data.coverage);
    } catch (err) {
      console.error('Failed to load discovered companies:', err);
    }
  };

  useEffect(() => {
    loadDiscoveryDirectory();
  }, []);

  const handleRunDiscovery = async () => {
    setDiscovering(true);
    try {
      const res = await fetch('/api/companies/discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ validateBoards: true, maxProbes: 6, syncNewBoards: true })
      });
      const data = await res.json();
      if (data.coverage) setCoverage(data.coverage);
      await loadDiscoveryDirectory();
    } finally {
      setDiscovering(false);
    }
  };

  const industries = useMemo(() => {
    const uniq = Array.from(new Set(discoveredCompanies.map(c => c.industry).filter(Boolean))).sort();
    return ['All', ...uniq];
  }, [discoveredCompanies]);

  const filteredDiscovered = useMemo(() => {
    return discoveredCompanies.filter(c => {
      if (searchTerm) {
        const q = searchTerm.toLowerCase();
        const hit = (c.name || '').toLowerCase().includes(q) ||
          (c.industry || '').toLowerCase().includes(q) ||
          (c.country || '').toLowerCase().includes(q) ||
          (c.atsProvider || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (sizeFilter !== 'All' && (c.companySizeCategory || 'Unknown size') !== sizeFilter) return false;
      if (industryFilter !== 'All' && (c.industry || '') !== industryFilter) return false;
      if (onlyWithOpenings && (c.activeJobCount || 0) + (c.activeInternshipCount || 0) === 0) return false;
      return true;
    }).sort((a, b) => ((b.activeJobCount + b.activeInternshipCount) - (a.activeJobCount + a.activeInternshipCount)));
  }, [discoveredCompanies, searchTerm, sizeFilter, industryFilter, onlyWithOpenings]);

  const openCompanyDetail = async (company) => {
    setActiveCompany(company);
    setEditingNotes(company.personalNotes || '');
    setLoadingOpenings(true);
    try {
      const res = await fetch(`/api/companies/${company.id}/openings`);
      const data = await res.json();
      setCompanyOpenings(data.openings || []);
    } catch {
      setCompanyOpenings([]);
    } finally {
      setLoadingOpenings(false);
    }
  };

  const saveNotes = async () => {
    if (!activeCompany || !onUpdateNotes) return;
    setSavingNotes(true);
    await onUpdateNotes(activeCompany.id, editingNotes);
    activeCompany.personalNotes = editingNotes;
    setSavingNotes(false);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1f2430]">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-white tracking-tight font-serif flex items-center gap-2">
            <span>Company Discovery & Intelligence Directory</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-brand-emerald/15 text-brand-emerald border border-brand-emerald/30 font-sans font-normal">
              {filteredDiscovered.length} Employers
            </span>
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Persistent employer registry spanning startups, small/mid-sized tech firms, Indian SaaS, and global ATS boards.
          </p>
        </div>

        <button
          disabled={discovering}
          onClick={handleRunDiscovery}
          className="px-3.5 py-2 rounded-xl bg-brand-emerald text-black text-xs font-semibold inline-flex items-center gap-2 hover:opacity-90 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${discovering ? 'animate-spin' : ''}`} />
          <span>{discovering ? 'Discovering & Validating...' : 'Run Incremental Discovery'}</span>
        </button>
      </div>

      {/* Coverage Dashboard */}
      {coverage && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
            {[
              { label: 'Discovered Companies', value: coverage.totalDiscoveredCompanies },
              { label: 'Career Pages Found', value: coverage.validatedCareerPages },
              { label: 'ATS Boards Mapped', value: coverage.workingAtsIntegrations },
              { label: 'Publishing Jobs', value: coverage.companiesPublishingJobs },
              { label: 'Publishing Internships', value: coverage.companiesPublishingInternships },
              { label: 'Fresher Roles', value: coverage.companiesWithFresherRoles },
              { label: 'Remote Hiring', value: coverage.companiesWithRemoteRoles },
              { label: 'Failed Sources', value: coverage.failedOrInaccessibleSources }
            ].map(stat => (
              <div key={stat.label} className="p-3 rounded-xl bg-[#111420] border border-[#1f2430]">
                <div className="text-[10px] text-gray-400">{stat.label}</div>
                <div className="text-lg font-bold text-white mt-0.5">{stat.value}</div>
              </div>
            ))}
          </div>

          {coverage.bySize && (
            <div className="p-3 rounded-xl bg-[#0d1018] border border-[#1e2638] flex flex-wrap gap-2 items-center text-[11px]">
              <span className="text-gray-400 font-semibold mr-1">Coverage by Size:</span>
              {Object.entries(coverage.bySize).map(([sz, stats]) => (
                <button
                  key={sz}
                  onClick={() => setSizeFilter(sizeFilter === sz ? 'All' : sz)}
                  className={`px-2.5 py-1 rounded-lg border transition-colors ${
                    sizeFilter === sz
                      ? 'bg-brand-emerald/20 border-brand-emerald text-brand-emerald font-semibold'
                      : 'bg-[#141824] border-[#1f2430] text-gray-300 hover:text-white'
                  }`}
                >
                  {sz}: {stats.companies} cos · {stats.activeListings} roles
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Search & Filters */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-5 relative">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search companies by name, industry, country, ATS..."
            className="w-full bg-[#111420] border border-[#1f2430] rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-gray-400 focus:outline-none focus:border-brand-emerald"
          />
        </div>
        <select
          value={sizeFilter}
          onChange={e => setSizeFilter(e.target.value)}
          className="md:col-span-3 bg-[#111420] border border-[#1f2430] rounded-xl px-3 py-2 text-xs text-white"
        >
          {SIZE_OPTIONS.map(s => <option key={s} value={s}>Size: {s}</option>)}
        </select>
        <select
          value={industryFilter}
          onChange={e => setIndustryFilter(e.target.value)}
          className="md:col-span-2 bg-[#111420] border border-[#1f2430] rounded-xl px-3 py-2 text-xs text-white"
        >
          {industries.map(ind => <option key={ind} value={ind}>{ind === 'All' ? 'All Industries' : ind}</option>)}
        </select>
        <label className="md:col-span-2 flex items-center gap-2 text-xs text-gray-300 px-2 cursor-pointer">
          <input
            type="checkbox"
            checked={onlyWithOpenings}
            onChange={e => setOnlyWithOpenings(e.target.checked)}
          />
          <span>Active Openings Only</span>
        </label>
      </div>

      {/* Discovered Companies Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredDiscovered.slice(0, 90).map(c => (
          <div
            key={c.id}
            onClick={() => openCompanyDetail(c)}
            className="p-4 rounded-2xl bg-[#111420] border border-[#1f2430] hover:border-brand-emerald/50 cursor-pointer transition-all space-y-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-brand-emerald shrink-0" />
                  <span>{c.name}</span>
                </h3>
                <div className="text-[11px] text-gray-400 mt-0.5">
                  {c.industry || 'Technology'} • {c.country || 'Global'}
                </div>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded bg-[#182133] text-sky-300 font-mono shrink-0">
                {c.companySizeCategory || 'Unknown size'}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5 text-[10px]">
              {c.atsProvider && (
                <span className="px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/25">
                  ATS: {c.atsProvider}
                </span>
              )}
              <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                Jobs: {c.activeJobCount || 0}
              </span>
              <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300">
                Internships: {c.activeInternshipCount || 0}
              </span>
              {(c.fresherOpportunityCount || 0) > 0 && (
                <span className="px-2 py-0.5 rounded bg-purple-500/15 text-purple-300">
                  Fresher: {c.fresherOpportunityCount}
                </span>
              )}
            </div>

            <div className="flex items-center justify-between text-[10px] text-gray-500 pt-1 border-t border-[#1c2233]">
              <span>{c.sourceDiscoveryMethod || 'Discovery'}</span>
              <span className={c.sourceHealth === 'FAILED' ? 'text-rose-400' : 'text-emerald-400'}>
                {c.verificationStatus || 'DISCOVERED'}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Company Detail Modal */}
      {activeCompany && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#111420] border border-[#242c40] rounded-2xl max-w-3xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-white">{activeCompany.name}</h2>
                <div className="text-xs text-gray-400 mt-0.5">
                  {activeCompany.industry} • {activeCompany.companySizeCategory} • {activeCompany.country}
                </div>
              </div>
              <button
                onClick={() => setActiveCompany(null)}
                className="p-1.5 rounded-lg bg-[#1a2030] text-gray-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              {activeCompany.officialWebsite && (
                <a
                  href={activeCompany.officialWebsite}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-[#182133] text-sky-300 inline-flex items-center gap-1.5"
                >
                  <Globe className="w-3.5 h-3.5" /> Official Website <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {activeCompany.careersPageUrl && (
                <a
                  href={activeCompany.careersPageUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-brand-emerald/15 text-brand-emerald border border-brand-emerald/30 inline-flex items-center gap-1.5"
                >
                  <Briefcase className="w-3.5 h-3.5" /> Careers Page <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {activeCompany.atsProvider && (
                <span className="px-3 py-1.5 rounded-lg bg-indigo-500/15 text-indigo-300">
                  ATS: {activeCompany.atsProvider} ({activeCompany.atsBoardId || 'unmapped'})
                </span>
              )}
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-white">
                Active Openings at {activeCompany.name} ({companyOpenings.length})
              </div>
              {loadingOpenings ? (
                <div className="text-xs text-gray-400">Loading active openings...</div>
              ) : companyOpenings.length === 0 ? (
                <div className="text-xs text-gray-400 p-3 rounded-xl bg-[#0d1018] border border-[#1c2233]">
                  No active openings currently ingested for {activeCompany.name}. Visit their official careers page above or run Incremental Discovery.
                </div>
              ) : (
                <div className="space-y-2 max-h-[320px] overflow-y-auto">
                  {companyOpenings.map(op => (
                    <div key={op.id} className="p-3 rounded-xl bg-[#0d1018] border border-[#1c2233] flex items-center justify-between gap-3 text-xs">
                      <div>
                        <div className="font-semibold text-white">{op.title}</div>
                        <div className="text-[11px] text-gray-400">
                          {op.opportunityType} • {op.location} • {op.eligibilityStatus || 'UNKNOWN'}
                        </div>
                      </div>
                      <a
                        href={op.actualApplicationUrl || op.originalListingUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-brand-emerald text-black font-semibold shrink-0 inline-flex items-center gap-1"
                      >
                        Apply <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
