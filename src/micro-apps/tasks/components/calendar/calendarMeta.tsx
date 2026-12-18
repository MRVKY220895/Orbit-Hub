import React from 'react';
import { Bell, Palmtree, Dumbbell, PartyPopper, Target, Cake, Receipt, Briefcase, Sparkles, ShieldCheck } from 'lucide-react';
import type { CalendarReminder, ReminderCategory, ReminderIconType } from '../../types';
import { compressImageFileToDataUrl } from '../../../../core/imageCompress';

export async function resizeImageToDataUrl(file: File, maxDim = 360): Promise<string> {
  const res = await compressImageFileToDataUrl(file, { maxDim, quality: 0.8 });
  return res.dataUrl;
}

export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const CATEGORY_META: Record<ReminderCategory, { label: string; badge: string; dot: string }> = {
  personal: { label: 'Personal', badge: 'bg-emerald-500/15 text-emerald-300', dot: '#10B981' },
  work: { label: 'Work', badge: 'bg-indigo-500/15 text-indigo-300', dot: '#6366F1' },
  birthday: { label: 'Birthday / Event', badge: 'bg-pink-500/15 text-pink-300', dot: '#EC4899' },
  bill: { label: 'Bill / Payment', badge: 'bg-amber-500/15 text-amber-300', dot: '#F59E0B' },
  health: { label: 'Health / Gym', badge: 'bg-cyan-500/15 text-cyan-300', dot: '#06B6D4' },
  festival: { label: 'Festival / Holiday', badge: 'bg-fuchsia-500/15 text-fuchsia-300', dot: '#D946EF' },
  other: { label: 'Other', badge: 'bg-white/10 text-slate-300', dot: '#94A3B8' },
};

export function resolveIconType(rem: CalendarReminder): ReminderIconType {
  if (rem.icon) return rem.icon;
  if (rem.sourceType === 'trip' || rem.id.startsWith('rem_trip_')) return 'vacation';
  if (rem.sourceType === 'gym' || rem.id.startsWith('rem_gym_')) return 'dumbbell';
  if (rem.sourceType === 'event' || rem.id.startsWith('rem_event_')) return 'event';
  if (rem.sourceType === 'goal' || rem.id.startsWith('rem_goal_')) return 'goal';
  if (rem.sourceType === 'insurance') return 'shield';
  if (rem.sourceType === 'festival' || rem.category === 'festival') return 'festival';
  if (rem.category === 'birthday') return 'birthday';
  if (rem.category === 'bill') return 'bill';
  if (rem.category === 'health') return 'dumbbell';
  if (rem.category === 'work') return 'work';
  return 'bell';
}

export function getIconStyle(icon: ReminderIconType): {
  cellBg: string;
  chipCls: string;
  el: React.ReactNode;
} {
  switch (icon) {
    case 'vacation':
      return {
        cellBg: 'bg-cyan-500/12 border-cyan-500/35',
        chipCls: 'bg-cyan-500/20 text-cyan-300',
        el: <Palmtree className="w-3 h-3" />,
      };
    case 'dumbbell':
      return {
        cellBg: 'bg-emerald-500/12 border-emerald-500/35',
        chipCls: 'bg-emerald-500/20 text-emerald-300',
        el: <Dumbbell className="w-3 h-3" />,
      };
    case 'event':
      return {
        cellBg: 'bg-purple-500/12 border-purple-500/35',
        chipCls: 'bg-purple-500/20 text-purple-300',
        el: <PartyPopper className="w-3 h-3" />,
      };
    case 'goal':
      return {
        cellBg: 'bg-amber-500/12 border-amber-500/35',
        chipCls: 'bg-amber-500/20 text-amber-300',
        el: <Target className="w-3 h-3" />,
      };
    case 'birthday':
      return {
        cellBg: 'bg-pink-500/12 border-pink-500/35',
        chipCls: 'bg-pink-500/20 text-pink-300',
        el: <Cake className="w-3 h-3" />,
      };
    case 'bill':
      return {
        cellBg: 'bg-amber-500/12 border-amber-500/35',
        chipCls: 'bg-amber-500/20 text-amber-300',
        el: <Receipt className="w-3 h-3" />,
      };
    case 'work':
      return {
        cellBg: 'bg-indigo-500/12 border-indigo-500/35',
        chipCls: 'bg-indigo-500/20 text-indigo-300',
        el: <Briefcase className="w-3 h-3" />,
      };
    case 'festival':
      return {
        cellBg: 'bg-fuchsia-500/12 border-fuchsia-500/35',
        chipCls: 'bg-fuchsia-500/20 text-fuchsia-300',
        el: <Sparkles className="w-3 h-3" />,
      };
    case 'shield':
      return {
        cellBg: 'bg-sky-500/12 border-sky-500/35',
        chipCls: 'bg-sky-500/20 text-sky-300',
        el: <ShieldCheck className="w-3 h-3" />,
      };
    default:
      return {
        cellBg: 'bg-emerald-500/10 border-emerald-500/30',
        chipCls: 'bg-emerald-500/15 text-emerald-300',
        el: <Bell className="w-3 h-3" />,
      };
  }
}

export function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function reminderOccursOn(rem: CalendarReminder, dateKey: string): boolean {
  if (rem.endDate && rem.endDate >= rem.date) {
    if (dateKey >= rem.date && dateKey <= rem.endDate) return true;
  }
  if (rem.date === dateKey) return true;
  if (rem.repeat === 'none') return false;
  if (dateKey < rem.date) return false;
  const start = new Date(`${rem.date}T00:00:00`);
  const target = new Date(`${dateKey}T00:00:00`);
  if (rem.repeat === 'daily') return true;
  if (rem.repeat === 'weekly') return start.getDay() === target.getDay();
  if (rem.repeat === 'monthly') return start.getDate() === target.getDate();
  if (rem.repeat === 'yearly')
    return start.getMonth() === target.getMonth() && start.getDate() === target.getDate();
  return false;
}

export function isReminderDoneOn(rem: CalendarReminder, dateKey: string): boolean {
  if (rem.repeat === 'none') return Boolean(rem.done);
  return (rem.completedDates || []).includes(dateKey);
}
