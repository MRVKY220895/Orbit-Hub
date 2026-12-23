import { toMuscleDisplayName } from './exerciseCatalog';
import type {
  BodyWeightEntry,
  HabitItem,
  HabitsDatabase,
  RunLog,
  WeekdayShort,
  WorkoutPlan,
  WorkoutSession,
} from './types';

export const WEEKDAYS_MON_FIRST: WeekdayShort[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const PLATE_SIZES_KG = [25, 20, 15, 10, 5, 2.5, 1.25] as const;

export function getWeekdayShort(d: Date): WeekdayShort {
  const js = d.getDay(); // 0 Sun .. 6 Sat
  return js === 0 ? 'Sun' : WEEKDAYS_MON_FIRST[js - 1];
}

export function dateKeyOffset(daysDelta: number, base = new Date()): string {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + daysDelta);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function startOfWeekDateKey(base = new Date()): string {
  const js = base.getDay();
  const offset = js === 0 ? -6 : 1 - js; // Monday start
  return dateKeyOffset(offset, base);
}

/** Epley estimated 1-Rep Max (1RM) in kg. */
export function estimate1RM(weightKg: number, reps: number): number {
  if (!Number.isFinite(weightKg) || weightKg <= 0) return 0;
  if (!Number.isFinite(reps) || reps <= 0) return 0;
  if (reps === 1) return Math.round(weightKg * 10) / 10;
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}

/** Computes progressive overload % versus the most recent prior session of the same split. */
export function computeSessionOverloadPct(
  currentVolumeKg: number,
  planName: string,
  priorSessions: WorkoutSession[],
  splitId?: string
): number | undefined {
  if (currentVolumeKg <= 0) return undefined;
  const target = priorSessions.find((s) =>
    splitId && s.splitId
      ? s.splitId === splitId
      : s.planName.toLowerCase() === planName.toLowerCase()
  );
  if (!target || target.totalVolumeKg <= 0) return undefined;
  const pct = ((currentVolumeKg - target.totalVolumeKg) / target.totalVolumeKg) * 100;
  return Math.round(pct * 10) / 10;
}

export function inferDefaultWeeklySchedule(plans: WorkoutPlan[]): Record<WeekdayShort, string> {
  const schedule: Record<WeekdayShort, string> = {
    Mon: 'rest',
    Tue: 'rest',
    Wed: 'rest',
    Thu: 'rest',
    Fri: 'rest',
    Sat: 'rest',
    Sun: 'rest',
  };
  for (const plan of plans) {
    const lower = (plan.dayLabel || '').toLowerCase();
    for (const day of WEEKDAYS_MON_FIRST) {
      if (lower.includes(day.toLowerCase())) {
        schedule[day] = plan.id;
      }
    }
  }
  return schedule;
}

export function getEffectiveWeeklySchedule(db: Pick<HabitsDatabase, 'workoutPlans' | 'weeklySchedule'>): Record<WeekdayShort, string> {
  const inferred = inferDefaultWeeklySchedule(db.workoutPlans);
  if (!db.weeklySchedule) return inferred;
  const out = { ...inferred };
  for (const day of WEEKDAYS_MON_FIRST) {
    const val = db.weeklySchedule[day];
    if (!val) continue;
    if (val === 'rest' || db.workoutPlans.some((p) => p.id === val)) {
      out[day] = val;
    }
  }
  return out;
}

export function formatDayLabelFromSchedule(
  planId: string,
  schedule: Partial<Record<WeekdayShort, string>>
): string {
  const days = WEEKDAYS_MON_FIRST.filter((d) => schedule[d] === planId);
  return days.length > 0 ? days.join(' / ') : 'Flexible';
}

export function getShortSplitName(plan?: WorkoutPlan): string {
  if (!plan) return 'Rest';
  if (plan.shortName?.trim()) return plan.shortName.trim();
  const first = plan.name.split(/[\s(]/)[0]?.trim();
  return first ? first.slice(0, 10) : 'Lift';
}

export interface ExercisePRRecord {
  name: string;
  weightKg: number;
  reps: number;
  est1RM: number;
  date: string;
}

export interface ExerciseProgressPoint {
  date: string;
  label: string;
  est1RM: number;
  bestWeightKg: number;
  bestReps: number;
  volumeKg: number;
}

export function computeExerciseRecords(sessions: WorkoutSession[]): {
  prs: ExercisePRRecord[];
  lastSummaryMap: Map<string, string>;
  lastSetsMap: Map<string, Array<{ weightKg: number; reps: number }>>;
  historyByExercise: Map<string, ExerciseProgressPoint[]>;
} {
  const bestMap = new Map<string, ExercisePRRecord>();
  const lastSummaryMap = new Map<string, string>();
  const lastSetsMap = new Map<string, Array<{ weightKg: number; reps: number }>>();
  const historyMap = new Map<string, ExerciseProgressPoint[]>();

  // Sessions are stored newest-first; sort ascending for chronological charts
  const sortedAsc = [...sessions].sort((a, b) => a.date.localeCompare(b.date));
  const sortedDesc = [...sortedAsc].reverse();

  for (const sess of sortedDesc) {
    for (const ex of sess.exercises) {
      const doneSets = ex.sets.filter((st) => st.done && st.reps > 0);
      if (doneSets.length > 0 && !lastSummaryMap.has(ex.exerciseName)) {
        lastSummaryMap.set(
          ex.exerciseName,
          `${doneSets.map((st) => `${st.weightKg}kg×${st.reps}`).join(', ')} (${sess.date.slice(5)})`
        );
        lastSetsMap.set(
          ex.exerciseName,
          doneSets.map((st) => ({ weightKg: st.weightKg, reps: st.reps }))
        );
      }
    }
  }

  for (const sess of sortedAsc) {
    for (const ex of sess.exercises) {
      let best1RM = 0;
      let bestWeight = 0;
      let bestReps = 0;
      let volume = 0;
      for (const st of ex.sets) {
        if (!st.done) continue;
        volume += st.weightKg * st.reps;
        const orm = estimate1RM(st.weightKg, st.reps);
        if (orm > best1RM || (orm === best1RM && st.weightKg > bestWeight)) {
          best1RM = orm;
          bestWeight = st.weightKg;
          bestReps = st.reps;
        }
        if (st.weightKg > 0) {
          const prev = bestMap.get(ex.exerciseName);
          if (
            !prev ||
            st.weightKg > prev.weightKg ||
            (st.weightKg === prev.weightKg && st.reps > prev.reps) ||
            (orm > prev.est1RM && st.weightKg >= prev.weightKg)
          ) {
            bestMap.set(ex.exerciseName, {
              name: ex.exerciseName,
              weightKg: st.weightKg,
              reps: st.reps,
              est1RM: orm,
              date: sess.date,
            });
          }
        }
      }
      if (best1RM > 0) {
        const list = historyMap.get(ex.exerciseName) || [];
        list.push({
          date: sess.date,
          label: sess.date.slice(5),
          est1RM: best1RM,
          bestWeightKg: bestWeight,
          bestReps,
          volumeKg: Math.round(volume),
        });
        historyMap.set(ex.exerciseName, list);
      }
    }
  }

  return {
    prs: Array.from(bestMap.values()).sort((a, b) => b.est1RM - a.est1RM || b.weightKg - a.weightKg),
    lastSummaryMap,
    lastSetsMap,
    historyByExercise: historyMap,
  };
}

export interface MuscleBalanceRow {
  muscle: string;
  sets: number;
  volumeKg: number;
  sharePct: number;
}

export interface MuscleRecoveryRow {
  muscle: string;
  daysSince: number | null;
  lastDate: string | null;
  status: 'ready' | 'recovering' | 'due';
  label: string;
}

const MAJOR_MUSCLES = ['Chest', 'Back', 'Shoulders', 'Quads', 'Hamstrings', 'Biceps', 'Triceps', 'Core'];

function resolveExerciseMuscle(
  exerciseName: string,
  explicitMuscle: string | undefined,
  plans: WorkoutPlan[]
): string {
  if (explicitMuscle) return toMuscleDisplayName(explicitMuscle);
  const lower = exerciseName.toLowerCase();
  for (const p of plans) {
    const match = p.exercises.find((e) => e.name.toLowerCase() === lower);
    if (match?.muscleGroup) return toMuscleDisplayName(match.muscleGroup);
  }
  if (/(bench|chest|fly|pushup|crossover)/.test(lower)) return 'Chest';
  if (/(pull|row|lat|deadlift|shrug|back)/.test(lower)) return 'Back';
  if (/(shoulder|lateral|press|delt)/.test(lower)) return 'Shoulders';
  if (/(squat|lunge|quad|leg press|leg ext)/.test(lower)) return 'Quads';
  if (/(rdl|romanian|hamstring|leg curl)/.test(lower)) return 'Hamstrings';
  if (/(bicep|curl)/.test(lower)) return 'Biceps';
  if (/(tricep|skullcrusher|pushdown|dip)/.test(lower)) return 'Triceps';
  if (/(plank|crunch|leg raise|ab|core)/.test(lower)) return 'Core';
  return 'Other';
}

export function computeMuscleGroupBalance(
  sessions: WorkoutSession[],
  plans: WorkoutPlan[],
  cutoffDate?: string
): MuscleBalanceRow[] {
  const counts = new Map<string, { sets: number; volumeKg: number }>();
  let totalSets = 0;
  for (const s of sessions) {
    if (cutoffDate && s.date < cutoffDate) continue;
    for (const ex of s.exercises) {
      const doneSets = ex.sets.filter((st) => st.done && st.type !== 'W');
      if (doneSets.length === 0) continue;
      const muscle = resolveExerciseMuscle(ex.exerciseName, ex.muscleGroup, plans);
      const vol = doneSets.reduce((sum, st) => sum + st.weightKg * st.reps, 0);
      const cur = counts.get(muscle) || { sets: 0, volumeKg: 0 };
      counts.set(muscle, { sets: cur.sets + doneSets.length, volumeKg: cur.volumeKg + vol });
      totalSets += doneSets.length;
    }
  }
  return Array.from(counts.entries())
    .map(([muscle, data]) => ({
      muscle,
      sets: data.sets,
      volumeKg: Math.round(data.volumeKg),
      sharePct: totalSets > 0 ? Math.round((data.sets / totalSets) * 100) : 0,
    }))
    .sort((a, b) => b.sets - a.sets);
}

export function computeMuscleRecovery(
  sessions: WorkoutSession[],
  plans: WorkoutPlan[],
  now = new Date()
): MuscleRecoveryRow[] {
  const lastTrained = new Map<string, string>();
  const sortedDesc = [...sessions].sort((a, b) => b.date.localeCompare(a.date));
  for (const s of sortedDesc) {
    for (const ex of s.exercises) {
      if (!ex.sets.some((st) => st.done)) continue;
      const m = resolveExerciseMuscle(ex.exerciseName, ex.muscleGroup, plans);
      if (!lastTrained.has(m)) lastTrained.set(m, s.date);
    }
  }
  const todayMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return MAJOR_MUSCLES.map((muscle) => {
    const last = lastTrained.get(muscle) || null;
    if (!last) {
      return { muscle, daysSince: null, lastDate: null, status: 'due', label: 'Ready' };
    }
    const lastDateMs = new Date(`${last}T00:00:00`).getTime();
    const diff = Math.max(0, Math.round((todayMs - lastDateMs) / 86_400_000));
    if (diff <= 1) {
      return { muscle, daysSince: diff, lastDate: last, status: 'recovering', label: diff === 0 ? 'Trained today' : '1d rest' };
    }
    if (diff >= 5) {
      return { muscle, daysSince: diff, lastDate: last, status: 'due', label: `${diff}d ago` };
    }
    return { muscle, daysSince: diff, lastDate: last, status: 'ready', label: `${diff}d ago` };
  });
}

export interface WeightTrendPoint {
  date: string;
  label: string;
  weightKg: number;
  rollingAvg7: number;
}

export interface BodyWeightAnalytics {
  latestKg: number | null;
  deltaVsPrev: number | null;
  deltaTotal: number | null;
  bmi: number | null;
  bmiCategory: string | null;
  kgToGoal: number | null;
  points: WeightTrendPoint[];
}

export function computeBodyWeightAnalytics(
  entries: BodyWeightEntry[],
  heightCm?: number,
  goalWeightKg?: number
): BodyWeightAnalytics {
  const sortedAsc = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  if (sortedAsc.length === 0) {
    return {
      latestKg: null,
      deltaVsPrev: null,
      deltaTotal: null,
      bmi: null,
      bmiCategory: null,
      kgToGoal: null,
      points: [],
    };
  }
  const latest = sortedAsc[sortedAsc.length - 1];
  const prev = sortedAsc.length > 1 ? sortedAsc[sortedAsc.length - 2] : null;
  const first = sortedAsc[0];

  const points: WeightTrendPoint[] = sortedAsc.map((entry, idx) => {
    const startIdx = Math.max(0, idx - 6);
    const slice = sortedAsc.slice(startIdx, idx + 1);
    const avg = slice.reduce((sum, x) => sum + x.weightKg, 0) / slice.length;
    return {
      date: entry.date,
      label: entry.date.slice(5),
      weightKg: entry.weightKg,
      rollingAvg7: Math.round(avg * 100) / 100,
    };
  });

  let bmi: number | null = null;
  let bmiCategory: string | null = null;
  if (heightCm && heightCm >= 100 && heightCm <= 260) {
    const m = heightCm / 100;
    bmi = Math.round((latest.weightKg / (m * m)) * 10) / 10;
    if (bmi < 18.5) bmiCategory = 'Underweight';
    else if (bmi < 25) bmiCategory = 'Healthy';
    else if (bmi < 30) bmiCategory = 'Overweight';
    else bmiCategory = 'High';
  }

  return {
    latestKg: latest.weightKg,
    deltaVsPrev: prev ? Math.round((latest.weightKg - prev.weightKg) * 10) / 10 : null,
    deltaTotal: sortedAsc.length > 1 ? Math.round((latest.weightKg - first.weightKg) * 10) / 10 : null,
    bmi,
    bmiCategory,
    kgToGoal:
      goalWeightKg && goalWeightKg > 0
        ? Math.round((latest.weightKg - goalWeightKg) * 10) / 10
        : null,
    points,
  };
}

export interface WeeklyVolumePoint {
  weekKey: string;
  label: string;
  volumeKg: number;
  sessions: number;
  runKm: number;
  activeMin: number;
}

export function computeWeeklyTrend(
  sessions: WorkoutSession[],
  runs: RunLog[],
  weeks = 8,
  now = new Date()
): WeeklyVolumePoint[] {
  const buckets = new Map<string, WeeklyVolumePoint>();
  const currentMon = new Date(`${startOfWeekDateKey(now)}T00:00:00`);
  for (let i = weeks - 1; i >= 0; i--) {
    const d = new Date(currentMon.getFullYear(), currentMon.getMonth(), currentMon.getDate() - i * 7);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    buckets.set(key, {
      weekKey: key,
      label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
      volumeKg: 0,
      sessions: 0,
      runKm: 0,
      activeMin: 0,
    });
  }
  const bucketFor = (dateStr: string): WeeklyVolumePoint | undefined => {
    const d = new Date(`${dateStr}T00:00:00`);
    if (Number.isNaN(d.getTime())) return undefined;
    return buckets.get(startOfWeekDateKey(d));
  };
  for (const s of sessions) {
    const b = bucketFor(s.date);
    if (!b) continue;
    b.volumeKg += s.totalVolumeKg;
    b.sessions += 1;
    b.activeMin += s.durationMin;
  }
  for (const r of runs) {
    const b = bucketFor(r.date);
    if (!b) continue;
    b.runKm = Math.round((b.runKm + r.distanceKm) * 10) / 10;
    b.activeMin += Math.round(r.durationMin);
  }
  return Array.from(buckets.values());
}

export interface HabitAdherenceRow {
  id: string;
  name: string;
  color: string;
  completedCount: number;
  expectedCount: number;
  ratePct: number;
}

export function computeFitnessScore(opts: {
  habits: HabitItem[];
  sessions: WorkoutSession[];
  runs: RunLog[];
  weeklyWorkoutsGoal?: number;
  weeklyRunGoalKm?: number;
  now?: Date;
}): {
  score: number;
  habitAdherencePct: number;
  workoutGoalPct: number;
  runGoalPct: number;
  activeMinutesThisWeek: number;
  workoutsThisWeek: number;
  runKmThisWeek: number;
  habitRows: HabitAdherenceRow[];
} {
  const now = opts.now || new Date();
  const weekStart = startOfWeekDateKey(now);
  const cutoff30 = dateKeyOffset(-29, now);

  const workoutsThisWeek = opts.sessions.filter((s) => s.date >= weekStart).length;
  const runKmThisWeek =
    Math.round(opts.runs.filter((r) => r.date >= weekStart).reduce((sum, r) => sum + r.distanceKm, 0) * 10) / 10;
  const activeMinutesThisWeek =
    opts.sessions.filter((s) => s.date >= weekStart).reduce((sum, s) => sum + s.durationMin, 0) +
    Math.round(opts.runs.filter((r) => r.date >= weekStart).reduce((sum, r) => sum + r.durationMin, 0));

  const wGoal = Math.max(1, opts.weeklyWorkoutsGoal || 4);
  const rGoal = Math.max(1, opts.weeklyRunGoalKm || 12);
  const workoutGoalPct = Math.min(100, Math.round((workoutsThisWeek / wGoal) * 100));
  const runGoalPct = Math.min(100, Math.round((runKmThisWeek / rGoal) * 100));

  const habitRows: HabitAdherenceRow[] = opts.habits.map((h) => {
    const completedCount = h.completedDates.filter((d) => d >= cutoff30).length;
    const expectedCount = Math.max(1, Math.round((h.targetPerWeek / 7) * 30));
    const ratePct = Math.min(100, Math.round((completedCount / expectedCount) * 100));
    return { id: h.id, name: h.name, color: h.color, completedCount, expectedCount, ratePct };
  });

  const habitAdherencePct =
    habitRows.length > 0
      ? Math.round(habitRows.reduce((sum, r) => sum + r.ratePct, 0) / habitRows.length)
      : workoutGoalPct;

  const hasRuns = opts.runs.length > 0;
  const score = hasRuns
    ? Math.round(workoutGoalPct * 0.4 + habitAdherencePct * 0.35 + runGoalPct * 0.25)
    : Math.round(workoutGoalPct * 0.55 + habitAdherencePct * 0.45);

  return {
    score: Math.min(100, Math.max(0, score)),
    habitAdherencePct,
    workoutGoalPct,
    runGoalPct,
    activeMinutesThisWeek,
    workoutsThisWeek,
    runKmThisWeek,
    habitRows: habitRows.sort((a, b) => b.ratePct - a.ratePct),
  };
}

export interface PlateBreakdown {
  targetKg: number;
  barKg: number;
  perSideKg: number;
  platesPerSide: Array<{ kg: number; count: number }>;
  achievedKg: number;
  remainderPerSideKg: number;
}

export function computePlateBreakdown(targetKg: number, barKg = 20): PlateBreakdown {
  const safeTarget = Number.isFinite(targetKg) && targetKg > 0 ? targetKg : 0;
  const safeBar = Number.isFinite(barKg) && barKg >= 0 ? barKg : 20;
  if (safeTarget <= safeBar) {
    return {
      targetKg: safeTarget,
      barKg: safeBar,
      perSideKg: 0,
      platesPerSide: [],
      achievedKg: safeBar,
      remainderPerSideKg: 0,
    };
  }
  let remaining = Math.round(((safeTarget - safeBar) / 2) * 100) / 100;
  const platesPerSide: Array<{ kg: number; count: number }> = [];
  for (const plate of PLATE_SIZES_KG) {
    const count = Math.floor((remaining + 1e-6) / plate);
    if (count > 0) {
      platesPerSide.push({ kg: plate, count });
      remaining = Math.round((remaining - count * plate) * 100) / 100;
    }
  }
  const achievedPerSide = platesPerSide.reduce((s, p) => s + p.kg * p.count, 0);
  return {
    targetKg: safeTarget,
    barKg: safeBar,
    perSideKg: Math.round(((safeTarget - safeBar) / 2) * 100) / 100,
    platesPerSide,
    achievedKg: Math.round((safeBar + achievedPerSide * 2) * 100) / 100,
    remainderPerSideKg: remaining,
  };
}
