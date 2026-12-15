import React, { useState, useMemo } from 'react';
import {
  Clock, Calendar, ExternalLink, FileText, MapPin, ShieldCheck,
  UserCheck, Sparkles, SlidersHorizontal, AlertCircle
} from 'lucide-react';
import {
  getDeadlineBadgeInfo,
  getVerifiedApplicationTarget,
  formatLastVerified,
  getDestinationDomain
} from '../utils/opportunityHelpers.js';

export default function ClosingSoonSection({
  opportunities = [],
  onOpenItem,
  onApplyNow,
  onOpenApplyPrep,
  onCreateTailoredResume
}) {
  const [windowFilter, setWindowFilter] = useState('all'); // 'all' | 'today' | '3d' | '7d' | '14d'
  const [eligibleOnly, setEligibleOnly] = useState(false);
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'internship' | 'job' | 'remote'
  const [sortBy, setSortBy] = useState('deadline'); // 'deadline' | 'match' | 'freshness'

  const closingItems = useMemo(() => {
    const list = opportunities
      .map(item => ({ item, dm: getDeadlineBadgeInfo(item) }))
      .filter(({ item, dm }) => {
        if (!dm.hasDeadline || dm.isExpired) return false;
        if (item.verificationStatus === 'BROKEN_LINK' || item.verificationStatus === 'VERIFIED_CLOSED') return false;
        if (dm.daysRemaining === null || dm.daysRemaining > 14) return false;

        if (windowFilter === 'today' && dm.daysRemaining > 0) return false;
        if (windowFilter === '3d' && dm.daysRemaining > 3) return false;
        if (windowFilter === '7d' && dm.daysRemaining > 7) return false;
        if (windowFilter === '14d' && dm.daysRemaining > 14) return false;

        if (eligibleOnly && item.eligibilityStatus !== 'ELIGIBLE') return false;

        if (typeFilter === 'internship' && item.opportunityType !== 'internship') return false;
        if (typeFilter === 'job' && item.opportunityType !== 'job') return false;
        if (typeFilter === 'remote' && !(item.workMode || '').toLowerCase().includes('remote')) return false;

        return true;
      });

    list.sort((a, b) => {
      if (sortBy === 'match') {
        const diff = (b.item.compatibilityScore ?? b.item.matchScore ?? 0) - (a.item.compatibilityScore ?? a.item.matchScore ?? 0);
        if (diff !== 0) return diff;
      } else if (sortBy === 'freshness') {
        const ta = new Date(a.item.lastVerified || a.item.postedDate || 0).getTime();
        const tb = new Date(b.item.lastVerified || b.item.postedDate || 0).getTime();
        if (tb !== ta) return tb - ta;
      }
      if (a.dm.daysRemaining !== b.dm.daysRemaining) return a.dm.daysRemaining - b.dm.daysRemaining;
      return (b.item.compatibilityScore ?? b.item.matchScore ?? 0) - (a.item.compatibilityScore ?? a.item.matchScore ?? 0);
    });

    return list;
  }, [opportunities, windowFilter, eligibleOnly, typeFilter, sortBy]);

  return (
    <div className="p-5 rounded-2xl bg-[#111420] border border-[#1f2430] space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-[#1f2430]">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-400" />
            <span>Closing Soon — Apply Before the Deadline</span>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
              {closingItems.length} active
            </span>
          </h2>
          <p className="text-[11px] text-gray-400 mt-0.5">
            Live deadline calculations in Asia/Kolkata (IST). Expired roles are automatically excluded.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={windowFilter}
            onChange={(e) => setWindowFilter(e.target.value)}
            aria-label="Closing Soon Window Filter"
            className="bg-[#161a26] border border-[#242c40] rounded-lg px-2.5 py-1.5 text-white"
          >
            <option value="all">All Within 14 Days</option>
            <option value="today">Closing Today</option>
            <option value="3d">Within 3 Days</option>
            <option value="7d">Within 7 Days</option>
            <option value="14d">Within 14 Days</option>
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Closing Soon Opportunity Type"
            className="bg-[#161a26] border border-[#242c40] rounded-lg px-2.5 py-1.5 text-white"
          >
            <option value="all">All Types</option>
            <option value="internship">Internships</option>
            <option value="job">Full-Time Jobs</option>
            <option value="remote">Remote</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Closing Soon Sort"
            className="bg-[#161a26] border border-[#242c40] rounded-lg px-2.5 py-1.5 text-white"
          >
            <option value="deadline">Sort: Soonest Deadline</option>
            <option value="match">Sort: Best Match</option>
            <option value="freshness">Sort: Last Verified</option>
          </select>

          <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#161a26] border border-[#242c40] text-gray-300 cursor-pointer">
            <input
              type="checkbox"
              checked={eligibleOnly}
              onChange={(e) => setEligibleOnly(e.target.checked)}
            />
            <span>Eligible Only</span>
          </label>
        </div>
      </div>

      {closingItems.length === 0 ? (
        <div className="p-6 rounded-xl bg-[#0d1018] border border-[#1b202e] text-center space-y-1.5">
          <div className="text-xs font-semibold text-gray-300 flex items-center justify-center gap-1.5">
            <AlertCircle className="w-4 h-4 text-sky-400" />
            <span>No indexed opportunities match this approaching deadline window right now.</span>
          </div>
          <p className="text-[11px] text-gray-500">
            Many employer ATS boards do not publish explicit closing dates. CareerOS never invents deadlines.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {closingItems.slice(0, 9).map(({ item, dm }) => {
            const target = getVerifiedApplicationTarget(item);
            const score = item.compatibilityScore ?? item.matchScore ?? 0;
            const urgencyStyle = dm.urgencyTier === 'CLOSING_TODAY' || dm.urgencyTier === 'CLOSES_TOMORROW'
              ? 'bg-rose-950/60 text-rose-300 border-rose-700/50'
              : 'bg-amber-950/50 text-amber-300 border-amber-700/40';

            return (
              <div key={item.id} className="p-4 rounded-xl bg-[#0d1018] border border-[#1d2333] hover:border-[#2e3852] flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-brand-emerald truncate">{item.company}</span>
                    <span className={`text-[10px] font-mono px-2 py-0.5 rounded border ${urgencyStyle}`}>
                      {dm.urgencyLabel}
                    </span>
                  </div>

                  <h3
                    onClick={() => onOpenItem?.(item, item.opportunityType || 'job')}
                    className="text-sm font-bold text-white hover:text-brand-emerald cursor-pointer line-clamp-2"
                  >
                    {item.title}
                  </h3>

                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="px-1.5 py-0.5 rounded bg-[#161a26] text-indigo-300 border border-[#23293a]">
                      {item.opportunityType === 'internship' ? 'Internship' : 'Full-Time'}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#161a26] text-gray-300 border border-[#23293a]">
                      {item.workMode || 'Unspecified'}
                    </span>
                    <span className={`px-1.5 py-0.5 rounded font-mono ${
                      item.eligibilityStatus === 'ELIGIBLE'
                        ? 'bg-emerald-950/60 text-brand-emerald border border-emerald-800/40'
                        : 'bg-slate-800 text-sky-300 border border-slate-700'
                    }`}>
                      {item.eligibilityStatus || 'UNKNOWN'}
                    </span>
                    <span className="px-1.5 py-0.5 rounded font-mono bg-brand-emerald/15 text-brand-emerald border border-brand-emerald/30">
                      {score}/100
                    </span>
                  </div>

                  <div className="text-[11px] text-gray-400 space-y-1 pt-1">
                    <div className="flex items-center justify-between gap-2">
                      <span>Deadline (IST):</span>
                      <span className="text-gray-200 font-mono">{dm.displayIST}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span>Source / Verified:</span>
                      <span className="text-gray-300 truncate">{item.source || getDestinationDomain(item)} · {formatLastVerified(item)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-[#1a2030]">
                  {onOpenApplyPrep && (
                    <button
                      onClick={() => onOpenApplyPrep(item)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#161a26] hover:bg-[#1f2638] border border-[#252d42] text-xs text-gray-200"
                      title="Review job details, ATS fit & resume before applying"
                    >
                      Prepare
                    </button>
                  )}
                  {onCreateTailoredResume && (
                    <button
                      onClick={() => onCreateTailoredResume(item)}
                      className="px-2.5 py-1.5 rounded-lg bg-brand-emerald/10 border border-brand-emerald/30 text-brand-emerald text-xs font-medium flex items-center gap-1"
                    >
                      <FileText className="w-3 h-3" />
                      <span>Tailor</span>
                    </button>
                  )}
                  <button
                    disabled={target.isDisabled}
                    onClick={() => onApplyNow?.(item, target)}
                    title={target.reason}
                    className="flex-1 py-1.5 px-3 rounded-lg bg-brand-emerald text-black text-xs font-semibold hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-1"
                  >
                    <span>{target.label}</span>
                    {!target.isDisabled && <ExternalLink className="w-3 h-3" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
