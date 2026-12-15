import React, { useState } from 'react';
import { CheckCircle2, XCircle, Lightbulb, Send, Eye } from 'lucide-react';

const FORMAT_LABELS = {
  mcq: 'Multiple Choice',
  predict_output: 'Predict Output / Trace',
  find_bug: 'Find the Bug',
  explain_why: 'Explain Why',
  scenario: 'Production Scenario',
  compare_trace: 'Compare & Contrast'
};

export default function CsTopicPractice({ exercises = [], onSubmitted, showToast }) {
  const [selectedId, setSelectedId] = useState(exercises[0]?.id || null);
  const [mcqChoice, setMcqChoice] = useState({});
  const [textAnswers, setTextAnswers] = useState({});
  const [results, setResults] = useState({});
  const [revealedHints, setRevealedHints] = useState({});
  const [revealedSolution, setRevealedSolution] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const active = exercises.find(e => e.id === selectedId) || exercises[0] || null;

  if (!active) {
    return <div className="text-xs text-slate-400">No progressive CS exercises available for this topic yet.</div>;
  }

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/prep/cs-exercise/${active.id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          selectedIndex: mcqChoice[active.id],
          answerText: textAnswers[active.id] || ''
        })
      });
      const data = await res.json();
      if (res.ok) {
        setResults(prev => ({ ...prev, [active.id]: data }));
        onSubmitted?.(data);
        if (data.passed) showToast?.('CS Exercise passed!');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const resObj = results[active.id];

  return (
    <div className="space-y-4">
      {/* Exercise Selector Pills */}
      <div className="flex flex-wrap gap-2">
        {exercises.map((ex, idx) => (
          <button
            key={ex.id}
            onClick={() => setSelectedId(ex.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1.5 ${
              ex.id === active.id
                ? 'bg-indigo-600/30 border-indigo-400 text-white'
                : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
            }`}
          >
            <span>Stage {ex.stage || idx + 1}:</span>
            <span className="text-slate-400">{FORMAT_LABELS[ex.format] || ex.format}</span>
            {(ex.passed || results[ex.id]?.passed) && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
          </button>
        ))}
      </div>

      {/* Active Exercise Card */}
      <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-[11px] px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/30">
              {FORMAT_LABELS[active.format] || active.format}
            </span>
            <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300">{active.difficulty}</span>
            <h4 className="text-sm font-semibold text-white">{active.title}</h4>
          </div>
        </div>

        <div className="text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
          {active.prompt}
        </div>

        {active.format === 'mcq' ? (
          <div className="space-y-2">
            {(active.options || []).map((opt, idx) => (
              <label
                key={idx}
                className={`flex items-center gap-2.5 p-2.5 rounded-lg border cursor-pointer text-xs ${
                  mcqChoice[active.id] === idx
                    ? 'bg-indigo-950/40 border-indigo-500 text-white'
                    : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <input
                  type="radio"
                  name={`cs_mcq_${active.id}`}
                  checked={mcqChoice[active.id] === idx}
                  onChange={() => setMcqChoice(prev => ({ ...prev, [active.id]: idx }))}
                />
                <span>{opt}</span>
              </label>
            ))}
          </div>
        ) : (
          <textarea
            rows={4}
            value={textAnswers[active.id] || ''}
            onChange={e => setTextAnswers(prev => ({ ...prev, [active.id]: e.target.value }))}
            placeholder="Write a clear technical explanation referencing the underlying mechanism..."
            className="w-full bg-slate-900 border border-slate-800 rounded-lg p-3 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
          />
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            disabled={submitting}
            onClick={handleSubmit}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium inline-flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" /> Submit Answer
          </button>
          {(active.hints || []).length > 0 && (
            <button
              onClick={() => setRevealedHints(prev => ({ ...prev, [active.id]: true }))}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs inline-flex items-center gap-1.5"
            >
              <Lightbulb className="w-3.5 h-3.5" /> Hint
            </button>
          )}
          <button
            onClick={() => setRevealedSolution(prev => ({ ...prev, [active.id]: !prev[active.id] }))}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs inline-flex items-center gap-1.5"
          >
            <Eye className="w-3.5 h-3.5" /> {revealedSolution[active.id] ? 'Hide Explanation' : 'Reveal Explanation'}
          </button>
        </div>

        {revealedHints[active.id] && (
          <div className="p-2.5 rounded-lg bg-amber-950/30 border border-amber-500/30 text-xs text-amber-200">
            {(active.hints || []).join(' ')}
          </div>
        )}

        {resObj && (
          <div className={`p-3 rounded-lg border text-xs space-y-1 ${
            resObj.passed ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-200' : 'bg-rose-950/30 border-rose-500/30 text-rose-200'
          }`}>
            <div className="font-semibold flex items-center gap-1.5">
              {resObj.passed ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
              Score: {resObj.score}%
            </div>
            <div>{resObj.feedback}</div>
          </div>
        )}

        {revealedSolution[active.id] && (
          <div className="p-3 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-300">
            <span className="font-semibold text-indigo-300">Reference Explanation: </span>
            {active.solutionExplanation}
          </div>
        )}
      </div>
    </div>
  );
}
