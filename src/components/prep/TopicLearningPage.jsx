import React, { useState, useEffect } from 'react';
import {
  ArrowLeft, BookOpen, ExternalLink, Code, CheckCircle2,
  ChevronDown, ChevronRight, Sparkles, Award, RotateCcw, Layers
} from 'lucide-react';
import CodingWorkspace from './CodingWorkspace.jsx';
import CsTopicPractice from './CsTopicPractice.jsx';
import SdExerciseWorkspace from './SdExerciseWorkspace.jsx';
import { getProblemSourceInfo } from '../../utils/problemSource.js';

const STAGE_LABELS = {
  A: 'Stage A — Foundational',
  B: 'Stage B — Pattern Recognition',
  C: 'Stage C — Logic Building',
  D: 'Stage D — Interview-Level'
};

export default function TopicLearningPage({
  topicKey,
  onBack,
  onRefreshAnalytics,
  showToast
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [collapsedSections, setCollapsedSections] = useState({});
  const [activeProblemId, setActiveProblemId] = useState(null);
  const [markingLearned, setMarkingLearned] = useState(false);

  const loadTopic = async (silent = false) => {
    if (!topicKey) return;
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`/api/prep/topic/${topicKey}/learning`, { cache: 'no-store' });
      const payload = await res.json();
      if (res.ok) setData(payload);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    setActiveProblemId(null);
    loadTopic();
  }, [topicKey]);

  const toggleSection = (key) => {
    setCollapsedSections(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const handleMarkLearned = async () => {
    setMarkingLearned(true);
    try {
      const tz = new Date().getTimezoneOffset();
      const res = await fetch(`/api/prep/topic/${topicKey}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'Learned',
          timezoneOffsetMinutes: tz,
          evidenceNote: 'Studied structured topic learning page'
        })
      });
      if (res.ok) {
        showToast?.('Topic marked Learned! 3-day spaced revision scheduled.');
        await loadTopic();
        onRefreshAnalytics?.();
      }
    } finally {
      setMarkingLearned(false);
    }
  };

  if (loading) {
    return <div className="p-6 text-sm text-slate-400">Loading structured learning workspace...</div>;
  }

  if (!data) {
    return <div className="p-6 text-sm text-rose-400">Topic not found.</div>;
  }

  if (activeProblemId) {
    return (
      <CodingWorkspace
        problemId={activeProblemId}
        onBack={() => {
          setActiveProblemId(null);
          loadTopic(true);
        }}
        onSubmissionSuccess={() => {
          loadTopic(true);
          onRefreshAnalytics?.();
        }}
        showToast={showToast}
      />
    );
  }

  const { topic, mastery, resources, sections, stagedProblems, csExercises, sdExercises } = data;

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              onClick={onBack}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Planner
            </button>
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] uppercase tracking-wider px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                {topic.track}
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                {topic.minLevel || 'Intermediate'}
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 inline-flex items-center gap-1">
                <Award className="w-3 h-3" /> Mastery: {mastery?.state} ({mastery?.score || 0}%)
              </span>
            </div>
            <h2 className="text-lg font-bold text-white mt-1">{topic.title}</h2>
          </div>
        </div>

        <button
          disabled={markingLearned}
          onClick={handleMarkLearned}
          className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <CheckCircle2 className="w-4 h-4" /> Mark Learned (+3d Revision)
        </button>
      </div>

      {/* 13 Collapsible Learning Sections */}
      <div className="space-y-3">
        {(sections || []).map(sec => {
          const isCollapsed = Boolean(collapsedSections[sec.key]);
          return (
            <div key={sec.key} className="bg-slate-900/75 border border-slate-800 rounded-xl overflow-hidden">
              <button
                onClick={() => toggleSection(sec.key)}
                className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-800/40 transition-colors"
              >
                <span className="text-sm font-semibold text-white">{sec.title}</span>
                {isCollapsed ? (
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </button>

              {!isCollapsed && (
                <div className="px-4 pb-4 pt-1 border-t border-slate-800/60 text-xs text-slate-300 space-y-2.5">
                  {sec.content && (
                    <div className="whitespace-pre-wrap leading-relaxed text-slate-200">
                      {typeof sec.content === 'string'
                        ? sec.content
                        : Object.entries(sec.content).map(([k, v]) => `${k}: ${v}`).join('\n')}
                    </div>
                  )}

                  {Array.isArray(sec.items) && sec.items.length > 0 && (
                    <ul className="list-disc pl-5 space-y-1 text-slate-300">
                      {sec.items.map((item, idx) => (
                        <li key={idx}>{typeof item === 'string' ? item : JSON.stringify(item)}</li>
                      ))}
                    </ul>
                  )}

                  {sec.code && (
                    <pre className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-emerald-300 overflow-x-auto">
                      {sec.code}
                    </pre>
                  )}

                  {sec.key === 'resources' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {(resources || []).map((r, i) => (
                        <a
                          key={i}
                          href={r.url}
                          target="_blank"
                          rel="noreferrer"
                          className="p-3 rounded-lg bg-slate-950/70 border border-slate-800 hover:border-indigo-500/50 transition-colors flex flex-col justify-between gap-1.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-semibold text-indigo-300 text-xs">{r.title}</span>
                            <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          </div>
                          {r.description && <div className="text-[11px] text-slate-400">{r.description}</div>}
                          <div className="flex gap-1.5 mt-1">
                            {r.type && <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">{r.type}</span>}
                            {r.level && <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300">{r.level}</span>}
                          </div>
                        </a>
                      ))}
                    </div>
                  )}

                  {sec.key === 'practice' && (
                    <div className="space-y-4">
                      {topic.track === 'dsa' && (
                        <div className="space-y-3">
                          {['A', 'B', 'C', 'D'].map(stage => {
                            const stageItems = (stagedProblems || []).filter(p => (p.stage || 'B') === stage);
                            if (stageItems.length === 0) return null;
                            return (
                              <div key={stage} className="space-y-2">
                                <div className="text-xs font-semibold text-indigo-300">{STAGE_LABELS[stage]}</div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                  {stageItems.map(prob => (
                                    <div
                                      key={prob.id}
                                      className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-2"
                                    >
                                      <div>
                                        <div className="flex items-center gap-1.5">
                                          {prob.solved && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                                          <span className="font-semibold text-white text-xs">{prob.title}</span>
                                        </div>
                                        <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-400">
                                          <span className={
                                            prob.difficulty === 'Easy' ? 'text-emerald-400' :
                                            prob.difficulty === 'Medium' ? 'text-amber-400' : 'text-rose-400'
                                          }>{prob.difficulty}</span>
                                          {prob.estimatedMinutes && <span>• {prob.estimatedMinutes}m</span>}
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-1.5">
                                        {(() => {
                                          const src = getProblemSourceInfo(prob);
                                          return src.hasExternalUrl ? (
                                            <a
                                              href={src.url}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-300"
                                              title={`Open Original Problem (${src.platformName})`}
                                            >
                                              <ExternalLink className="w-3.5 h-3.5" />
                                            </a>
                                          ) : null;
                                        })()}
                                        <button
                                          onClick={() => setActiveProblemId(prob.id)}
                                          className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-medium inline-flex items-center gap-1"
                                        >
                                          <Code className="w-3.5 h-3.5" /> Solve
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {topic.track === 'cs' && (
                        <CsTopicPractice
                          exercises={csExercises}
                          onSubmitted={() => {
                            loadTopic();
                            onRefreshAnalytics?.();
                          }}
                          showToast={showToast}
                        />
                      )}

                      {topic.track === 'system_design' && (
                        <SdExerciseWorkspace
                          exercises={sdExercises}
                          onSubmitted={() => {
                            loadTopic();
                            onRefreshAnalytics?.();
                          }}
                          showToast={showToast}
                        />
                      )}
                    </div>
                  )}

                  {sec.key === 'mastery' && mastery && (
                    <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                      <div>
                        <div className="text-slate-400">Mastery State</div>
                        <div className="font-bold text-emerald-300 text-sm">{mastery.state}</div>
                      </div>
                      <div>
                        <div className="text-slate-400">Evidence Solved</div>
                        <div className="font-bold text-white text-sm">{mastery.evidence?.totalSolved || 0}</div>
                      </div>
                      <div>
                        <div className="text-slate-400">Total Attempts</div>
                        <div className="font-bold text-white text-sm">{mastery.evidence?.totalAttempts || 0}</div>
                      </div>
                      <div>
                        <div className="text-slate-400">Solution Reveals</div>
                        <div className="font-bold text-amber-300 text-sm">{mastery.evidence?.solutionReveals || 0}</div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
