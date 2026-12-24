import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Calculator,
  Calendar,
  Camera,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Info,
  Pencil,
  Play,
  Plus,
  RotateCcw,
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
import { estimateWorkoutMinutes, formatGymShortDate } from './habitsMeta';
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
    handleDuplicatePlan,
    handleImportPresetPlan,
    handleLogBodyWeight,
    handleMoveExerciseInPlan,
    handleOpenCalendar,
    handleOverrideDaySplit,
    handleRemoveExerciseFromPlan,
    handleResetDayOverride,
    handleSaveEditedWeight,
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

  const [dayExpanded, setDayExpanded] = useState(true);
  const [expandedSplitId, setExpandedSplitId] = useState<string | null>(null);

  if (!db || tab !== 'gym') return null;

  const displayedPlan = activeDayPlan;
  const estMin = displayedPlan ? estimateWorkoutMinutes(displayedPlan.exercises) : 0;
  const muscleSummary = displayedPlan
    ? Array.from(new Set(displayedPlan.exercises.map((e) => e.muscleGroup))).slice(0, 4)
    : [];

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
            className="orbit-tap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orbit-card border border-white/10 text-xs font-semibold text-slate-200 hover:border-emerald-500/40 hover:text-emerald-400 cursor-pointer"
          >
            <Search className="w-3.5 h-3.5 text-emerald-400" />
            <span>Search</span>
          </button>
          <button
            type="button"
            onClick={() => setSheet({ kind: 'plate', initialKg: 60 })}
            title="Barbell plate calculator"
            aria-label="Barbell plate calculator"
            className="orbit-tap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orbit-card border border-white/10 text-xs font-semibold text-slate-200 hover:border-emerald-500/40 hover:text-emerald-400 cursor-pointer"
          >
            <Calculator className="w-3.5 h-3.5 text-emerald-400" />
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
          {/* Left 8 cols: Day Strip + Expandable Day Routine + Recent Sessions */}
          <div className="lg:col-span-8 space-y-4 min-w-0">
            {/* 7-Day Interactive Weekly Plan Strip */}
            <div className="rounded-2xl bg-orbit-card border border-white/10 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-white">Weekly routine</h3>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleOpenCalendar}
                    title="Open Life Desk Calendar"
                    aria-label="Open Life Desk Calendar"
                    className="orbit-tap inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs font-semibold text-emerald-400 hover:border-emerald-500/40 cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Calendar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSheet({ kind: 'schedule' })}
                    className="orbit-tap inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs font-semibold text-slate-200 hover:border-emerald-500/40 cursor-pointer"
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
                        setDayExpanded(true);
                        if (plan) setSelectedPlanId(plan.id);
                      }}
                      className={`orbit-tap py-2 px-0.5 rounded-xl border flex flex-col items-center gap-0.5 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-400'
                          : isToday
                          ? 'bg-orbit-bg border-emerald-500/30 text-white'
                          : 'bg-orbit-bg border-white/8 text-slate-400 hover:text-white'
                      }`}
                    >
                      <span className="text-[11px] font-semibold">{day}</span>
                      <span className="text-[10.5px] truncate max-w-full px-0.5 opacity-85">
                        {getShortSplitName(plan)}
                      </span>
                      <span
                        className={`w-1.5 h-1.5 rounded-full mt-0.5 ${
                          plan ? (isSelected ? 'bg-emerald-400' : 'bg-emerald-500/50') : 'bg-slate-500/45'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Hero Selected Day Routine Card (Dynamic Day Load + Expand/Collapse + Edit Exercise) */}
            <div
              key={`${selectedDow}_${activeDaySplitId}`}
              className="orbit-view-enter rounded-2xl bg-orbit-card border border-white/10 p-4 space-y-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/8">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-emerald-400">
                      {selectedDow === todayDow ? `Today · ${selectedDow}` : selectedDow}
                    </span>
                    <span className="text-slate-400 tabular-nums">
                      {formatGymShortDate(selectedDayDateKey)}
                    </span>
                    {isDayOverridden && (
                      <button
                        type="button"
                        onClick={() => void handleResetDayOverride()}
                        title="Reset to weekly routine"
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-400 text-[11px] font-semibold cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" /> Reset
                      </button>
                    )}
                  </div>
                  <select
                    value={activeDaySplitId}
                    onChange={(e) => void handleOverrideDaySplit(e.target.value)}
                    aria-label="Select workout split for this day"
                    className="media-select max-w-full bg-transparent text-sm font-bold text-white border-b border-white/15 pb-0.5 focus:outline-none focus:border-emerald-500 cursor-pointer"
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
                        onClick={() => setDayExpanded((v) => !v)}
                        aria-expanded={dayExpanded}
                        aria-label={dayExpanded ? 'Collapse routine exercises' : 'Expand routine exercises'}
                        className="orbit-tap inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-semibold text-slate-200 hover:border-emerald-500/40 cursor-pointer"
                      >
                        {dayExpanded ? (
                          <ChevronDown className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5" />
                        )}
                        <span className="hidden sm:inline">{dayExpanded ? 'Hide' : 'Exercises'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSheet({ kind: 'split_exercises', planId: displayedPlan.id })}
                        title="Edit day exercises"
                        aria-label="Edit day exercises"
                        className="orbit-tap p-2 rounded-xl bg-orbit-bg border border-white/10 text-slate-300 hover:text-emerald-400 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setSheet({ kind: 'split_share', planId: displayedPlan.id })}
                        title="Share split"
                        aria-label="Share split"
                        className="orbit-tap p-2 rounded-xl bg-orbit-bg border border-white/10 text-slate-300 hover:text-emerald-400 cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeletePlan(displayedPlan.id)}
                        title="Delete split"
                        aria-label="Delete split"
                        className="orbit-tap p-2 rounded-xl bg-orbit-bg border border-white/10 text-slate-400 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {!displayedPlan ? (
                <div className="py-8 text-center space-y-2.5">
                  <div className="text-sm font-bold text-white">Rest &amp; Recovery Day</div>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
                    Let muscles rebuild today, log a light run, or use the dropdown above to assign any workout split to {selectedDow}.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab('running')}
                    className="orbit-tap inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 text-xs font-semibold cursor-pointer"
                  >
                    Open Running Log
                  </button>
                </div>
              ) : (
                <>
                  {/* Compact Routine Summary Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-white tabular-nums">
                        {displayedPlan.exercises.length} exercises
                      </span>
                      <span>·</span>
                      <span className="tabular-nums">~{estMin} min</span>
                      {muscleSummary.length > 0 && (
                        <>
                          <span className="hidden sm:inline">·</span>
                          <span className="hidden sm:inline text-slate-400">
                            {muscleSummary.join(', ')}
                          </span>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setSheet({ kind: 'split_editor', editingId: displayedPlan.id })}
                      className="text-xs font-semibold text-emerald-400 hover:underline cursor-pointer"
                    >
                      Rename split
                    </button>
                  </div>

                  {dayExpanded && (
                    <div className="space-y-2 orbit-enter-card">
                      {displayedPlan.exercises.length === 0 ? (
                        <p className="text-xs text-slate-400 text-center py-6">
                          No exercises in this split yet. Tap &ldquo;Add Exercise&rdquo; to pick from the library or add your own.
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
                              className="p-2.5 rounded-xl bg-orbit-bg border border-white/8 flex items-center justify-between gap-2"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <ExerciseVisual
                                  catalogId={cat?.id || ex.catalogId}
                                  name={ex.name}
                                  size={42}
                                  showPhoto
                                />
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-white truncate">{ex.name}</div>
                                  <div className="text-xs text-slate-400 tabular-nums truncate">
                                    {ex.muscleGroup} · {ex.targetSets}×{ex.targetReps} · {ex.restSec}s
                                  </div>
                                  {lastBest && (
                                    <div className="text-[11px] tabular-nums text-emerald-400 truncate">
                                      Last: {lastBest}
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => void handleMoveExerciseInPlan(displayedPlan.id, idx, -1)}
                                  title="Move up"
                                  aria-label={`Move ${ex.name} up`}
                                  className="hidden sm:inline-flex p-1.5 rounded-lg text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === displayedPlan.exercises.length - 1}
                                  onClick={() => void handleMoveExerciseInPlan(displayedPlan.id, idx, 1)}
                                  title="Move down"
                                  aria-label={`Move ${ex.name} down`}
                                  className="hidden sm:inline-flex p-1.5 rounded-lg text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSheet({
                                      kind: 'exercise_edit',
                                      planId: displayedPlan.id,
                                      exerciseId: ex.id,
                                    })
                                  }
                                  title="Edit sets, reps & rest"
                                  aria-label={`Edit ${ex.name}`}
                                  className="p-1.5 rounded-lg text-slate-300 hover:text-emerald-400 hover:bg-emerald-500/12 cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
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
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-white/6 cursor-pointer"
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
                                    className="hidden sm:inline-flex p-1.5 rounded-lg text-emerald-400 hover:bg-emerald-500/15"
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
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-white/6 cursor-pointer"
                                >
                                  <ArrowLeftRight className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleRemoveExerciseFromPlan(displayedPlan.id, ex.id)}
                                  title="Remove exercise"
                                  aria-label={`Remove ${ex.name}`}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => startWorkoutFromPlan(displayedPlan)}
                      className="orbit-tap flex-1 min-w-[160px] min-h-[42px] inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" /> Start Workout
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPlanId(displayedPlan.id);
                        setSheet({ kind: 'picker', mode: 'add_to_plan' });
                      }}
                      className="orbit-tap min-h-[42px] inline-flex items-center justify-center gap-1 py-2.5 px-3.5 rounded-xl bg-orbit-bg border border-white/10 hover:border-emerald-500/40 text-xs font-semibold text-white cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-emerald-400" /> Add Exercise
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Recent Sessions Horizontal Snap Carousel */}
            <div className="rounded-2xl bg-orbit-card border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-white">
                  Recent sessions <span className="text-slate-400 tabular-nums">({db.workoutSessions.length})</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setSheet({ kind: 'photo_reel' })}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 hover:underline cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" /> Photo Reel
                </button>
              </div>
              {db.workoutSessions.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">
                  Start a workout or snap a progress photo to start building your timeline.
                </p>
              ) : (
                <div className="flex gap-2.5 overflow-x-auto pb-1.5 orbit-gym-snap">
                  {db.workoutSessions.slice(0, 12).map((s) => (
                    <div
                      key={s.id}
                      className="w-56 shrink-0 rounded-xl bg-orbit-bg border border-white/10 overflow-hidden flex flex-col"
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
                            <span className="text-xs font-semibold text-white truncate">{s.planName}</span>
                            <button
                              type="button"
                              onClick={() => void handleDeleteWorkoutSession(s.id)}
                              title="Delete session"
                              aria-label="Delete session"
                              className="p-0.5 text-slate-400 hover:text-rose-400 cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                          <div className="text-xs tabular-nums text-slate-400">
                            {formatGymShortDate(s.date)} · {s.durationMin}m
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs tabular-nums font-bold text-emerald-400">
                            {s.totalVolumeKg.toLocaleString()} kg
                          </span>
                          {s.overloadPct !== undefined && (
                            <span
                              className={`text-[11px] tabular-nums font-semibold px-1.5 py-0.5 rounded ${
                                s.overloadPct >= 0
                                  ? 'bg-emerald-500/15 text-emerald-400'
                                  : 'bg-amber-500/15 text-amber-400'
                              }`}
                            >
                              {s.overloadPct >= 0 ? '+' : ''}
                              {s.overloadPct}%
                            </span>
                          )}
                        </div>
                        {s.prHighlights?.[0] && (
                          <div className="text-xs text-amber-400 truncate">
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

          {/* Right 4 cols: Body Weight + Top PRs + Expandable All Splits & Presets */}
          <div className="lg:col-span-4 space-y-4 min-w-0">
            {/* Body Weight Card — Fixed Typography & Light Mode Contrast */}
            <div className="rounded-2xl bg-orbit-card border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-white inline-flex items-center gap-1.5">
                  <Scale className="w-3.5 h-3.5 text-emerald-400" />
                  Body weight
                </h3>
                {latestWeight && (
                  <span className="text-sm font-bold tabular-nums text-white">
                    {latestWeight.weightKg} kg
                    {weightDelta !== null && (
                      <span
                        className={`ml-1.5 text-xs font-semibold ${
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
                <div className="text-xs text-slate-300 flex items-center justify-between px-3 py-2 rounded-xl bg-orbit-bg border border-white/8">
                  <span className="tabular-nums">
                    BMI <strong className="text-white font-semibold">{bodyAnalytics.bmi}</strong> ·{' '}
                    {bodyAnalytics.bmiCategory}
                  </span>
                  {bodyAnalytics.kgToGoal !== null && (
                    <span className="tabular-nums font-semibold text-emerald-400">
                      {bodyAnalytics.kgToGoal > 0 ? `${bodyAnalytics.kgToGoal} kg left` : 'At goal'}
                    </span>
                  )}
                </div>
              )}

              <form onSubmit={(e) => void handleLogBodyWeight(e)} className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={weightDate}
                    onChange={(e) => setWeightDate(e.target.value)}
                    aria-label="Weight date"
                    className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs tabular-nums text-white"
                  />
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    placeholder="kg"
                    value={weightInput}
                    onChange={(e) => setWeightInput(e.target.value)}
                    className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs tabular-nums text-white placeholder:text-slate-400"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Note (optional)"
                  value={weightNote}
                  onChange={(e) => setWeightNote(e.target.value)}
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white placeholder:text-slate-400"
                />
                <button
                  type="submit"
                  disabled={!weightInput}
                  className="orbit-tap w-full min-h-[40px] py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-500/20 disabled:text-slate-400 disabled:cursor-not-allowed text-xs font-bold text-slate-950 cursor-pointer transition-colors"
                >
                  Log Weight
                </button>
              </form>

              {db.bodyWeights.length > 0 && (
                <div className="space-y-1.5 pt-2.5 border-t border-white/8 max-h-44 overflow-y-auto">
                  {db.bodyWeights.slice(0, 10).map((bw) => (
                    <div key={bw.id} className="flex items-center justify-between gap-2 text-xs py-0.5">
                      {editingWeightId === bw.id ? (
                        <div className="flex items-center gap-1.5 w-full">
                          <input
                            type="date"
                            value={editWeightDate}
                            onChange={(e) => setEditWeightDate(e.target.value)}
                            className="px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-xs tabular-nums text-white min-w-0 flex-1"
                          />
                          <input
                            type="number"
                            inputMode="decimal"
                            step="0.1"
                            value={editWeightVal}
                            onChange={(e) => setEditWeightVal(e.target.value)}
                            className="px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-xs tabular-nums text-white w-16"
                          />
                          <button
                            type="button"
                            onClick={() => void handleSaveEditedWeight(bw.id)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs cursor-pointer"
                          >
                            Save
                          </button>
                        </div>
                      ) : (
                        <>
                          <span className="tabular-nums text-slate-400">{formatGymShortDate(bw.date)}</span>
                          <div className="flex items-center gap-1.5">
                            <span className="tabular-nums font-semibold text-white">{bw.weightKg} kg</span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingWeightId(bw.id);
                                setEditWeightVal(String(bw.weightKg));
                                setEditWeightDate(bw.date);
                              }}
                              aria-label="Edit weight entry"
                              className="p-1 text-slate-400 hover:text-emerald-400 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteWeight(bw.id)}
                              aria-label="Delete weight entry"
                              className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Top PRs */}
            <div className="rounded-2xl bg-orbit-card border border-white/10 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-white inline-flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5 text-amber-400" />
                  Top PRs
                </h3>
                <button
                  type="button"
                  onClick={() => setTab('analytics')}
                  className="text-xs font-semibold text-emerald-400 hover:underline cursor-pointer"
                >
                  Analytics ↗
                </button>
              </div>
              {exercisePRs.length === 0 ? (
                <p className="text-xs text-slate-400">Finish a weighted session to track PRs &amp; est. 1RM.</p>
              ) : (
                <div className="space-y-1.5">
                  {exercisePRs.slice(0, 5).map((pr) => (
                    <div
                      key={pr.name}
                      className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/8 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="text-slate-200 truncate">{pr.name}</span>
                      <span className="tabular-nums font-bold text-amber-400 shrink-0">
                        {pr.weightKg}×{pr.reps}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Expandable All Splits & Community Presets */}
            <div className="rounded-2xl bg-orbit-card border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-white">
                  All splits <span className="text-slate-400 tabular-nums">({db.workoutPlans.length})</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setSheet({ kind: 'split_editor' })}
                  className="text-xs font-semibold text-emerald-400 hover:underline cursor-pointer"
                >
                  + New / Import
                </button>
              </div>
              <div className="space-y-2">
                {db.workoutPlans.map((p) => {
                  const isOpen = expandedSplitId === p.id;
                  return (
                    <div
                      key={p.id}
                      className="rounded-xl bg-orbit-bg border border-white/10 overflow-hidden"
                    >
                      <div className="px-2.5 py-2 flex items-center justify-between gap-1.5">
                        <button
                          type="button"
                          onClick={() => setExpandedSplitId(isOpen ? null : p.id)}
                          aria-expanded={isOpen}
                          className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          {isOpen ? (
                            <ChevronDown className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">{p.name}</div>
                            <div className="text-[11px] text-slate-400 tabular-nums">
                              {p.dayLabel} · {p.exercises.length} ex
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSheet({ kind: 'split_share', planId: p.id })}
                          aria-label={`Share ${p.name}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-400 cursor-pointer shrink-0"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {isOpen && (
                        <div className="px-3 pb-3 pt-2 border-t border-white/8 space-y-2 orbit-enter-card">
                          {p.exercises.length === 0 ? (
                            <p className="text-xs text-slate-400">No exercises added yet.</p>
                          ) : (
                            <ul className="space-y-1 text-xs">
                              {p.exercises.map((ex, i) => (
                                <li key={ex.id} className="flex items-center justify-between gap-2">
                                  <span className="text-slate-200 truncate">
                                    <span className="text-slate-400 tabular-nums mr-1">{i + 1}.</span>
                                    {ex.name}
                                  </span>
                                  <span className="text-slate-400 tabular-nums shrink-0">
                                    {ex.targetSets}×{ex.targetReps}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedPlanId(p.id);
                                void handleOverrideDaySplit(p.id);
                              }}
                              className="orbit-tap flex-1 py-1.5 px-2.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                            >
                              Load for {selectedDow}
                            </button>
                            <button
                              type="button"
                              onClick={() => setSheet({ kind: 'split_exercises', planId: p.id })}
                              className="orbit-tap py-1.5 px-2.5 rounded-lg bg-orbit-card border border-white/10 text-slate-200 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDuplicatePlan(p.id)}
                              title="Duplicate split"
                              aria-label={`Duplicate ${p.name}`}
                              className="orbit-tap p-1.5 rounded-lg bg-orbit-card border border-white/10 text-slate-400 hover:text-white cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="pt-2.5 border-t border-white/8 space-y-2">
                <h4 className="text-xs font-semibold text-slate-300">Community presets</h4>
                {COMMUNITY_SPLIT_PRESETS.map((pr) => (
                  <div
                    key={pr.id}
                    className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/8 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">{pr.title}</div>
                      <div className="text-[11px] text-slate-400">by {pr.author}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleImportPresetPlan(pr.plan)}
                      title="Import preset split"
                      aria-label={`Import ${pr.title}`}
                      className="orbit-tap p-1.5 rounded-lg bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 cursor-pointer shrink-0"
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
