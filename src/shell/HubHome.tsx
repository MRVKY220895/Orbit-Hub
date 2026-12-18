import React, { useEffect, useState } from 'react';
import {
  Wallet,
  CheckSquare,
  Flame,
  FileText,
  HeartPulse,
  Sparkles,
  ArrowRight,
  Cloud,
  Compass,
  Gamepad2,
  Dumbbell,
  Search,
  Bell,
  Calendar,
  MessageSquareHeart,
} from 'lucide-react';
import { loadMicroAppData } from '../core/db';
import { MICRO_APPS } from '../core/registry';
import type { MicroAppDefinition, UserProfile } from '../core/types';
import type { FinanceDatabase } from '../micro-apps/finance/types';
import type { TasksDatabase } from '../micro-apps/tasks/types';
import type { HabitsDatabase } from '../micro-apps/habits/types';
import type { TravelDatabase } from '../micro-apps/travel/types';

interface HubHomeProps {
  profile: UserProfile;
  syncVersion: number;
  onSelectApp: (appId: string) => void;
  onOpenSync: () => void;
  onOpenSearch: () => void;
}

export function renderMicroAppIcon(name: MicroAppDefinition['iconName'], className = 'w-5 h-5') {
  switch (name) {
    case 'wallet':
      return <Wallet className={className} />;
    case 'check-square':
      return <CheckSquare className={className} />;
    case 'flame':
      return <Flame className={className} />;
    case 'file-text':
      return <FileText className={className} />;
    case 'heart-pulse':
      return <HeartPulse className={className} />;
    case 'compass':
      return <Compass className={className} />;
    case 'gamepad':
      return <Gamepad2 className={className} />;
    case 'dumbbell':
      return <Dumbbell className={className} />;
    case 'message-square':
      return <MessageSquareHeart className={className} />;
    default:
      return <Sparkles className={className} />;
  }
}

interface TodaySnapshot {
  totalBalance: number;
  openTasks: number;
  dueTodayTasks: number;
  todayReminders: Array<{ id: string; title: string; time?: string }>;
  habitsDone: number;
  habitsTotal: number;
  todayGymSplit?: string;
  nextTrip?: { title: string; destination: string; startDate: string; daysLeft: number };
}

