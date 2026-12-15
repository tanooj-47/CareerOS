import React, { useState } from 'react';
import {
  Map, CheckCircle2, Circle, Code, BookOpen, Layers,
  ChevronDown, ChevronRight, Sparkles, Award
} from 'lucide-react';

export default function CareerRoadmaps({
  roadmaps = [],
  onToggleMilestone
}) {
  const [selectedRoadmap, setSelectedRoadmap] = useState(roadmaps[0] || null);
  const [expandedMilestones, setExpandedMilestones] = useState({ 0: true, 1: true });

  const toggleExpand = (idx) => {
    setExpandedMilestones(prev => ({ ...prev, [idx]: !prev[idx] }));
  };

  const currentRoadmap = roadmaps.find(r => r.id === selectedRoadmap?.id) || roadmaps[0];

  const totalMilestones = currentRoadmap?.milestones?.length || 0;
  const completedMilestones = currentRoadmap?.milestones?.filter(m => m.completed).length || 0;
  const progressPercent = Math.round((completedMilestones / (totalMilestones || 1)) * 100);

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1f2430]">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-white tracking-tight font-serif flex items-center gap-2">
            <span>Role-Specific Career Roadmaps</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-brand-emerald/15 text-brand-emerald border border-brand-emerald/30 font-sans font-normal">
              Mastery Paths
            </span>
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Structured learning sequences, architectural milestones, and project blueprints for target tech roles.
          </p>
        </div>

        {/* Roadmap Switcher */}
        <div className="flex space-x-2">
          {roadmaps.map(rm => (
            <button
              key={rm.id}
              onClick={() => setSelectedRoadmap(rm)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                currentRoadmap?.id === rm.id
                  ? 'bg-brand-emerald text-black font-semibold'
                  : 'bg-[#141824] border border-[#1f2430] text-gray-300 hover:text-white'
              }`}
            >
              {rm.title.split(' ')[0]} Track
            </button>
          ))}
        </div>
      </div>

      {currentRoadmap && (
        <div className="space-y-6">
          {/* Track Progress Overview */}
          <div className="p-6 rounded-2xl bg-[#111420] border border-[#1f2430] flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-xl">
            <div className="space-y-2">
              <span className="text-xs font-semibold text-brand-emerald uppercase tracking-wider block">
                Estimated Timeline: {currentRoadmap.estimatedMonths}
              </span>
              <h2 className="text-xl font-bold text-white">{currentRoadmap.title}</h2>
              <p className="text-xs text-gray-300 max-w-xl">{currentRoadmap.description}</p>
              
              <div className="flex flex-wrap gap-1.5 pt-1">
                {currentRoadmap.targetRoles?.map((r, i) => (
                  <span key={i} className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#161a26] text-gray-400 border border-[#222a3d]">
                    🎯 {r}
                  </span>
                ))}
              </div>
            </div>

            {/* Progress Gauge */}
            <div className="flex items-center space-x-4 bg-[#0e111a] p-4 rounded-xl border border-[#1b2233] shrink-0">
              <div className="text-center">
                <span className="text-2xl font-bold font-mono text-brand-emerald">{progressPercent}%</span>
                <span className="text-[10px] text-gray-400 block uppercase font-medium">Readiness</span>
              </div>
              <div className="w-28 h-2.5 rounded-full bg-[#181d2a] overflow-hidden">
                <div style={{ width: `${progressPercent}%` }} className="h-full bg-brand-emerald transition-all" />
              </div>
            </div>
          </div>

          {/* Milestones Timeline */}
          <div className="space-y-4">
            {currentRoadmap.milestones?.map((milestone, idx) => {
              const isExpanded = expandedMilestones[idx];
              return (
                <div
                  key={milestone.id}
                  className="rounded-2xl bg-[#111420] border border-[#1f2430] overflow-hidden transition-all"
                >
                  {/* Milestone Header */}
                  <div
                    onClick={() => toggleExpand(idx)}
                    className="p-4 bg-[#141824] flex items-center justify-between cursor-pointer hover:bg-[#181d2c] transition-colors"
                  >
                    <div className="flex items-center space-x-3">
                      <button
                        onClick={(e) => { e.stopPropagation(); onToggleMilestone(currentRoadmap.id, milestone.id); }}
                        className={`p-1 rounded-full ${milestone.completed ? 'text-brand-emerald' : 'text-gray-400 hover:text-white'}`}
                      >
                        {milestone.completed ? <CheckCircle2 className="w-5 h-5 fill-current" /> : <Circle className="w-5 h-5" />}
                      </button>
                      <div>
                        <h3 className={`text-sm font-bold ${milestone.completed ? 'text-gray-400 line-through' : 'text-white'}`}>
                          {milestone.title}
                        </h3>
                        <span className="text-[11px] text-gray-400 font-mono">Phase {milestone.order}</span>
                      </div>
                    </div>

                    <div className="flex items-center space-x-3">
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${milestone.completed ? 'bg-brand-emerald/15 text-brand-emerald' : 'bg-[#1b202e] text-gray-400'}`}>
                        {milestone.completed ? 'Completed' : 'In Progress'}
                      </span>
                      {isExpanded ? <ChevronDown className="w-4 h-4 text-gray-400" /> : <ChevronRight className="w-4 h-4 text-gray-400" />}
                    </div>
                  </div>

                  {/* Expanded Milestone Content */}
                  {isExpanded && (
                    <div className="p-5 space-y-4 border-t border-[#1f2430]">
                      {/* Topics */}
                      <div>
                        <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Core Study Topics</h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {milestone.topics?.map((top, tIdx) => (
                            <div key={tIdx} className="text-xs text-gray-300 flex items-center space-x-2 bg-[#0e1018] p-2 rounded-lg border border-[#1a1f2e]">
                              <span className="w-1.5 h-1.5 rounded-full bg-brand-emerald"></span>
                              <span>{top}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Flagship Projects */}
                      {milestone.projects && (
                        <div>
                          <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                            <Code className="w-3.5 h-3.5 text-brand-indigo" />
                            <span>Recommended Portfolio Project</span>
                          </h4>
                          <div className="space-y-1.5">
                            {milestone.projects.map((proj, pIdx) => (
                              <div key={pIdx} className="text-xs text-gray-200 bg-[#161a26] p-2.5 rounded-lg border border-[#222a3d] font-mono">
                                🛠️ {proj}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Curated Resources */}
                      {milestone.resources && (
                        <div>
                          <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                            <BookOpen className="w-3.5 h-3.5 text-brand-amber" />
                            <span>Curated Reference Material</span>
                          </h4>
                          <div className="flex flex-wrap gap-2">
                            {milestone.resources.map((res, rIdx) => (
                              <span key={rIdx} className="text-xs text-gray-300 bg-[#0e1018] px-2.5 py-1 rounded-md border border-[#1b202e]">
                                📚 {res}
                              </span>
                            ))}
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
      )}
    </div>
  );
}
