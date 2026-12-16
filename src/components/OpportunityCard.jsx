import React from 'react';
import {
  Briefcase, GraduationCap, Bookmark, ExternalLink, MapPin, CheckCircle2,
  ShieldCheck, XCircle, HelpCircle, Globe, Clock, UserCheck, Ban, Calendar, Award, FileText
} from 'lucide-react';
import {
  formatCompensation,
  formatExperience,
  formatBatch,
  formatDeadline,
  formatPostedDate,
  formatLastVerified,
  getDestinationDomain,
  getDeadlineBadgeInfo,
  getVerifiedApplicationTarget
} from '../utils/opportunityHelpers.js';

const OpportunityCard = React.memo(function OpportunityCard({
  item,
  type = 'job',
  onOpenItem,
  onToggleSave,
  onTrackApplication,
  onCreateTailoredResume,
  onApplyNow,
  onOpenApplyPrep
}) {
  const oppType = item.opportunityType || type;
  const destDomain = getDestinationDomain(item);
  const status = item.verificationStatus || 'UNKNOWN';
  const dm = getDeadlineBadgeInfo(item);
  const target = getVerifiedApplicationTarget(item);
  const isBroken = status === 'BROKEN_LINK';
  const isClosed = status === 'VERIFIED_CLOSED' || status === 'EXPIRED' || dm.isExpired;
  const isVerifiedActive = status === 'VERIFIED_ACTIVE';

  const eligStatus = item.eligibilityStatus || 'UNKNOWN';
  const compatibilityScore = item.compatibilityScore ?? item.matchScore ?? 0;

  return (
    <div className="p-5 rounded-xl bg-[#111420] border border-[#1f2430] hover:border-[#2a3347] transition-all flex flex-col justify-between group hover:shadow-lg hover:shadow-black/40 space-y-3">
      <div>
        {/* Card Top: Logo, Company, Location & Verification Badge */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center space-x-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-[#161a26] border border-[#23293a] p-1 flex items-center justify-center shrink-0">
              {item.companyLogo ? (
                <img src={item.companyLogo} alt={item.company} className="w-full h-full object-cover rounded" />
              ) : oppType === 'internship' ? (
                <GraduationCap className="w-5 h-5 text-brand-emerald" />
              ) : (
                <Briefcase className="w-5 h-5 text-brand-emerald" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-brand-emerald truncate">{item.company}</div>
              <div className="text-[11px] text-gray-400 flex items-center mt-0.5 truncate">
                <MapPin className="w-3 h-3 mr-1 text-gray-400 shrink-0" />
                <span className="truncate">{item.location || 'Location not specified'}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-1.5 shrink-0">
            {isVerifiedActive && (
              <span className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full bg-brand-emerald/10 text-brand-emerald border border-brand-emerald/20 font-semibold" title="Verified active application endpoint">
                <ShieldCheck className="w-3 h-3 text-brand-emerald" />
                <span>Verified</span>
              </span>
            )}
            {!isVerifiedActive && !isBroken && !isClosed && (
              <span className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full bg-sky-950/40 text-sky-400 border border-sky-800/30" title={status}>
                <HelpCircle className="w-3 h-3" />
                <span>{status === 'UNKNOWN' ? 'Unknown Verify' : status}</span>
              </span>
            )}
            {(isBroken || isClosed) && (
              <span className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full bg-red-950/40 text-red-400 border border-red-800/30 font-semibold">
                <XCircle className="w-3 h-3" />
                <span>{status === 'EXPIRED' ? 'Expired' : isClosed ? 'Closed' : 'Broken'}</span>
              </span>
            )}

            <button
              onClick={() => onToggleSave(item.id, oppType)}
              className={`p-1.5 rounded-lg border transition-colors ${
                item.isSaved
                  ? 'bg-brand-emerald/15 border-brand-emerald text-brand-emerald'
                  : 'bg-[#161a26] border-[#23293a] text-gray-400 hover:text-white'
              }`}
              title={item.isSaved ? 'Saved' : 'Save Opportunity'}
            >
              <Bookmark className="w-3.5 h-3.5 fill-current" />
            </button>
          </div>
        </div>

        {/* Job Title */}
        <h3
          onClick={() => onOpenItem(item, oppType)}
          className="text-sm font-bold text-white mt-3 hover:text-brand-emerald cursor-pointer transition-colors line-clamp-2"
        >
          {item.title}
        </h3>

        {/* Separated Eligibility & Uncapped Compatibility Badges + Classification */}
        <div className="flex flex-wrap gap-1.5 mt-2.5">
          <span
            className={`px-2 py-0.5 rounded-md text-[10px] font-bold font-mono flex items-center gap-1 ${
              eligStatus === 'ELIGIBLE'
                ? 'bg-emerald-950/60 text-brand-emerald border border-emerald-800/40'
                : eligStatus === 'INELIGIBLE'
                  ? 'bg-rose-950/60 text-rose-300 border border-rose-800/40'
                  : 'bg-slate-800/80 text-sky-300 border border-slate-700'
            }`}
            title={item.eligibilityReason || ''}
          >
            {eligStatus === 'ELIGIBLE' ? <UserCheck className="w-3 h-3" /> :
              eligStatus === 'INELIGIBLE' ? <Ban className="w-3 h-3" /> : <HelpCircle className="w-3 h-3" />}
            <span>{eligStatus}</span>
          </span>

          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold font-mono bg-brand-emerald/15 text-brand-emerald border border-brand-emerald/30">
            Compatibility: {compatibilityScore}/100
          </span>

          <span className="px-2 py-0.5 rounded-md text-[10px] bg-[#161a26] text-indigo-300 border border-[#23293a]">
            {item.seniorityLevel || (oppType === 'internship' ? 'Internship' : 'Full-time')}
          </span>

          <span className="px-2 py-0.5 rounded-md text-[10px] bg-[#161a26] text-gray-300 border border-[#23293a]">
            {item.workMode || 'Unspecified'}
          </span>

          {item.ppoAvailable && (
            <span className="px-2 py-0.5 rounded-md text-[10px] bg-brand-indigo/15 text-indigo-300 border border-brand-indigo/30 flex items-center gap-1">
              <Award className="w-2.5 h-2.5" />
              <span>PPO</span>
            </span>
          )}
        </div>

        {/* Explicit Employer Metadata Grid (zero invented placeholders) */}
        <div className="mt-3 p-2.5 rounded-lg bg-[#0d1018] border border-[#1a1f2e] space-y-1 text-[11px]">
          <div className="flex justify-between gap-2">
            <span className="text-gray-400">Comp/Stipend:</span>
            <span className="text-gray-200 font-medium truncate">{formatCompensation(item)}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-gray-400">Experience:</span>
            <span className="text-gray-300 truncate">{formatExperience(item)}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-gray-400">Batch:</span>
            <span className="text-gray-300 font-mono truncate">{formatBatch(item)}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-gray-400">Posted / Due:</span>
            <span className="text-gray-300 font-mono truncate">
              {formatPostedDate(item)} · {dm.hasDeadline ? `${dm.urgencyLabel} (${dm.displayIST})` : 'Deadline not specified'}
            </span>
          </div>
        </div>

        {/* Disclosed Skills tags (only rendered if genuinely extracted) */}
        {item.skills && item.skills.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2.5">
            {item.skills.slice(0, 4).map((skill, i) => (
              <span key={i} className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#0f121b] text-gray-300 border border-[#1b202e]">
                {skill}
              </span>
            ))}
          </div>
        )}

        {/* Source, Destination & Last Verification Time */}
        <div className="flex items-center justify-between text-[10px] text-gray-400 font-mono mt-2.5 bg-[#0e1018] px-2 py-1.5 rounded border border-[#1b202e] gap-2">
          <span className="flex items-center space-x-1 truncate">
            <Globe className="w-3 h-3 text-gray-400 shrink-0" />
            <span className="truncate">{destDomain}</span>
          </span>
          <span className="truncate shrink-0 text-gray-400" title={`Source: ${item.source} | Last Verified: ${formatLastVerified(item)}`}>
            {item.source} · {formatLastVerified(item)}
          </span>
        </div>
      </div>

      {/* Footer Buttons */}
      <div className="flex items-center space-x-2 pt-2 border-t border-[#1a1f2e]">
        <button
          onClick={() => onOpenItem(item, oppType)}
          className="flex-1 py-1.5 rounded-lg bg-[#181d2c] hover:bg-[#22293d] text-xs font-medium text-white transition-colors"
        >
          Details
        </button>

        {onCreateTailoredResume && (
          <button
            onClick={() => onCreateTailoredResume(item)}
            className="py-1.5 px-2.5 rounded-lg bg-brand-emerald/10 border border-brand-emerald/30 hover:border-brand-emerald text-brand-emerald text-[11px] font-semibold transition-colors flex items-center gap-1"
            title="Create Tailored Resume for this role"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Tailor</span>
          </button>
        )}

        <button
          onClick={() => onTrackApplication(item, oppType)}
          className="py-1.5 px-2.5 rounded-lg bg-brand-indigo/15 border border-brand-indigo/30 hover:border-brand-indigo text-indigo-300 text-xs font-medium transition-colors"
          title="Track in Pipeline"
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
        </button>

        {target.isDisabled ? (
          <button
            disabled
            className="py-1.5 px-3 rounded-lg bg-gray-800 text-gray-500 text-xs cursor-not-allowed flex items-center gap-1"
            title={target.reason}
          >
            <XCircle className="w-3.5 h-3.5" />
            <span>{target.label}</span>
          </button>
        ) : onApplyNow ? (
          <button
            onClick={() => onApplyNow(item, target)}
            className="py-1.5 px-3 rounded-lg bg-brand-emerald text-black text-xs font-semibold hover:bg-emerald-400 transition-colors flex items-center gap-1"
            title={target.reason}
          >
            <span>{target.label}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        ) : (
          <a
            href={target.targetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="py-1.5 px-3 rounded-lg bg-brand-emerald text-black text-xs font-semibold hover:bg-emerald-400 transition-colors flex items-center gap-1"
            title={target.reason}
          >
            <span>{target.label}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>
    </div>
  );
});

export default OpportunityCard;
