import React, { useState, useEffect, useMemo } from 'react';
import {
  FileText, Sparkles, Plus, Trash2, Search, CheckCircle2, Circle,
  Code, Cpu, Layers, Building2, Users, Calendar, MessageSquare,
  Lightbulb, HelpCircle, ArrowRight, AlertTriangle, Loader2, Save
} from 'lucide-react';

const WORKSPACE_TABS = [
  { id: 'overview', label: 'Overview', icon: Sparkles },
  { id: 'jd_analysis', label: 'JD Analysis', icon: FileText },
  { id: 'questions', label: 'Technical Qs', icon: HelpCircle },
  { id: 'dsa', label: 'DSA', icon: Code },
  { id: 'cs', label: 'CS Fundamentals', icon: Cpu },
  { id: 'system_design', label: 'System Design', icon: Layers },
  { id: 'company', label: 'Company Prep', icon: Building2 },
  { id: 'hr', label: 'HR & Behavioral', icon: Users },
  { id: 'roadmap', label: 'Roadmap', icon: Calendar },
  { id: 'mock', label: 'Mock Interview', icon: MessageSquare }
];

const MIN_JD_LEN = 40;
const MAX_JD_LEN = 25000;

async function safeReadJson(res) {
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) {
    return res.json();
  }
  const text = await res.text().catch(() => '');
  return {
    error: res.status === 404
      ? 'Custom JD Prep API endpoint not found on backend (HTTP 404). Please ensure the backend service is deployed with the latest commit.'
      : `Unexpected server response (HTTP ${res.status}). ${text ? '' : 'Please retry shortly.'}`
  };
}

