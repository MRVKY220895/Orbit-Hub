import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getCurrencySymbol } from '../core/currency';
import {
  Search,
  X,
  Wallet,
  CheckSquare,
  Bell,
  BookOpen,
  Target,
  Compass,
  PartyPopper,
  Dumbbell,
  Flame,
  ArrowRight,
} from 'lucide-react';
import { loadMicroAppData } from '../core/db';
import { MICRO_APPS } from '../core/registry';
import type { FinanceDatabase } from '../micro-apps/finance/types';
import type { TasksDatabase } from '../micro-apps/tasks/types';
import type { HabitsDatabase } from '../micro-apps/habits/types';
import type { TravelDatabase } from '../micro-apps/travel/types';

interface CommandPaletteProps {
  isOpen: boolean;
  profileId: string | null;
  onClose: () => void;
  onSelectApp: (appId: string) => void;
}

interface SearchHit {
  id: string;
  appId: string;
  badge: string;
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  profileId,
  onClose,
  onSelectApp,
}) => {
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setTimeout(() => inputRef.current?.focus(), 40);

    if (!profileId) return;
    let active = true;
    Promise.all([
      loadMicroAppData<FinanceDatabase>(profileId, 'finance'),
      loadMicroAppData<TasksDatabase>(profileId, 'tasks'),
      loadMicroAppData<HabitsDatabase>(profileId, 'habits'),
      loadMicroAppData<TravelDatabase>(profileId, 'travel'),
    ]).then(([fin, tasks, habits, travel]) => {
      if (!active) return;
      const items: SearchHit[] = [];

      // Micro-Apps quick jump
      for (const app of MICRO_APPS) {
        items.push({
          id: `app_${app.id}`,
          appId: app.id,
          badge: 'App',
          title: `Open ${app.name}`,
          subtitle: app.tagline,
          icon: <ArrowRight className="w-3.5 h-3.5 text-emerald-400" />,
        });
      }

      if (tasks) {
        for (const t of (tasks.tasks || []).filter((x) => !x.deletedAt)) {
          items.push({
            id: `tsk_${t.id}`,
            appId: 'tasks',
            badge: 'Task',
            title: t.title,
            subtitle: `${t.workspace} · ${t.status}${t.dueDate ? ` · Due ${t.dueDate}` : ''}`,
            icon: <CheckSquare className="w-3.5 h-3.5 text-indigo-400" />,
          });
        }
        for (const r of tasks.reminders || []) {
          items.push({
            id: `rem_${r.id}`,
            appId: 'tasks',
            badge: 'Reminder',
            title: r.title,
            subtitle: `${r.date}${r.time ? ` at ${r.time}` : ''}`,
            icon: <Bell className="w-3.5 h-3.5 text-cyan-400" />,
          });
        }
        for (const g of tasks.goals || []) {
          items.push({
            id: `gl_${g.id}`,
            appId: 'tasks',
            badge: 'Goal',
            title: g.title,
            subtitle: `${g.horizon === 'short' ? 'Short-Term' : 'Long-Term'} · ${g.progressPct}%`,
            icon: <Target className="w-3.5 h-3.5 text-amber-400" />,
          });
        }
        for (const p of tasks.notePages || []) {
          items.push({
            id: `note_${p.id}`,
            appId: 'tasks',
            badge: 'Note',
            title: p.title,
            subtitle: p.tags.join(', ') || 'OneNote Page',
            icon: <BookOpen className="w-3.5 h-3.5 text-indigo-300" />,
          });
        }
      }

      if (travel) {
        for (const tr of travel.trips || []) {
          items.push({
            id: `trp_${tr.id}`,
            appId: 'travel',
            badge: 'Trip',
            title: `${tr.title} (${tr.destination})`,
            subtitle: `${tr.startDate} → ${tr.endDate} · ${tr.numDays}d`,
            icon: <Compass className="w-3.5 h-3.5 text-cyan-400" />,
          });
        }
        for (const ev of travel.events || []) {
          items.push({
            id: `evt_${ev.id}`,
            appId: 'travel',
            badge: 'Event',
            title: ev.title,
            subtitle: `${ev.date}${ev.venue ? ` · ${ev.venue}` : ''}`,
            icon: <PartyPopper className="w-3.5 h-3.5 text-purple-400" />,
          });
        }
      }

      if (habits) {
        for (const h of habits.habits || []) {
          items.push({
            id: `hab_${h.id}`,
            appId: 'habits',
            badge: 'Habit',
            title: h.name,
            subtitle: `${h.targetPerWeek}x / week`,
            icon: <Flame className="w-3.5 h-3.5 text-amber-400" />,
          });
        }
        for (const wp of habits.workoutPlans || []) {
          items.push({
            id: `wp_${wp.id}`,
            appId: 'habits',
            badge: 'Gym Split',
            title: wp.name,
            subtitle: `${wp.dayLabel} · ${wp.exercises.length} exercises`,
            icon: <Dumbbell className="w-3.5 h-3.5 text-emerald-400" />,
          });
        }
      }

      if (fin) {
        for (const acc of fin.accounts || []) {
          items.push({
            id: `acc_${acc.name}`,
            appId: 'finance',
            badge: 'Account',
            title: acc.name,
            subtitle: acc.group,
            icon: <Wallet className="w-3.5 h-3.5 text-emerald-400" />,
          });
        }
        for (const tx of (fin.transactions || []).filter((t) => !t.deletedAt).slice(0, 120)) {
          items.push({
            id: `tx_${tx.id}`,
            appId: 'finance',
            badge: tx.type,
            title: `${tx.category}${tx.subCategory ? ` › ${tx.subCategory}` : ''} — ${getCurrencySymbol()}${Math.abs(tx.amount).toLocaleString()}`,
            subtitle: `${tx.account} · ${tx.timestamp.slice(0, 10)}${tx.notes ? ` · ${tx.notes}` : ''}`,
            icon: <Wallet className="w-3.5 h-3.5 text-emerald-400" />,
          });
        }
      }

      setHits(items);
    });

    return () => {
      active = false;
    };
  }, [isOpen, profileId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return hits.slice(0, 14);
    return hits
      .filter((h) => `${h.title} ${h.subtitle || ''} ${h.badge}`.toLowerCase().includes(q))
      .slice(0, 20);
  }, [hits, query]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-start justify-center pt-16 sm:pt-24 px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-orbit-card border border-white/15 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-white/8">
          <Search className="w-4 h-4 text-emerald-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && filtered.length > 0) {
                onSelectApp(filtered[0].appId);
                onClose();
              }
            }}
            placeholder="Search tasks, reminders, notes, goals, trips, events, transactions..."
            className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto divide-y divide-white/5">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No matches found for "{query}".
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectApp(item.appId);
                  onClose();
                }}
                className="w-full px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-white/[0.04] text-left transition"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="p-1.5 rounded-lg bg-white/5 shrink-0">{item.icon}</span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">{item.title}</div>
                    {item.subtitle && (
                      <div className="text-[11px] text-slate-400 truncate">{item.subtitle}</div>
                    )}
                  </div>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white/8 text-slate-300 shrink-0">
                  {item.badge}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
