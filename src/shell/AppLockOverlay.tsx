import React, { useEffect, useState } from 'react';
import { Lock, ShieldCheck, Eye, EyeOff, ArrowRight } from 'lucide-react';
import { getAppLockRemainingSeconds, verifyAppLockPin } from '../core/appLock';

interface AppLockOverlayProps {
  onUnlocked: () => void;
}

export const AppLockOverlay: React.FC<AppLockOverlayProps> = ({ onUnlocked }) => {
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(false);
  const [cooldownSec, setCooldownSec] = useState(() => getAppLockRemainingSeconds());

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const id = window.setInterval(() => {
      setCooldownSec(getAppLockRemainingSeconds());
    }, 1000);
    return () => window.clearInterval(id);
  }, [cooldownSec]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const wait = getAppLockRemainingSeconds();
    if (wait > 0) {
      setCooldownSec(wait);
      setError(`Too many wrong attempts. Try again in ${wait}s.`);
      return;
    }
    if (!pin.trim() || checking) return;
    setChecking(true);
    setError(null);
    try {
      const ok = await verifyAppLockPin(pin);
      if (ok) {
        setPin('');
        setCooldownSec(0);
        onUnlocked();
      } else {
        const nextWait = getAppLockRemainingSeconds();
        setCooldownSec(nextWait);
        setError(
          nextWait > 0
            ? `Too many wrong attempts. Locked for ${nextWait}s.`
            : 'Incorrect PIN / Passcode. Please try again.'
        );
        setPin('');
        setShake(false);
        requestAnimationFrame(() => setShake(true));
        window.setTimeout(() => setShake(false), 380);
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-orbit-bg/95 backdrop-blur-2xl flex items-center justify-center p-4">
      <div
        className={`w-full max-w-sm rounded-3xl border bg-orbit-card shadow-2xl p-6 text-center transition-colors ${
          error ? 'border-rose-500/50' : 'border-white/10'
        } ${shake ? 'orbit-shake' : ''}`}
      >
        <div
          className={`w-14 h-14 mx-auto rounded-2xl border flex items-center justify-center mb-4 transition-colors ${
            error
              ? 'bg-rose-500/15 border-rose-500/40 text-rose-400'
              : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
          }`}
        >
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
              inputMode="text"
              autoComplete="current-password"
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Enter PIN or Passcode"
              autoFocus
              aria-invalid={Boolean(error)}
              className={`w-full px-4 py-3 pr-12 rounded-2xl bg-orbit-bg border text-base sm:text-sm text-white placeholder-slate-500 focus:outline-none font-mono tracking-widest transition-colors ${
                error
                  ? 'border-rose-500 focus:border-rose-400'
                  : 'border-slate-700 focus:border-emerald-500'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPin((s) => !s)}
              aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
              className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-200 hover:bg-white/5 cursor-pointer transition"
              title={showPin ? 'Hide' : 'Show'}
            >
              {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={checking || cooldownSec > 0 || !pin.trim()}
            className="orbit-tap w-full min-h-[44px] flex items-center justify-center gap-2 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            {cooldownSec > 0
              ? `Locked · Retry in ${cooldownSec}s`
              : checking
              ? 'Verifying...'
              : 'Unlock Orbit Hub'}
            {cooldownSec <= 0 && <ArrowRight className="w-4 h-4" />}
          </button>
        </form>

        <p className="text-[11px] text-slate-500 mt-4">
          Protected locally with PBKDF2-SHA256 (200,000 iterations)
        </p>
      </div>
    </div>
  );
};
