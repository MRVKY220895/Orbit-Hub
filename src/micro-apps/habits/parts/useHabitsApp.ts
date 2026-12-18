import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { orbitConfirm } from '../../../shell/ConfirmDialog';
import type { MicroAppProps } from '../../../core/types';
import { computeStreak, formatPace, loadHabitsDB, saveHabitsDB, syncGymSplitToCalendar, toDateKey } from '../store';
import type { BodyWeightEntry, HabitItem, HabitsDatabase, PlannedExercise, RunLog, WorkoutExerciseLog, WorkoutPlan, WorkoutSession } from '../types';
import { HABIT_COLORS, HabitsTab } from './habitsMeta';

export function useHabitsApp({ profile, onDataMutated, syncVersion }: MicroAppProps) {
  const [db, setDb] = useState<HabitsDatabase | null>(null);
  const dbRef = useRef<HabitsDatabase | null>(null);
  const persistChainRef = useRef<Promise<void>>(Promise.resolve());
  const [tab, setTab] = useState<HabitsTab>('dashboard');
  const [toast, setToast] = useState<string | null>(null);

  // Habits form
  const [newHabitName, setNewHabitName] = useState('');
  const [newHabitColor, setNewHabitColor] = useState(HABIT_COLORS[0]);
  const [newHabitTarget, setNewHabitTarget] = useState(7);

  // Gym — Plan editor
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const [editingPlan, setEditingPlan] = useState(false);
  const [editPlanName, setEditPlanName] = useState('');
  const [editPlanDays, setEditPlanDays] = useState('');
  const [newPlanName, setNewPlanName] = useState('');
  const [newPlanDays, setNewPlanDays] = useState('');
  const [newExName, setNewExName] = useState('');
  const [newExGroup, setNewExGroup] = useState('Chest');
  const [newExSets, setNewExSets] = useState(3);
  const [newExReps, setNewExReps] = useState('10-12');

  // Gym — Active Workout Logger
  const [activeWorkout, setActiveWorkout] = useState<{
    planName: string;
    startedAt: number;
    exercises: WorkoutExerciseLog[];
    notes: string;
  } | null>(null);
  const [restSeconds, setRestSeconds] = useState(0);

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
    setTimeout(() => setToast(null), 2400);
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

  useEffect(() => {
    if (restSeconds <= 0) return;
    const id = window.setInterval(() => {
      setRestSeconds((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [restSeconds]);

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

  // Personal Records per exercise (max weight kg) + Last Session set-by-set reference
  const { exercisePRs, lastExerciseMap } = useMemo(() => {
    if (!db) return { exercisePRs: [], lastExerciseMap: new Map<string, string>() };
    const map = new Map<string, { weightKg: number; reps: number; date: string }>();
    const lastMap = new Map<string, string>();
    for (const sess of db.workoutSessions) {
      for (const ex of sess.exercises) {
        if (!lastMap.has(ex.exerciseName)) {
          const doneSets = ex.sets.filter((st) => st.done && st.reps > 0);
          if (doneSets.length > 0) {
            const summary = doneSets.map((st) => `${st.weightKg}kg×${st.reps}`).join(', ');
            lastMap.set(ex.exerciseName, `${summary} (${sess.date.slice(5)})`);
          }
        }
        for (const st of ex.sets) {
          if (!st.done || st.weightKg <= 0) continue;
          const prev = map.get(ex.exerciseName);
          if (!prev || st.weightKg > prev.weightKg || (st.weightKg === prev.weightKg && st.reps > prev.reps)) {
            map.set(ex.exerciseName, { weightKg: st.weightKg, reps: st.reps, date: sess.date });
          }
        }
      }
    }
    return {
      exercisePRs: Array.from(map.entries())
        .map(([name, pr]) => ({ name, ...pr }))
        .sort((a, b) => b.weightKg - a.weightKg),
      lastExerciseMap: lastMap,
    };
  }, [db]);

  // Running stats
  const runStats = useMemo(() => {
    if (!db) return { monthKm: 0, totalKm: 0, avgPace: 0, longestKm: 0, count: 0 };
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
      totalKm,
      avgPace: totalKm > 0 ? totalMin / totalKm : 0,
      longestKm,
      count: db.runs.length,
    };
  }, [db]);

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

  // ===== GYM HANDLERS =====
  const selectedPlan = db?.workoutPlans.find((p) => p.id === selectedPlanId) || db?.workoutPlans[0];

  const handleAddPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlanName.trim()) return;
    const plan: WorkoutPlan = {
      id: `plan_${Date.now().toString(36)}`,
      name: newPlanName.trim(),
      dayLabel: newPlanDays.trim() || 'Mon / Thu',
      exercises: [],
    };
    await persistPatch((curr) => ({ ...curr, workoutPlans: [...curr.workoutPlans, plan] }));
    await syncGymSplitToCalendar(profile.id, plan).catch(() => {});
    onDataMutated();
    setSelectedPlanId(plan.id);
    setNewPlanName('');
    setNewPlanDays('');
    showToast('Workout split added & synced to Calendar (Dumbbell)');
  };

  const handleAddExerciseToPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan || !newExName.trim()) return;
    const ex: PlannedExercise = {
      id: `ex_${Date.now().toString(36)}`,
      name: newExName.trim(),
      muscleGroup: newExGroup.trim() || 'General',
      targetSets: Math.max(1, newExSets),
      targetReps: newExReps.trim() || '10',
      restSec: 90,
    };
    await persistPatch((curr) => ({
      ...curr,
      workoutPlans: curr.workoutPlans.map((p) =>
        p.id === selectedPlan.id ? { ...p, exercises: [...p.exercises, ex] } : p
      ),
    }));
    setNewExName('');
    showToast('Exercise added to plan');
  };

  const handleRemoveExerciseFromPlan = async (planId: string, exId: string) => {
    await persistPatch((curr) => ({
      ...curr,
      workoutPlans: curr.workoutPlans.map((p) =>
        p.id === planId ? { ...p, exercises: p.exercises.filter((x) => x.id !== exId) } : p
      ),
    }));
  };

  const startWorkoutFromPlan = (plan: WorkoutPlan) => {
    // Prefill weights from last session of same exercise if available
    const lastWeights = new Map<string, { weightKg: number; reps: number }>();
    for (const s of db?.workoutSessions || []) {
      for (const ex of s.exercises) {
        if (!lastWeights.has(ex.exerciseName) && ex.sets.length > 0) {
          lastWeights.set(ex.exerciseName, {
            weightKg: ex.sets[0].weightKg,
            reps: ex.sets[0].reps,
          });
        }
      }
    }

    const exercises: WorkoutExerciseLog[] = plan.exercises.map((pe) => {
      const prev = lastWeights.get(pe.name);
      const parsedReps = parseInt(pe.targetReps, 10) || 10;
      return {
        exerciseName: pe.name,
        sets: Array.from({ length: pe.targetSets }, () => ({
          reps: prev?.reps || parsedReps,
          weightKg: prev?.weightKg || 0,
          done: false,
        })),
      };
    });

    setActiveWorkout({
      planName: plan.name,
      startedAt: Date.now(),
      exercises,
      notes: '',
    });
  };

  const handleSaveActiveWorkout = async () => {
    if (!activeWorkout) return;
    let totalVolumeKg = 0;
    for (const ex of activeWorkout.exercises) {
      for (const st of ex.sets) {
        if (st.done) totalVolumeKg += st.weightKg * st.reps;
      }
    }
    const durationMin = Math.max(1, Math.round((Date.now() - activeWorkout.startedAt) / 60000));
    const session: WorkoutSession = {
      id: `ws_${Date.now().toString(36)}`,
      date: toDateKey(new Date()),
      planName: activeWorkout.planName,
      durationMin,
      exercises: activeWorkout.exercises,
      totalVolumeKg: Math.round(totalVolumeKg),
      notes: activeWorkout.notes.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    await persistPatch((curr) => ({
      ...curr,
      workoutSessions: [session, ...curr.workoutSessions],
    }));
    setActiveWorkout(null);
    setRestSeconds(0);
    showToast(`Workout saved! Total volume: ${session.totalVolumeKg.toLocaleString()} kg`);
  };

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
      bodyWeights: [entry, ...curr.bodyWeights],
    }));
    setWeightInput('');
    setWeightNote('');
    showToast('Body weight logged');
  };

  // ===== RUNNING HANDLERS =====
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
    await persistPatch((curr) => ({ ...curr, runs: [entry, ...curr.runs] }));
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

  const handleUpdatePlanMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan || !editPlanName.trim()) return;
    const updatedPlan: WorkoutPlan = {
      ...selectedPlan,
      name: editPlanName.trim(),
      dayLabel: editPlanDays.trim() || 'Custom',
    };
    await persistPatch((curr) => ({
      ...curr,
      workoutPlans: curr.workoutPlans.map((p) => (p.id === selectedPlan.id ? updatedPlan : p)),
    }));
    await syncGymSplitToCalendar(profile.id, updatedPlan).catch(() => {});
    onDataMutated();
    setEditingPlan(false);
    showToast('Workout split updated & synced to Calendar');
  };

  const handleDeletePlan = async (planId: string) => {
    const p = db?.workoutPlans.find((x) => x.id === planId);
    if (!(await orbitConfirm({ title: 'Delete Workout Split', message: `Delete workout split "${p?.name || 'this split'}" and remove it from Calendar?` }))) {
      return;
    }
    await persistPatch((curr) => ({
      ...curr,
      workoutPlans: curr.workoutPlans.filter((p) => p.id !== planId),
    }));
    await syncGymSplitToCalendar(profile.id, null, planId).catch(() => {});
    onDataMutated();
    setSelectedPlanId('');
    setEditingPlan(false);
    showToast('Workout split deleted & removed from Calendar');
  };

  const handleSyncAllSplitsToCalendar = async () => {
    for (const p of db?.workoutPlans || []) {
      await syncGymSplitToCalendar(profile.id, p).catch(() => {});
    }
    onDataMutated();
    showToast('All gym workout splits synced to Calendar with Dumbbell icon!');
  };

  const handleDeleteWorkoutSession = async (id: string) => {
    if (!(await orbitConfirm({ title: 'Delete Gym Session', message: 'Delete this logged gym session?' }))) return;
    await persistPatch((curr) => ({
      ...curr,
      workoutSessions: curr.workoutSessions.filter((s) => s.id !== id),
    }));
    showToast('Workout session deleted');
  };

  const handleSaveEditedWeight = async (id: string) => {
    const val = parseFloat(editWeightVal);
    if (!Number.isFinite(val) || val <= 0) return;
    await persistPatch((curr) => ({
      ...curr,
      bodyWeights: curr.bodyWeights.map((bw) =>
        bw.id === id ? { ...bw, weightKg: val, date: editWeightDate || bw.date } : bw
      ),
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

  const todayKey = toDateKey(new Date());
  const habitsDoneToday = (db?.habits || []).filter((h) => h.completedDates.includes(todayKey)).length;
  const bestStreak = (db?.habits || []).reduce((mx, h) => Math.max(mx, computeStreak(h.completedDates)), 0);
  const totalGymVolume = (db?.workoutSessions || []).reduce((a, s) => a + s.totalVolumeKg, 0);

  const latestWeight = db?.bodyWeights[0];
  const prevWeight = db?.bodyWeights[1];
  const weightDelta = latestWeight && prevWeight ? latestWeight.weightKg - prevWeight.weightKg : null;
  return {
    activeWorkout,
    bestStreak,
    db,
    editPlanDays,
    editPlanName,
    editWeightDate,
    editWeightVal,
    editingPlan,
    editingWeightId,
    exercisePRs,
    habitsDoneToday,
    handleAddExerciseToPlan,
    handleAddHabit,
    handleAddPlan,
    handleAddRun,
    handleDeleteHabit,
    handleDeletePlan,
    handleDeleteRun,
    handleDeleteWeight,
    handleDeleteWorkoutSession,
    handleLogBodyWeight,
    handleRemoveExerciseFromPlan,
    handleSaveActiveWorkout,
    handleSaveEditedWeight,
    handleSyncAllSplitsToCalendar,
    handleToggleHabitDate,
    handleUpdatePlanMeta,
    heatmapDays,
    last7Days,
    lastExerciseMap,
    latestWeight,
    newExGroup,
    newExName,
    newExReps,
    newExSets,
    newHabitColor,
    newHabitName,
    newHabitTarget,
    newPlanDays,
    newPlanName,
    onDataMutated,
    profile,
    restSeconds,
    runDate,
    runDist,
    runDur,
    runEffort,
    runRoute,
    runStats,
    selectedPlan,
    setActiveWorkout,
    setEditPlanDays,
    setEditPlanName,
    setEditWeightDate,
    setEditWeightVal,
    setEditingPlan,
    setEditingWeightId,
    setNewExGroup,
    setNewExName,
    setNewExReps,
    setNewExSets,
    setNewHabitColor,
    setNewHabitName,
    setNewHabitTarget,
    setNewPlanDays,
    setNewPlanName,
    setRestSeconds,
    setRunDate,
    setRunDist,
    setRunDur,
    setRunEffort,
    setRunRoute,
    setSelectedPlanId,
    setTab,
    setWeightDate,
    setWeightInput,
    setWeightNote,
    startWorkoutFromPlan,
    tab,
    toast,
    totalGymVolume,
    weightDate,
    weightDelta,
    weightInput,
    weightNote,
  };
}

export type HabitsAppController = ReturnType<typeof useHabitsApp>;
