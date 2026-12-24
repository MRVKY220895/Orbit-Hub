import {
  WEEKDAYS_MON_FIRST,
  dateKeyOffset,
  startOfWeekDateKey,
} from './fitnessAnalytics';
import type {
  ActivityLevel,
  FitnessGoalType,
  FitnessPlanTargets,
  HabitsDatabase,
  WeekdayShort,
  WorkoutPlan,
} from './types';

export const FITNESS_GOAL_META: Record<
  FitnessGoalType,
  {
    label: string;
    shortLabel: string;
    tagline: string;
    defaultDeltaKgPerWk: number;
    defaultWorkouts: number;
    defaultRunKm: number;
    defaultActiveMin: number;
    defaultSteps: number;
    proteinPerKg: number;
    calorieAdjust: number;
    blueprint: string;
  }
> = {
  fat_loss: {
    label: 'Fat Loss',
    shortLabel: 'Cut',
    tagline: 'Preserve lean muscle while hitting a steady sustainable deficit',
    defaultDeltaKgPerWk: -0.45,
    defaultWorkouts: 4,
    defaultRunKm: 15,
    defaultActiveMin: 210,
    defaultSteps: 10000,
    proteinPerKg: 2.0,
    calorieAdjust: -450,
    blueprint: '4d Lifting + 2–3 Cardio/Walk Sessions',
  },
  muscle_gain: {
    label: 'Muscle Gain',
    shortLabel: 'Lean Bulk',
    tagline: 'Progressive overload surplus focused on hypertrophy & recovery',
    defaultDeltaKgPerWk: 0.25,
    defaultWorkouts: 5,
    defaultRunKm: 6,
    defaultActiveMin: 210,
    defaultSteps: 8000,
    proteinPerKg: 1.8,
    calorieAdjust: 250,
    blueprint: '5d Hypertrophy Split + Light Recovery Walks',
  },
  recomp: {
    label: 'Body Recomp',
    shortLabel: 'Recomp',
    tagline: 'Build strength & shed fat simultaneously near maintenance',
    defaultDeltaKgPerWk: 0,
    defaultWorkouts: 4,
    defaultRunKm: 10,
    defaultActiveMin: 180,
    defaultSteps: 9000,
    proteinPerKg: 2.0,
    calorieAdjust: -50,
    blueprint: '4d Progressive Lifting + Moderate Zone-2 Cardio',
  },
  strength: {
    label: 'Peak Strength',
    shortLabel: 'Strength',
    tagline: 'Prioritize compound lifts, high recovery, and progressive 1RM',
    defaultDeltaKgPerWk: 0.1,
    defaultWorkouts: 4,
    defaultRunKm: 5,
    defaultActiveMin: 180,
    defaultSteps: 7500,
    proteinPerKg: 1.8,
    calorieAdjust: 100,
    blueprint: '4d Heavy Compound Focus + Mobility Days',
  },
  endurance: {
    label: 'Endurance & Run',
    shortLabel: 'Endurance',
    tagline: 'Build aerobic engine, running mileage, and muscular stamina',
    defaultDeltaKgPerWk: -0.1,
    defaultWorkouts: 3,
    defaultRunKm: 25,
    defaultActiveMin: 240,
    defaultSteps: 10500,
    proteinPerKg: 1.6,
    calorieAdjust: 0,
    blueprint: '3d Full-Body Support + 3–4 Run Sessions',
  },
  general_health: {
    label: 'General Health',
    shortLabel: 'Wellness',
    tagline: 'Balanced energy, mobility, WHO active minutes, and consistency',
    defaultDeltaKgPerWk: 0,
    defaultWorkouts: 3,
    defaultRunKm: 10,
    defaultActiveMin: 150,
    defaultSteps: 8000,
    proteinPerKg: 1.5,
    calorieAdjust: 0,
    blueprint: '3d Balanced Lifting + Brisk Walks / Light Runs',
  },
};

const ACTIVITY_MULT: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
};

export interface DevisePlanInput {
  goalType: FitnessGoalType;
  currentWeightKg?: number;
  goalWeightKg?: number;
  heightCm?: number;
  age?: number;
  sex?: 'male' | 'female';
  activityLevel?: ActivityLevel;
  targetDate?: string;
  availablePlans: WorkoutPlan[];
  recentAvgWeeklyVolumeKg?: number;
  now?: Date;
}

