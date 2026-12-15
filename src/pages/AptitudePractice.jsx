import React, { useState, useEffect } from 'react';
import {
  BookOpen, Clock, CheckCircle2, AlertCircle, ArrowRight,
  RotateCcw, Sparkles, Award
} from 'lucide-react';

export default function AptitudePractice() {
  const [category, setCategory] = useState('All');
  const [questions, setQuestions] = useState([]);
  const [userAnswers, setUserAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [results, setResults] = useState(null);
  const [timerSeconds, setTimerSeconds] = useState(300); // 5-minute quiz timer
  const [loading, setLoading] = useState(false);

  const categories = ['All', 'Quantitative', 'Logical', 'Verbal'];

  const loadQuestions = async (cat) => {
    setLoading(true);
    setSubmitted(false);
    setUserAnswers({});
    setResults(null);
    setTimerSeconds(300);
    try {
      const url = cat === 'All' ? '/api/aptitude/questions' : `/api/aptitude/questions?category=${encodeURIComponent(cat)}`;
      const res = await fetch(url);
      const data = await res.json();
      setQuestions(data.questions || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQuestions(category);
  }, [category]);

  // Countdown timer
  useEffect(() => {
    if (submitted || timerSeconds <= 0) return;
    const interval = setInterval(() => {
      setTimerSeconds(s => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [submitted, timerSeconds]);

  const handleSelectOption = (questionId, optionIndex) => {
    if (submitted) return;
    setUserAnswers(prev => ({ ...prev, [questionId]: optionIndex }));
  };

  const handleSubmit = async () => {
    setSubmitted(true);
    try {
      const res = await fetch('/api/aptitude/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers: userAnswers })
      });
      const data = await res.json();
      setResults(data);
    } catch (e) {
      console.error(e);
    }
  };

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1f2430]">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-white tracking-tight font-serif flex items-center gap-2">
            <span>Aptitude & Assessment Practice</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-brand-emerald/15 text-brand-emerald border border-brand-emerald/30 font-sans font-normal">
              Cognitive Test Hub
            </span>
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Timed practice covering Quantitative Aptitude, Logical Reasoning, and Verbal Ability with step-by-step worked solutions.
          </p>
        </div>

        {/* Timer & Category Pills */}
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-[#141824] border border-[#202738] text-xs font-mono font-semibold text-white">
            <Clock className={`w-3.5 h-3.5 ${timerSeconds < 60 ? 'text-brand-rose animate-pulse' : 'text-brand-emerald'}`} />
            <span>{formatTime(timerSeconds)}</span>
          </div>

          <div className="flex space-x-1">
            {categories.map(c => (
              <button
                key={c}
                onClick={() => setCategory(c)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  category === c
                    ? 'bg-brand-emerald text-black font-semibold'
                    : 'bg-[#141824] border border-[#1f2430] text-gray-300 hover:text-white'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Results banner if submitted */}
      {results && (
        <div className="p-6 rounded-2xl bg-gradient-to-r from-[#121824] via-[#142033] to-[#121824] border border-brand-emerald/30 flex flex-col md:flex-row items-center justify-between gap-4 shadow-xl">
          <div className="flex items-center space-x-4">
            <div className="w-16 h-16 rounded-2xl bg-brand-emerald/20 border border-brand-emerald/40 flex items-center justify-center font-bold text-2xl text-brand-emerald">
              {results.accuracy}%
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Test Completed!</h2>
              <div className="text-xs text-gray-300 mt-0.5">
                You scored <strong className="text-brand-emerald">{results.totalScore}</strong> out of <strong className="text-white">{results.totalQuestions}</strong> questions correctly.
              </div>
            </div>
          </div>

          <button
            onClick={() => loadQuestions(category)}
            className="px-4 py-2 rounded-lg bg-brand-emerald text-black text-xs font-semibold hover:bg-emerald-400 transition-colors flex items-center gap-1.5 shadow-sm"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retake Practice Test</span>
          </button>
        </div>
      )}

      {/* Questions List */}
      <div className="space-y-5">
        {(submitted ? (results?.detailedResults || []) : questions).map((q, idx) => {
          const userChoice = userAnswers[q.id];
          return (
            <div
              key={q.id}
              className="p-6 rounded-2xl bg-[#111420] border border-[#1f2430] space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <span className="text-xs font-mono font-bold text-brand-emerald">Q{idx + 1}</span>
                  <span className="text-gray-400">•</span>
                  <span className="text-xs font-semibold text-gray-300">{q.category} ({q.subtopic})</span>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#161a26] text-gray-400">
                  {q.difficulty}
                </span>
              </div>

              {/* Question Text */}
              <div className="text-sm font-semibold text-white leading-relaxed whitespace-pre-line">
                {q.question}
              </div>

              {/* Options */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                {q.options.map((opt, optIdx) => {
                  let optStyle = "bg-[#141824] border-[#1f2430] text-gray-300 hover:border-[#2f3950]";
                  if (!submitted) {
                    if (userChoice === optIdx) {
                      optStyle = "bg-brand-emerald/15 border-brand-emerald text-white font-semibold";
                    }
                  } else {
                    // Show correct vs user answer
                    if (opt === q.correctAnswer) {
                      optStyle = "bg-emerald-950/40 border-brand-emerald text-emerald-300 font-semibold";
                    } else if (userChoice === optIdx && !q.isCorrect) {
                      optStyle = "bg-rose-950/40 border-brand-rose text-rose-300";
                    }
                  }

                  return (
                    <button
                      key={optIdx}
                      disabled={submitted}
                      onClick={() => handleSelectOption(q.id, optIdx)}
                      className={`p-3 rounded-xl border text-xs text-left transition-all flex items-center justify-between ${optStyle}`}
                    >
                      <span>{opt}</span>
                      {submitted && opt === q.correctAnswer && (
                        <CheckCircle2 className="w-4 h-4 text-brand-emerald shrink-0 ml-2" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Step-by-Step Worked Solution if submitted */}
              {submitted && q.explanation && (
                <div className="mt-4 p-4 rounded-xl bg-[#0e111a] border border-[#1b2233] space-y-2">
                  <span className="text-xs font-bold text-brand-emerald uppercase tracking-wider block">
                    Step-by-Step Worked Solution
                  </span>
                  <div className="text-xs text-gray-300 whitespace-pre-line leading-relaxed font-mono">
                    {q.explanation}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Submit Button */}
      {!submitted && questions.length > 0 && (
        <div className="flex justify-end pt-4">
          <button
            onClick={handleSubmit}
            className="px-6 py-2.5 rounded-xl bg-brand-emerald text-black text-xs font-bold hover:bg-emerald-400 transition-colors shadow-lg shadow-emerald-500/20 flex items-center gap-2"
          >
            <span>Submit Quiz & View Worked Solutions</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
