import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Settings, Sparkles, X } from 'lucide-react';
import {
  loadOrbisAiConfig,
  subscribeOrbisAiConfig,
} from '../core/orbis/geminiEngine';
import {
  GEMINI_FEATURE_META,
  formatCompactTokens,
  getGeminiUsageState,
  resetGeminiUsageToday,
  setGeminiDailyBudget,
  subscribeGeminiUsage,
  type GeminiFeatureId,
  type GeminiUsageState,
} from '../core/orbis/geminiUsage';
import type { OrbisAiConfig } from '../core/orbis/types';

interface GeminiUsageRingProps {
  onOpenAiSettings: () => void;
}

const BUDGET_PRESETS = [100_000, 250_000, 500_000, 1_000_000];
const RING_R = 13;
const RING_C = 2 * Math.PI * RING_R;

export const GeminiUsageRing: React.FC<GeminiUsageRingProps> = ({ onOpenAiSettings }) => {
  const [usage, setUsage] = useState<GeminiUsageState>(() => getGeminiUsageState());
  const [aiCfg, setAiCfg] = useState<OrbisAiConfig>(() => loadOrbisAiConfig());
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const u1 = subscribeGeminiUsage(setUsage);
    const u2 = subscribeOrbisAiConfig(setAiCfg);
    return () => {
      u1();
      u2();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDocDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocDown);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocDown);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const configured = Boolean(aiCfg.geminiApiKey.trim());
  const ratio = Math.min(1, usage.todayTotalTokens / Math.max(1, usage.dailyBudgetTokens));
  const pct = Math.min(100, Math.round(ratio * 100));
  const dashOffset = RING_C * (1 - ratio);

  const ringColor = !configured
    ? '#64748B'
    : pct >= 90
    ? '#FB7185'
    : pct >= 65
    ? '#F59E0B'
    : '#10B981';

  const featureRows = (Object.entries(usage.byFeatureToday) as Array<
    [GeminiFeatureId, { calls: number; totalTokens: number; promptTokens: number; outputTokens: number }]
  >).sort((a, b) => b[1].totalTokens - a[1].totalTokens);

  const bigR = 26;
  const bigC = 2 * Math.PI * bigR;
  const bigOffset = bigC * (1 - ratio);

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Gemini AI token usage: ${formatCompactTokens(usage.todayTotalTokens)} tokens today`}
        aria-expanded={open}
        title={
          configured
            ? `Gemini AI (${aiCfg.geminiModel}) · ${formatCompactTokens(usage.todayTotalTokens)} / ${formatCompactTokens(usage.dailyBudgetTokens)} tokens today`
            : 'Gemini AI — Tap to view token usage or connect API key'
        }
        className="orbit-tap relative w-8 h-8 sm:w-7 sm:h-7 rounded-full hover:bg-white/[0.08] flex items-center justify-center transition cursor-pointer"
      >
        <svg viewBox="0 0 32 32" className="w-7 h-7 sm:w-[26px] sm:h-[26px] -rotate-90" aria-hidden="true">
          <circle
            cx="16"
            cy="16"
            r={RING_R}
            fill="none"
            stroke="rgba(148,163,184,0.22)"
            strokeWidth="2.4"
          />
          <circle
            cx="16"
            cy="16"
            r={RING_R}
            fill="none"
            stroke={ringColor}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeDasharray={RING_C}
            strokeDashoffset={configured || usage.todayTotalTokens > 0 ? dashOffset : RING_C}
            className="orbit-arc-smooth"
          />
        </svg>
        <Sparkles
          className="w-3 h-3 absolute"
          style={{ color: configured ? ringColor : '#94A3B8' }}
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Gemini AI Token Usage"
          className="orbit-popover-in fixed sm:absolute right-3 sm:right-0 left-3 sm:left-auto top-[60px] sm:top-10 sm:w-80 z-50 rounded-2xl bg-orbit-card border border-white/10 shadow-[0_24px_60px_rgba(0,0,0,0.55)] overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-4 h-4 shrink-0" style={{ color: ringColor }} />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">Gemini AI Usage</div>
                <div className="text-[10px] text-slate-400 truncate">
                  {configured ? aiCfg.geminiModel : 'API key not connected'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close token usage"
              className="orbit-tap p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-4 space-y-3.5 max-h-[70vh] overflow-y-auto">
            {/* Big Ring Summary */}
            <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-orbit-bg border border-white/8">
              <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
                <svg viewBox="0 0 64 64" className="w-16 h-16 -rotate-90">
                  <circle
                    cx="32"
                    cy="32"
                    r={bigR}
                    fill="none"
                    stroke="rgba(148,163,184,0.2)"
                    strokeWidth="5.5"
                  />
                  <circle
                    cx="32"
                    cy="32"
                    r={bigR}
                    fill="none"
                    stroke={ringColor}
                    strokeWidth="5.5"
                    strokeLinecap="round"
                    strokeDasharray={bigC}
                    strokeDashoffset={bigOffset}
                    className="orbit-arc-smooth"
                  />
                </svg>
                <span className="font-mono-num font-extrabold text-xs text-white absolute">
                  {pct}%
                </span>
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="text-sm font-mono-num font-extrabold text-white">
                  {formatCompactTokens(usage.todayTotalTokens)}
                  <span className="text-xs font-normal text-slate-400">
                    {' '}/ {formatCompactTokens(usage.dailyBudgetTokens)}
                  </span>
                </div>
                <div className="text-[10.5px] text-slate-400">
                  {usage.todayCalls} {usage.todayCalls === 1 ? 'call' : 'calls'} today ·{' '}
                  {formatCompactTokens(Math.max(0, usage.dailyBudgetTokens - usage.todayTotalTokens))} left
                </div>
                <div className="text-[10px] text-slate-500 font-mono-num">
                  All-time: {formatCompactTokens(usage.lifetimeTotalTokens)} ({usage.lifetimeCalls} calls)
                </div>
              </div>
            </div>

            {/* Feature Usage List */}
            <div className="space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Breakdown Today
              </div>
              {featureRows.length === 0 ? (
                <p className="text-[11px] text-slate-500 py-2">
                  No Gemini calls logged today yet. Scan a meal, plan a workout, or chat with ORBIS!
                </p>
              ) : (
                <div className="space-y-2">
                  {featureRows.map(([fid, b]) => {
                    const meta = GEMINI_FEATURE_META[fid];
                    const share =
                      usage.todayTotalTokens > 0
                        ? Math.round((b.totalTokens / usage.todayTotalTokens) * 100)
                        : 0;
                    return (
                      <div key={fid} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] gap-2">
                          <span className="font-medium text-slate-200 truncate">{meta.label}</span>
                          <span className="font-mono-num text-slate-400 shrink-0">
                            {formatCompactTokens(b.totalTokens)} · {b.calls}×
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-500/20 overflow-hidden">
                          <div
                            className="h-full rounded-full orbit-bar-fill"
                            style={{ width: `${Math.max(4, share)}%`, backgroundColor: meta.color }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Recent Calls Feed */}
            {usage.recent.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-white/8">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Recent Calls
                </div>
                <div className="divide-y divide-white/6 max-h-32 overflow-y-auto">
                  {usage.recent.slice(0, 6).map((ev) => (
                    <div key={ev.id} className="py-1.5 flex items-center justify-between gap-2 text-[10.5px]">
                      <div className="min-w-0">
                        <span className="text-slate-200 font-medium truncate block">
                          {GEMINI_FEATURE_META[ev.feature].label}
                        </span>
                        <span className="text-[9.5px] text-slate-500 font-mono-num">
                          {new Date(ev.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          {ev.estimated ? ' · est' : ''}
                        </span>
                      </div>
                      <span className="font-mono-num font-bold text-slate-300 shrink-0">
                        {formatCompactTokens(ev.totalTokens)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Daily Budget Presets */}
            <div className="space-y-1.5 pt-2 border-t border-white/8">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <span>Daily Budget</span>
                <button
                  type="button"
                  onClick={resetGeminiUsageToday}
                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 hover:text-rose-400 normal-case cursor-pointer"
                >
                  <RotateCcw className="w-2.5 h-2.5" /> Reset Today
                </button>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {BUDGET_PRESETS.map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setGeminiDailyBudget(b)}
                    className={`orbit-tap py-1 rounded-lg text-[10px] font-mono-num font-bold border cursor-pointer ${
                      usage.dailyBudgetTokens === b
                        ? 'bg-emerald-500/20 border-emerald-500/45 text-emerald-300'
                        : 'bg-orbit-bg border-white/8 text-slate-400 hover:text-white'
                    }`}
                  >
                    {formatCompactTokens(b)}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenAiSettings();
              }}
              className="orbit-tap w-full py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              {configured ? 'Manage Gemini Key & Model' : 'Connect Gemini API Key'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
