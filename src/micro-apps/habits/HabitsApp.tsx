import React from 'react';
import { Flame, Dumbbell, Footprints, Timer, LayoutDashboard } from 'lucide-react';
import type { MicroAppProps } from '../../core/types';
import { useHabitsApp } from './parts/useHabitsApp';
import { HabitsDashboardTab } from './parts/HabitsDashboardTab';
import { HabitsListTab } from './parts/HabitsListTab';
import { HabitsGymTab } from './parts/HabitsGymTab';
import { HabitsRunningTab } from './parts/HabitsRunningTab';

export const HabitsApp: React.FC<MicroAppProps> = (props) => {
  const ctx = useHabitsApp(props);
  const { db, restSeconds, setRestSeconds, setTab, tab, toast } = ctx;
  if (!db) {
    return (
      <div className="h-full flex items-center justify-center text-sm text-slate-400">
        Loading Habits & Fitness...
      </div>
    );
  }
  return (
    <div className="flex flex-col h-full">
      <div className="sticky top-0 z-20 bg-orbit-bg/90 backdrop-blur-md border-b border-white/6 px-3 sm:px-6 py-2 sm:py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full">
          {(
            [
              { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: <LayoutDashboard className="w-4 h-4 text-indigo-400" /> },
              { id: 'habits', label: 'Daily Habits', shortLabel: 'Habits', icon: <Flame className="w-4 h-4 text-amber-400" /> },
              { id: 'gym', label: 'Gym & Weights', shortLabel: 'Gym', icon: <Dumbbell className="w-4 h-4 text-emerald-400" /> },
              { id: 'running', label: 'Running Log', shortLabel: 'Run', icon: <Footprints className="w-4 h-4 text-cyan-400" /> },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`orbit-tap flex items-center gap-1.5 px-2.5 sm:px-3 py-2 sm:py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${
                tab === t.id
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
              }`}
            >
              {t.icon}
              <span className="sm:hidden">{t.shortLabel}</span>
              <span className="hidden sm:inline">{t.label}</span>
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
      <div className="flex-1 overflow-y-auto px-3.5 sm:px-6 py-4 sm:py-5 pb-28 sm:pb-8 max-w-7xl w-full mx-auto space-y-5">
        <HabitsDashboardTab ctx={ctx} />
        <HabitsListTab ctx={ctx} />
        <HabitsGymTab ctx={ctx} />
        <HabitsRunningTab ctx={ctx} />
      </div>
      {toast && (
        <div className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] sm:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-emerald-500 text-slate-950 font-semibold text-xs shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
};
