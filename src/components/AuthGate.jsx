import React, { useState } from 'react';
import { ShieldCheck, Sparkles, Lock, Mail, User, LogIn, ExternalLink, Terminal, Database, Code2, FileText, Compass } from 'lucide-react';

const GITHUB_URL = 'https://github.com/tanooj-47/CareerOS';

export default function AuthGate({ ownerInitialized, backendAvailable = true, onAuthenticated }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'setup-owner'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint =
        mode === 'register'
          ? '/api/auth/register'
          : mode === 'setup-owner'
          ? '/api/auth/setup-owner'
          : '/api/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, displayName })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Authentication failed');
        return;
      }
      onAuthenticated?.(data.user);
    } catch {
      setError('Backend API is not connected in this static preview. Run locally via npm run interview:start.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/demo', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to launch demo workspace');
        return;
      }
      onAuthenticated?.(data.user);
    } catch {
      setError('Demo workspace requires the local Express backend (npm run interview:start).');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#07090f] text-gray-100 flex items-center justify-center p-4">
      <div className={`w-full ${backendAvailable ? 'max-w-md' : 'max-w-3xl'} bg-[#0f131f] border border-[#1f2638] rounded-2xl p-6 shadow-2xl space-y-5`}>
        <div className="space-y-1.5 text-center">
          <div className="flex justify-center mb-1">
            <img src="/career-os-symbol.svg" alt="CareerOS" className="w-12 h-12 rounded-xl shadow-lg" />
          </div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#2563EB]/15 border border-[#22D3EE]/30 text-[#22D3EE] text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>CareerOS</span>
          </div>
          <h1 className="text-xl font-bold text-white">
            {!backendAvailable
              ? 'CareerOS — Public Portfolio Showcase'
              : mode === 'register'
              ? 'Create Your CareerOS Account'
              : mode === 'setup-owner'
              ? 'Claim Owner Account'
              : 'Sign In to CareerOS'}
          </h1>
          <p className="text-xs text-gray-400">
            Your Career. Your Intelligence. Your Growth.
          </p>
        </div>

        {!backendAvailable ? (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs space-y-1">
              <div className="font-semibold">Public Static Frontend Preview (₹0 Free Hosting)</div>
              <p className="text-amber-200/85">
                This public Vercel deployment showcases CareerOS branding and architecture. Authentication, live Demo Account (<code className="font-mono">usr_demo</code>), Neon PostgreSQL persistence, PDF/DOCX resume tailoring, and isolated Judge0 execution require the local full-stack environment.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-[#090c14] border border-[#1f2638] space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-white">
                  <Compass className="w-4 h-4 text-[#22D3EE]" />
                  <span>38-Source Job Discovery</span>
                </div>
                <p className="text-gray-400 text-[11px]">
                  Normalizes 6,635+ opportunities across Greenhouse, Lever, Ashby, SmartRecruiters, and public feeds with IST deadline tracking.
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#090c14] border border-[#1f2638] space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-white">
                  <FileText className="w-4 h-4 text-[#8B5CF6]" />
                  <span>Evidence-Grounded Resume Engine</span>
                </div>
                <p className="text-gray-400 text-[11px]">
                  Structure-aware PDF/DOCX parsing, 8-dimension ATS scoring without skill fabrication, and immutable submitted archives.
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#090c14] border border-[#1f2638] space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-white">
                  <Code2 className="w-4 h-4 text-brand-emerald" />
                  <span>Judge0 CE Code Execution</span>
                </div>
                <p className="text-gray-400 text-[11px]">
                  Monaco workspace running C++17, C++20, Python 3, and Java in isolated containers with hidden server-side test cases.
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#090c14] border border-[#1f2638] space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-white">
                  <Database className="w-4 h-4 text-[#2563EB]" />
                  <span>PostgreSQL 17 &amp; Tenant Isolation</span>
                </div>
                <p className="text-gray-400 text-[11px]">
                  18-table Neon schema, scrypt hashing, HttpOnly + CSRF sessions, and AsyncLocalStorage per-user isolation.
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#090c14] border border-[#1f2638] space-y-2 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-white">
                <Terminal className="w-4 h-4 text-[#22D3EE]" />
                <span>Run Full Stack Locally for Live Demo</span>
              </div>
              <pre className="bg-[#06080e] border border-[#1a2133] rounded-lg p-2.5 text-[11px] font-mono text-emerald-300 overflow-x-auto">
{`git clone https://github.com/tanooj-47/CareerOS.git
npm install && cp .env.example .env
npm run interview:start`}
              </pre>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1 text-xs">
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-500 text-white font-semibold inline-flex items-center gap-1.5"
              >
                <span>GitHub Repository</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <a
                href={`${GITHUB_URL}/blob/main/CAREEROS_SYSTEM_ARCHITECTURE.md`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-lg bg-[#161a26] hover:bg-[#1e2436] border border-[#252e45] text-gray-200 inline-flex items-center gap-1.5"
              >
                <span>System Architecture</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <a
                href={`${GITHUB_URL}/blob/main/CAREEROS_INTERVIEW_DEMO_GUIDE.md`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-lg bg-[#161a26] hover:bg-[#1e2436] border border-[#252e45] text-gray-200 inline-flex items-center gap-1.5"
              >
                <span>10-Min Demo Guide</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-brand-emerald/20 to-cyan-500/20 hover:from-brand-emerald/30 hover:to-cyan-500/30 border border-brand-emerald/40 text-white text-xs font-semibold flex items-center justify-center gap-2 transition"
            >
              <Sparkles className="w-4 h-4 text-brand-emerald" />
              <span>Try Live Demo Account (Synthetic Data)</span>
            </button>

            <div className="flex items-center gap-2 text-[11px] text-gray-500">
              <div className="flex-1 h-px bg-[#1f2638]" />
              <span>or continue with email</span>
              <div className="flex-1 h-px bg-[#1f2638]" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              {(mode === 'register' || mode === 'setup-owner') && (
                <div>
                  <label className="block text-[11px] text-gray-400 mb-1">Display Name</label>
                  <div className="relative">
                    <User className="w-3.5 h-3.5 text-gray-500 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Your name"
                      className="w-full bg-[#090c14] border border-[#222a3e] rounded-lg pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-brand-emerald"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] text-gray-400 mb-1">Email</label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-gray-500 absolute left-3 top-2.5" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full bg-[#090c14] border border-[#222a3e] rounded-lg pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-brand-emerald"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-gray-400 mb-1">Password (min 8 characters)</label>
                <div className="relative">
                  <Lock className="w-3.5 h-3.5 text-gray-500 absolute left-3 top-2.5" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-[#090c14] border border-[#222a3e] rounded-lg pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-brand-emerald"
                  />
                </div>
              </div>

              {error && (
                <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-lg bg-brand-emerald hover:bg-emerald-400 text-[#07110d] font-semibold text-xs flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{loading ? 'Please wait...' : mode === 'register' ? 'Create Account' : mode === 'setup-owner' ? 'Initialize Owner Account' : 'Sign In'}</span>
              </button>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-400 pt-1 border-t border-[#1f2638]">
              {mode !== 'login' ? (
                <button type="button" onClick={() => setMode('login')} className="hover:text-white underline">
                  Back to Sign In
                </button>
              ) : (
                <button type="button" onClick={() => setMode('register')} className="hover:text-white underline">
                  Create new account
                </button>
              )}
              {!ownerInitialized && mode !== 'setup-owner' && (
                <button type="button" onClick={() => setMode('setup-owner')} className="text-amber-300 hover:text-amber-200 underline">
                  Claim Owner Setup
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
