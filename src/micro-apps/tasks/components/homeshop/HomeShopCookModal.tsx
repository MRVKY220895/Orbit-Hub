import React from 'react';
import { Check, CheckSquare, Square, X, Flame, Timer, Play, Pause, ChevronLeft, ChevronRight, Clock, Utensils } from 'lucide-react';
import type { HomeShopController } from './useHomeShop';

export const HomeShopCookModal: React.FC<{ ctx: HomeShopController }> = ({ ctx }) => {
  const { cookCheckedIngs, cookRecipe, cookStepIdx, cookStepsList, cookTimerRunning, cookTimerSec, formatTimer, onNotify, setCookCheckedIngs, setCookRecipe, setCookStepIdx, setCookTimerRunning, setCookTimerSec } = ctx;
  return (
    <>
      {cookRecipe && (
        <div className="fixed inset-0 z-50 bg-orbit-bg/96 backdrop-blur-xl flex flex-col p-4 sm:p-8 overflow-y-auto">
          <div className="max-w-4xl w-full mx-auto flex-1 flex flex-col gap-5">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-widest text-amber-400 flex items-center gap-1.5">
                  <Flame className="w-4 h-4" /> Kitchen Cook Mode · Screen Kept Awake
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-white mt-0.5">{cookRecipe.name}</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCookRecipe(null);
                  setCookTimerRunning(false);
                }}
                className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-4 h-4" /> Exit Cook Mode
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 flex-1">
              {/* Left: Tap-to-check Ingredients + Kitchen Timer */}
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-orbit-card border border-white/10 space-y-2.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                    Ingredients Checklist ({Object.values(cookCheckedIngs).filter(Boolean).length}/{cookRecipe.ingredients.length})
                  </div>
                  <div className="space-y-1.5 max-h-60 overflow-y-auto">
                    {cookRecipe.ingredients.map((ing, idx) => {
                      const done = Boolean(cookCheckedIngs[idx]);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setCookCheckedIngs((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                          className={`w-full text-left px-3 py-2 rounded-xl border flex items-center gap-2 text-xs transition cursor-pointer ${
                            done
                              ? 'bg-emerald-500/15 border-emerald-500/30 text-slate-400 line-through'
                              : 'bg-orbit-bg border-white/8 text-white'
                          }`}
                        >
                          {done ? <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0" /> : <Square className="w-4 h-4 text-slate-500 shrink-0" />}
                          <span className="font-semibold">{ing.name}</span>
                          <span className="ml-auto text-slate-400 font-mono-num">{ing.qty}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Kitchen Timer */}
                <div className="p-4 rounded-2xl bg-orbit-card border border-amber-500/25 space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                    <Timer className="w-4 h-4" /> Kitchen Timer
                  </div>
                  <div className="text-3xl font-mono-num font-extrabold text-white text-center py-2">
                    {formatTimer(cookTimerSec)}
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[1, 5, 10, 15].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          setCookTimerSec(m * 60);
                          setCookTimerRunning(true);
                        }}
                        className="py-1.5 rounded-lg bg-orbit-bg hover:bg-amber-500/20 border border-white/10 text-xs font-bold text-amber-300 cursor-pointer"
                      >
                        {m}m
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCookTimerRunning((r) => !r)}
                      disabled={cookTimerSec === 0}
                      className="flex-1 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
                    >
                      {cookTimerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      {cookTimerRunning ? 'Pause' : 'Start'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCookTimerRunning(false);
                        setCookTimerSec(0);
                      }}
                      className="px-3 py-2 rounded-xl bg-white/8 text-xs text-slate-300 cursor-pointer"
                    >
                      Reset
                    </button>
                  </div>
                </div>
              </div>

              {/* Right: Giant Focused Step-by-Step Card */}
              <div className="lg:col-span-2 p-6 rounded-3xl bg-orbit-card border border-white/10 flex flex-col justify-between gap-6">
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-3">
                    <span className="font-bold uppercase tracking-wider text-amber-400">
                      Step {cookStepIdx + 1} of {cookStepsList.length}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" /> {cookRecipe.prepMins} mins · <Utensils className="w-3.5 h-3.5" /> {cookRecipe.servings} servings
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden mb-6">
                    <div
                      className="h-full bg-amber-400 transition-all"
                      style={{ width: `${((cookStepIdx + 1) / cookStepsList.length) * 100}%` }}
                    />
                  </div>
                  <p className="text-xl sm:text-2xl font-semibold text-white leading-relaxed">
                    {cookStepsList[cookStepIdx]}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-3 pt-4 border-t border-white/10">
                  <button
                    type="button"
                    disabled={cookStepIdx === 0}
                    onClick={() => setCookStepIdx((i) => Math.max(0, i - 1))}
                    className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-30 text-white text-sm font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" /> Previous Step
                  </button>
                  {cookStepIdx < cookStepsList.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setCookStepIdx((i) => Math.min(cookStepsList.length - 1, i + 1))}
                      className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-bold flex items-center gap-1 cursor-pointer"
                    >
                      Next Step <ChevronRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setCookRecipe(null);
                        onNotify(`Finished cooking "${cookRecipe.name}"!`);
                      }}
                      className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-4 h-4" /> Dish Ready! Finish
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
