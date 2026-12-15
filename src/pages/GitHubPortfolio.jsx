import React, { useState } from 'react';
import {
  Github, Search, Star, GitFork, CheckCircle2, AlertCircle,
  ExternalLink, Code, Layers, Sparkles, ShieldCheck
} from 'lucide-react';

export default function GitHubPortfolio({ initialUsername = "tanooj-47" }) {
  const [usernameInput, setUsernameInput] = useState(initialUsername);
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [error, setError] = useState(null);

  const fetchAnalysis = async (user) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/github/analyze/${encodeURIComponent(user)}`);
      if (!res.ok) throw new Error("Failed to analyze GitHub profile");
      const data = await res.json();
      setAnalysis(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    setUsernameInput(initialUsername);
    fetchAnalysis(initialUsername);
  }, [initialUsername]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (usernameInput.trim()) {
      fetchAnalysis(usernameInput.trim());
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1f2430]">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-white tracking-tight font-serif flex items-center gap-2">
            <span>GitHub Profile & Portfolio Intelligence</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-brand-emerald/15 text-brand-emerald border border-brand-emerald/30 font-sans font-normal">
              Public Scanner
            </span>
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Zero-OAuth public audit: repository architectures, language distribution, README quality, and portfolio readiness.
          </p>
        </div>
      </div>

      {/* Input bar */}
      <form onSubmit={handleSubmit} className="flex gap-2.5 max-w-xl">
        <div className="relative flex-1">
          <Github className="w-4 h-4 absolute left-3 top-3 text-gray-400" />
          <input
            type="text"
            value={usernameInput}
            onChange={(e) => setUsernameInput(e.target.value)}
            placeholder="Enter public GitHub username (e.g. tanoojkumar or torvalds)..."
            className="w-full bg-[#111420] border border-[#1f2430] rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-gray-400 focus:outline-none focus:border-brand-emerald"
          />
        </div>
        <button
          type="submit"
          disabled={loading || !usernameInput.trim()}
          className="px-4 py-2 rounded-xl bg-brand-emerald text-black text-xs font-semibold hover:bg-emerald-400 transition-colors disabled:opacity-50"
        >
          {loading ? 'Scanning...' : 'Scan Profile'}
        </button>
      </form>

      {error && (
        <div className="p-4 rounded-xl bg-red-950/20 border border-red-900/30 text-red-300 text-xs">
          {error}
        </div>
      )}

      {analysis && (
        <div className="space-y-6">
          {/* Top Overview: Profile Header + Quality Score */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* User Profile Card */}
            <div className="md:col-span-2 p-6 rounded-2xl bg-[#111420] border border-[#1f2430] flex items-start space-x-4">
              <img
                src={analysis.profile?.avatarUrl}
                alt={analysis.profile?.name}
                className="w-16 h-16 rounded-2xl border border-[#23293a] object-cover shrink-0"
              />
              <div className="flex-1">
                <div className="flex items-center space-x-2">
                  <h2 className="text-lg font-bold text-white">{analysis.profile?.name}</h2>
                  <a
                    href={analysis.profile?.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-gray-400 hover:text-white"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
                <div className="text-xs text-brand-emerald font-mono">@{analysis.username}</div>
                <p className="text-xs text-gray-300 mt-2 bg-[#0e1018] p-2.5 rounded-lg border border-[#1a1f2e]">
                  {analysis.profile?.bio || "No public bio provided."}
                </p>

                <div className="flex items-center space-x-4 text-xs text-gray-400 mt-3 font-mono">
                  <span><strong>{analysis.profile?.publicRepos}</strong> Repositories</span>
                  <span>•</span>
                  <span><strong>{analysis.profile?.followers}</strong> Followers</span>
                  <span>•</span>
                  <span><strong>{analysis.totalStars}</strong> Total Stars</span>
                </div>
              </div>
            </div>

            {/* Quality Score Meter */}
            <div className="p-6 rounded-2xl bg-[#111420] border border-[#1f2430] flex flex-col items-center justify-center text-center">
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
                Portfolio Quality Score
              </span>
              <div className="w-24 h-24 rounded-full border-4 border-brand-emerald/30 flex flex-col items-center justify-center bg-[#0d0f17]">
                <span className="text-3xl font-bold font-mono text-white">{analysis.qualityScore}</span>
                <span className="text-[10px] text-brand-emerald font-semibold">/ 100</span>
              </div>
              <span className="text-xs text-brand-emerald mt-3 font-semibold">
                Recruiter Ready
              </span>
            </div>
          </div>

          {/* Languages Distribution */}
          <div className="p-5 rounded-xl bg-[#111420] border border-[#1f2430] space-y-3">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
              <Code className="w-4 h-4 text-brand-emerald" />
              <span>Languages Distribution</span>
            </h3>

            {/* Multi-color bar */}
            <div className="w-full h-3 rounded-full bg-[#161a26] overflow-hidden flex">
              {(analysis.languageBreakdown || []).map((item, idx) => {
                const colors = ['bg-brand-emerald', 'bg-brand-indigo', 'bg-brand-amber', 'bg-brand-violet', 'bg-brand-rose'];
                return (
                  <div
                    key={idx}
                    style={{ width: `${item.percentage}%` }}
                    className={`${colors[idx % colors.length]} h-full transition-all`}
                    title={`${item.language}: ${item.percentage}%`}
                  />
                );
              })}
            </div>

            {/* Legend */}
            <div className="flex flex-wrap gap-3 pt-2">
              {(analysis.languageBreakdown || []).map((item, idx) => (
                <div key={idx} className="flex items-center space-x-1.5 text-xs">
                  <span className="w-2 h-2 rounded-full bg-brand-emerald"></span>
                  <span className="text-gray-300 font-medium">{item.language}</span>
                  <span className="text-gray-400 font-mono text-[11px]">({item.percentage}%)</span>
                </div>
              ))}
            </div>
          </div>

          {/* Top Repositories & Checklist */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Pinned / Top Repositories */}
            <div className="p-5 rounded-xl bg-[#111420] border border-[#1f2430] space-y-3">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-brand-indigo" />
                <span>Flagship Repositories</span>
              </h3>

              <div className="space-y-2.5">
                {(analysis.topRepositories || []).map((repo, i) => (
                  <div key={i} className="p-3 rounded-lg bg-[#141824] border border-[#1f2430] space-y-1.5">
                    <div className="flex items-center justify-between">
                      <a
                        href={repo.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-bold text-white hover:text-brand-emerald flex items-center gap-1"
                      >
                        <span>{repo.name}</span>
                        <ExternalLink className="w-3 h-3 text-gray-400" />
                      </a>
                      <div className="flex items-center space-x-2 text-[11px] text-gray-400 font-mono">
                        <span className="flex items-center gap-0.5"><Star className="w-3 h-3 text-brand-amber" />{repo.stars}</span>
                        <span className="flex items-center gap-0.5"><GitFork className="w-3 h-3" />{repo.forks}</span>
                      </div>
                    </div>
                    <p className="text-[11px] text-gray-400 line-clamp-2">{repo.description}</p>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#1c2233] text-gray-300 inline-block">
                      {repo.language}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Portfolio Readiness Checklist */}
            <div className="p-5 rounded-xl bg-[#111420] border border-[#1f2430] space-y-3">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-brand-emerald" />
                <span>Portfolio Readiness Checklist</span>
              </h3>

              <div className="space-y-2.5">
                {(analysis.checklist || []).map((item, i) => (
                  <div key={i} className="p-3 rounded-lg bg-[#141824] border border-[#1f2430] flex items-start space-x-3 text-xs">
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${item.passed ? 'bg-brand-emerald/20 text-brand-emerald' : 'bg-brand-amber/20 text-brand-amber'}`}>
                      {item.passed ? '✓' : '!'}
                    </span>
                    <div>
                      <div className="font-semibold text-white">{item.item}</div>
                      <div className="text-[11px] text-gray-400 mt-0.5 leading-relaxed">{item.tip}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
