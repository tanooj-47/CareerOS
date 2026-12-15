import React, { useState, useEffect, useRef } from 'react';
import Editor from '@monaco-editor/react';
import {
  Play, Send, Lightbulb, ExternalLink, CheckCircle2, XCircle,
  AlertTriangle, Clock, ArrowLeft, Eye, Terminal, RotateCcw
} from 'lucide-react';
import { getProblemSourceInfo } from '../../utils/problemSource.js';

const LANG_TO_MONACO = {
  'C++': 'cpp',
  'C++17': 'cpp',
  'C++20': 'cpp',
  'JavaScript': 'javascript',
  'Python': 'python',
  'Java': 'java'
};

const DRAFT_STORAGE_PREFIX = 'orbit_code_draft_v1_';

export default function CodingWorkspace({
  problemId,
  initialProblem = null,
  dailyChallengeId = null,
  onBack,
  onSubmissionSuccess,
  showToast
}) {
  const [problem, setProblem] = useState(initialProblem);
  const [submissions, setSubmissions] = useState([]);
  const [judgeCaps, setJudgeCaps] = useState(null);
  const [judge0Health, setJudge0Health] = useState(null);
  const [language, setLanguage] = useState('C++17');
  const [codeByLang, setCodeByLang] = useState({});
  const [starterByLang, setStarterByLang] = useState({});
  const [stdin, setStdin] = useState('');
  const [showStdin, setShowStdin] = useState(false);
  const [running, setRunning] = useState(false);
  const [execResult, setExecResult] = useState(null);
  const [hints, setHints] = useState({});
  const [loadingHint, setLoadingHint] = useState(false);
  const [leftTab, setLeftTab] = useState('description'); // 'description' | 'hints' | 'submissions'
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [solved, setSolved] = useState(false);
  const saveTimerRef = useRef(null);

  useEffect(() => {
    if (!problemId) return;
    setExecResult(null);
    setHints({});
    fetch(`/api/prep/problem/${problemId}`)
      .then(r => r.json())
      .then(data => {
        if (data.problem) {
          const p = data.problem;
          setProblem(p);
          setSubmissions(data.submissions || []);
          setJudgeCaps(data.judgeCapabilities || null);
          setSolved(Boolean(data.solved));

          const starters = {
            'C++': p.starterTemplateCpp || p.starterCodeCpp || '// Write your C++17 solution\n',
            'C++17': p.starterTemplateCpp || p.starterCodeCpp || '// Write your C++17 solution\n',
            'C++20': p.starterTemplateCpp || p.starterCodeCpp || '// Write your C++20 solution\n',
            'JavaScript': p.starterCodeJs || 'function solve() {\n  // Write your JavaScript solution\n}\n',
            'Python': p.starterTemplatePython || 'class Solution:\n    pass\n',
            'Java': 'class Solution {\n    // Write your Java solution\n}\n'
          };
          setStarterByLang(starters);

          // Fetch live Judge0 health
          fetch('/api/prep/judge/capabilities')
            .then(r => r.json())
            .then(capData => {
              if (capData.capabilities) setJudgeCaps(capData.capabilities);
              if (capData.judge0Health) setJudge0Health(capData.judge0Health);
            })
            .catch(() => {});

          // Restore persisted drafts (backend draft -> localStorage fallback -> starter code)
          const restored = {};
          let maxElapsed = 0;
          for (const lang of ['C++', 'C++17', 'C++20', 'JavaScript', 'Python', 'Java']) {
            const backendDraft = data.drafts?.[lang];
            let localDraft = null;
            try {
              const raw = localStorage.getItem(`${DRAFT_STORAGE_PREFIX}${problemId}_${lang}`);
              if (raw) localDraft = JSON.parse(raw);
            } catch {}
            if (backendDraft?.code) {
              restored[lang] = backendDraft.code;
              maxElapsed = Math.max(maxElapsed, backendDraft.elapsedSeconds || 0);
            } else if (localDraft?.code) {
              restored[lang] = localDraft.code;
              maxElapsed = Math.max(maxElapsed, localDraft.elapsedSeconds || 0);
            } else {
              restored[lang] = starters[lang];
            }
          }
          setCodeByLang(restored);
          setElapsedSeconds(maxElapsed);
        }
      })
      .catch(err => console.error('Failed to load problem:', err));
  }, [problemId]);

  useEffect(() => {
    if (!problem || solved) return;
    const id = setInterval(() => setElapsedSeconds(s => s + 1), 1000);
    return () => clearInterval(id);
  }, [problem?.id, solved]);

  const persistDraftNow = (lang, codeVal, elapsed) => {
    if (!problem?.id) return;
    try {
      localStorage.setItem(
        `${DRAFT_STORAGE_PREFIX}${problem.id}_${lang}`,
        JSON.stringify({ code: codeVal, elapsedSeconds: elapsed, updatedAt: Date.now() })
      );
    } catch {}
    fetch(`/api/prep/problem/${problem.id}/draft`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language: lang, code: codeVal, elapsedSeconds: elapsed })
    }).catch(() => {});
  };

  const handleCodeChange = (val) => {
    const nextCode = val ?? '';
    setCodeByLang(prev => ({ ...prev, [language]: nextCode }));
    try {
      localStorage.setItem(
        `${DRAFT_STORAGE_PREFIX}${problem?.id}_${language}`,
        JSON.stringify({ code: nextCode, elapsedSeconds, updatedAt: Date.now() })
      );
    } catch {}
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      persistDraftNow(language, nextCode, elapsedSeconds);
    }, 900);
  };

  const currentCode = codeByLang[language] ?? '';

  const handleReset = () => {
    const starter = starterByLang[language] ?? '';
    setCodeByLang(prev => ({ ...prev, [language]: starter }));
    persistDraftNow(language, starter, elapsedSeconds);
    showToast?.(`Reset ${language} editor to starter template`);
  };

  const handleRun = async () => {
    if (!problem) return;
    setRunning(true);
    try {
      const res = await fetch(`/api/prep/problem/${problem.id}/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: currentCode, language, stdin })
      });
      const data = await res.json();
      setExecResult(data);
      if (language !== 'javascript' && data?.status) {
        if (data.status === 'JUDGE_UNAVAILABLE') {
          setJudgeHealth(prev => prev ? { ...prev, reachable: false, status: 'UNREACHABLE' } : { reachable: false, status: 'UNREACHABLE' });
        } else if (data.engine === 'judge0') {
          setJudgeHealth(prev => prev ? { ...prev, reachable: true, status: 'HEALTHY' } : { reachable: true, status: 'HEALTHY' });
        }
      }
    } catch {
      showToast?.('Failed to run code');
    } finally {
      setRunning(false);
    }
  };

  const handleSubmit = async () => {
    if (!problem) return;
    setRunning(true);
    persistDraftNow(language, currentCode, elapsedSeconds);
    try {
      const res = await fetch(`/api/prep/problem/${problem.id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: currentCode,
          language,
          stdin,
          dailyChallengeId,
          elapsedSeconds
        })
      });
      const data = await res.json();
      if (data.execution) {
        setExecResult(data.execution);
        if (language !== 'javascript') {
          if (data.execution.status === 'JUDGE_UNAVAILABLE') {
            setJudgeHealth(prev => prev ? { ...prev, reachable: false, status: 'UNREACHABLE' } : { reachable: false, status: 'UNREACHABLE' });
          } else if (data.execution.engine === 'judge0') {
            setJudgeHealth(prev => prev ? { ...prev, reachable: true, status: 'HEALTHY' } : { reachable: true, status: 'HEALTHY' });
          }
        }
      }
      if (data.submission) setSubmissions(prev => [data.submission, ...prev]);
      if (data.execution?.status === 'ACCEPTED') {
        setSolved(true);
        showToast?.('Accepted! Progress & mastery evidence updated.');
        onSubmissionSuccess?.(data);
      } else if (data.execution?.status === 'JUDGE_UNAVAILABLE') {
        showToast?.(`Judge0 not configured for ${language} — see verdict panel.`);
      }
    } catch {
      showToast?.('Submission failed');
    } finally {
      setRunning(false);
    }
  };

  const handleRequestHint = async (level) => {
    if (!problem) return;
    setLoadingHint(true);
    try {
      const firstFailing = (execResult?.caseResults || []).find(c => !c.passed) || null;
      const res = await fetch(`/api/prep/problem/${problem.id}/hint/${level}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userCode: currentCode, failingCase: firstFailing })
      });
      const data = await res.json();
      if (res.ok) {
        setHints(prev => ({ ...prev, [level]: data }));
        setLeftTab('hints');
      }
    } finally {
      setLoadingHint(false);
    }
  };

  if (!problem) {
    return <div className="p-6 text-slate-400 text-sm">Loading coding workspace...</div>;
  }

  const mins = Math.floor(elapsedSeconds / 60);
  const secs = String(elapsedSeconds % 60).padStart(2, '0');
  const hintLabels = {
    1: 'L1 Small Hint',
    2: 'L2 Approach',
    3: 'L3 Algorithm',
    4: 'L4 Dry Run',
    5: 'L5 Solution'
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900/90 border border-slate-800 rounded-xl px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          {onBack && (
            <button
              onClick={() => {
                persistDraftNow(language, currentCode, elapsedSeconds);
                onBack();
              }}
              className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </button>
          )}
          {problem.stage && (
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
              Stage {problem.stage}
            </span>
          )}
          <span className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
            problem.difficulty === 'Easy' ? 'bg-emerald-500/20 text-emerald-300' :
            problem.difficulty === 'Medium' ? 'bg-amber-500/20 text-amber-300' :
            'bg-rose-500/20 text-rose-300'
          }`}>
            {problem.difficulty}
          </span>
          {problem.interviewLevel && (
            <span className="text-[11px] px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/25">
              {problem.interviewLevel}
            </span>
          )}
          <h3 className="text-sm font-semibold text-white">{problem.title}</h3>
          {solved && (
            <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-semibold inline-flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" /> Solved
            </span>
          )}
        </div>
        <div className="flex items-center gap-2.5">
          <span className="text-xs font-mono text-slate-400 inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" /> {mins}:{secs}
            {problem.estimatedMinutes ? ` / ~${problem.estimatedMinutes}m` : ''}
          </span>
          {(() => {
            const src = getProblemSourceInfo(problem);
            return (
              <>
                <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300">
                  {src.platformName}
                </span>
                {src.hasExternalUrl ? (
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={`Opens ${src.platformName} in a new tab. Run & Submit here use CareerOS's Judge0 engine.`}
                    className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25"
                  >
                    Open Original Problem <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <span className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-800/70 text-slate-400 border border-slate-700/70">
                    Original problem link unavailable
                  </span>
                )}
              </>
            );
          })()}
        </div>
      </div>

      {/* Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Left Pane: Complete Problem Info + Progressive Assistance + History */}
        <div className="lg:col-span-5 bg-slate-900/80 border border-slate-800 rounded-xl flex flex-col overflow-hidden">
          <div className="flex border-b border-slate-800 bg-slate-950/50">
            {[
              { id: 'description', label: 'Problem' },
              { id: 'hints', label: `Assistance (${Object.keys(hints).length}/5)` },
              { id: 'submissions', label: `Submissions (${submissions.length})` }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setLeftTab(tab.id)}
                className={`px-4 py-2.5 text-xs font-medium border-b-2 transition-colors ${
                  leftTab === tab.id
                    ? 'border-indigo-400 text-indigo-300 bg-slate-900'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="p-4 space-y-4 overflow-y-auto max-h-[640px] text-sm text-slate-300">
            {leftTab === 'description' && (
              <>
                {/* Topic & Subtopics */}
                {(problem.topicTitle || problem.category) && (
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    {problem.topicTitle && (
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-indigo-300 font-medium">
                        Topic: {problem.topicTitle}
                      </span>
                    )}
                    {problem.category && (
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                        {problem.category}
                      </span>
                    )}
                  </div>
                )}

                {/* Complete Problem Statement */}
                {(problem.prompt || problem.description) && (
                  <div className="whitespace-pre-wrap text-xs sm:text-sm text-slate-200 leading-relaxed">
                    {problem.prompt || problem.description}
                  </div>
                )}

                {/* Input / Output Format */}
                {(problem.inputFormat || problem.outputFormat) && (
                  <div className="grid grid-cols-1 gap-2 text-xs">
                    {problem.inputFormat && (
                      <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                        <span className="font-semibold text-slate-200">Input Format: </span>
                        <span className="text-slate-300">{problem.inputFormat}</span>
                      </div>
                    )}
                    {problem.outputFormat && (
                      <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                        <span className="font-semibold text-slate-200">Output Format: </span>
                        <span className="text-slate-300">{problem.outputFormat}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Constraints */}
                {problem.constraints && (
                  <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-xs">
                    <div className="font-semibold text-slate-200 mb-1">Constraints</div>
                    <div className="font-mono text-[11px] text-amber-200 whitespace-pre-wrap">{problem.constraints}</div>
                  </div>
                )}

                {/* Function Signature */}
                {problem.functionSignature && (
                  <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-xs">
                    <div className="font-semibold text-slate-200 mb-1">Function Signature</div>
                    <code className="text-[11px] text-emerald-300">{problem.functionSignature}</code>
                  </div>
                )}

                {/* Why This Topic / Interview Relevance */}
                {(problem.whyThisTopic || problem.conceptTested) && (
                  <div className="p-3 rounded-lg bg-indigo-950/30 border border-indigo-500/20">
                    <div className="text-xs font-semibold text-indigo-300 mb-1">Interview Relevance & Core Concept</div>
                    <div className="text-xs text-slate-300">{problem.whyThisTopic || problem.conceptTested}</div>
                  </div>
                )}

                {problem.skillDeveloped && (
                  <div className="text-xs text-slate-400">
                    <span className="font-semibold text-slate-200">Skill Developed:</span> {problem.skillDeveloped}
                  </div>
                )}

                {(problem.timeComplexity || problem.spaceComplexity) && (
                  <div className="flex flex-wrap gap-2 text-xs">
                    {problem.timeComplexity && (
                      <span className="px-2.5 py-1 rounded bg-slate-800 text-slate-300">
                        Target Time: <code className="text-emerald-300">{problem.timeComplexity}</code>
                      </span>
                    )}
                    {problem.spaceComplexity && (
                      <span className="px-2.5 py-1 rounded bg-slate-800 text-slate-300">
                        Target Space: <code className="text-sky-300">{problem.spaceComplexity}</code>
                      </span>
                    )}
                  </div>
                )}

                {/* Examples & Visible Test Cases */}
                {Array.isArray(problem.examples) && problem.examples.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-200">Examples</div>
                    {problem.examples.map((ex, i) => (
                      <div key={i} className="p-2.5 rounded bg-slate-950 border border-slate-800 font-mono text-xs space-y-1">
                        <div className="text-slate-400">Input: <span className="text-slate-200">{typeof ex.input === 'string' ? ex.input : JSON.stringify(ex.input)}</span></div>
                        <div className="text-slate-400">Output: <span className="text-emerald-300">{typeof ex.output === 'string' ? ex.output : JSON.stringify(ex.output)}</span></div>
                        {ex.explanation && <div className="text-slate-400 font-sans text-[11px]">Explanation: {ex.explanation}</div>}
                      </div>
                    ))}
                  </div>
                )}

                {Array.isArray(problem.jsTestCases) && problem.jsTestCases.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-200">Visible Test Cases ({problem.jsTestCases.length})</div>
                    {problem.jsTestCases.map((tc, i) => (
                      <div key={i} className="p-2.5 rounded bg-slate-950 border border-slate-800 font-mono text-xs">
                        <div className="text-slate-400">Case {i + 1} Input: <span className="text-slate-200">{JSON.stringify(tc.args ?? tc.input)}</span></div>
                        <div className="text-slate-400">Expected: <span className="text-emerald-300">{JSON.stringify(tc.expected)}</span></div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {leftTab === 'hints' && (
              <div className="space-y-3">
                <p className="text-xs text-slate-400">
                  Progressive 5-level assistance: Small Hint → Approach → Algorithm Explanation (relates to your attempt) → Dry Run → Complete Solution.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {[1, 2, 3, 4, 5].map(lvl => (
                    <button
                      key={lvl}
                      disabled={loadingHint}
                      onClick={() => handleRequestHint(lvl)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 border ${
                        hints[lvl]
                          ? 'bg-indigo-500/20 border-indigo-500/40 text-indigo-200'
                          : lvl === 5
                            ? 'bg-rose-500/10 border-rose-500/30 text-rose-300 hover:bg-rose-500/20'
                            : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {lvl === 5 ? <Eye className="w-3 h-3" /> : <Lightbulb className="w-3 h-3" />}
                      {hintLabels[lvl]}
                    </button>
                  ))}
                </div>
                <div className="space-y-2.5">
                  {[1, 2, 3, 4, 5].map(lvl => hints[lvl] && (
                    <div key={lvl} className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
                      <div className="text-xs font-semibold text-amber-300">{hints[lvl].title}</div>
                      <div className="text-xs text-slate-300 whitespace-pre-wrap">{hints[lvl].content}</div>
                      {hints[lvl].solutionCodeCpp && (
                        <pre className="mt-2 p-2 rounded bg-slate-900 text-[11px] text-emerald-300 overflow-x-auto">
                          {hints[lvl].solutionCodeCpp}
                        </pre>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {leftTab === 'submissions' && (
              <div className="space-y-2">
                {submissions.length === 0 ? (
                  <div className="text-xs text-slate-500">No submissions recorded for this problem yet.</div>
                ) : (
                  submissions.map(sub => (
                    <div key={sub.id} className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between text-xs">
                      <div>
                        <span className={`font-semibold ${
                          sub.status === 'ACCEPTED' ? 'text-emerald-400' :
                          sub.status === 'JUDGE_UNAVAILABLE' ? 'text-amber-400' : 'text-rose-400'
                        }`}>
                          {sub.verdict || sub.status}
                        </span>
                        <span className="ml-2 text-slate-400">{sub.language}</span>
                        {sub.totalCount > 0 && (
                          <span className="ml-2 text-slate-500">({sub.passedCount}/{sub.totalCount})</span>
                        )}
                      </div>
                      <div className="text-slate-500 flex items-center gap-2">
                        <span>{sub.executionTimeMs || 0}ms</span>
                        <Clock className="w-3 h-3" />
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Pane: Monaco Editor + Verdict Console */}
        <div className="lg:col-span-7 bg-slate-900/80 border border-slate-800 rounded-xl flex flex-col overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-slate-800 bg-slate-950/60">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={language}
                onChange={e => setLanguage(e.target.value)}
                className="bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg px-2.5 py-1.5"
              >
                <option value="C++17">C++17 (Primary)</option>
                <option value="C++20">C++20</option>
                <option value="JavaScript">JavaScript (Local Isolated VM)</option>
                <option value="Python">Python 3 {judgeCaps?.python?.available ? '(Judge0)' : '(Requires Judge0)'}</option>
                <option value="Java">Java {judgeCaps?.java?.available ? '(Judge0)' : '(Requires Judge0)'}</option>
              </select>
              {language !== 'JavaScript' && judge0Health?.reachable && (
                <span className="text-[11px] text-emerald-300/90 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  Judge0 Connected {judge0Health.version ? `(v${judge0Health.version})` : ''}
                </span>
              )}
              {language !== 'JavaScript' && judge0Health?.configured && !judge0Health?.reachable && (
                <span className="text-[11px] text-rose-300/90 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  Judge0 unreachable ({judge0Health.status || 'OFFLINE'})
                </span>
              )}
              {language !== 'JavaScript' && judgeCaps && !judgeCaps.cpp?.available && !judge0Health?.configured && (
                <span className="text-[11px] text-amber-300/90 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  Judge0 not configured (switch to JS for local VM)
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleReset}
                className="text-xs px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 inline-flex items-center gap-1"
                title="Reset to starter code"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>
              <button
                onClick={() => setShowStdin(s => !s)}
                className="text-xs px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 inline-flex items-center gap-1"
              >
                <Terminal className="w-3.5 h-3.5" /> Stdin
              </button>
              <button
                disabled={running}
                onClick={handleRun}
                className="text-xs px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white inline-flex items-center gap-1.5 font-medium"
              >
                <Play className="w-3.5 h-3.5" /> Run
              </button>
              <button
                disabled={running}
                onClick={handleSubmit}
                className="text-xs px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white inline-flex items-center gap-1.5 font-medium"
              >
                <Send className="w-3.5 h-3.5" /> Submit
              </button>
            </div>
          </div>

          <div className="h-[380px] border-b border-slate-800">
            <Editor
              height="100%"
              language={LANG_TO_MONACO[language] || 'cpp'}
              theme="vs-dark"
              value={currentCode}
              onChange={handleCodeChange}
              options={{
                minimap: { enabled: false },
                fontSize: 13,
                scrollBeyondLastLine: false,
                automaticLayout: true
              }}
            />
          </div>

          {showStdin && (
            <div className="p-2.5 border-b border-slate-800 bg-slate-950">
              <div className="text-[11px] text-slate-400 mb-1">Custom Stdin</div>
              <textarea
                rows={2}
                value={stdin}
                onChange={e => setStdin(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded p-2 text-xs font-mono text-slate-200"
                placeholder="Enter custom test input..."
              />
            </div>
          )}

          {/* Execution Verdict & Per-Case Output */}
          <div className="p-3 bg-slate-950/80 min-h-[140px] max-h-[240px] overflow-y-auto text-xs space-y-2">
            {!execResult ? (
              <div className="text-slate-500">Run or Submit your code to inspect output & test verdicts.</div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 font-semibold">
                    {execResult.status === 'ACCEPTED' || execResult.status === 'RAN_CUSTOM' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : (execResult.status === 'JUDGE_UNAVAILABLE' || execResult.status === 'SUBMISSION_TIMEOUT') ? (
                      <AlertTriangle className="w-4 h-4 text-amber-400" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-400" />
                    )}
                    <span className={
                      execResult.status === 'ACCEPTED' || execResult.status === 'RAN_CUSTOM' ? 'text-emerald-300' :
                      (execResult.status === 'JUDGE_UNAVAILABLE' || execResult.status === 'SUBMISSION_TIMEOUT') ? 'text-amber-300' : 'text-rose-300'
                    }>
                      {execResult.verdict || execResult.status}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                      {execResult.status}
                    </span>
                    {execResult.totalCount > 0 && (
                      <span className="text-slate-400 font-normal">
                        ({execResult.passedCount}/{execResult.totalCount} cases passed)
                      </span>
                    )}
                    {execResult.hiddenTotal > 0 && (
                      <span className={`text-[11px] px-2 py-0.5 rounded font-normal ${
                        execResult.hiddenPassed === execResult.hiddenTotal
                          ? 'bg-emerald-950/50 border border-emerald-500/30 text-emerald-300'
                          : 'bg-slate-800 border border-slate-700 text-slate-300'
                      }`}>
                        Hidden Tests: {execResult.hiddenPassed ?? 0}/{execResult.hiddenTotal} passed
                      </span>
                    )}
                  </div>
                  <span className="text-slate-500">
                    {execResult.executionTimeMs || 0} ms
                    {execResult.memoryKb ? ` • ${execResult.memoryKb} KB` : ''}
                  </span>
                </div>
                {execResult.message && (
                  <div className={`p-2 rounded border ${
                    execResult.status === 'INTERNAL_ERROR'
                      ? 'bg-rose-950/30 border-rose-500/30 text-rose-200'
                      : 'bg-amber-950/30 border-amber-500/30 text-amber-200'
                  }`}>
                    {execResult.message}
                  </div>
                )}
                {execResult.compileError && (
                  <pre className="p-2 rounded bg-rose-950/30 border border-rose-500/30 text-rose-200 overflow-x-auto">
                    {execResult.compileError}
                  </pre>
                )}
                {Array.isArray(execResult.caseResults) && execResult.caseResults.length > 0 && (
                  <div className="space-y-1.5">
                    {execResult.caseResults.map(cr => (
                      <div key={cr.caseIndex} className={`p-2 rounded border font-mono text-[11px] ${
                        cr.passed ? 'bg-emerald-950/20 border-emerald-500/30 text-emerald-200' : 'bg-rose-950/20 border-rose-500/30 text-rose-200'
                      }`}>
                        <span className="font-semibold">Case {cr.caseIndex}: {cr.passed ? 'PASS' : 'FAIL'}</span>
                        {' • '}Input: {JSON.stringify(cr.input)}
                        {' • '}Expected: {JSON.stringify(cr.expected)}
                        {' • '}Actual: {cr.error ? `Error: ${cr.error}` : JSON.stringify(cr.actual)}
                      </div>
                    ))}
                  </div>
                )}
                {execResult.stdout && (
                  <pre className="p-2 rounded bg-slate-900 border border-slate-800 text-slate-200 overflow-x-auto">
                    {execResult.stdout}
                  </pre>
                )}
                {execResult.stderr && (
                  <pre className="p-2 rounded bg-rose-950/20 border border-rose-500/20 text-rose-300 overflow-x-auto">
                    {execResult.stderr}
                  </pre>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
