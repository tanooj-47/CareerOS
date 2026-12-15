import React, { useState, useEffect } from 'react';
import {
  Briefcase, Calendar, Play, CheckCircle2, Circle, Code,
  ChevronRight, HelpCircle, Lightbulb, AlertTriangle, FileText,
  Sparkles, RefreshCw, MessageSquare, ShieldAlert
} from 'lucide-react';

export default function AppliedJobPrepPanel({ showToast, onRefreshAnalytics }) {
  const [appliedJobs, setAppliedJobs] = useState([]);
  const [simulations, setSimulations] = useState([]);
  const [selectedAppId, setSelectedAppId] = useState(null);
  const [workspace, setWorkspace] = useState(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingWs, setLoadingWs] = useState(false);

  const [preferredLanguage, setPreferredLanguage] = useState('C++');
  const [revisitFundamentals, setRevisitFundamentals] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedRound, setSelectedRound] = useState('All');
  const [selectedDifficulty, setSelectedDifficulty] = useState('All');
  const [selectedQuestion, setSelectedQuestion] = useState(null);
  const [revealedSolutions, setRevealedSolutions] = useState({});
  const [revealedHints, setRevealedHints] = useState({});
  const [codeDrafts, setCodeDrafts] = useState({});
  const [noteDraft, setNoteDraft] = useState('');

  // Mock Interview Simulator state
  const [activeSim, setActiveSim] = useState(null);
  const [simCurrentQ, setSimCurrentQ] = useState(null);
  const [simAnswer, setSimAnswer] = useState('');
  const [simFollowUp, setSimFollowUp] = useState('');
  const [simLastFeedback, setSimLastFeedback] = useState(null);
  const [simBusy, setSimBusy] = useState(false);

  const tzOffset = new Date().getTimezoneOffset();

  const loadAppliedList = async () => {
    setLoadingList(true);
    try {
      const res = await fetch(`/api/prep/applied-jobs?timezoneOffsetMinutes=${tzOffset}`);
      const data = await res.json();
      setAppliedJobs(data.appliedJobs || []);
      setSimulations(data.simulations || []);
      if (!selectedAppId && data.appliedJobs?.length > 0) {
        setSelectedAppId(data.appliedJobs[0].applicationId);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingList(false);
    }
  };

  const loadOrCreateWorkspace = async (appId, lang = preferredLanguage, regenerate = false, revisitFlag = revisitFundamentals) => {
    if (!appId) return;
    setLoadingWs(true);
    try {
      const res = await fetch(`/api/prep/applied-jobs/${appId}/workspace`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preferredLanguage: lang, regenerate, revisitFundamentals: Boolean(revisitFlag) })
      });
      const data = await res.json();
      if (res.ok && data.workspace) {
        setWorkspace(data.workspace);
        const firstQ = data.workspace.questions?.[0] || null;
        setSelectedQuestion(firstQ);
        setNoteDraft(firstQ?.userNotes || '');
        if (regenerate) showToast && showToast(`Generated tailored prep bank for ${data.workspace.company}.`);
        onRefreshAnalytics && onRefreshAnalytics();
      } else if (data.error) {
        showToast && showToast(data.error);
      }
    } finally {
      setLoadingWs(false);
    }
  };

  useEffect(() => {
    loadAppliedList();
  }, []);

  useEffect(() => {
    if (selectedAppId) {
      loadOrCreateWorkspace(selectedAppId, preferredLanguage, false);
    }
  }, [selectedAppId]);

  const handleLanguageChange = (lang) => {
    setPreferredLanguage(lang);
    if (selectedAppId) {
      loadOrCreateWorkspace(selectedAppId, lang, true);
    }
  };

  const handleMarkQuestion = async (questionId, status, customNotes = null) => {
    if (!workspace) return;
    const res = await fetch(`/api/prep/applied-jobs/workspace/${workspace.id}/questions/${questionId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status,
        userNotes: customNotes !== null ? customNotes : undefined
      })
    });
    const data = await res.json();
    if (res.ok && data.question) {
      setWorkspace(prev => ({
        ...prev,
        questions: prev.questions.map(q => q.id === questionId ? data.question : q)
      }));
      if (selectedQuestion?.id === questionId) setSelectedQuestion(data.question);
      onRefreshAnalytics && onRefreshAnalytics();
      loadAppliedList();
    }
  };

  const handleStartSimulation = async () => {
    if (!selectedAppId) return;
    setSimBusy(true);
    try {
      const res = await fetch(`/api/prep/applied-jobs/${selectedAppId}/simulation/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ round: selectedRound, preferredLanguage, revisitFundamentals })
      });
      const data = await res.json();
      if (res.ok) {
        setActiveSim(data.simulation);
        setSimCurrentQ(data.currentQuestion);
        setSimAnswer('');
        setSimFollowUp('');
        setSimLastFeedback(null);
      } else {
        showToast && showToast(data.error || 'Failed to start mock simulation');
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
      const res = await fetch(`/api/prep/applied-jobs/simulation/${activeSim.id}/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answer: simAnswer, followUpAnswer: simFollowUp || null, timezoneOffsetMinutes: tzOffset })
      });
      const data = await res.json();
      if (res.ok) {
        setActiveSim(data.simulation);
        setSimLastFeedback(data.lastTurnFeedback);
        setSimCurrentQ(data.nextQuestion || null);
        setSimAnswer('');
        setSimFollowUp('');
        if (data.completed) {
          showToast && showToast(`Mock Interview completed! Score: ${data.simulation.overallScore}/100.`);
          loadAppliedList();
          onRefreshAnalytics && onRefreshAnalytics();
        }
      } else {
        showToast && showToast(data.error || 'Error evaluating response');
      }
    } finally {
      setSimBusy(false);
    }
  };

  const selectedAppMeta = appliedJobs.find(a => a.applicationId === selectedAppId) || null;
  const filteredQuestions = (workspace?.questions || []).filter(q => {
    if (selectedCategory !== 'All' && q.category !== selectedCategory) return false;
    if (selectedRound !== 'All' && q.round !== selectedRound) return false;
    if (selectedDifficulty !== 'All' && q.difficulty !== selectedDifficulty) return false;
    return true;
  });

  if (loadingList) {
    return <div className="p-8 text-center text-xs text-gray-400">Loading applied job preparation queue...</div>;
  }

  if (appliedJobs.length === 0) {
    return (
      <div className="p-8 rounded-2xl bg-[#111420] border border-[#1f2430] text-center space-y-2">
        <Briefcase className="w-8 h-8 text-gray-500 mx-auto" />
        <h3 className="text-sm font-bold text-white">No Tracked Applications Yet</h3>
        <p className="text-xs text-gray-400 max-w-md mx-auto">
          Bookmark or confirm submitted applications under Opportunities or Application Pipeline first. CareerOS generates tailored technical & resume questions straight from each actual role.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Priority Applied Jobs Strip */}
      <div className="p-4 rounded-2xl bg-[#111420] border border-[#1f2430] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-brand-emerald" />
              <span>Prioritized Applied Job Workspaces</span>
            </h2>
            <p className="text-[11px] text-gray-400">
              Ordered by real upcoming interview dates (when present), active pipeline stage, and JD skill overlap.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <label className="text-gray-400">Code Lang:</label>
            {['C++', 'Python', 'Java', 'JavaScript'].map(lang => (
              <button
                key={lang}
                onClick={() => handleLanguageChange(lang)}
                className={`px-2.5 py-1 rounded-md font-mono text-[11px] border ${
                  preferredLanguage === lang
                    ? 'bg-brand-emerald text-black font-semibold border-brand-emerald'
                    : 'bg-[#161a26] border-[#23293a] text-gray-300 hover:text-white'
                }`}
              >
                {lang}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {appliedJobs.map(job => {
            const isSel = job.applicationId === selectedAppId;
            return (
              <div
                key={job.applicationId}
                onClick={() => { setSelectedAppId(job.applicationId); setActiveSim(null); }}
                className={`p-3.5 rounded-xl border cursor-pointer transition-all space-y-1.5 ${
                  isSel ? 'bg-[#151c2c] border-brand-emerald shadow-md' : 'bg-[#0e111a] border-[#1b202e] hover:border-[#2a3347]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-brand-emerald">{job.company}</span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-[#181f30] text-gray-200 font-mono">
                    {job.stage}
                  </span>
                </div>
                <div className="text-xs font-semibold text-white line-clamp-1">{job.jobTitle}</div>
                <div className="flex flex-wrap items-center gap-2 text-[10px] text-gray-400 pt-1">
                  {job.interviewDate ? (
                    <span className="text-amber-300 flex items-center gap-1 font-mono">
                      <Calendar className="w-3 h-3" /> Interview: {job.interviewDate}
                      {job.daysUntilInterview !== null && ` (${job.daysUntilInterview >= 0 ? `${job.daysUntilInterview}d left` : 'past'})`}
                    </span>
                  ) : (
                    <span>Interview date: Not set</span>
                  )}
                  <span className={job.hasSubmittedResumeArchive ? 'text-emerald-400' : 'text-gray-500'}>
                    • {job.hasSubmittedResumeArchive ? `Resume: ${job.submittedResumeInfo.filename}` : 'Resume: Not recorded'}
                  </span>
                </div>
                {job.workspaceSummary && (
                  <div className="text-[10px] text-sky-300 font-mono">
                    Prep Progress: {job.workspaceSummary.questionsPracticed}/{job.workspaceSummary.questionsTotal} practiced
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Interactive Mock Interview Simulation Modal/Card if Active */}
      {activeSim && (
        <div className="p-5 rounded-2xl bg-gradient-to-br from-[#131b2b] to-[#0e131e] border border-brand-emerald/40 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#1f293d]">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-brand-emerald">
                Live Applied-Job Interview Simulation • {activeSim.company} ({activeSim.round})
              </span>
              <h3 className="text-base font-bold text-white">{activeSim.jobTitle}</h3>
            </div>
            <button
              onClick={() => setActiveSim(null)}
              className="px-3 py-1 rounded-lg bg-[#182032] text-xs text-gray-300 hover:text-white"
            >
              Close Simulator
            </button>
          </div>

          {simLastFeedback && (
            <div className="p-3.5 rounded-xl bg-[#0d111a] border border-[#223047] space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white">Previous Answer Evaluation</span>
                <span className="font-mono font-bold text-brand-emerald">{simLastFeedback.scores.overall}/100</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px] font-mono text-gray-300">
                <div>Correctness: {simLastFeedback.scores.technicalCorrectness}%</div>
                <div>Reasoning: {simLastFeedback.scores.reasoning}%</div>
                <div>Clarity: {simLastFeedback.scores.clarity}%</div>
                <div>Completeness: {simLastFeedback.scores.completeness}%</div>
              </div>
              <p className="text-gray-300">{simLastFeedback.constructiveFeedback}</p>
              {simLastFeedback.evaluationDisclosure && (
                <div className="text-[10px] font-mono text-gray-400">{simLastFeedback.evaluationDisclosure}</div>
              )}
              {simLastFeedback.revisionTriggered && (
                <div className="text-[10px] font-mono text-indigo-300">
                  Weak area flagged → Bridged directly to Revision Center spaced queue.
                </div>
              )}
              {simLastFeedback.missingConcepts?.length > 0 && (
                <div className="text-[11px] text-amber-300">
                  Missed concepts: {simLastFeedback.missingConcepts.join(', ')}
                </div>
              )}
              <div className="p-2 rounded bg-[#131826] text-gray-400 text-[11px]">
                <strong className="text-sky-300">Reference Approach: </strong>{simLastFeedback.referenceExplanation}
              </div>
            </div>
          )}

          {activeSim.status === 'completed' ? (
            <div className="p-4 rounded-xl bg-emerald-950/30 border border-emerald-700/40 space-y-2 text-xs">
              <div className="text-base font-bold text-brand-emerald">
                Simulation Complete — Overall Score: {activeSim.overallScore}/100
              </div>
              <p className="text-gray-200">{activeSim.finalFeedback?.summary}</p>
              {activeSim.finalFeedback?.focusAreas?.length > 0 && (
                <div className="text-amber-300">
                  Recommended Follow-Up Focus: {activeSim.finalFeedback.focusAreas.join(', ')}
                </div>
              )}
            </div>
          ) : simCurrentQ && (
            <form onSubmit={handleSubmitSimAnswer} className="space-y-3 text-xs">
              <div className="flex items-center justify-between text-[11px] font-mono text-gray-400">
                <span>Question {activeSim.currentIndex + 1} of {activeSim.questionIds.length} • {simCurrentQ.category}</span>
                <span className="px-2 py-0.5 rounded bg-[#182032] text-amber-300">{simCurrentQ.difficulty}</span>
              </div>
              <div className="p-4 rounded-xl bg-[#0c0f17] border border-[#1f2637] text-sm text-white leading-relaxed">
                {simCurrentQ.prompt}
              </div>
              {simCurrentQ.followUps?.[0] && (
                <div className="text-[11px] text-sky-300 bg-[#0e1522] p-2.5 rounded-lg border border-[#1d2b44]">
                  <strong>Expected Follow-up Consideration:</strong> {simCurrentQ.followUps[0]}
                </div>
              )}
              <textarea
                rows={5}
                required
                value={simAnswer}
                onChange={(e) => setSimAnswer(e.target.value)}
                placeholder={`Write your solution/explanation in ${preferredLanguage} clearly covering invariants, complexity bounds, failure handling, and trade-offs (solution remains hidden until answered)...`}
                className="w-full bg-[#0a0d14] border border-[#232b3d] rounded-xl p-3 text-white font-mono text-xs"
              />
              <input
                type="text"
                value={simFollowUp}
                onChange={(e) => setSimFollowUp(e.target.value)}
                placeholder="Optional: address follow-up scenario / edge case..."
                className="w-full bg-[#0a0d14] border border-[#232b3d] rounded-lg px-3 py-2 text-white text-xs"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={simBusy}
                  className="px-4 py-2 rounded-lg bg-brand-emerald text-black font-semibold hover:bg-emerald-400 disabled:opacity-50"
                >
                  {simBusy ? 'Evaluating...' : 'Submit Response & Next Question'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Active Workspace Details + Questions + Simulator Launcher */}
      {loadingWs && !workspace && (
        <div className="p-8 rounded-2xl bg-[#111420] border border-[#1f2430] text-center text-xs text-gray-400">
          Loading role-grounded preparation workspace...
        </div>
      )}
      {workspace && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-[#111420] border border-[#1f2430] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-white">{workspace.company} — {workspace.jobTitle}</span>
                {workspace.submittedFilename ? (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-brand-emerald/15 text-brand-emerald border border-brand-emerald/30 font-mono">
                    Archived Resume Used: {workspace.submittedFilename}
                  </span>
                ) : (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-amber-950/40 text-amber-300 border border-amber-800/40 font-mono">
                    Submitted Resume: Not recorded
                  </span>
                )}
                {workspace.roleArchetype && (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-950/50 text-indigo-300 border border-indigo-700/40 font-mono uppercase">
                    Track: {workspace.roleArchetype.replace('_', '/')}
                  </span>
                )}
                {workspace.diversificationSummary?.uniqueConceptCount > 0 && (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-[#142030] text-sky-300 font-mono">
                    {workspace.diversificationSummary.uniqueConceptCount} Distinct Concepts
                  </span>
                )}
              </div>
              <p className="text-[11px] text-gray-400">{workspace.processDisclaimer}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  const nextRev = !revisitFundamentals;
                  setRevisitFundamentals(nextRev);
                  loadOrCreateWorkspace(selectedAppId, preferredLanguage, true, nextRev);
                }}
                disabled={loadingWs}
                className={`px-3 py-1.5 rounded-lg border text-xs flex items-center gap-1.5 ${
                  revisitFundamentals
                    ? 'bg-indigo-500/20 border-indigo-400/50 text-indigo-200 font-semibold'
                    : 'bg-[#161b29] border-[#252d40] text-gray-300 hover:text-white'
                }`}
                title="Switch between deduplicated new topics vs intentionally revisiting weak fundamentals"
              >
                <span>{revisitFundamentals ? 'Revisit Fundamentals: ON' : 'Revisit Fundamentals'}</span>
              </button>
              <button
                onClick={() => loadOrCreateWorkspace(selectedAppId, preferredLanguage, true, revisitFundamentals)}
                disabled={loadingWs}
                className="px-3 py-1.5 rounded-lg bg-[#161b29] border border-[#252d40] text-xs text-gray-200 hover:text-white flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingWs ? 'animate-spin' : ''}`} />
                <span>Refresh Questions</span>
              </button>
              <button
                onClick={handleStartSimulation}
                disabled={simBusy}
                className="px-3.5 py-1.5 rounded-lg bg-brand-emerald text-black text-xs font-semibold hover:bg-emerald-400 flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Start Mock Interview</span>
              </button>
            </div>
          </div>

          {/* Filters across Categories, Configurable Rounds & Difficulty */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="bg-[#111420] border border-[#1f2430] rounded-lg p-2 text-white"
            >
              <option value="All">All 16 Categories ({workspace.questions?.length || 0})</option>
              {(workspace.categories || []).map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <select
              value={selectedRound}
              onChange={(e) => setSelectedRound(e.target.value)}
              className="bg-[#111420] border border-[#1f2430] rounded-lg p-2 text-white"
            >
              <option value="All">All Configurable Rounds</option>
              {(workspace.targetRounds || []).map(r => <option key={r} value={r}>{r}</option>)}
            </select>
            <select
              value={selectedDifficulty}
              onChange={(e) => setSelectedDifficulty(e.target.value)}
              className="bg-[#111420] border border-[#1f2430] rounded-lg p-2 text-white"
            >
              <option value="All">All Difficulties</option>
              {['Easy', 'Medium', 'Hard', 'Interview-level'].map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>

          {/* Split Question List + Detailed Practice Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 space-y-2 max-h-[75vh] overflow-y-auto pr-1">
              {filteredQuestions.map(q => {
                const isActive = selectedQuestion?.id === q.id;
                return (
                  <div
                    key={q.id}
                    onClick={() => { setSelectedQuestion(q); setNoteDraft(q.userNotes || ''); }}
                    className={`p-3.5 rounded-xl border cursor-pointer transition-all space-y-1.5 ${
                      isActive ? 'bg-[#151b2b] border-brand-emerald' : 'bg-[#111420] border-[#1f2430] hover:border-[#2a3246]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <span className="font-semibold text-brand-emerald uppercase">{q.category}</span>
                      <span className="font-mono text-gray-400">{q.round} • {q.estimatedMinutes}m</span>
                    </div>
                    <div className="text-xs font-bold text-white leading-snug">{q.topic}</div>
                    <div className="flex items-center justify-between text-[10px]">
                      <div className="flex items-center gap-1.5">
                        <span className={`px-1.5 py-0.5 rounded font-mono ${
                          q.difficulty === 'Easy' ? 'bg-emerald-950/50 text-emerald-300'
                            : q.difficulty === 'Medium' ? 'bg-amber-950/50 text-amber-300'
                              : 'bg-rose-950/50 text-rose-300'
                        }`}>{q.difficulty}</span>
                        {q.isRevisit && (
                          <span className="px-1.5 py-0.5 rounded bg-indigo-950/60 text-indigo-300 font-mono">Revisit</span>
                        )}
                      </div>
                      <span className={q.status !== 'unattempted' ? 'text-brand-emerald font-semibold' : 'text-gray-500'}>
                        {q.status === 'practiced' ? '✓ Practiced' : 'Unattempted'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {selectedQuestion && (
              <div className="lg:col-span-7 p-5 rounded-2xl bg-[#111420] border border-[#1f2430] space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#1f2430]">
                  <div>
                    <div className="text-[11px] font-mono text-brand-emerald uppercase">
                      {selectedQuestion.category} • {selectedQuestion.round} • {selectedQuestion.difficulty} ({selectedQuestion.estimatedMinutes} min)
                    </div>
                    <h3 className="text-base font-bold text-white mt-1">{selectedQuestion.topic}</h3>
                    <div className="text-[11px] text-gray-400 mt-0.5">
                      Requirement Link: <strong className="text-gray-200">{selectedQuestion.relevantRequirement}</strong>
                    </div>
                  </div>
                  <button
                    onClick={() => handleMarkQuestion(
                      selectedQuestion.id,
                      selectedQuestion.status === 'practiced' ? 'unattempted' : 'practiced'
                    )}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                      selectedQuestion.status === 'practiced' ? 'bg-brand-emerald text-black' : 'bg-[#1a2030] text-white'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{selectedQuestion.status === 'practiced' ? 'Practiced' : 'Mark Practiced'}</span>
                  </button>
                </div>

                <div className="p-4 rounded-xl bg-[#0d1018] border border-[#1d2333] text-xs text-gray-100 whitespace-pre-line leading-relaxed">
                  {selectedQuestion.prompt}
                </div>

                <div className="text-[11px] text-sky-300 bg-[#0e1524] p-3 rounded-lg border border-[#1c2b45]">
                  <strong>Why the interviewer asks this: </strong>{selectedQuestion.whyAsked}
                </div>

                {/* Coding Workspace when question has starter code */}
                {selectedQuestion.starterCode && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-gray-400">
                      <span className="flex items-center gap-1 font-mono"><Code className="w-3.5 h-3.5 text-brand-emerald" /> Coding Scratchpad ({selectedQuestion.codeLanguage || preferredLanguage})</span>
                    </div>
                    <textarea
                      rows={6}
                      value={codeDrafts[selectedQuestion.id] ?? selectedQuestion.starterCode}
                      onChange={(e) => setCodeDrafts(prev => ({ ...prev, [selectedQuestion.id]: e.target.value }))}
                      className="w-full bg-[#090b10] border border-[#1f2637] rounded-xl p-3 font-mono text-xs text-emerald-200"
                    />
                  </div>
                )}

                {/* Progressive Hints + Hidden-by-default Solution */}
                <div className="flex flex-wrap gap-2 text-xs">
                  <button
                    onClick={() => setRevealedHints(p => ({ ...p, [selectedQuestion.id]: !p[selectedQuestion.id] }))}
                    className="px-3 py-1.5 rounded-lg bg-[#161b29] border border-[#242c40] text-amber-300 flex items-center gap-1.5"
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                    <span>{revealedHints[selectedQuestion.id] ? 'Hide Hints' : 'Show Hints'}</span>
                  </button>
                  <button
                    onClick={() => setRevealedSolutions(p => ({ ...p, [selectedQuestion.id]: !p[selectedQuestion.id] }))}
                    className="px-3 py-1.5 rounded-lg bg-[#161b29] border border-[#242c40] text-brand-emerald flex items-center gap-1.5"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>{revealedSolutions[selectedQuestion.id] ? 'Hide Approach & Solution' : 'Reveal Approach & Expected Concepts'}</span>
                  </button>
                </div>

                {revealedHints[selectedQuestion.id] && (
                  <ul className="p-3 rounded-xl bg-amber-950/20 border border-amber-800/30 text-xs text-amber-200 list-disc list-inside space-y-1">
                    {(selectedQuestion.hints || []).map((h, i) => <li key={i}>{h}</li>)}
                  </ul>
                )}

                {revealedSolutions[selectedQuestion.id] && (
                  <div className="space-y-3 text-xs">
                    <div className="p-3.5 rounded-xl bg-[#0e151f] border border-[#1e2d42] space-y-2">
                      <div className="font-bold text-brand-emerald uppercase text-[10px]">Expected Strong Answer & Concepts</div>
                      {selectedQuestion.revisitReason && (
                        <div className="text-[11px] text-indigo-300 bg-indigo-950/30 p-2 rounded border border-indigo-800/40">
                          {selectedQuestion.revisitReason}
                        </div>
                      )}
                      <p className="text-gray-200 leading-relaxed">{selectedQuestion.solutionOrApproach}</p>
                      {selectedQuestion.evaluationCriteria?.length > 0 && (
                        <div className="text-[11px] text-gray-300">
                          <strong className="text-sky-300">Evaluation Criteria: </strong>{selectedQuestion.evaluationCriteria.join(' • ')}
                        </div>
                      )}
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {(selectedQuestion.expectedConcepts || []).map((c, i) => (
                          <span key={i} className="px-2 py-0.5 rounded bg-[#142030] text-sky-300 font-mono text-[10px]">{c}</span>
                        ))}
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="p-3 rounded-xl bg-[#131724] border border-[#22293e]">
                        <div className="text-[10px] font-bold text-indigo-300 uppercase mb-1">Likely Follow-ups</div>
                        <ul className="text-[11px] text-gray-300 list-disc list-inside space-y-1">
                          {(selectedQuestion.followUps || []).map((f, i) => <li key={i}>{f}</li>)}
                        </ul>
                      </div>
                      <div className="p-3 rounded-xl bg-[#1a1016] border border-[#2f1a24]">
                        <div className="text-[10px] font-bold text-rose-300 uppercase mb-1">Common Mistakes</div>
                        <ul className="text-[11px] text-gray-300 list-disc list-inside space-y-1">
                          {(selectedQuestion.commonMistakes || []).map((m, i) => <li key={i}>{m}</li>)}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}

                {/* Personal Question Scratchpad Notes */}
                <div className="pt-2 border-t border-[#1f2430] space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-gray-400">Your Answer Notes (Saved per Job Question)</span>
                    <button
                      onClick={() => handleMarkQuestion(selectedQuestion.id, selectedQuestion.status || 'practiced', noteDraft)}
                      className="px-2.5 py-1 rounded bg-[#1a2233] text-brand-emerald hover:bg-[#232d42]"
                    >
                      Save Notes
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder="Jot down edge cases, your project specifics, or follow-up answers..."
                    className="w-full bg-[#0d1018] border border-[#22293a] rounded-lg p-2 text-white"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
