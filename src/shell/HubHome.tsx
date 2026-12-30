import React, { useEffect, useMemo, useState } from 'react';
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
  Pause,
  Play,
} from 'lucide-react';
import { loadMicroAppData } from '../core/db';
import { MICRO_APPS } from '../core/registry';
import {
  applyItemOrder,
  DEFAULT_DOCK_ORDER,
  filterVisibleItems,
  loadTabOrderPreferences,
  TAB_ORDER_EVENT,
} from '../core/tabOrder';
import { getThemeScene } from '../core/themes';
import { LiveSceneCanvas, LiveSceneFxLayer } from './LiveSceneCanvas';
import { OrbisCoreOrb } from './OrbisCoreOrb';
import { WeatherPill } from './WeatherPill';
import { DailyScoreRing } from './DailyScoreRing';
import { computeDailyScore } from '../core/dailyScore';
import type {
  MicroAppDefinition,
  TabOrderPreferences,
  ThemePaletteId,
  UserProfile,
} from '../core/types';
import type { FinanceDatabase } from '../micro-apps/finance/types';
import type { TasksDatabase } from '../micro-apps/tasks/types';
import type { HabitsDatabase } from '../micro-apps/habits/types';
import type { TravelDatabase } from '../micro-apps/travel/types';

interface HubHomeProps {
  profile: UserProfile;
  themePalette?: ThemePaletteId;
  syncVersion: number;
  orbisOpen?: boolean;
  orbisThinking?: boolean;
  orbisNeuralActive?: boolean;
  wakeListening?: boolean;
  onSelectApp: (appId: string) => void;
  onOpenSync: () => void;
  onOpenSearch: () => void;
  onOpenWeatherSettings?: () => void;
  onOpenOrbis?: (opts?: { autoListen?: boolean; initialPrompt?: string }) => void;
}

const LIVE_SCENE_STORAGE_KEY = 'orbitHomeLiveScene_v1';

function readInitialLiveScene(): boolean {
  try {
    const raw = localStorage.getItem(LIVE_SCENE_STORAGE_KEY);
    if (raw === '0' || raw === 'false') return false;
  } catch {
    // ignore storage errors
  }
  return true;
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
  liquidBalance: number;
  savingsBalance: number;
  openTasks: number;
  dueTodayTasks: number;
  dueTodayTasksDone: number;
  todayReminders: Array<{ id: string; title: string; time?: string }>;
  markedDates: string[];
  habitsDone: number;
  habitsTotal: number;
  workoutDoneToday: boolean;
  dietLoggedToday: boolean;
  todayGymSplit?: string;
  nextTrip?: { title: string; destination: string; startDate: string; daysLeft: number };
}

function formatCompactCurrency(amount: number, currency: string): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  const sym = currency === 'INR' ? '₹' : currency === 'USD' ? '$' : currency === 'EUR' ? '€' : `${currency} `;
  if (currency === 'INR') {
    if (abs >= 1e7) return `${sign}${sym}${(abs / 1e7).toFixed(2)}Cr`;
    if (abs >= 1e5) return `${sign}${sym}${(abs / 1e5).toFixed(2)}L`;
    if (abs >= 1e3) return `${sign}${sym}${(abs / 1e3).toFixed(1)}k`;
    return `${sign}${sym}${Math.round(abs)}`;
  }
  if (abs >= 1e6) return `${sign}${sym}${(abs / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${sign}${sym}${(abs / 1e3).toFixed(1)}k`;
  return `${sign}${sym}${Math.round(abs)}`;
}

