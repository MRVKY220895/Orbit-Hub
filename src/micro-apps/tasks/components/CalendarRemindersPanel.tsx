import React, { useMemo, useState } from 'react';
import {
  Bell,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  CheckCircle2,
  Circle,
  Trash2,
  Clock,
  Repeat,
  CheckSquare,
} from 'lucide-react';
import type { CalendarReminder, ReminderCategory, ReminderRepeat, TaskItem } from '../types';

interface CalendarRemindersPanelProps {
  reminders: CalendarReminder[];
  tasks: TaskItem[];
  onSaveReminders: (next: CalendarReminder[]) => void;
  onMarkTaskDone: (id: string) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const CATEGORY_META: Record<ReminderCategory, { label: string; badge: string; dot: string }> = {
  personal: { label: 'Personal', badge: 'bg-emerald-500/15 text-emerald-300', dot: '#10B981' },
  work: { label: 'Work', badge: 'bg-indigo-500/15 text-indigo-300', dot: '#6366F1' },
  birthday: { label: 'Birthday / Event', badge: 'bg-pink-500/15 text-pink-300', dot: '#EC4899' },
  bill: { label: 'Bill / Payment', badge: 'bg-amber-500/15 text-amber-300', dot: '#F59E0B' },
  health: { label: 'Health / Gym', badge: 'bg-cyan-500/15 text-cyan-300', dot: '#06B6D4' },
  other: { label: 'Other', badge: 'bg-white/10 text-slate-300', dot: '#94A3B8' },
};

function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function reminderOccursOn(rem: CalendarReminder, dateKey: string): boolean {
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

function isReminderDoneOn(rem: CalendarReminder, dateKey: string): boolean {
  if (rem.repeat === 'none') return Boolean(rem.done);
  return (rem.completedDates || []).includes(dateKey);
}

export const CalendarRemindersPanel: React.FC<CalendarRemindersPanelProps> = ({
  reminders,
  tasks,
  onSaveReminders,
  onMarkTaskDone,
}) => {
  const todayKey = useMemo(() => toDateKey(new Date()), []);
  const [viewDate, setViewDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);

  // Add Reminder form
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('09:00');
  const [repeat, setRepeat] = useState<ReminderRepeat>('none');
  const [category, setCategory] = useState<ReminderCategory>('personal');
  const [notes, setNotes] = useState('');

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const calendarCells = useMemo(() => {
    const firstDayIdx = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ dateKey: string | null; day: number | null }> = [];
    for (let i = 0; i < firstDayIdx; i++) cells.push({ dateKey: null, day: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ dateKey: key, day: d });
    }
    return cells;
  }, [year, month]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, TaskItem[]>();
    for (const t of tasks) {
      if (!t.dueDate || t.deletedAt) continue;
      const list = map.get(t.dueDate) || [];
      list.push(t);
      map.set(t.dueDate, list);
    }
    return map;
  }, [tasks]);

  const selectedDayReminders = useMemo(() => {
    return reminders
      .filter((r) => reminderOccursOn(r, selectedDate))
      .sort((a, b) => (a.time || '23:59').localeCompare(b.time || '23:59'));
  }, [reminders, selectedDate]);

  const selectedDayTasks = useMemo(() => {
    return tasksByDate.get(selectedDate) || [];
  }, [tasksByDate, selectedDate]);

  // Next 7 days agenda
  const upcoming7Days = useMemo(() => {
    const items: Array<{
      dateKey: string;
      label: string;
      reminder: CalendarReminder;
      done: boolean;
    }> = [];
    const base = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
      const key = toDateKey(d);
      const label =
        i === 0
          ? 'Today'
          : i === 1
          ? 'Tomorrow'
          : d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
      for (const r of reminders) {
        if (reminderOccursOn(r, key)) {
          items.push({ dateKey: key, label, reminder: r, done: isReminderDoneOn(r, key) });
        }
      }
    }
    return items;
  }, [reminders]);

  const handleAddReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const next: CalendarReminder = {
      id: `rem_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      title: title.trim(),
      date: selectedDate,
      time: time || undefined,
      repeat,
      category,
      notes: notes.trim() || undefined,
      done: false,
      completedDates: [],
      createdAt: new Date().toISOString(),
    };
    onSaveReminders([next, ...reminders]);
    setTitle('');
    setNotes('');
  };

  const handleToggleDone = (rem: CalendarReminder, dateKey: string) => {
    const next = reminders.map((r) => {
      if (r.id !== rem.id) return r;
      if (r.repeat === 'none') {
        return { ...r, done: !r.done };
      }
      const list = r.completedDates || [];
      const exists = list.includes(dateKey);
      return {
        ...r,
        completedDates: exists ? list.filter((x) => x !== dateKey) : [...list, dateKey],
      };
    });
    onSaveReminders(next);
  };

  const handleDeleteReminder = (id: string) => {
    onSaveReminders(reminders.filter((r) => r.id !== id));
  };

  const monthLabel = viewDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const selectedLabel = new Date(`${selectedDate}T00:00:00`).toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Interactive Monthly Calendar */}
      <div className="lg:col-span-7 rounded-2xl bg-[#12151E] border border-white/8 p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarIcon className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-bold text-white">{monthLabel}</h2>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const now = new Date();
                setViewDate(new Date(now.getFullYear(), now.getMonth(), 1));
                setSelectedDate(todayKey);
              }}
              className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-slate-300"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setViewDate(new Date(year, month - 1, 1))}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewDate(new Date(year, month + 1, 1))}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 gap-1.5 text-center">
          {WEEKDAYS.map((w) => (
            <div key={w} className="text-[10px] font-bold uppercase tracking-wider text-slate-500 py-1">
              {w}
            </div>
          ))}
        </div>

        {/* Days Grid */}
        <div className="grid grid-cols-7 gap-1.5">
          {calendarCells.map((cell, idx) => {
            if (!cell.dateKey) {
              return <div key={`empty_${idx}`} className="h-16 sm:h-20 rounded-xl bg-white/[0.01]" />;
            }
            const dayRems = reminders.filter((r) => reminderOccursOn(r, cell.dateKey!));
            const dayTasks = tasksByDate.get(cell.dateKey) || [];
            const isToday = cell.dateKey === todayKey;
            const isSelected = cell.dateKey === selectedDate;
            const openCount =
              dayRems.filter((r) => !isReminderDoneOn(r, cell.dateKey!)).length +
              dayTasks.filter((t) => t.status !== 'done').length;

            return (
              <button
                key={cell.dateKey}
                type="button"
                onClick={() => setSelectedDate(cell.dateKey!)}
                className={`h-16 sm:h-20 rounded-xl p-1.5 flex flex-col justify-between text-left border transition ${
                  isSelected
                    ? 'bg-emerald-500/15 border-emerald-500/60 ring-1 ring-emerald-500/40'
                    : isToday
                    ? 'bg-indigo-500/10 border-indigo-500/40'
                    : 'bg-[#0B0D12] border-white/6 hover:border-white/20'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-xs font-mono-num font-bold ${
                      isSelected
                        ? 'text-emerald-300'
                        : isToday
                        ? 'text-indigo-300'
                        : 'text-slate-300'
                    }`}
                  >
                    {cell.day}
                  </span>
                  {openCount > 0 && (
                    <span className="text-[9px] font-mono-num px-1 rounded bg-white/10 text-slate-300">
                      {openCount}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1">
                  {dayRems.slice(0, 4).map((r) => (
                    <span
                      key={r.id}
                      className="w-2 h-2 rounded-full"
                      style={{
                        backgroundColor: CATEGORY_META[r.category].dot,
                        opacity: isReminderDoneOn(r, cell.dateKey!) ? 0.3 : 1,
                      }}
                    />
                  ))}
                  {dayTasks.slice(0, 2).map((t) => (
                    <span
                      key={t.id}
                      className="w-2 h-2 rounded-sm bg-amber-400"
                      style={{ opacity: t.status === 'done' ? 0.3 : 1 }}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>

        {/* Upcoming 7 Days Strip */}
        <div className="pt-3 border-t border-white/8 space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            <Bell className="w-3.5 h-3.5 text-amber-400" /> Next 7 Days Reminders ({upcoming7Days.length})
          </div>
          {upcoming7Days.length === 0 ? (
            <p className="text-xs text-slate-500">No upcoming reminders scheduled for the next 7 days.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {upcoming7Days.slice(0, 6).map((item) => (
                <div
                  key={`${item.dateKey}_${item.reminder.id}`}
                  onClick={() => setSelectedDate(item.dateKey)}
                  className="p-2.5 rounded-xl bg-[#0B0D12] border border-white/6 hover:border-emerald-500/40 cursor-pointer flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div
                      className={`text-xs font-semibold truncate ${
                        item.done ? 'line-through text-slate-500' : 'text-white'
                      }`}
                    >
                      {item.reminder.title}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {item.label}
                      {item.reminder.time ? ` · ${item.reminder.time}` : ''}
                    </div>
                  </div>
                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0 ${CATEGORY_META[item.reminder.category].badge}`}>
                    {CATEGORY_META[item.reminder.category].label}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right: Selected Day Details + Quick Add Reminder */}
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4 sm:p-5 space-y-3.5">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
              Selected Date
            </div>
            <h3 className="text-sm font-bold text-white">{selectedLabel}</h3>
          </div>

          {/* Add Reminder Form */}
          <form onSubmit={handleAddReminder} className="space-y-2.5 pt-1">
            <input
              type="text"
              placeholder="Add reminder (e.g., Pay rent, Doctor visit, Birthday...)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-slate-200 focus:outline-none"
              />
              <select
                value={repeat}
                onChange={(e) => setRepeat(e.target.value as ReminderRepeat)}
                className="px-2 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200 focus:outline-none"
              >
                <option value="none" className="bg-[#12151E]">Once</option>
                <option value="daily" className="bg-[#12151E]">Daily</option>
                <option value="weekly" className="bg-[#12151E]">Weekly</option>
                <option value="monthly" className="bg-[#12151E]">Monthly</option>
                <option value="yearly" className="bg-[#12151E]">Yearly</option>
              </select>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ReminderCategory)}
                className="px-2 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200 focus:outline-none"
              >
                {(Object.keys(CATEGORY_META) as ReminderCategory[]).map((k) => (
                  <option key={k} value={k} className="bg-[#12151E]">
                    {CATEGORY_META[k].label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Optional note..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="flex-1 px-3 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!title.trim()}
                className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-xs font-semibold text-slate-950 transition"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
          </form>
        </div>

        {/* Reminders on Selected Date */}
        <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-2.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Reminders ({selectedDayReminders.length})
          </div>
          {selectedDayReminders.length === 0 ? (
            <p className="text-xs text-slate-500 py-3">No reminders for this date.</p>
          ) : (
            <div className="space-y-2">
              {selectedDayReminders.map((rem) => {
                const done = isReminderDoneOn(rem, selectedDate);
                return (
                  <div
                    key={rem.id}
                    className="p-3 rounded-xl bg-[#0B0D12] border border-white/6 flex items-start justify-between gap-2.5"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => handleToggleDone(rem, selectedDate)}
                        className="mt-0.5 text-slate-400 hover:text-emerald-400 shrink-0"
                      >
                        {done ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <Circle className="w-4 h-4" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <div className={`text-xs font-semibold ${done ? 'line-through text-slate-500' : 'text-white'}`}>
                          {rem.title}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[10px]">
                          {rem.time && (
                            <span className="inline-flex items-center gap-0.5 text-slate-400 font-mono-num">
                              <Clock className="w-2.5 h-2.5" /> {rem.time}
                            </span>
                          )}
                          {rem.repeat !== 'none' && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white/5 text-slate-300 capitalize">
                              <Repeat className="w-2.5 h-2.5" /> {rem.repeat}
                            </span>
                          )}
                          <span className={`px-1.5 py-0.5 rounded font-semibold ${CATEGORY_META[rem.category].badge}`}>
                            {CATEGORY_META[rem.category].label}
                          </span>
                        </div>
                        {rem.notes && <p className="text-[11px] text-slate-400 mt-1">{rem.notes}</p>}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteReminder(rem.id)}
                      className="p-1 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Tasks Due on Selected Date */}
          {selectedDayTasks.length > 0 && (
            <div className="pt-3 border-t border-white/8 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                <CheckSquare className="w-3.5 h-3.5" /> Tasks Due This Day ({selectedDayTasks.length})
              </div>
              {selectedDayTasks.map((t) => (
                <div
                  key={t.id}
                  className="p-2.5 rounded-xl bg-[#0B0D12] border border-amber-500/20 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => onMarkTaskDone(t.id)}
                      className="text-slate-400 hover:text-emerald-400"
                    >
                      {t.status === 'done' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Circle className="w-4 h-4" />
                      )}
                    </button>
                    <span
                      className={`text-xs font-medium truncate ${
                        t.status === 'done' ? 'line-through text-slate-500' : 'text-slate-200'
                      }`}
                    >
                      {t.title}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 capitalize">{t.workspace}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
