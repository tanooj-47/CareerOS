import React, { useState, useEffect } from 'react';
import {
  Zap, Code, Lightbulb, CheckCircle2, AlertTriangle, Clock,
  RefreshCw, ShieldAlert, Play, Eye, XCircle, ExternalLink
} from 'lucide-react';
import CodingWorkspace from './CodingWorkspace.jsx';
import ConceptualWorkspace from './ConceptualWorkspace.jsx';
import { getProblemSourceInfo } from '../../utils/problemSource.js';

export default function DailyChallengePanel({ showToast, onRefreshAnalytics }) {
  const [track, setTrack] = useState('dsa'); // 'dsa' | 'cs'
  const [challengeData, setChallengeData] = useState(null);
  const [selectedProblem, setSelectedProblem] = useState(null);
  const [language, setLanguage] = useState('C++');
  const [codeDrafts, setCodeDrafts] = useState({});
  const [revealedHintCount, setRevealedHintCount] = useState({});
  const [revealedSolutions, setRevealedSolutions] = useState({});
  const [showOptionalPreview, setShowOptionalPreview] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [lastEval, setLastEval] = useState(null);
  const [workspaceProblemId, setWorkspaceProblemId] = useState(null);
  const [conceptualProblem, setConceptualProblem] = useState(null);

  const tzOffset = new Date().getTimezoneOffset();

  const loadChallenge = async (targetTrack = track, refresh = false, preview = showOptionalPreview) => {
    const res = await fetch(
      `/api/prep/daily-challenge?track=${targetTrack}&timezoneOffsetMinutes=${tzOffset}&refresh=${refresh}&preview=${preview}`,
      { cache: 'no-store' }
    );
    const data = await res.json();
    setChallengeData(data);
    if (data.problems?.length > 0) {
      setSelectedProblem(prev => (data.problems.find(p => p.id === prev?.id) || data.problems[0]));
    } else {
      setSelectedProblem(null);
    }
    setLastEval(null);
  };

  useEffect(() => {
    loadChallenge(track, false, showOptionalPreview);
  }, [track, showOptionalPreview]);

  useEffect(() => {
    setElapsedSeconds(0);
    if (!selectedProblem || selectedProblem.solved) return;
    const id = setInterval(() => setElapsedSeconds(s => s + 1), 1000);
    return () => clearInterval(id);
  }, [selectedProblem?.id]);

  const handleLanguageSwitch = (lang) => {
    setLanguage(lang);
    if (selectedProblem && !codeDrafts[selectedProblem.id]) {
      const starter = lang === 'JavaScript' && selectedProblem.starterCodeJs
        ? selectedProblem.starterCodeJs
        : selectedProblem.starterCodeCpp || '';
      if (starter) setCodeDrafts(prev => ({ ...prev, [selectedProblem.id]: starter }));
    }
  };

  const handleRevealNextHint = () => {
    if (!selectedProblem) return;
    setRevealedHintCount(prev => ({
      ...prev,
      [selectedProblem.id]: Math.min((selectedProblem.hints || []).length, (prev[selectedProblem.id] || 0) + 1)
    }));
  };

  const handleRevealSolution = async () => {
    if (!selectedProblem) return;
    const res = await fetch(`/api/prep/daily-challenge/solution/${selectedProblem.id}?track=${track}`);
    const data = await res.json();
    if (res.ok) {
      setRevealedSolutions(prev => ({ ...prev, [selectedProblem.id]: data }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedProblem || !challengeData?.challenge) return;
    const answerText = (
      codeDrafts[selectedProblem.id] ??
      (language === 'JavaScript' ? selectedProblem.starterCodeJs : selectedProblem.starterCodeCpp) ??
      ''
    ).trim();

    setSubmitting(true);
    try {
      const res = await fetch('/api/prep/daily-challenge/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeId: challengeData.challenge.id,
          problemId: selectedProblem.id,
          track,
          answerOrCode: answerText,
          language,
          elapsedSeconds,
          hintsUsed: revealedHintCount[selectedProblem.id] || 0,
          timezoneOffsetMinutes: tzOffset
        })
      });
      const data = await res.json();
      if (res.ok && data.attempt) {
        setLastEval(data);
        showToast && showToast(data.attempt.feedback);
        await loadChallenge(track, false, showOptionalPreview);
        onRefreshAnalytics && onRefreshAnalytics();
      } else {
        showToast && showToast(data.error || 'Evaluation failed');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const challenge = challengeData?.challenge;
  const problems = challengeData?.problems || [];
  const previewList = challengeData?.optionalPreviewProblems || [];
  const attempts = challengeData?.recentAttempts || [];

  const solvedCount = problems.filter(p => p.solved).length;
  const currentCodeValue = selectedProblem
    ? (codeDrafts[selectedProblem.id] ??
        (language === 'JavaScript' ? selectedProblem.starterCodeJs : selectedProblem.starterCodeCpp) ??
        '')
    : '';
  const shownHints = selectedProblem ? (selectedProblem.hints || []).slice(0, revealedHintCount[selectedProblem.id] || 0) : [];

  if (workspaceProblemId) {
    return (
      <CodingWorkspace
        problemId={workspaceProblemId}
        dailyChallengeId={challenge?.id || null}
        onBack={() => {
          setWorkspaceProblemId(null);
          loadChallenge(track, false, showOptionalPreview);
        }}
        onSubmissionSuccess={() => {
          loadChallenge(track, false, showOptionalPreview);
          onRefreshAnalytics?.();
        }}
        showToast={showToast}
      />
    );
  }

  if (conceptualProblem) {
    return (
      <ConceptualWorkspace
        problem={conceptualProblem}
        track={track}
        challengeId={challenge?.id || null}
        onBack={() => {
          setConceptualProblem(null);
          loadChallenge(track, false, showOptionalPreview);
        }}
        onSubmitted={() => onRefreshAnalytics?.()}
        showToast={showToast}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & Strict Scope Banner */}
      <div className="p-4 rounded-2xl bg-[#111420] border border-[#1f2430] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Zap className="w-4 h-4 text-brand-emerald" />
            <span>Progress-Gated Daily Challenge Engine</span>
            <span className="text-[10px] px-2 py-0.5 rounded bg-brand-emerald/15 text-brand-emerald font-mono">
              {solvedCount}/{problems.length} Solved Today
            </span>
          </h2>
          {challenge && (
            <div className="space-y-1.5 mt-1">
              <p className="text-[11px] text-gray-300 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>{challenge.scopeNotice}</span>
              </p>
              {challenge.shortageNotice && (
                <div className="text-[11px] px-2.5 py-1.5 rounded-lg bg-amber-950/35 border border-amber-700/40 text-amber-200 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>{challenge.shortageNotice}</span>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="bg-[#161a26] p-1 rounded-lg border border-[#22293b] flex items-center">
            <button
              onClick={() => setTrack('dsa')}
              className={`px-3 py-1 rounded ${track === 'dsa' ? 'bg-brand-emerald text-black font-semibold' : 'text-gray-300'}`}
            >
              DSA Challenge (1E + 2M + 1C)
            </button>
            <button
              onClick={() => setTrack('cs')}
              className={`px-3 py-1 rounded ${track === 'cs' ? 'bg-brand-emerald text-black font-semibold' : 'text-gray-300'}`}
            >
              CS Fundamentals Challenge
            </button>
          </div>
          <button
            onClick={() => loadChallenge(track, true, showOptionalPreview)}
            className="px-2.5 py-1.5 rounded-lg bg-[#161a26] border border-[#242c40] text-gray-200 hover:border-brand-emerald flex items-center gap-1"
            title="Regenerate to include newly unlocked topics"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh Scope</span>
          </button>
        </div>
      </div>

      {/* Composition Summary + Problem Tabs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 space-y-2.5">
          {problems.map((p, idx) => {
            const isSel = selectedProblem?.id === p.id;
            return (
              <div
                key={p.id}
                onClick={() => {
                  setSelectedProblem(p);
                  setLastEval(null);
                  if (p.questionType === 'coding' && track === 'dsa') {
                    setWorkspaceProblemId(p.id);
                  } else {
                    setConceptualProblem(p);
                  }
                }}
                className={`p-3.5 rounded-xl border cursor-pointer transition-all space-y-1.5 ${
                  isSel ? 'bg-[#151c2c] border-brand-emerald' : 'bg-[#111420] border-[#1f2430] hover:border-[#2a3347]'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className="text-sky-300">#{idx + 1} • {p.interviewLevel}</span>
                  <span className={`px-1.5 py-0.5 rounded font-semibold ${
                    p.difficulty === 'Easy' ? 'bg-emerald-950/60 text-emerald-300'
                      : p.difficulty === 'Medium' ? 'bg-amber-950/60 text-amber-300'
                        : 'bg-rose-950/60 text-rose-300'
                  }`}>
                    {p.difficulty}
                  </span>
                </div>
                <div className="text-xs font-bold text-white">{p.title}</div>
                <div className="flex items-center justify-between gap-2 text-[10px] text-gray-400">
                  <span className="truncate">{p.category || p.questionType}</span>
                  <span className={p.solved ? 'text-brand-emerald font-bold shrink-0' : 'text-gray-500 shrink-0'}>
                    {p.solved ? '✓ Verified Solved' : p.userAttemptsCount > 0 ? `${p.userAttemptsCount} Attempt(s)` : 'Unsolved'}
                  </span>
                </div>
              </div>
            );
          })}

          <label className="flex items-center gap-2 text-[11px] text-gray-400 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={showOptionalPreview}
              onChange={(e) => setShowOptionalPreview(e.target.checked)}
            />
            <span>Show optional unintroduced-topic previews separately</span>
          </label>

          {showOptionalPreview && previewList.length > 0 && (
            <div className="p-3 rounded-xl bg-[#15121d] border border-indigo-800/40 space-y-2">
              <div className="text-[10px] font-bold text-indigo-300 uppercase">Optional Preview (Unintroduced Topic)</div>
              {previewList.map(pr => (
                <div key={pr.id} onClick={() => setSelectedProblem(pr)} className="p-2 rounded bg-[#0d1018] cursor-pointer text-xs text-gray-300 hover:text-white">
                  <div className="font-semibold">{pr.title}</div>
                  <div className="text-[10px] text-indigo-300">{pr.difficulty} • Locked Preview</div>
                </div>
              ))}
            </div>
          )}

          {/* Recent Attempt Accuracy Log */}
          {attempts.length > 0 && (
            <div className="p-3 rounded-xl bg-[#0e111a] border border-[#1c2233] space-y-1.5 text-[11px]">
              <div className="text-[10px] font-bold text-gray-400 uppercase">Recent Challenge Attempts</div>
              {attempts.slice(0, 4).map(a => (
                <div key={a.id} className="flex items-center justify-between text-gray-300">
                  <span className="truncate max-w-[160px]">{a.problemId}</span>
                  <span className={a.evaluationStatus === 'accepted' ? 'text-brand-emerald font-mono' : 'text-rose-400 font-mono'}>
                    {a.evaluationStatus === 'accepted' ? '✓ Accepted' : '✕ Retry'} ({a.score}%)
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Problem Solver & Sandbox Evaluation Column */}
        {selectedProblem && (
          <div className="lg:col-span-8 p-5 rounded-2xl bg-[#111420] border border-[#1f2430] space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#1f2430]">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono">
                  <span className="text-brand-emerald font-bold uppercase">{selectedProblem.interviewLevel}</span>
                  <span className="text-gray-500">•</span>
                  <span className="text-amber-300">{selectedProblem.difficulty}</span>
                  {selectedProblem.category && (
                    <>
                      <span className="text-gray-500">•</span>
                      <span className="px-1.5 py-0.5 rounded bg-indigo-950/60 text-indigo-300 border border-indigo-700/40">{selectedProblem.category}</span>
                    </>
                  )}
                  <span className="text-gray-500">•</span>
                  <span className="text-sky-300">{selectedProblem.subtopic || selectedProblem.subject}</span>
                </div>
                <h3 className="text-base font-bold text-white mt-1">{selectedProblem.title}</h3>
                {(() => {
                  const src = getProblemSourceInfo(selectedProblem);
                  return (
                    <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px]">
                      <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300">
                        Source: {src.platformName}
                      </span>
                      {src.hasExternalUrl ? (
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25"
                          title="Opens external platform in a new tab. Run & Submit inside CareerOS use Judge0."
                        >
                          Open Original Problem <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-slate-400">Original problem link unavailable</span>
                      )}
                      <span className="text-slate-500">(External link opens original site; Run &amp; Submit here use CareerOS Judge0)</span>
                    </div>
                  );
                })()}
              </div>

              <div className="flex items-center gap-2 text-xs font-mono">
                <span className="px-2.5 py-1 rounded bg-[#161a26] border border-[#242c40] text-gray-300 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-brand-emerald" />
                  {Math.floor(elapsedSeconds / 60)}:{String(elapsedSeconds % 60).padStart(2, '0')}
                </span>
                {track === 'dsa' && (
                  <select
                    value={language}
                    onChange={(e) => handleLanguageSwitch(e.target.value)}
                    className="bg-[#161a26] border border-[#242c40] rounded px-2 py-1 text-white"
                  >
                    <option value="C++">C++ (Default)</option>
                    <option value="JavaScript">JavaScript (Live VM Sandbox)</option>
                    <option value="Python">Python</option>
                    <option value="Java">Java</option>
                  </select>
                )}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#0d1018] border border-[#1c2233] text-xs text-gray-100 whitespace-pre-line leading-relaxed">
              {selectedProblem.statement || selectedProblem.prompt}
            </div>

            {selectedProblem.examples?.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs font-mono">
                {selectedProblem.examples.map((ex, i) => (
                  <div key={i} className="p-2.5 rounded-lg bg-[#0b0e15] border border-[#1b2232]">
                    <div className="text-gray-400">Input: <span className="text-gray-200">{ex.input}</span></div>
                    <div className="text-brand-emerald mt-0.5">Output: {ex.output}</div>
                  </div>
                ))}
              </div>
            )}

            {selectedProblem.constraints && (
              <div className="text-[11px] font-mono text-gray-400">Constraints: {selectedProblem.constraints}</div>
            )}

            {/* Progressive Hints + Reveal Controls */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={handleRevealNextHint}
                disabled={shownHints.length >= (selectedProblem.hints || []).length}
                className="px-3 py-1.5 rounded-lg bg-[#161a26] border border-[#232b3d] text-amber-300 disabled:opacity-40 flex items-center gap-1.5"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                <span>Next Hint ({shownHints.length}/{(selectedProblem.hints || []).length})</span>
              </button>
              <button
                type="button"
                onClick={handleRevealSolution}
                className="px-3 py-1.5 rounded-lg bg-[#161a26] border border-[#232b3d] text-gray-300 hover:text-white flex items-center gap-1.5"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Reveal Optimal Solution (After Attempt)</span>
              </button>
              {selectedProblem.questionType === 'coding' && track === 'dsa' && (
                <button
                  type="button"
                  onClick={() => setWorkspaceProblemId(selectedProblem.id)}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium flex items-center gap-1.5"
                >
                  <Code className="w-3.5 h-3.5" />
                  <span>Open in Monaco Workspace</span>
                </button>
              )}
            </div>

            {shownHints.length > 0 && (
              <div className="p-3 rounded-xl bg-amber-950/20 border border-amber-800/30 space-y-1 text-xs text-amber-200">
                {shownHints.map((h, i) => <div key={i}><strong>Hint {i + 1}:</strong> {h}</div>)}
              </div>
            )}

            {/* Code / Reasoning Submission Form */}
            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              {language === 'JavaScript' && selectedProblem.jsTestCases?.length > 0 && (
                <div className="text-[11px] text-emerald-300 font-mono">
                  JavaScript Sandbox Active: define `function solve(...)` to execute all {selectedProblem.jsTestCases.length} test cases live in isolated Node VM.
                </div>
              )}
              <textarea
                rows={8}
                required
                value={currentCodeValue}
                onChange={(e) => setCodeDrafts(prev => ({ ...prev, [selectedProblem.id]: e.target.value }))}
                placeholder={
                  selectedProblem.questionType === 'coding' && track === 'dsa'
                    ? `Write your ${language} solution cleanly...`
                    : 'Write your complete reasoning, counterexample, edge-case proof, or SQL fix...'
                }
                className="w-full bg-[#090b10] border border-[#22293b] rounded-xl p-3 font-mono text-xs text-emerald-100"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-brand-emerald text-black font-semibold hover:bg-emerald-400 flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{submitting ? 'Evaluating...' : 'Submit & Evaluate'}</span>
                </button>
              </div>
            </form>

            {/* Evaluation Result Banner + Honest Execution Disclosure */}
            {lastEval?.attempt && (
              <div className={`p-4 rounded-xl border space-y-2 text-xs ${
                lastEval.attempt.evaluationStatus === 'accepted'
                  ? 'bg-emerald-950/30 border-emerald-700/40'
                  : 'bg-rose-950/30 border-rose-700/40'
              }`}>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white flex items-center gap-1.5">
                    {lastEval.attempt.evaluationStatus === 'accepted'
                      ? <CheckCircle2 className="w-4 h-4 text-brand-emerald" />
                      : <XCircle className="w-4 h-4 text-rose-400" />}
                    <span>{lastEval.attempt.feedback}</span>
                  </span>
                  <span className="font-mono font-bold text-white">{lastEval.attempt.score}%</span>
                </div>
                <div className="text-[10px] text-gray-400 font-mono">
                  Evaluation Mode ({lastEval.attempt.executionMode}): {lastEval.attempt.executionDisclosure}
                </div>
                {(lastEval.attempt.matchedCriteria?.length > 0 || lastEval.attempt.missingCriteria?.length > 0) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-[11px]">
                    {lastEval.attempt.matchedCriteria?.length > 0 && (
                      <div className="p-2 rounded bg-[#0c1412] border border-emerald-800/40 text-emerald-300">
                        <strong className="block text-[10px] uppercase">Met Criteria</strong>
                        <ul className="list-disc list-inside space-y-0.5 mt-0.5">
                          {lastEval.attempt.matchedCriteria.map((c, idx) => <li key={idx}>{c}</li>)}
                        </ul>
                      </div>
                    )}
                    {lastEval.attempt.missingCriteria?.length > 0 && (
                      <div className="p-2 rounded bg-[#180e14] border border-rose-800/40 text-rose-300">
                        <strong className="block text-[10px] uppercase">Missing Rubric Criteria</strong>
                        <ul className="list-disc list-inside space-y-0.5 mt-0.5">
                          {lastEval.attempt.missingCriteria.map((c, idx) => <li key={idx}>{c}</li>)}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
                {lastEval.attempt.testSummary?.caseResults?.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 font-mono text-[10px]">
                    {lastEval.attempt.testSummary.caseResults.map((tc, i) => (
                      <div key={i} className={`p-2 rounded bg-[#0c1018] border ${tc.passed ? 'border-emerald-700/40 text-emerald-300' : 'border-rose-700/40 text-rose-300'}`}>
                        Case #{i + 1}: {tc.passed ? 'PASS' : `FAIL (got ${JSON.stringify(tc.actual)}, expected ${JSON.stringify(tc.expected)})`}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Solution Panel (Revealed ONLY after Solve or Explicit Click) */}
            {(revealedSolutions[selectedProblem.id] || selectedProblem.solutionRevealed || selectedProblem.modelAnswerRevealed) && (() => {
              const rev = revealedSolutions[selectedProblem.id] || {};
              const modelAns = rev.modelAnswer || selectedProblem.modelAnswerRevealed;
              const expectedReason = rev.expectedReasoning || selectedProblem.expectedReasoningRevealed;
              const traps = rev.commonIncorrectReasoning?.length ? rev.commonIncorrectReasoning : (selectedProblem.commonIncorrectReasoningRevealed || []);
              const criteria = rev.evaluationCriteria?.length ? rev.evaluationCriteria : (selectedProblem.evaluationCriteria || []);
              const followUp = rev.followUpQuestion;
              return (
                <div className="p-4 rounded-xl bg-[#0c121c] border border-[#1d2c44] space-y-2.5 text-xs">
                  <div className="text-[10px] font-bold text-brand-emerald uppercase">
                    Optimal Reference Approach ({rev.timeComplexity || selectedProblem.timeComplexity || 'Interview Standard'})
                  </div>
                  {(rev.optimalApproach || selectedProblem.optimalApproach || expectedReason) && (
                    <p className="text-gray-200">{rev.optimalApproach || selectedProblem.optimalApproach || expectedReason}</p>
                  )}
                  {modelAns && modelAns !== (rev.optimalApproach || selectedProblem.optimalApproach) && (
                    <div className="p-2.5 rounded-lg bg-[#0d1624] border border-[#1f324c] text-sky-100">
                      <strong className="text-[10px] uppercase text-sky-300 block mb-0.5">Model Reasoning & Answer</strong>
                      {modelAns}
                    </div>
                  )}
                  {criteria.length > 0 && (
                    <div className="text-[11px] text-gray-300">
                      <strong className="text-[10px] uppercase text-emerald-300">Grading Criteria: </strong>
                      {criteria.join(' • ')}
                    </div>
                  )}
                  {traps.length > 0 && (
                    <div className="text-[11px] text-rose-300">
                      <strong className="text-[10px] uppercase">Common Reasoning Traps: </strong>
                      {traps.join(' • ')}
                    </div>
                  )}
                  {followUp && (
                    <div className="text-[11px] text-indigo-300">
                      <strong className="text-[10px] uppercase">Interviewer Follow-Up: </strong>{followUp}
                    </div>
                  )}
                  {(rev.referenceSolutionCpp || selectedProblem.solutionRevealed) && (
                    <pre className="p-3 rounded bg-[#080a0f] font-mono text-[11px] text-emerald-200 overflow-x-auto">
                      {rev.referenceSolutionCpp || selectedProblem.solutionRevealed}
                    </pre>
                  )}
                </div>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
}
