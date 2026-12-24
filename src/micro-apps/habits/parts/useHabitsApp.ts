import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { orbitConfirm } from '../../../shell/ConfirmDialog';
import { arrayMove } from '../../../shell/dragReorder';
import type { MicroAppProps } from '../../../core/types';
import {
  CORE_EXERCISES,
  DEFAULT_EXERCISE_URLS,
  decodeSplitShareCode,
  fetchAndCacheFullExerciseCatalog,
  getCachedFullCatalog,
  matchCatalogExercise,
  toMuscleDisplayName,
} from '../exerciseCatalog';
import {
  computeBodyWeightAnalytics,
  computeExerciseRecords,
  computeFitnessScore,
  computeMuscleRecovery,
  computeSessionOverloadPct,
  computeWeeklyTrend,
  formatDayLabelFromSchedule,
  getEffectiveWeeklySchedule,
  getWeekdayShort,
} from '../fitnessAnalytics';
import {
  computeStreak,
  formatPace,
  loadHabitsDB,
  removeWorkoutPhotoFromCalendar,
  saveHabitsDB,
  saveWorkoutPhotoToCalendar,
  syncGymSplitToCalendar,
  toDateKey,
} from '../store';
import type {
  ActiveWorkoutDraft,
  BodyStatsGoals,
  BodyWeightEntry,
  CatalogExercise,
  DailyWellnessLog,
  FitnessPlanTargets,
  HabitItem,
  HabitsDatabase,
  PlannedExercise,
  RunLog,
  SetType,
  WeekdayShort,
  WorkoutExerciseLog,
  WorkoutPlan,
  WorkoutSession,
} from '../types';
import {
  HABIT_COLORS,
  openLifeDeskCalendar,
  type HabitsTab,
} from './habitsMeta';

export type HabitsSheetState =
  | null
  | { kind: 'guide'; catalogId?: string; exerciseName: string; refKey: string }
  | { kind: 'picker'; mode: 'add_to_plan' | 'swap_plan' | 'add_to_live' | 'swap_live' | 'browse'; targetIdx?: number; targetPlanId?: string }
  | { kind: 'plate'; initialKg?: number }
  | { kind: 'schedule' }
  | { kind: 'split_editor'; editingId?: string }
  | { kind: 'split_exercises'; planId: string }
  | { kind: 'exercise_edit'; planId: string; exerciseId: string }
  | { kind: 'split_share'; planId: string }
  | { kind: 'photo_log'; defaultDate?: string; attachToLive?: boolean }
  | { kind: 'photo_reel' }
  | { kind: 'body_weight' }
  | { kind: 'plan_architect' };

function draftKeyFor(profileId: string): string {
  return `orbit_live_workout_draft_${profileId}`;
}

