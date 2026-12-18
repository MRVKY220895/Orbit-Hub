import React, { useState } from 'react';
import { Lock, ShieldCheck, Eye, EyeOff, ArrowRight } from 'lucide-react';
import { verifyAppLockPin } from '../core/appLock';

interface AppLockOverlayProps {
  onUnlocked: () => void;
}

export const AppLockOverlay: React.FC<AppLockOverlayProps> = ({ onUnlocked }) => {
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim() || checking) return;
    setChecking(true);
    setError(null);
    try {
      const ok = await verifyAppLockPin(pin);
      if (ok) {
        setPin('');
        onUnlocked();
      } else {
        setError('Incorrect PIN / Passcode. Please try again.');
        setPin('');
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-[#0B0D12]/95 backdrop-blur-2xl flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-3xl border border-slate-800 bg-[#121622] shadow-2xl p-6 text-center">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mb-4">
          <Lock className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-bold text-white">Orbit Hub Locked</h2>
        <p className="text-xs text-slate-400 mt-1">
          Enter your App Lock PIN / Passcode to access your workspace.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3 text-left">
          <div className="relative">
            <input
              type={showPin ? 'text' : 'password'}
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Enter PIN or Passcode"
              autoFocus
              className="w-full px-4 py-3 pr-11 rounded-2xl bg-[#0B0D12] border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 font-mono tracking-widest"
            />
            <button
              type="button"
              onClick={() => setShowPin((s) => !s)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
              title={showPin ? 'Hide' : 'Show'}
            >
              {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {error && (
            <div className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={checking || !pin.trim()}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            {checking ? 'Verifying...' : 'Unlock Orbit Hub'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <p className="text-[11px] text-slate-500 mt-4">
          Protected locally with PBKDF2-SHA256 (200,000 iterations)
        </p>
      </div>
    </div>
  );
};
