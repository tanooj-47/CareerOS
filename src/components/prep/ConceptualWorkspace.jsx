import React, { useState, useEffect } from 'react';
import {
  ArrowLeft, CheckCircle2, XCircle, Lightbulb, Eye, Send, Clock, ShieldAlert
} from 'lucide-react';

const DRAFT_KEY = 'orbit_conceptual_draft_v1_';

export default function ConceptualWorkspace({
  problem,
  track = 'dsa',
  challengeId = null,
  onBack,
  onSubmitted,
  showToast
}) {
  const [answer, setAnswer] = useState('');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [hintCount, setHintCount] = useState(0);
  const [solutionData, setSolutionData] = useState(null);
  const [evalResult, setEvalResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!problem?.id) return;
    setEvalResult(null);
    setSolutionData(null);
    try {
      const saved = localStorage.getItem(`${DRAFT_KEY}${problem.id}`);
      setAnswer(saved || '');
    } catch {
      setAnswer('');
    }
    setElapsedSeconds(0);
  }, [problem?.id]);

  useEffect(() => {
    if (!problem?.id || problem.solved) return;
    const id = setInterval(() => setElapsedSeconds(s => s + 1), 1000);
    return () => clearInterval(id);
  }, [problem?.id, problem?.solved]);

  const handleAnswerChange = (val) => {
    setAnswer(val);
    try {
      if (problem?.id) localStorage.setItem(`${DRAFT_KEY}${problem.id}`, val);
    } catch {}
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!problem || !answer.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/prep/daily-challenge/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeId,
          problemId: problem.id,
          track,
          answerOrCode: answer,
          language: 'Conceptual',
          elapsedSeconds,
          hintsUsed: hintCount,
          timezoneOffsetMinutes: new Date().getTimezoneOffset()
        })
      });
      const data = await res.json();
      if (res.ok) {
        setEvalResult(data);
        onSubmitted?.(data);
        if (data.attempt?.evaluationStatus === 'accepted') {
          showToast?.('Reasoning evaluated & accepted!');
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevealSolution = async () => {
    if (!problem?.id) return;
    const res = await fetch(`/api/prep/daily-challenge/solution/${problem.id}?track=${track}`);
    const data = await res.json();
    if (res.ok) setSolutionData(data);
  };

  if (!problem) return null;

  const hints = problem.hints || [];
  const shownHints = hints.slice(0, hintCount);
  const criteria = problem.evaluationCriteria || problem.expectedConcepts || [];
  const mins = Math.floor(elapsedSeconds / 60);
  const secs = String(elapsedSeconds % 60).padStart(2, '0');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900/90 border border-slate-800 rounded-xl px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          {onBack && (
            <button
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </button>
          )}
          <span className="text-[11px] px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 uppercase font-semibold">
            {problem.questionType || 'Conceptual'}
          </span>
          <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300">
            {problem.difficulty}
          </span>
          <h3 className="text-sm font-semibold text-white">{problem.title}</h3>
        </div>
        <span className="text-xs font-mono text-slate-400 inline-flex items-center gap-1">
          <Clock className="w-3.5 h-3.5" /> {mins}:{secs}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Complete Question + Scenario/Code + Evaluation Criteria */}
        <div className="lg:col-span-6 bg-slate-900/80 border border-slate-800 rounded-xl p-4 space-y-4 max-h-[640px] overflow-y-auto">
          <div className="text-xs text-amber-300/90 bg-amber-950/25 border border-amber-500/25 rounded-lg p-2.5 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>Conceptual / Reasoning Workspace — evaluated via evidence-based concept & rubric matching (no simulated code execution).</span>
          </div>

          <div className="text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
            {problem.prompt}
          </div>

          {(problem.codeSnippet || problem.starterCodeCpp) && (
            <div className="space-y-1">
              <div className="text-xs font-semibold text-slate-300">Relevant Code / Scenario</div>
              <pre className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs text-emerald-300 overflow-x-auto">
                {problem.codeSnippet || problem.starterCodeCpp}
              </pre>
            </div>
          )}

          {criteria.length > 0 && (
            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
              <div className="text-xs font-semibold text-indigo-300">Evaluation Criteria</div>
              <ul className="list-disc pl-4 text-xs text-slate-300 space-y-1">
                {criteria.map((c, idx) => <li key={idx}>{c}</li>)}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {hints.length > 0 && (
              <button
                type="button"
                onClick={() => setHintCount(c => Math.min(hints.length, c + 1))}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs inline-flex items-center gap-1.5"
              >
                <Lightbulb className="w-3.5 h-3.5" /> Hint ({shownHints.length}/{hints.length})
              </button>
            )}
            <button
              type="button"
              onClick={handleRevealSolution}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs inline-flex items-center gap-1.5"
            >
              <Eye className="w-3.5 h-3.5" /> Progressive Explanation
            </button>
          </div>

          {shownHints.length > 0 && (
            <div className="p-3 rounded-lg bg-amber-950/30 border border-amber-500/30 text-xs text-amber-200 space-y-1">
              {shownHints.map((h, i) => <div key={i}><strong>Hint {i + 1}:</strong> {h}</div>)}
            </div>
          )}

          {solutionData && (
            <div className="p-3 rounded-lg bg-slate-950 border border-indigo-500/30 text-xs text-slate-200 space-y-1.5">
              <div className="font-semibold text-indigo-300">Reference Explanation</div>
              <div className="whitespace-pre-wrap">{solutionData.solutionExplanation}</div>
            </div>
          )}
        </div>

        {/* Right: Answer Editor & Feedback */}
        <div className="lg:col-span-6 bg-slate-900/80 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="text-xs font-semibold text-white">Your Technical Answer / Counterexample / Fix</div>
          <form onSubmit={handleSubmit} className="space-y-3">
            <textarea
              rows={12}
              required
              value={answer}
              onChange={e => handleAnswerChange(e.target.value)}
              placeholder="Write your full reasoning, counterexample, edge-case proof, or corrected snippet..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs font-mono text-slate-200 focus:outline-none focus:border-indigo-500"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" /> Submit Answer
              </button>
            </div>
          </form>

          {evalResult && (
            <div className={`p-3 rounded-lg border text-xs space-y-1.5 ${
              evalResult.attempt?.evaluationStatus === 'accepted'
                ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-200'
                : 'bg-rose-950/30 border-rose-500/30 text-rose-200'
            }`}>
              <div className="font-semibold flex items-center gap-1.5">
                {evalResult.attempt?.evaluationStatus === 'accepted'
                  ? <CheckCircle2 className="w-4 h-4" />
                  : <XCircle className="w-4 h-4" />}
                Score: {evalResult.attempt?.score}% — {evalResult.feedback}
              </div>
              {evalResult.matchedConcepts?.length > 0 && (
                <div>Matched Concepts: <span className="text-emerald-300">{evalResult.matchedConcepts.join(', ')}</span></div>
              )}
              {evalResult.missingConcepts?.length > 0 && (
                <div>Missing Concepts: <span className="text-amber-300">{evalResult.missingConcepts.join(', ')}</span></div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