export interface DevisedPlanResult {
  plan: FitnessPlanTargets;
  estimatedTdee: number;
  rationale: string;
  warning?: string;
}

function toLocalDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function buildSuggestedSchedule(
  plans: WorkoutPlan[],
  weeklyWorkouts: number
): Partial<Record<WeekdayShort, string>> {
  const out: Partial<Record<WeekdayShort, string>> = {
    Mon: 'rest',
    Tue: 'rest',
    Wed: 'rest',
    Thu: 'rest',
    Fri: 'rest',
    Sat: 'rest',
    Sun: 'rest',
  };
  if (plans.length === 0) return out;
  const slotsByCount: Record<number, WeekdayShort[]> = {
    1: ['Mon'],
    2: ['Mon', 'Thu'],
    3: ['Mon', 'Wed', 'Fri'],
    4: ['Mon', 'Tue', 'Thu', 'Fri'],
    5: ['Mon', 'Tue', 'Thu', 'Fri', 'Sat'],
    6: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    7: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  };
  const clamped = Math.min(7, Math.max(1, Math.round(weeklyWorkouts)));
  const activeDays = slotsByCount[clamped] || slotsByCount[4];
  activeDays.forEach((day, idx) => {
    out[day] = plans[idx % plans.length].id;
  });
  return out;
}