export function useHabitsApp({ profile, onDataMutated, syncVersion, onNavigate }: MicroAppProps) {
  const [db, setDb] = useState<HabitsDatabase | null>(null);
  const dbRef = useRef<HabitsDatabase | null>(null);
  const persistChainRef = useRef<Promise<void>>(Promise.resolve());
  const [tab, setTab] = useState<HabitsTab>('dashboard');
  const [toast, setToast] = useState<string | null>(null);
  const [setLegend, setSetLegend] = useState<{ active?: SetType } | null>(null);
  const legendTimerRef = useRef<number | null>(null);

  // Weekly strip & sheet UI state
  const todayDow = useMemo(() => getWeekdayShort(new Date()), []);
  const todayKey = useMemo(() => toDateKey(new Date()), []);
  const [selectedDow, setSelectedDow] = useState<WeekdayShort>(todayDow);
  const [sheet, setSheet] = useState<HabitsSheetState>(null);

  // Exercise catalog (42 offline core + optional 897 live cache)
  const [catalog, setCatalog] = useState<CatalogExercise[]>(() => getCachedFullCatalog() || CORE_EXERCISES);
  const [catalogSyncing, setCatalogSyncing] = useState(false);

  // Habits form
  const [newHabitName, setNewHabitName] = useState('');
  const [newHabitColor, setNewHabitColor] = useState(HABIT_COLORS[0]);
  const [newHabitTarget, setNewHabitTarget] = useState(7);

  // Gym — Selected Split ID
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');

  // Gym — Live Active Workout Logger (draft cached locally so tab switches/reloads never lose sets!)
  const [activeWorkout, setActiveWorkout] = useState<ActiveWorkoutDraft | null>(() => {
    try {
      const raw = localStorage.getItem(draftKeyFor(profile.id));
      return raw ? (JSON.parse(raw) as ActiveWorkoutDraft) : null;
    } catch {
      return null;
    }
  });
  const [restSeconds, setRestSeconds] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);

  // Gym — Body Weight
  const [weightDate, setWeightDate] = useState(() => toDateKey(new Date()));
  const [weightInput, setWeightInput] = useState('');
  const [weightNote, setWeightNote] = useState('');
  const [editingWeightId, setEditingWeightId] = useState<string | null>(null);
  const [editWeightVal, setEditWeightVal] = useState('');
  const [editWeightDate, setEditWeightDate] = useState('');

  // Running form
  const [runDate, setRunDate] = useState(() => toDateKey(new Date()));
  const [runDist, setRunDist] = useState('');
  const [runDur, setRunDur] = useState('');
  const [runRoute, setRunRoute] = useState('');
  const [runEffort, setRunEffort] = useState<'easy' | 'moderate' | 'hard'>('moderate');
  const [runNotes, setRunNotes] = useState('');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  }, []);

  const showSetLegend = useCallback((active?: SetType) => {
    setSetLegend({ active });
    if (legendTimerRef.current !== null) window.clearTimeout(legendTimerRef.current);
    legendTimerRef.current = window.setTimeout(() => {
      setSetLegend(null);
      legendTimerRef.current = null;
    }, 4500);
  }, []);

  const hideSetLegend = useCallback(() => {
    if (legendTimerRef.current !== null) window.clearTimeout(legendTimerRef.current);
    legendTimerRef.current = null;
    setSetLegend(null);
  }, []);

  useEffect(() => {
    let active = true;
    loadHabitsDB(profile.id).then((loaded) => {
      if (!active) return;
      dbRef.current = loaded;
      setDb(loaded);
      if (loaded.workoutPlans.length > 0) {
        setSelectedPlanId((prev) => prev || loaded.workoutPlans[0].id);
      }
    });
    return () => {
      active = false;
    };
  }, [profile.id, syncVersion]);

  // Persist active workout draft locally
  useEffect(() => {
    try {
      if (activeWorkout) {
        localStorage.setItem(draftKeyFor(profile.id), JSON.stringify(activeWorkout));
      } else {
        localStorage.removeItem(draftKeyFor(profile.id));
      }
    } catch {
      // Ignore quota errors (e.g. large photo draft)
    }
  }, [activeWorkout, profile.id]);

  // Rest timer countdown
  useEffect(() => {
    if (restSeconds <= 0) return;
    const id = window.setInterval(() => {
      setRestSeconds((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [restSeconds]);

  // Active workout live stopwatch
  useEffect(() => {
    if (!activeWorkout) {
      setElapsedSec(0);
      return;
    }
    const tick = () => setElapsedSec(Math.max(0, Math.floor((Date.now() - activeWorkout.startedAt) / 1000)));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [activeWorkout]);

  const persistPatch = useCallback(
    async (updater: (current: HabitsDatabase) => HabitsDatabase) => {
      const current = dbRef.current;
      if (!current) return;
      const next = updater(current);
      dbRef.current = next;
      setDb(next);
      persistChainRef.current = persistChainRef.current
        .then(async () => {
          const saved = await saveHabitsDB(profile.id, next);
          dbRef.current = saved;
          onDataMutated();
        })
        .catch(() => {});
      await persistChainRef.current;
    },
    [profile.id, onDataMutated]
  );

  // Weekly schedule & active selected day resolution
  const weeklySchedule = useMemo(
    () => (db ? getEffectiveWeeklySchedule(db) : null),
    [db]
  );

  const selectedDayDateKey = useMemo(() => {
    const order: WeekdayShort[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const todayIdx = order.indexOf(todayDow);
    const selIdx = order.indexOf(selectedDow);
    const d = new Date();
    d.setDate(d.getDate() + (selIdx - todayIdx));
    return toDateKey(d);
  }, [selectedDow, todayDow]);

  const activeDaySplitId = useMemo(() => {
    if (!db || !weeklySchedule) return 'rest';
    const override = db.overrideSplitByDate?.[selectedDayDateKey];
    if (override) return override;
    return weeklySchedule[selectedDow] || 'rest';
  }, [db, weeklySchedule, selectedDayDateKey, selectedDow]);

  const isDayOverridden = Boolean(db?.overrideSplitByDate?.[selectedDayDateKey]);

  const activeDayPlan = useMemo(
    () =>
      activeDaySplitId === 'rest'
        ? undefined
        : db?.workoutPlans.find((p) => p.id === activeDaySplitId),
    [db, activeDaySplitId]
  );

  const selectedPlan =
    db?.workoutPlans.find((p) => p.id === selectedPlanId) ||
    activeDayPlan ||
    db?.workoutPlans[0];

  // Last 7 days for Habits quick grid
  const last7Days = useMemo(() => {
    const days: Array<{ key: string; short: string; dayNum: number }> = [];
    const base = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() - i);
      days.push({
        key: toDateKey(d),
        short: d.toLocaleDateString('en-IN', { weekday: 'short' }),
        dayNum: d.getDate(),
      });
    }
    return days;
  }, []);

  // 12-week (84 days) activity heatmap across habits + workouts + runs
  const heatmapDays = useMemo(() => {
    if (!db) return [];
    const counts = new Map<string, number>();
    for (const h of db.habits) {
      for (const dk of h.completedDates) counts.set(dk, (counts.get(dk) || 0) + 1);
    }
    for (const w of db.workoutSessions) {
      counts.set(w.date, (counts.get(w.date) || 0) + 2);
    }
    for (const r of db.runs) {
      counts.set(r.date, (counts.get(r.date) || 0) + 2);
    }
    const base = new Date();
    const arr: Array<{ key: string; count: number }> = [];
    for (let i = 83; i >= 0; i--) {
      const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() - i);
      const key = toDateKey(d);
      arr.push({ key, count: counts.get(key) || 0 });
    }
    return arr;
  }, [db]);

  // Exercise PRs, last session maps, and 1RM progression histories
  const { prs: exercisePRs, lastSummaryMap: lastExerciseMap, lastSetsMap, historyByExercise } = useMemo(
    () => computeExerciseRecords(db?.workoutSessions || []),
    [db?.workoutSessions]
  );

  // Body Weight & Health Analytics
  const bodyAnalytics = useMemo(
    () =>
      computeBodyWeightAnalytics(
        db?.bodyWeights || [],
        db?.bodyStats?.heightCm,
        db?.bodyStats?.goalWeightKg
      ),
    [db?.bodyWeights, db?.bodyStats?.heightCm, db?.bodyStats?.goalWeightKg]
  );

  const weeklyTrend = useMemo(
    () => computeWeeklyTrend(db?.workoutSessions || [], db?.runs || [], 8),
    [db?.workoutSessions, db?.runs]
  );

  const muscleRecovery = useMemo(
    () => computeMuscleRecovery(db?.workoutSessions || [], db?.workoutPlans || []),
    [db?.workoutSessions, db?.workoutPlans]
  );

  const fitnessScore = useMemo(
    () =>
      computeFitnessScore({
        habits: db?.habits || [],
        sessions: db?.workoutSessions || [],
        runs: db?.runs || [],
        weeklyWorkoutsGoal: db?.bodyStats?.weeklyWorkoutsGoal,
        weeklyRunGoalKm: db?.bodyStats?.weeklyRunGoalKm,
      }),
    [db?.habits, db?.workoutSessions, db?.runs, db?.bodyStats?.weeklyWorkoutsGoal, db?.bodyStats?.weeklyRunGoalKm]
  );

  // Running stats
  const runStats = useMemo(() => {
    if (!db) return { monthKm: 0, weekKm: 0, totalKm: 0, avgPace: 0, longestKm: 0, count: 0 };
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    let monthKm = 0;
    let totalKm = 0;
    let totalMin = 0;
    let longestKm = 0;
    for (const r of db.runs) {
      totalKm += r.distanceKm;
      totalMin += r.durationMin;
      if (r.distanceKm > longestKm) longestKm = r.distanceKm;
      if (r.date.startsWith(ym)) monthKm += r.distanceKm;
    }
    return {
      monthKm,
      weekKm: fitnessScore.runKmThisWeek,
      totalKm,
      avgPace: totalKm > 0 ? totalMin / totalKm : 0,
      longestKm,
      count: db.runs.length,
    };
  }, [db, fitnessScore.runKmThisWeek]);

  // Helper to resolve exercise catalog item & custom reference URL
  const resolveCatalogFor = useCallback(
    (name: string, catalogId?: string) => matchCatalogExercise(catalog, name, catalogId),
    [catalog]
  );

  const getExerciseRefUrl = useCallback(
    (refKey: string, explicitUrl?: string) =>
      explicitUrl ||
      db?.exerciseCustomUrls?.[refKey] ||
      DEFAULT_EXERCISE_URLS[refKey] ||
      '',
    [db?.exerciseCustomUrls]
  );

  const handleSaveExerciseRefUrl = async (refKey: string, url: string) => {
    const clean = url.trim();
    await persistPatch((curr) => {
      const nextMap = { ...(curr.exerciseCustomUrls || {}) };
      if (clean) nextMap[refKey] = clean;
      else delete nextMap[refKey];
      return { ...curr, exerciseCustomUrls: nextMap };
    });
    showToast(clean ? 'Reference video saved' : 'Reference URL removed');
  };

  const handleSyncFullCatalog = async () => {
    setCatalogSyncing(true);
    try {
      const full = await fetchAndCacheFullExerciseCatalog();
      setCatalog(full);
      showToast(`Synced ${full.length} exercises offline!`);
    } catch {
      showToast('Offline or GitHub unreachable — using 42 core exercises');
    } finally {
      setCatalogSyncing(false);
    }
  };

  // ===== HABITS HANDLERS =====
  const handleAddHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHabitName.trim()) return;
    const item: HabitItem = {
      id: `hab_${Date.now().toString(36)}`,
      name: newHabitName.trim(),
      color: newHabitColor,
      targetPerWeek: newHabitTarget,
      completedDates: [],
      createdAt: new Date().toISOString(),
    };
    await persistPatch((curr) => ({ ...curr, habits: [item, ...curr.habits] }));
    setNewHabitName('');
    showToast('Habit added');
  };

  const handleToggleHabitDate = async (habitId: string, dateKey: string) => {
    await persistPatch((curr) => ({
      ...curr,
      habits: curr.habits.map((h) => {
        if (h.id !== habitId) return h;
        const exists = h.completedDates.includes(dateKey);
        return {
          ...h,
          completedDates: exists
            ? h.completedDates.filter((d) => d !== dateKey)
            : [...h.completedDates, dateKey],
        };
      }),
    }));
  };

  const handleDeleteHabit = async (habitId: string) => {
    const h = db?.habits.find((x) => x.id === habitId);
    if (!(await orbitConfirm({ title: 'Delete Habit', message: `Delete habit "${h?.name || 'this habit'}" and its streak history?` }))) return;
    await persistPatch((curr) => ({
      ...curr,
      habits: curr.habits.filter((h) => h.id !== habitId),
    }));
    showToast('Habit removed');
  };

  // ===== GYM — SCHEDULE & OVERRIDE HANDLERS =====
  const handleOverrideDaySplit = async (splitOrRest: string) => {
    const baseScheduled = weeklySchedule?.[selectedDow] || 'rest';
    await persistPatch((curr) => {
      const nextOv = { ...(curr.overrideSplitByDate || {}) };
      if (splitOrRest === baseScheduled) delete nextOv[selectedDayDateKey];
      else nextOv[selectedDayDateKey] = splitOrRest;
      return { ...curr, overrideSplitByDate: nextOv };
    });
    if (splitOrRest !== 'rest') setSelectedPlanId(splitOrRest);
    showToast(splitOrRest === baseScheduled ? 'Reset to weekly schedule' : `Swapped ${selectedDow} split (routine unchanged)`);
  };

  const handleSaveWeeklySchedule = async (nextSchedule: Record<WeekdayShort, string>) => {
    const currentPlans = dbRef.current?.workoutPlans || [];
    const updatedPlans = currentPlans.map((p) => ({
      ...p,
      dayLabel: formatDayLabelFromSchedule(p.id, nextSchedule),
    }));
    await persistPatch((curr) => ({
      ...curr,
      weeklySchedule: nextSchedule,
      workoutPlans: updatedPlans,
    }));
    for (const p of updatedPlans) {
      await syncGymSplitToCalendar(profile.id, p, undefined, nextSchedule).catch(() => {});
    }
    onDataMutated();
    setSheet(null);
    showToast('Weekly schedule updated & synced to Calendar');
  };

  // ===== GYM — PLAN CRUD & CATALOG ATTACHMENT =====
  const handleSaveSplitModal = async (payload: {
    editingId?: string;
    name: string;
    shortName: string;
    dayLabel: string;
    refUrl?: string;
  }) => {
    if (payload.editingId) {
      const target = dbRef.current?.workoutPlans.find((p) => p.id === payload.editingId);
      if (!target) return;
      const updated: WorkoutPlan = {
        ...target,
        name: payload.name,
        shortName: payload.shortName || target.shortName,
        dayLabel: payload.dayLabel || target.dayLabel,
        refUrl: payload.refUrl || undefined,
      };
      await persistPatch((curr) => ({
        ...curr,
        workoutPlans: curr.workoutPlans.map((p) => (p.id === payload.editingId ? updated : p)),
      }));
      await syncGymSplitToCalendar(profile.id, updated).catch(() => {});
      onDataMutated();
      setSheet(null);
      showToast('Split updated');
      return;
    }

    const plan: WorkoutPlan = {
      id: `plan_${Date.now().toString(36)}`,
      name: payload.name,
      shortName: payload.shortName || payload.name.split(/[\s(]/)[0].slice(0, 10),
      dayLabel: payload.dayLabel || 'Flexible',
      refUrl: payload.refUrl || undefined,
      exercises: [],
    };
    await persistPatch((curr) => ({ ...curr, workoutPlans: [...curr.workoutPlans, plan] }));
    await syncGymSplitToCalendar(profile.id, plan).catch(() => {});
    onDataMutated();
    setSelectedPlanId(plan.id);
    setSheet(null);
    showToast('Split created & synced to Calendar');
  };

  const handleImportSplitCode = async (raw: string): Promise<boolean> => {
    const decoded = decodeSplitShareCode(raw);
    if (!decoded) {
      showToast('Invalid ORBIT-SPLIT code');
      return false;
    }
    await persistPatch((curr) => ({ ...curr, workoutPlans: [...curr.workoutPlans, decoded] }));
    await syncGymSplitToCalendar(profile.id, decoded).catch(() => {});
    onDataMutated();
    setSelectedPlanId(decoded.id);
    setSheet(null);
    showToast(`Imported "${decoded.name}" (${decoded.exercises.length} exercises)`);
    return true;
  };

  const handleImportPresetPlan = async (presetPlan: Omit<WorkoutPlan, 'id'>) => {
    const plan: WorkoutPlan = {
      ...presetPlan,
      id: `plan_${Date.now().toString(36)}`,
      exercises: presetPlan.exercises.map((ex, i) => ({
        ...ex,
        id: `ex_${Date.now().toString(36)}_${i}`,
      })),
    };
    await persistPatch((curr) => ({ ...curr, workoutPlans: [...curr.workoutPlans, plan] }));
    await syncGymSplitToCalendar(profile.id, plan).catch(() => {});
    onDataMutated();
    setSelectedPlanId(plan.id);
    showToast(`Imported "${plan.name}"`);
  };

  const attachExercisePayload = async (
    payload: {
      name: string;
      muscleGroup: string;
      targetSets: number;
      targetReps: string;
      restSec: number;
      catalogId?: string;
      refUrl?: string;
    },
    isBrowseManual = false
  ) => {
    if (!sheet || sheet.kind !== 'picker') return;
    const planTargetId = sheet.targetPlanId || selectedPlan?.id;
    if ((sheet.mode === 'add_to_plan' || (sheet.mode === 'browse' && isBrowseManual)) && planTargetId) {
      const ex: PlannedExercise = { id: `ex_${Date.now().toString(36)}`, ...payload };
      await persistPatch((curr) => ({
        ...curr,
        workoutPlans: curr.workoutPlans.map((p) =>
          p.id === planTargetId ? { ...p, exercises: [...p.exercises, ex] } : p
        ),
      }));
      setSheet(sheet.targetPlanId ? { kind: 'split_exercises', planId: planTargetId } : null);
      showToast(`Added ${payload.name}`);
      return;
    }
    if (sheet.mode === 'swap_plan' && planTargetId && sheet.targetIdx !== undefined) {
      const idx = sheet.targetIdx;
      await persistPatch((curr) => ({
        ...curr,
        workoutPlans: curr.workoutPlans.map((p) => {
          if (p.id !== planTargetId || !p.exercises[idx]) return p;
          const nextExs = [...p.exercises];
          nextExs[idx] = { ...nextExs[idx], ...payload };
          return { ...p, exercises: nextExs };
        }),
      }));
      setSheet(sheet.targetPlanId ? { kind: 'split_exercises', planId: planTargetId } : null);
      showToast(`Swapped to ${payload.name}`);
      return;
    }
    if (sheet.mode === 'add_to_live' && activeWorkout) {
      const prevSets = lastSetsMap.get(payload.name) || [];
      const parsedReps = parseInt(payload.targetReps, 10) || 10;
      const newLog: WorkoutExerciseLog = {
        exerciseName: payload.name,
        catalogId: payload.catalogId,
        muscleGroup: payload.muscleGroup,
        sets: Array.from({ length: payload.targetSets }, (_, i) => ({
          reps: prevSets[i]?.reps || parsedReps,
          weightKg: prevSets[i]?.weightKg || 0,
          done: false,
          type: 'N',
        })),
      };
      setActiveWorkout((curr) => (curr ? { ...curr, exercises: [...curr.exercises, newLog] } : curr));
      setSheet(null);
      showToast(`Added ${payload.name} to live workout`);
      return;
    }
    if (sheet.mode === 'swap_live' && activeWorkout && sheet.targetIdx !== undefined) {
      const idx = sheet.targetIdx;
      setActiveWorkout((curr) => {
        if (!curr || !curr.exercises[idx]) return curr;
        const nextExs = [...curr.exercises];
        nextExs[idx] = {
          ...nextExs[idx],
          exerciseName: payload.name,
          catalogId: payload.catalogId,
          muscleGroup: payload.muscleGroup,
        };
        return { ...curr, exercises: nextExs };
      });
      setSheet(null);
      showToast(`Swapped to ${payload.name}`);
      return;
    }
    setSheet({
      kind: 'guide',
      catalogId: payload.catalogId,
      exerciseName: payload.name,
      refKey: payload.catalogId || payload.name.toLowerCase(),
    });
  };

  const handleAttachCatalogExercise = (catEx: CatalogExercise) =>
    attachExercisePayload({
      name: catEx.name,
      muscleGroup: toMuscleDisplayName(catEx.primaryMuscles[0] || 'General'),
      targetSets: 3,
      targetReps: '8-12',
      restSec: db?.bodyStats?.defaultRestSec || 90,
      catalogId: catEx.id,
    });

  const handleAddManualExercise = (manual: {
    name: string;
    muscleGroup: string;
    targetSets: number;
    targetReps: string;
    restSec: number;
    refUrl?: string;
  }) => attachExercisePayload(manual, true);

  const handleRemoveExerciseFromPlan = async (planId: string, exId: string) => {
    await persistPatch((curr) => ({
      ...curr,
      workoutPlans: curr.workoutPlans.map((p) =>
        p.id === planId ? { ...p, exercises: p.exercises.filter((x) => x.id !== exId) } : p
      ),
    }));
  };

  const handleUpdateExerciseInPlan = async (
    planId: string,
    exId: string,
    patch: Partial<Omit<PlannedExercise, 'id'>>,
    returnTo?: HabitsSheetState
  ) => {
    await persistPatch((curr) => ({
      ...curr,
      workoutPlans: curr.workoutPlans.map((p) =>
        p.id === planId
          ? {
              ...p,
              exercises: p.exercises.map((x) => (x.id === exId ? { ...x, ...patch } : x)),
            }
          : p
      ),
    }));
    setSheet(returnTo ?? null);
    showToast('Exercise updated');
  };

  const handleMoveExerciseInPlan = async (planId: string, exIdx: number, delta: -1 | 1) => {
    await persistPatch((curr) => ({
      ...curr,
      workoutPlans: curr.workoutPlans.map((p) => {
        if (p.id !== planId) return p;
        const target = exIdx + delta;
        if (target < 0 || target >= p.exercises.length) return p;
        return { ...p, exercises: arrayMove(p.exercises, exIdx, target) };
      }),
    }));
  };

  const handleReorderExercisesInPlan = async (planId: string, fromIdx: number, toIdx: number) => {
    await persistPatch((curr) => ({
      ...curr,
      workoutPlans: curr.workoutPlans.map((p) =>
        p.id === planId ? { ...p, exercises: arrayMove(p.exercises, fromIdx, toIdx) } : p
      ),
    }));
  };

  const handleDuplicatePlan = async (planId: string) => {
    const src = dbRef.current?.workoutPlans.find((p) => p.id === planId);
    if (!src) return;
    const copy: WorkoutPlan = {
      ...src,
      id: `plan_${Date.now().toString(36)}`,
      name: `${src.name} (Copy)`,
      shortName: (src.shortName || src.name.slice(0, 6)).slice(0, 10),
      exercises: src.exercises.map((ex, i) => ({ ...ex, id: `ex_${Date.now().toString(36)}_${i}` })),
    };
    await persistPatch((curr) => ({ ...curr, workoutPlans: [...curr.workoutPlans, copy] }));
    setSelectedPlanId(copy.id);
    showToast(`Duplicated "${src.name}"`);
  };

  const handleResetDayOverride = async () => {
    await persistPatch((curr) => {
      const nextOv = { ...(curr.overrideSplitByDate || {}) };
      delete nextOv[selectedDayDateKey];
      return { ...curr, overrideSplitByDate: nextOv };
    });
    showToast(`Reset ${selectedDow} to weekly routine`);
  };

  const handleOpenCalendar = () => openLifeDeskCalendar(onNavigate);

  const startWorkoutFromPlan = (plan: WorkoutPlan) => {
    const exercises: WorkoutExerciseLog[] = plan.exercises.map((pe) => {
      const prev = lastSetsMap.get(pe.name) || [];
      const parsedReps = parseInt(pe.targetReps, 10) || 10;
      return {
        exerciseName: pe.name,
        catalogId: pe.catalogId || resolveCatalogFor(pe.name)?.id,
        muscleGroup: pe.muscleGroup,
        sets: Array.from({ length: pe.targetSets }, (_, i) => ({
          reps: prev[i]?.reps || prev[0]?.reps || parsedReps,
          weightKg: prev[i]?.weightKg || prev[0]?.weightKg || 0,
          done: false,
          type: 'N' as SetType,
        })),
      };
    });

    setActiveWorkout({
      splitId: plan.id,
      planName: plan.name,
      startedAt: Date.now(),
      exercises,
      notes: '',
    });
  };

  const handleSaveActiveWorkout = async () => {
    if (!activeWorkout || !db) return;
    let totalVolumeKg = 0;
    const prHighlights: string[] = [];
    const prevBestByEx = new Map(exercisePRs.map((p) => [p.name, p.weightKg]));

    for (const ex of activeWorkout.exercises) {
      for (const st of ex.sets) {
        if (!st.done) continue;
        totalVolumeKg += st.weightKg * st.reps;
        const prevMax = prevBestByEx.get(ex.exerciseName) || 0;
        if (st.weightKg > 0 && st.weightKg > prevMax && prHighlights.length < 3) {
          prevBestByEx.set(ex.exerciseName, st.weightKg);
          prHighlights.push(`${ex.exerciseName} ${st.weightKg}kg×${st.reps} PR`);
        }
      }
    }

    const volRounded = Math.round(totalVolumeKg);
    const durationMin = Math.max(1, Math.round((Date.now() - activeWorkout.startedAt) / 60000));
    const dateKey = toDateKey(new Date());
    const overloadPct = computeSessionOverloadPct(
      volRounded,
      activeWorkout.planName,
      db.workoutSessions,
      activeWorkout.splitId
    );

    const session: WorkoutSession = {
      id: `ws_${Date.now().toString(36)}`,
      date: dateKey,
      splitId: activeWorkout.splitId,
      planName: activeWorkout.planName,
      durationMin,
      exercises: activeWorkout.exercises,
      totalVolumeKg: volRounded,
      overloadPct,
      prHighlights: prHighlights.length > 0 ? prHighlights : undefined,
      photoDataUrl: activeWorkout.photoDataUrl,
      photoLabel: activeWorkout.photoLabel,
      notes: activeWorkout.notes.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    await persistPatch((curr) => ({
      ...curr,
      workoutSessions: [session, ...curr.workoutSessions],
    }));
    if (session.photoDataUrl) {
      await saveWorkoutPhotoToCalendar(profile.id, dateKey, session.photoDataUrl).catch(() => {});
      onDataMutated();
    }
    setActiveWorkout(null);
    setRestSeconds(0);
    showToast(
      `Workout saved! ${volRounded.toLocaleString()} kg${overloadPct !== undefined ? ` (${overloadPct >= 0 ? '+' : ''}${overloadPct}%)` : ''}`
    );
  };

  const handleSavePhotoSession = async (payload: {
    date: string;
    splitId?: string;
    planName: string;
    durationMin: number;
    totalVolumeKg: number;
    prNote?: string;
    photoLabel?: string;
    photoDataUrl?: string;
    attachToLive?: boolean;
  }) => {
    if (payload.attachToLive && activeWorkout) {
      setActiveWorkout({
        ...activeWorkout,
        photoDataUrl: payload.photoDataUrl,
        photoLabel: payload.photoLabel || 'Progress Snap',
      });
      setSheet(null);
      showToast('Photo attached to active workout!');
      return;
    }

    const session: WorkoutSession = {
      id: `ws_${Date.now().toString(36)}`,
      date: payload.date,
      splitId: payload.splitId,
      planName: payload.planName,
      durationMin: Math.max(1, payload.durationMin),
      totalVolumeKg: Math.max(0, Math.round(payload.totalVolumeKg)),
      exercises: [],
      prHighlights: payload.prNote?.trim() ? [payload.prNote.trim()] : undefined,
      photoDataUrl: payload.photoDataUrl,
      photoLabel: payload.photoLabel?.trim() || payload.planName,
      createdAt: new Date().toISOString(),
    };

    await persistPatch((curr) => ({
      ...curr,
      workoutSessions: [session, ...curr.workoutSessions],
    }));
    if (payload.photoDataUrl) {
      await saveWorkoutPhotoToCalendar(profile.id, payload.date, payload.photoDataUrl).catch(() => {});
      onDataMutated();
    }
    setSheet(null);
    showToast(
      payload.photoDataUrl
        ? 'Photo logged to Sessions & Calendar!'
        : 'Workout session logged!'
    );
  };

  const handleDeleteWorkoutSession = async (id: string) => {
    const target = db?.workoutSessions.find((s) => s.id === id);
    if (!(await orbitConfirm({ title: 'Delete Gym Session', message: 'Delete this logged gym session?' }))) return;
    await persistPatch((curr) => ({
      ...curr,
      workoutSessions: curr.workoutSessions.filter((s) => s.id !== id),
    }));
    if (target?.photoDataUrl) {
      const stillHasPhotoOnDate = db?.workoutSessions.some(
        (s) => s.id !== id && s.date === target.date && Boolean(s.photoDataUrl)
      );
      if (!stillHasPhotoOnDate) {
        await removeWorkoutPhotoFromCalendar(profile.id, target.date).catch(() => {});
        onDataMutated();
      }
    }
    showToast('Workout session deleted');
  };

  // ===== BODY WEIGHT & GOALS =====
  const handleLogBodyWeight = async (e: React.FormEvent) => {
    e.preventDefault();
    const w = parseFloat(weightInput);
    if (!Number.isFinite(w) || w <= 0) return;
    const entry: BodyWeightEntry = {
      id: `bw_${Date.now().toString(36)}`,
      date: weightDate || toDateKey(new Date()),
      weightKg: w,
      note: weightNote.trim() || undefined,
    };
    await persistPatch((curr) => ({
      ...curr,
      bodyWeights: [entry, ...curr.bodyWeights].sort((a, b) => b.date.localeCompare(a.date)),
    }));
    setWeightInput('');
    setWeightNote('');
    showToast('Body weight logged');
  };

  const handleSaveEditedWeight = async (id: string) => {
    const val = parseFloat(editWeightVal);
    if (!Number.isFinite(val) || val <= 0) return;
    await persistPatch((curr) => ({
      ...curr,
      bodyWeights: curr.bodyWeights
        .map((bw) => (bw.id === id ? { ...bw, weightKg: val, date: editWeightDate || bw.date } : bw))
        .sort((a, b) => b.date.localeCompare(a.date)),
    }));
    setEditingWeightId(null);
    showToast('Weight entry updated');
  };

  const handleDeleteWeight = async (id: string) => {
    await persistPatch((curr) => ({
      ...curr,
      bodyWeights: curr.bodyWeights.filter((bw) => bw.id !== id),
    }));
    showToast('Weight entry deleted');
  };

  const handleSaveBodyStats = async (stats: BodyStatsGoals, monthlyRunGoalKm?: number) => {
    await persistPatch((curr) => ({
      ...curr,
      bodyStats: { ...(curr.bodyStats || {}), ...stats },
      monthlyRunGoalKm:
        monthlyRunGoalKm && monthlyRunGoalKm > 0 ? monthlyRunGoalKm : curr.monthlyRunGoalKm,
    }));
    showToast('Health goals updated');
  };

  const handleApplySuggestedSchedule = async (
    suggested: Partial<Record<WeekdayShort, string>>
  ) => {
    const nextSched: Record<WeekdayShort, string> = {
      Mon: suggested.Mon || 'rest',
      Tue: suggested.Tue || 'rest',
      Wed: suggested.Wed || 'rest',
      Thu: suggested.Thu || 'rest',
      Fri: suggested.Fri || 'rest',
      Sat: suggested.Sat || 'rest',
      Sun: suggested.Sun || 'rest',
    };
    await handleSaveWeeklySchedule(nextSched);
  };

  const handleSaveFitnessPlan = async (payload: {
    bodyStats: BodyStatsGoals;
    plan: FitnessPlanTargets;
    monthlyRunGoalKm: number;
    applySchedule: boolean;
  }) => {
    await persistPatch((curr) => ({
      ...curr,
      bodyStats: { ...(curr.bodyStats || {}), ...payload.bodyStats, plan: payload.plan },
      monthlyRunGoalKm:
        payload.monthlyRunGoalKm > 0 ? payload.monthlyRunGoalKm : curr.monthlyRunGoalKm,
    }));
    if (payload.applySchedule && payload.plan.suggestedSchedule) {
      await handleApplySuggestedSchedule(payload.plan.suggestedSchedule);
    }
    setSheet(null);
    showToast(
      payload.plan.customized
        ? 'Custom fitness plan saved!'
        : 'Smart fitness plan saved!'
    );
  };

  const handleLogDailyWellness = async (dateKey: string, entry: DailyWellnessLog) => {
    await persistPatch((curr) => ({
      ...curr,
      dailyWellness: {
        ...(curr.dailyWellness || {}),
        [dateKey]: { ...(curr.dailyWellness?.[dateKey] || {}), ...entry },
      },
    }));
    showToast('Daily check-in updated');
  };

  // ===== RUNNING =====
  const handleAddRun = async (e: React.FormEvent) => {
    e.preventDefault();
    const dist = parseFloat(runDist);
    const dur = parseFloat(runDur);
    if (!Number.isFinite(dist) || dist <= 0 || !Number.isFinite(dur) || dur <= 0) return;
    const entry: RunLog = {
      id: `run_${Date.now().toString(36)}`,
      date: runDate,
      distanceKm: dist,
      durationMin: dur,
      paceMinPerKm: dur / dist,
      route: runRoute.trim() || undefined,
      effort: runEffort,
      notes: runNotes.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    await persistPatch((curr) => ({
      ...curr,
      runs: [entry, ...curr.runs].sort((a, b) => b.date.localeCompare(a.date)),
    }));
    setRunDist('');
    setRunDur('');
    setRunRoute('');
    setRunNotes('');
    showToast(`Run logged: ${dist} km @ ${formatPace(entry.paceMinPerKm)}`);
  };

  const handleDeleteRun = async (id: string) => {
    await persistPatch((curr) => ({ ...curr, runs: curr.runs.filter((r) => r.id !== id) }));
    showToast('Run deleted');
  };

  const handleDeletePlan = async (planId: string) => {
    const p = db?.workoutPlans.find((x) => x.id === planId);
    if (!(await orbitConfirm({ title: 'Delete Workout Split', message: `Delete workout split "${p?.name || 'this split'}" and remove it from Calendar?` }))) {
      return;
    }
    await persistPatch((curr) => {
      const nextSched = { ...(curr.weeklySchedule || {}) };
      for (const k of Object.keys(nextSched) as WeekdayShort[]) {
        if (nextSched[k] === planId) nextSched[k] = 'rest';
      }
      return {
        ...curr,
        workoutPlans: curr.workoutPlans.filter((x) => x.id !== planId),
        weeklySchedule: nextSched,
      };
    });
    await syncGymSplitToCalendar(profile.id, null, planId).catch(() => {});
    onDataMutated();
    setSelectedPlanId('');
    showToast('Workout split deleted & removed from Calendar');
  };

  const handleSyncAllSplitsToCalendar = async () => {
    for (const p of db?.workoutPlans || []) {
      await syncGymSplitToCalendar(profile.id, p, undefined, weeklySchedule || undefined).catch(() => {});
    }
    onDataMutated();
    showToast('All gym workout splits synced to Calendar!');
  };

  const habitsDoneToday = (db?.habits || []).filter((h) => h.completedDates.includes(todayKey)).length;
  const bestStreak = (db?.habits || []).reduce((mx, h) => Math.max(mx, computeStreak(h.completedDates)), 0);
  const totalGymVolume = (db?.workoutSessions || []).reduce((a, s) => a + s.totalVolumeKg, 0);
  const latestWeight = db?.bodyWeights[0];
  const prevWeight = db?.bodyWeights[1];
  const weightDelta =
    latestWeight && prevWeight
      ? Math.round((latestWeight.weightKg - prevWeight.weightKg) * 10) / 10
      : null;

  return {
    activeDayPlan, activeDaySplitId, activeWorkout, bestStreak, bodyAnalytics,
    catalog, catalogSyncing, db, editWeightDate, editWeightVal, editingWeightId,
    elapsedSec, exercisePRs, fitnessScore, getExerciseRefUrl, habitsDoneToday,
    handleAddHabit, handleAddManualExercise, handleAddRun, handleApplySuggestedSchedule, handleAttachCatalogExercise, handleDeleteHabit,
    handleDeletePlan, handleDeleteRun, handleDeleteWeight, handleDeleteWorkoutSession,
    handleDuplicatePlan, handleImportPresetPlan, handleImportSplitCode, handleLogBodyWeight, handleLogDailyWellness,
    handleMoveExerciseInPlan, handleOpenCalendar, handleOverrideDaySplit, handleRemoveExerciseFromPlan,
    handleReorderExercisesInPlan, handleResetDayOverride, handleSaveActiveWorkout,
    handleSaveBodyStats, handleSaveEditedWeight, handleSaveExerciseRefUrl, handleSaveFitnessPlan,
    handleSavePhotoSession, handleSaveSplitModal, handleSaveWeeklySchedule,
    handleSyncAllSplitsToCalendar, handleSyncFullCatalog, handleToggleHabitDate,
    handleUpdateExerciseInPlan,
    heatmapDays, historyByExercise, isDayOverridden, last7Days, lastExerciseMap,
    lastSetsMap, latestWeight, muscleRecovery, newHabitColor, newHabitName,
    newHabitTarget, onDataMutated, onNavigate, persistPatch, profile, resolveCatalogFor,
    restSeconds, runDate, runDist, runDur, runEffort, runNotes, runRoute, runStats,
    selectedDayDateKey, selectedDow, selectedPlan, setActiveWorkout,
    setEditWeightDate, setEditWeightVal, setEditingWeightId, setNewHabitColor,
    setNewHabitName, setNewHabitTarget, setRestSeconds, setRunDate, setRunDist,
    setRunDur, setRunEffort, setRunNotes, setRunRoute, setSelectedDow,
    setSelectedPlanId, setSheet, setTab, setWeightDate, setWeightInput,
    setWeightNote, sheet, setLegend, hideSetLegend, showSetLegend, showToast, startWorkoutFromPlan, tab, toast, todayDow,
    todayKey, totalGymVolume, weeklySchedule, weeklyTrend, weightDate, weightDelta,
    weightInput, weightNote,
  };
}

export type HabitsAppController = ReturnType<typeof useHabitsApp>;
