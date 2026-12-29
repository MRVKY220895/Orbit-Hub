export interface DailyScoreInput {
  dueTasksDone: number;
  dueTasksTotal: number;
  habitsDone: number;
  habitsTotal: number;
  workoutDone: boolean;
  dietLogged: boolean;
  /** Optional visibility map matching tabOrder hidden items; omitted = all enabled */
  enabledApps?: {
    tasks?: boolean;
    habits?: boolean;
  };
}

export interface DailyScorePillar {
  id: 'plan' | 'habits' | 'body';
  label: string;
  pct: number;
  active: boolean;
  summary: string;
}

export interface DailyScoreResult {
  score: number; // 0..100
  activePillars: number;
  pillars: DailyScorePillar[];
}

/**
 * Pure daily completion score combining Plan (tasks/reminders due today),
 * Habits (today's check-offs), and Body (workout OR diet logged today).
 * Auto-rebalances equally across active enabled pillars — zero streak shaming!
 */
export function computeDailyScore(input: DailyScoreInput): DailyScoreResult {
  const tasksEnabled = input.enabledApps?.tasks !== false;
  const habitsEnabled = input.enabledApps?.habits !== false;

  const planActive = tasksEnabled && input.dueTasksTotal > 0;
  const planPct = planActive
    ? Math.min(100, Math.round((Math.max(0, input.dueTasksDone) / input.dueTasksTotal) * 100))
    : 0;

  const habitsActive = habitsEnabled && input.habitsTotal > 0;
  const habitsPct = habitsActive
    ? Math.min(100, Math.round((Math.max(0, input.habitsDone) / input.habitsTotal) * 100))
    : 0;

  const bodyActive = habitsEnabled;
  const bodyPct = bodyActive
    ? input.workoutDone && input.dietLogged
      ? 100
      : input.workoutDone || input.dietLogged
      ? 60
      : 0
    : 0;

  const pillars: DailyScorePillar[] = [
    {
      id: 'plan',
      label: 'Plan',
      pct: planPct,
      active: planActive,
      summary: planActive
        ? `${input.dueTasksDone}/${input.dueTasksTotal} due`
        : 'All clear',
    },
    {
      id: 'habits',
      label: 'Habits',
      pct: habitsPct,
      active: habitsActive,
      summary: habitsActive
        ? `${input.habitsDone}/${input.habitsTotal} done`
        : 'None set',
    },
    {
      id: 'body',
      label: 'Body',
      pct: bodyPct,
      active: bodyActive,
      summary:
        input.workoutDone && input.dietLogged
          ? 'Lift + Diet'
          : input.workoutDone
          ? 'Workout'
          : input.dietLogged
          ? 'Diet logged'
          : 'Open',
    },
  ];

  const active = pillars.filter((p) => p.active);
  const score =
    active.length > 0
      ? Math.round(active.reduce((sum, p) => sum + p.pct, 0) / active.length)
      : 0;

  return {
    score,
    activePillars: active.length,
    pillars,
  };
}