export function deviseFitnessPlan(input: DevisePlanInput): DevisedPlanResult {
  const meta = FITNESS_GOAL_META[input.goalType];
  const now = input.now || new Date();
  const todayKey = toLocalDateKey(now);
  const weight = input.currentWeightKg && input.currentWeightKg > 25 ? input.currentWeightKg : 72;
  const height = input.heightCm && input.heightCm >= 100 ? input.heightCm : 172;
  const age = input.age && input.age >= 13 && input.age <= 100 ? input.age : 28;
  const sex = input.sex || 'male';
  const activity = input.activityLevel || 'moderate';

  // Mifflin-St Jeor BMR
  const bmr =
    sex === 'female'
      ? 10 * weight + 6.25 * height - 5 * age - 161
      : 10 * weight + 6.25 * height - 5 * age + 5;
  const estimatedTdee = Math.round(bmr * ACTIVITY_MULT[activity]);

  let weeklyKgDelta = meta.defaultDeltaKgPerWk;
  let targetDate = input.targetDate?.trim() || undefined;
  let warning: string | undefined;

  if (input.goalWeightKg && input.goalWeightKg > 25 && input.currentWeightKg) {
    const diff = input.goalWeightKg - input.currentWeightKg;
    if (Math.abs(diff) < 0.3) {
      weeklyKgDelta = 0;
    } else if (targetDate) {
      const targetMs = new Date(`${targetDate}T00:00:00`).getTime();
      const todayMs = new Date(`${todayKey}T00:00:00`).getTime();
      const weeksAvail = Math.max(1, (targetMs - todayMs) / (7 * 86_400_000));
      const rawRate = diff / weeksAvail;
      // Clamp safe rate to [-1.0, +0.6] kg/wk while alerting user if aggressive
      if (rawRate < -0.9) {
        warning = `Target date requires ${rawRate.toFixed(2)} kg/wk loss — capped to safe -0.9 kg/wk pace.`;
        weeklyKgDelta = -0.9;
      } else if (rawRate > 0.55) {
        warning = `Target date requires +${rawRate.toFixed(2)} kg/wk gain — capped to lean +0.55 kg/wk pace.`;
        weeklyKgDelta = 0.55;
      } else {
        weeklyKgDelta = Math.round(rawRate * 100) / 100;
      }
    } else {
      // Auto-project target date from safe default rate aligned to direction of goal weight
      const dir = diff < 0 ? -1 : 1;
      const mag = Math.max(0.2, Math.abs(meta.defaultDeltaKgPerWk || 0.35));
      weeklyKgDelta = Math.round(dir * mag * 100) / 100;
      const projectedWeeks = Math.min(104, Math.max(2, Math.ceil(Math.abs(diff) / mag)));
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + projectedWeeks * 7);
      targetDate = toLocalDateKey(d);
    }
  } else if (!targetDate) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 84); // 12-week default block
    targetDate = toLocalDateKey(d);
  }

  // Daily calories from weekly kg delta (7700 kcal ≈ 1 kg)
  const kcalDelta = weeklyKgDelta !== 0 ? Math.round((weeklyKgDelta * 7700) / 7) : meta.calorieAdjust;
  const safeFloor = sex === 'female' ? 1250 : 1500;
  const rawCalories = estimatedTdee + kcalDelta;
  const dailyCaloriesKcal = Math.max(safeFloor, Math.round(rawCalories / 10) * 10);
  if (rawCalories < safeFloor && !warning) {
    warning = `Calories floored at ${safeFloor} kcal for safe recovery.`;
  }

  const dailyProteinG = Math.round(weight * meta.proteinPerKg);
  const dailyWaterL = Math.round((weight * 0.04 + (meta.defaultActiveMin >= 200 ? 0.4 : 0.2)) * 10) / 10;

  // Volume target: scale modestly (+8% progressive overload) from baseline if available, else estimate
  const baselineVol = input.recentAvgWeeklyVolumeKg && input.recentAvgWeeklyVolumeKg > 500
    ? input.recentAvgWeeklyVolumeKg
    : meta.defaultWorkouts * (input.goalType === 'strength' ? 4200 : 3500);
  const weeklyVolumeKg = Math.round((baselineVol * 1.08) / 100) * 100;

  const monthlyRunKm = Math.round(meta.defaultRunKm * 4.3);
  const suggestedSchedule = buildSuggestedSchedule(input.availablePlans, meta.defaultWorkouts);

  const plan: FitnessPlanTargets = {
    goalType: input.goalType,
    targetDate,
    weeklyWorkouts: meta.defaultWorkouts,
    weeklyRunKm: meta.defaultRunKm,
    monthlyRunKm,
    weeklyActiveMin: meta.defaultActiveMin,
    weeklyVolumeKg,
    dailySteps: meta.defaultSteps,
    dailyCaloriesKcal,
    dailyProteinG,
    dailyWaterL,
    weeklyKgDelta,
    startWeightKg: input.currentWeightKg,
    startDate: todayKey,
    splitBlueprint: meta.blueprint,
    suggestedSchedule,
    notes: `${meta.tagline}. Focus on ${dailyProteinG}g protein/day & ${meta.defaultWorkouts} structured lifts weekly.`,
    customized: false,
    updatedAt: new Date().toISOString(),
  };

  const rationale = `Est. TDEE ${estimatedTdee.toLocaleString()} kcal/day (${activity}). Devised ${dailyCaloriesKcal.toLocaleString()} kcal/day & ${dailyProteinG}g protein for ${meta.label.toLowerCase()}.`;
  return { plan, estimatedTdee, rationale, warning };
}

export type ComparisonStatus = 'ahead' | 'on_track' | 'behind' | 'no_data';

export interface PlanComparisonRow {
  id: string;
  label: string;
  category: 'training' | 'body' | 'habits' | 'daily';
  goalText: string;
  planValue: number;
  planText: string;
  achievedValue: number;
  achievedText: string;
  pct: number;
  deltaText: string;
  status: ComparisonStatus;
}

export interface WeightTrajectoryPoint {
  date: string;
  label: string;
  actualKg: number | null;
  plannedKg: number | null;
  goalKg: number | null;
}

export interface GoalPlanComparisonReport {
  hasPlan: boolean;
  overallPct: number;
  overallStatus: ComparisonStatus;
  rows: PlanComparisonRow[];
  nudges: string[];
  expectedWeightToday: number | null;
  weightVsPlanKg: number | null;
  trajectory: WeightTrajectoryPoint[];
  scheduleDiffers: boolean;
}

function statusFromPct(pct: number, hasData = true): ComparisonStatus {
  if (!hasData) return 'no_data';
  if (pct >= 100) return 'ahead';
  if (pct >= 65) return 'on_track';
  return 'behind';
}

