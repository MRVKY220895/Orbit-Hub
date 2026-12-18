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
  Palmtree,
  Dumbbell,
  PartyPopper,
  Target,
  Cake,
  Receipt,
  Briefcase,
  ImagePlus,
  Volume2,
  MessageCircle,
  X,
  Sparkles,
  ShieldCheck,
  Upload,
  Download,
  RefreshCw,
  Edit3,
  Check,
} from 'lucide-react';
import { buildWhatsAppUrl, playReminderTone, REMINDER_TONES } from '../../../core/reminderNotifier';
import {
  buildFestivalTemplateCSV,
  downloadTextFile,
  exportRemindersToCSV,
  parseFestivalsCSV,
} from '../festivalCodec';
import {
  getArtworkForFestivalTitle,
  SHASHTI_AND_FESTIVALS_PACK,
} from '../festivalArtwork';
import type { ReminderToneId } from '../../../core/types';
import type {
  CalendarReminder,
  ReminderCategory,
  ReminderIconType,
  ReminderRepeat,
  TaskItem,
} from '../types';

interface CalendarRemindersPanelProps {
  reminders: CalendarReminder[];
  calendarImages: Record<string, string>;
  tasks: TaskItem[];
  onSaveReminders: (next: CalendarReminder[]) => void;
  onSaveCalendarImages: (next: Record<string, string>) => void;
  onMarkTaskDone: (id: string) => void;
  onSyncAcrossApps?: () => Promise<void>;
}

function resizeImageToDataUrl(file: File, maxDim = 360): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable'));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const CATEGORY_META: Record<ReminderCategory, { label: string; badge: string; dot: string }> = {
  personal: { label: 'Personal', badge: 'bg-emerald-500/15 text-emerald-300', dot: '#10B981' },
  work: { label: 'Work', badge: 'bg-indigo-500/15 text-indigo-300', dot: '#6366F1' },
  birthday: { label: 'Birthday / Event', badge: 'bg-pink-500/15 text-pink-300', dot: '#EC4899' },
  bill: { label: 'Bill / Payment', badge: 'bg-amber-500/15 text-amber-300', dot: '#F59E0B' },
  health: { label: 'Health / Gym', badge: 'bg-cyan-500/15 text-cyan-300', dot: '#06B6D4' },
  festival: { label: 'Festival / Holiday', badge: 'bg-fuchsia-500/15 text-fuchsia-300', dot: '#D946EF' },
  other: { label: 'Other', badge: 'bg-white/10 text-slate-300', dot: '#94A3B8' },
};

