import type { SetType } from '../types';

export type HabitsTab = 'dashboard' | 'habits' | 'diet' | 'gym' | 'running' | 'analytics';

export const HABIT_COLORS = ['#10B981', '#6366F1', '#F59E0B', '#EC4899', '#06B6D4', '#8B5CF6'];

export const SET_TYPE_META: Record<
  SetType,
  { label: string; short: string; badgeCls: string }
> = {
  W: {
    label: 'Warmup',
    short: 'W',
    badgeCls: 'text-amber-400 border-amber-500/45 bg-amber-500/15',
  },
  N: {
    label: 'Normal',
    short: 'N',
    badgeCls: 'text-slate-200 border-white/15 bg-white/5',
  },
  D: {
    label: 'Drop Set',
    short: 'D',
    badgeCls: 'text-cyan-400 border-cyan-500/45 bg-cyan-500/15',
  },
  F: {
    label: 'Failure',
    short: 'F',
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
