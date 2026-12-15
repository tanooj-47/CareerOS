import React, { useState } from 'react';
import { CheckCircle2, XCircle, Lightbulb, Send, Eye } from 'lucide-react';

export default function SdExerciseWorkspace({ exercises = [], onSubmitted, showToast }) {
  const [selectedId, setSelectedId] = useState(exercises[0]?.id || null);
  const [answers, setAnswers] = useState({});
  const [results, setResults] = useState({});
  const [showHint, setShowHint] = useState({});
  const [showModel, setShowModel] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const active = exercises.find(e => e.id === selectedId) || exercises[0] || null;
  if (!active) {
    return <div className="text-xs text-slate-400">No System Design exercises available for this topic yet.</div>;
  }

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/prep/sd-exercise/${active.id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answerText: answers[active.id] || '' })
      });
      const data = await res.json();
      if (res.ok) {
        setResults(prev => ({ ...prev, [active.id]: data }));
        onSubmitted?.(data);
        if (data.passed) showToast?.('System Design exercise passed!');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const resObj = results[active.id];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {exercises.map(ex => (
          <button
            key={ex.id}
            onClick={() => setSelectedId(ex.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1.5 ${
              ex.id === active.id
                ? 'bg-indigo-600/30 border-indigo-400 text-white'
                : 'bg-slate-900 border-slate-800 text-slate-300'
            }`}
          >
            <span>Stage {ex.stage}: {ex.title}</span>
            {(ex.passed || results[ex.id]?.passed) && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
          </button>
        ))}
      </div>

      <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3">
        <div className="flex items-center gap-2">
          <span className="text-[11px] px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300">Stage {active.stage}</span>
          <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300">{active.difficulty}</span>
          <h4 className="text-sm font-semibold text-white">{active.title}</h4>
        </div>

        <div className="text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">{active.prompt}</div>

        <textarea
          rows={5}
          value={answers[active.id] || ''}
          onChange={e => setAnswers(prev => ({ ...prev, [active.id]: e.target.value }))}
          placeholder="Outline your architectural decisions, trade-offs, bottlenecks, and failure handling..."
          className="w-full bg-slate-900 border border-slate-800 rounded-lg p-3 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            disabled={submitting}
            onClick={handleSubmit}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium inline-flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" /> Evaluate Design
          </button>
          {(active.hints || []).length > 0 && (
            <button
              onClick={() => setShowHint(prev => ({ ...prev, [active.id]: true }))}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs inline-flex items-center gap-1.5"
            >
              <Lightbulb className="w-3.5 h-3.5" /> Hint
            </button>
          )}
          <button
            onClick={() => setShowModel(prev => ({ ...prev, [active.id]: !prev[active.id] }))}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs inline-flex items-center gap-1.5"
          >
            <Eye className="w-3.5 h-3.5" /> {showModel[active.id] ? 'Hide Model Answer' : 'Model Answer'}
          </button>
        </div>

        {showHint[active.id] && (
          <div className="p-2.5 rounded-lg bg-amber-950/30 border border-amber-500/30 text-xs text-amber-200">
            {(active.hints || []).join(' ')}
          </div>
        )}

        {resObj && (
          <div className={`p-3 rounded-lg border text-xs space-y-1.5 ${
            resObj.passed ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-200' : 'bg-rose-950/30 border-rose-500/30 text-rose-200'
          }`}>
            <div className="font-semibold flex items-center gap-1.5">
              {resObj.passed ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
              Rubric Score: {resObj.score}%
            </div>
            {resObj.rubric?.matchedCriteria?.length > 0 && (
              <div>Covered: <span className="text-emerald-300">{resObj.rubric.matchedCriteria.join(', ')}</span></div>
            )}
            {resObj.rubric?.missingCriteria?.length > 0 && (
              <div>Missing: <span className="text-amber-300">{resObj.rubric.missingCriteria.join(', ')}</span></div>
            )}
          </div>
        )}

        {showModel[active.id] && (
          <div className="p-3 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-300">
            <span className="font-semibold text-indigo-300">Model Architecture Answer: </span>
            {active.modelAnswer}
          </div>
        )}
      </div>
    </div>
  );
}
