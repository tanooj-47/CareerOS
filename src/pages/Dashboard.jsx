import React from 'react';
import {
  Briefcase, GraduationCap, CheckCircle2, Bookmark,
  TrendingUp, Award, Calendar, Sparkles, ArrowRight, ShieldCheck,
  Clock, MapPin, AlertCircle, RefreshCw, Globe, HelpCircle, UserCheck, Ban, FileText, ExternalLink
} from 'lucide-react';
import ClosingSoonSection from '../components/ClosingSoonSection.jsx';
import DeadlineRemindersBanner from '../components/DeadlineRemindersBanner.jsx';
import { getDeadlineBadgeInfo, getVerifiedApplicationTarget } from '../utils/opportunityHelpers.js';

export default function Dashboard({
  stats,
  recommendations,
  profile,
  jobs = [],
  internships = [],
  reminders = [],
  onNavigateTab,
  onOpenItem,
  onToggleSave,
  onSyncSources,
  onOpenSourceCoverage,
  onApplyNow,
  onOpenApplyPrep,
  onCreateTailoredResume,
  onDismissReminder,
  isSyncing = false,
  lastSyncTime = null
}) {
  const allOpportunities = [...internships, ...jobs];
  const stageCounts = stats?.stageCounts || {};
  const verStats = stats?.verificationStats || {};
  const eligStats = stats?.eligibilityStats || {};

  return (
    <div className="space-y-6 pb-12">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#121624] via-[#151a2d] to-[#121624] border border-[#22283d] p-6 shadow-xl">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 text-xs text-brand-emerald font-semibold uppercase tracking-wider mb-1">
              <Sparkles className="w-4 h-4" />
              <span>Career Intelligence & ATS Discovery Engine Active</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight font-serif">
              Welcome back, {profile?.name || 'Candidate'}
            </h1>
            <p className="text-xs text-gray-400 mt-1 max-w-2xl">
              {profile?.degree || 'BTech Computer Science and Engineering'} · {profile?.institution || 'Institution not set'} · Expected Graduation: {profile?.graduationMonth || 'June'} {profile?.graduationYear || '2027'}{profile?.cgpa ? ` · CGPA: ${profile.cgpa}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenSourceCoverage && (
              <button
                onClick={onOpenSourceCoverage}
                className="px-3.5 py-2 rounded-lg bg-[#141824] border border-[#2a344d] hover:border-brand-emerald text-xs font-medium text-sky-300 hover:text-white transition-all flex items-center gap-1.5"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Source Coverage</span>
              </button>
            )}
            {onSyncSources && (
              <button
                onClick={onSyncSources}
                disabled={isSyncing}
                className="px-3.5 py-2 rounded-lg bg-[#141824] border border-[#2a344d] hover:border-brand-emerald text-xs font-medium text-gray-300 hover:text-white transition-all flex items-center gap-1.5 disabled:opacity-50"
                title="Sync latest vacancies from Greenhouse, Lever and official portals"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-brand-emerald ${isSyncing ? 'animate-spin' : ''}`} />
                <span>{isSyncing ? 'Syncing...' : 'Refresh Sources'}</span>
              </button>
            )}

            <button
              onClick={() => onNavigateTab('profile')}
              className="px-3.5 py-2 rounded-lg bg-[#1a2030] border border-[#2a344d] hover:border-brand-emerald text-xs font-medium text-white transition-all"
            >
              Edit Profile
            </button>

            <button
              onClick={() => onNavigateTab('applications')}
              className="px-4 py-2 rounded-lg bg-brand-emerald text-black text-xs font-semibold hover:bg-emerald-400 transition-all shadow-md shadow-emerald-500/20 flex items-center gap-1.5"
            >
              <span>View Pipeline</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Real Database Overview Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] hover:border-[#2f374a] transition-all">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-[11px] font-medium">Verified Active</span>
            <ShieldCheck className="w-4 h-4 text-brand-emerald" />
          </div>
          <div className="text-2xl font-bold text-white">{verStats?.verifiedActive ?? 0}</div>
          <div className="text-[10px] text-gray-400 mt-1">
            {stats?.totalOpportunities ?? 0} total indexed · {verStats?.unknown ?? 0} unknown
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] hover:border-[#2f374a] transition-all">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-[11px] font-medium">Confirmed Eligible</span>
            <UserCheck className="w-4 h-4 text-brand-emerald" />
          </div>
          <div className="text-2xl font-bold text-brand-emerald">{eligStats?.eligible ?? 0}</div>
          <div className="text-[10px] text-gray-400 mt-1">
            {eligStats?.unknown ?? 0} unknown eligibility
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] hover:border-[#2f374a] transition-all">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-[11px] font-medium">High Compatibility</span>
            <Sparkles className="w-4 h-4 text-brand-indigo" />
          </div>
          <div className="text-2xl font-bold text-white">{stats?.highCompatibilityCount ?? 0}</div>
          <div className="text-[10px] text-gray-400 mt-1">
            Score ≥ 70/100 active tech
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] hover:border-[#2f374a] transition-all">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-[11px] font-medium">Internships</span>
            <GraduationCap className="w-4 h-4 text-brand-blue" />
          </div>
          <div className="text-2xl font-bold text-white">{stats?.totalInternships ?? 0}</div>
          <div className="text-[10px] text-gray-400 mt-1">
            {stats?.newlyDiscoveredCount ?? 0} newly discovered (7d)
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] hover:border-[#2f374a] transition-all">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-[11px] font-medium">In Progress</span>
            <TrendingUp className="w-4 h-4 text-brand-amber" />
          </div>
          <div className="text-2xl font-bold text-white">{stats?.applicationsInProgress ?? 0}</div>
          <div className="text-[10px] text-gray-400 mt-1">
            {stats?.interviewsScheduled ?? 0} interviews scheduled
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] hover:border-[#2f374a] transition-all">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-[11px] font-medium">Deadlines Ahead</span>
            <Calendar className="w-4 h-4 text-brand-violet" />
          </div>
          <div className="text-2xl font-bold text-white">{stats?.upcomingDeadlinesCount ?? 0}</div>
          <div className="text-[10px] text-gray-400 mt-1">
            Disclosed employer deadlines
          </div>
        </div>
      </div>

      {/* In-App Deadline Reminders & Closing Soon */}
      <DeadlineRemindersBanner
        reminders={reminders}
        onApplyNow={onApplyNow}
        onDismissReminder={onDismissReminder}
        onOpenOpportunityById={(oppId) => {
          const found = allOpportunities.find(o => o.id === oppId);
          if (found) onOpenItem?.(found, found.opportunityType || 'job');
        }}
      />

      <ClosingSoonSection
        opportunities={allOpportunities}
        onOpenItem={onOpenItem}
        onApplyNow={onApplyNow}
        onOpenApplyPrep={onOpenApplyPrep}
        onCreateTailoredResume={onCreateTailoredResume}
      />

      {/* Main Grid: Priority Recommendations & Pipeline */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Priority Actionable Recommendations */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-brand-emerald" />
                <span>Priority Actionable Recommendations</span>
              </h2>
              <p className="text-[11px] text-gray-400 mt-0.5">
                Ranked by verification status, eligibility, role relevance, and uncapped compatibility for {profile?.graduationMonth || 'June'} {profile?.graduationYear || '2027'}.
              </p>
            </div>
            <div className="flex items-center space-x-3">
              <button
                onClick={() => onNavigateTab('internships')}
                className="text-xs text-indigo-300 hover:underline font-medium"
              >
                Internships
              </button>
              <button
                onClick={() => onNavigateTab('jobs')}
                className="text-xs text-brand-emerald hover:underline font-medium"
              >
                Browse Jobs
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {(recommendations?.topMatches || []).slice(0, 6).map((rec) => {
              let destDomain = rec.destinationDomain || null;
              if (!destDomain && (rec.actualApplicationUrl || rec.originalListingUrl)) {
                try { destDomain = new URL(rec.actualApplicationUrl || rec.originalListingUrl).hostname; } catch (e) { destDomain = null; }
              }
              const eligStatus = rec.eligibilityStatus || 'UNKNOWN';
              const compScore = rec.compatibilityScore ?? rec.matchScore ?? 0;

              return (
                <div
                  key={rec.id}
                  className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] hover:border-[#2a3347] transition-all flex flex-col sm:flex-row justify-between gap-4 group"
                >
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                      <span className="text-xs font-semibold text-brand-emerald">{rec.company}</span>
                      {rec.seniorityLevel && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#171c2b] text-indigo-300 border border-[#242c40]">
                          {rec.seniorityLevel}
                        </span>
                      )}
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#171c2b] text-gray-300 border border-[#242c40]">
                        {rec.workMode || 'Unspecified'}
                      </span>

                      {/* Independent Eligibility Pill */}
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold font-mono flex items-center gap-1 ${
                        eligStatus === 'ELIGIBLE'
                          ? 'bg-emerald-950/50 text-brand-emerald border border-emerald-800/40'
                          : eligStatus === 'INELIGIBLE'
                            ? 'bg-rose-950/50 text-rose-300 border border-rose-800/40'
                            : 'bg-slate-800/70 text-sky-300 border border-slate-700'
                      }`}>
                        {eligStatus === 'ELIGIBLE' ? <UserCheck className="w-3 h-3" /> :
                          eligStatus === 'INELIGIBLE' ? <Ban className="w-3 h-3" /> : <HelpCircle className="w-3 h-3" />}
                        <span>Eligibility: {eligStatus}</span>
                      </span>

                      {/* Uncapped Compatibility Score */}
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-brand-emerald/10 text-brand-emerald border border-brand-emerald/20 font-bold font-mono">
                        Compatibility: {compScore}/100
                      </span>

                      {/* Verification Status */}
                      {rec.verificationStatus === 'VERIFIED_ACTIVE' && (
                        <span className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full bg-brand-emerald/10 text-brand-emerald border border-brand-emerald/20">
                          <ShieldCheck className="w-3 h-3 text-brand-emerald" />
                          <span>Active</span>
                        </span>
                      )}
                      {rec.verificationStatus === 'UNKNOWN' && (
                        <span className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full bg-sky-950/40 text-sky-400 border border-sky-800/30">
                          <HelpCircle className="w-3 h-3" />
                          <span>Unknown Verify</span>
                        </span>
                      )}
                    </div>

                    <h3
                      onClick={() => onOpenItem(rec, rec.opportunityType || rec.type)}
                      className="text-sm font-bold text-white hover:text-brand-emerald cursor-pointer transition-colors"
                    >
                      {rec.title}
                    </h3>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-400">
                      <span className="text-gray-300 font-medium">{rec.compensation || 'Not disclosed'}</span>
                      <span>•</span>
                      <span className="flex items-center"><MapPin className="w-3 h-3 mr-1 text-gray-400" />{rec.location || 'Location not specified'}</span>
                      <span>•</span>
                      <span className="flex items-center text-gray-400"><Globe className="w-3 h-3 mr-1" />{destDomain || 'Destination not verified'}</span>
                    </div>

                    {/* Transparent Separated Reasoning Box */}
                    <div className="p-2.5 rounded-lg bg-[#0e1018] border border-[#1a1f2e] space-y-1 text-[11px]">
                      <div className="text-gray-200 font-medium flex items-start gap-1.5">
                        <UserCheck className="w-3.5 h-3.5 text-brand-emerald shrink-0 mt-0.5" />
                        <span>{rec.eligibilityReason || rec.reasons?.[0]}</span>
                      </div>
                      {rec.compatibilityReasons && rec.compatibilityReasons.length > 0 && (
                        <div className="text-gray-400 flex items-start gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-indigo-400 shrink-0 mt-0.5" />
                          <span>{rec.compatibilityReasons.join(' ')}</span>
                        </div>
                      )}
                      {rec.missingSkills && rec.missingSkills.length > 0 && (
                        <div className="text-gray-400 flex items-center gap-1.5">
                          <AlertCircle className="w-3.5 h-3.5 text-brand-amber shrink-0" />
                          <span>Skill gap: <strong className="text-gray-300 font-mono">{rec.missingSkills.join(', ')}</strong></span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex sm:flex-col justify-end items-end gap-2 shrink-0">
                    <button
                      onClick={() => onOpenItem(rec, rec.opportunityType || rec.type)}
                      className="px-3 py-1.5 rounded-lg bg-[#181d2c] hover:bg-[#20273a] text-xs font-medium text-white transition-colors"
                    >
                      View Details
                    </button>
                    <button
                      onClick={() => onToggleSave(rec.id, rec.opportunityType || rec.type)}
                      className={`p-2 rounded-lg border transition-colors ${
                        rec.isSaved
                          ? 'bg-brand-emerald/15 border-brand-emerald text-brand-emerald'
                          : 'bg-[#141824] border-[#1f2430] text-gray-400 hover:text-white'
                      }`}
                    >
                      <Bookmark className="w-3.5 h-3.5 fill-current" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Col: Pipeline Stage Snapshot & Live Upcoming Deadlines */}
        <div className="space-y-6">
          {/* Application Pipeline Stages */}
          <div className="p-5 rounded-xl bg-[#111420] border border-[#1f2430] space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold text-white uppercase tracking-wider">
                Application Pipeline ({stats?.totalApplications ?? 0})
              </h2>
              <button
                onClick={() => onNavigateTab('applications')}
                className="text-xs text-brand-emerald hover:underline font-medium"
              >
                Kanban
              </button>
            </div>

            <div className="space-y-2">
              {[
                { stage: 'Saved', count: stageCounts.Saved || 0, color: 'bg-slate-400' },
                { stage: 'Interested', count: stageCounts.Interested || 0, color: 'bg-gray-500' },
                { stage: 'Applied', count: stageCounts.Applied || 0, color: 'bg-brand-blue' },
                { stage: 'Assessment', count: stageCounts.Assessment || 0, color: 'bg-brand-amber' },
                { stage: 'Interview', count: (stageCounts.Interview || 0) + (stageCounts['HR Round'] || 0), color: 'bg-brand-violet' },
                { stage: 'Offer', count: stageCounts.Offer || 0, color: 'bg-brand-emerald' }
              ].map((s) => (
                <div key={s.stage} className="flex items-center justify-between text-xs py-1">
                  <div className="flex items-center space-x-2">
                    <span className={`w-2 h-2 rounded-full ${s.color}`}></span>
                    <span className="text-gray-300">{s.stage}</span>
                  </div>
                  <span className="font-mono font-semibold text-white px-2 py-0.5 rounded bg-[#161a26]">
                    {s.count}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Upcoming Disclosed Deadlines (Real DB Data Only) */}
          <div className="p-5 rounded-xl bg-[#111420] border border-[#1f2430] space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-brand-amber" />
                <span>Upcoming Deadlines</span>
              </h2>
              <span className="text-[10px] text-gray-400 font-mono">{stats?.upcomingDeadlinesCount ?? 0} total</span>
            </div>

            <div className="space-y-2.5 text-xs">
              {(stats?.upcomingDeadlines || []).length === 0 ? (
                <div className="p-3 rounded-lg bg-[#141824] border border-[#1f2430] text-gray-400 text-[11px]">
                  No explicit upcoming deadlines disclosed in currently indexed opportunities.
                </div>
              ) : (
                stats.upcomingDeadlines.map((dl) => {
                  const dm = getDeadlineBadgeInfo(dl);
                  const target = getVerifiedApplicationTarget(dl);
                  const isApp = dl.source === 'application';
                  const stage = dl.stage || dl.linkedApplicationStage || null;
                  const isCompletedOutcome = ['Offer', 'Rejected', 'Withdrawn'].includes(stage);
                  const isSubmittedStage = ['Applied', 'Assessment', 'Interview', 'HR Round'].includes(stage);

                  let actionLabel = target.label;
                  let actionKind = 'apply'; // 'apply' | 'continue' | 'view_app' | 'view_details' | 'unavailable'
                  if (isApp && isCompletedOutcome) {
                    actionLabel = 'View Details';
                    actionKind = 'view_details';
                  } else if ((isApp || dl.linkedApplicationStage) && isSubmittedStage) {
                    actionLabel = 'View Application';
                    actionKind = 'view_app';
                  } else if (dl.hasIntent) {
                    actionLabel = 'Continue Application';
                    actionKind = target.isDisabled ? 'unavailable' : 'continue';
                  } else if (target.isDisabled) {
                    actionLabel = 'Link Unavailable';
                    actionKind = 'unavailable';
                  } else {
                    actionLabel = target.isFallbackOnly ? 'View Posting' : 'Apply Now';
                    actionKind = 'apply';
                  }

                  return (
                    <div key={`${dl.source}_${dl.id}`} className="p-3 rounded-lg bg-[#141824] border-l-2 border-brand-amber space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-white line-clamp-1">{dl.company} — {dl.title}</div>
                          <div className="text-[11px] text-gray-400 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono">
                            <span>Due: {dm.hasDeadline ? dm.displayIST : dl.deadline}</span>
                            {dm.hasDeadline && (
                              <span className="text-amber-300">• {dm.urgencyLabel}</span>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-col items-end shrink-0 gap-0.5">
                          <span className="text-[10px] text-brand-amber uppercase font-mono">{dl.source}</span>
                          {stage && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#1d2334] text-gray-300 font-mono">
                              {stage}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        {actionKind === 'view_details' || actionKind === 'view_app' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => onNavigateTab('applications')}
                              className="flex-1 py-1.5 px-2.5 rounded bg-[#1b2234] hover:bg-[#242d45] border border-[#2c3652] text-indigo-300 text-[11px] font-semibold text-center"
                            >
                              {actionLabel}
                            </button>
                            {!target.isDisabled && target.targetUrl && (
                              <a
                                href={target.targetUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="py-1.5 px-2.5 rounded bg-[#161a26] hover:bg-[#1f2638] border border-[#262f46] text-gray-200 text-[11px] inline-flex items-center gap-1"
                                title="Open Employer Page"
                              >
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </>
                        ) : actionKind === 'unavailable' ? (
                          <span
                            className="flex-1 py-1.5 px-2.5 rounded bg-gray-800/70 text-gray-400 text-[11px] text-center border border-gray-700/60"
                            title={target.reason}
                          >
                            Link Unavailable
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onApplyNow?.(dl, target)}
                            title={target.reason}
                            className="flex-1 py-1.5 px-2.5 rounded bg-brand-emerald text-black hover:bg-emerald-400 text-[11px] font-semibold inline-flex items-center justify-center gap-1"
                          >
                            <span>{actionLabel}</span>
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Source Sync Status Card */}
          <div className="p-5 rounded-xl bg-[#111420] border border-[#1f2430] space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-brand-emerald" />
                <span>Verification & Health</span>
              </h2>
              {lastSyncTime && (
                <span className="text-[10px] text-gray-400 font-mono">
                  {new Date(lastSyncTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              )}
            </div>
            <div className="text-xs text-gray-300 space-y-1.5 font-mono">
              <div className="flex justify-between">
                <span className="text-gray-400">VERIFIED_ACTIVE:</span>
                <span className="text-brand-emerald">{verStats?.verifiedActive ?? 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">UNKNOWN:</span>
                <span className="text-sky-400">{verStats?.unknown ?? 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">CLOSED / EXPIRED:</span>
                <span className="text-amber-400">{(verStats?.verifiedClosed ?? 0) + (verStats?.expired ?? 0)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">BROKEN_LINK:</span>
                <span className="text-rose-400">{verStats?.brokenLinks ?? 0}</span>
              </div>
            </div>
          </div>

          {/* Recent Activity Log */}
          <div className="p-5 rounded-xl bg-[#111420] border border-[#1f2430] space-y-3">
            <h2 className="text-xs font-bold text-white uppercase tracking-wider">
              Recent Activity
            </h2>
            <div className="space-y-2">
              {(stats?.recentActivity || []).slice(0, 4).map((act) => (
                <div key={act.id} className="text-xs text-gray-300 py-1 border-b border-[#1a1f2e] last:border-0 flex items-start space-x-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-emerald mt-1.5 shrink-0"></span>
                  <div className="flex-1">
                    <span className="font-semibold text-white">{act.action}</span>: {act.title}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Real Database Resume Intelligence & Tailoring Telemetry */}
      <div className="p-5 rounded-2xl bg-[#111420] border border-[#1f2430] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <FileText className="w-4 h-4 text-brand-emerald" />
              <span>Resume Intelligence &amp; Submission Snapshots</span>
            </h2>
            <p className="text-[11px] text-gray-400 mt-0.5">
              Live database counts of immutable originals, active tailored working copies, and archived application submissions.
            </p>
          </div>
          <button
            onClick={() => onNavigateTab('resume')}
            className="px-3 py-1.5 rounded-lg bg-[#161a26] border border-[#23293a] hover:border-brand-emerald text-xs font-semibold text-brand-emerald"
          >
            Open Resume Studio
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-[#0d1018] border border-[#1b202e]">
            <div className="text-[11px] text-gray-400">Original Resumes Stored</div>
            <div className="text-xl font-bold font-mono text-white mt-1">{stats?.resumeMetrics?.originalCount ?? 0}</div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#0d1018] border border-[#1b202e]">
            <div className="text-[11px] text-gray-400">Tailored Copies In Progress</div>
            <div className="text-xl font-bold font-mono text-sky-400 mt-1">{stats?.resumeMetrics?.tailoredInProgressCount ?? 0}</div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#0d1018] border border-[#1b202e]">
            <div className="text-[11px] text-gray-400">Submitted With Recorded Resume</div>
            <div className="text-xl font-bold font-mono text-brand-emerald mt-1">{stats?.resumeMetrics?.applicationsWithRecordedResume ?? 0}</div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#0d1018] border border-[#1b202e]">
            <div className="text-[11px] text-gray-400">Average Estimated ATS Score</div>
            <div className="text-xl font-bold font-mono text-white mt-1">
              {stats?.resumeMetrics?.averageAtsScore != null ? `${stats.resumeMetrics.averageAtsScore}/100` : 'No scores yet'}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          <div className="p-3.5 rounded-xl bg-[#0d1018] border border-[#1b202e] space-y-2">
            <div className="font-semibold text-gray-300 uppercase tracking-wider text-[10px]">Recently Edited Tailored Resumes</div>
            {(stats?.resumeMetrics?.recentlyEditedTailored || []).length === 0 ? (
              <div className="text-gray-500 text-[11px]">No tailored resumes created yet. Click &ldquo;Tailor&rdquo; on any job to start.</div>
            ) : (
              stats.resumeMetrics.recentlyEditedTailored.map(t => (
                <div key={t.id} className="flex items-center justify-between gap-2 py-1 border-b border-[#181e2c] last:border-0">
                  <div className="min-w-0">
                    <div className="font-medium text-white truncate">{t.company} — {t.jobTitle}</div>
                    <div className="text-[10px] text-gray-500 font-mono truncate">{t.filename} ({t.lifecycleStatus})</div>
                  </div>
                  <span className="font-mono font-bold text-brand-emerald shrink-0">{t.tailoredScore}/100</span>
                </div>
              ))
            )}
          </div>

          <div className="p-3.5 rounded-xl bg-[#0d1018] border border-[#1b202e] space-y-2">
            <div className="font-semibold text-gray-300 uppercase tracking-wider text-[10px]">Recent Applications &amp; Resume Records</div>
            {(stats?.resumeMetrics?.recentApplications || []).length === 0 ? (
              <div className="text-gray-500 text-[11px]">No tracked applications in pipeline yet.</div>
            ) : (
              stats.resumeMetrics.recentApplications.map(a => (
                <div key={a.id} className="flex items-center justify-between gap-2 py-1 border-b border-[#181e2c] last:border-0">
                  <div className="min-w-0">
                    <div className="font-medium text-white truncate">{a.company} — {a.title}</div>
                    <div className="text-[10px] text-gray-400 truncate">
                      {a.stage} &bull; {a.submittedResumeFilename ? `Resume: ${a.submittedResumeFilename}` : 'Resume: Not recorded'}
                    </div>
                  </div>
                  {a.submittedAtsScore != null && (
                    <span className="font-mono text-[11px] text-brand-emerald shrink-0">{a.submittedAtsScore}/100</span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Real Database Preparation, Revision & Daily Challenge Telemetry */}
      {stats?.prepAnalytics && (
        <div className="p-5 rounded-2xl bg-[#111420] border border-[#1f2430] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-brand-emerald" />
                <span>Preparation, Curriculum &amp; 3-Day Revision Telemetry</span>
              </h2>
              <p className="text-[11px] text-gray-400 mt-0.5">
                Live progress from your active DSA, CS Fundamentals, System Design plans, Daily Challenges, and Applied Job Prep.
              </p>
            </div>
            <button
              onClick={() => onNavigateTab('interview-prep')}
              className="px-3 py-1.5 rounded-lg bg-brand-emerald text-black text-xs font-semibold hover:bg-emerald-400 flex items-center gap-1"
            >
              <span>Open Prep Workspace</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-[#0d1018] border border-[#1b202e]">
              <div className="text-[10px] text-gray-400 uppercase font-mono">DSA Topics</div>
              <div className="text-lg font-bold text-brand-emerald mt-0.5">
                {stats.prepAnalytics.dsaProgress?.completed || 0}/{stats.prepAnalytics.dsaProgress?.total || 0}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#0d1018] border border-[#1b202e]">
              <div className="text-[10px] text-gray-400 uppercase font-mono">CS Topics</div>
              <div className="text-lg font-bold text-sky-300 mt-0.5">
                {stats.prepAnalytics.csProgress?.completed || 0}/{stats.prepAnalytics.csProgress?.total || 0}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#0d1018] border border-[#1b202e]">
              <div className="text-[10px] text-gray-400 uppercase font-mono">System Design</div>
              <div className="text-lg font-bold text-indigo-300 mt-0.5">
                {stats.prepAnalytics.systemDesignProgress?.completed || 0}/{stats.prepAnalytics.systemDesignProgress?.total || 0}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#0d1018] border border-[#1b202e]">
              <div className="text-[10px] text-gray-400 uppercase font-mono">Challenge Streak</div>
              <div className="text-lg font-bold text-white mt-0.5">{stats.prepAnalytics.dailyChallengeStreak || 0}d</div>
            </div>
            <div className="p-3 rounded-xl bg-[#0d1018] border border-[#1b202e]">
              <div className="text-[10px] text-gray-400 uppercase font-mono">Due Revisions</div>
              <div className="text-lg font-bold text-amber-300 mt-0.5">
                {(stats.prepAnalytics.revisions?.dueToday || 0) + (stats.prepAnalytics.revisions?.overdue || 0)}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