export function computeGoalPlanVsAchieved(
  db: HabitsDatabase,
  opts?: {
    now?: Date;
    currentWeeklySchedule?: Partial<Record<WeekdayShort, string>>;
  }
): GoalPlanComparisonReport {
  const now = opts?.now || new Date();
  const todayKey = toLocalDateKey(now);
  const weekStart = startOfWeekDateKey(now);
  const ym = todayKey.slice(0, 7);
  const cutoff30 = dateKeyOffset(-29, now);
  const plan = db.bodyStats?.plan;

  const workoutsThisWeek = db.workoutSessions.filter((s) => s.date >= weekStart).length;
  const volumeThisWeek = db.workoutSessions
    .filter((s) => s.date >= weekStart)
    .reduce((sum, s) => sum + s.totalVolumeKg, 0);
  const runKmThisWeek =
    Math.round(
      db.runs.filter((r) => r.date >= weekStart).reduce((sum, r) => sum + r.distanceKm, 0) * 10
    ) / 10;
  const runKmThisMonth =
    Math.round(
      db.runs.filter((r) => r.date.startsWith(ym)).reduce((sum, r) => sum + r.distanceKm, 0) * 10
    ) / 10;
  const activeMinThisWeek =
    db.workoutSessions.filter((s) => s.date >= weekStart).reduce((s, x) => s + x.durationMin, 0) +
    Math.round(db.runs.filter((r) => r.date >= weekStart).reduce((s, x) => s + x.durationMin, 0));

  const habitRows = db.habits.map((h) => {
    const done = h.completedDates.filter((d) => d >= cutoff30).length;
    const expected = Math.max(1, Math.round((h.targetPerWeek / 7) * 30));
    return Math.min(100, Math.round((done / expected) * 100));
  });
  const habitPct =
    habitRows.length > 0
      ? Math.round(habitRows.reduce((s, x) => s + x, 0) / habitRows.length)
      : 0;

  const latestWeight = [...db.bodyWeights].sort((a, b) => b.date.localeCompare(a.date))[0]?.weightKg;
  const goalWeight = db.bodyStats?.goalWeightKg;
  const todayWellness = db.dailyWellness?.[todayKey];

  const meta = plan ? FITNESS_GOAL_META[plan.goalType] : FITNESS_GOAL_META.general_health;
  const targetWorkouts = plan?.weeklyWorkouts || db.bodyStats?.weeklyWorkoutsGoal || 4;
  const targetRunWk = plan?.weeklyRunKm || db.bodyStats?.weeklyRunGoalKm || 12;
  const targetRunMo = plan?.monthlyRunKm || db.monthlyRunGoalKm || 50;
  const targetActiveMin = plan?.weeklyActiveMin || 150;
  const targetVolWk = plan?.weeklyVolumeKg || Math.max(1000, targetWorkouts * 3500);
  const targetHabitPct = 85;

  const rows: PlanComparisonRow[] = [];
  const pushRow = (
    id: string,
    label: string,
    category: PlanComparisonRow['category'],
    goalText: string,
    planValue: number,
    planText: string,
    achievedValue: number,
    achievedText: string,
    unit: string,
    hasData = true
  ) => {
    const pct = planValue > 0 ? Math.min(150, Math.round((achievedValue / planValue) * 100)) : 0;
    const rem = Math.round((planValue - achievedValue) * 10) / 10;
    const deltaText =
      !hasData
        ? 'Log today'
        : rem <= 0
        ? `+${Math.abs(rem).toLocaleString()}${unit} over`
        : `${rem.toLocaleString()}${unit} left`;
    rows.push({
      id,
      label,
      category,
      goalText,
      planValue,
      planText,
      achievedValue,
      achievedText,
      pct: Math.min(100, pct),
      deltaText,
      status: statusFromPct(pct, hasData),
    });
  };

  pushRow(
    'workouts',
    'Workouts / wk',
    'training',
    meta.label,
    targetWorkouts,
    `${targetWorkouts} /wk`,
    workoutsThisWeek,
    `${workoutsThisWeek} done`,
    '',
    true
  );
  pushRow(
    'volume',
    'Training Vol / wk',
    'training',
    'Progressive load',
    targetVolWk,
    `${targetVolWk.toLocaleString()} kg`,
    Math.round(volumeThisWeek),
    `${Math.round(volumeThisWeek).toLocaleString()} kg`,
    ' kg',
    db.workoutSessions.length > 0
  );
  pushRow(
    'active_min',
    'Active Min / wk',
    'training',
    'WHO 150m+',
    targetActiveMin,
    `${targetActiveMin} min`,
    activeMinThisWeek,
    `${activeMinThisWeek} min`,
    'm',
    true
  );
  pushRow(
    'run_wk',
    'Running / wk',
    'training',
    meta.label === 'Endurance & Run' ? 'Aerobic base' : 'Cardio',
    targetRunWk,
    `${targetRunWk} km`,
    runKmThisWeek,
    `${runKmThisWeek} km`,
    ' km',
    db.runs.length > 0
  );
  pushRow(
    'run_mo',
    'Running / mo',
    'training',
    `${targetRunMo} km block`,
    targetRunMo,
    `${targetRunMo} km`,
    runKmThisMonth,
    `${runKmThisMonth} km`,
    ' km',
    db.runs.length > 0
  );
  pushRow(
    'habits',
    'Habit Adherence',
    'habits',
    'Consistency',
    targetHabitPct,
    `${targetHabitPct}%`,
    habitPct,
    `${habitPct}%`,
    '%',
    db.habits.length > 0
  );

  // Body Weight Trajectory vs Plan
  let expectedWeightToday: number | null = null;
  let weightVsPlanKg: number | null = null;
  const trajectory: WeightTrajectoryPoint[] = [];

  if (plan?.startWeightKg && plan.startDate && typeof plan.weeklyKgDelta === 'number') {
    const startMs = new Date(`${plan.startDate}T00:00:00`).getTime();
    const todayMs = new Date(`${todayKey}T00:00:00`).getTime();
    const weeksElapsed = Math.max(0, (todayMs - startMs) / (7 * 86_400_000));
    const rawExpected = plan.startWeightKg + plan.weeklyKgDelta * weeksElapsed;
    if (goalWeight) {
      expectedWeightToday =
        plan.weeklyKgDelta < 0
          ? Math.max(goalWeight, Math.round(rawExpected * 10) / 10)
          : plan.weeklyKgDelta > 0
          ? Math.min(goalWeight, Math.round(rawExpected * 10) / 10)
          : Math.round(rawExpected * 10) / 10;
    } else {
      expectedWeightToday = Math.round(rawExpected * 10) / 10;
    }

    if (latestWeight !== undefined && expectedWeightToday !== null) {
      weightVsPlanKg = Math.round((latestWeight - expectedWeightToday) * 10) / 10;
      const isLoss = plan.weeklyKgDelta < 0;
      const onTrack = isLoss ? latestWeight <= expectedWeightToday + 0.3 : latestWeight >= expectedWeightToday - 0.3;
      const totalDist = goalWeight ? Math.max(0.5, Math.abs(plan.startWeightKg - goalWeight)) : 5;
      const progressed = goalWeight ? Math.abs(plan.startWeightKg - latestWeight) : 0;
      const pct = goalWeight ? Math.min(100, Math.round((progressed / totalDist) * 100)) : 50;
      rows.push({
        id: 'body_weight',
        label: 'Body Weight',
        category: 'body',
        goalText: goalWeight ? `${goalWeight} kg` : 'Maintain',
        planValue: expectedWeightToday,
        planText: `${expectedWeightToday} kg exp`,
        achievedValue: latestWeight,
        achievedText: `${latestWeight} kg`,
        pct,
        deltaText:
          weightVsPlanKg === 0
            ? 'Exact pace'
            : `${weightVsPlanKg > 0 ? '+' : ''}${weightVsPlanKg} kg vs plan`,
        status: onTrack ? 'ahead' : 'behind',
      });
    }

    // Build trajectory points (actual entries + projected future checkpoints to target date)
    const sortedWeights = [...db.bodyWeights].sort((a, b) => a.date.localeCompare(b.date));
    const endDate = plan.targetDate || dateKeyOffset(56, now);
    const pointMap = new Map<string, WeightTrajectoryPoint>();
    const calcPlannedAt = (dk: string): number => {
      const ms = new Date(`${dk}T00:00:00`).getTime();
      const wks = (ms - startMs) / (7 * 86_400_000);
      const val = plan.startWeightKg! + plan.weeklyKgDelta! * wks;
      if (goalWeight && plan.weeklyKgDelta! < 0) return Math.max(goalWeight, Math.round(val * 10) / 10);
      if (goalWeight && plan.weeklyKgDelta! > 0) return Math.min(goalWeight, Math.round(val * 10) / 10);
      return Math.round(val * 10) / 10;
    };

    for (const bw of sortedWeights.slice(-10)) {
      pointMap.set(bw.date, {
        date: bw.date,
        label: bw.date.slice(5),
        actualKg: bw.weightKg,
        plannedKg: calcPlannedAt(bw.date),
        goalKg: goalWeight ?? null,
      });
    }
    if (!pointMap.has(plan.startDate)) {
      pointMap.set(plan.startDate, {
        date: plan.startDate,
        label: plan.startDate.slice(5),
        actualKg: latestWeight ?? plan.startWeightKg,
        plannedKg: plan.startWeightKg,
        goalKg: goalWeight ?? null,
      });
    }
    // Add 3 future milestone ticks toward endDate
    const endMs = new Date(`${endDate}T00:00:00`).getTime();
    if (endMs > startMs) {
      for (const frac of [0.33, 0.66, 1]) {
        const d = new Date(startMs + (endMs - startMs) * frac);
        const dk = toLocalDateKey(d);
        if (!pointMap.has(dk)) {
          pointMap.set(dk, {
            date: dk,
            label: dk.slice(5),
            actualKg: null,
            plannedKg: calcPlannedAt(dk),
            goalKg: goalWeight ?? null,
          });
        }
      }
    }
    trajectory.push(...Array.from(pointMap.values()).sort((a, b) => a.date.localeCompare(b.date)));
  }

  // Daily Plan Guidance Check-Ins (Steps / Protein / Water / Calories)
  if (plan) {
    if (plan.dailySteps > 0) {
      pushRow(
        'steps',
        'Steps Today',
        'daily',
        'Daily NEAT',
        plan.dailySteps,
        plan.dailySteps.toLocaleString(),
        todayWellness?.steps || 0,
        todayWellness?.steps ? todayWellness.steps.toLocaleString() : '—',
        '',
        typeof todayWellness?.steps === 'number'
      );
    }
    if (plan.dailyProteinG && plan.dailyProteinG > 0) {
      pushRow(
        'protein',
        'Protein Today',
        'daily',
        'Muscle repair',
        plan.dailyProteinG,
        `${plan.dailyProteinG} g`,
        todayWellness?.proteinG || 0,
        todayWellness?.proteinG ? `${todayWellness.proteinG} g` : '—',
        ' g',
        typeof todayWellness?.proteinG === 'number'
      );
    }
    if (plan.dailyWaterL && plan.dailyWaterL > 0) {
      pushRow(
        'water',
        'Water Today',
        'daily',
        'Hydration',
        plan.dailyWaterL,
        `${plan.dailyWaterL} L`,
        todayWellness?.waterL || 0,
        todayWellness?.waterL ? `${todayWellness.waterL} L` : '—',
        ' L',
        typeof todayWellness?.waterL === 'number'
      );
    }
    if (plan.dailyCaloriesKcal && plan.dailyCaloriesKcal > 0) {
      const cals = todayWellness?.caloriesKcal || 0;
      const diff = cals - plan.dailyCaloriesKcal;
      const pct = cals > 0 ? Math.min(100, Math.round((1 - Math.abs(diff) / plan.dailyCaloriesKcal) * 100)) : 0;
      rows.push({
        id: 'calories',
        label: 'Calories Today',
        category: 'daily',
        goalText: meta.shortLabel,
        planValue: plan.dailyCaloriesKcal,
        planText: `${plan.dailyCaloriesKcal.toLocaleString()} kcal`,
        achievedValue: cals,
        achievedText: cals > 0 ? `${cals.toLocaleString()} kcal` : '—',
        pct,
        deltaText:
          cals <= 0
            ? 'Log today'
            : Math.abs(diff) <= 100
            ? 'On target'
            : diff > 0
            ? `+${diff} kcal over`
            : `${Math.abs(diff)} kcal left`,
        status: cals <= 0 ? 'no_data' : Math.abs(diff) <= 180 ? 'ahead' : 'on_track',
      });
    }
  } else if (todayWellness && (todayWellness.caloriesKcal || todayWellness.proteinG || todayWellness.waterL)) {
    // Auto-surface CalTrack nutrition & hydration check-ins even before a custom Fitness Plan is created
    if (typeof todayWellness.proteinG === 'number' && todayWellness.proteinG > 0) {
      const defaultP = Math.round((latestWeight || 74) * meta.proteinPerKg);
      pushRow(
        'protein',
        'Protein Today',
        'daily',
        'CalTrack sync',
        defaultP,
        `${defaultP} g`,
        todayWellness.proteinG,
        `${todayWellness.proteinG} g`,
        ' g',
        true
      );
    }
    if (typeof todayWellness.waterL === 'number' && todayWellness.waterL > 0) {
      const defaultWater = 2;
      pushRow(
        'water',
        'Water Today',
        'daily',
        'Hydration',
        defaultWater,
        `${defaultWater} L`,
        todayWellness.waterL,
        `${todayWellness.waterL} L`,
        ' L',
        true
      );
    }
    if (typeof todayWellness.caloriesKcal === 'number' && todayWellness.caloriesKcal > 0) {
      const defaultCals = 2174;
      const cals = todayWellness.caloriesKcal;
      const diff = cals - defaultCals;
      const pct = Math.min(100, Math.round((1 - Math.abs(diff) / defaultCals) * 100));
      rows.push({
        id: 'calories',
        label: 'Calories Today',
        category: 'daily',
        goalText: 'CalTrack sync',
        planValue: defaultCals,
        planText: `${defaultCals.toLocaleString()} kcal`,
        achievedValue: cals,
        achievedText: `${cals.toLocaleString()} kcal`,
        pct,
        deltaText:
          Math.abs(diff) <= 100
            ? 'On target'
            : diff > 0
            ? `+${diff} kcal over`
            : `${Math.abs(diff)} kcal left`,
        status: Math.abs(diff) <= 180 ? 'ahead' : 'on_track',
      });
    }
  }

  // Overall attainment across active core rows (training + habits)
  const coreRows = rows.filter((r) => r.category === 'training' || r.category === 'habits');
  const overallPct =
    coreRows.length > 0
      ? Math.round(coreRows.reduce((s, r) => s + r.pct, 0) / coreRows.length)
      : 0;
  const overallStatus = statusFromPct(overallPct, coreRows.some((r) => r.achievedValue > 0));

  // Actionable nudges
  const nudges: string[] = [];
  const remWorkouts = targetWorkouts - workoutsThisWeek;
  const remRun = Math.round((targetRunWk - runKmThisWeek) * 10) / 10;
  if (remWorkouts > 0) nudges.push(`${remWorkouts} ${remWorkouts === 1 ? 'workout' : 'workouts'} left this week to hit your ${meta.label} plan.`);
  if (remRun > 0.5) nudges.push(`${remRun} km running left to reach your ${targetRunWk} km weekly target.`);
  if (plan && !todayWellness?.steps && !todayWellness?.proteinG) {
    nudges.push('Use Log Today to track steps, protein, water & calories against your devised plan.');
  }
  if (nudges.length === 0) nudges.push('All core weekly targets hit — consider bumping your plan load slightly for progressive overload!');

  let scheduleDiffers = false;
  if (plan?.suggestedSchedule && opts?.currentWeeklySchedule) {
    scheduleDiffers = WEEKDAYS_MON_FIRST.some(
      (d) =>
        plan.suggestedSchedule?.[d] &&
        plan.suggestedSchedule[d] !== opts.currentWeeklySchedule?.[d]
    );
  }

  return {
    hasPlan: Boolean(plan),
    overallPct,
    overallStatus,
    rows,
    nudges: nudges.slice(0, 3),
    expectedWeightToday,
    weightVsPlanKg,
    trajectory,
    scheduleDiffers,
  };
}
