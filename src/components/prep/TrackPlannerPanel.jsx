import React, { useState, useEffect } from 'react';
import {
  Calendar, CheckCircle2, Circle, Code, BookOpen, AlertTriangle,
  ExternalLink, Play, Pause, RotateCcw, Settings2, Clock, Sparkles,
  Check, Layers
} from 'lucide-react';
import TopicLearningPage from './TopicLearningPage.jsx';

export default function TrackPlannerPanel({
  track = 'dsa', // 'dsa' | 'cs' | 'system_design'
  curriculaData = null,
  legacyDsaQuestions = [],
  legacyInterviewQuestions = [],
  onToggleLegacyDsaSolved,
  onToggleLegacyInterviewSolved,
  showToast,
  onRefreshAnalytics,
  onOpenRevisionTopic
}) {
  const [plans, setPlans] = useState([]);
  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const [selectedDayNum, setSelectedDayNum] = useState(1);
  const [topicDetail, setTopicDetail] = useState(null);
  const [learningTopicKey, setLearningTopicKey] = useState(null);
  const [subMode, setSubMode] = useState('planner'); // 'planner' | 'curriculum_bank' | 'legacy_rubrics'
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Plan builder / replan form state
  const [showBuilder, setShowBuilder] = useState(false);
  const [level, setLevel] = useState('Intermediate');
  const [totalDays, setTotalDays] = useState(track === 'dsa' ? 30 : 18);
  const [dailyMinutes, setDailyMinutes] = useState(90);
  const [preferredLanguage, setPreferredLanguage] = useState('C++');
  const [intensity, setIntensity] = useState('Balanced');
  const [strengthsText, setStrengthsText] = useState(track === 'dsa' ? 'Arrays, Complexity' : '');
  const [weaknessesText, setWeaknessesText] = useState(track === 'dsa' ? 'Dynamic Programming, Graphs' : track === 'cs' ? 'Deadlocks, Indexing' : 'Sharding, Consensus');
  const [completedInputKeys, setCompletedInputKeys] = useState([]);
  const [targetDate, setTargetDate] = useState('');
  const [confirmRestartOpen, setConfirmRestartOpen] = useState(false);

  // Problem Bank filters & Quiz assessment state
  const [bankTopicFilter, setBankTopicFilter] = useState('All');
  const [bankDiffFilter, setBankDiffFilter] = useState('All');
  const [bankCategoryFilter, setBankCategoryFilter] = useState('All');
  const [bankInterviewLevelFilter, setBankInterviewLevelFilter] = useState('All');
  const [bankStatusFilter, setBankStatusFilter] = useState('All');
  const [selectedBankProblem, setSelectedBankProblem] = useState(null);
  const [quizChoice, setQuizChoice] = useState(null);
  const [quizResult, setQuizResult] = useState(null);

  const tzOffset = new Date().getTimezoneOffset();

  const topicsList = track === 'dsa'
    ? (curriculaData?.dsaCurriculum || [])
    : track === 'cs'
      ? (curriculaData?.csCurriculum || [])
      : (curriculaData?.systemDesignCurriculum || []);

  const loadPlans = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/prep/plans?track=${track}`);
      const data = await res.json();
      const loaded = data.plans || [];
      setPlans(loaded);
      const active = loaded.find(p => p.status === 'active') || loaded[0] || null;
      if (active) {
        setSelectedPlanId(active.id);
        const firstIncomplete = (active.days || []).find(d => !d.completed) || active.days?.[0];
        if (firstIncomplete) setSelectedDayNum(firstIncomplete.dayNumber);
        setShowBuilder(false);
      } else {
        setShowBuilder(true);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlans();
  }, [track]);

  const activePlan = plans.find(p => p.id === selectedPlanId) || plans[0] || null;
  const currentDay = activePlan?.days?.find(d => Number(d.dayNumber) === Number(selectedDayNum)) || activePlan?.days?.[0] || null;

  useEffect(() => {
    if (currentDay?.primaryTopicKey) {
      setQuizChoice(null);
      setQuizResult(null);
      fetch(`/api/prep/topic/${currentDay.primaryTopicKey}`)
        .then(r => r.json())
        .then(d => {
          if (d.topic) setTopicDetail(d);
        })
        .catch(() => {});
    }
  }, [currentDay?.primaryTopicKey, activePlan?.id]);

  const handleCreatePlan = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/prep/plans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          track,
          level,
          totalDays: Number(totalDays),
          dailyStudyMinutes: Number(dailyMinutes),
          preferredLanguage,
          intensity,
          strengths: strengthsText.split(',').map(s => s.trim()).filter(Boolean),
          weaknesses: weaknessesText.split(',').map(s => s.trim()).filter(Boolean),
          completedTopicKeys: completedInputKeys,
          targetDate: targetDate || null,
          timezoneOffsetMinutes: tzOffset
        })
      });
      const data = await res.json();
      if (res.ok && data.plan) {
        showToast && showToast(`Created ${data.plan.title} cleanly.`);
        await loadPlans();
        setSelectedPlanId(data.plan.id);
        setSelectedDayNum(1);
        setShowBuilder(false);
        onRefreshAnalytics && onRefreshAnalytics();
      } else {
        showToast && showToast(data.error || 'Failed to create plan');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleReplanActive = async () => {
    if (!activePlan) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/prep/plans/${activePlan.id}/replan`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          totalDays: Number(totalDays),
          dailyStudyMinutes: Number(dailyMinutes),
          level,
          preferredLanguage,
          intensity,
          strengths: strengthsText.split(',').map(s => s.trim()).filter(Boolean),
          weaknesses: weaknessesText.split(',').map(s => s.trim()).filter(Boolean)
        })
      });
      const data = await res.json();
      if (res.ok && data.plan) {
        showToast && showToast('Recalculated remaining schedule while preserving completed days and revision history.');
        await loadPlans();
        setShowBuilder(false);
        onRefreshAnalytics && onRefreshAnalytics();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleLifecycle = async (action, confirmedRestart = false) => {
    if (!activePlan) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/prep/plans/${activePlan.id}/lifecycle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, confirmedRestart, timezoneOffsetMinutes: tzOffset })
      });
      const data = await res.json();
      if (res.ok) {
        setConfirmRestartOpen(false);
        await loadPlans();
        onRefreshAnalytics && onRefreshAnalytics();
        showToast && showToast(`Plan updated (${action}).`);
      } else {
        showToast && showToast(data.error || 'Lifecycle update failed');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteDay = async (dayNum) => {
    if (!activePlan) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/prep/plans/${activePlan.id}/days/${dayNum}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ timezoneOffsetMinutes: tzOffset, confidenceRating: 4 })
      });
      const data = await res.json();
      if (res.ok) {
        const revDate = data.scheduledRevisions?.[0]?.dueLocalDate;
        showToast && showToast(
          revDate
            ? `Day ${dayNum} marked Learned! Automatic 3-day spaced revision scheduled for ${revDate}.`
            : `Day ${dayNum} completed!`
        );
        await loadPlans();
        onRefreshAnalytics && onRefreshAnalytics();
      } else {
        showToast && showToast(data.error || 'Could not complete day');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleToggleChecklistItem = async (itemId) => {
    if (!activePlan || !currentDay) return;
    await fetch(`/api/prep/plans/${activePlan.id}/days/${currentDay.dayNumber}/checklist/${itemId}`, { method: 'PATCH' });
    await loadPlans();
  };

  const handleTopicStatusUpdate = async (topicKey, status) => {
    const res = await fetch(`/api/prep/topic/${topicKey}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, timezoneOffsetMinutes: tzOffset })
    });
    const data = await res.json();
    if (!res.ok) {
      showToast && showToast(data.error || 'Status update rejected');
      return;
    }
    showToast && showToast(`Marked "${status}"${data.revisionSchedule ? ` — revision scheduled for ${data.revisionSchedule.dueLocalDate}` : ''}.`);
    onRefreshAnalytics && onRefreshAnalytics();
    fetch(`/api/prep/topic/${topicKey}`).then(r => r.json()).then(setTopicDetail).catch(() => {});
  };

  const trackLabel = track === 'dsa' ? 'DSA Learning Planner' : track === 'cs' ? 'CS Fundamentals Planner' : 'System Design Planner';
  const problemBank = curriculaData?.dsaProblemBank || [];
  const filteredBank = problemBank.filter(p => {
    if (bankTopicFilter !== 'All' && p.topicKey !== bankTopicFilter) return false;
    if (bankDiffFilter !== 'All' && p.difficulty !== bankDiffFilter) return false;
    if (bankCategoryFilter !== 'All' && p.category !== bankCategoryFilter) return false;
    if (bankInterviewLevelFilter !== 'All' && p.interviewLevel !== bankInterviewLevelFilter) return false;
    if (bankStatusFilter === 'Solved' && !p.solved) return false;
    if (bankStatusFilter === 'Unsolved' && p.solved) return false;
    return true;
  });

  if (learningTopicKey) {
    return (
      <TopicLearningPage
        topicKey={learningTopicKey}
        onBack={() => {
          setLearningTopicKey(null);
          onRefreshAnalytics?.();
        }}
        onRefreshAnalytics={onRefreshAnalytics}
        showToast={showToast}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Action Strip */}
      <div className="p-4 rounded-2xl bg-[#111420] border border-[#1f2430] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Layers className="w-4 h-4 text-brand-emerald" />
            <span>{trackLabel}</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#192234] text-sky-300 font-mono">
              {topicsList.length} Curriculum Modules
            </span>
          </h2>
          {activePlan && (
            <div className="text-[11px] text-gray-400 mt-0.5 flex flex-wrap items-center gap-2">
              <span className="text-brand-emerald font-semibold">{activePlan.title}</span>
              <span>• Status: <strong className="text-white uppercase">{activePlan.status}</strong></span>
              <span>• {activePlan.days.filter(d => d.completed).length}/{activePlan.days.length} days done</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="bg-[#161a26] p-1 rounded-lg border border-[#22293b] flex items-center">
            <button
              onClick={() => setSubMode('planner')}
              className={`px-2.5 py-1 rounded ${subMode === 'planner' ? 'bg-brand-emerald text-black font-semibold' : 'text-gray-300'}`}
            >
              Daily Curriculum
            </button>
            <button
              onClick={() => setSubMode('curriculum_bank')}
              className={`px-2.5 py-1 rounded ${subMode === 'curriculum_bank' ? 'bg-brand-emerald text-black font-semibold' : 'text-gray-300'}`}
            >
              {track === 'dsa' ? `Problem Bank & Map (${problemBank.length})` : track === 'cs' ? 'Full CS Map' : 'Full System Design Map'}
            </button>
            {track === 'dsa' && (
              <button
                onClick={() => setSubMode('legacy_rubrics')}
                className={`px-2.5 py-1 rounded ${subMode === 'legacy_rubrics' ? 'bg-brand-emerald text-black font-semibold' : 'text-gray-300'}`}
              >
                Classic Rubrics ({legacyDsaQuestions.length + legacyInterviewQuestions.length})
              </button>
            )}
          </div>

          <button
            onClick={() => setShowBuilder(b => !b)}
            className="px-3 py-1.5 rounded-lg bg-[#161a26] border border-[#242c40] text-gray-200 hover:border-brand-emerald flex items-center gap-1.5"
          >
            <Settings2 className="w-3.5 h-3.5 text-brand-emerald" />
            <span>{activePlan ? 'Customize / Replan' : 'Create Plan'}</span>
          </button>
        </div>
      </div>

      {/* Plan Creator / Rescheduler Modal/Panel */}
      {showBuilder && (
        <form onSubmit={handleCreatePlan} className="p-5 rounded-2xl bg-[#111420] border border-brand-emerald/40 space-y-4 text-xs">
          <div className="flex items-center justify-between pb-2 border-b border-[#1f2430]">
            <div>
              <h3 className="text-sm font-bold text-white">Configure Personalized {trackLabel}</h3>
              <p className="text-[11px] text-gray-400">
                Adapts dependency depth to your starting level, daily study hours, strengths & weaknesses — never silently dropping modules on short timelines.
              </p>
            </div>
            {activePlan && (
              <button type="button" onClick={() => setShowBuilder(false)} className="text-gray-400 hover:text-white">Close</button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="text-gray-400 block mb-1">Starting Skill Level</label>
              <select value={level} onChange={(e) => setLevel(e.target.value)} className="w-full bg-[#161a26] border border-[#232a3d] rounded-lg p-2 text-white">
                <option value="Beginner">Beginner (Foundations First)</option>
                <option value="Intermediate">Intermediate (Skip Redundant Basics)</option>
                <option value="Advanced">Advanced (Deep Optimization & Edge Cases)</option>
              </select>
            </div>
            <div>
              <label className="text-gray-400 block mb-1">Total Days (5 - 180)</label>
              <input type="number" min={5} max={180} value={totalDays} onChange={(e) => setTotalDays(e.target.value)} className="w-full bg-[#161a26] border border-[#232a3d] rounded-lg p-2 text-white" />
            </div>
            <div>
              <label className="text-gray-400 block mb-1">Daily Study Time (Minutes)</label>
              <input type="number" min={15} max={480} value={dailyMinutes} onChange={(e) => setDailyMinutes(e.target.value)} className="w-full bg-[#161a26] border border-[#232a3d] rounded-lg p-2 text-white" />
            </div>
            {track === 'dsa' && (
              <div>
                <label className="text-gray-400 block mb-1">Preferred Language</label>
                <select value={preferredLanguage} onChange={(e) => setPreferredLanguage(e.target.value)} className="w-full bg-[#161a26] border border-[#232a3d] rounded-lg p-2 text-white">
                  <option value="C++">C++ (Default + STL)</option>
                  <option value="Python">Python</option>
                  <option value="Java">Java</option>
                  <option value="JavaScript">JavaScript</option>
                </select>
              </div>
            )}
            <div>
              <label className="text-gray-400 block mb-1">Learning Intensity</label>
              <select value={intensity} onChange={(e) => setIntensity(e.target.value)} className="w-full bg-[#161a26] border border-[#232a3d] rounded-lg p-2 text-white">
                <option value="Relaxed">Relaxed (85% pacing)</option>
                <option value="Balanced">Balanced (100% pacing)</option>
                <option value="Intensive">Intensive (120% daily throughput)</option>
              </select>
            </div>
            <div>
              <label className="text-gray-400 block mb-1">Optional Target Date</label>
              <input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} className="w-full bg-[#161a26] border border-[#232a3d] rounded-lg p-2 text-white" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="text-gray-400 block mb-1">Current Strengths (comma-separated)</label>
              <input value={strengthsText} onChange={(e) => setStrengthsText(e.target.value)} className="w-full bg-[#161a26] border border-[#232a3d] rounded-lg p-2 text-white" />
            </div>
            <div>
              <label className="text-gray-400 block mb-1">Weak Areas to Prioritize (comma-separated)</label>
              <input value={weaknessesText} onChange={(e) => setWeaknessesText(e.target.value)} className="w-full bg-[#161a26] border border-[#232a3d] rounded-lg p-2 text-white" />
            </div>
          </div>

          <div>
            <label className="text-gray-400 block mb-1.5">Topics Already Completed (Optional Baseline):</label>
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2 rounded-lg bg-[#0d1018] border border-[#1c2233]">
              {topicsList.map(t => {
                const checked = completedInputKeys.includes(t.topicKey);
                return (
                  <button
                    type="button"
                    key={t.topicKey}
                    onClick={() => setCompletedInputKeys(prev => checked ? prev.filter(k => k !== t.topicKey) : [...prev, t.topicKey])}
                    className={`px-2 py-1 rounded text-[10px] border ${
                      checked ? 'bg-brand-emerald/20 border-brand-emerald text-brand-emerald font-semibold' : 'bg-[#141824] border-[#22293b] text-gray-400'
                    }`}
                  >
                    {checked ? '✓ ' : ''}{t.moduleName || t.subject || t.section}: {t.title.slice(0, 32)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#1f2430]">
            {activePlan && (
              <button
                type="button"
                disabled={busy}
                onClick={handleReplanActive}
                className="px-3.5 py-2 rounded-lg bg-sky-500/20 border border-sky-500/40 text-sky-300 font-semibold hover:bg-sky-500/30"
              >
                Recalculate Remaining Tasks (Keep Progress)
              </button>
            )}
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-lg bg-brand-emerald text-black font-semibold hover:bg-emerald-400"
            >
              {busy ? 'Scheduling...' : 'Generate Personalized Plan'}
            </button>
          </div>
        </form>
      )}

      {/* SUBMODE 1: DAILY PLANNER */}
      {subMode === 'planner' && activePlan && (
        <div className="space-y-4">
          {/* Honest Timeline Realism Notice + Plan Lifecycle Controls */}
          <div className="p-4 rounded-xl bg-[#0e1522] border border-[#1e2d45] flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
            <div className="space-y-1.5">
              <div className="font-bold text-sky-300 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                <span>Curriculum Coverage & Timeline Honesty</span>
              </div>
              <p className="text-gray-300 leading-relaxed">{activePlan.realismNotice}</p>
              {activePlan.coverageSummary?.compressedTopics?.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1 text-[10px]">
                  <span className="px-2 py-0.5 rounded bg-amber-950/50 text-amber-200 border border-amber-700/40 font-mono">
                    {activePlan.coverageSummary.compressedTopics.length} Topic(s) Accelerated (Further Practice Required)
                  </span>
                  {activePlan.coverageSummary.optionalSpecializationTopics?.length > 0 && (
                    <span className="px-2 py-0.5 rounded bg-indigo-950/50 text-indigo-200 border border-indigo-700/40 font-mono">
                      {activePlan.coverageSummary.optionalSpecializationTopics.length} Optional Specialization Unit(s)
                    </span>
                  )}
                </div>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {activePlan.status === 'active' ? (
                <button onClick={() => handleLifecycle('pause')} className="px-2.5 py-1.5 rounded bg-[#161c2c] border border-[#242f47] text-gray-300 flex items-center gap-1">
                  <Pause className="w-3 h-3" /> Pause
                </button>
              ) : (
                <button onClick={() => handleLifecycle('resume')} className="px-2.5 py-1.5 rounded bg-brand-emerald/20 border border-brand-emerald/40 text-brand-emerald flex items-center gap-1">
                  <Play className="w-3 h-3" /> Resume
                </button>
              )}
              <button onClick={() => setConfirmRestartOpen(true)} className="px-2.5 py-1.5 rounded bg-rose-950/30 border border-rose-800/40 text-rose-300 flex items-center gap-1">
                <RotateCcw className="w-3 h-3" /> Restart
              </button>
            </div>
          </div>

          {confirmRestartOpen && (
            <div className="p-4 rounded-xl bg-[#1b1016] border border-rose-700/50 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="text-rose-200">
                Restarting generates a fresh schedule while <strong>preserving your completed topic progress and revision history</strong>. Proceed?
              </span>
              <div className="flex gap-2">
                <button onClick={() => setConfirmRestartOpen(false)} className="px-3 py-1 rounded bg-[#151a26] text-gray-300">Cancel</button>
                <button onClick={() => handleLifecycle('restart', true)} className="px-3 py-1 rounded bg-rose-500 text-black font-semibold">Confirm Restart</button>
              </div>
            </div>
          )}

          {/* Split Schedule Days List + Full Study Material Viewer */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-4 space-y-2 max-h-[80vh] overflow-y-auto pr-1">
              {(activePlan.days || []).map(day => {
                const isSel = Number(day.dayNumber) === Number(currentDay?.dayNumber);
                return (
                  <div
                    key={day.dayNumber}
                    onClick={() => setSelectedDayNum(day.dayNumber)}
                    className={`p-3 rounded-xl border cursor-pointer transition-all space-y-1 ${
                      isSel ? 'bg-[#151d2e] border-brand-emerald' : 'bg-[#111420] border-[#1f2430] hover:border-[#2a3348]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className="text-brand-emerald font-bold">DAY {day.dayNumber} • {day.scheduledDate}</span>
                      <span className={day.completed ? 'text-emerald-400 font-semibold' : 'text-gray-500'}>
                        {day.completed ? '✓ Completed' : `${day.estimatedMinutes}m`}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-white leading-snug">{day.title}</div>
                    <div className="flex flex-wrap gap-1.5 text-[10px]">
                      <span className={`px-1.5 py-0.5 rounded ${
                        day.isAcceleratedExposure ? 'bg-amber-950/50 text-amber-300 border border-amber-800/40' : 'bg-[#182032] text-sky-300'
                      }`}>
                        {day.coverageDepth}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Day Study Workspace */}
            {currentDay && (
              <div className="lg:col-span-8 p-5 rounded-2xl bg-[#111420] border border-[#1f2430] space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#1f2430]">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                      <span className="text-brand-emerald font-bold">DAY {currentDay.dayNumber} • {currentDay.scheduledDate}</span>
                      <span className="text-gray-400">• Est. {currentDay.estimatedMinutes} min</span>
                      <span className="text-sky-300">• Next Revision: {currentDay.revisionTargetDate} (+3d)</span>
                    </div>
                    <h3 className="text-lg font-bold text-white">{currentDay.title}</h3>
                    {currentDay.prerequisites?.length > 0 && (
                      <div className="text-[11px] text-gray-400">
                        Prerequisites: {currentDay.prerequisites.join(', ')}
                      </div>
                    )}
                  </div>

                  <button
                    onClick={() => handleCompleteDay(currentDay.dayNumber)}
                    disabled={busy || currentDay.completed}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                      currentDay.completed
                        ? 'bg-emerald-950/50 border border-emerald-700/40 text-emerald-300'
                        : 'bg-brand-emerald text-black hover:bg-emerald-400'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{currentDay.completed ? 'Day Learned (Revision Scheduled)' : 'Complete Day & Schedule +3d Revision'}</span>
                  </button>
                </div>

                {/* Learning Objectives & Subtopics */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl bg-[#0e111a] border border-[#1b2232] space-y-1.5">
                    <div className="text-[10px] font-bold text-brand-emerald uppercase">Subtopics Covered</div>
                    <ul className="text-[11px] text-gray-300 list-disc list-inside space-y-1">
                      {(currentDay.subtopics || []).map((s, i) => <li key={i}>{s}</li>)}
                    </ul>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#0e111a] border border-[#1b2232] space-y-1.5">
                    <div className="text-[10px] font-bold text-sky-300 uppercase">Learning Objectives</div>
                    <ul className="text-[11px] text-gray-300 list-disc list-inside space-y-1">
                      {(currentDay.learningObjectives || []).map((o, i) => <li key={i}>{o}</li>)}
                    </ul>
                  </div>
                </div>

                {/* Rich Study Material from Curriculum Topic Detail */}
                {topicDetail?.topic && (
                  <div className="space-y-4 text-xs">
                    <div className="p-4 rounded-xl bg-[#0d1018] border border-[#1e2638] space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-brand-emerald uppercase">
                          {topicDetail.topic.learningHierarchyLabel || 'Deep Concept Explanation & Mechanics'}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setLearningTopicKey(topicDetail.topic.topicKey)}
                            className="text-[10px] px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                          >
                            Open Full Learning Workspace
                          </button>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#182133] text-sky-300">
                            Status: {topicDetail.progress?.status || 'In Progress'}
                          </span>
                          {onOpenRevisionTopic && (
                            <button
                              onClick={() => onOpenRevisionTopic(topicDetail.topic.topicKey)}
                              className="text-[10px] px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 hover:bg-indigo-500/30"
                            >
                              Revise Topic
                            </button>
                          )}
                        </div>
                      </div>
                      {topicDetail.topic.whyItExists && (
                        <div className="text-[11px] text-amber-200/90 bg-[#121726] p-2.5 rounded-lg border border-[#222c42]">
                          <strong>Why It Matters: </strong>{topicDetail.topic.whyItExists}
                        </div>
                      )}
                      <p className="text-gray-200 leading-relaxed">{topicDetail.topic.explanation}</p>
                      {topicDetail.topic.coreTerminology?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {topicDetail.topic.coreTerminology.map((term, ti) => (
                            <span key={ti} className="px-2 py-0.5 rounded bg-[#141c2b] border border-[#233049] text-[10px] font-mono text-sky-200">{term}</span>
                          ))}
                        </div>
                      )}
                      {topicDetail.topic.realSystemScenario && (
                        <div className="p-2.5 rounded bg-[#121928] text-sky-200 text-[11px]">
                          <strong>Production System Usage: </strong>{topicDetail.topic.realSystemScenario}
                        </div>
                      )}
                    </div>

                    {/* System Design 10-Step Framework when practical design problem */}
                    {topicDetail.topic.tenStepFramework && (
                      <div className="p-4 rounded-xl bg-[#0e1420] border border-[#1d2b42] space-y-2">
                        <div className="text-[10px] font-bold text-brand-emerald uppercase">10-Step System Design Interview Framework</div>
                        <div className="grid grid-cols-1 gap-1.5 text-[11px] text-gray-200">
                          {Object.entries(topicDetail.topic.tenStepFramework).map(([step, text]) => (
                            <div key={step} className="p-2 rounded bg-[#0a0d15] border border-[#182032]">
                              <strong className="text-brand-emerald mr-1">Step {step}:</strong>{text}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Dry Run / Architecture Diagram / Code Example */}
                    {(topicDetail.topic.dryRunExample || topicDetail.topic.architectureDiagram || topicDetail.topic.codeOrDiagram) && (
                      <div className="p-4 rounded-xl bg-[#0b0e15] border border-[#1c2334] space-y-2">
                        <div className="text-[10px] font-bold text-indigo-300 uppercase">
                          {track === 'system_design' ? 'Architecture & Data Flow Diagram' : track === 'cs' ? 'Internal Flow / SQL Example' : 'Step-by-Step Textual Dry Run'}
                        </div>
                        {topicDetail.topic.dryRunExample ? (
                          <div className="text-[11px] font-mono text-gray-300 space-y-1">
                            <div>Input: {topicDetail.topic.dryRunExample.input}</div>
                            {(topicDetail.topic.dryRunExample.steps || []).map((st, idx) => <div key={idx}>• {st}</div>)}
                            <div className="text-brand-emerald font-bold">Output: {topicDetail.topic.dryRunExample.output}</div>
                          </div>
                        ) : (
                          <pre className="text-[11px] font-mono text-gray-300 overflow-x-auto leading-relaxed">
                            {topicDetail.topic.architectureDiagram || topicDetail.topic.codeOrDiagram}
                          </pre>
                        )}
                      </div>
                    )}

                    {/* Pseudocode + C++ / STL Implementation */}
                    {topicDetail.topic.cppCode && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="p-3 rounded-xl bg-[#0b0e15] border border-[#1c2334]">
                          <div className="text-[10px] font-bold text-gray-400 uppercase mb-1">Pseudocode Pattern</div>
                          <pre className="text-[11px] font-mono text-gray-300 overflow-x-auto whitespace-pre-wrap">{topicDetail.topic.pseudocode}</pre>
                        </div>
                        <div className="p-3 rounded-xl bg-[#090c12] border border-[#1c2334]">
                          <div className="text-[10px] font-bold text-brand-emerald uppercase mb-1">
                            C++ STL Reference Implementation ({topicDetail.topic.complexity?.time})
                          </div>
                          <pre className="text-[11px] font-mono text-emerald-200 overflow-x-auto">{topicDetail.topic.cppCode}</pre>
                        </div>
                      </div>
                    )}

                    {/* CS Graded Concept Assessment Quiz */}
                    {topicDetail.topic.assessmentQuiz && (
                      <div className="p-4 rounded-xl bg-[#101623] border border-[#22304b] space-y-2.5">
                        <div className="text-[10px] font-bold text-amber-300 uppercase">CS Concept Verification Check</div>
                        <p className="text-xs font-semibold text-white">{topicDetail.topic.assessmentQuiz.question}</p>
                        <div className="space-y-1.5">
                          {topicDetail.topic.assessmentQuiz.options.map((opt, idx) => (
                            <button
                              key={idx}
                              onClick={() => {
                                setQuizChoice(idx);
                                const ok = idx === topicDetail.topic.assessmentQuiz.correctIndex;
                                setQuizResult({ ok, explanation: topicDetail.topic.assessmentQuiz.explanation });
                                if (ok) handleTopicStatusUpdate(topicDetail.topic.topicKey, 'Learned');
                              }}
                              className={`w-full text-left px-3 py-2 rounded-lg border text-[11px] transition-all ${
                                quizChoice === idx
                                  ? (idx === topicDetail.topic.assessmentQuiz.correctIndex ? 'bg-emerald-950/50 border-emerald-500 text-emerald-200' : 'bg-rose-950/50 border-rose-500 text-rose-200')
                                  : 'bg-[#0c1018] border-[#1f283a] text-gray-300 hover:border-gray-500'
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                        {quizResult && (
                          <div className={`p-2.5 rounded-lg text-[11px] ${quizResult.ok ? 'bg-emerald-950/40 text-emerald-300' : 'bg-rose-950/40 text-rose-300'}`}>
                            <strong>{quizResult.ok ? 'Correct! Topic verified as Learned & +3d revision scheduled.' : 'Incorrect:'}</strong> {quizResult.explanation}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Edge cases, common mistakes & conceptual challenge */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {topicDetail.topic.commonMistakes && (
                        <div className="p-3 rounded-xl bg-[#170f14] border border-[#2c1922] space-y-1">
                          <div className="text-[10px] font-bold text-rose-300 uppercase">Common Mistakes & Edge Cases</div>
                          <ul className="text-[11px] text-gray-300 list-disc list-inside space-y-1">
                            {topicDetail.topic.commonMistakes.map((m, i) => <li key={i}>{m}</li>)}
                            {(topicDetail.topic.edgeCases || []).map((e, i) => <li key={`e${i}`}>{e}</li>)}
                          </ul>
                        </div>
                      )}
                      {(topicDetail.topic.conceptualChallenge || topicDetail.topic.practiceQuestions) && (
                        <div className="p-3 rounded-xl bg-[#0e1522] border border-[#1d2c45] space-y-1">
                          <div className="text-[10px] font-bold text-amber-300 uppercase">Interview Thought Challenge</div>
                          <p className="text-[11px] text-gray-200">
                            {topicDetail.topic.conceptualChallenge?.prompt || topicDetail.topic.practiceQuestions?.[0]}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* External Verified References */}
                    {topicDetail.topic.references?.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <span className="text-[11px] text-gray-400">Reputable References:</span>
                        {topicDetail.topic.references.map((ref, idx) => (
                          <a
                            key={idx}
                            href={ref.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1 rounded bg-[#161b29] border border-[#242e44] text-[11px] text-sky-300 hover:border-brand-emerald flex items-center gap-1"
                          >
                            <span>{ref.title}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Completion Checklist */}
                <div className="p-3.5 rounded-xl bg-[#0e111a] border border-[#1b2232] space-y-2 text-xs">
                  <div className="text-[10px] font-bold text-gray-400 uppercase">Daily Completion Checklist</div>
                  {(currentDay.checklist || []).map(item => (
                    <button
                      key={item.id}
                      onClick={() => handleToggleChecklistItem(item.id)}
                      className="w-full flex items-center gap-2 text-left py-1 text-gray-200 hover:text-white"
                    >
                      {item.completed ? <CheckCircle2 className="w-4 h-4 text-brand-emerald shrink-0" /> : <Circle className="w-4 h-4 text-gray-500 shrink-0" />}
                      <span className={item.completed ? 'line-through text-gray-500' : ''}>{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBMODE 2: FULL TOPIC MAP + PROBLEM BANK BROWSER */}
      {subMode === 'curriculum_bank' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {topicsList.map(t => (
              <div key={t.topicKey} className="p-3.5 rounded-xl bg-[#111420] border border-[#1f2430] space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono text-brand-emerald uppercase truncate">
                    {t.learningHierarchyLabel || t.moduleName || t.subject || t.section}
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#171d2c] text-gray-300 font-mono shrink-0">
                    {t.progress?.status || 'Not Started'}
                  </span>
                </div>
                <div className="font-bold text-white">{t.title}</div>
                {t.priorityTier === 'optional_specialization' && (
                  <span className="inline-block text-[9px] font-mono px-1.5 py-0.5 rounded bg-indigo-950/60 text-indigo-300 border border-indigo-700/40">
                    Optional Specialization
                  </span>
                )}
                <div className="text-[10px] text-gray-400 line-clamp-2">{(t.subtopics || []).join(' · ')}</div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <button
                    onClick={() => setLearningTopicKey(t.topicKey)}
                    className="px-2 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-semibold"
                  >
                    Learn Topic
                  </button>
                  <button
                    onClick={() => handleTopicStatusUpdate(t.topicKey, 'Learned')}
                    className="px-2 py-1 rounded bg-brand-emerald/15 text-brand-emerald border border-brand-emerald/30 text-[10px] font-semibold"
                  >
                    Mark Learned (+3d Rev)
                  </button>
                  <button
                    onClick={() => handleTopicStatusUpdate(t.topicKey, 'Mastered')}
                    className="px-2 py-1 rounded bg-[#182032] text-sky-300 text-[10px]"
                    title="Requires completed practice/revision evidence"
                  >
                    Mark Mastered
                  </button>
                </div>
              </div>
            ))}
          </div>

          {track === 'dsa' && (
            <div className="p-4 rounded-2xl bg-[#111420] border border-[#1f2430] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-white">Structured DSA Problem Bank ({filteredBank.length}/{problemBank.length})</h3>
                <div className="flex flex-wrap gap-2 text-xs">
                  <select value={bankTopicFilter} onChange={(e) => setBankTopicFilter(e.target.value)} className="bg-[#161a26] border border-[#232a3d] rounded-lg p-1.5 text-white">
                    <option value="All">All Curriculum Units ({topicsList.length})</option>
                    {topicsList.map(t => <option key={t.topicKey} value={t.topicKey}>{t.moduleName}: {t.title.slice(0, 26)}</option>)}
                  </select>
                  <select value={bankCategoryFilter} onChange={(e) => setBankCategoryFilter(e.target.value)} className="bg-[#161a26] border border-[#232a3d] rounded-lg p-1.5 text-white">
                    <option value="All">All 9 Categories</option>
                    {(curriculaData?.dsaProblemCategories || [
                      'Implementation', 'Pattern Recognition', 'Conceptual Understanding',
                      'Counterexample', 'Debugging', 'Complexity Analysis',
                      'Optimization', 'Edge Case Analysis', 'Interview-Style Problem'
                    ]).map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <select value={bankInterviewLevelFilter} onChange={(e) => setBankInterviewLevelFilter(e.target.value)} className="bg-[#161a26] border border-[#232a3d] rounded-lg p-1.5 text-white">
                    <option value="All">All Interview Levels</option>
                    {['Foundational', 'Internship Interview', 'SDE-1 Interview', 'Advanced Interview'].map(lv => <option key={lv} value={lv}>{lv}</option>)}
                  </select>
                  <select value={bankDiffFilter} onChange={(e) => setBankDiffFilter(e.target.value)} className="bg-[#161a26] border border-[#232a3d] rounded-lg p-1.5 text-white">
                    <option value="All">All Difficulties</option>
                    {['Easy', 'Medium', 'Hard'].map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                  <select value={bankStatusFilter} onChange={(e) => setBankStatusFilter(e.target.value)} className="bg-[#161a26] border border-[#232a3d] rounded-lg p-1.5 text-white">
                    <option value="All">All Statuses</option>
                    <option value="Solved">Solved Only</option>
                    <option value="Unsolved">Unsolved Only</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-5 space-y-2 max-h-[60vh] overflow-y-auto">
                  {filteredBank.map(p => (
                    <div
                      key={p.id}
                      onClick={() => setSelectedBankProblem(p)}
                      className={`p-3 rounded-xl border cursor-pointer text-xs ${
                        selectedBankProblem?.id === p.id ? 'bg-[#151d2e] border-brand-emerald' : 'bg-[#0e111a] border-[#1b2232]'
                      }`}
                    >
                      <div className="flex justify-between text-[10px] font-mono">
                        <span className="text-amber-300">{p.difficulty} • {p.interviewLevel}</span>
                        <span className={p.solved ? 'text-brand-emerald' : 'text-indigo-300'}>{p.solved ? '✓ Solved' : (p.category || p.questionType)}</span>
                      </div>
                      <div className="font-bold text-white mt-1">{p.title}</div>
                      <div className="text-[10px] text-gray-400">{p.subtopic}</div>
                    </div>
                  ))}
                </div>
                {selectedBankProblem && (
                  <div className="lg:col-span-7 p-4 rounded-xl bg-[#0e111a] border border-[#1b2232] space-y-3 text-xs">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="text-[10px] font-mono text-brand-emerald">
                          {selectedBankProblem.difficulty} • {selectedBankProblem.interviewLevel} • {selectedBankProblem.category} • {selectedBankProblem.timeComplexity}
                        </div>
                        <h4 className="text-sm font-bold text-white mt-0.5">{selectedBankProblem.title}</h4>
                      </div>
                    </div>
                    <p className="text-gray-200 whitespace-pre-line leading-relaxed">{selectedBankProblem.statement}</p>
                    <div className="text-[11px] font-mono text-gray-400">Constraints: {selectedBankProblem.constraints}</div>
                    <div className="p-3 rounded bg-[#131826] text-gray-300 space-y-1.5">
                      <div><strong className="text-brand-emerald">Optimal / Model Reasoning: </strong>{selectedBankProblem.modelAnswer || selectedBankProblem.optimalApproach}</div>
                      {selectedBankProblem.evaluationCriteria?.length > 0 && (
                        <div className="text-[11px] text-sky-300">
                          <strong>Evaluation Criteria: </strong>{selectedBankProblem.evaluationCriteria.join(' • ')}
                        </div>
                      )}
                    </div>
                    {selectedBankProblem.referenceSolutionCpp && (
                      <pre className="p-3 rounded bg-[#090b10] font-mono text-[11px] text-emerald-200 overflow-x-auto">
                        {selectedBankProblem.referenceSolutionCpp}
                      </pre>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUBMODE 3: PRESERVED CLASSIC DSA & ROLE RUBRICS */}
      {subMode === 'legacy_rubrics' && track === 'dsa' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] space-y-3">
            <h3 className="font-bold text-white">Classic Tracked DSA Problems</h3>
            {legacyDsaQuestions.map(q => (
              <div key={q.id} className="p-3 rounded-lg bg-[#0d1018] border border-[#1b2232] space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-white">{q.title}</span>
                  <button
                    onClick={() => onToggleLegacyDsaSolved && onToggleLegacyDsaSolved(q.id)}
                    className={`px-2 py-0.5 rounded font-mono text-[10px] ${q.solved ? 'bg-brand-emerald text-black font-semibold' : 'bg-[#1a2030] text-gray-300'}`}
                  >
                    {q.solved ? 'Solved' : 'Mark Solved'}
                  </button>
                </div>
                <p className="text-gray-400 text-[11px]">{q.description}</p>
              </div>
            ))}
          </div>
          <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] space-y-3">
            <h3 className="font-bold text-white">Role Interview Question Scripts</h3>
            {legacyInterviewQuestions.map(iq => (
              <div key={iq.id} className="p-3 rounded-lg bg-[#0d1018] border border-[#1b2232] space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] text-brand-emerald font-mono uppercase">{iq.track} · {iq.category}</span>
                  <button
                    onClick={() => onToggleLegacyInterviewSolved && onToggleLegacyInterviewSolved(iq.id)}
                    className={`px-2 py-0.5 rounded font-mono text-[10px] ${iq.solved ? 'bg-brand-emerald text-black font-semibold' : 'bg-[#1a2030] text-gray-300'}`}
                  >
                    {iq.solved ? 'Reviewed' : 'Mark Reviewed'}
                  </button>
                </div>
                <div className="font-bold text-white">{iq.question}</div>
                <p className="text-gray-400 text-[11px]">{iq.strongAnswerScript}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
