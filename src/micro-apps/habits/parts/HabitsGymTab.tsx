import React from 'react';
import {
  ArrowLeftRight,
  Calculator,
  Calendar,
  Camera,
  Download,
  ExternalLink,
  Info,
  Pencil,
  Play,
  Plus,
  Scale,
  Search,
  Share2,
  Trash2,
  Trophy,
} from 'lucide-react';
import { COMMUNITY_SPLIT_PRESETS } from '../exerciseCatalog';
import { WEEKDAYS_MON_FIRST, getShortSplitName } from '../fitnessAnalytics';
import { ExerciseVisual } from './ExerciseVisual';
import { GymLiveWorkout } from './GymLiveWorkout';
import type { HabitsAppController } from './useHabitsApp';

export const HabitsGymTab: React.FC<{ ctx: HabitsAppController }> = ({ ctx }) => {
  const {
    activeDayPlan,
    activeDaySplitId,
    activeWorkout,
    bodyAnalytics,
    db,
    editWeightDate,
    editWeightVal,
    editingWeightId,
    exercisePRs,
    getExerciseRefUrl,
    handleDeletePlan,
    handleDeleteWeight,
    handleDeleteWorkoutSession,
    handleImportPresetPlan,
    handleLogBodyWeight,
    handleOverrideDaySplit,
    handleRemoveExerciseFromPlan,
    handleSaveEditedWeight,
    handleSyncAllSplitsToCalendar,
    isDayOverridden,
    lastExerciseMap,
    latestWeight,
    resolveCatalogFor,
    selectedDayDateKey,
    selectedDow,
    setEditWeightDate,
    setEditWeightVal,
    setEditingWeightId,
    setSelectedDow,
    setSelectedPlanId,
    setSheet,
    setTab,
    setWeightDate,
    setWeightInput,
    setWeightNote,
    startWorkoutFromPlan,
    tab,
    todayDow,
    weeklySchedule,
    weightDate,
    weightDelta,
    weightInput,
    weightNote,
  } = ctx;

  if (!db || tab !== 'gym') return null;

  // Keep selectedPlanId aligned with active day plan when user picks a day
  const displayedPlan = activeDayPlan;

  return (
    <div className="space-y-4">
      {/* Gym Tools Bar (Search, Plate Calculator, Photo Log) */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs font-semibold text-slate-400">Gym Tools</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSheet({ kind: 'picker', mode: 'browse' })}
            title="Search exercises"
            aria-label="Search exercises"
            className="orbit-tap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orbit-card border border-white/10 text-xs font-semibold text-slate-200 hover:border-cyan-500/40 hover:text-cyan-400 cursor-pointer"
          >
            <Search className="w-3.5 h-3.5 text-cyan-400" />
            <span>Search</span>
          </button>
          <button
            type="button"
            onClick={() => setSheet({ kind: 'plate', initialKg: 60 })}
            title="Barbell plate calculator"
            aria-label="Barbell plate calculator"
            className="orbit-tap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orbit-card border border-white/10 text-xs font-semibold text-slate-200 hover:border-indigo-500/40 hover:text-indigo-400 cursor-pointer"
          >
            <Calculator className="w-3.5 h-3.5 text-indigo-400" />
            <span>Plates</span>
          </button>
          <button
            type="button"
            onClick={() => setSheet({ kind: 'photo_log', defaultDate: selectedDayDateKey })}
            title="Quick workout photo log"
            aria-label="Quick workout photo log"
            className="orbit-tap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orbit-card border border-white/10 text-xs font-semibold text-slate-200 hover:border-emerald-500/40 hover:text-emerald-400 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5 text-emerald-400" />
            <span>Photo</span>
          </button>
        </div>
      </div>

      {activeWorkout ? (
        <GymLiveWorkout ctx={ctx} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left 8 cols: Today-First Strip + Hero Scheduled Split + Sessions Carousel */}
          <div className="lg:col-span-8 space-y-4 min-w-0">
            {/* 7-Day Interactive Weekly Plan Strip */}
            <div className="rounded-2xl bg-orbit-card border border-white/8 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                  Weekly Routine
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleSyncAllSplitsToCalendar()}
                    title="Sync splits to Calendar"
                    aria-label="Sync splits to Calendar"
                    className="p-1.5 rounded-lg bg-orbit-bg border border-white/8 text-indigo-300 hover:bg-indigo-500/15 cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSheet({ kind: 'schedule' })}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orbit-bg border border-white/8 text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" /> Edit Days
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                {WEEKDAYS_MON_FIRST.map((day) => {
                  const splitId = weeklySchedule?.[day] || 'rest';
                  const plan = splitId === 'rest' ? undefined : db.workoutPlans.find((p) => p.id === splitId);
                  const isToday = day === todayDow;
                  const isSelected = day === selectedDow;
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => {
                        setSelectedDow(day);
                        if (plan) setSelectedPlanId(plan.id);
                      }}
                      className={`py-2 px-0.5 rounded-xl border flex flex-col items-center gap-0.5 transition cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                          : isToday
                          ? 'bg-indigo-500/10 border-indigo-500/35 text-white'
                          : 'bg-orbit-bg border-white/6 text-slate-400 hover:text-white'
                      }`}
                    >
                      <span className="text-[10px] font-bold">{day}</span>
                      <span className="text-[9px] truncate max-w-full px-0.5 opacity-85">
                        {getShortSplitName(plan)}
                      </span>
                      <span
                        className={`w-1.5 h-1.5 rounded-full mt-0.5 ${
                          plan ? (isSelected ? 'bg-emerald-400' : 'bg-emerald-500/50') : 'bg-slate-600/50'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Hero Today / Selected Day Split Card */}
            <div className="rounded-2xl bg-orbit-card border border-white/8 p-3.5 sm:p-4 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/6">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                    <span>{selectedDow === todayDow ? `Today · ${selectedDow}` : selectedDow}</span>
                    {isDayOverridden && (
                      <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 text-[9px]">
                        Swapped
                      </span>
                    )}
                  </div>
                  <select
                    value={activeDaySplitId}
                    onChange={(e) => void handleOverrideDaySplit(e.target.value)}
                    aria-label="Select workout split for this day"
                    className="mt-1 max-w-full bg-transparent text-sm font-bold text-white border-b border-white/15 pb-0.5 focus:outline-none focus:border-emerald-400 cursor-pointer"
                  >
                    {db.workoutPlans.map((p) => (
                      <option key={p.id} value={p.id} className="bg-orbit-card text-white">
                        {p.name}
                      </option>
                    ))}
                    <option value="rest" className="bg-orbit-card text-white">
                      Rest / Active Recovery
                    </option>
                  </select>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {displayedPlan && (
                    <>
                      <button
                        type="button"
                        onClick={() => setSheet({ kind: 'split_editor', editingId: displayedPlan.id })}
                        title="Edit split"
                        aria-label="Edit split"
                        className="p-2 rounded-xl bg-orbit-bg border border-white/8 text-slate-300 hover:text-white cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setSheet({ kind: 'split_share', planId: displayedPlan.id })}
                        title="Share split"
                        aria-label="Share split"
                        className="p-2 rounded-xl bg-orbit-bg border border-white/8 text-cyan-300 hover:bg-cyan-500/15 cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeletePlan(displayedPlan.id)}
                        title="Delete split"
                        aria-label="Delete split"
                        className="p-2 rounded-xl bg-orbit-bg border border-white/8 text-slate-400 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setSheet({ kind: 'photo_log', defaultDate: selectedDayDateKey })}
                    title="Snap photo log"
                    aria-label="Snap photo log"
                    className="p-2 rounded-xl bg-orbit-bg border border-white/8 text-emerald-300 hover:bg-emerald-500/15 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {!displayedPlan ? (
                <div className="py-8 text-center space-y-2">
                  <div className="text-sm font-bold text-white">Rest & Recovery Day</div>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    Let muscles rebuild today, log a light run, or use the dropdown above to swap in any workout split.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab('running')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs font-bold cursor-pointer"
                  >
                    Open Running Log
                  </button>
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    {displayedPlan.exercises.length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-6">
                        No exercises in this split yet. Tap "+ Add Exercise" to pick from the library or add your own.
                      </p>
                    ) : (
                      displayedPlan.exercises.map((ex, idx) => {
                        const cat = resolveCatalogFor(ex.name, ex.catalogId);
                        const refKey = cat?.id || ex.name.toLowerCase();
                        const refUrl = getExerciseRefUrl(refKey, ex.refUrl);
                        const lastBest = lastExerciseMap.get(ex.name);
                        return (
                          <div
                            key={ex.id}
                            className="p-2.5 rounded-xl bg-orbit-bg border border-white/6 flex items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <ExerciseVisual
                                catalogId={cat?.id || ex.catalogId}
                                name={ex.name}
                                size={42}
                                showPhoto
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white truncate">{ex.name}</div>
                                <div className="text-[10.5px] text-slate-400 truncate">
                                  {ex.muscleGroup} ·{' '}
                                  <span className="font-mono-num">
                                    {ex.targetSets}×{ex.targetReps}
                                  </span>
                                </div>
                                {lastBest && (
                                  <div className="text-[10px] font-mono-num text-indigo-300 truncate">
                                    Last: {lastBest}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setSheet({
                                    kind: 'guide',
                                    catalogId: cat?.id || ex.catalogId,
                                    exerciseName: ex.name,
                                    refKey,
                                  })
                                }
                                title="Exercise form guide"
                                aria-label={`Guide for ${ex.name}`}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-300 hover:bg-white/6 cursor-pointer"
                              >
                                <Info className="w-3.5 h-3.5" />
                              </button>
                              {refUrl && (
                                <a
                                  href={refUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Watch form video"
                                  aria-label={`Watch form video for ${ex.name}`}
                                  className="p-1.5 rounded-lg text-cyan-400 hover:bg-cyan-500/15"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedPlanId(displayedPlan.id);
                                  setSheet({ kind: 'picker', mode: 'swap_plan', targetIdx: idx });
                                }}
                                title="Swap exercise"
                                aria-label={`Swap ${ex.name}`}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-300 hover:bg-white/6 cursor-pointer"
                              >
                                <ArrowLeftRight className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleRemoveExerciseFromPlan(displayedPlan.id, ex.id)}
                                title="Remove exercise"
                                aria-label={`Remove ${ex.name}`}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => startWorkoutFromPlan(displayedPlan)}
                      className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" /> Start Workout
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPlanId(displayedPlan.id);
                        setSheet({ kind: 'picker', mode: 'add_to_plan' });
                      }}
                      className="inline-flex items-center justify-center gap-1 py-2.5 px-3.5 rounded-xl bg-orbit-bg border border-white/10 hover:border-emerald-500/40 text-xs font-semibold text-white cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Exercise
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Recent Sessions Horizontal Snap Carousel */}
            <div className="rounded-2xl bg-orbit-card border border-white/8 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Recent Sessions ({db.workoutSessions.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setSheet({ kind: 'photo_reel' })}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-400 hover:underline cursor-pointer"
                >
                  <Camera className="w-3 h-3" /> Photo Reel
                </button>
              </div>
              {db.workoutSessions.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">
                  Start a workout or snap a progress photo to start building your timeline.
                </p>
              ) : (
                <div className="flex gap-2.5 overflow-x-auto pb-1.5 orbit-gym-snap">
                  {db.workoutSessions.slice(0, 12).map((s) => (
                    <div
                      key={s.id}
                      className="w-56 shrink-0 rounded-xl bg-orbit-bg border border-white/8 overflow-hidden flex flex-col"
                    >
                      {s.photoDataUrl && (
                        <div className="h-24 overflow-hidden">
                          <img
                            src={s.photoDataUrl}
                            alt={s.photoLabel || s.planName}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                      <div className="p-2.5 flex-1 flex flex-col justify-between gap-1.5">
                        <div>
                          <div className="flex items-start justify-between gap-1">
                            <span className="text-xs font-bold text-white truncate">{s.planName}</span>
                            <button
                              type="button"
                              onClick={() => void handleDeleteWorkoutSession(s.id)}
                              title="Delete session"
                              aria-label="Delete session"
                              className="p-0.5 text-slate-500 hover:text-rose-400 cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                          <div className="text-[10px] font-mono-num text-slate-400">
                            {s.date} · {s.durationMin}m
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-mono-num font-bold text-emerald-400">
                            {s.totalVolumeKg.toLocaleString()} kg
                          </span>
                          {s.overloadPct !== undefined && (
                            <span
                              className={`text-[10px] font-mono-num font-bold px-1.5 py-0.5 rounded ${
                                s.overloadPct >= 0
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : 'bg-amber-500/15 text-amber-300'
                              }`}
                            >
                              {s.overloadPct >= 0 ? '+' : ''}
                              {s.overloadPct}%
                            </span>
                          )}
                        </div>
                        {s.prHighlights?.[0] && (
                          <div className="text-[10px] text-amber-300 truncate">
                            {s.prHighlights[0]}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right 4 cols: Body Weight + Top PRs + All Splits & Presets */}
          <div className="lg:col-span-4 space-y-4 min-w-0">
            <div className="rounded-2xl bg-orbit-card border border-white/8 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300 inline-flex items-center gap-1.5">
                  <Scale className="w-3.5 h-3.5 text-indigo-400" /> Body Weight
                </span>
                {latestWeight && (
                  <span className="text-sm font-mono-num font-extrabold text-white">
                    {latestWeight.weightKg} kg
                    {weightDelta !== null && (
                      <span
                        className={`ml-1 text-[10px] ${
                          weightDelta <= 0 ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        ({weightDelta > 0 ? '+' : ''}
                        {weightDelta.toFixed(1)})
                      </span>
                    )}
                  </span>
                )}
              </div>

              {bodyAnalytics.bmi !== null && (
                <div className="text-[10.5px] text-slate-400 flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/6">
                  <span>
                    BMI <strong className="font-mono-num text-white">{bodyAnalytics.bmi}</strong> ·{' '}
                    {bodyAnalytics.bmiCategory}
                  </span>
                  {bodyAnalytics.kgToGoal !== null && (
                    <span className="font-mono-num text-cyan-400">
                      {bodyAnalytics.kgToGoal > 0 ? `${bodyAnalytics.kgToGoal} kg to goal` : 'At goal!'}
                    </span>
                  )}
                </div>
              )}

              <form onSubmit={(e) => void handleLogBodyWeight(e)} className="space-y-2">
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="date"
                    value={weightDate}
                    onChange={(e) => setWeightDate(e.target.value)}
                    className="px-2 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
                  />
                  <input
                    type="number"
                    step="0.1"
                    placeholder="kg"
                    value={weightInput}
                    onChange={(e) => setWeightInput(e.target.value)}
                    className="px-2 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Note (optional)"
                  value={weightNote}
                  onChange={(e) => setWeightNote(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                />
                <button
                  type="submit"
                  disabled={!weightInput}
                  className="w-full py-1.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 disabled:opacity-40 text-xs font-bold text-white cursor-pointer"
                >
                  Log Weight
                </button>
              </form>

              {db.bodyWeights.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-white/6 max-h-40 overflow-y-auto">
                  {db.bodyWeights.slice(0, 10).map((bw) => (
                    <div key={bw.id} className="flex items-center justify-between gap-2 text-[11px]">
                      {editingWeightId === bw.id ? (
                        <div className="flex items-center gap-1 w-full">
                          <input
                            type="date"
                            value={editWeightDate}
                            onChange={(e) => setEditWeightDate(e.target.value)}
                            className="px-1.5 py-0.5 rounded bg-orbit-bg border border-white/10 text-[10px] font-mono-num text-white w-24"
                          />
                          <input
                            type="number"
                            step="0.1"
                            value={editWeightVal}
                            onChange={(e) => setEditWeightVal(e.target.value)}
                            className="px-1.5 py-0.5 rounded bg-orbit-bg border border-white/10 text-[10px] font-mono-num text-white w-14"
                          />
                          <button
                            type="button"
                            onClick={() => void handleSaveEditedWeight(bw.id)}
                            className="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 font-bold text-[10px] cursor-pointer"
                          >
                            Save
                          </button>
                        </div>
                      ) : (
                        <>
                          <span className="font-mono-num text-slate-400">{bw.date}</span>
                          <div className="flex items-center gap-1">
                            <span className="font-mono-num font-bold text-white">{bw.weightKg} kg</span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingWeightId(bw.id);
                                setEditWeightVal(String(bw.weightKg));
                                setEditWeightDate(bw.date);
                              }}
                              aria-label="Edit weight entry"
                              className="p-1 text-slate-400 hover:text-indigo-300 cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteWeight(bw.id)}
                              aria-label="Delete weight entry"
                              className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-orbit-card border border-white/8 p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300 inline-flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5" /> Top PRs
                </span>
                <button
                  type="button"
                  onClick={() => setTab('analytics')}
                  className="text-[11px] font-semibold text-cyan-400 hover:underline cursor-pointer"
                >
                  Analytics ↗
                </button>
              </div>
              {exercisePRs.length === 0 ? (
                <p className="text-xs text-slate-500">Finish a weighted session to track PRs & est. 1RM.</p>
              ) : (
                <div className="space-y-1.5">
                  {exercisePRs.slice(0, 5).map((pr) => (
                    <div
                      key={pr.name}
                      className="p-2 rounded-xl bg-orbit-bg border border-white/6 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="text-slate-200 truncate">{pr.name}</span>
                      <span className="font-mono-num font-bold text-amber-300 shrink-0">
                        {pr.weightKg}×{pr.reps}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-orbit-card border border-white/8 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  All Splits ({db.workoutPlans.length})
                </span>
                <button
                  type="button"
                  onClick={() => setSheet({ kind: 'split_editor' })}
                  className="text-[11px] font-bold text-emerald-400 hover:underline cursor-pointer"
                >
                  + New / Import
                </button>
              </div>
              <div className="space-y-1.5">
                {db.workoutPlans.map((p) => (
                  <div
                    key={p.id}
                    className="px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/6 flex items-center justify-between gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPlanId(p.id);
                        void handleOverrideDaySplit(p.id);
                      }}
                      className="min-w-0 text-left cursor-pointer"
                    >
                      <div className="text-xs font-semibold text-white truncate">{p.name}</div>
                      <div className="text-[10px] text-slate-400">
                        {p.dayLabel} · {p.exercises.length} ex
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSheet({ kind: 'split_share', planId: p.id })}
                      aria-label={`Share ${p.name}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-300 cursor-pointer shrink-0"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-white/6 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                  Community Presets
                </div>
                {COMMUNITY_SPLIT_PRESETS.map((pr) => (
                  <div
                    key={pr.id}
                    className="px-2.5 py-2 rounded-xl bg-orbit-bg/70 border border-white/6 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-white truncate">{pr.title}</div>
                      <div className="text-[10px] text-slate-500">by {pr.author}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleImportPresetPlan(pr.plan)}
                      title="Import preset split"
                      aria-label={`Import ${pr.title}`}
                      className="p-1.5 rounded-lg bg-indigo-500/15 text-indigo-300 hover:bg-indigo-500/25 cursor-pointer shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
