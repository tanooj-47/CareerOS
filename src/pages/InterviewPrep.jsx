import React, { useState, useEffect } from 'react';
import {
  Briefcase, FileText, Code, Cpu, Layers, Zap, RotateCcw, BarChart3
} from 'lucide-react';
import AppliedJobPrepPanel from '../components/prep/AppliedJobPrepPanel.jsx';
import CustomJdPrepPanel from '../components/prep/CustomJdPrepPanel.jsx';
import TrackPlannerPanel from '../components/prep/TrackPlannerPanel.jsx';
import DailyChallengePanel from '../components/prep/DailyChallengePanel.jsx';
import RevisionCenterPanel from '../components/prep/RevisionCenterPanel.jsx';
import PrepAnalyticsPanel from '../components/prep/PrepAnalyticsPanel.jsx';

export default function InterviewPrep({
  dsaQuestions = [],
  interviewQuestions = [],
  onToggleDsaSolved,
  onToggleInterviewSolved,
  showToast
}) {
  const [activeSection, setActiveSection] = useState('applied_jobs');
  const [curriculaData, setCurriculaData] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [jumpRevisionTopicKey, setJumpRevisionTopicKey] = useState(null);

  const tzOffset = new Date().getTimezoneOffset();

  const loadCurriculaAndAnalytics = async () => {
    try {
      const [curRes, anaRes] = await Promise.all([
        fetch('/api/prep/curricula').then(r => r.json()),
        fetch(`/api/prep/analytics?timezoneOffsetMinutes=${tzOffset}`).then(r => r.json())
      ]);
      setCurriculaData(curRes);
      setAnalytics(anaRes);
    } catch (e) {
      console.error('Failed to load prep data:', e);
    }
  };

  useEffect(() => {
    loadCurriculaAndAnalytics();
  }, []);

  const sections = [
    {
      id: 'applied_jobs',
      label: 'Applied Job Prep',
      icon: Briefcase,
      badge: analytics?.jobPrepProgress?.workspacesCount || null
    },
    {
      id: 'custom_jd',
      label: 'Custom JD Prep',
      icon: FileText
    },
    {
      id: 'dsa_planner',
      label: 'DSA Planner',
      icon: Code,
      badge: analytics?.dsaProgress ? `${analytics.dsaProgress.completed}/${analytics.dsaProgress.total}` : null
    },
    {
      id: 'cs_fundamentals',
      label: 'CS Fundamentals',
      icon: Cpu,
      badge: analytics?.csProgress ? `${analytics.csProgress.completed}/${analytics.csProgress.total}` : null
    },
    {
      id: 'system_design',
      label: 'System Design',
      icon: Layers,
      badge: analytics?.systemDesignProgress ? `${analytics.systemDesignProgress.completed}/${analytics.systemDesignProgress.total}` : null
    },
    {
      id: 'daily_challenges',
      label: 'Daily Challenges',
      icon: Zap,
      badge: analytics?.dailyChallengeStreak ? `${analytics.dailyChallengeStreak}d` : null
    },
    {
      id: 'revisions',
      label: 'Revision Center',
      icon: RotateCcw,
      badge: (analytics?.revisions?.dueToday || 0) + (analytics?.revisions?.overdue || 0) || null
    },
    {
      id: 'analytics',
      label: 'Progress & Analytics',
      icon: BarChart3
    }
  ];

  const handleOpenRevisionForTopic = (topicKey) => {
    setJumpRevisionTopicKey(topicKey);
    setActiveSection('revisions');
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Main Command Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#1f2430]">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-white tracking-tight font-serif">
            CareerOS Career Preparation &amp; Learning System
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Role-specific prep anchored to your applied applications &amp; submitted resumes, paired with DSA, CS Fundamentals, System Design, strictly-gated Daily Challenges, and 3-day Spaced Revision.
          </p>
        </div>

        {analytics && (
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
            <span className="px-2.5 py-1 rounded-lg bg-[#141824] border border-[#1f2430] text-brand-emerald">
              DSA {analytics.dsaProgress?.completed}/{analytics.dsaProgress?.total}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-[#141824] border border-[#1f2430] text-sky-300">
              CS {analytics.csProgress?.completed}/{analytics.csProgress?.total}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-[#141824] border border-[#1f2430] text-indigo-300">
              SD {analytics.systemDesignProgress?.completed}/{analytics.systemDesignProgress?.total}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-[#141824] border border-[#1f2430] text-amber-300">
              Due Rev: {(analytics.revisions?.dueToday || 0) + (analytics.revisions?.overdue || 0)}
            </span>
          </div>
        )}
      </div>

      {/* 7-Section Unified Sub-Navigation */}
      <div className="bg-[#111420] p-1.5 rounded-2xl border border-[#1f2430] flex flex-wrap gap-1">
        {sections.map(sec => {
          const Icon = sec.icon;
          const isActive = activeSection === sec.id;
          return (
            <button
              key={sec.id}
              onClick={() => setActiveSection(sec.id)}
              className={`px-3 py-2 rounded-xl text-xs font-medium transition-all flex items-center gap-1.5 ${
                isActive
                  ? 'bg-brand-emerald text-black font-semibold shadow-sm'
                  : 'text-gray-300 hover:bg-[#191f2e] hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{sec.label}</span>
              {sec.badge !== null && sec.badge !== undefined && (
                <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded ${
                  isActive ? 'bg-black/20 text-black' : 'bg-[#1a2234] text-gray-300'
                }`}>
                  {sec.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Two-Entry-Point Job Prep Switcher on Landing */}
      {(activeSection === 'applied_jobs' || activeSection === 'custom_jd') && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setActiveSection('applied_jobs')}
            className={`p-3.5 rounded-2xl border text-left transition-all flex items-start gap-3 ${
              activeSection === 'applied_jobs'
                ? 'bg-[#141d2e] border-brand-emerald/60'
                : 'bg-[#111420] border-[#1f2430] hover:border-[#2c3549]'
            }`}
          >
            <Briefcase className={`w-4 h-4 mt-0.5 shrink-0 ${activeSection === 'applied_jobs' ? 'text-brand-emerald' : 'text-gray-400'}`} />
            <div>
              <div className="text-xs font-bold text-white">Option A: Prepare for Applied Jobs</div>
              <div className="text-[11px] text-gray-400 mt-0.5">Select an existing application from your tracker and continue preparation using its saved JD and resume.</div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('custom_jd')}
            className={`p-3.5 rounded-2xl border text-left transition-all flex items-start gap-3 ${
              activeSection === 'custom_jd'
                ? 'bg-[#141d2e] border-brand-emerald/60'
                : 'bg-[#111420] border-[#1f2430] hover:border-[#2c3549]'
            }`}
          >
            <FileText className={`w-4 h-4 mt-0.5 shrink-0 ${activeSection === 'custom_jd' ? 'text-brand-emerald' : 'text-gray-400'}`} />
            <div>
              <div className="text-xs font-bold text-white">Option B: Prepare Using Custom JD</div>
              <div className="text-[11px] text-gray-400 mt-0.5">Paste any company, role, and job description to generate a saved prep workspace without applying.</div>
            </div>
          </button>
        </div>
      )}

      {/* Active Workspace Section */}
      {activeSection === 'applied_jobs' && (
        <AppliedJobPrepPanel
          showToast={showToast}
          onRefreshAnalytics={loadCurriculaAndAnalytics}
        />
      )}

      {activeSection === 'custom_jd' && (
        <CustomJdPrepPanel
          showToast={showToast}
          onRefreshAnalytics={loadCurriculaAndAnalytics}
          onNavigateSection={(secId) => setActiveSection(secId)}
        />
      )}

      {activeSection === 'dsa_planner' && (
        <TrackPlannerPanel
          key="dsa"
          track="dsa"
          curriculaData={curriculaData}
          legacyDsaQuestions={dsaQuestions}
          legacyInterviewQuestions={interviewQuestions}
          onToggleLegacyDsaSolved={onToggleDsaSolved}
          onToggleLegacyInterviewSolved={onToggleInterviewSolved}
          showToast={showToast}
          onRefreshAnalytics={loadCurriculaAndAnalytics}
          onOpenRevisionTopic={handleOpenRevisionForTopic}
        />
      )}

      {activeSection === 'cs_fundamentals' && (
        <TrackPlannerPanel
          key="cs"
          track="cs"
          curriculaData={curriculaData}
          showToast={showToast}
          onRefreshAnalytics={loadCurriculaAndAnalytics}
          onOpenRevisionTopic={handleOpenRevisionForTopic}
        />
      )}

      {activeSection === 'system_design' && (
        <TrackPlannerPanel
          key="system_design"
          track="system_design"
          curriculaData={curriculaData}
          showToast={showToast}
          onRefreshAnalytics={loadCurriculaAndAnalytics}
          onOpenRevisionTopic={handleOpenRevisionForTopic}
        />
      )}

      {activeSection === 'daily_challenges' && (
        <DailyChallengePanel
          showToast={showToast}
          onRefreshAnalytics={loadCurriculaAndAnalytics}
        />
      )}

      {activeSection === 'revisions' && (
        <RevisionCenterPanel
          showToast={showToast}
          onRefreshAnalytics={loadCurriculaAndAnalytics}
          initialTopicKey={jumpRevisionTopicKey}
          onClearInitialTopicKey={() => setJumpRevisionTopicKey(null)}
        />
      )}

      {activeSection === 'analytics' && (
        <PrepAnalyticsPanel
          analytics={analytics}
          onNavigateSection={(secId) => setActiveSection(secId)}
          onJumpRevision={handleOpenRevisionForTopic}
        />
      )}
    </div>
  );
}
