import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Square,
  Volume2,
} from 'lucide-react';
import { speakOrbisText, isVoiceOutputSupported } from '../../../../core/orbis/voiceEngine';
import type { RecipeItem } from '../../types';
import { playCookChime } from '../homeshop/homeShopMeta';
import {
  DietMark,
  fmtScaledQty,
  formatCountdown,
  MealLogo,
  parseStepItems,
  todayIsoKey,
  totalMins,
} from './mealMeta';

interface StepTimerState {
  totalSec: number;
  endsAt: number | null; // Real wall-clock ms so background tabs / locked phones never drift!
  pausedLeftSec: number;
  done: boolean;
}

interface CookModePanelProps {
  recipes: RecipeItem[];
  activeRecipe: RecipeItem | null;
  isMobile: boolean;
  onSelectRecipe: (recipe: RecipeItem) => void;
  onLogCooked: (recipe: RecipeItem, payload: { rating?: number; tweaks?: string; servingsMade: number }) => void;
  onJumpToShare: (recipe: RecipeItem) => void;
  onNotify: (msg: string) => void;
}

export const CookModePanel: React.FC<CookModePanelProps> = ({
  recipes,
  activeRecipe,
  isMobile,
  onSelectRecipe,
  onLogCooked,
  onJumpToShare,
  onNotify,
}) => {
  const activeList = useMemo(() => recipes.filter((r) => !r.deletedAt), [recipes]);
  const recipe = activeRecipe || activeList[0] || null;

  const [scale, setScale] = useState(1);
  const [stepIdx, setStepIdx] = useState(0);
  const [checkedIngs, setCheckedIngs] = useState<Record<number, boolean>>({});
  const [ingOpen, setIngOpen] = useState(!isMobile);
  const [timers, setTimers] = useState<Record<string, StepTimerState>>({});
  const [, setTick] = useState(0);
  const [doneSheetOpen, setDoneSheetOpen] = useState(false);
  const [rating, setRating] = useState(String(recipe?.rating || 5));
  const [tweakNote, setTweakNote] = useState(recipe?.myTweaks || '');

  // Reset per-recipe state when switching recipes
  useEffect(() => {
    setStepIdx(0);
    setCheckedIngs({});
    setDoneSheetOpen(false);
    setRating(String(recipe?.rating || 5));
    setTweakNote(recipe?.myTweaks || '');
  }, [recipe?.id]);

  // Keep screen awake during active Cook Mode (with retry on tab refocus)
  useEffect(() => {
    if (!recipe) return;
    let sentinel: { release: () => Promise<void> } | null = null;
    const reqWake = () => {
      const nav = navigator as Navigator & {
        wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> };
      };
      nav.wakeLock?.request('screen').then((s) => (sentinel = s)).catch(() => {});
    };
    reqWake();
    const onVis = () => {
      if (document.visibilityState === 'visible') reqWake();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      sentinel?.release().catch(() => {});
    };
  }, [recipe?.id]);

  // High-precision wall-clock timer watcher
  useEffect(() => {
    const runningKeys = Object.entries(timers).filter(([, t]) => t.endsAt !== null);
    if (runningKeys.length === 0) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      let finishedStep: string | null = null;
      setTimers((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const [k, t] of Object.entries(prev)) {
          if (t.endsAt !== null && now >= t.endsAt) {
            next[k] = { ...t, endsAt: null, pausedLeftSec: 0, done: true };
            changed = true;
            finishedStep = k;
          }
        }
        return changed ? next : prev;
      });
      setTick((n) => n + 1);
      if (finishedStep) {
        playCookChime();
        const sNum = Number(String(finishedStep).split('::')[1] || 0) + 1;
        onNotify(`Step ${sNum} timer done!`);
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [timers, onNotify]);

  if (!recipe) {
    return (
      <div className="p-8 rounded-2xl bg-orbit-card border border-dashed border-white/10 text-center text-xs text-slate-400">
        Save a recipe first to start Cook Mode.
      </div>
    );
  }

  const steps = parseStepItems(recipe);
  const currentStep = steps[Math.min(stepIdx, Math.max(0, steps.length - 1))] || {
    text: 'Follow your recipe notes.',
    timerMins: 2,
  };
  const timerKey = `${recipe.id}::${stepIdx}`;

  const getTimerState = (key: string, defaultMins = 2): StepTimerState =>
    timers[key] || {
      totalSec: Math.max(60, defaultMins * 60),
      endsAt: null,
      pausedLeftSec: Math.max(60, defaultMins * 60),
      done: false,
    };

  const st = getTimerState(timerKey, currentStep.timerMins || 2);
  const leftSec =
    st.endsAt !== null ? Math.max(0, Math.ceil((st.endsAt - Date.now()) / 1000)) : st.pausedLeftSec;
  const isRunning = st.endsAt !== null;

  const toggleTimer = () => {
    setTimers((prev) => {
      const curr = getTimerState(timerKey, currentStep.timerMins || 2);
      if (curr.endsAt !== null) {
        const rem = Math.max(0, Math.ceil((curr.endsAt - Date.now()) / 1000));
        return { ...prev, [timerKey]: { ...curr, endsAt: null, pausedLeftSec: rem } };
      }
      const startFrom = curr.pausedLeftSec > 0 ? curr.pausedLeftSec : curr.totalSec;
      return {
        ...prev,
        [timerKey]: {
          ...curr,
          endsAt: Date.now() + startFrom * 1000,
          pausedLeftSec: startFrom,
          done: false,
        },
      };
    });
  };

  const adjustTimer = (deltaMins: number) => {
    setTimers((prev) => {
      const curr = getTimerState(timerKey, currentStep.timerMins || 2);
      const baseLeft =
        curr.endsAt !== null ? Math.max(0, Math.ceil((curr.endsAt - Date.now()) / 1000)) : curr.pausedLeftSec;
      const nextLeft = Math.max(60, Math.min(240 * 60, baseLeft + deltaMins * 60));
      const nextTotal = Math.max(nextLeft, curr.totalSec);
      return {
        ...prev,
        [timerKey]: {
          totalSec: nextTotal,
          endsAt: curr.endsAt !== null ? Date.now() + nextLeft * 1000 : null,
          pausedLeftSec: nextLeft,
          done: false,
        },
      };
    });
  };

  const resetTimer = () => {
    const def = Math.max(60, (currentStep.timerMins || 2) * 60);
    setTimers((prev) => ({
      ...prev,
      [timerKey]: { totalSec: def, endsAt: null, pausedLeftSec: def, done: false },
    }));
  };

  // Running timer on a DIFFERENT step (tiny 1-line pill only)
  const otherRunning = Object.entries(timers).find(
    ([k, v]) => k !== timerKey && k.startsWith(`${recipe.id}::`) && v.endsAt !== null
  );

  const ringR = 24;
  const ringC = 2 * Math.PI * ringR;
  const frac = st.totalSec > 0 ? Math.max(0, Math.min(1, leftSec / st.totalSec)) : 0;
  const dashOffset = ringC * (1 - frac);

  const handleReadAloud = () => {
    if (!isVoiceOutputSupported()) {
      onNotify('Voice readout not supported on this device');
      return;
    }
    speakOrbisText(`Step ${stepIdx + 1}. ${currentStep.title ? `${currentStep.title}. ` : ''}${currentStep.text}`);
  };

  const doneCount = Object.values(checkedIngs).filter(Boolean).length;

  const stepCard = (
    <div className="p-4 sm:p-6 rounded-2xl bg-orbit-card border border-white/10 flex flex-col justify-between gap-5">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold uppercase tracking-wider text-amber-400">
              Step {stepIdx + 1} of {Math.max(1, steps.length)}
            </span>
            {otherRunning && (() => {
              const idx = Number(otherRunning[0].split('::')[1]);
              const rem = Math.max(0, Math.ceil(((otherRunning[1].endsAt || 0) - Date.now()) / 1000));
              return (
                <button
                  type="button"
                  onClick={() => setStepIdx(idx)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 font-mono-num text-[11px] font-semibold cursor-pointer"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                  Step {idx + 1}: {formatCountdown(rem)}
                </button>
              );
            })()}
          </div>
          <button
            type="button"
            onClick={handleReadAloud}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-slate-200 cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5" /> Read Step
          </button>
        </div>

        <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full bg-emerald-400 transition-all duration-300"
            style={{ width: `${((stepIdx + 1) / Math.max(1, steps.length)) * 100}%` }}
          />
        </div>

        <div className="space-y-1.5">
          {currentStep.title && (
            <div className="text-sm sm:text-base font-extrabold text-emerald-300">
              {currentStep.title}
            </div>
          )}
          <p className="text-base sm:text-xl font-semibold text-white leading-relaxed">
            {currentStep.text}
          </p>
        </div>

        {/* Per-Step Animated Circular Countdown Timer */}
        <div
          className={`p-3 rounded-2xl bg-orbit-bg border flex flex-wrap items-center justify-between gap-3 transition ${
            st.done
              ? 'border-emerald-500/50'
              : isRunning
              ? 'border-amber-500/50'
              : 'border-white/8'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
              <svg width="56" height="56" viewBox="0 0 60 60" className="-rotate-90">
                <circle
                  cx="30"
                  cy="30"
                  r={ringR}
                  fill="none"
                  stroke="rgba(148,163,184,0.22)"
                  strokeWidth="4.5"
                />
                <circle
                  cx="30"
                  cy="30"
                  r={ringR}
                  fill="none"
                  stroke={st.done ? '#10B981' : isRunning ? '#F59E0B' : '#6366F1'}
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeDasharray={ringC}
                  strokeDashoffset={dashOffset}
                  style={{ transition: 'stroke-dashoffset 0.5s linear' }}
                />
              </svg>
              <span
                className={`absolute font-mono-num text-[11px] font-bold ${
                  st.done ? 'text-emerald-400' : isRunning ? 'text-amber-300' : 'text-white'
                }`}
              >
                {formatCountdown(leftSec)}
              </span>
            </div>
            <div className="min-w-0 text-xs">
              <div className="font-bold text-white flex items-center gap-1.5">
                {isRunning && <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />}
                <span>{st.done ? 'Timer Finished!' : `Step ${stepIdx + 1} Timer`}</span>
              </div>
              <div className="flex items-center gap-1.5 mt-1">
                <button
                  type="button"
                  onClick={() => adjustTimer(-1)}
                  className="w-6 h-6 rounded-md bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center cursor-pointer"
                  aria-label="Subtract 1 minute"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="text-[11px] text-slate-400 font-mono-num">1m</span>
                <button
                  type="button"
                  onClick={() => adjustTimer(1)}
                  className="w-6 h-6 rounded-md bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center cursor-pointer"
                  aria-label="Add 1 minute"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleTimer}
              className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                isRunning
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
              }`}
            >
              {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isRunning ? 'Pause' : 'Start'}
            </button>
            <button
              type="button"
              onClick={resetTimer}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 cursor-pointer"
              title="Reset step timer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/8">
        <button
          type="button"
          disabled={stepIdx === 0}
          onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
          className="inline-flex items-center gap-1 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-35 text-white text-xs font-semibold cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" /> Prev
        </button>
        {stepIdx < steps.length - 1 ? (
          <button
            type="button"
            onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
            className="inline-flex items-center gap-1 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
          >
            Next Step <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setDoneSheetOpen(true)}
            className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Check className="w-4 h-4" /> Dish Ready!
          </button>
        )}
      </div>
    </div>
  );

  const ingBox = (
    <div className="p-3.5 rounded-2xl bg-orbit-card border border-white/8 space-y-2.5 text-xs">
      <button
        type="button"
        onClick={() => setIngOpen((v) => !v)}
        className="w-full flex items-center justify-between font-bold text-white cursor-pointer"
      >
        <span>
          Ingredients ({doneCount}/{recipe.ingredients.length})
        </span>
        <span className="inline-flex items-center gap-1 text-slate-400 font-mono-num">
          {Math.round(recipe.servings * scale * 10) / 10}s
          {isMobile && (ingOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />)}
        </span>
      </button>

      {ingOpen && (
        <>
          <div className="grid grid-cols-4 gap-1">
            {[0.5, 1, 1.5, 2].map((sc) => (
              <button
                key={sc}
                type="button"
                onClick={() => setScale(sc)}
                className={`py-1 rounded-lg border font-mono-num font-semibold cursor-pointer ${
                  scale === sc
                    ? 'bg-emerald-500/20 border-emerald-500/45 text-emerald-300'
                    : 'bg-orbit-bg border-white/8 text-slate-400'
                }`}
              >
                {sc}×
              </button>
            ))}
          </div>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {(() => {
              const grouped = new Map<string, Array<{ ing: (typeof recipe.ingredients)[number]; idx: number }>>();
              recipe.ingredients.forEach((ing, idx) => {
                const phase = ing.group?.trim() || '__default__';
                const arr = grouped.get(phase) || [];
                arr.push({ ing, idx });
                grouped.set(phase, arr);
              });
              const showHeaders = grouped.size > 1 || !grouped.has('__default__');
              return Array.from(grouped.entries()).map(([phase, list]) => (
                <div key={phase} className="space-y-1.5">
                  {showHeaders && (
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 px-0.5">
                      {phase === '__default__' ? 'Other Ingredients' : phase}
                    </div>
                  )}
                  {list.map(({ ing, idx }) => {
                    const checked = Boolean(checkedIngs[idx]);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setCheckedIngs((p) => ({ ...p, [idx]: !p[idx] }))}
                        className={`w-full text-left px-2.5 py-2 rounded-xl border flex items-start justify-between gap-2 cursor-pointer transition ${
                          checked
                            ? 'bg-emerald-500/10 border-emerald-500/25 text-slate-400 line-through'
                            : 'bg-orbit-bg border-white/6 text-white'
                        }`}
                      >
                        <span className="inline-flex items-start gap-2 min-w-0">
                          {checked ? (
                            <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                          )}
                          <span className="min-w-0">
                            <strong className="font-semibold">{ing.name}</strong>
                            {ing.note && (
                              <span className="block italic text-[10px] text-slate-400">
                                {ing.note}
                              </span>
                            )}
                          </span>
                        </span>
                        <span className="font-mono-num text-[11px] text-slate-300 shrink-0">
                          {fmtScaledQty(ing, scale)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ));
            })()}
          </div>
        </>
      )}
    </div>
  );

  return (
    <div className="space-y-3.5">
      {/* Header selector */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <DietMark diet={recipe.diet} />
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-white truncate">{recipe.name}</h3>
            <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 font-mono-num">
              <MealLogo meal={recipe.mealType} className="w-3 h-3" />
              <span>
                Prep {recipe.prepMins}m · Cook {recipe.cookMins || 0}m · Total {totalMins(recipe)}m · Screen awake
              </span>
            </div>
          </div>
        </div>
        <select
          aria-label="Switch active recipe"
          value={recipe.id}
          onChange={(e) => {
            const next = activeList.find((x) => x.id === e.target.value);
            if (next) onSelectRecipe(next);
          }}
          className="px-3 py-1.5 rounded-xl bg-orbit-card border border-white/10 text-xs text-slate-200 max-w-full cursor-pointer"
        >
          {activeList.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      </div>

      {/* Mobile: Step-first! Desktop: Ingredients left + Step right */}
      {isMobile ? (
        <div className="space-y-3">
          {stepCard}
          {ingBox}
        </div>
      ) : (
        <div className="grid grid-cols-12 gap-4 items-start">
          <div className="col-span-4">{ingBox}</div>
          <div className="col-span-8">{stepCard}</div>
        </div>
      )}

      {/* I Cooked This! Log Strip */}
      {doneSheetOpen && (
        <div className="p-4 rounded-2xl bg-orbit-card border border-emerald-500/40 space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-sm text-white">
              Dish Ready — Log &ldquo;{recipe.name}&rdquo; ({todayIsoKey()})
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">Rating (1–5)</span>
              <input
                type="number"
                step="0.5"
                min="1"
                max="5"
                value={rating}
                onChange={(e) => setRating(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-white font-mono-num"
              />
            </label>
            <label className="sm:col-span-2 space-y-1">
              <span className="text-[11px] text-slate-400">My Tweak / Lesson Learned</span>
              <input
                value={tweakNote}
                onChange={(e) => setTweakNote(e.target.value)}
                placeholder="e.g. Less tamarind next time, roast pepper 1m extra"
                className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-white"
              />
            </label>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                onLogCooked(recipe, {
                  rating: parseFloat(rating) || undefined,
                  tweaks: tweakNote.trim() || undefined,
                  servingsMade: Math.round(recipe.servings * scale),
                });
                setDoneSheetOpen(false);
              }}
              className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-semibold cursor-pointer"
            >
              Log &amp; Close
            </button>
            <button
              type="button"
              onClick={() => {
                onLogCooked(recipe, {
                  rating: parseFloat(rating) || undefined,
                  tweaks: tweakNote.trim() || undefined,
                  servingsMade: Math.round(recipe.servings * scale),
                });
                setDoneSheetOpen(false);
                onJumpToShare(recipe);
              }}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold cursor-pointer"
            >
              Log &amp; Share Card →
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
