import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Calculator,
  Camera,
  Check,
  Info,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { computeSessionOverloadPct } from '../fitnessAnalytics';
import type { SetType } from '../types';
import { ExerciseVisual } from './ExerciseVisual';
import { SET_TYPE_META } from './habitsMeta';
import type { HabitsAppController } from './useHabitsApp';

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const GymLiveWorkout: React.FC<{ ctx: HabitsAppController }> = ({ ctx }) => {
  const {
    activeWorkout,
    db,
    elapsedSec,
    handleSaveActiveWorkout,
    lastSetsMap,
    resolveCatalogFor,
    setActiveWorkout,
    setRestSeconds,
    setSheet,
    showSetLegend,
  } = ctx;

  const [openMenuKey, setOpenMenuKey] = useState<string | null>(null);
  if (!activeWorkout || !db) return null;

  const liveVolume = activeWorkout.exercises.reduce(
    (sum, ex) =>
      sum + ex.sets.reduce((s, st) => (st.done ? s + st.weightKg * st.reps : s), 0),
    0
  );
  const completedSets = activeWorkout.exercises.reduce(
    (sum, ex) => sum + ex.sets.filter((st) => st.done).length,
    0
  );
  const totalSets = activeWorkout.exercises.reduce((sum, ex) => sum + ex.sets.length, 0);
  const overloadPct = computeSessionOverloadPct(
    liveVolume,
    activeWorkout.planName,
    db.workoutSessions,
    activeWorkout.splitId
  );

  const defaultRest = db.bodyStats?.defaultRestSec || 90;

  return (
    <div className="space-y-3.5">
      {/* Sticky Live HUD */}
      <div className="sticky top-0 z-10 rounded-2xl bg-orbit-card/95 backdrop-blur-md border border-emerald-500/40 p-3 shadow-lg space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Live · <span className="font-mono-num">{formatTimer(elapsedSec)}</span>
            </div>
            <h2 className="text-xs sm:text-sm font-bold text-white truncate">
              {activeWorkout.planName}
            </h2>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setSheet({ kind: 'plate', initialKg: 60 })}
              title="Plate calculator"
              aria-label="Plate calculator"
              className="p-2 rounded-xl bg-orbit-bg border border-white/10 text-slate-300 hover:text-cyan-300 cursor-pointer"
            >
              <Calculator className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setSheet({ kind: 'photo_log', attachToLive: true })}
              title="Snap workout photo"
              aria-label="Snap workout photo"
              className={`p-2 rounded-xl border cursor-pointer ${
                activeWorkout.photoDataUrl
                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                  : 'bg-orbit-bg border-white/10 text-slate-300 hover:text-emerald-300'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveWorkout(null);
                setRestSeconds(0);
              }}
              title="Discard workout"
              aria-label="Discard workout"
              className="p-2 rounded-xl bg-orbit-bg border border-white/10 text-slate-400 hover:text-rose-400 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void handleSaveActiveWorkout()}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Finish</span>
            </button>
          </div>
        </div>

        {/* Metrics & Overload progress bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-400">
              Volume:{' '}
              <strong className="font-mono-num text-white">
                {Math.round(liveVolume).toLocaleString()} kg
              </strong>{' '}
              · {completedSets}/{totalSets} sets
            </span>
            {overloadPct !== undefined && (
              <span
                className={`font-mono-num font-bold ${
                  overloadPct >= 0 ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {overloadPct >= 0 ? '+' : ''}
                {overloadPct}% vs last
              </span>
            )}
          </div>
          <div className="h-1.5 rounded-full bg-white/8 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-400 transition-[width] duration-300"
              style={{ width: `${totalSets > 0 ? Math.min(100, Math.round((completedSets / totalSets) * 100)) : 0}%` }}
            />
          </div>
        </div>
      </div>

      {/* Optional attached photo chip */}
      {activeWorkout.photoDataUrl && (
        <div className="flex items-center gap-2.5 p-2 rounded-xl bg-orbit-card border border-emerald-500/30">
          <img
            src={activeWorkout.photoDataUrl}
            alt="Attached workout"
            className="w-10 h-10 rounded-lg object-cover border border-white/10"
          />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-white truncate">
              {activeWorkout.photoLabel || 'Workout Photo Attached'}
            </div>
            <div className="text-[10px] text-emerald-400">Will sync to Life Desk Calendar on Finish</div>
          </div>
          <button
            type="button"
            onClick={() => setActiveWorkout({ ...activeWorkout, photoDataUrl: undefined, photoLabel: undefined })}
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 cursor-pointer"
            aria-label="Remove attached photo"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Exercises with crisp 5-column mobile-safe set table */}
      <div className="space-y-3">
        {activeWorkout.exercises.map((ex, exIdx) => {
          const cat = resolveCatalogFor(ex.exerciseName, ex.catalogId);
          const prevSets = lastSetsMap.get(ex.exerciseName) || [];
          return (
            <div
              key={`${ex.exerciseName}-${exIdx}`}
              className="rounded-2xl bg-orbit-card border border-white/8 p-3 sm:p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <ExerciseVisual catalogId={cat?.id || ex.catalogId} name={ex.exerciseName} size={38} showPhoto />
                  <div className="min-w-0">
                    <h3 className="text-xs font-bold text-white truncate">{ex.exerciseName}</h3>
                    <div className="text-[10px] text-slate-400 truncate">
                      {ex.muscleGroup || cat?.primaryMuscles?.[0] || 'Strength'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setSheet({
                        kind: 'guide',
                        catalogId: cat?.id || ex.catalogId,
                        exerciseName: ex.exerciseName,
                        refKey: cat?.id || ex.exerciseName.toLowerCase(),
                      })
                    }
                    title="Form guide"
                    aria-label={`Guide for ${ex.exerciseName}`}
                    className="p-1.5 rounded-lg bg-orbit-bg border border-white/8 text-slate-400 hover:text-cyan-300 cursor-pointer"
                  >
                    <Info className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSheet({ kind: 'picker', mode: 'swap_live', targetIdx: exIdx })}
                    title="Swap exercise"
                    aria-label={`Swap ${ex.exerciseName}`}
                    className="p-1.5 rounded-lg bg-orbit-bg border border-white/8 text-slate-400 hover:text-indigo-300 cursor-pointer"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Header */}
              <div className="grid grid-cols-[44px_minmax(0,1fr)_64px_56px_38px] gap-1.5 px-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <span>Set</span>
                <span className="text-center">Prev</span>
                <span className="text-center">Kg</span>
                <span className="text-center">Reps</span>
                <span className="text-center">✓</span>
              </div>

              <div className="space-y-1.5">
                {ex.sets.map((st, setIdx) => {
                  const setType: SetType = st.type || 'N';
                  const typeMeta = SET_TYPE_META[setType];
                  const prev = prevSets[setIdx] || prevSets[0];
                  const menuKey = `${exIdx}-${setIdx}`;
                  const isMenuOpen = openMenuKey === menuKey;

                  return (
                    <div key={setIdx} className="space-y-1">
                      <div
                        className={`grid grid-cols-[44px_minmax(0,1fr)_64px_56px_38px] items-center gap-1.5 px-1 py-1 rounded-xl transition ${
                          st.done ? 'bg-emerald-500/10' : 'bg-orbit-bg/70'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            const willOpen = !isMenuOpen;
                            setOpenMenuKey(willOpen ? menuKey : null);
                            if (willOpen) showSetLegend(setType);
                          }}
                          title="Tap to change set type (W·N·D·F) or remove"
                          className={`h-8 rounded-lg border text-[11px] font-mono-num font-bold cursor-pointer ${typeMeta.badgeCls}`}
                        >
                          {setType === 'N' ? setIdx + 1 : setType}
                        </button>

                        <button
                          type="button"
                          disabled={!prev}
                          onClick={() => {
                            if (!prev) return;
                            setActiveWorkout((curr) => {
                              if (!curr) return curr;
                              const next = [...curr.exercises];
                              const sets = [...next[exIdx].sets];
                              sets[setIdx] = { ...sets[setIdx], weightKg: prev.weightKg, reps: prev.reps };
                              next[exIdx] = { ...next[exIdx], sets };
                              return { ...curr, exercises: next };
                            });
                          }}
                          className="h-8 px-1 rounded-lg text-[10.5px] font-mono-num text-slate-400 hover:text-cyan-300 hover:bg-white/5 truncate cursor-pointer disabled:cursor-default"
                          title={prev ? 'Tap to copy previous set' : 'No previous log'}
                        >
                          {prev ? `${prev.weightKg}×${prev.reps}` : '—'}
                        </button>

                        <input
                          type="number"
                          step="0.5"
                          value={st.weightKg}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 0;
                            setActiveWorkout((curr) => {
                              if (!curr) return curr;
                              const next = [...curr.exercises];
                              const sets = [...next[exIdx].sets];
                              sets[setIdx] = { ...sets[setIdx], weightKg: val };
                              next[exIdx] = { ...next[exIdx], sets };
                              return { ...curr, exercises: next };
                            });
                          }}
                          aria-label={`${ex.exerciseName} set ${setIdx + 1} kg`}
                          className="h-8 w-full px-1.5 text-center rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num font-bold text-white"
                        />

                        <input
                          type="number"
                          value={st.reps}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10) || 0;
                            setActiveWorkout((curr) => {
                              if (!curr) return curr;
                              const next = [...curr.exercises];
                              const sets = [...next[exIdx].sets];
                              sets[setIdx] = { ...sets[setIdx], reps: val };
                              next[exIdx] = { ...next[exIdx], sets };
                              return { ...curr, exercises: next };
                            });
                          }}
                          aria-label={`${ex.exerciseName} set ${setIdx + 1} reps`}
                          className="h-8 w-full px-1.5 text-center rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num font-bold text-white"
                        />

                        <button
                          type="button"
                          onClick={() => {
                            const willDone = !st.done;
                            setActiveWorkout((curr) => {
                              if (!curr) return curr;
                              const next = [...curr.exercises];
                              const sets = [...next[exIdx].sets];
                              sets[setIdx] = { ...sets[setIdx], done: willDone };
                              next[exIdx] = { ...next[exIdx], sets };
                              return { ...curr, exercises: next };
                            });
                            if (willDone) setRestSeconds(defaultRest);
                          }}
                          aria-label={`Mark set ${setIdx + 1} ${st.done ? 'incomplete' : 'done'}`}
                          className={`h-8 w-full rounded-lg flex items-center justify-center transition cursor-pointer ${
                            st.done
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-white/8 text-slate-400 hover:bg-emerald-500/25'
                          }`}
                        >
                          <Check className="w-4 h-4 stroke-[2.5]" />
                        </button>
                      </div>

                      {isMenuOpen && (
                        <div className="flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-xl bg-orbit-bg border border-white/10">
                          <div className="flex items-center gap-1">
                            {(['W', 'N', 'D', 'F'] as SetType[]).map((t) => (
                              <button
                                key={t}
                                type="button"
                                onClick={() => {
                                  setActiveWorkout((curr) => {
                                    if (!curr) return curr;
                                    const next = [...curr.exercises];
                                    const sets = [...next[exIdx].sets];
                                    sets[setIdx] = { ...sets[setIdx], type: t };
                                    next[exIdx] = { ...next[exIdx], sets };
                                    return { ...curr, exercises: next };
                                  });
                                  setOpenMenuKey(null);
                                  showSetLegend(t);
                                }}
                                className={`px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer ${
                                  setType === t
                                    ? SET_TYPE_META[t].badgeCls
                                    : 'border-white/10 text-slate-400'
                                }`}
                              >
                                {t} · {SET_TYPE_META[t].label}
                              </button>
                            ))}
                          </div>
                          {ex.sets.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveWorkout((curr) => {
                                  if (!curr) return curr;
                                  const next = [...curr.exercises];
                                  next[exIdx] = {
                                    ...next[exIdx],
                                    sets: next[exIdx].sets.filter((_, idx) => idx !== setIdx),
                                  };
                                  return { ...curr, exercises: next };
                                });
                                setOpenMenuKey(null);
                              }}
                              aria-label="Delete set"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  setActiveWorkout((curr) => {
                    if (!curr) return curr;
                    const next = [...curr.exercises];
                    const last = next[exIdx].sets[next[exIdx].sets.length - 1] || {
                      reps: 10,
                      weightKg: 0,
                      done: false,
                      type: 'N' as SetType,
                    };
                    next[exIdx] = {
                      ...next[exIdx],
                      sets: [...next[exIdx].sets, { ...last, done: false, type: 'N' }],
                    };
                    return { ...curr, exercises: next };
                  });
                }}
                className="w-full py-1.5 rounded-xl bg-orbit-bg hover:bg-white/6 border border-white/8 text-[11px] font-semibold text-emerald-400 inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Set
              </button>
            </div>
          );
        })}
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <button
          type="button"
          onClick={() => setSheet({ kind: 'picker', mode: 'add_to_live' })}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-orbit-card border border-white/10 text-xs font-semibold text-cyan-300 cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" /> Add Exercise
        </button>
        <input
          type="text"
          placeholder="Session notes (energy, form cues...)"
          value={activeWorkout.notes}
          onChange={(e) => setActiveWorkout({ ...activeWorkout, notes: e.target.value })}
          className="flex-1 px-3 py-2.5 rounded-xl bg-orbit-card border border-white/10 text-xs text-white placeholder:text-slate-500"
        />
      </div>
    </div>
  );
};
