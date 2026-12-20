import React, { useEffect, useState } from 'react';
import {
  Wallet,
  CheckSquare,
  Flame,
  FileText,
  HeartPulse,
  Sparkles,
  ArrowRight,
  Compass,
  Gamepad2,
  Dumbbell,
  Bell,
  Calendar,
  MessageSquareHeart,
  Mic,
} from 'lucide-react';
import { loadMicroAppData } from '../core/db';
import { MICRO_APPS } from '../core/registry';
import { OrbisCoreOrb } from './OrbisCoreOrb';
import type { MicroAppDefinition, UserProfile } from '../core/types';
import type { FinanceDatabase } from '../micro-apps/finance/types';
import type { TasksDatabase } from '../micro-apps/tasks/types';
import type { HabitsDatabase } from '../micro-apps/habits/types';
import type { TravelDatabase } from '../micro-apps/travel/types';

interface HubHomeProps {
  profile: UserProfile;
  syncVersion: number;
  orbisOpen?: boolean;
  orbisThinking?: boolean;
  orbisNeuralActive?: boolean;
  wakeListening?: boolean;
  onSelectApp: (appId: string) => void;
  onOpenSync: () => void;
  onOpenSearch: () => void;
  onOpenOrbis?: (opts?: { autoListen?: boolean; initialPrompt?: string }) => void;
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
  orbisOpen = false,
  orbisThinking = false,
  orbisNeuralActive = false,
  wakeListening = false,
  onSelectApp,
  onOpenOrbis,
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
    <div className="flex-1 overflow-y-auto px-3.5 sm:px-8 py-4 sm:py-6 max-w-6xl w-full mx-auto pb-28 sm:pb-10 space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-semibold uppercase tracking-widest text-emerald-400 mb-1">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{todayLabel}</span>
          </span>
          <h1 className="text-[22px] sm:text-3xl font-extrabold text-white tracking-tight leading-tight">
            {greeting}, {profile.name}
          </h1>
        </div>
      </div>

