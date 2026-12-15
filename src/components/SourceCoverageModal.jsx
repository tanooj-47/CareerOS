import React, { useState, useEffect } from 'react';
import {
  X, Globe, ShieldCheck, AlertTriangle, ExternalLink, Plus,
  RefreshCw, CheckCircle2, Lock, Server
} from 'lucide-react';

export default function SourceCoverageModal({ isOpen, onClose, onSyncSources, isSyncing, showToast }) {
  const [coverage, setCoverage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [newSource, setNewSource] = useState({
    company: '',
    type: 'greenhouse',
    boardToken: '',
    companyType: 'Startup / Product'
  });
  const [adding, setAdding] = useState(false);

  const loadCoverage = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/opportunities/coverage');
      const data = await res.json();
      setCoverage(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) loadCoverage();
  }, [isOpen]);

  const handleAddSource = async (e) => {
    e.preventDefault();
    setAdding(true);
    try {
      const res = await fetch('/api/opportunities/sources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newSource)
      });
      const data = await res.json();
      if (res.ok) {
        showToast && showToast(`Added source "${data.source.name}". Click Refresh Sources to ingest.`);
        setNewSource({ company: '', type: 'greenhouse', boardToken: '', companyType: 'Startup / Product' });
        await loadCoverage();
      } else {
        showToast && showToast(data.error || 'Could not add source');
      }
    } finally {
      setAdding(false);
    }
  };

  const handleToggleAdapter = async (id) => {
    await fetch(`/api/opportunities/sources/${id}/toggle`, { method: 'PATCH' });
    await loadCoverage();
  };

  if (!isOpen) return null;

  const adapters = coverage?.integratedAdapters || [];
  const matrix = coverage?.platformMatrix || [];
  const scheduler = coverage?.scheduler || {};

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-5xl bg-[#0f121b] border border-[#1f2430] rounded-2xl p-6 shadow-2xl space-y-5 my-8 max-h-[90vh] overflow-y-auto">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#1f2430]">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Globe className="w-5 h-5 text-brand-emerald" />
              <span>Legitimate Job Source Coverage &amp; Sync Scheduler Health</span>
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">
              Honest coverage across official public ATS APIs (Greenhouse, Lever, Ashby, SmartRecruiters), public feeds (Remotive, Arbeitnow), and restricted platforms without scraping bypasses.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={async () => { await onSyncSources(); await loadCoverage(); }}
              disabled={isSyncing}
              className="px-3 py-1.5 rounded-lg bg-brand-emerald text-black text-xs font-semibold hover:bg-emerald-400 flex items-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Syncing...' : 'Sync Enabled Feeds Now'}</span>
            </button>
            <button aria-label="Close Source Coverage Modal" onClick={onClose} className="p-1.5 text-gray-400 hover:text-white"><X className="w-5 h-5" /></button>
          </div>
        </div>

        {/* Scheduler Status & Live Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-[#141824] border border-[#1f2430]">
            <div className="text-[10px] text-gray-400 uppercase font-mono">Background Scheduler</div>
            <div className="font-bold text-brand-emerald mt-0.5">{scheduler.running ? 'ACTIVE IN RUNTIME' : 'IDLE / STANDBY'}</div>
          </div>
          <div className="p-3 rounded-xl bg-[#141824] border border-[#1f2430]">
            <div className="text-[10px] text-gray-400 uppercase font-mono">Registered Feeds</div>
            <div className="font-bold text-white mt-0.5">{adapters.length} Adapters</div>
          </div>
          <div className="p-3 rounded-xl bg-[#141824] border border-[#1f2430]">
            <div className="text-[10px] text-gray-400 uppercase font-mono">Active Jobs Stored</div>
            <div className="font-bold text-white mt-0.5">{coverage?.totalActiveOpportunities ?? 0}</div>
          </div>
          <div className="p-3 rounded-xl bg-[#141824] border border-[#1f2430]">
            <div className="text-[10px] text-gray-400 uppercase font-mono">Check Interval</div>
            <div className="font-bold text-sky-300 mt-0.5">{Math.round((scheduler.tickIntervalMs || 300000) / 60000)}m (Per-Source TTL)</div>
          </div>
        </div>

        {/* Add Custom Safe ATS Company Board */}
        <form onSubmit={handleAddSource} className="p-4 rounded-xl bg-[#121725] border border-[#20293d] grid grid-cols-1 md:grid-cols-5 gap-2.5 items-end text-xs">
          <div>
            <label className="text-gray-400 block mb-1">Company Name</label>
            <input required value={newSource.company} onChange={(e) => setNewSource({ ...newSource, company: e.target.value })} placeholder="e.g. RazorpayX / Figma" className="w-full bg-[#0d1018] border border-[#232b3e] rounded-lg p-2 text-white" />
          </div>
          <div>
            <label className="text-gray-400 block mb-1">ATS Platform API</label>
            <select value={newSource.type} onChange={(e) => setNewSource({ ...newSource, type: e.target.value })} className="w-full bg-[#0d1018] border border-[#232b3e] rounded-lg p-2 text-white">
              <option value="greenhouse">Greenhouse Public API</option>
              <option value="lever">Lever Public API</option>
              <option value="ashby">Ashby Public API</option>
              <option value="smartrecruiters">SmartRecruiters Public API</option>
            </select>
          </div>
          <div>
            <label className="text-gray-400 block mb-1">Board Token / Slug</label>
            <input required value={newSource.boardToken} onChange={(e) => setNewSource({ ...newSource, boardToken: e.target.value })} placeholder="e.g. vercel / linear" className="w-full bg-[#0d1018] border border-[#232b3e] rounded-lg p-2 text-white" />
          </div>
          <div>
            <label className="text-gray-400 block mb-1">Employer Type</label>
            <input value={newSource.companyType} onChange={(e) => setNewSource({ ...newSource, companyType: e.target.value })} placeholder="Startup / Fintech / SaaS" className="w-full bg-[#0d1018] border border-[#232b3e] rounded-lg p-2 text-white" />
          </div>
          <button type="submit" disabled={adding} className="py-2 px-3 rounded-lg bg-brand-emerald text-black font-semibold hover:bg-emerald-400 flex items-center justify-center gap-1">
            <Plus className="w-3.5 h-3.5" />
            <span>Add Company Board</span>
          </button>
        </form>

        {/* Honest Platform Access Matrix */}
        <div className="space-y-2">
          <h3 className="text-xs font-bold text-gray-300 uppercase tracking-wider">Platform Integration Transparency Matrix</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
            {matrix.map((row, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-[#131722] border border-[#1f2430] space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-white">{row.platform}</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded font-mono ${
                    row.automatedIngestion
                      ? 'bg-emerald-950/60 text-brand-emerald border border-emerald-800/40'
                      : 'bg-amber-950/60 text-amber-300 border border-amber-800/40'
                  }`}>
                    {row.automatedIngestion ? row.integrationMode : 'REDIRECT ONLY (NO BYPASS)'}
                  </span>
                </div>
                <div className="text-[11px] text-gray-400">{row.notes}</div>
                {row.searchTemplateUrl && (
                  <a href={row.searchTemplateUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[11px] text-sky-300 hover:underline pt-0.5">
                    <span>Open Official {row.platform} Search</span> <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Registered Source Adapters Table */}
        <div className="space-y-2">
          <h3 className="text-xs font-bold text-gray-300 uppercase tracking-wider">Active Source Adapters &amp; Health Status</h3>
          {loading ? (
            <div className="text-xs text-gray-400">Loading source telemetry...</div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#1f2430]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#141824] text-[10px] uppercase text-gray-400">
                  <tr>
                    <th className="p-2.5">Source / Employer</th>
                    <th className="p-2.5">Adapter</th>
                    <th className="p-2.5">Active Opps</th>
                    <th className="p-2.5">Health / Last Sync</th>
                    <th className="p-2.5">Control</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1a2030]">
                  {adapters.map(a => (
                    <tr key={a.id} className="hover:bg-[#121622]">
                      <td className="p-2.5">
                        <div className="font-semibold text-white">{a.name}</div>
                        <div className="text-[10px] text-gray-400">{a.companyType}</div>
                      </td>
                      <td className="p-2.5 font-mono text-[11px] text-sky-300 uppercase">{a.type}</td>
                      <td className="p-2.5 font-mono text-white">{a.activeOpportunityCount ?? 0}</td>
                      <td className="p-2.5 text-[11px]">
                        {a.lastError ? (
                          <span className="text-rose-400">{a.lastError} (failures: {a.consecutiveFailures})</span>
                        ) : a.lastSuccessAt ? (
                          <span className="text-brand-emerald">OK • {new Date(a.lastSuccessAt).toLocaleString()}</span>
                        ) : (
                          <span className="text-gray-500">Pending initial sync</span>
                        )}
                      </td>
                      <td className="p-2.5">
                        <button
                          onClick={() => handleToggleAdapter(a.id)}
                          className={`px-2 py-0.5 rounded text-[10px] font-mono ${a.enabled ? 'bg-emerald-950/50 text-brand-emerald' : 'bg-gray-800 text-gray-400'}`}
                        >
                          {a.enabled ? 'Enabled' : 'Paused'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
