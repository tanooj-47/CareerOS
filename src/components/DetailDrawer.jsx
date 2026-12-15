import React from 'react';
import {
  X, ExternalLink, Bookmark, CheckCircle2, Clock, MapPin,
  Briefcase, ShieldCheck, AlertTriangle, XCircle, HelpCircle,
  Globe, Sparkles, Calendar, UserCheck, Ban, FileText
} from 'lucide-react';
import { getDeadlineBadgeInfo, getVerifiedApplicationTarget } from '../utils/opportunityHelpers.js';

export default function DetailDrawer({
  item,
  type = "job",
  isOpen,
  onClose,
  onToggleSave,
  onTrackApplication,
  onCreateTailoredResume,
  onApplyNow,
  onOpenApplyPrep
}) {
  if (!isOpen || !item) return null;

  const isJob = type === "job" || item.opportunityType === "job";
  const status = item.verificationStatus || 'UNKNOWN';
  const eligibilityStatus = item.eligibilityStatus || 'UNKNOWN';
  const compatibilityScore = item.compatibilityScore ?? item.matchScore ?? 0;

  const dm = getDeadlineBadgeInfo(item);
  const target = getVerifiedApplicationTarget(item);
  const isBroken = status === 'BROKEN_LINK';
  const isClosed = status === 'VERIFIED_CLOSED' || status === 'EXPIRED' || dm.isExpired;
  const isUnknown = status === 'UNKNOWN' || status === 'PENDING_VERIFICATION' || status === 'NEEDS_REVIEW';
  const isVerifiedActive = status === 'VERIFIED_ACTIVE';

  let destinationDomain = item.destinationDomain || null;
  if (!destinationDomain && (item.actualApplicationUrl || item.originalListingUrl)) {
    try {
      destinationDomain = new URL(item.actualApplicationUrl || item.originalListingUrl).hostname;
    } catch (e) {
      destinationDomain = null;
    }
  }

  const lastVerifiedLabel = item.lastVerified
    ? new Date(item.lastVerified).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
    : 'Destination not verified';

  const compensationText = item.compensation ||
    (isJob && item.salaryMax ? `${item.salaryMin} - ${item.salaryMax} ${item.salaryCurrency || 'LPA'}` :
      item.stipendMax ? `₹${item.stipendMin?.toLocaleString()} - ₹${item.stipendMax?.toLocaleString()} / mo` : 'Not disclosed');

  const experienceText = item.experience || 'Experience requirement not specified';
  const batchText = (item.graduationBatchEligibility && item.graduationBatchEligibility.length > 0)
    ? item.graduationBatchEligibility.join(', ')
    : (item.batch || 'Batch requirement not specified');
  const deadlineText = item.deadline || 'Deadline not specified';
  const postedText = item.postedDate || 'Not disclosed';

  const breakdown = item.compatibilityBreakdown;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/60 backdrop-blur-sm flex justify-end">
      <div className="w-full max-w-2xl bg-[#0f121b] border-l border-[#1f2430] h-full overflow-y-auto p-6 flex flex-col shadow-2xl animate-in slide-in-from-right duration-200">
        {/* Drawer Header */}
        <div className="flex items-start justify-between pb-5 border-b border-[#1f2430]">
          <div className="flex items-center space-x-3.5">
            <div className="w-12 h-12 rounded-xl bg-[#161a26] border border-[#23293a] p-1 flex items-center justify-center shrink-0">
              {item.companyLogo ? (
                <img src={item.companyLogo} alt={item.company} className="w-full h-full object-cover rounded-lg" />
              ) : (
                <Briefcase className="w-6 h-6 text-brand-emerald" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-brand-emerald uppercase tracking-wider">{item.company}</span>
                {item.seniorityLevel && (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-[#182032] text-indigo-300 border border-indigo-900/40 font-medium">
                    {item.seniorityLevel}
                  </span>
                )}
                {item.source && (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-[#1a2030] text-gray-300 border border-[#262e42] font-mono">
                    Source: {item.source}
                  </span>
                )}
              </div>
              <h2 className="text-lg font-bold text-white tracking-tight mt-0.5">{item.title}</h2>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-400 mt-1">
                <span className="flex items-center"><MapPin className="w-3.5 h-3.5 mr-1 text-gray-400" />{item.location || 'Location not specified'}</span>
                <span>•</span>
                <span className="flex items-center"><Clock className="w-3.5 h-3.5 mr-1 text-gray-400" />{item.workMode || 'Unspecified'}</span>
                <span>•</span>
                <span>{isJob ? 'Full-time Role' : 'Internship'}</span>
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-[#1a2030] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Verification Status & Destination Domain Preview */}
        <div className="mt-4 p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs bg-[#131622] border-[#222838]">
          <div className="flex items-center space-x-2">
            {isVerifiedActive && (
              <span className="flex items-center gap-1.5 text-brand-emerald font-semibold">
                <ShieldCheck className="w-4 h-4 text-brand-emerald" />
                <span>VERIFIED_ACTIVE</span>
              </span>
            )}
            {isClosed && (
              <span className="flex items-center gap-1.5 text-brand-amber font-semibold">
                <AlertTriangle className="w-4 h-4 text-brand-amber" />
                <span>{status} (No longer open)</span>
              </span>
            )}
            {isBroken && (
              <span className="flex items-center gap-1.5 text-brand-rose font-semibold">
                <XCircle className="w-4 h-4 text-brand-rose" />
                <span>BROKEN_LINK (404 / Unreachable)</span>
              </span>
            )}
            {isUnknown && (
              <span className="flex items-center gap-1.5 text-sky-400 font-medium">
                <HelpCircle className="w-4 h-4 text-sky-400" />
                <span>{status === 'UNKNOWN' ? 'UNKNOWN (Destination not auto-verified / Bot-safe)' : status}</span>
              </span>
            )}
          </div>

          <div className="flex flex-col sm:items-end text-[11px] text-gray-300 font-mono">
            <span className="flex items-center space-x-1.5">
              <Globe className="w-3.5 h-3.5 text-gray-400" />
              <span>Destination: <strong>{destinationDomain || 'Not specified'}</strong></span>
            </span>
            <span className="text-[10px] text-gray-400 mt-0.5">Last verified: {lastVerifiedLabel}</span>
          </div>
        </div>

        {/* Highlight Grid: Honest Disclosed Data */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 my-4">
          <div className="p-3 rounded-lg bg-[#141824] border border-[#1f2430]">
            <span className="text-[11px] text-gray-400 block font-medium">{isJob ? "Compensation" : "Monthly Stipend"}</span>
            <span className="text-xs font-bold text-white mt-0.5 block">{compensationText}</span>
          </div>

          <div className="p-3 rounded-lg bg-[#141824] border border-[#1f2430]">
            <span className="text-[11px] text-gray-400 block font-medium">Experience Required</span>
            <span className="text-xs font-bold text-white mt-0.5 block">{experienceText}</span>
          </div>

          <div className="p-3 rounded-lg bg-[#141824] border border-[#1f2430]">
            <span className="text-[11px] text-gray-400 block font-medium">Graduation Batch</span>
            <span className="text-xs font-bold text-brand-emerald mt-0.5 block font-mono">{batchText}</span>
          </div>

          <div className="p-3 rounded-lg bg-[#141824] border border-[#1f2430]">
            <span className="text-[11px] text-gray-400 block font-medium">Employer Posted Date</span>
            <span className="text-xs font-semibold text-gray-200 mt-0.5 block font-mono">{postedText}</span>
          </div>

          <div className="p-3 rounded-lg bg-[#141824] border border-[#1f2430]">
            <span className="text-[11px] text-gray-400 block font-medium">Application Deadline</span>
            <span className="text-xs font-semibold text-brand-amber mt-0.5 block font-mono">{deadlineText}</span>
          </div>

          <div className="p-3 rounded-lg bg-[#141824] border border-[#1f2430]">
            <span className="text-[11px] text-gray-400 block font-medium">CareerOS Discovered</span>
            <span className="text-xs font-semibold text-gray-300 mt-0.5 block font-mono">
              {item.firstDiscovered ? item.firstDiscovered.split('T')[0] : 'Initial catalog'}
            </span>
          </div>
        </div>

        {/* Independent Eligibility vs Compatibility Card */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
          {/* Card A: Mandatory Eligibility */}
          <div className={`p-3.5 rounded-xl border space-y-2 text-xs ${
            eligibilityStatus === 'ELIGIBLE'
              ? 'bg-emerald-950/15 border-emerald-800/40'
              : eligibilityStatus === 'INELIGIBLE'
                ? 'bg-rose-950/15 border-rose-800/40'
                : 'bg-slate-900/40 border-slate-700/40'
          }`}>
            <div className="flex items-center justify-between">
              <span className="font-bold text-white uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                {eligibilityStatus === 'ELIGIBLE' ? <UserCheck className="w-3.5 h-3.5 text-brand-emerald" /> :
                  eligibilityStatus === 'INELIGIBLE' ? <Ban className="w-3.5 h-3.5 text-rose-400" /> :
                    <HelpCircle className="w-3.5 h-3.5 text-sky-400" />}
                <span>Eligibility</span>
              </span>
              <span className={`font-bold font-mono px-2 py-0.5 rounded text-[11px] ${
                eligibilityStatus === 'ELIGIBLE'
                  ? 'bg-brand-emerald/20 text-brand-emerald'
                  : eligibilityStatus === 'INELIGIBLE'
                    ? 'bg-rose-950/60 text-rose-300 border border-rose-800/40'
                    : 'bg-sky-950/60 text-sky-300 border border-sky-800/40'
              }`}>
                {eligibilityStatus}
              </span>
            </div>
            <p className="text-[11px] text-gray-300 leading-relaxed">
              {item.eligibilityReason || item.batchReason || 'Requirements not explicitly stated in listing.'}
            </p>
            {item.eligibilityDetails && (
              <div className="text-[10px] text-gray-400 space-y-0.5 pt-1 border-t border-white/10 font-mono">
                <div>Batch: <span className="text-gray-200">{item.eligibilityDetails.batchStatus}</span></div>
                <div>Experience: <span className="text-gray-200">{item.eligibilityDetails.experienceStatus}</span></div>
                <div>Degree: <span className="text-gray-200">{item.eligibilityDetails.degreeStatus}</span></div>
              </div>
            )}
          </div>

          {/* Card B: Independent Uncapped Compatibility */}
          <div className="p-3.5 rounded-xl bg-[#0e111a] border border-[#1b2233] space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-brand-emerald" />
                <span>Compatibility</span>
              </span>
              <span className="font-bold font-mono px-2 py-0.5 rounded bg-brand-emerald/15 text-brand-emerald border border-brand-emerald/30">
                {compatibilityScore}/100
              </span>
            </div>

            {breakdown ? (
              <div className="space-y-1 text-[10px] font-mono text-gray-300">
                <div className="flex justify-between"><span>Skills Alignment</span><span>{breakdown.skillsScore}/{breakdown.maxSkills}</span></div>
                <div className="flex justify-between"><span>Target Role Fit</span><span>{breakdown.roleScore}/{breakdown.maxRole}</span></div>
                <div className="flex justify-between"><span>Experience Relevance</span><span>{breakdown.experienceScore}/{breakdown.maxExperience}</span></div>
                <div className="flex justify-between"><span>Location & Work Mode</span><span>{breakdown.locationScore}/{breakdown.maxLocation}</span></div>
                <div className="flex justify-between"><span>Academic & Company</span><span>{breakdown.academicScore}/{breakdown.maxAcademic}</span></div>
              </div>
            ) : (
              <div className="text-[11px] text-gray-300">
                {(item.compatibilityReasons || item.reasons || []).slice(0, 2).join(' ')}
              </div>
            )}

            {item.missingSkills && item.missingSkills.length > 0 && (
              <div className="text-[10px] text-gray-400 pt-1 border-t border-[#181e2b]">
                <span>Missing / unverified skills: </span>
                <span className="text-brand-amber font-mono">{item.missingSkills.join(', ')}</span>
              </div>
            )}
          </div>
        </div>

        {/* Action Bar */}
        <div className="flex items-center space-x-2.5 pb-5 border-b border-[#1f2430]">
          {target.isDisabled ? (
            <button
              disabled
              className="flex-1 flex items-center justify-center space-x-2 py-2 px-4 rounded-lg bg-gray-800 text-gray-400 font-semibold text-xs cursor-not-allowed"
              title={target.reason}
            >
              <XCircle className="w-3.5 h-3.5 text-red-400" />
              <span>{target.label} ({status})</span>
            </button>
          ) : onApplyNow ? (
            <button
              onClick={() => onApplyNow(item, target)}
              className="flex-1 flex items-center justify-center space-x-2 py-2 px-4 rounded-lg bg-brand-emerald text-black font-semibold text-xs hover:bg-emerald-400 transition-all shadow-md shadow-emerald-500/20"
              title={target.reason}
            >
              <span>{target.label} on {destinationDomain || 'Employer Portal'}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          ) : (
            <a
              href={target.targetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 flex items-center justify-center space-x-2 py-2 px-4 rounded-lg bg-brand-emerald text-black font-semibold text-xs hover:bg-emerald-400 transition-all shadow-md shadow-emerald-500/20"
            >
              <span>{target.label} on {destinationDomain || 'Employer Portal'}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}

          {onOpenApplyPrep && !target.isDisabled && (
            <button
              onClick={() => onOpenApplyPrep(item)}
              className="flex items-center space-x-1.5 py-2 px-3 rounded-lg bg-[#181d2c] border border-[#2a3347] hover:border-brand-emerald text-gray-200 font-medium text-xs transition-colors"
              title="Prepare resume & review checklist before opening employer form"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-brand-emerald" />
              <span>Prepare</span>
            </button>
          )}

          <button
            onClick={() => onTrackApplication(item, type)}
            className="flex items-center space-x-1.5 py-2 px-3.5 rounded-lg bg-[#181d2c] border border-brand-indigo/30 hover:border-brand-indigo text-indigo-300 font-medium text-xs hover:bg-indigo-950/40 transition-colors"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Track Application</span>
          </button>

          {onCreateTailoredResume && (
            <button
              onClick={() => onCreateTailoredResume(item)}
              className="flex items-center space-x-1.5 py-2 px-3.5 rounded-lg bg-brand-emerald/15 border border-brand-emerald/40 hover:border-brand-emerald text-brand-emerald font-semibold text-xs hover:bg-brand-emerald/25 transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Create Tailored Resume</span>
            </button>
          )}

          <button
            onClick={() => onToggleSave(item.id, type)}
            className={`p-2 rounded-lg border transition-colors ${
              item.isSaved
                ? 'bg-brand-emerald/15 border-brand-emerald text-brand-emerald'
                : 'bg-[#141824] border-[#1f2430] text-gray-400 hover:text-white'
            }`}
            title={item.isSaved ? "Saved" : "Save Opportunity"}
          >
            <Bookmark className="w-4 h-4 fill-current" />
          </button>
        </div>

        {/* Body content */}
        <div className="space-y-6 pt-5 flex-1">
          {/* Original URL reference */}
          {item.originalListingUrl && (
            <div className="text-[11px] text-gray-400 bg-[#131622] px-3 py-2 rounded-lg border border-[#1f2430] flex items-center justify-between gap-2">
              <span className="truncate">Original Listing: <a href={item.originalListingUrl} target="_blank" rel="noopener noreferrer" className="text-brand-emerald hover:underline font-mono">{item.originalListingUrl}</a></span>
            </div>
          )}

          {/* Disclosed Skills */}
          <div>
            <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Disclosed Skills & Keywords</h3>
            {item.skills && item.skills.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {item.skills.map((skill, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 rounded-md text-xs font-mono bg-[#161a26] text-gray-200 border border-[#23293a]"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-gray-400 italic">No specific skills extracted from posting summary; view full posting on employer website.</p>
            )}
          </div>

          {/* Role Description */}
          <div>
            <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Employer Description</h3>
            <p className="text-xs text-gray-300 leading-relaxed bg-[#131622] p-3.5 rounded-lg border border-[#1f2430]">
              {item.description || 'Full job description is hosted directly on the employer ATS link above.'}
            </p>
          </div>

          {/* Responsibilities */}
          {item.responsibilities && item.responsibilities.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Key Responsibilities</h3>
              <ul className="space-y-2">
                {item.responsibilities.map((resp, i) => (
                  <li key={i} className="text-xs text-gray-300 flex items-start space-x-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-brand-emerald mt-1.5 shrink-0"></span>
                    <span>{resp}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Requirements */}
          {item.requirements && item.requirements.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Explicit Candidate Requirements</h3>
              <ul className="space-y-2">
                {item.requirements.map((req, i) => (
                  <li key={i} className="text-xs text-gray-300 flex items-start space-x-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-brand-indigo mt-1.5 shrink-0"></span>
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