export default function CustomJdPrepPanel({ showToast, onRefreshAnalytics, onNavigateSection }) {
  const [sessions, setSessions] = useState([]);
  const [simulations, setSimulations] = useState([]);
  const [selectedSessionId, setSelectedSessionId] = useState(null);
  const [activeSession, setActiveSession] = useState(null);
  const [loadingList, setLoadingList] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(true);
  const [historySearch, setHistorySearch] = useState('');

  // Form state
  const [companyName, setCompanyName] = useState('');
  const [jobRole, setJobRole] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('C++');
  const [roadmapDurationDays, setRoadmapDurationDays] = useState(14);
  const [generating, setGenerating] = useState(false);
  const [formError, setFormError] = useState('');

  // Workspace state
  const [wsTab, setWsTab] = useState('overview');
  const [qCategoryFilter, setQCategoryFilter] = useState('All');
  const [qDiffFilter, setQDiffFilter] = useState('All');
  const [selectedQuestionId, setSelectedQuestionId] = useState(null);
  const [revealedHints, setRevealedHints] = useState({});
  const [revealedSolutions, setRevealedSolutions] = useState({});
  const [questionNoteDraft, setQuestionNoteDraft] = useState('');
  const [analysisNotesDraft, setAnalysisNotesDraft] = useState('');
  const [savingAnalysis, setSavingAnalysis] = useState(false);
  const [dayNotesDrafts, setDayNotesDrafts] = useState({});

  // Mock Interview state
  const [activeSim, setActiveSim] = useState(null);
  const [simCurrentQ, setSimCurrentQ] = useState(null);
  const [simAnswer, setSimAnswer] = useState('');
  const [simFollowUp, setSimFollowUp] = useState('');
  const [simLastFeedback, setSimLastFeedback] = useState(null);
  const [simRound, setSimRound] = useState('All');
  const [simBusy, setSimBusy] = useState(false);

  const tzOffset = new Date().getTimezoneOffset();

  const loadSessions = async (selectId = null) => {
    setLoadingList(true);
    try {
      const res = await fetch('/api/prep/custom-jd');
      const data = await safeReadJson(res);
      if (res.ok) {
        const list = data.sessions || [];
        setSessions(list);
        setSimulations(data.simulations || []);
        const targetId = selectId || selectedSessionId;
        if (targetId) {
          const found = list.find(s => s.id === targetId);
          if (found) {
            setActiveSession(found);
            setAnalysisNotesDraft(found.jdAnalysis?.editableNotes || '');
            setShowCreateForm(false);
          }
        } else if (list.length > 0 && !activeSession) {
          setSelectedSessionId(list[0].id);
          setActiveSession(list[0]);
          setAnalysisNotesDraft(list[0].jdAnalysis?.editableNotes || '');
          setShowCreateForm(false);
        }
      }
    } catch (e) {
      console.error('Failed to load custom JD sessions:', e);
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    loadSessions();
  }, []);

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter(s =>
      (s.companyName || '').toLowerCase().includes(q) ||
      (s.jobRole || '').toLowerCase().includes(q)
    );
  }, [sessions, historySearch]);

  const handleSelectSession = (session) => {
    setSelectedSessionId(session.id);
    setActiveSession(session);
    setAnalysisNotesDraft(session.jdAnalysis?.editableNotes || '');
    setShowCreateForm(false);
    setWsTab('overview');
    setActiveSim(null);
    setSimCurrentQ(null);
    setSimLastFeedback(null);
    const firstQ = session.technicalQuestions?.[0] || null;
    setSelectedQuestionId(firstQ?.id || null);
    setQuestionNoteDraft(firstQ?.userNotes || '');
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (generating) return;
    setFormError('');

    const c = companyName.trim();
    const r = jobRole.trim();
    const jd = jobDescription.trim();

    if (c.length < 2) return setFormError('Please enter the company name (at least 2 characters).');
    if (r.length < 2) return setFormError('Please enter the job role / designation (at least 2 characters).');
    if (jd.length < MIN_JD_LEN) return setFormError(`Please paste a complete job description (at least ${MIN_JD_LEN} characters; currently ${jd.length}).`);
    if (jd.length > MAX_JD_LEN) return setFormError(`Job description exceeds ${MAX_JD_LEN.toLocaleString()} characters.`);

    setGenerating(true);
    try {
      const res = await fetch('/api/prep/custom-jd', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceType: 'CUSTOM_JD',
          companyName: c,
          jobRole: r,
          jobDescription: jd,
          preferredLanguage,
          roadmapDurationDays
        })
      });
      const data = await safeReadJson(res);
      if (!res.ok) {
        setFormError(data.error || 'Failed to generate interview preparation.');
        return;
      }
      const created = data.session;
      setCompanyName('');
      setJobRole('');
      setJobDescription('');
      setSelectedSessionId(created.id);
      setActiveSession(created);
      setAnalysisNotesDraft(created.jdAnalysis?.editableNotes || '');
      setShowCreateForm(false);
      setWsTab('overview');
      const firstQ = created.technicalQuestions?.[0] || null;
      setSelectedQuestionId(firstQ?.id || null);
      setQuestionNoteDraft(firstQ?.userNotes || '');

      await loadSessions(created.id);
      onRefreshAnalytics && onRefreshAnalytics();
      showToast && showToast(
        data.deduplicated
          ? `Opened existing prep session for ${created.companyName} — ${created.jobRole}.`
          : `Generated interview preparation for ${created.companyName} — ${created.jobRole}.`
      );
    } catch (err) {
      setFormError(err.message || 'Network error while generating preparation.');
    } finally {
      setGenerating(false);
    }
  };

  const handleDeleteSession = async (sessionId, e) => {
    e.stopPropagation();
    try {
      const res = await fetch(`/api/prep/custom-jd/${sessionId}`, { method: 'DELETE' });
      if (!res.ok) {
        const d = await safeReadJson(res);
        showToast && showToast(d.error || 'Failed to delete session');
        return;
      }
      const remaining = sessions.filter(s => s.id !== sessionId);
      setSessions(remaining);
      if (selectedSessionId === sessionId) {
        if (remaining.length > 0) {
          handleSelectSession(remaining[0]);
        } else {
          setSelectedSessionId(null);
          setActiveSession(null);
          setShowCreateForm(true);
        }
      }
      showToast && showToast('Custom JD preparation session deleted.');
    } catch {
      showToast && showToast('Failed to delete session.');
    }
  };

  const patchSession = async (payload, toastMsg = null) => {
    if (!activeSession) return;
    const res = await fetch(`/api/prep/custom-jd/${activeSession.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await safeReadJson(res);
    if (res.ok && data.session) {
      setActiveSession(data.session);
      setSessions(prev => prev.map(s => s.id === data.session.id ? data.session : s));
      if (toastMsg && showToast) showToast(toastMsg);
    } else if (data.error && showToast) {
      showToast(data.error);
    }
  };

  const handleSaveAnalysisNotes = async () => {
    setSavingAnalysis(true);
    try {
      await patchSession({ jdAnalysis: { editableNotes: analysisNotesDraft } }, 'Saved JD analysis notes.');
    } finally {
      setSavingAnalysis(false);
    }
  };

  const handleStartSim = async () => {
    if (!activeSession) return;
    setSimBusy(true);
    try {
      const res = await fetch(`/api/prep/custom-jd/${activeSession.id}/simulation/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ round: simRound, preferredLanguage: activeSession.preferredLanguage || 'C++' })
      });
      const data = await safeReadJson(res);
      if (res.ok) {
        setActiveSim(data.simulation);
        setSimCurrentQ(data.currentQuestion);
        setSimAnswer('');
        setSimFollowUp('');
        setSimLastFeedback(null);
      } else {
        showToast && showToast(data.error || 'Failed to start mock interview.');
      }
    } finally {
      setSimBusy(false);
    }
  };

  const handleSubmitSimAnswer = async (e) => {
    e.preventDefault();
    if (!activeSim || !simAnswer.trim()) return;
    setSimBusy(true);
    try {
      const res = await fetch(`/api/prep/custom-jd/simulation/${activeSim.id}/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answer: simAnswer, followUpAnswer: simFollowUp || null, timezoneOffsetMinutes: tzOffset })
      });
      const data = await safeReadJson(res);
      if (res.ok) {
        setActiveSim(data.simulation);
        setSimCurrentQ(data.nextQuestion);
        setSimLastFeedback(data.lastTurnFeedback);
        setSimAnswer('');
        setSimFollowUp('');
        loadSessions(activeSession?.id);
        onRefreshAnalytics && onRefreshAnalytics();
      } else {
        showToast && showToast(data.error || 'Failed to evaluate answer.');
      }
    } finally {
      setSimBusy(false);
    }
  };

  const filteredQuestions = useMemo(() => {
    const tq = activeSession?.technicalQuestions || [];
    return tq.filter(q => {
      if (qCategoryFilter !== 'All' && q.category !== qCategoryFilter) return false;
      if (qDiffFilter !== 'All' && q.difficulty !== qDiffFilter) return false;
      return true;
    });
  }, [activeSession, qCategoryFilter, qDiffFilter]);

  const selectedQuestion = useMemo(() => {
    return filteredQuestions.find(q => q.id === selectedQuestionId) || filteredQuestions[0] || null;
  }, [filteredQuestions, selectedQuestionId]);

  const jdCharCount = jobDescription.trim().length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left Sidebar: New Session CTA + Custom JD History */}
      <div className="lg:col-span-4 space-y-4">
        <div className="bg-[#111420] border border-[#1f2430] rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white">Custom JD Prep History</h2>
              <p className="text-[11px] text-gray-400">Saved sessions without creating applications</p>
            </div>
            <button
              type="button"
              onClick={() => { setShowCreateForm(true); setFormError(''); }}
              className="px-3 py-1.5 rounded-xl bg-brand-emerald text-black text-xs font-semibold flex items-center gap-1 hover:opacity-90"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Custom JD</span>
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              placeholder="Search saved company or role..."
              aria-label="Search saved custom JD sessions"
              className="w-full bg-[#0b0e17] border border-[#22293a] rounded-xl pl-8 pr-3 py-2 text-xs text-white placeholder-gray-500"
            />
          </div>

          {loadingList ? (
            <div className="py-6 text-center text-xs text-gray-400">Loading saved sessions...</div>
          ) : filteredHistory.length === 0 ? (
            <div className="py-6 text-center text-xs text-gray-400 border border-dashed border-[#22293a] rounded-xl p-3">
              {sessions.length === 0
                ? 'No custom JD sessions yet. Paste any job description to generate your first workspace.'
                : 'No saved sessions match your search.'}
            </div>
          ) : (
            <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
              {filteredHistory.map(sess => {
                const isSelected = !showCreateForm && activeSession?.id === sess.id;
                const pct = sess.progress?.overallPercent ?? 0;
                return (
                  <div
                    key={sess.id}
                    onClick={() => handleSelectSession(sess)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') handleSelectSession(sess); }}
                    className={`p-3 rounded-xl border cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-[#172033] border-brand-emerald/60'
                        : 'bg-[#0c101a] border-[#1f2430] hover:border-[#2e364a]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">{sess.companyName}</div>
                        <div className="text-[11px] text-sky-300 truncate">{sess.jobRole}</div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteSession(sess.id, e)}
                        aria-label={`Delete ${sess.companyName} session`}
                        className="p-1 rounded text-gray-500 hover:text-rose-400 hover:bg-rose-950/30"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[10px] text-gray-400 font-mono">
                      <span>{sess.roadmapDurationDays || 14}d plan · {pct}%</span>
                      <span>{new Date(sess.updatedAt || sess.createdAt).toLocaleDateString()}</span>
                    </div>
                    <div className="mt-1.5 h-1 bg-[#1b2233] rounded-full overflow-hidden">
                      <div className="h-full bg-brand-emerald" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right Main Panel: Either Custom JD Creation Form OR Active Prep Workspace */}
      <div className="lg:col-span-8">
        {showCreateForm || !activeSession ? (
          <form onSubmit={handleGenerate} className="bg-[#111420] border border-[#1f2430] rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-block px-2 py-0.5 rounded bg-emerald-950/60 border border-brand-emerald/40 text-brand-emerald text-[10px] font-mono uppercase mb-1">
                  Option B · Custom JD Preparation
                </span>
                <h2 className="text-lg font-bold text-white">Prepare Using Custom Job Description</h2>
                <p className="text-xs text-gray-400 mt-0.5">
                  Paste any target role’s job description to generate a personalized interview workspace without creating an application record.
                </p>
              </div>
              {activeSession && (
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="px-3 py-1.5 rounded-xl bg-[#1a2234] text-xs text-gray-200 hover:bg-[#232d42]"
                >
                  Back to Workspace
                </button>
              )}
            </div>

            {formError && (
              <div role="alert" className="p-3 rounded-xl bg-rose-950/40 border border-rose-700/50 text-xs text-rose-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                <span>{formError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="custom-jd-company" className="block text-xs font-medium text-gray-300 mb-1">
                  Company Name <span className="text-rose-400">*</span>
                </label>
                <input
                  id="custom-jd-company"
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g., Amazon"
                  className="w-full bg-[#0b0e17] border border-[#22293a] rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500"
                />
              </div>
              <div>
                <label htmlFor="custom-jd-role" className="block text-xs font-medium text-gray-300 mb-1">
                  Job Role / Designation <span className="text-rose-400">*</span>
                </label>
                <input
                  id="custom-jd-role"
                  type="text"
                  required
                  value={jobRole}
                  onChange={(e) => setJobRole(e.target.value)}
                  placeholder="e.g., Software Development Engineer Intern"
                  className="w-full bg-[#0b0e17] border border-[#22293a] rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="custom-jd-lang" className="block text-xs font-medium text-gray-300 mb-1">
                  Preferred Coding Language
                </label>
                <select
                  id="custom-jd-lang"
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value)}
                  className="w-full bg-[#0b0e17] border border-[#22293a] rounded-xl px-3 py-2 text-xs text-white"
                >
                  <option value="C++">C++ (C++17 / C++20)</option>
                  <option value="Python">Python 3</option>
                  <option value="Java">Java</option>
                  <option value="JavaScript">JavaScript</option>
                </select>
              </div>
              <div>
                <label htmlFor="custom-jd-duration" className="block text-xs font-medium text-gray-300 mb-1">
                  Roadmap Duration
                </label>
                <select
                  id="custom-jd-duration"
                  value={roadmapDurationDays}
                  onChange={(e) => setRoadmapDurationDays(Number(e.target.value))}
                  className="w-full bg-[#0b0e17] border border-[#22293a] rounded-xl px-3 py-2 text-xs text-white"
                >
                  <option value={7}>7 Days (Sprint)</option>
                  <option value={14}>14 Days (Balanced)</option>
                  <option value={30}>30 Days (Comprehensive)</option>
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="custom-jd-text" className="block text-xs font-medium text-gray-300">
                  Complete Job Description <span className="text-rose-400">*</span>
                </label>
                <span className={`text-[11px] font-mono ${jdCharCount < MIN_JD_LEN || jdCharCount > MAX_JD_LEN ? 'text-amber-300' : 'text-gray-400'}`}>
                  {jdCharCount.toLocaleString()} / {MAX_JD_LEN.toLocaleString()} chars (min {MIN_JD_LEN})
                </span>
              </div>
              <textarea
                id="custom-jd-text"
                rows={9}
                required
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste the complete job description, responsibilities, required skills, and preferred qualifications..."
                className="w-full bg-[#0b0e17] border border-[#22293a] rounded-xl p-3 text-xs text-white placeholder-gray-500 leading-relaxed"
              />
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-[11px] text-gray-400">
                Does not create an application record or mark you as applied.
              </span>
              <button
                type="submit"
                disabled={generating}
                className="px-4 py-2.5 rounded-xl bg-brand-emerald text-black text-xs font-bold flex items-center gap-2 disabled:opacity-60"
              >
                {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>{generating ? 'Analyzing JD & Building Workspace...' : 'Generate Interview Preparation'}</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="bg-[#111420] border border-[#1f2430] rounded-2xl p-5 space-y-4">
            {/* Workspace Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-[#1f2430]">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded bg-sky-950/60 border border-sky-700/40 text-sky-300 text-[10px] font-mono">
                    CUSTOM JD SESSION
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#1a2234] text-gray-300 text-[10px] font-mono">
                    {activeSession.jdAnalysis?.roleArchetype?.toUpperCase()}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-white mt-1">
                  {activeSession.companyName} — {activeSession.jobRole}
                </h2>
                <p className="text-[11px] text-gray-400">
                  Progress: {activeSession.progress?.questionsPracticed || 0}/{activeSession.progress?.questionsTotal || 0} technical Qs · {activeSession.progress?.roadmapDaysCompleted || 0}/{activeSession.progress?.roadmapTotalDays || 0} roadmap days ({activeSession.progress?.overallPercent || 0}%)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateForm(true)}
                className="px-3 py-1.5 rounded-xl bg-[#1a2234] text-xs text-gray-200 hover:bg-[#232d42] flex items-center gap-1.5 self-start"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Analyze Another JD</span>
              </button>
            </div>

            {/* Workspace Module Sub-Tabs */}
            <div className="flex flex-wrap gap-1.5 bg-[#0b0e17] p-1.5 rounded-xl border border-[#1f2430]">
              {WORKSPACE_TABS.map(tab => {
                const Icon = tab.icon;
                const active = wsTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setWsTab(tab.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1.5 transition-all ${
                      active ? 'bg-brand-emerald text-black font-semibold' : 'text-gray-300 hover:bg-[#171e2e]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* 1. OVERVIEW */}
            {wsTab === 'overview' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="p-3 rounded-xl bg-[#0c101a] border border-[#1f2430]">
                    <div className="text-[10px] text-gray-400 uppercase">Overall Progress</div>
                    <div className="text-lg font-bold text-brand-emerald mt-0.5">{activeSession.progress?.overallPercent || 0}%</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#0c101a] border border-[#1f2430]">
                    <div className="text-[10px] text-gray-400 uppercase">Required Skills</div>
                    <div className="text-lg font-bold text-white mt-0.5">{activeSession.jdAnalysis?.requiredSkills?.length || 0}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#0c101a] border border-[#1f2430]">
                    <div className="text-[10px] text-gray-400 uppercase">DSA Recommended</div>
                    <div className="text-lg font-bold text-sky-300 mt-0.5">{activeSession.dsaRecommendations?.length || 0}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#0c101a] border border-[#1f2430]">
                    <div className="text-[10px] text-gray-400 uppercase">Study Plan</div>
                    <div className="text-lg font-bold text-indigo-300 mt-0.5">{activeSession.roadmapDurationDays || 14} Days</div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#0c101a] border border-[#1f2430] space-y-2">
                  <div className="text-xs font-bold text-white">Likely Interview Focus Areas</div>
                  <div className="flex flex-wrap gap-1.5">
                    {(activeSession.jdAnalysis?.likelyInterviewFocusAreas || []).map((f, i) => (
                      <span key={i} className="px-2.5 py-1 rounded-lg bg-[#141c2e] border border-[#22304d] text-[11px] text-sky-200">{f}</span>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <button type="button" onClick={() => setWsTab('questions')} className="p-3 rounded-xl bg-[#0e1522] border border-[#1d2b44] text-left hover:border-brand-emerald/50">
                    <div className="font-bold text-white flex items-center justify-between">Technical Questions <ArrowRight className="w-3.5 h-3.5 text-brand-emerald" /></div>
                    <div className="text-[11px] text-gray-400 mt-1">{activeSession.technicalQuestions?.length || 0} JD-grounded questions</div>
                  </button>
                  <button type="button" onClick={() => setWsTab('roadmap')} className="p-3 rounded-xl bg-[#0e1522] border border-[#1d2b44] text-left hover:border-brand-emerald/50">
                    <div className="font-bold text-white flex items-center justify-between">Preparation Roadmap <ArrowRight className="w-3.5 h-3.5 text-brand-emerald" /></div>
                    <div className="text-[11px] text-gray-400 mt-1">{activeSession.roadmapDurationDays}-day actionable checklist</div>
                  </button>
                  <button type="button" onClick={() => setWsTab('mock')} className="p-3 rounded-xl bg-[#0e1522] border border-[#1d2b44] text-left hover:border-brand-emerald/50">
                    <div className="font-bold text-white flex items-center justify-between">Mock Interview <ArrowRight className="w-3.5 h-3.5 text-brand-emerald" /></div>
                    <div className="text-[11px] text-gray-400 mt-1">Interactive role-specific simulation</div>
                  </button>
                </div>
              </div>
            )}

            {/* 2. JD ANALYSIS */}
            {wsTab === 'jd_analysis' && (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-[#0c101a] border border-[#1f2430] space-y-2">
                    <div className="font-bold text-brand-emerald uppercase text-[10px]">Required Technical Skills (Explicit)</div>
                    <div className="flex flex-wrap gap-1.5">
                      {(activeSession.jdAnalysis?.requiredSkills || []).length > 0
                        ? activeSession.jdAnalysis.requiredSkills.map((s, i) => (
                            <span key={i} className="px-2 py-0.5 rounded bg-emerald-950/50 border border-emerald-800/40 text-emerald-200 text-[11px]">{s}</span>
                          ))
                        : <span className="text-gray-400">No explicit required skills matched.</span>}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#0c101a] border border-[#1f2430] space-y-2">
                    <div className="font-bold text-sky-300 uppercase text-[10px]">Preferred / Bonus Skills (Explicit)</div>
                    <div className="flex flex-wrap gap-1.5">
                      {(activeSession.jdAnalysis?.preferredSkills || []).length > 0
                        ? activeSession.jdAnalysis.preferredSkills.map((s, i) => (
                            <span key={i} className="px-2 py-0.5 rounded bg-sky-950/50 border border-sky-800/40 text-sky-200 text-[11px]">{s}</span>
                          ))
                        : <span className="text-gray-400">None explicitly marked as preferred.</span>}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-[#0c101a] border border-[#1f2430] space-y-1.5">
                    <div className="font-bold text-gray-300 uppercase text-[10px]">Responsibilities</div>
                    <ul className="list-disc list-inside space-y-1 text-gray-300 text-[11px]">
                      {(activeSession.jdAnalysis?.responsibilities || []).slice(0, 6).map((r, i) => <li key={i}>{r}</li>)}
                    </ul>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#0c101a] border border-[#1f2430] space-y-2">
                    <div className="font-bold text-amber-300 uppercase text-[10px]">Inferred Preparation Topics</div>
                    <ul className="list-disc list-inside space-y-1 text-amber-100/90 text-[11px]">
                      {(activeSession.jdAnalysis?.inferredTopics || []).map((t, i) => <li key={i}>{t}</li>)}
                    </ul>
                    {activeSession.jdAnalysis?.profileAvailable && (
                      <div className="pt-2 border-t border-[#1f2430]">
                        <div className="font-bold text-rose-300 uppercase text-[10px] mb-1">Profile Skill Gaps</div>
                        <div className="flex flex-wrap gap-1">
                          {(activeSession.jdAnalysis?.candidateSkillGaps || []).slice(0, 8).map((g, i) => (
                            <span key={i} className="px-2 py-0.5 rounded bg-rose-950/40 text-rose-200 text-[10px]">{g}</span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#0c101a] border border-[#1f2430] space-y-2">
                  <div className="flex items-center justify-between">
                    <label htmlFor="jd-analysis-notes" className="font-bold text-gray-300 uppercase text-[10px]">
                      Editable Analysis Notes
                    </label>
                    <button
                      type="button"
                      disabled={savingAnalysis}
                      onClick={handleSaveAnalysisNotes}
                      className="px-2.5 py-1 rounded-lg bg-[#1a2234] text-brand-emerald hover:bg-[#232d42] flex items-center gap-1 text-[11px]"
                    >
                      <Save className="w-3 h-3" />
                      <span>{savingAnalysis ? 'Saving...' : 'Save Notes'}</span>
                    </button>
                  </div>
                  <textarea
                    id="jd-analysis-notes"
                    rows={3}
                    value={analysisNotesDraft}
                    onChange={(e) => setAnalysisNotesDraft(e.target.value)}
                    placeholder="Add custom focus areas, team details, or recruiter notes..."
                    className="w-full bg-[#090c14] border border-[#22293a] rounded-xl p-2.5 text-xs text-white"
                  />
                </div>
              </div>
            )}

            {/* 3. TECHNICAL QUESTIONS */}
            {wsTab === 'questions' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <select
                    value={qCategoryFilter}
                    onChange={(e) => setQCategoryFilter(e.target.value)}
                    aria-label="Filter questions by category"
                    className="bg-[#0b0e17] border border-[#22293a] rounded-lg px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="All">All Categories</option>
                    {Array.from(new Set((activeSession.technicalQuestions || []).map(q => q.category))).map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                  <select
                    value={qDiffFilter}
                    onChange={(e) => setQDiffFilter(e.target.value)}
                    aria-label="Filter questions by difficulty"
                    className="bg-[#0b0e17] border border-[#22293a] rounded-lg px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="All">All Difficulties</option>
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                  <div className="md:col-span-5 space-y-2 max-h-[420px] overflow-y-auto pr-1">
                    {filteredQuestions.map(q => {
                      const active = selectedQuestion?.id === q.id;
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => { setSelectedQuestionId(q.id); setQuestionNoteDraft(q.userNotes || ''); }}
                          className={`w-full text-left p-2.5 rounded-xl border transition-all ${
                            active ? 'bg-[#172033] border-brand-emerald/60' : 'bg-[#0c101a] border-[#1f2430] hover:border-[#2e364a]'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[10px] text-gray-400">
                            <span className="truncate">{q.category}</span>
                            <span className="font-mono">{q.difficulty}</span>
                          </div>
                          <div className="text-xs font-semibold text-white mt-1 line-clamp-2">{q.topic || q.question}</div>
                          <div className="mt-1 text-[10px] text-brand-emerald">{q.status === 'mastered' ? 'Mastered' : q.status === 'practiced' ? 'Practiced' : 'Unattempted'}</div>
                        </button>
                      );
                    })}
                  </div>

                  {selectedQuestion && (
                    <div className="md:col-span-7 p-4 rounded-xl bg-[#0c101a] border border-[#1f2430] space-y-3 text-xs">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded bg-[#162033] text-sky-300 text-[10px] font-mono">{selectedQuestion.category} · {selectedQuestion.difficulty}</span>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => patchSession({ questionId: selectedQuestion.id, status: 'practiced' }, 'Marked as Practiced.')}
                            className="px-2 py-1 rounded bg-[#182234] text-sky-200 hover:bg-[#22304a]"
                          >
                            Mark Practiced
                          </button>
                          <button
                            type="button"
                            onClick={() => patchSession({ questionId: selectedQuestion.id, status: 'mastered' }, 'Marked as Mastered.')}
                            className="px-2 py-1 rounded bg-emerald-950/60 border border-brand-emerald/40 text-brand-emerald"
                          >
                            Mark Mastered
                          </button>
                        </div>
                      </div>

                      <p className="text-sm text-white font-medium leading-relaxed">{selectedQuestion.question || selectedQuestion.prompt}</p>

                      <div className="p-2.5 rounded-lg bg-[#0f1726] border border-[#1c2b45] text-[11px] text-sky-200">
                        <strong>Why it matters for this role: </strong>{selectedQuestion.whyItMatters || selectedQuestion.whyAsked}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setRevealedHints(p => ({ ...p, [selectedQuestion.id]: !p[selectedQuestion.id] }))}
                          className="px-2.5 py-1 rounded-lg bg-[#161b29] border border-[#242c40] text-amber-300 flex items-center gap-1"
                        >
                          <Lightbulb className="w-3.5 h-3.5" />
                          <span>{revealedHints[selectedQuestion.id] ? 'Hide Hints' : 'Show Hints'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setRevealedSolutions(p => ({ ...p, [selectedQuestion.id]: !p[selectedQuestion.id] }))}
                          className="px-2.5 py-1 rounded-lg bg-[#161b29] border border-[#242c40] text-brand-emerald flex items-center gap-1"
                        >
                          <HelpCircle className="w-3.5 h-3.5" />
                          <span>{revealedSolutions[selectedQuestion.id] ? 'Hide Answer Framework' : 'Reveal Answer Framework'}</span>
                        </button>
                      </div>

                      {revealedHints[selectedQuestion.id] && (
                        <ul className="p-2.5 rounded-lg bg-amber-950/20 border border-amber-800/30 text-[11px] text-amber-200 list-disc list-inside space-y-1">
                          {(selectedQuestion.hints || []).map((h, i) => <li key={i}>{h}</li>)}
                        </ul>
                      )}

                      {revealedSolutions[selectedQuestion.id] && (
                        <div className="p-3 rounded-lg bg-[#0e151f] border border-[#1e2d42] space-y-2 text-[11px]">
                          <div className="font-bold text-brand-emerald uppercase text-[10px]">Answer Framework</div>
                          <p className="text-gray-200 leading-relaxed">{selectedQuestion.answerFramework || selectedQuestion.solutionOrApproach}</p>
                          <div className="flex flex-wrap gap-1">
                            {(selectedQuestion.conceptsToMention || []).map((c, i) => (
                              <span key={i} className="px-2 py-0.5 rounded bg-[#142030] text-sky-300 font-mono text-[10px]">{c}</span>
                            ))}
                          </div>
                          {(selectedQuestion.followUpQuestions || []).length > 0 && (
                            <div className="pt-1 text-indigo-200">
                              <strong>Follow-ups: </strong>{selectedQuestion.followUpQuestions.join(' · ')}
                            </div>
                          )}
                        </div>
                      )}

                      <div className="pt-2 border-t border-[#1f2430] space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] text-gray-400">Personal Answer Notes</span>
                          <button
                            type="button"
                            onClick={() => patchSession({ questionId: selectedQuestion.id, userNotes: questionNoteDraft }, 'Saved question notes.')}
                            className="px-2 py-0.5 rounded bg-[#1a2234] text-brand-emerald text-[11px]"
                          >
                            Save Notes
                          </button>
                        </div>
                        <textarea
                          rows={2}
                          value={questionNoteDraft}
                          onChange={(e) => setQuestionNoteDraft(e.target.value)}
                          className="w-full bg-[#090c14] border border-[#22293a] rounded-lg p-2 text-xs text-white"
                          placeholder="Write your approach, edge cases, or talking points..."
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 4. DSA */}
            {wsTab === 'dsa' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-gray-400">Recommended coding problems from CareerOS’s verified DSA problem bank.</p>
                  {onNavigateSection && (
                    <button
                      type="button"
                      onClick={() => onNavigateSection('dsa_planner')}
                      className="px-3 py-1.5 rounded-xl bg-brand-emerald text-black text-xs font-semibold flex items-center gap-1"
                    >
                      <span>Open DSA Coding Workspace</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {(activeSession.dsaRecommendations || []).map(prob => (
                    <div key={prob.problemId} className="p-3.5 rounded-xl bg-[#0c101a] border border-[#1f2430] space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-white">{prob.title}</span>
                        <span className="px-2 py-0.5 rounded bg-[#172033] text-sky-300 text-[10px] font-mono">{prob.difficulty}</span>
                      </div>
                      <div className="text-[11px] text-gray-400">{prob.topic} · Status: <span className="text-brand-emerald">{prob.practiceStatus}</span></div>
                      <p className="text-[11px] text-gray-300">{prob.reasonForRecommendation}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 5. CS FUNDAMENTALS */}
            {wsTab === 'cs' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-gray-400">Core CS topics prioritized for {activeSession.jobRole}.</p>
                  {onNavigateSection && (
                    <button
                      type="button"
                      onClick={() => onNavigateSection('cs_fundamentals')}
                      className="px-3 py-1.5 rounded-xl bg-[#1a2234] text-sky-300 text-xs font-semibold flex items-center gap-1"
                    >
                      <span>Open CS Fundamentals</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="space-y-2.5">
                  {(activeSession.csFundamentals || []).map(item => (
                    <div key={item.topicKey} className="p-3.5 rounded-xl bg-[#0c101a] border border-[#1f2430] text-xs space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-white">{item.subject}: {item.title}</span>
                        <span className="px-2 py-0.5 rounded bg-amber-950/50 text-amber-300 text-[10px] font-mono">{item.priority} Priority</span>
                      </div>
                      <p className="text-[11px] text-gray-300">{item.reason}</p>
                      <div className="flex flex-wrap gap-1">
                        {(item.keyConcepts || []).map((c, i) => (
                          <span key={i} className="px-2 py-0.5 rounded bg-[#141c2d] text-gray-300 text-[10px]">{c}</span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 6. SYSTEM DESIGN */}
            {wsTab === 'system_design' && (
              <div className="space-y-3 text-xs">
                <div className="p-3 rounded-xl bg-indigo-950/30 border border-indigo-800/40 text-indigo-200 flex items-center justify-between gap-3">
                  <span>{activeSession.systemDesign?.seniorityNote}</span>
                  {onNavigateSection && (
                    <button
                      type="button"
                      onClick={() => onNavigateSection('system_design')}
                      className="px-3 py-1.5 rounded-xl bg-[#1a2234] text-indigo-200 text-xs font-semibold shrink-0"
                    >
                      Open System Design
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {(activeSession.systemDesign?.modules || []).map(mod => (
                    <div key={mod.topicKey} className="p-3.5 rounded-xl bg-[#0c101a] border border-[#1f2430] space-y-1.5">
                      <div className="text-[10px] text-indigo-300 uppercase font-mono">{mod.section} · {mod.level}</div>
                      <div className="font-bold text-white">{mod.title}</div>
                      <ul className="list-disc list-inside text-[11px] text-gray-300 space-y-0.5">
                        {(mod.keySubtopics || []).map((s, i) => <li key={i}>{s}</li>)}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 7. COMPANY PREP */}
            {wsTab === 'company' && (
              <div className="space-y-3 text-xs">
                <div className="p-3.5 rounded-xl bg-[#0f1726] border border-[#1f304d] text-sky-200">
                  {activeSession.companyPreparation?.disclaimer}
                </div>
                {activeSession.companyPreparation?.verifiedInfoAvailable && activeSession.companyPreparation?.verifiedOverview && (
                  <div className="p-4 rounded-xl bg-[#0c101a] border border-brand-emerald/40 space-y-1.5">
                    <div className="text-[10px] text-brand-emerald uppercase font-mono">Verified Directory Overview</div>
                    <div className="text-white font-semibold">{activeSession.companyName} · {activeSession.companyPreparation.verifiedOverview.industry}</div>
                    <p className="text-gray-300 text-[11px]">{activeSession.companyPreparation.verifiedOverview.summary}</p>
                  </div>
                )}
                <div className="p-4 rounded-xl bg-[#0c101a] border border-[#1f2430] space-y-2">
                  <div className="font-bold text-white">Role &amp; Engineering Context</div>
                  <ul className="list-disc list-inside text-gray-300 text-[11px] space-y-1">
                    {(activeSession.companyPreparation?.roleContext?.engineeringChallenges || []).map((c, i) => <li key={i}>{c}</li>)}
                  </ul>
                </div>
              </div>
            )}

            {/* 8. HR & BEHAVIORAL */}
            {wsTab === 'hr' && (
              <div className="space-y-3 text-xs">
                <div className="p-3 rounded-xl bg-[#0f1726] border border-[#1f304d] text-sky-200">
                  {activeSession.hrPreparation?.guidance}
                </div>
                <div className="space-y-2.5">
                  {(activeSession.hrPreparation?.questions || []).map(hq => (
                    <div key={hq.id} className="p-3.5 rounded-xl bg-[#0c101a] border border-[#1f2430] space-y-1.5">
                      <div className="font-bold text-white">{hq.question}</div>
                      <p className="text-[11px] text-gray-300"><strong>Framework: </strong>{hq.framework}</p>
                      <div className="flex flex-wrap gap-1">
                        {(hq.focusPoints || []).map((fp, i) => (
                          <span key={i} className="px-2 py-0.5 rounded bg-[#141c2d] text-emerald-300 text-[10px]">{fp}</span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 9. PERSONALIZED ROADMAP */}
            {wsTab === 'roadmap' && (
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="text-gray-300">
                    Completed: <strong className="text-brand-emerald">{activeSession.progress?.roadmapDaysCompleted || 0}/{activeSession.progress?.roadmapTotalDays || 0}</strong> days
                  </div>
                  <div className="flex items-center gap-1.5">
                    {[7, 14, 30].map(d => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => patchSession({ roadmapDurationDays: d }, `Updated roadmap to ${d} days.`)}
                        className={`px-2.5 py-1 rounded-lg font-mono text-[11px] ${
                          activeSession.roadmapDurationDays === d
                            ? 'bg-brand-emerald text-black font-bold'
                            : 'bg-[#171d2c] text-gray-300 hover:bg-[#222b40]'
                        }`}
                      >
                        {d} Days
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5 max-h-[480px] overflow-y-auto pr-1">
                  {(activeSession.roadmap || []).map(dayItem => (
                    <div key={dayItem.day} className="p-3.5 rounded-xl bg-[#0c101a] border border-[#1f2430] space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => patchSession({ roadmapDay: dayItem.day, completed: !dayItem.completed })}
                          className="flex items-center gap-2 text-left"
                        >
                          {dayItem.completed
                            ? <CheckCircle2 className="w-4 h-4 text-brand-emerald shrink-0" />
                            : <Circle className="w-4 h-4 text-gray-500 shrink-0" />}
                          <span className={`font-bold ${dayItem.completed ? 'text-brand-emerald line-through' : 'text-white'}`}>
                            {dayItem.title}
                          </span>
                        </button>
                        <span className="text-[10px] font-mono text-gray-400 shrink-0">{dayItem.estimatedMinutes} min</span>
                      </div>
                      <ul className="list-disc list-inside text-[11px] text-gray-300 space-y-0.5">
                        {(dayItem.practiceTasks || []).map((t, i) => <li key={i}>{t}</li>)}
                      </ul>
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={dayNotesDrafts[dayItem.day] ?? dayItem.notes ?? ''}
                          onChange={(e) => setDayNotesDrafts(prev => ({ ...prev, [dayItem.day]: e.target.value }))}
                          placeholder="Add day note or adjustment..."
                          className="flex-1 bg-[#090c14] border border-[#22293a] rounded-lg px-2.5 py-1 text-[11px] text-white"
                        />
                        <button
                          type="button"
                          onClick={() => patchSession({ roadmapDay: dayItem.day, notes: dayNotesDrafts[dayItem.day] ?? dayItem.notes ?? '' }, `Saved Day ${dayItem.day} note.`)}
                          className="px-2.5 py-1 rounded-lg bg-[#1a2234] text-brand-emerald text-[11px]"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 10. MOCK INTERVIEW */}
            {wsTab === 'mock' && (
              <div className="space-y-4 text-xs">
                {!activeSim ? (
                  <div className="p-4 rounded-xl bg-[#0c101a] border border-[#1f2430] space-y-3">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div>
                        <div className="font-bold text-white text-sm">Role-Specific Mock Interview</div>
                        <p className="text-[11px] text-gray-400">
                          Uses your {activeSession.companyName} — {activeSession.jobRole} generated questions. Evaluated via CareerOS’s deterministic rubric (not an external interviewer).
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={simRound}
                          onChange={(e) => setSimRound(e.target.value)}
                          aria-label="Select mock interview round"
                          className="bg-[#0b0e17] border border-[#22293a] rounded-lg px-2.5 py-1.5 text-xs text-white"
                        >
                          <option value="All">Mixed Rounds</option>
                          {(activeSession.rounds || []).map(r => <option key={r} value={r}>{r}</option>)}
                        </select>
                        <button
                          type="button"
                          disabled={simBusy}
                          onClick={handleStartSim}
                          className="px-3.5 py-2 rounded-xl bg-brand-emerald text-black font-bold"
                        >
                          {simBusy ? 'Starting...' : 'Start Mock Interview'}
                        </button>
                      </div>
                    </div>

                    {simulations.filter(s => s.customSessionId === activeSession.id).length > 0 && (
                      <div className="pt-2 border-t border-[#1f2430] space-y-1.5">
                        <div className="text-[10px] uppercase text-gray-400 font-mono">Past Simulations for This Session</div>
                        {simulations.filter(s => s.customSessionId === activeSession.id).map(sim => (
                          <div key={sim.id} className="p-2.5 rounded-lg bg-[#090c14] border border-[#1f2430] flex items-center justify-between">
                            <span>{sim.round} · {new Date(sim.startedAt).toLocaleDateString()}</span>
                            <span className="font-mono text-brand-emerald">{sim.status === 'completed' ? `${sim.overallScore}/100` : 'In Progress'}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-[#0c101a] border border-[#1f2430] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white">Mock Interview · {activeSim.company} ({activeSim.round})</span>
                      <button
                        type="button"
                        onClick={() => { setActiveSim(null); setSimCurrentQ(null); }}
                        className="text-[11px] text-gray-400 hover:text-white"
                      >
                        Close Simulation
                      </button>
                    </div>

                    {simLastFeedback && (
                      <div className="p-3 rounded-xl bg-[#0e1726] border border-[#1e3150] space-y-1.5">
                        <div className="font-bold text-brand-emerald">Turn Feedback: {simLastFeedback.scores?.overall}/100</div>
                        <div className="text-[11px] text-gray-300">
                          Technical Correctness: {simLastFeedback.scores?.technicalCorrectness}% · Clarity: {simLastFeedback.scores?.clarity}%
                        </div>
                        <p className="text-[11px] text-gray-200">{simLastFeedback.constructiveFeedback}</p>
                        {simLastFeedback.missingConcepts?.length > 0 && (
                          <div className="text-[11px] text-amber-300">Missing concepts: {simLastFeedback.missingConcepts.join(', ')}</div>
                        )}
                      </div>
                    )}

                    {activeSim.status === 'completed' ? (
                      <div className="p-4 rounded-xl bg-emerald-950/30 border border-brand-emerald/40 space-y-2">
                        <div className="text-sm font-bold text-brand-emerald">Simulation Complete — Overall Score: {activeSim.overallScore}/100</div>
                        <p className="text-xs text-gray-200">{activeSim.finalFeedback?.summary}</p>
                        <div className="text-[11px] text-gray-400">{activeSim.finalFeedback?.evaluationDisclosure}</div>
                      </div>
                    ) : simCurrentQ && (
                      <form onSubmit={handleSubmitSimAnswer} className="space-y-3">
                        <div className="p-3 rounded-xl bg-[#090c14] border border-[#1f2430]">
                          <div className="text-[10px] text-sky-300 font-mono mb-1">Question {activeSim.currentIndex + 1} · {simCurrentQ.category}</div>
                          <p className="text-sm text-white font-medium">{simCurrentQ.prompt || simCurrentQ.question}</p>
                        </div>
                        <textarea
                          rows={4}
                          required
                          value={simAnswer}
                          onChange={(e) => setSimAnswer(e.target.value)}
                          placeholder="Write your technical/behavioral answer explaining reasoning, edge cases, and trade-offs..."
                          className="w-full bg-[#090c14] border border-[#22293a] rounded-xl p-3 text-xs text-white"
                        />
                        <button
                          type="submit"
                          disabled={simBusy || !simAnswer.trim()}
                          className="px-4 py-2 rounded-xl bg-brand-emerald text-black font-bold disabled:opacity-60"
                        >
                          {simBusy ? 'Evaluating...' : 'Submit Answer'}
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
