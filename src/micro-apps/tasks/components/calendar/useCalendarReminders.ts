import React, { useMemo, useState } from 'react';
import { buildFestivalTemplateCSV, downloadTextFile, exportRemindersToCSV, parseFestivalsCSV } from '../../festivalCodec';
import { getArtworkForFestivalTitle, SHASHTI_AND_FESTIVALS_PACK } from '../../festivalArtwork';
import type { ReminderToneId } from '../../../../core/types';
import type { CalendarReminder, ExternalCalendarEvent, ExternalCalendarFeed, ReminderCategory, ReminderRepeat, TaskItem } from '../../types';
import { getIconStyle, isReminderDoneOn, reminderOccursOn, resizeImageToDataUrl, toDateKey } from './calendarMeta';

export interface CalendarRemindersPanelProps {
  profileId?: string;
  reminders: CalendarReminder[];
  externalCalendars?: ExternalCalendarFeed[];
  externalEventsCache?: ExternalCalendarEvent[];
  calendarImages: Record<string, string>;
  tasks: TaskItem[];
  onSaveReminders: (next: CalendarReminder[]) => void;
  onSaveExternalCalendars?: (feeds: ExternalCalendarFeed[], events: ExternalCalendarEvent[]) => void;
  onSaveCalendarImages: (next: Record<string, string>) => void;
  onMarkTaskDone: (id: string) => void;
  onSyncAcrossApps?: () => Promise<void>;
}

export function useCalendarReminders({ reminders, calendarImages, tasks, onSaveReminders, onSaveCalendarImages, onMarkTaskDone, onSyncAcrossApps }: CalendarRemindersPanelProps) {
  const [bulkMsg, setBulkMsg] = useState<string | null>(null);
  const [syncingApps, setSyncingApps] = useState(false);
  const [editingRemId, setEditingRemId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editRepeat, setEditRepeat] = useState<ReminderRepeat>('none');
  const [editCategory, setEditCategory] = useState<ReminderCategory>('personal');
  const [editNotes, setEditNotes] = useState('');
  const [editPhotoDataUrl, setEditPhotoDataUrl] = useState('');

  const startEditReminder = (rem: CalendarReminder) => {
    setEditingRemId(rem.id);
    setEditTitle(rem.title);
    setEditDate(rem.date);
    setEditTime(rem.time || '09:00');
    setEditRepeat(rem.repeat);
    setEditCategory(rem.category);
    setEditNotes(rem.notes || '');
    setEditPhotoDataUrl(rem.photoDataUrl || '');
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
            photoDataUrl: editPhotoDataUrl || undefined,
          }
        : r
    );
    onSaveReminders(next);
    setEditingRemId(null);
    setEditPhotoDataUrl('');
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
  const [photoDataUrl, setPhotoDataUrl] = useState('');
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
      photoDataUrl: photoDataUrl || undefined,
      notes: notes.trim() || undefined,
      done: false,
      completedDates: [],
      createdAt: new Date().toISOString(),
    };
    onSaveReminders([next, ...reminders]);
    setTitle('');
    setNotes('');
    setPhotoDataUrl('');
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
  return {
    bulkMsg,
    calendarCells,
    calendarImages,
    category,
    editCategory,
    editDate,
    editNotes,
    editPhotoDataUrl,
    editRepeat,
    editTime,
    editTitle,
    editingRemId,
    getIconStyle,
    handleAddReminder,
    handleDeleteReminder,
    handleDownloadFestivalTemplate,
    handleExportReminders,
    handleImportFestivalsFile,
    handleQuickLoadFestivals,
    handleRemoveDateImage,
    handleSaveEditedReminder,
    handleSyncAppsClick,
    handleToggleDone,
    handleUploadDateImage,
    isReminderDoneOn,
    jumpToDate,
    month,
    monthLabel,
    notes,
    photoDataUrl,
    onMarkTaskDone,
    onSaveCalendarImages,
    onSaveReminders,
    onSyncAcrossApps,
    reminderOccursOn,
    reminders,
    repeat,
    selectedDate,
    selectedDayReminders,
    selectedDayTasks,
    selectedLabel,
    setCategory,
    setEditCategory,
    setEditDate,
    setEditNotes,
    setEditPhotoDataUrl,
    setEditRepeat,
    setEditTime,
    setEditTitle,
    setEditingRemId,
    setNotes,
    setPhotoDataUrl,
    setRepeat,
    setSelectedDate,
    setTime,
    setTitle,
    setTone,
    setViewDate,
    setWaAutoOpen,
    setWaEnabled,
    setWaMsg,
    setWaPhone,
    startEditReminder,
    syncingApps,
    tasks,
    tasksByDate,
    time,
    title,
    todayKey,
    tone,
    upcomingReminders,
    waAutoOpen,
    waEnabled,
    waMsg,
    waPhone,
    year,
  };
}

export type CalendarRemindersController = ReturnType<typeof useCalendarReminders>;
