import type { PlannedExercise, SetType } from '../types';

export type HabitsTab = 'dashboard' | 'habits' | 'diet' | 'gym' | 'running' | 'analytics';

export const TASKS_INITIAL_TAB_KEY = 'orbit_tasks_initial_tab';

export function openLifeDeskCalendar(onNavigate?: (appId: string) => void): void {
  try {
    sessionStorage.setItem(TASKS_INITIAL_TAB_KEY, 'calendar');
  } catch {
    // ignore storage errors
  }
  onNavigate?.('tasks');
}

export function estimateWorkoutMinutes(exercises: PlannedExercise[]): number {
  if (!exercises.length) return 0;
  let totalSec = 180; // quick warm-up
  for (const ex of exercises) {
    const sets = Math.max(1, ex.targetSets || 3);
    const rest = Math.max(30, ex.restSec || 90);
    totalSec += sets * (40 + rest);
  }
  return Math.max(10, Math.round(totalSec / 60));
}

export function formatGymShortDate(dateKey: string): string {
  const d = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateKey;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDaysAgoLabel(dateKey: string): string {
  const target = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(target.getTime())) return '';
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((today.getTime() - target.getTime()) / 86_400_000);
  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return '1 day ago';
  return `${diffDays} days ago`;
}

export const MUSCLE_GROUP_OPTIONS = [
  'Chest',
  'Back',
  'Shoulders',
  'Biceps',
  'Triceps',
  'Quads',
  'Hamstrings',
  'Glutes',
  'Calves',
  'Core',
  'Cardio',
  'HIIT',
  'Full Body',
  'Mobility',
];

export const HABIT_COLORS = ['#10B981', '#6366F1', '#F59E0B', '#EC4899', '#06B6D4', '#8B5CF6'];

export const SET_TYPE_META: Record<
  SetType,
  { label: string; short: string; desc: string; badgeCls: string }
> = {
  W: {
    label: 'Warmup',
    short: 'W',
    desc: 'Light prep set — excluded from working volume & PRs',
    badgeCls: 'text-amber-400 border-amber-500/45 bg-amber-500/15',
  },
  N: {
    label: 'Normal',
    short: 'N',
    desc: 'Standard working set tracked for volume & overload',
    badgeCls: 'text-slate-200 border-white/15 bg-white/5',
  },
  D: {
    label: 'Drop Set',
    short: 'D',
    desc: 'Lower weight right after failure for extra volume',
    badgeCls: 'text-cyan-400 border-cyan-500/45 bg-cyan-500/15',
  },
  F: {
    label: 'Failure',
    short: 'F',
    desc: 'Pushed to full muscular failure (0 reps left)',
    badgeCls: 'text-rose-400 border-rose-500/45 bg-rose-500/15',
  },
};

export const PLATE_COLOR_MAP: Record<number, string> = {
  25: 'bg-rose-500 text-white border-rose-300/50',
  20: 'bg-sky-500 text-white border-sky-300/50',
  15: 'bg-amber-400 text-slate-950 border-amber-200/60',
  10: 'bg-emerald-500 text-slate-950 border-emerald-300/50',
  5: 'bg-slate-200 text-slate-900 border-slate-400/50',
  2.5: 'bg-slate-700 text-white border-slate-500/50',
  1.25: 'bg-slate-500 text-white border-slate-300/40',
};