export const HubHome: React.FC<HubHomeProps> = ({
  profile,
  themePalette = 'obsidian',
  syncVersion,
  orbisOpen = false,
  orbisThinking = false,
  orbisNeuralActive = false,
  wakeListening = false,
  onSelectApp,
  onOpenWeatherSettings,
  onOpenOrbis,
}) => {
  const [snap, setSnap] = useState<TodaySnapshot | null>(null);
  const [dockOrder, setDockOrder] = useState<string[]>(DEFAULT_DOCK_ORDER);
  const [hiddenDockApps, setHiddenDockApps] = useState<string[]>([]);
  const [liveEnabled, setLiveEnabled] = useState<boolean>(readInitialLiveScene);
  const [nowTick, setNowTick] = useState<Date>(() => new Date());

  const scene = getThemeScene(themePalette);

  useEffect(() => {
    const timer = window.setInterval(() => setNowTick(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    loadTabOrderPreferences().then((p) => {
      setDockOrder(p.dockApps);
      setHiddenDockApps(p.hiddenDockApps);
    });
    const onOrderChange = (e: Event) => {
      const detail = (e as CustomEvent<Required<TabOrderPreferences>>).detail;
      if (detail?.dockApps) setDockOrder(detail.dockApps);
      if (detail?.hiddenDockApps) setHiddenDockApps(detail.hiddenDockApps);
    };
    window.addEventListener(TAB_ORDER_EVENT, onOrderChange);
    return () => window.removeEventListener(TAB_ORDER_EVENT, onOrderChange);
  }, []);

  const toggleLiveScene = () => {
    setLiveEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(LIVE_SCENE_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const visibleApps = filterVisibleItems(applyItemOrder(MICRO_APPS, dockOrder), hiddenDockApps);
  const isAppVisible = (id: string) => visibleApps.some((a) => a.id === id);
  const showFinance = isAppVisible('finance');
  const showTasks = isAppVisible('tasks');
  const showHabits = isAppVisible('habits');
  const showTravel = isAppVisible('travel');
  const kpiCount = [showTasks, showHabits, showTravel].filter(Boolean).length;

  useEffect(() => {
    let active = true;
    const now = new Date();
    const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
    const monthPrefix = todayKey.slice(0, 7);
    const todayShort = now.toLocaleDateString('en-US', { weekday: 'short' }).toLowerCase();

    Promise.all([
      loadMicroAppData<FinanceDatabase>(profile.id, 'finance'),
      loadMicroAppData<TasksDatabase>(profile.id, 'tasks'),
      loadMicroAppData<HabitsDatabase>(profile.id, 'habits'),
      loadMicroAppData<TravelDatabase>(profile.id, 'travel'),
    ]).then(([fin, tasks, habits, travel]) => {
      if (!active) return;

      // Finances net, liquid & savings balances
      let totalBalance = 0;
      let liquidBalance = 0;
      let savingsBalance = 0;
      if (fin) {
        const balMap = new Map<string, number>();
        const groupMap = new Map<string, string>();
        for (const a of fin.accounts || []) {
          balMap.set(a.name, a.openingBalance || 0);
          groupMap.set(a.name, a.group || 'bank');
        }
        for (const tx of fin.transactions || []) {
          if (tx.deletedAt) continue;
          if (tx.type === 'income') {
            balMap.set(tx.account, (balMap.get(tx.account) || 0) + tx.amount);
          } else if (tx.type === 'expense') {
            balMap.set(tx.account, (balMap.get(tx.account) || 0) - Math.abs(tx.amount));
          } else if (tx.type === 'transfer') {
            balMap.set(tx.account, (balMap.get(tx.account) || 0) - Math.abs(tx.amount));
            if (tx.toAccount) {
              balMap.set(tx.toAccount, (balMap.get(tx.toAccount) || 0) + Math.abs(tx.amount));
            }
          }
        }
        for (const [name, v] of balMap.entries()) {
          totalBalance += v;
          const g = groupMap.get(name) || 'bank';
          if (g === 'savings') savingsBalance += v;
          else if (g === 'bank' || g === 'wallet') liquidBalance += v;
        }
      }

      // Tasks, Reminders & current-month Calendar dots
      const activeTasks = (tasks?.tasks || []).filter((t) => !t.deletedAt && t.status !== 'done');
      const dueTodayTasks = activeTasks.filter((t) => t.dueDate && t.dueDate <= todayKey).length;
      const dueTodayTasksDone = (tasks?.tasks || []).filter(
        (t) => !t.deletedAt && t.status === 'done' && t.dueDate === todayKey
      ).length;
      const allReminders = tasks?.reminders || [];
      const todayReminders = allReminders
        .filter(
          (r) =>
            !r.done &&
            (r.date === todayKey || (r.endDate && todayKey >= r.date && todayKey <= r.endDate))
        )
        .map((r) => ({ id: r.id, title: r.title, time: r.time }));

      const markedSet = new Set<string>();
      for (const t of activeTasks) {
        if (t.dueDate && t.dueDate.startsWith(monthPrefix)) markedSet.add(t.dueDate);
      }
      for (const r of allReminders) {
        if (!r.done && r.date && r.date.startsWith(monthPrefix)) markedSet.add(r.date);
      }

      // Habits & Gym
      const allHabits = habits?.habits || [];
      const habitsDone = allHabits.filter((h) => h.completedDates.includes(todayKey)).length;
      const workoutDoneToday = (habits?.workoutSessions || []).some((s) => s.date === todayKey);
      const dietLoggedToday = (habits?.calTrackLogs || []).some((l) => l.date === todayKey);
      const todaySplit = (habits?.workoutPlans || []).find((p) =>
        (p.dayLabel || '').toLowerCase().includes(todayShort)
      );

      // Next upcoming trip
      const upcomingTrips = (travel?.trips || [])
        .filter((t) => t.status !== 'inactive' && t.status !== 'completed' && t.startDate >= todayKey)
        .sort((a, b) => a.startDate.localeCompare(b.startDate));
      for (const tr of upcomingTrips) {
        if (tr.startDate.startsWith(monthPrefix)) markedSet.add(tr.startDate);
      }
      let nextTrip: TodaySnapshot['nextTrip'];
      if (upcomingTrips[0]) {
        const t = upcomingTrips[0];
        const diff = Math.round(
          (new Date(`${t.startDate}T00:00:00`).getTime() -
            new Date(`${todayKey}T00:00:00`).getTime()) /
            86400000
        );
        nextTrip = {
          title: t.title,
          destination: t.destination,
          startDate: t.startDate,
          daysLeft: diff,
        };
      }

      setSnap({
        totalBalance,
        liquidBalance,
        savingsBalance,
        openTasks: activeTasks.length,
        dueTodayTasks,
        dueTodayTasksDone,
        todayReminders,
        markedDates: Array.from(markedSet),
        habitsDone,
        habitsTotal: allHabits.length,
        workoutDoneToday,
        dietLoggedToday,
        todayGymSplit: todaySplit?.name,
        nextTrip,
      });
    });

    return () => {
      active = false;
    };
  }, [profile.id, syncVersion]);

  const greeting = (() => {
    const h = nowTick.getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  })();

  const dateLabel = nowTick.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const timeLabel = nowTick
    .toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })
    .toUpperCase();

  // Live current-month calendar grid (Monday-first)
  const calendarModel = useMemo(() => {
    const y = nowTick.getFullYear();
    const m = nowTick.getMonth();
    const first = new Date(y, m, 1);
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const mondayOffset = (first.getDay() + 6) % 7;
    const monthTitle = nowTick.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    const monthPrefix = `${y}-${String(m + 1).padStart(2, '0')}`;
    const todayDate = nowTick.getDate();
    const markedSet = new Set(snap?.markedDates || []);
    const cells = Array.from({ length: daysInMonth }, (_, i) => {
      const day = i + 1;
      const key = `${monthPrefix}-${String(day).padStart(2, '0')}`;
      return { day, isToday: day === todayDate, hasDot: markedSet.has(key) };
    });
    return { monthTitle, mondayOffset, cells };
  }, [nowTick, snap?.markedDates]);

  const currency = profile.currency || 'INR';
  const showRightRail = showTasks || showTravel;

  return (
    <div
      className="relative flex-1 min-h-0 overflow-hidden"
      style={
        {
          '--orbit-scene-url': `url('${scene.sceneUrl}')`,
          '--orbit-scene-pos': scene.bgPos,
          '--orbit-banner-ink': scene.heroInk,
          '--orbit-banner-muted': scene.heroMuted,
          '--orbit-hero-scrim': scene.heroScrim,
          '--orbit-hero-scrim-mob': scene.heroScrimMob,
          '--orbit-ambient-op': String(scene.ambientOpacity),
          '--orbit-ambient-fade': scene.ambientFade,
          '--orbit-glass-surface': scene.glassSurface,
          '--orbit-banner-border': scene.bannerBorder,
        } as React.CSSProperties
      }
      data-home-live={liveEnabled ? 'on' : 'off'}
    >
      {/* Full Ambient living backdrop behind the entire Home canvas */}
      <div className="orbit-ambient-wrap pointer-events-none" aria-hidden="true">
        <div
          className={`orbit-ambient-layer ${liveEnabled ? 'orbit-ken-burns-ambient' : ''}`}
          style={{
            backgroundImage: `url('${scene.sceneUrl}')`,
            backgroundPosition: scene.bgPos,
          }}
        />
        <div className="orbit-ambient-fade" />
        <LiveSceneCanvas palette={themePalette} active={liveEnabled} variant="ambient" />
      </div>

      {/* Scrollable Daily Rail foreground */}
      <div className="relative z-10 h-full overflow-y-auto overflow-x-hidden px-3.5 sm:px-7 py-4 sm:py-5 pb-28 sm:pb-10">
        <div className="max-w-6xl w-full mx-auto space-y-4 sm:space-y-5">
          {/* Atmospheric Greeting Hero Banner — Weather directly below Date & Time + Animated ORBIS Logo */}
          <section
            className={`orbit-home-banner z-20 ${scene.isDarkBanner ? 'orbit-home-banner-dark' : ''}`}
            style={{ borderColor: scene.bannerBorder }}
            aria-label="Daily greeting"
          >
            {/* Inner clipped artwork container so the Weather popover can overflow cleanly */}
            <div className="absolute inset-0 rounded-[17px] overflow-hidden pointer-events-none" aria-hidden="true">
              <div
                className={`orbit-home-banner-bg ${liveEnabled ? 'orbit-ken-burns-banner' : ''}`}
                style={{
                  backgroundImage: `url('${scene.sceneUrl}')`,
                  backgroundPosition: scene.bgPos,
                }}
              />
              <LiveSceneFxLayer palette={themePalette} active={liveEnabled} />
              <LiveSceneCanvas palette={themePalette} active={liveEnabled} variant="banner" />
              <div className="orbit-home-banner-scrim" />
            </div>

            <div className="relative z-10 flex items-center justify-between gap-3 w-full">
              <div className="min-w-0 flex flex-col items-start">
                <h1 className="text-[20px] sm:text-[26px] font-bold tracking-tight leading-tight orbit-banner-ink">
                  {greeting}, {profile.name}
                </h1>
                <div className="mt-1 flex items-center flex-wrap gap-x-1.5 gap-y-0.5 text-[11px] sm:text-xs font-semibold font-mono-num orbit-banner-muted">
                  <span>{dateLabel}</span>
                  <span aria-hidden="true" className="opacity-55">
                    ·
                  </span>
                  <span>{timeLabel}</span>
                </div>
                <div className="mt-2.5 flex items-center gap-2.5 flex-wrap">
                  <WeatherPill
                    variant="banner"
                    darkSurface={scene.isDarkBanner}
                    bannerBg={scene.wxBg}
                    bannerBorder={scene.wxBorder}
                    bannerInk={scene.heroInk}
                    onOpenSettings={onOpenWeatherSettings}
                  />
                  {snap && (showTasks || showHabits) && (
                    <div
                      className="inline-flex items-center gap-2 pr-2.5 pl-1 py-0.5 rounded-full backdrop-blur-md"
                      style={{
                        backgroundColor: scene.wxBg,
                        border: `1px solid ${scene.wxBorder}`,
                      }}
                    >
                      <DailyScoreRing
                        size={36}
                        stroke={3.5}
                        result={computeDailyScore({
                          dueTasksDone: snap.dueTodayTasksDone,
                          dueTasksTotal: snap.dueTodayTasks + snap.dueTodayTasksDone,
                          habitsDone: snap.habitsDone,
                          habitsTotal: snap.habitsTotal,
                          workoutDone: snap.workoutDoneToday,
                          dietLogged: snap.dietLoggedToday,
                          enabledApps: { tasks: showTasks, habits: showHabits },
                        })}
                        onClick={() => onSelectApp(showHabits ? 'habits' : 'tasks')}
                      />
                      <span
                        className="text-[10.5px] font-bold tracking-tight whitespace-nowrap"
                        style={{ color: scene.heroInk }}
                      >
                        Today
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-col items-end gap-2 shrink-0">
                <button
                  type="button"
                  data-tour="orbis"
                  data-orbis-active={orbisOpen || orbisThinking || wakeListening ? 'true' : 'false'}
                  onClick={() => onOpenOrbis?.()}
                  aria-label="Try ORBIS Local AI"
                  title="ORBIS — Local AI (Alt+O)"
                  className="orbit-tap rounded-full shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70 transition-transform hover:scale-105"
                >
                  <span className="inline-flex orbit-orbis-float">
                    <OrbisCoreOrb
                      size="md"
                      neuralActive={orbisNeuralActive}
                      primaryColor={scene.orbPrimary}
                      secondaryColor={scene.orbSecondary}
                      coreBg={scene.orbCoreBg}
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
                  </span>
                </button>
              </div>
            </div>

            {/* Discreet Live Motion toggle pill (Pause / Play) */}
            <button
              type="button"
              onClick={toggleLiveScene}
              aria-label={liveEnabled ? 'Pause live scene motion' : 'Play live scene motion'}
              title={
                liveEnabled
                  ? `${scene.sceneLabel} · ${scene.liveLabel} (click to pause)`
                  : 'Paused (click to animate scene)'
              }
              style={{
                backgroundColor: scene.wxBg,
                borderColor: scene.wxBorder,
                color: scene.heroInk,
              }}
              className="hidden sm:inline-flex items-center gap-1.5 absolute bottom-2 right-3 z-10 h-5 px-2 rounded-full border text-[10px] font-semibold backdrop-blur-md opacity-80 hover:opacity-100 transition cursor-pointer"
            >
              {liveEnabled ? (
                <>
                  <span className="orbit-live-dot" aria-hidden="true" />
                  <Pause className="w-2.5 h-2.5" />
                </>
              ) : (
                <Play className="w-2.5 h-2.5" />
              )}
              <span>{scene.sceneLabel}</span>
            </button>
          </section>

          {/* A · Daily Rail Asymmetric Grid */}
          <div
            className={`grid gap-3.5 sm:gap-4 items-start ${
              showRightRail ? 'lg:grid-cols-[minmax(0,1.62fr)_minmax(272px,0.92fr)]' : 'grid-cols-1'
            }`}
          >
            {/* Left Primary Column */}
            <div className="space-y-3.5 sm:space-y-4 min-w-0">
              {/* Hero Balance Card with subtle theme scene peek */}
              {showFinance && (
                <div className="orbit-bezel orbit-hero-bezel orbit-stagger-1 orbit-card-lift">
                  <div className="orbit-bezel-inner orbit-hero-card relative overflow-hidden p-4 sm:p-5 bg-gradient-to-br from-[#151B28] to-[#11141D] flex flex-wrap items-center justify-between gap-4">
                    <div
                      className="orbit-hero-scene-bg pointer-events-none"
                      style={{
                        backgroundImage: `url('${scene.sceneUrl}')`,
                        backgroundPosition: scene.bgPos,
                      }}
                      aria-hidden="true"
                    />
                    <div className="orbit-hero-scene-scrim pointer-events-none" aria-hidden="true" />
                    <div className="relative z-10 min-w-0">
                      <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400 flex items-center gap-1.5">
                        <Wallet className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        Total Net Balance
                      </div>
                      {snap === null ? (
                        <div className="h-9 w-40 rounded-lg bg-white/10 animate-pulse mt-1.5" />
                      ) : (
                        <div className="text-2xl sm:text-3xl font-mono-num font-extrabold text-emerald-300 tracking-tight mt-1">
                          {new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
                            style: 'currency',
                            currency,
                            maximumFractionDigits: 0,
                          }).format(Math.round(snap.totalBalance))}
                        </div>
                      )}
                      <div className="text-[11px] font-mono-num text-slate-400 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>Liquid {formatCompactCurrency(snap?.liquidBalance ?? 0, currency)}</span>
                        <span aria-hidden="true" className="opacity-50">
                          ·
                        </span>
                        <span>Savings {formatCompactCurrency(snap?.savingsBalance ?? 0, currency)}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectApp('finance')}
                      className="relative z-10 orbit-tap inline-flex items-center gap-2 pl-4 pr-1.5 py-1.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer shadow-lg shadow-emerald-500/20 whitespace-nowrap"
                    >
                      <span>Open Finances</span>
                      <span className="w-7 h-7 rounded-full bg-slate-950/15 flex items-center justify-center">
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {/* Live Pastel KPI Row */}
              {kpiCount > 0 && (
                <div
                  className={`grid gap-2.5 sm:gap-3 ${
                    kpiCount === 1
                      ? 'grid-cols-1'
                      : kpiCount === 2
                      ? 'grid-cols-2'
                      : 'grid-cols-2 sm:grid-cols-3'
                  }`}
                >
                  {showTasks && (
                    <button
                      type="button"
                      onClick={() => onSelectApp('tasks')}
                      className="orbit-tap orbit-hover-lift orbit-kpi-p1 text-left rounded-2xl bg-orbit-card border border-indigo-500/25 hover:border-indigo-400/60 p-3.5 sm:p-4 transition cursor-pointer min-w-0"
                    >
                      <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                        Tasks &amp; Due
                      </div>
                      <div className="text-lg sm:text-xl font-mono-num font-extrabold text-white mt-1">
                        {snap === null ? '—' : `${snap.openTasks} open`}
                      </div>
                      <div className="text-[11px] font-mono-num text-amber-300 mt-0.5 truncate">
                        {snap === null ? 'Loading…' : `${snap.dueTodayTasks} due today`}
                      </div>
                    </button>
                  )}

                  {showHabits && (
                    <button
                      type="button"
                      onClick={() => onSelectApp('habits')}
                      className="orbit-tap orbit-hover-lift orbit-kpi-p3 text-left rounded-2xl bg-orbit-card border border-amber-500/25 hover:border-amber-400/60 p-3.5 sm:p-4 transition cursor-pointer min-w-0"
                    >
                      <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                        Habits &amp; Gym
                      </div>
                      <div className="text-lg sm:text-xl font-mono-num font-extrabold text-amber-300 mt-1">
                        {snap === null ? '—' : `${snap.habitsDone} / ${snap.habitsTotal}`}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate mt-0.5">
                        {snap?.todayGymSplit ? `Gym: ${snap.todayGymSplit}` : 'Rest / Custom'}
                      </div>
                    </button>
                  )}

                  {showTravel && (
                    <button
                      type="button"
                      onClick={() => onSelectApp('travel')}
                      className={`orbit-tap orbit-hover-lift orbit-kpi-p2 ${
                        kpiCount === 3 ? 'col-span-2 sm:col-span-1' : ''
                      } text-left rounded-2xl bg-orbit-card border border-cyan-500/25 hover:border-cyan-400/60 p-3.5 sm:p-4 transition cursor-pointer flex sm:flex-col items-center sm:items-stretch justify-between gap-2 min-w-0`}
                    >
                      <div className="min-w-0">
                        <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                          Next Trip
                        </div>
                        <div className="text-base sm:text-lg font-extrabold text-cyan-300 truncate mt-0.5 sm:mt-1">
                          {snap?.nextTrip ? snap.nextTrip.destination : 'No trip'}
                        </div>
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono-num shrink-0 sm:mt-0.5">
                        {snap?.nextTrip
                          ? snap.nextTrip.daysLeft === 0
                            ? 'Starts today!'
                            : `In ${snap.nextTrip.daysLeft}d · ${snap.nextTrip.startDate.slice(5)}`
                          : 'Open Planner →'}
                      </div>
                    </button>
                  )}
                </div>
              )}

              {/* Compact Micro-App Quick Launch Card */}
              <div className="orbit-glass-card rounded-2xl bg-orbit-card border border-white/8 p-3.5 sm:p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[13px] font-bold text-white">Your Micro-Apps</h2>
                  <span className="text-[11px] font-mono-num text-slate-400">
                    {visibleApps.length} active
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {visibleApps.map((app) => (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => onSelectApp(app.id)}
                      className="orbit-tap orbit-hover-lift group text-left rounded-xl p-3 border bg-orbit-bg/60 border-white/8 hover:border-emerald-500/50 transition flex flex-col sm:flex-row items-start sm:items-center gap-2.5 sm:gap-3 cursor-pointer min-w-0"
                    >
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                        style={{ backgroundColor: `${app.accent}20`, color: app.accent }}
                      >
                        {renderMicroAppIcon(app.iconName, 'w-[18px] h-[18px]')}
                      </div>
                      <div className="min-w-0 flex-1 w-full">
                        <div className="flex items-center justify-between gap-1">
                          <h3 className="text-[13px] font-bold text-white truncate">{app.name}</h3>
                          <ArrowRight className="w-3.5 h-3.5 text-emerald-400 opacity-50 group-hover:translate-x-0.5 transition shrink-0 hidden sm:block" />
                        </div>
                        <p className="text-[10.5px] sm:text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                          {app.tagline}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Calendar & Reminders Rail */}
            {showRightRail && (
              <div className="space-y-3.5 sm:space-y-4 min-w-0">
                {/* Compact Current-Month Calendar Card */}
                <div className="orbit-glass-card rounded-2xl bg-orbit-card border border-white/8 p-3.5 sm:p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[13px] font-bold text-white">{calendarModel.monthTitle}</h2>
                    <button
                      type="button"
                      onClick={() => onSelectApp('tasks')}
                      className="orbit-tap min-h-[36px] sm:min-h-0 px-2 sm:px-0 text-[11px] font-semibold text-emerald-400 hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer whitespace-nowrap"
                    >
                      <Calendar className="w-3 h-3" /> Calendar →
                    </button>
                  </div>
                  <div className="grid grid-cols-7 gap-0.5 text-center">
                    {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, idx) => (
                      <span
                        key={`${d}-${idx}`}
                        className="h-6 flex items-center justify-center text-[10px] font-bold text-slate-400"
                      >
                        {d}
                      </span>
                    ))}
                    {Array.from({ length: calendarModel.mondayOffset }).map((_, i) => (
                      <span key={`empty-${i}`} />
                    ))}
                    {calendarModel.cells.map((cell) => (
                      <button
                        key={cell.day}
                        type="button"
                        onClick={() => onSelectApp('tasks')}
                        className={`relative h-9 sm:h-7 rounded-lg text-[11px] font-semibold font-mono-num flex items-center justify-center transition cursor-pointer ${
                          cell.isToday
                            ? 'bg-emerald-500 text-slate-950 font-bold'
                            : 'text-slate-200 hover:bg-white/[0.06]'
                        }`}
                      >
                        <span>{cell.day}</span>
                        {cell.hasDot && !cell.isToday && (
                          <span
                            aria-hidden="true"
                            className="absolute bottom-0.5 w-1 h-1 rounded-full bg-emerald-400"
                          />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Today's Reminders Rail */}
                {showTasks && (
                  <div className="orbit-glass-card rounded-2xl bg-orbit-card border border-white/8 p-3.5 sm:p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-[13px] font-bold text-white inline-flex items-center gap-1.5">
                        <Bell className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        Today&apos;s Reminders
                      </h2>
                      <span className="text-[11px] font-mono-num text-slate-400">
                        {snap?.todayReminders.length ?? 0}
                      </span>
                    </div>
                    {snap && snap.todayReminders.length > 0 ? (
                      <div className="space-y-1.5">
                        {snap.todayReminders.slice(0, 6).map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => onSelectApp('tasks')}
                            className="orbit-tap w-full text-left min-h-[44px] px-3 py-2 rounded-xl bg-orbit-bg/70 border border-white/8 hover:border-cyan-500/40 cursor-pointer flex items-center gap-2.5 text-xs transition"
                          >
                            <span className="font-mono-num text-[10.5px] font-bold text-slate-400 w-14 shrink-0">
                              {r.time || 'Today'}
                            </span>
                            <span className="font-semibold text-white truncate flex-1">{r.title}</span>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="px-3 py-5 rounded-xl bg-orbit-bg/50 border border-dashed border-white/10 text-center">
                        <p className="text-xs font-semibold text-slate-300">All clear for today</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Reminders added in Life Desk appear here.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
