import React from 'react';
import {
  TrendingUp, Target, Zap, RotateCcw, Calendar, AlertTriangle,
  Briefcase, CheckCircle2, ArrowRight, Layers
} from 'lucide-react';

export default function PrepAnalyticsPanel({ analytics, onNavigateSection, onJumpRevision }) {
  if (!analytics) {
    return <div className="p-8 text-center text-xs text-gray-400">Computing live preparation analytics...</div>;
  }

  const tf = analytics.todaysFocus || {};

  return (
    <div className="space-y-6">
      {/* Today's Focus Command Strip */}
      <div className="p-5 rounded-2xl bg-gradient-to-br from-[#121928] to-[#0f131f] border border-brand-emerald/35 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-brand-emerald font-bold">
              Today&apos;s Focus • {analytics.todayLocalDate}
            </span>
            <h2 className="text-base font-bold text-white">Actionable Preparation Priorities</h2>
          </div>
          <span className="text-xs font-mono text-gray-400">
            Active Plans: <strong className="text-white">{analytics.activePlansCount}</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {/* Today's DSA */}
          <div className="p-3.5 rounded-xl bg-[#0d111a] border border-[#1c2538] flex flex-col justify-between gap-2">
            <div>
              <div className="text-[10px] text-brand-emerald font-mono uppercase">Today&apos;s DSA Lesson</div>
              <div className="font-bold text-white mt-1 line-clamp-2">
                {tf.dsaLesson ? `Day ${tf.dsaLesson.dayNumber}: ${tf.dsaLesson.title}` : 'Create a DSA plan or complete pending days'}
              </div>
            </div>
            <button onClick={() => onNavigateSection('dsa_planner')} className="text-left text-[11px] text-sky-300 hover:text-brand-emerald flex items-center gap-1">
              <span>Open DSA Planner</span> <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {/* Today's CS / SD */}
          <div className="p-3.5 rounded-xl bg-[#0d111a] border border-[#1c2538] flex flex-col justify-between gap-2">
            <div>
              <div className="text-[10px] text-sky-300 font-mono uppercase">CS / System Design Next</div>
              <div className="font-bold text-white mt-1 line-clamp-2">
                {tf.csLesson
                  ? `CS Day ${tf.csLesson.dayNumber}: ${tf.csLesson.title}`
                  : tf.sdLesson
                    ? `SD Day ${tf.sdLesson.dayNumber}: ${tf.sdLesson.title}`
                    : 'Configure CS Fundamentals or System Design plan'}
              </div>
            </div>
            <div className="flex gap-3 text-[11px] text-sky-300">
              <button onClick={() => onNavigateSection('cs_fundamentals')} className="hover:text-brand-emerald">CS Plan →</button>
              <button onClick={() => onNavigateSection('system_design')} className="hover:text-brand-emerald">System Design →</button>
            </div>
          </div>

          {/* Due Revisions */}
          <div className="p-3.5 rounded-xl bg-[#0d111a] border border-[#1c2538] flex flex-col justify-between gap-2">
            <div>
              <div className="text-[10px] text-amber-300 font-mono uppercase">Due Spaced Revisions</div>
              <div className="font-bold text-white mt-1">
                {tf.dueRevisionsCount > 0
                  ? `${tf.dueRevisionsCount} revision(s) due right now`
                  : `${analytics.revisions?.upcoming || 0} upcoming (+3d schedule)`}
              </div>
            </div>
            <button onClick={() => onNavigateSection('revisions')} className="text-left text-[11px] text-amber-300 hover:underline flex items-center gap-1">
              <span>Open Revision Center</span> <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {/* Upcoming Applied Interview */}
          <div className="p-3.5 rounded-xl bg-[#0d111a] border border-[#1c2538] flex flex-col justify-between gap-2">
            <div>
              <div className="text-[10px] text-indigo-300 font-mono uppercase">Applied Interview Focus</div>
              <div className="font-bold text-white mt-1 line-clamp-2">
                {tf.topInterviewPrep
                  ? `${tf.topInterviewPrep.company} (${tf.topInterviewPrep.stage})${tf.topInterviewPrep.interviewDate ? ` • ${tf.topInterviewPrep.interviewDate}` : ''}`
                  : 'No active interview-stage application scheduled yet'}
              </div>
            </div>
            <button onClick={() => onNavigateSection('applied_jobs')} className="text-left text-[11px] text-indigo-300 hover:text-brand-emerald flex items-center gap-1">
              <span>Prepare Applied Jobs</span> <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Real Database Progress Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] space-y-2">
          <div className="flex justify-between items-center">
            <span className="font-bold text-white">DSA Curriculum Completion</span>
            <span className="font-mono text-brand-emerald">{analytics.dsaProgress?.completed || 0}/{analytics.dsaProgress?.total || 0}</span>
          </div>
          <div className="h-2 rounded-full bg-[#1a2030] overflow-hidden">
            <div style={{ width: `${analytics.dsaProgress?.percentage || 0}%` }} className="h-full bg-brand-emerald" />
          </div>
          <div className="text-[11px] text-gray-400">All 16 DSA domains tracked via persistent topic ledger</div>
        </div>

        <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] space-y-2">
          <div className="flex justify-between items-center">
            <span className="font-bold text-white">CS Fundamentals Completion</span>
            <span className="font-mono text-sky-300">{analytics.csProgress?.completed || 0}/{analytics.csProgress?.total || 0}</span>
          </div>
          <div className="h-2 rounded-full bg-[#1a2030] overflow-hidden">
            <div style={{ width: `${analytics.csProgress?.percentage || 0}%` }} className="h-full bg-sky-400" />
          </div>
          <div className="text-[11px] text-gray-400">OS, DBMS, Networks, OOP, C++/JS/Py & Software Eng.</div>
        </div>

        <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] space-y-2">
          <div className="flex justify-between items-center">
            <span className="font-bold text-white">System Design Completion</span>
            <span className="font-mono text-indigo-300">{analytics.systemDesignProgress?.completed || 0}/{analytics.systemDesignProgress?.total || 0}</span>
          </div>
          <div className="h-2 rounded-full bg-[#1a2030] overflow-hidden">
            <div style={{ width: `${analytics.systemDesignProgress?.percentage || 0}%` }} className="h-full bg-indigo-400" />
          </div>
          <div className="text-[11px] text-gray-400">Foundations, Sharding, Consensus & 10-Step Case Studies</div>
        </div>
      </div>

      {/* Challenge Performance, Job Prep & Adaptive Weak Topics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
        <div className="lg:col-span-6 p-4 rounded-2xl bg-[#111420] border border-[#1f2430] space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Zap className="w-4 h-4 text-brand-emerald" />
            <span>Challenge & Revision Execution Metrics</span>
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-lg bg-[#0d1018] border border-[#1b2232]">
              <div className="text-[10px] text-gray-400 uppercase">Challenge Streak</div>
              <div className="text-lg font-bold text-brand-emerald font-mono">{analytics.dailyChallengeStreak || 0}d</div>
            </div>
            <div className="p-3 rounded-lg bg-[#0d1018] border border-[#1b2232]">
              <div className="text-[10px] text-gray-400 uppercase">Problems Solved</div>
              <div className="text-lg font-bold text-white font-mono">{analytics.problemsSolved || 0}</div>
            </div>
            <div className="p-3 rounded-lg bg-[#0d1018] border border-[#1b2232]">
              <div className="text-[10px] text-gray-400 uppercase">Attempt Accuracy</div>
              <div className="text-lg font-bold text-sky-300 font-mono">{analytics.challengeMetrics?.accuracy || 0}%</div>
            </div>
            <div className="p-3 rounded-lg bg-[#0d1018] border border-[#1b2232]">
              <div className="text-[10px] text-gray-400 uppercase">Rev Sessions</div>
              <div className="text-lg font-bold text-white font-mono">{analytics.revisionSessionsCompleted || 0}</div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#0e111a] border border-[#1b2232] flex items-center justify-between">
            <div>
              <div className="font-semibold text-white">Applied Job Prep Coverage</div>
              <div className="text-[11px] text-gray-400">
                {analytics.jobPrepProgress?.workspacesCount || 0} active workspaces • {analytics.jobPrepProgress?.questionsPracticed || 0}/{analytics.jobPrepProgress?.questionsTotal || 0} practiced • {analytics.jobPrepProgress?.simulationsCompleted || 0} mock simulation(s)
              </div>
            </div>
            <button onClick={() => onNavigateSection('applied_jobs')} className="px-3 py-1.5 rounded bg-brand-emerald text-black font-semibold">
              Open
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 p-4 rounded-2xl bg-[#111420] border border-[#1f2430] space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            <span>Weak Concepts & Upcoming Interviews (Verified Only)</span>
          </h3>

          {analytics.weakTopics?.length > 0 ? (
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {analytics.weakTopics.map(w => (
                <div key={w.topicKey} className="p-2.5 rounded-lg bg-[#171117] border border-rose-900/40 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-rose-200">{w.title}</div>
                    <div className="text-[10px] text-gray-400">
                      Gaps: {(w.weakConcepts || []).join(', ') || w.status}
                    </div>
                  </div>
                  {onJumpRevision && (
                    <button onClick={() => onJumpRevision(w.topicKey)} className="px-2 py-1 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[10px]">
                      Revise Now
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="p-3 rounded-lg bg-[#0d1018] border border-[#1b2232] text-gray-400">
              No weak topics flagged yet — failed challenges and low revision scores automatically surface targeted reinforcement here.
            </div>
          )}

          <div className="space-y-1.5">
            <div className="text-[10px] font-bold text-gray-400 uppercase">Real Pipeline Interviews / Active Screening</div>
            {analytics.upcomingInterviews?.length > 0 ? (
              analytics.upcomingInterviews.map(iv => (
                <div key={iv.applicationId} className="p-2 rounded bg-[#0d1018] border border-[#1b2232] flex justify-between items-center">
                  <span className="text-white font-semibold">{iv.company} — {iv.title}</span>
                  <span className="font-mono text-[10px] text-amber-300">
                    {iv.stage}{iv.interviewDate ? ` (${iv.interviewDate})` : ''}
                  </span>
                </div>
              ))
            ) : (
              <div className="text-[11px] text-gray-500">No upcoming interview dates set on tracked applications.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