export const HubHome: React.FC<HubHomeProps> = ({
  profile,
  syncVersion,
  onSelectApp,
  onOpenSync,
  onOpenSearch,
}) => {
  const [snap, setSnap] = useState<TodaySnapshot | null>(null);

  useEffect(() => {
    let active = true;
    const now = new Date();
    const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
    const todayShort = now.toLocaleDateString('en-US', { weekday: 'short' }).toLowerCase();

    Promise.all([
      loadMicroAppData<FinanceDatabase>(profile.id, 'finance'),
      loadMicroAppData<TasksDatabase>(profile.id, 'tasks'),
      loadMicroAppData<HabitsDatabase>(profile.id, 'habits'),
      loadMicroAppData<TravelDatabase>(profile.id, 'travel'),
    ]).then(([fin, tasks, habits, travel]) => {
      if (!active) return;

      // Finances total liquid balance
      let totalBalance = 0;
      if (fin) {
        const balMap = new Map<string, number>();
        for (const a of fin.accounts || []) balMap.set(a.name, a.openingBalance || 0);
        for (const tx of fin.transactions || []) {
          if (tx.deletedAt) continue;
          if (tx.type === 'income') balMap.set(tx.account, (balMap.get(tx.account) || 0) + tx.amount);
          else if (tx.type === 'expense')
            balMap.set(tx.account, (balMap.get(tx.account) || 0) - Math.abs(tx.amount));
          else if (tx.type === 'transfer') {
            balMap.set(tx.account, (balMap.get(tx.account) || 0) - Math.abs(tx.amount));
            if (tx.toAccount) {
              balMap.set(tx.toAccount, (balMap.get(tx.toAccount) || 0) + Math.abs(tx.amount));
            }
          }
        }
        for (const v of balMap.values()) totalBalance += v;
      }

      // Tasks & Reminders
      const activeTasks = (tasks?.tasks || []).filter((t) => !t.deletedAt && t.status !== 'done');
      const dueTodayTasks = activeTasks.filter((t) => t.dueDate && t.dueDate <= todayKey).length;
      const todayReminders = (tasks?.reminders || [])
        .filter((r) => !r.done && (r.date === todayKey || (r.endDate && todayKey >= r.date && todayKey <= r.endDate)))
        .map((r) => ({ id: r.id, title: r.title, time: r.time }));

      // Habits & Gym
      const allHabits = habits?.habits || [];
      const habitsDone = allHabits.filter((h) => h.completedDates.includes(todayKey)).length;
      const todaySplit = (habits?.workoutPlans || []).find((p) =>
        (p.dayLabel || '').toLowerCase().includes(todayShort)
      );

      // Next upcoming trip
      const upcomingTrips = (travel?.trips || [])
        .filter((t) => t.status !== 'inactive' && t.status !== 'completed' && t.startDate >= todayKey)
        .sort((a, b) => a.startDate.localeCompare(b.startDate));
      let nextTrip: TodaySnapshot['nextTrip'];
      if (upcomingTrips[0]) {
        const t = upcomingTrips[0];
        const diff = Math.round(
          (new Date(`${t.startDate}T00:00:00`).getTime() - new Date(`${todayKey}T00:00:00`).getTime()) /
            86400000
        );
        nextTrip = { title: t.title, destination: t.destination, startDate: t.startDate, daysLeft: diff };
      }

      setSnap({
        totalBalance,
        openTasks: activeTasks.length,
        dueTodayTasks,
        todayReminders,
        habitsDone,
        habitsTotal: allHabits.length,
        todayGymSplit: todaySplit?.name,
        nextTrip,
      });
    });

    return () => {
      active = false;
    };
  }, [profile.id, syncVersion]);

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  })();

  const todayLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 max-w-6xl w-full mx-auto pb-24 sm:pb-10 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-emerald-400 mb-1">
            <Sparkles className="w-3.5 h-3.5" /> Today Command Center · {todayLabel}
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            {greeting}, {profile.name}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onOpenSearch}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#12151E] border border-white/10 hover:border-emerald-500/40 text-xs font-semibold text-slate-200 transition"
          >
            <Search className="w-3.5 h-3.5 text-emerald-400" /> Quick Search (Ctrl+K)
          </button>
          <button
            onClick={onOpenSync}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#12151E] border border-white/10 hover:border-emerald-500/40 text-xs font-semibold text-slate-200 transition"
          >
            <Cloud className="w-3.5 h-3.5 text-cyan-400" /> Sync
          </button>
        </div>
      </div>

      {/* Unified Live KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => onSelectApp('finance')}
          className="text-left rounded-2xl bg-[#12151E] border border-emerald-500/25 hover:border-emerald-400/60 p-4 transition"
        >
          <div className="text-[10px] uppercase font-bold text-slate-400">Total Balances</div>
          <div className="text-xl font-mono-num font-extrabold text-emerald-300 mt-1">
            ₹{Math.round(snap?.totalBalance || 0).toLocaleString()}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Open Finances →</div>
        </button>

        <button
          type="button"
          onClick={() => onSelectApp('tasks')}
          className="text-left rounded-2xl bg-[#12151E] border border-indigo-500/25 hover:border-indigo-400/60 p-4 transition"
        >
          <div className="text-[10px] uppercase font-bold text-slate-400">Tasks & Due Today</div>
          <div className="text-xl font-mono-num font-extrabold text-white mt-1">
            {snap?.openTasks ?? 0} open
          </div>
          <div className="text-[10px] text-amber-300 mt-0.5">
            {snap?.dueTodayTasks ?? 0} due / overdue today
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectApp('habits')}
          className="text-left rounded-2xl bg-[#12151E] border border-amber-500/25 hover:border-amber-400/60 p-4 transition"
        >
          <div className="text-[10px] uppercase font-bold text-slate-400">Habits & Gym Today</div>
          <div className="text-xl font-mono-num font-extrabold text-amber-300 mt-1">
            {snap?.habitsDone ?? 0}/{snap?.habitsTotal ?? 0} habits
          </div>
          <div className="text-[10px] text-slate-400 truncate mt-0.5">
            {snap?.todayGymSplit ? `Gym: ${snap.todayGymSplit}` : 'Rest day / Custom split'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectApp('travel')}
          className="text-left rounded-2xl bg-[#12151E] border border-cyan-500/25 hover:border-cyan-400/60 p-4 transition"
        >
          <div className="text-[10px] uppercase font-bold text-slate-400">Next Planned Trip</div>
          <div className="text-base font-extrabold text-cyan-300 truncate mt-1">
            {snap?.nextTrip ? snap.nextTrip.destination : 'No upcoming trip'}
          </div>
          <div className="text-[10px] text-slate-400 font-mono-num mt-0.5">
            {snap?.nextTrip
              ? snap.nextTrip.daysLeft === 0
                ? 'Starts today!'
                : `In ${snap.nextTrip.daysLeft} days (${snap.nextTrip.startDate})`
              : 'Open Planner →'}
          </div>
        </button>
      </div>

      {/* Today's Reminders Strip */}
      {snap && snap.todayReminders.length > 0 && (
        <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-cyan-300">
              <Bell className="w-3.5 h-3.5" /> Today's Calendar Reminders ({snap.todayReminders.length})
            </div>
            <button
              type="button"
              onClick={() => onSelectApp('tasks')}
              className="text-[11px] font-semibold text-emerald-400 hover:underline inline-flex items-center gap-1"
            >
              <Calendar className="w-3 h-3" /> Open Calendar
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {snap.todayReminders.map((r) => (
              <div
                key={r.id}
                onClick={() => onSelectApp('tasks')}
                className="p-2.5 rounded-xl bg-[#0B0D12] border border-white/6 hover:border-cyan-500/40 cursor-pointer flex items-center justify-between gap-2 text-xs"
              >
                <span className="font-semibold text-white truncate">{r.title}</span>
                {r.time && <span className="font-mono-num text-[10px] text-cyan-300 shrink-0">{r.time}</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Compact Micro-App Quick Launch Grid */}
      <div className="space-y-2.5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">Your Micro-Apps</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {MICRO_APPS.map((app) => (
            <button
              key={app.id}
              onClick={() => onSelectApp(app.id)}
              className="group text-left rounded-2xl p-4 border bg-[#12151E] border-white/8 hover:border-emerald-500/50 transition flex items-start gap-3.5"
            >
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: `${app.accent}20`, color: app.accent }}
              >
                {renderMicroAppIcon(app.iconName, 'w-5 h-5')}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-white">{app.name}</h3>
                  <ArrowRight className="w-3.5 h-3.5 text-emerald-400 opacity-60 group-hover:translate-x-0.5 transition" />
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">{app.tagline}</p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