function resolveIconType(rem: CalendarReminder): ReminderIconType {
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

function getIconStyle(icon: ReminderIconType): {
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

function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function reminderOccursOn(rem: CalendarReminder, dateKey: string): boolean {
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

function isReminderDoneOn(rem: CalendarReminder, dateKey: string): boolean {
  if (rem.repeat === 'none') return Boolean(rem.done);
  return (rem.completedDates || []).includes(dateKey);
}

export const CalendarRemindersPanel: React.FC<CalendarRemindersPanelProps> = ({
  reminders,
  calendarImages,
  tasks,
  onSaveReminders,
  onSaveCalendarImages,
  onMarkTaskDone,
  onSyncAcrossApps,
}) => {
  const [bulkMsg, setBulkMsg] = useState<string | null>(null);
  const [syncingApps, setSyncingApps] = useState(false);
  const [editingRemId, setEditingRemId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editRepeat, setEditRepeat] = useState<ReminderRepeat>('none');
  const [editCategory, setEditCategory] = useState<ReminderCategory>('personal');
  const [editNotes, setEditNotes] = useState('');

  const startEditReminder = (rem: CalendarReminder) => {
    setEditingRemId(rem.id);
    setEditTitle(rem.title);
    setEditDate(rem.date);
    setEditTime(rem.time || '09:00');
    setEditRepeat(rem.repeat);
    setEditCategory(rem.category);
    setEditNotes(rem.notes || '');
  };

  const handleSaveEditedReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRemId || !editTitle.trim()) return;
    const next = reminders.map((r) =>
      r.id === editingRemId
        ? {
            ...r,
            title: editTitle.trim(),
            date: editDate || r.date,
            time: editTime || undefined,
            repeat: editRepeat,
            category: editCategory,
            notes: editNotes.trim() || undefined,
          }
        : r
    );
    onSaveReminders(next);
    setEditingRemId(null);
    showBulkMsg('Reminder updated.');
  };

  const showBulkMsg = (m: string) => {
    setBulkMsg(m);
    setTimeout(() => setBulkMsg(null), 3500);
  };

  const handleDownloadFestivalTemplate = () => {
    downloadTextFile(
      `orbit_festivals_template_${new Date().getFullYear()}.csv`,
      buildFestivalTemplateCSV(new Date().getFullYear())
    );
    showBulkMsg('Downloaded CSV festival template.');
  };

  const handleExportReminders = () => {
    downloadTextFile(
      `orbit_calendar_reminders_${new Date().toISOString().slice(0, 10)}.csv`,
      exportRemindersToCSV(reminders)
    );
    showBulkMsg(`Exported ${reminders.length} calendar reminders & festivals.`);
  };

  const handleImportFestivalsFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const { imported, skipped } = parseFestivalsCSV(text, reminders);
    if (imported.length > 0) {
      onSaveReminders([...imported, ...reminders]);
      const nextImages = { ...calendarImages };
      for (const rem of imported) {
        if (rem.category === 'festival' && !nextImages[rem.date]) {
          nextImages[rem.date] = getArtworkForFestivalTitle(rem.title);
        }
      }
      onSaveCalendarImages(nextImages);
      showBulkMsg(`Imported ${imported.length} festivals/reminders with artwork (${skipped} skipped).`);
    } else {
      showBulkMsg(`No new valid rows found (${skipped} skipped). Use the CSV template format.`);
    }
  };

  const handleQuickLoadFestivals = () => {
    const existingKeys = new Set(
      reminders.map((r) => `${r.title.trim().toLowerCase()}__${r.date}`)
    );
    const nowIso = new Date().toISOString();
    const toAdd: CalendarReminder[] = [];
    const nextImages = { ...calendarImages };
    let artAdded = 0;

    SHASHTI_AND_FESTIVALS_PACK.forEach((item, idx) => {
      const key = `${item.title.toLowerCase()}__${item.date}`;
      if (!existingKeys.has(key)) {
        existingKeys.add(key);
        toAdd.push({
          id: `rem_shashti_${Date.now().toString(36)}_${idx}`,
          title: item.title,
          date: item.date,
          time: item.time,
          repeat: item.repeat,
          category: 'festival',
          icon: 'festival',
          sourceType: 'festival',
          notes: item.notes,
          done: false,
          completedDates: [],
          createdAt: nowIso,
        });
      }
      if (!nextImages[item.date]) {
        nextImages[item.date] = item.artwork;
        artAdded++;
      }
    });

    if (toAdd.length > 0) {
      onSaveReminders([...toAdd, ...reminders]);
    }
    if (artAdded > 0) {
      onSaveCalendarImages(nextImages);
    }
    showBulkMsg(
      toAdd.length > 0 || artAdded > 0
        ? `Loaded ${toAdd.length} Shashti & Festival dates + ${artAdded} Murugan & Festival artworks into your Calendar!`
        : 'All Shashti & Festival dates and artworks are already loaded.'
    );
  };

  const handleSyncAppsClick = async () => {
    if (!onSyncAcrossApps) return;
    setSyncingApps(true);
    try {
      await onSyncAcrossApps();
      showBulkMsg('Synced Insurances, Bills, SIPs, Loans, Goals & Trips into Calendar.');
    } finally {
      setSyncingApps(false);
    }
  };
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
  const [tone, setTone] = useState<ReminderToneId>('chime');
  const [notes, setNotes] = useState('');
  const [waEnabled, setWaEnabled] = useState(false);
  const [waPhone, setWaPhone] = useState('');
  const [waMsg, setWaMsg] = useState('');
  const [waAutoOpen, setWaAutoOpen] = useState(true);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const jumpToDate = (dateKey: string) => {
    setSelectedDate(dateKey);
    const d = new Date(`${dateKey}T00:00:00`);
    setViewDate(new Date(d.getFullYear(), d.getMonth(), 1));
  };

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

  // Next 14 days agenda
  const upcomingReminders = useMemo(() => {
    const items: Array<{
      dateKey: string;
      label: string;
      reminder: CalendarReminder;
      done: boolean;
    }> = [];
    const seen = new Set<string>();
    const base = new Date();
    for (let i = 0; i < 14; i++) {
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
          // Deduplicate multi-day trip span in upcoming list
          const dedupeKey = r.endDate ? `${r.id}` : `${key}_${r.id}`;
          if (seen.has(dedupeKey)) continue;
          seen.add(dedupeKey);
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
      tone,
      whatsappPhone: waEnabled && waPhone.trim() ? waPhone.trim() : undefined,
      whatsappMessage: waEnabled && waMsg.trim() ? waMsg.trim() : undefined,
      whatsappAutoOpen: waEnabled ? waAutoOpen : undefined,
      sourceType: 'manual',
      notes: notes.trim() || undefined,
      done: false,
      completedDates: [],
      createdAt: new Date().toISOString(),
    };
    onSaveReminders([next, ...reminders]);
    setTitle('');
    setNotes('');
    setWaMsg('');
    setWaEnabled(false);
  };

  const handleUploadDateImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await resizeImageToDataUrl(file, 360);
      onSaveCalendarImages({ ...calendarImages, [selectedDate]: dataUrl });
    } catch {
      // ignore
    }
  };

  const handleRemoveDateImage = (dateKey: string) => {
    const next = { ...calendarImages };
    delete next[dateKey];
    onSaveCalendarImages(next);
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
      {/* Left: Interactive Monthly Calendar with Pastel Highlights & Small Icons */}
      <div className="lg:col-span-7 rounded-2xl bg-[#12151E] border border-white/8 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarIcon className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-bold text-white">{monthLabel}</h2>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => jumpToDate(todayKey)}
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

        {/* Legend Strip */}
        <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-400">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-fuchsia-500/15 text-fuchsia-300">
            <Sparkles className="w-3 h-3" /> Festival
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300">
            <ShieldCheck className="w-3 h-3" /> Insurance
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300">
            <Palmtree className="w-3 h-3" /> Trip
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300">
            <Dumbbell className="w-3 h-3" /> Gym
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-300">
            <PartyPopper className="w-3 h-3" /> Event
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300">
            <Target className="w-3 h-3" /> Goal / Bill
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-pink-500/15 text-pink-300">
            <Cake className="w-3 h-3" /> Birthday
          </span>
        </div>

        {/* Bulk Festivals Import / Export & Cross-App Sync Bar */}
        <div className="flex flex-wrap items-center gap-1.5 p-2.5 rounded-xl bg-[#0B0D12] border border-white/6">
          {onSyncAcrossApps && (
            <button
              type="button"
              disabled={syncingApps}
              onClick={handleSyncAppsClick}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-[11px] font-semibold text-emerald-300 transition"
              title="Pull Insurances, Recurring Bills, SIPs, Loans, Goals, Trips & Events into Calendar"
            >
              <RefreshCw className={`w-3 h-3 ${syncingApps ? 'animate-spin' : ''}`} />
              Sync All Apps
            </button>
          )}
          <button
            type="button"
            onClick={handleQuickLoadFestivals}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border border-fuchsia-500/30 text-[11px] font-semibold text-fuchsia-300 transition"
            title="Load 2026-2027 Monthly Shashti (Murugan image) & Major Festivals with artwork"
          >
            <Sparkles className="w-3 h-3" /> Shashti & Festivals + Art
          </button>
          <button
            type="button"
            onClick={handleDownloadFestivalTemplate}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-medium text-slate-300 transition"
          >
            <Download className="w-3 h-3" /> CSV Template
          </button>
          <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-medium text-slate-200 cursor-pointer transition">
            <Upload className="w-3 h-3 text-emerald-400" /> Import CSV
            <input type="file" accept=".csv,text/csv" onChange={handleImportFestivalsFile} className="hidden" />
          </label>
          <button
            type="button"
            onClick={handleExportReminders}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-medium text-slate-300 transition ml-auto"
          >
            <Download className="w-3 h-3" /> Export CSV
          </button>
        </div>

        {bulkMsg && (
          <div className="px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-300">
            {bulkMsg}
          </div>
        )}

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
              return <div key={`empty_${idx}`} className="h-18 sm:h-20 rounded-xl bg-white/[0.01]" />;
            }
            const dayRems = reminders.filter((r) => reminderOccursOn(r, cell.dateKey!));
            const dayTasks = tasksByDate.get(cell.dateKey) || [];
            const isToday = cell.dateKey === todayKey;
            const isSelected = cell.dateKey === selectedDate;
            const openCount =
              dayRems.filter((r) => !isReminderDoneOn(r, cell.dateKey!)).length +
              dayTasks.filter((t) => t.status !== 'done').length;

            // Highlight cell with distinct Completed emerald-teal color when all events on this day are done
            const allCompletedOnDay = dayRems.length > 0 && openCount === 0;
            const primaryIcon =
              dayRems.length > 0 ? resolveIconType(dayRems[0]) : dayTasks.length > 0 ? 'work' : null;
            const highlightCls = allCompletedOnDay
              ? 'bg-teal-500/18 border-teal-400/50'
              : primaryIcon
                ? getIconStyle(primaryIcon).cellBg
                : 'bg-[#0B0D12] border-white/6';

            // Unique icons for this day
            const iconBadges = Array.from(
              new Map(dayRems.map((r) => [resolveIconType(r), getIconStyle(resolveIconType(r))])).entries()
            );
            const datePhoto = calendarImages[cell.dateKey];

            return (
              <button
                key={cell.dateKey}
                type="button"
                onClick={() => setSelectedDate(cell.dateKey!)}
                className={`relative overflow-hidden h-18 sm:h-20 rounded-xl p-1.5 flex flex-col justify-between text-left border transition ${
                  isSelected
                    ? 'bg-emerald-500/20 border-emerald-500 ring-2 ring-emerald-500/40'
                    : isToday
                    ? `${highlightCls} ring-1 ring-indigo-500/60`
                    : `${highlightCls} hover:border-white/30`
                }`}
              >
                {datePhoto && (
                  <>
                    <img
                      src={datePhoto}
                      alt=""
                      className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                    />
                    <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/20 to-black/65 pointer-events-none" />
                  </>
                )}
                <div className="relative z-10 flex items-center justify-between">
                  <span
                    className={`text-xs font-mono-num font-bold ${
                      datePhoto
                        ? 'text-white drop-shadow'
                        : isSelected
                        ? 'text-emerald-300'
                        : isToday
                        ? 'text-indigo-300'
                        : 'text-slate-200'
                    }`}
                  >
                    {cell.day}
                  </span>
                  {openCount > 0 && (
                    <span className="text-[9px] font-mono-num font-bold px-1 rounded bg-black/40 text-white">
                      {openCount}
                    </span>
                  )}
                </div>

                {/* Small Icons Strip */}
                <div className="relative z-10 flex flex-wrap items-center gap-1">
                  {iconBadges.slice(0, 3).map(([k, meta]) => (
                    <span
                      key={k}
                      className={`p-0.5 rounded-md inline-flex items-center justify-center ${meta.chipCls}`}
                    >
                      {meta.el}
                    </span>
                  ))}
                  {dayTasks.length > 0 && (
                    <span className="p-0.5 rounded-md inline-flex items-center justify-center bg-amber-500/20 text-amber-300">
                      <CheckSquare className="w-3 h-3" />
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Upcoming 14 Days Strip */}
        <div className="pt-3 border-t border-white/8 space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            <Bell className="w-3.5 h-3.5 text-amber-400" /> Upcoming Reminders & Events ({upcomingReminders.length})
          </div>
          {upcomingReminders.length === 0 ? (
            <p className="text-xs text-slate-500">No upcoming reminders scheduled for the next 14 days.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {upcomingReminders.slice(0, 8).map((item) => {
                const iconMeta = getIconStyle(resolveIconType(item.reminder));
                return (
                  <div
                    key={`${item.dateKey}_${item.reminder.id}`}
                    onClick={() => jumpToDate(item.dateKey)}
                    className="p-2.5 rounded-xl bg-[#0B0D12] border border-white/6 hover:border-emerald-500/40 cursor-pointer flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`p-1.5 rounded-lg shrink-0 ${iconMeta.chipCls}`}>
                        {iconMeta.el}
                      </span>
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
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right: Selected Day Details + Quick Add Reminder */}
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4 sm:p-5 space-y-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                Selected Date
              </div>
              <h3 className="text-sm font-bold text-white">{selectedLabel}</h3>
            </div>
            <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-cyan-300 cursor-pointer shrink-0">
              <ImagePlus className="w-3.5 h-3.5" />
              {calendarImages[selectedDate] ? 'Change Photo' : 'Add Photo'}
              <input type="file" accept="image/*" onChange={handleUploadDateImage} className="hidden" />
            </label>
          </div>

          {/* Date Photo Preview */}
          {calendarImages[selectedDate] && (
            <div className="relative rounded-xl overflow-hidden border border-white/10 h-32">
              <img
                src={calendarImages[selectedDate]}
                alt="Calendar date photo"
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => handleRemoveDateImage(selectedDate)}
                title="Remove date photo"
                className="absolute top-2 right-2 p-1 rounded-full bg-black/70 text-white hover:bg-rose-500"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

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

            {/* Alert Tone Selector + Test */}
            <div className="flex items-center gap-2">
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value as ReminderToneId)}
                className="flex-1 px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200 focus:outline-none"
              >
                {REMINDER_TONES.map((rt) => (
                  <option key={rt.id} value={rt.id} className="bg-[#12151E]">
                    Tone: {rt.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => playReminderTone(tone)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-amber-300"
              >
                <Volume2 className="w-3.5 h-3.5" /> Test
              </button>
              <button
                type="button"
                onClick={() => setWaEnabled((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold transition ${
                  waEnabled
                    ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                    : 'bg-white/5 border-white/10 text-slate-300'
                }`}
              >
                <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
              </button>
            </div>

            {/* Scheduled WhatsApp Message Fields */}
            {waEnabled && (
              <div className="p-2.5 rounded-xl bg-[#0B0D12] border border-emerald-500/30 space-y-2">
                <input
                  type="text"
                  placeholder="Recipient WhatsApp phone with country code (e.g. 919876543210, optional)"
                  value={waPhone}
                  onChange={(e) => setWaPhone(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-[11px] font-mono-num text-white"
                />
                <textarea
                  rows={2}
                  placeholder="Scheduled WhatsApp message to send at reminder time..."
                  value={waMsg}
                  onChange={(e) => setWaMsg(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white"
                />
                <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={waAutoOpen}
                    onChange={(e) => setWaAutoOpen(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  Auto-open WhatsApp chat when scheduled time hits
                </label>
              </div>
            )}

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
                className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-55 text-xs font-semibold text-slate-950 transition"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
          </form>
        </div>

        {/* Reminders on Selected Date */}
        <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-2.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Reminders & Synced Events ({selectedDayReminders.length})
          </div>
          {selectedDayReminders.length === 0 ? (
            <p className="text-xs text-slate-500 py-3">No reminders for this date.</p>
          ) : (
            <div className="space-y-2">
              {selectedDayReminders.map((rem) => {
                const done = isReminderDoneOn(rem, selectedDate);
                const iconMeta = getIconStyle(resolveIconType(rem));
                const isEditing = editingRemId === rem.id;

                if (isEditing) {
                  return (
                    <form
                      key={rem.id}
                      onSubmit={handleSaveEditedReminder}
                      className="p-3 rounded-xl bg-[#0B0D12] border border-emerald-500/40 space-y-2"
                    >
                      <input
                        type="text"
                        required
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                      />
                      <div className="grid grid-cols-3 gap-1.5">
                        <input
                          type="date"
                          value={editDate}
                          onChange={(e) => setEditDate(e.target.value)}
                          className="px-2 py-1 rounded-lg bg-[#12151E] border border-white/10 text-[11px] text-slate-200"
                        />
                        <input
                          type="time"
                          value={editTime}
                          onChange={(e) => setEditTime(e.target.value)}
                          className="px-2 py-1 rounded-lg bg-[#12151E] border border-white/10 text-[11px] font-mono-num text-slate-200"
                        />
                        <select
                          value={editRepeat}
                          onChange={(e) => setEditRepeat(e.target.value as ReminderRepeat)}
                          className="px-2 py-1 rounded-lg bg-[#12151E] border border-white/10 text-[11px] text-slate-200"
                        >
                          <option value="none" className="bg-[#12151E]">Once</option>
                          <option value="daily" className="bg-[#12151E]">Daily</option>
                          <option value="weekly" className="bg-[#12151E]">Weekly</option>
                          <option value="monthly" className="bg-[#12151E]">Monthly</option>
                          <option value="yearly" className="bg-[#12151E]">Yearly</option>
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value as ReminderCategory)}
                          className="px-2 py-1 rounded-lg bg-[#12151E] border border-white/10 text-[11px] text-slate-200"
                        >
                          {(Object.keys(CATEGORY_META) as ReminderCategory[]).map((k) => (
                            <option key={k} value={k} className="bg-[#12151E]">
                              {CATEGORY_META[k].label}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          placeholder="Notes..."
                          value={editNotes}
                          onChange={(e) => setEditNotes(e.target.value)}
                          className="px-2 py-1 rounded-lg bg-[#12151E] border border-white/10 text-[11px] text-slate-200"
                        />
                      </div>
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingRemId(null)}
                          className="px-2.5 py-1 rounded-lg bg-white/5 text-[11px] text-slate-400"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-[11px]"
                        >
                          <Check className="w-3 h-3" /> Save
                        </button>
                      </div>
                    </form>
                  );
                }

                return (
                  <div
                    key={rem.id}
                    className={`p-3 rounded-xl border flex items-start justify-between gap-2.5 transition ${
                      done
                        ? 'bg-teal-500/12 border-teal-400/40'
                        : 'bg-[#0B0D12] border-white/6'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => handleToggleDone(rem, selectedDate)}
                        className="mt-0.5 text-slate-400 hover:text-teal-300 shrink-0"
                        title={done ? 'Completed — click to mark open' : 'Mark completed'}
                      >
                        {done ? (
                          <CheckCircle2 className="w-4 h-4 text-teal-400" />
                        ) : (
                          <Circle className="w-4 h-4" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`p-1 rounded-md shrink-0 ${iconMeta.chipCls}`}>
                            {iconMeta.el}
                          </span>
                          <span
                            className={`text-xs font-semibold ${
                              done ? 'line-through text-teal-300' : 'text-white'
                            }`}
                          >
                            {rem.title}
                          </span>
                          {done && (
                            <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-teal-500/25 text-teal-200 border border-teal-400/30">
                              Completed
                            </span>
                          )}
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
                        {rem.whatsappMessage && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                window.open(
                                  buildWhatsAppUrl(rem.whatsappPhone, rem.whatsappMessage!),
                                  '_blank',
                                  'noopener'
                                )
                              }
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-[10px] font-bold text-emerald-300"
                            >
                              <MessageCircle className="w-3 h-3" /> Send WhatsApp Now
                            </button>
                            <span className="text-[10px] text-slate-400 truncate max-w-[180px]">
                              "{rem.whatsappMessage}"
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditReminder(rem)}
                        title="Edit reminder or synced event"
                        className="p-1 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-white/5"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteReminder(rem.id)}
                        title="Delete reminder"
                        className="p-1 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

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
