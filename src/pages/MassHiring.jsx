import React, { useState } from 'react';
import {
  Calendar, CheckCircle2, Clock, ExternalLink, Award,
  AlertCircle, ShieldCheck, ArrowRight, Layers
} from 'lucide-react';

export default function MassHiring({
  drives = [],
  onUpdateStatus
}) {
  const [filterBatch, setFilterBatch] = useState('All');

  const filtered = drives.filter(d => {
    if (filterBatch !== 'All' && !d.batch.includes(filterBatch)) return false;
    return true;
  });

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1f2430]">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-white tracking-tight font-serif flex items-center gap-2">
            <span>Mass Hiring & Off-Campus Recruitment Drives</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-brand-emerald/15 text-brand-emerald border border-brand-emerald/30 font-sans font-normal">
              {filtered.length} Active Drives
            </span>
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Nationwide tier-1 and IT mass drives (TCS NQT, Infosys, Accenture) with multi-stage test syllabus and package tiers.
          </p>
        </div>

        {/* Batch Filter */}
        <div className="flex items-center space-x-2">
          <span className="text-xs text-gray-400">Target Batch:</span>
          {['All', '2025', '2026'].map(b => (
            <button
              key={b}
              onClick={() => setFilterBatch(b)}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-colors ${
                filterBatch === b
                  ? 'bg-brand-emerald text-black font-semibold'
                  : 'bg-[#141824] border border-[#1f2430] text-gray-300 hover:text-white'
              }`}
            >
              {b}
            </button>
          ))}
        </div>
      </div>

      {/* Drives List */}
      <div className="space-y-4">
        {filtered.map(drive => (
          <div
            key={drive.id}
            className="p-6 rounded-2xl bg-[#111420] border border-[#1f2430] hover:border-[#2a3347] transition-all space-y-5"
          >
            {/* Top row */}
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
              <div>
                <div className="flex items-center space-x-2 text-xs text-brand-emerald font-semibold">
                  <span>{drive.company}</span>
                  <span className="text-gray-400">•</span>
                  <span className="text-gray-300 font-mono">{drive.batch}</span>
                  <span className="text-gray-400">•</span>
                  <span className="px-2 py-0.5 rounded-full bg-brand-emerald/10 text-brand-emerald border border-brand-emerald/20 text-[10px]">
                    {drive.status}
                  </span>
                </div>

                <h2 className="text-base md:text-lg font-bold text-white mt-1">
                  {drive.driveTitle}
                </h2>

                <div className="mt-2 text-xs text-gray-300 flex flex-wrap gap-x-4 gap-y-1">
                  <span><strong>Eligibility:</strong> {drive.eligibility}</span>
                  <span>•</span>
                  <span><strong>Eligible Streams:</strong> {drive.streams}</span>
                </div>
              </div>

              {/* Personal Status Badge & Action */}
              <div className="flex items-center space-x-2.5 shrink-0">
                <select
                  value={drive.personalStatus || 'Interested'}
                  onChange={(e) => onUpdateStatus(drive.id, e.target.value)}
                  className="bg-[#161a26] border border-[#232a3d] rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-brand-emerald"
                >
                  <option value="Interested">Status: Interested</option>
                  <option value="Preparing">Status: Preparing</option>
                  <option value="Applied">Status: Applied</option>
                </select>

                <a
                  href={drive.registrationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-1.5 rounded-lg bg-brand-emerald text-black text-xs font-semibold hover:bg-emerald-400 transition-colors flex items-center gap-1.5 shadow-sm"
                >
                  <span>Register Now</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            {/* Compensation Tiers */}
            <div className="p-3.5 rounded-xl bg-[#0e1018] border border-[#1b202e] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
              <div>
                <span className="text-gray-400 font-medium block text-[11px]">Compensation Package Breakdown:</span>
                <span className="font-semibold text-brand-emerald block mt-0.5">{drive.packageDetails}</span>
              </div>
              <div className="text-right">
                <span className="text-gray-400 block text-[11px]">Application Deadline:</span>
                <span className="font-bold text-brand-amber font-mono block mt-0.5">{drive.deadline}</span>
              </div>
            </div>

            {/* Hiring Stages Pipeline */}
            <div>
              <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2.5">
                Recruitment Stages & Calendar
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
                {(drive.hiringStages || []).map((stage, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-[#141824] border border-[#1f2430] flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono text-gray-400">Stage {idx + 1}</span>
                        <span className={`text-[10px] px-1.5 py-0.2 rounded font-semibold ${stage.status === 'Active' ? 'bg-brand-emerald/20 text-brand-emerald' : 'bg-[#1b202e] text-gray-400'}`}>
                          {stage.status}
                        </span>
                      </div>
                      <div className="font-semibold text-xs text-white mt-1.5">{stage.stage}</div>
                    </div>
                    <div className="text-[11px] text-gray-400 mt-2 font-mono">{stage.date}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
