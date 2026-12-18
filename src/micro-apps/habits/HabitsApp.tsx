import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { orbitConfirm } from '../../shell/ConfirmDialog';
import {
  Flame,
  Dumbbell,
  Footprints,
  Plus,
  Trash2,
  Check,
  Trophy,
  Scale,
  Timer,
  Play,
  Save,
  Calendar,
  LayoutDashboard,
  Pencil,
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import type { MicroAppProps } from '../../core/types';
import {
  computeStreak,
  formatPace,
  loadHabitsDB,
  saveHabitsDB,
  syncGymSplitToCalendar,
  toDateKey,
} from './store';
import type {
  BodyWeightEntry,
  HabitItem,
  HabitsDatabase,
  PlannedExercise,
  RunLog,
  WorkoutExerciseLog,
  WorkoutPlan,
  WorkoutSession,
} from './types';

type HabitsTab = 'dashboard' | 'habits' | 'gym' | 'running';

const HABIT_COLORS = ['#10B981', '#6366F1', '#F59E0B', '#EC4899', '#06B6D4', '#8B5CF6'];

export const HabitsApp: React.FC<MicroAppProps> = ({ profile, onDataMutated, syncVersion }) => {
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

  if (!db) {
    return (
      <div className="h-full flex items-center justify-center text-sm text-slate-400">
        Loading Habits & Fitness...
      </div>
    );
  }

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
    const h = db.habits.find((x) => x.id === habitId);
    if (!(await orbitConfirm({ title: 'Delete Habit', message: `Delete habit "${h?.name || 'this habit'}" and its streak history?` }))) return;
    await persistPatch((curr) => ({
      ...curr,
      habits: curr.habits.filter((h) => h.id !== habitId),
    }));
    showToast('Habit removed');
  };

  // ===== GYM HANDLERS =====
  const selectedPlan = db.workoutPlans.find((p) => p.id === selectedPlanId) || db.workoutPlans[0];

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
    for (const s of db.workoutSessions) {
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
    const p = db.workoutPlans.find((x) => x.id === planId);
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
    for (const p of db.workoutPlans) {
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
  const habitsDoneToday = db.habits.filter((h) => h.completedDates.includes(todayKey)).length;
  const bestStreak = db.habits.reduce((mx, h) => Math.max(mx, computeStreak(h.completedDates)), 0);
  const totalGymVolume = db.workoutSessions.reduce((a, s) => a + s.totalVolumeKg, 0);

  const latestWeight = db.bodyWeights[0];
  const prevWeight = db.bodyWeights[1];
  const weightDelta = latestWeight && prevWeight ? latestWeight.weightKg - prevWeight.weightKg : null;

  return (
    <div className="flex flex-col h-full">
      {/* Top Sub-Nav */}
      <div className="sticky top-0 z-20 bg-[#0B0D12]/90 backdrop-blur-md border-b border-white/6 px-4 sm:px-6 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4 text-indigo-400" /> },
              { id: 'habits', label: 'Daily Habits', icon: <Flame className="w-4 h-4 text-amber-400" /> },
              { id: 'gym', label: 'Gym & Weights', icon: <Dumbbell className="w-4 h-4 text-emerald-400" /> },
              { id: 'running', label: 'Running Log', icon: <Footprints className="w-4 h-4 text-cyan-400" /> },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition ${
                tab === t.id
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {restSeconds > 0 && (
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-mono-num font-bold">
            <Timer className="w-3.5 h-3.5 animate-pulse" />
            Rest: {Math.floor(restSeconds / 60)}:{String(restSeconds % 60).padStart(2, '0')}
            <button
              type="button"
              onClick={() => setRestSeconds(0)}
              className="text-[10px] underline ml-1"
            >
              Skip
            </button>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 pb-24 sm:pb-8 max-w-7xl w-full mx-auto space-y-5">
        {/* ================= TAB 0: FITNESS & HABITS DASHBOARD ================= */}
        {tab === 'dashboard' && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <button
                type="button"
                onClick={() => setTab('habits')}
                className="text-left rounded-2xl bg-[#12151E] border border-amber-500/25 p-4 hover:border-amber-400/60 transition"
              >
                <div className="text-[10px] uppercase font-bold text-slate-400">Today's Habits</div>
                <div className="text-2xl font-mono-num font-extrabold text-amber-300 mt-1">
                  {habitsDoneToday}/{db.habits.length}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">Best active streak: {bestStreak}d</div>
              </button>
              <button
                type="button"
                onClick={() => setTab('gym')}
                className="text-left rounded-2xl bg-[#12151E] border border-emerald-500/25 p-4 hover:border-emerald-400/60 transition"
              >
                <div className="text-[10px] uppercase font-bold text-slate-400">Gym Sessions</div>
                <div className="text-2xl font-mono-num font-extrabold text-emerald-300 mt-1">
                  {db.workoutSessions.length}
                </div>
                <div className="text-[10px] text-slate-500 font-mono-num mt-0.5">
                  Total vol: {totalGymVolume.toLocaleString()} kg
                </div>
              </button>
              <button
                type="button"
                onClick={() => setTab('running')}
                className="text-left rounded-2xl bg-[#12151E] border border-cyan-500/25 p-4 hover:border-cyan-400/60 transition"
              >
                <div className="text-[10px] uppercase font-bold text-slate-400">Monthly Running</div>
                <div className="text-2xl font-mono-num font-extrabold text-cyan-300 mt-1">
                  {runStats.monthKm.toFixed(1)} km
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  Goal {db.monthlyRunGoalKm} km · Avg {formatPace(runStats.avgPace)}
                </div>
              </button>
              <button
                type="button"
                onClick={() => setTab('gym')}
                className="text-left rounded-2xl bg-[#12151E] border border-indigo-500/25 p-4 hover:border-indigo-400/60 transition"
              >
                <div className="text-[10px] uppercase font-bold text-slate-400">Body Weight</div>
                <div className="text-2xl font-mono-num font-extrabold text-indigo-300 mt-1">
                  {latestWeight ? `${latestWeight.weightKg} kg` : '—'}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  {weightDelta !== null
                    ? `${weightDelta > 0 ? '+' : ''}${weightDelta.toFixed(1)} kg vs prev`
                    : 'Log weight in Gym tab'}
                </div>
              </button>
            </div>

            {/* Quick Start Planned Split + Top PRs */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Quick Launch Gym Split
                  </h3>
                  <button
                    type="button"
                    onClick={() => setTab('gym')}
                    className="text-[11px] font-semibold text-emerald-400 hover:underline"
                  >
                    Manage Splits →
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {db.workoutPlans.map((p) => (
                    <div
                      key={p.id}
                      className="p-3 rounded-xl bg-[#0B0D12] border border-white/6 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">{p.name}</div>
                        <div className="text-[10px] text-slate-400">
                          {p.dayLabel} · {p.exercises.length} exercises
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPlanId(p.id);
                          startWorkoutFromPlan(p);
                          setTab('gym');
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[11px] font-bold text-slate-950 shrink-0"
                      >
                        Start
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5" /> Top Lift PRs
                </h3>
                {exercisePRs.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4">Log a gym session to see your Personal Records here.</p>
                ) : (
                  <div className="space-y-1.5">
                    {exercisePRs.slice(0, 5).map((pr) => (
                      <div
                        key={pr.name}
                        className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/6 flex items-center justify-between text-xs"
                      >
                        <span className="text-white truncate">{pr.name}</span>
                        <span className="font-mono-num font-bold text-amber-300 shrink-0">
                          {pr.weightKg} kg × {pr.reps}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Fitness Analytics Graphs */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                  Body Weight Trend (kg)
                </h3>
                {db.bodyWeights.length === 0 ? (
                  <p className="text-xs text-slate-400 py-10 text-center">Log weights to see trend chart</p>
                ) : (
                  <div className="h-44">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={db.bodyWeights
                          .slice(0, 12)
                          .reverse()
                          .map((bw) => ({ date: bw.date.slice(5), kg: bw.weightKg }))}
                      >
                        <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                        <YAxis domain={['auto', 'auto']} tick={{ fontSize: 10 }} width={32} />
                        <Tooltip />
                        <Area type="monotone" dataKey="kg" stroke="#6366F1" fill="#6366F1" fillOpacity={0.2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                  Gym Volume (kg / session)
                </h3>
                {db.workoutSessions.length === 0 ? (
                  <p className="text-xs text-slate-400 py-10 text-center">Finish a workout to see volume chart</p>
                ) : (
                  <div className="h-44">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={db.workoutSessions
                          .slice(0, 8)
                          .reverse()
                          .map((s) => ({ date: s.date.slice(5), vol: s.totalVolumeKg }))}
                      >
                        <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                        <YAxis tick={{ fontSize: 10 }} width={36} />
                        <Tooltip />
                        <Bar dataKey="vol" fill="#10B981" radius={[5, 5, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                  Running Distance (km)
                </h3>
                {db.runs.length === 0 ? (
                  <p className="text-xs text-slate-400 py-10 text-center">Log runs to see distance chart</p>
                ) : (
                  <div className="h-44">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={db.runs
                          .slice(0, 8)
                          .reverse()
                          .map((r) => ({ date: r.date.slice(5), km: r.distanceKm }))}
                      >
                        <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                        <YAxis tick={{ fontSize: 10 }} width={28} />
                        <Tooltip />
                        <Bar dataKey="km" fill="#06B6D4" radius={[5, 5, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>

            {/* 12-Week Heatmap */}
            <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
                  <Calendar className="w-3.5 h-3.5 text-emerald-400" /> 12-Week Consistency Heatmap
                </div>
              </div>
              <div className="grid grid-cols-12 sm:grid-cols-21 gap-1.5">
                {heatmapDays.map((d) => {
                  const bg =
                    d.count === 0
                      ? 'bg-white/5'
                      : d.count === 1
                      ? 'bg-emerald-500/30'
                      : d.count <= 3
                      ? 'bg-emerald-500/60'
                      : 'bg-emerald-400';
                  return <div key={d.key} title={`${d.key}: ${d.count} activities`} className={`h-4 rounded ${bg}`} />;
                })}
              </div>
            </div>
          </div>
        )}
        {/* ================= TAB 1: DAILY HABITS ================= */}
        {tab === 'habits' && (
          <>
            {/* Add Habit Form */}
            <form
              onSubmit={handleAddHabit}
              className="rounded-2xl bg-[#12151E] border border-white/8 p-3.5 flex flex-wrap items-center gap-2.5"
            >
              <input
                type="text"
                placeholder="New daily habit (e.g., Drink 3L Water, Read 20 min, Sleep 8h...)"
                value={newHabitName}
                onChange={(e) => setNewHabitName(e.target.value)}
                className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none"
              />
              <div className="flex items-center gap-1">
                {HABIT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setNewHabitColor(c)}
                    className={`w-5 h-5 rounded-full transition ${
                      newHabitColor === c ? 'ring-2 ring-white scale-110' : 'opacity-60 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <select
                value={newHabitTarget}
                onChange={(e) => setNewHabitTarget(Number(e.target.value))}
                className="px-2.5 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200 focus:outline-none"
              >
                {[3, 4, 5, 6, 7].map((n) => (
                  <option key={n} value={n} className="bg-[#12151E]">
                    {n} days/wk
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={!newHabitName.trim()}
                className="flex items-center gap-1 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-xs font-semibold text-slate-950 transition"
              >
                <Plus className="w-3.5 h-3.5" /> Add Habit
              </button>
            </form>

            {/* 7-Day Habit Tracker Table */}
            <div className="rounded-2xl bg-[#12151E] border border-white/8 overflow-hidden">
              <div className="px-4 py-3 border-b border-white/6 flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  7-Day Check-In Matrix
                </h2>
                <span className="text-[11px] text-slate-400">{db.habits.length} active habits</span>
              </div>

              {db.habits.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-10">
                  No habits yet. Add your first habit above to start building streaks!
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-white/6 text-[10px] uppercase text-slate-400">
                        <th className="py-2.5 px-4">Habit</th>
                        {last7Days.map((d) => (
                          <th key={d.key} className="py-2.5 px-2 text-center font-mono-num">
                            <div>{d.short}</div>
                            <div className="text-slate-300">{d.dayNum}</div>
                          </th>
                        ))}
                        <th className="py-2.5 px-3 text-center">Streak</th>
                        <th className="py-2.5 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/6">
                      {db.habits.map((h) => {
                        const streak = computeStreak(h.completedDates);
                        return (
                          <tr key={h.id} className="hover:bg-white/[0.02]">
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2">
                                <span
                                  className="w-2.5 h-2.5 rounded-full shrink-0"
                                  style={{ backgroundColor: h.color }}
                                />
                                <div>
                                  <div className="text-xs font-semibold text-white">{h.name}</div>
                                  <div className="text-[10px] text-slate-500">
                                    Goal: {h.targetPerWeek}x / week
                                  </div>
                                </div>
                              </div>
                            </td>
                            {last7Days.map((d) => {
                              const done = h.completedDates.includes(d.key);
                              return (
                                <td key={d.key} className="py-3 px-2 text-center">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleHabitDate(h.id, d.key)}
                                    className={`w-7 h-7 rounded-lg mx-auto flex items-center justify-center border transition ${
                                      done
                                        ? 'text-slate-950 border-transparent'
                                        : 'bg-[#0B0D12] border-white/10 hover:border-white/30 text-transparent'
                                    }`}
                                    style={done ? { backgroundColor: h.color } : undefined}
                                  >
                                    <Check className="w-4 h-4 stroke-[3]" />
                                  </button>
                                </td>
                              );
                            })}
                            <td className="py-3 px-3 text-center">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 text-[11px] font-mono-num font-bold">
                                <Flame className="w-3 h-3" /> {streak}d
                              </span>
                            </td>
                            <td className="py-3 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => handleDeleteHabit(h.id)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* 12-Week Combined Activity Heatmap */}
            <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
                  <Calendar className="w-3.5 h-3.5 text-emerald-400" /> 12-Week Consistency Heatmap (Habits + Gym + Runs)
                </div>
                <div className="flex items-center gap-1 text-[10px] text-slate-400">
                  <span>Less</span>
                  <span className="w-3 h-3 rounded bg-white/5" />
                  <span className="w-3 h-3 rounded bg-emerald-500/30" />
                  <span className="w-3 h-3 rounded bg-emerald-500/60" />
                  <span className="w-3 h-3 rounded bg-emerald-400" />
                  <span>More</span>
                </div>
              </div>
              <div className="grid grid-cols-12 sm:grid-cols-21 gap-1.5">
                {heatmapDays.map((d) => {
                  const bg =
                    d.count === 0
                      ? 'bg-white/5'
                      : d.count === 1
                      ? 'bg-emerald-500/30'
                      : d.count <= 3
                      ? 'bg-emerald-500/60'
                      : 'bg-emerald-400';
                  return (
                    <div
                      key={d.key}
                      title={`${d.key}: ${d.count} activities`}
                      className={`h-4 rounded ${bg}`}
                    />
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* ================= TAB 2: GYM & WEIGHTS ================= */}
        {tab === 'gym' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left 8 cols: Active Workout Logger OR Planned Splits */}
            <div className="lg:col-span-8 space-y-4">
              {activeWorkout ? (
                <div className="rounded-2xl bg-[#12151E] border border-emerald-500/40 p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/8">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                        Live Workout Session
                      </span>
                      <h2 className="text-sm font-bold text-white">{activeWorkout.planName}</h2>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setRestSeconds(60)}
                        className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-amber-300"
                      >
                        60s Rest
                      </button>
                      <button
                        type="button"
                        onClick={() => setRestSeconds(90)}
                        className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-amber-300"
                      >
                        90s Rest
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveWorkout(null)}
                        className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-rose-500/20 text-xs text-slate-300"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveActiveWorkout}
                        className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-bold text-slate-950"
                      >
                        <Save className="w-3.5 h-3.5" /> Finish & Save
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {activeWorkout.exercises.map((ex, exIdx) => (
                      <div key={exIdx} className="rounded-xl bg-[#0B0D12] border border-white/8 p-3 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="text-xs font-bold text-white">{ex.exerciseName}</h3>
                            {lastExerciseMap.get(ex.exerciseName) && (
                              <div className="text-[10px] font-mono-num text-indigo-300 mt-0.5">
                                Last: {lastExerciseMap.get(ex.exerciseName)}
                              </div>
                            )}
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
                                };
                                next[exIdx] = {
                                  ...next[exIdx],
                                  sets: [...next[exIdx].sets, { ...last, done: false }],
                                };
                                return { ...curr, exercises: next };
                              });
                            }}
                            className="text-[11px] text-emerald-400 hover:underline font-semibold"
                          >
                            + Add Set
                          </button>
                        </div>

                        <div className="space-y-1.5">
                          {ex.sets.map((st, setIdx) => (
                            <div
                              key={setIdx}
                              className={`grid grid-cols-12 items-center gap-2 px-2 py-1.5 rounded-lg text-xs ${
                                st.done ? 'bg-emerald-500/10' : 'bg-white/[0.02]'
                              }`}
                            >
                              <span className="col-span-2 font-mono-num text-[11px] text-slate-400">
                                Set {setIdx + 1}
                              </span>
                              <div className="col-span-4 flex items-center gap-1">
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
                                  className="w-full px-2 py-1 rounded-lg bg-[#12151E] border border-white/10 text-xs font-mono-num text-white"
                                />
                                <span className="text-[10px] text-slate-400">kg</span>
                              </div>
                              <div className="col-span-4 flex items-center gap-1">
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
                                  className="w-full px-2 py-1 rounded-lg bg-[#12151E] border border-white/10 text-xs font-mono-num text-white"
                                />
                                <span className="text-[10px] text-slate-400">reps</span>
                              </div>
                              <div className="col-span-2 text-right">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const willBeDone = !st.done;
                                    setActiveWorkout((curr) => {
                                      if (!curr) return curr;
                                      const next = [...curr.exercises];
                                      const sets = [...next[exIdx].sets];
                                      sets[setIdx] = { ...sets[setIdx], done: willBeDone };
                                      next[exIdx] = { ...next[exIdx], sets };
                                      return { ...curr, exercises: next };
                                    });
                                    if (willBeDone) setRestSeconds(90);
                                  }}
                                  className={`px-2 py-1 rounded-lg text-[10px] font-bold transition ${
                                    st.done
                                      ? 'bg-emerald-500 text-slate-950'
                                      : 'bg-white/10 text-slate-300 hover:bg-emerald-500/30'
                                  }`}
                                >
                                  {st.done ? 'Done' : 'Check'}
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  <input
                    type="text"
                    placeholder="Workout notes (energy level, form cues...)"
                    value={activeWorkout.notes}
                    onChange={(e) => setActiveWorkout({ ...activeWorkout, notes: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none"
                  />
                </div>
              ) : (
                /* Planned Workouts Builder & Launcher */
                <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-white">Planned Workout Splits</h2>
                      <p className="text-[11px] text-slate-400">
                        Select, add, edit, or delete splits. Weekdays automatically sync with Calendar (Dumbbell icon).
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleSyncAllSplitsToCalendar}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 text-xs font-semibold text-indigo-300"
                      >
                        <Calendar className="w-3.5 h-3.5" /> Sync All to Calendar
                      </button>
                      {selectedPlan && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditPlanName(selectedPlan.name);
                              setEditPlanDays(selectedPlan.dayLabel);
                              setEditingPlan((v) => !v);
                            }}
                            title="Edit Split Name & Days"
                            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePlan(selectedPlan.id)}
                            title="Delete Split"
                            className="p-2 rounded-xl bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => startWorkoutFromPlan(selectedPlan)}
                            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-bold text-slate-950 transition"
                          >
                            <Play className="w-3.5 h-3.5" /> Start "{selectedPlan.name.split('(')[0].trim()}"
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Inline Edit Split Name & Days */}
                  {editingPlan && selectedPlan && (
                    <form
                      onSubmit={handleUpdatePlanMeta}
                      className="p-3 rounded-xl bg-[#0B0D12] border border-indigo-500/30 flex flex-wrap items-center gap-2"
                    >
                      <input
                        type="text"
                        value={editPlanName}
                        onChange={(e) => setEditPlanName(e.target.value)}
                        placeholder="Split name"
                        className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={editPlanDays}
                        onChange={(e) => setEditPlanDays(e.target.value)}
                        placeholder="Days (e.g., Mon / Thu)"
                        className="w-36 px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 rounded-lg bg-emerald-500 text-xs font-bold text-slate-950"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingPlan(false)}
                        className="px-2.5 py-1.5 rounded-lg bg-white/5 text-xs text-slate-300"
                      >
                        Cancel
                      </button>
                    </form>
                  )}

                  {/* Plan Selector Pills */}
                  <div className="flex flex-wrap gap-1.5">
                    {db.workoutPlans.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedPlanId(p.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                          selectedPlan?.id === p.id
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                            : 'bg-[#0B0D12] border-white/8 text-slate-400 hover:text-white'
                        }`}
                      >
                        {p.name} <span className="text-[10px] opacity-60">({p.dayLabel})</span>
                      </button>
                    ))}
                  </div>

                  {/* Selected Plan Exercises */}
                  {selectedPlan && (
                    <div className="space-y-2">
                      {selectedPlan.exercises.map((ex) => (
                        <div
                          key={ex.id}
                          className="px-3 py-2.5 rounded-xl bg-[#0B0D12] border border-white/6 flex items-center justify-between gap-2"
                        >
                          <div>
                            <div className="text-xs font-semibold text-white">{ex.name}</div>
                            <div className="text-[10px] text-slate-400">
                              {ex.muscleGroup} · {ex.targetSets} sets × {ex.targetReps} reps
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveExerciseFromPlan(selectedPlan.id, ex.id)}
                            className="p-1 rounded-lg text-slate-500 hover:text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}

                      {/* Add Exercise to Selected Plan */}
                      <form onSubmit={handleAddExerciseToPlan} className="grid grid-cols-12 gap-2 pt-2">
                        <input
                          type="text"
                          placeholder="Add exercise (e.g., Deadlift)"
                          value={newExName}
                          onChange={(e) => setNewExName(e.target.value)}
                          className="col-span-12 sm:col-span-4 px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white placeholder:text-slate-500"
                        />
                        <input
                          type="text"
                          placeholder="Muscle"
                          value={newExGroup}
                          onChange={(e) => setNewExGroup(e.target.value)}
                          className="col-span-4 sm:col-span-3 px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                        />
                        <input
                          type="number"
                          min={1}
                          value={newExSets}
                          onChange={(e) => setNewExSets(Number(e.target.value))}
                          title="Target sets"
                          className="col-span-3 sm:col-span-2 px-2 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
                        />
                        <input
                          type="text"
                          placeholder="Reps"
                          value={newExReps}
                          onChange={(e) => setNewExReps(e.target.value)}
                          className="col-span-3 sm:col-span-2 px-2 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
                        />
                        <button
                          type="submit"
                          disabled={!newExName.trim()}
                          className="col-span-2 sm:col-span-1 flex items-center justify-center rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </form>
                    </div>
                  )}

                  {/* Create New Planned Workout Split with Clickable Weekday Pills */}
                  <form onSubmit={handleAddPlan} className="pt-3 border-t border-white/8 space-y-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                      + Add New Planned Workout Split
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        placeholder="Split name (e.g., Arms & Core, Upper Body)"
                        value={newPlanName}
                        onChange={(e) => setNewPlanName(e.target.value)}
                        className="flex-1 min-w-[180px] px-3 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white placeholder:text-slate-500"
                      />
                      <div className="flex flex-wrap gap-1">
                        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => {
                          const active = newPlanDays.toLowerCase().includes(day.toLowerCase());
                          return (
                            <button
                              key={day}
                              type="button"
                              onClick={() => {
                                const parts = newPlanDays
                                  .split(/[/,\s]+/)
                                  .map((s) => s.trim())
                                  .filter(Boolean);
                                const next = active
                                  ? parts.filter((p) => p.toLowerCase() !== day.toLowerCase())
                                  : [...parts, day];
                                setNewPlanDays(next.join(' / '));
                              }}
                              className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition ${
                                active
                                  ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                                  : 'bg-[#0B0D12] border-white/10 text-slate-400 hover:text-white'
                              }`}
                            >
                              {day}
                            </button>
                          );
                        })}
                      </div>
                      <button
                        type="submit"
                        disabled={!newPlanName.trim()}
                        className="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-55 text-xs font-bold text-slate-950"
                      >
                        + Add Split
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Recent Workout History */}
              <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Recent Gym Sessions ({db.workoutSessions.length})
                </h3>
                {db.workoutSessions.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4">No workouts logged yet. Start a planned split above!</p>
                ) : (
                  <div className="space-y-2">
                    {db.workoutSessions.slice(0, 8).map((s) => (
                      <div
                        key={s.id}
                        className="p-3 rounded-xl bg-[#0B0D12] border border-white/6 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div>
                          <div className="text-xs font-semibold text-white">{s.planName}</div>
                          <div className="text-[10px] text-slate-400 font-mono-num">
                            {s.date} · {s.durationMin} min · {s.exercises.length} exercises
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 text-xs font-mono-num font-bold">
                            {s.totalVolumeKg.toLocaleString()} kg vol
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteWorkoutSession(s.id)}
                            title="Delete session"
                            className="p-1 text-slate-500 hover:text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right 4 cols: Body Weight Tracker + Exercise PRs */}
            <div className="lg:col-span-4 space-y-4">
              <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-300">
                    <Scale className="w-3.5 h-3.5 text-indigo-400" /> Body Weight Tracker
                  </div>
                  {latestWeight && (
                    <span className="text-sm font-mono-num font-extrabold text-white">
                      {latestWeight.weightKg} kg
                      {weightDelta !== null && (
                        <span
                          className={`ml-1.5 text-[10px] ${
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

                <form onSubmit={handleLogBodyWeight} className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      value={weightDate}
                      onChange={(e) => setWeightDate(e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
                    />
                    <input
                      type="number"
                      step="0.1"
                      placeholder="Weight (kg)"
                      value={weightInput}
                      onChange={(e) => setWeightInput(e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Note (optional)"
                    value={weightNote}
                    onChange={(e) => setWeightNote(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                  />
                  <button
                    type="submit"
                    disabled={!weightInput}
                    className="w-full py-1.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 disabled:opacity-40 text-xs font-semibold text-white"
                  >
                    + Log Weight
                  </button>
                </form>

                {db.bodyWeights.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-white/6 max-h-48 overflow-y-auto">
                    {db.bodyWeights.slice(0, 12).map((bw) => (
                      <div key={bw.id} className="flex items-center justify-between gap-2 text-[11px] text-slate-300">
                        {editingWeightId === bw.id ? (
                          <div className="flex items-center gap-1 w-full">
                            <input
                              type="date"
                              value={editWeightDate}
                              onChange={(e) => setEditWeightDate(e.target.value)}
                              className="px-1.5 py-0.5 rounded bg-[#0B0D12] border border-white/10 text-[10px] font-mono-num text-white w-24"
                            />
                            <input
                              type="number"
                              step="0.1"
                              value={editWeightVal}
                              onChange={(e) => setEditWeightVal(e.target.value)}
                              className="px-1.5 py-0.5 rounded bg-[#0B0D12] border border-white/10 text-[10px] font-mono-num text-white w-14"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveEditedWeight(bw.id)}
                              className="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 font-bold text-[10px]"
                            >
                              Save
                            </button>
                          </div>
                        ) : (
                          <>
                            <span className="font-mono-num text-slate-400">{bw.date}</span>
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono-num font-bold text-white">{bw.weightKg} kg</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingWeightId(bw.id);
                                  setEditWeightVal(String(bw.weightKg));
                                  setEditWeightDate(bw.date);
                                }}
                                className="p-0.5 text-slate-400 hover:text-indigo-300"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteWeight(bw.id)}
                                className="p-0.5 text-slate-400 hover:text-rose-400"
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

              <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                  <Trophy className="w-3.5 h-3.5" /> Personal Records (PRs)
                </div>
                {exercisePRs.length === 0 ? (
                  <p className="text-xs text-slate-500">Complete a workout with weights to unlock PR tracking.</p>
                ) : (
                  <div className="space-y-1.5">
                    {exercisePRs.slice(0, 8).map((pr) => (
                      <div
                        key={pr.name}
                        className="p-2 rounded-xl bg-[#0B0D12] border border-white/6 flex items-center justify-between text-xs"
                      >
                        <span className="text-slate-200 truncate">{pr.name}</span>
                        <span className="font-mono-num font-bold text-amber-300 shrink-0">
                          {pr.weightKg} kg × {pr.reps}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 3: RUNNING LOG ================= */}
        {tab === 'running' && (
          <div className="space-y-5">
            {/* KPI + Monthly Goal */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-2xl bg-[#12151E] border border-white/8 p-3.5">
                <div className="text-[10px] uppercase text-slate-400 font-bold">This Month</div>
                <div className="text-lg font-mono-num font-extrabold text-cyan-300 mt-1">
                  {runStats.monthKm.toFixed(1)} km
                </div>
                <div className="text-[10px] text-slate-500">
                  Goal: {db.monthlyRunGoalKm} km ({Math.min(100, Math.round((runStats.monthKm / Math.max(1, db.monthlyRunGoalKm)) * 100))}%)
                </div>
              </div>
              <div className="rounded-2xl bg-[#12151E] border border-white/8 p-3.5">
                <div className="text-[10px] uppercase text-slate-400 font-bold">All-Time Distance</div>
                <div className="text-lg font-mono-num font-extrabold text-white mt-1">
                  {runStats.totalKm.toFixed(1)} km
                </div>
                <div className="text-[10px] text-slate-500">{runStats.count} runs logged</div>
              </div>
              <div className="rounded-2xl bg-[#12151E] border border-white/8 p-3.5">
                <div className="text-[10px] uppercase text-slate-400 font-bold">Avg Pace</div>
                <div className="text-lg font-mono-num font-extrabold text-emerald-300 mt-1">
                  {formatPace(runStats.avgPace)}
                </div>
              </div>
              <div className="rounded-2xl bg-[#12151E] border border-white/8 p-3.5">
                <div className="text-[10px] uppercase text-slate-400 font-bold">Longest Run</div>
                <div className="text-lg font-mono-num font-extrabold text-amber-300 mt-1">
                  {runStats.longestKm.toFixed(1)} km
                </div>
              </div>
            </div>

            {/* Log New Run Form */}
            <form
              onSubmit={handleAddRun}
              className="rounded-2xl bg-[#12151E] border border-white/8 p-4 grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end"
            >
              <div className="col-span-1 sm:col-span-2">
                <label className="text-[10px] text-slate-400 block mb-1">Date</label>
                <input
                  type="date"
                  value={runDate}
                  onChange={(e) => setRunDate(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
                />
              </div>
              <div className="col-span-1 sm:col-span-2">
                <label className="text-[10px] text-slate-400 block mb-1">Distance (km)</label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="5.0"
                  value={runDist}
                  onChange={(e) => setRunDist(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
                />
              </div>
              <div className="col-span-1 sm:col-span-2">
                <label className="text-[10px] text-slate-400 block mb-1">Duration (min)</label>
                <input
                  type="number"
                  step="0.5"
                  placeholder="28"
                  value={runDur}
                  onChange={(e) => setRunDur(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
                />
              </div>
              <div className="col-span-1 sm:col-span-2">
                <label className="text-[10px] text-slate-400 block mb-1">Effort</label>
                <select
                  value={runEffort}
                  onChange={(e) => setRunEffort(e.target.value as 'easy' | 'moderate' | 'hard')}
                  className="w-full px-2.5 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                >
                  <option value="easy" className="bg-[#12151E]">Easy</option>
                  <option value="moderate" className="bg-[#12151E]">Moderate</option>
                  <option value="hard" className="bg-[#12151E]">Hard / Tempo</option>
                </select>
              </div>
              <div className="col-span-2 sm:col-span-2">
                <label className="text-[10px] text-slate-400 block mb-1">Route / Place</label>
                <input
                  type="text"
                  placeholder="Park loop..."
                  value={runRoute}
                  onChange={(e) => setRunRoute(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                />
              </div>
              <div className="col-span-2 sm:col-span-2">
                <button
                  type="submit"
                  disabled={!runDist || !runDur}
                  className="w-full py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-xs font-bold text-slate-950"
                >
                  + Log Run
                </button>
              </div>
            </form>

            {/* Runs History */}
            <div className="rounded-2xl bg-[#12151E] border border-white/8 divide-y divide-white/6 overflow-hidden">
              {db.runs.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-10">
                  No runs logged yet. Record your first run above!
                </p>
              ) : (
                db.runs.map((r) => (
                  <div
                    key={r.id}
                    className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 hover:bg-white/[0.02]"
                  >
                    <div>
                      <div className="text-xs font-bold text-white font-mono-num">
                        {r.distanceKm} km · {r.durationMin} min{' '}
                        <span className="text-cyan-300 ml-1">({formatPace(r.paceMinPerKm)})</span>
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {r.date} {r.route ? `· ${r.route}` : ''} ·{' '}
                        <span className="capitalize">{r.effort}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteRun(r.id)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {toast && (
        <div className="fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-emerald-500 text-slate-950 font-semibold text-xs shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
};