      {/* Hero Row: Net Balance + Rotating JARVIS-style Try ORBIS Portal */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.45fr_1fr] gap-3 sm:gap-4">
        <div className="orbit-bezel">
          <div className="orbit-bezel-inner h-full p-4 sm:p-5 bg-gradient-to-br from-[#151B28] to-[#11141D] flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400 flex items-center gap-1.5">
                <Wallet className="w-3.5 h-3.5 text-emerald-400" />
                Total Net Balance
              </div>
              <div className="text-3xl sm:text-4xl font-mono-num font-extrabold text-emerald-300 tracking-tight mt-1">
                {new Intl.NumberFormat(profile.currency === 'INR' ? 'en-IN' : 'en-US', {
                  style: 'currency',
                  currency: profile.currency || 'INR',
                  maximumFractionDigits: 0,
                }).format(Math.round(snap?.totalBalance || 0))}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                Synced across all accounts &amp; savings buckets
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelectApp('finance')}
              className="orbit-tap inline-flex items-center gap-2.5 pl-4 pr-1.5 py-1.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer shadow-lg shadow-emerald-500/20"
            >
              <span>Open Finances</span>
              <span className="w-7 h-7 rounded-full bg-slate-950/15 flex items-center justify-center">
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>
          </div>
        </div>

        {/* Rotating JARVIS-style ORBIS Launch Portal */}
        <div className="orbit-bezel">
          <div className="orbit-bezel-inner h-full p-4 sm:p-5 bg-gradient-to-br from-[#0F1B24] via-[#101725] to-[#11141D] flex items-center justify-between gap-3.5">
            <button
              type="button"
              data-tour="orbis"
              data-orbis-active={orbisOpen || orbisThinking || wakeListening ? 'true' : 'false'}
              onClick={() => onOpenOrbis?.()}
              aria-label="Try ORBIS Local AI"
              className="orbit-tap flex items-center gap-3.5 text-left min-w-0 flex-1 group cursor-pointer focus:outline-none"
            >
              <OrbisCoreOrb
                size="md"
                neuralActive={orbisNeuralActive}
                mode={
                  orbisThinking
                    ? 'thinking'
                    : wakeListening
                    ? 'listening'
                    : orbisOpen
                    ? 'active'
                    : 'idle'
                }
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-sm font-extrabold tracking-[0.04em] text-white group-hover:text-cyan-300 transition">
                    Try ORBIS
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border ${
                      wakeListening
                        ? 'border-rose-400/45 bg-rose-500/15 text-rose-300'
                        : orbisNeuralActive
                        ? 'border-cyan-400/40 bg-cyan-500/15 text-cyan-300'
                        : 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
                    }`}
                  >
                    {wakeListening ? 'Listening' : orbisNeuralActive ? 'Neural' : 'Local AI'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                  &ldquo;50rs for Snack&rdquo; &middot; &ldquo;Balance&rdquo;
                </p>
                <div className="hidden sm:inline-flex items-center gap-1 mt-1 text-[10px] font-mono text-slate-500">
                  <span>Zero tokens</span>
                  <span>&middot;</span>
                  <kbd className="px-1 py-0.2 rounded bg-white/8 text-slate-400">Alt O</kbd>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onOpenOrbis?.({ autoListen: true })}
              aria-label="Talk to ORBIS"
              title="Voice command — Talk to ORBIS"
              className="orbit-tap w-11 h-11 rounded-2xl border border-cyan-400/35 bg-cyan-500/12 hover:bg-cyan-500/22 text-cyan-300 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Mic className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Unified Live KPI Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3.5">
        <button
          type="button"
          onClick={() => onSelectApp('tasks')}
          className="orbit-tap orbit-hover-lift text-left rounded-2xl bg-orbit-card border border-indigo-500/25 hover:border-indigo-400/60 p-3.5 sm:p-4 transition cursor-pointer"
        >
          <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Tasks &amp; Due</div>
          <div className="text-lg sm:text-xl font-mono-num font-extrabold text-white mt-1">
            {snap?.openTasks ?? 0} open
          </div>
          <div className="text-[10px] text-amber-300 mt-0.5 truncate">
            {snap?.dueTodayTasks ?? 0} due today
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectApp('habits')}
          className="orbit-tap orbit-hover-lift text-left rounded-2xl bg-orbit-card border border-amber-500/25 hover:border-amber-400/60 p-3.5 sm:p-4 transition cursor-pointer"
        >
          <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Habits &amp; Gym</div>
          <div className="text-lg sm:text-xl font-mono-num font-extrabold text-amber-300 mt-1">
            {snap?.habitsDone ?? 0}/{snap?.habitsTotal ?? 0}
          </div>
          <div className="text-[10px] text-slate-400 truncate mt-0.5">
            {snap?.todayGymSplit ? `Gym: ${snap.todayGymSplit}` : 'Rest / Custom'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectApp('travel')}
          className="orbit-tap orbit-hover-lift col-span-2 sm:col-span-1 text-left rounded-2xl bg-orbit-card border border-cyan-500/25 hover:border-cyan-400/60 p-3.5 sm:p-4 transition cursor-pointer flex sm:flex-col items-center sm:items-stretch justify-between gap-2"
        >
          <div className="min-w-0">
            <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Next Planned Trip</div>
            <div className="text-base font-extrabold text-cyan-300 truncate mt-0.5 sm:mt-1">
              {snap?.nextTrip ? snap.nextTrip.destination : 'No upcoming trip'}
            </div>
          </div>
          <div className="text-[10px] text-slate-400 font-mono-num shrink-0 sm:mt-0.5">
            {snap?.nextTrip
              ? snap.nextTrip.daysLeft === 0
                ? 'Starts today!'
                : `In ${snap.nextTrip.daysLeft}d · ${snap.nextTrip.startDate}`
              : 'Open Planner →'}
          </div>
        </button>
      </div>

      {/* Today's Reminders Strip */}
      {snap && snap.todayReminders.length > 0 && (
        <div className="rounded-2xl bg-orbit-card border border-white/8 p-3.5 sm:p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
              <Bell className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Today&apos;s Reminders ({snap.todayReminders.length})</span>
            </div>
            <button
              type="button"
              onClick={() => onSelectApp('tasks')}
              className="orbit-tap text-[11px] font-semibold text-emerald-400 hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <Calendar className="w-3 h-3" /> Calendar
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {snap.todayReminders.map((r) => (
              <div
                key={r.id}
                onClick={() => onSelectApp('tasks')}
                className="orbit-tap min-h-[42px] px-3 py-2 rounded-xl bg-orbit-bg border border-white/6 hover:border-cyan-500/40 cursor-pointer flex items-center justify-between gap-2 text-xs"
              >
                <span className="font-semibold text-white truncate">{r.title}</span>
                {r.time && <span className="font-mono-num text-[10px] text-cyan-300 shrink-0">{r.time}</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Compact Micro-App Quick Launch Grid (2-col on mobile, 3-col on desktop) */}
      <div className="space-y-2.5">
        <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Your Micro-Apps</h2>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3.5">
          {MICRO_APPS.map((app) => (
            <button
              key={app.id}
              onClick={() => onSelectApp(app.id)}
              className="orbit-tap orbit-hover-lift group text-left rounded-2xl p-3.5 sm:p-4 border bg-orbit-card border-white/8 hover:border-emerald-500/50 transition flex flex-col sm:flex-row items-start gap-2.5 sm:gap-3.5 cursor-pointer"
            >
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: `${app.accent}20`, color: app.accent }}
              >
                {renderMicroAppIcon(app.iconName, 'w-5 h-5')}
              </div>
              <div className="min-w-0 flex-1 w-full">
                <div className="flex items-center justify-between gap-1.5">
                  <h3 className="text-[13px] sm:text-sm font-bold text-white truncate">{app.name}</h3>
                  <ArrowRight className="w-3.5 h-3.5 text-emerald-400 opacity-60 group-hover:translate-x-0.5 transition shrink-0 hidden sm:block" />
                </div>
                <p className="text-[10.5px] sm:text-[11px] text-slate-400 mt-0.5 line-clamp-1 sm:line-clamp-2">{app.tagline}</p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
