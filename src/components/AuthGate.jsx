import React, { useState } from 'react';
import { ShieldCheck, Sparkles, Lock, Mail, User, LogIn } from 'lucide-react';

export default function AuthGate({ ownerInitialized, onAuthenticated }) {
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
      setError('Network error while contacting authentication service');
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
      setError('Network error while starting demo session');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#07090f] text-gray-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#0f131f] border border-[#1f2638] rounded-2xl p-6 shadow-2xl space-y-5">
        <div className="space-y-1.5 text-center">
          <div className="flex justify-center mb-1">
            <img src="/career-os-symbol.svg" alt="CareerOS" className="w-12 h-12 rounded-xl shadow-lg" />
          </div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#2563EB]/15 border border-[#22D3EE]/30 text-[#22D3EE] text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>CareerOS</span>
          </div>
          <h1 className="text-xl font-bold text-white">
            {mode === 'register' ? 'Create Your CareerOS Account' : mode === 'setup-owner' ? 'Claim Owner Account' : 'Sign In to CareerOS'}
          </h1>
          <p className="text-xs text-gray-400">
            Your Career. Your Intelligence. Your Growth.
          </p>
        </div>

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
      </div>
    </div>
  );
}
