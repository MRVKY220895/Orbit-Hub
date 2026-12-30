import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Calendar as CalendarIcon,
  Camera,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Download,
  Edit3,
  MessageCircle,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Repeat,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { loadMicroAppData, saveMicroAppData } from '../../../core/db';
import { compressImageFileToDataUrl } from '../../../core/imageCompress';
import { buildWhatsAppUrl } from '../../../core/reminderNotifier';
import type { CalTrackFoodItem, HabitsDatabase } from '../../habits/types';
import type { ReminderCategory, ReminderRepeat } from '../types';
import { AddReminderDrawer } from './calendar/AddReminderDrawer';
import { CATEGORY_META, WEEKDAYS, resolveIconType } from './calendar/calendarMeta';
import {
  buildDayVisualQuadrant,
  filterReminderByLayers,
  loadSavedCalendarView,
  saveCalendarView,
  type CalendarLayerId,
  type DayPhotoSlot,
  type SavedCalendarViewPrefs,
} from './calendar/dayPhotoAggregator';
import { DayQuadrantCard } from './calendar/DayQuadrantCard';
import { ExternalCalendarsModal } from './calendar/ExternalCalendarsModal';
import { useCalendarReminders, type CalendarRemindersPanelProps } from './calendar/useCalendarReminders';

export const CalendarRemindersPanel: React.FC<CalendarRemindersPanelProps> = (props) => {
  const ctx = useCalendarReminders(props);
  const {
    bulkMsg, calendarCells, calendarImages, category, editCategory, editDate, editNotes, editPhotoDataUrl,
    editRepeat, editTime, editTitle, editingRemId, getIconStyle, handleAddReminder,
    handleDeleteReminder, handleDownloadFestivalTemplate, handleExportReminders,
    handleImportFestivalsFile, handleQuickLoadFestivals, handleRemoveDateImage,
    handleSaveEditedReminder, handleSyncAppsClick, handleToggleDone, isReminderDoneOn,
    jumpToDate, month, monthLabel, notes, photoDataUrl, onMarkTaskDone, onSaveCalendarImages,
    onSyncAcrossApps, reminderOccursOn, reminders, repeat, selectedDate,
    selectedDayReminders, selectedDayTasks, selectedLabel, setCategory, setEditCategory,
    setEditDate, setEditNotes, setEditPhotoDataUrl, setEditRepeat, setEditTime, setEditTitle, setEditingRemId,
    setNotes, setPhotoDataUrl, setRepeat, setSelectedDate, setTime, setTitle, setTone, setViewDate,
    setWaAutoOpen, setWaEnabled, setWaMsg, setWaPhone, startEditReminder, syncingApps,
    tasksByDate, time, title, todayKey, tone, upcomingReminders, waAutoOpen, waEnabled,
    waMsg, waPhone, year,
  } = ctx;

  const [habitsDb, setHabitsDb] = useState<HabitsDatabase | null>(null);
  const [habitsTick, setHabitsTick] = useState(0);
  const [viewPrefs, setViewPrefs] = useState<SavedCalendarViewPrefs>(() => loadSavedCalendarView());
  const layers = useMemo(
    () => ({
      shashti: viewPrefs.shashti,
      birthday: viewPrefs.birthday,
      diet: viewPrefs.diet,
      workout: viewPrefs.workout,
    }),
    [viewPrefs.shashti, viewPrefs.birthday, viewPrefs.diet, viewPrefs.workout]
  );
  const showEvents = viewPrefs.events;
  const [menuOpen, setMenuOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [icsModalOpen, setIcsModalOpen] = useState(false);
  const [showExternal, setShowExternal] = useState(true);
  const [previewPhoto, setPreviewPhoto] = useState<{ title: string; url: string } | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const enabledExtFeedIds = useMemo(
    () => new Set((props.externalCalendars || []).filter((f) => f.enabled).map((f) => f.id)),
    [props.externalCalendars]
  );
  const extFeedMap = useMemo(
    () => new Map((props.externalCalendars || []).map((f) => [f.id, f])),
    [props.externalCalendars]
  );
  const selectedDayExternal = useMemo(() => {
    if (!showExternal) return [];
    return (props.externalEventsCache || []).filter(
      (ev) =>
        enabledExtFeedIds.has(ev.calendarId) &&
        (ev.date === selectedDate || (ev.endDate && selectedDate >= ev.date && selectedDate <= ev.endDate))
    );
  }, [showExternal, props.externalEventsCache, enabledExtFeedIds, selectedDate]);

  useEffect(() => {
    const onPrefsSynced = () => setViewPrefs(loadSavedCalendarView());
    window.addEventListener('orbit-prefs-synced', onPrefsSynced);
    return () => window.removeEventListener('orbit-prefs-synced', onPrefsSynced);
  }, []);

  const reloadHabits = useCallback(() => {
    if (!props.profileId) return;
    loadMicroAppData<HabitsDatabase>(props.profileId, 'habits')
      .then((hdb) => {
        if (hdb) setHabitsDb(hdb);
      })
      .catch(() => {});
  }, [props.profileId]);

  useEffect(() => {
    reloadHabits();
  }, [reloadHabits, props.reminders.length, selectedDate, month, habitsTick]);

  useEffect(() => {
    const onFocus = () => reloadHabits();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [reloadHabits]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const toggleLayer = (id: CalendarLayerId) => {
    setViewPrefs((prev) => {
      const next: SavedCalendarViewPrefs = { ...prev, [id]: !prev[id] };
      saveCalendarView(next);
      return next;
    });
  };

  const toggleEvents = () => {
    setViewPrefs((prev) => {
      const next: SavedCalendarViewPrefs = { ...prev, events: !prev.events };
      saveCalendarView(next);
      return next;
    });
  };

  const passEventsToggle = useCallback(
    (r: (typeof reminders)[number]) => {
      if (!filterReminderByLayers(r, layers)) return false;
      if (!showEvents) {
        const icon = resolveIconType(r);
        if (icon === 'bill' || icon === 'vacation' || icon === 'event' || icon === 'goal' || icon === 'shield') {
          return false;
        }
      }
      return true;
    },
    [layers, showEvents]
  );

  const selectedQuadrant = useMemo(
    () =>
      buildDayVisualQuadrant({
        dateKey: selectedDate,
        dayReminders: selectedDayReminders,
        dateImage: calendarImages[selectedDate],
        habitsDb,
        layers,
      }),
    [selectedDate, selectedDayReminders, calendarImages, habitsDb, layers]
  );

  const visibleSelectedReminders = useMemo(
    () => selectedDayReminders.filter(passEventsToggle),
    [selectedDayReminders, passEventsToggle]
  );

  const visibleUpcomingReminders = useMemo(
    () => upcomingReminders.filter((item) => passEventsToggle(item.reminder)),
    [upcomingReminders, passEventsToggle]
  );

  const handleUploadSlotPhoto = async (
    target: NonNullable<DayPhotoSlot['uploadTarget']>,
    file: File
  ) => {
    const compressed = await compressImageFileToDataUrl(file, {
      maxDim: 720,
      quality: 0.78,
      preferWebP: true,
    });
    if (target === 'occasion' || !props.profileId) {
      onSaveCalendarImages({ ...calendarImages, [selectedDate]: compressed.dataUrl });
      return;
    }
    const curr = await loadMicroAppData<HabitsDatabase>(props.profileId, 'habits');
    if (!curr) return;
    const logs = [...(curr.calTrackLogs || [])];
    const existingIdx = logs.findIndex((x) => x.date === selectedDate && x.meal === target);
    if (existingIdx >= 0) {
      logs[existingIdx] = { ...logs[existingIdx], photoDataUrl: compressed.dataUrl };
    } else {
      const placeholder: CalTrackFoodItem = {
        id: `cf_cal_${Date.now().toString(36)}`,
        date: selectedDate,
        meal: target,
        name: `${target} Meal Photo`,
        qty: 1,
        kcal: 0,
        proteinG: 0,
        carbsG: 0,
        fatG: 0,
        fiberG: 0,
        photoDataUrl: compressed.dataUrl,
        source: 'manual',
        createdAt: new Date().toISOString(),
      };
      logs.unshift(placeholder);
    }
    const nextDb: HabitsDatabase = {
      ...curr,
      calTrackLogs: logs,
      updatedAt: new Date().toISOString(),
    };
    await saveMicroAppData(props.profileId, 'habits', nextDb);
    setHabitsDb(nextDb);
    setHabitsTick((t) => t + 1);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 lg:gap-5 items-start">
      {/* LEFT: Compact Month Calendar (fits ALL 5 weeks above the fold on 390×844!) */}
      <div className="lg:col-span-7 rounded-2xl bg-orbit-card border border-white/10 p-3 sm:p-5 space-y-2.5 sm:space-y-3.5 relative">
        {/* Row 1: Crisp Month Header + ⋯ Actions Popover */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <CalendarIcon className="w-4 h-4 text-emerald-400 shrink-0" />
            <h2 className="text-sm sm:text-base font-extrabold text-white truncate">
              {monthLabel}
            </h2>
          </div>

          <div className="flex items-center gap-1 shrink-0" ref={menuRef}>
            <button
              type="button"
              onClick={() => jumpToDate(todayKey)}
              className="orbit-tap px-2.5 h-8 rounded-xl bg-orbit-bg border border-white/10 hover:border-emerald-500/40 text-[11px] font-bold text-slate-200 cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setViewDate(new Date(year, month - 1, 1))}
              aria-label="Previous month"
              className="orbit-tap w-8 h-8 rounded-xl bg-orbit-bg border border-white/10 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewDate(new Date(year, month + 1, 1))}
              aria-label="Next month"
              className="orbit-tap w-8 h-8 rounded-xl bg-orbit-bg border border-white/10 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <div className="relative">
              <button
                type="button"
                aria-label="Calendar actions"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((v) => !v)}
                className="orbit-tap w-8 h-8 rounded-xl bg-orbit-bg border border-white/10 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  aria-label="Calendar actions menu"
                  className="orbit-popover-in absolute right-0 top-10 w-56 z-30 rounded-2xl bg-orbit-card border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.45)] p-1.5 space-y-0.5"
                >
                  {onSyncAcrossApps && (
                    <button
                      type="button"
                      disabled={syncingApps}
                      onClick={() => {
                        setMenuOpen(false);
                        void handleSyncAppsClick();
                      }}
                      className="orbit-tap w-full px-3 py-2 rounded-xl hover:bg-orbit-bg text-left text-xs font-semibold text-emerald-300 flex items-center gap-2 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${syncingApps ? 'animate-spin' : ''}`} />
                      <span>Sync All Apps</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      handleQuickLoadFestivals();
                    }}
                    className="orbit-tap w-full px-3 py-2 rounded-xl hover:bg-orbit-bg text-left text-xs font-semibold text-fuchsia-300 flex items-center gap-2 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Shashti &amp; Festivals + Art</span>
                  </button>
                  <div className="my-1 border-t border-white/8" />
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      handleDownloadFestivalTemplate();
                    }}
                    className="orbit-tap w-full px-3 py-2 rounded-xl hover:bg-orbit-bg text-left text-xs text-slate-200 flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-slate-400" />
                    <span>CSV Template</span>
                  </button>
                  <label className="orbit-tap w-full px-3 py-2 rounded-xl hover:bg-orbit-bg text-left text-xs text-slate-200 flex items-center gap-2 cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Import CSV</span>
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      onChange={(e) => {
                        setMenuOpen(false);
                        void handleImportFestivalsFile(e);
                      }}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setIcsModalOpen(true);
                    }}
                    className="orbit-tap w-full px-3 py-2 rounded-xl hover:bg-orbit-bg text-left text-xs font-semibold text-sky-300 flex items-center gap-2 cursor-pointer"
                  >
                    <CalendarIcon className="w-3.5 h-3.5" />
                    <span>External Calendars (.ics)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      handleExportReminders();
                    }}
                    className="orbit-tap w-full px-3 py-2 rounded-xl hover:bg-orbit-bg text-left text-xs text-slate-200 flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-slate-400" />
                    <span>Export CSV</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Row 2: Single-Line Unified Filter + Color Legend Strip (never wraps!) */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'shashti' as const, label: 'Shashti', dot: '#D946EF', on: layers.shashti, onCls: 'bg-fuchsia-500/18 border-fuchsia-500/45 text-fuchsia-300', toggle: () => toggleLayer('shashti') },
              { id: 'birthday' as const, label: 'Birthdays', dot: '#EC4899', on: layers.birthday, onCls: 'bg-pink-500/18 border-pink-500/45 text-pink-300', toggle: () => toggleLayer('birthday') },
              { id: 'diet' as const, label: 'Diet', dot: '#10B981', on: layers.diet, onCls: 'bg-emerald-500/18 border-emerald-500/45 text-emerald-300', toggle: () => toggleLayer('diet') },
              { id: 'workout' as const, label: 'Workout', dot: '#38BDF8', on: layers.workout, onCls: 'bg-sky-500/18 border-sky-500/45 text-sky-300', toggle: () => toggleLayer('workout') },
              { id: 'events' as const, label: 'Events & Bills', dot: '#F59E0B', on: showEvents, onCls: 'bg-amber-500/18 border-amber-500/45 text-amber-300', toggle: toggleEvents },
              ...((props.externalCalendars?.length || 0) > 0
                ? [{ id: 'external' as const, label: 'External', dot: '#38BDF8', on: showExternal, onCls: 'bg-sky-500/18 border-sky-500/45 text-sky-300', toggle: () => setShowExternal((v) => !v) }]
                : []),
            ]
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={p.on}
              onClick={p.toggle}
              className={`orbit-tap shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-[11px] font-bold transition cursor-pointer ${
                p.on ? p.onCls : 'bg-orbit-bg border-white/10 text-slate-500 line-through opacity-70'
              }`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: p.dot }}
              />
              <span>{p.label}</span>
            </button>
          ))}
        </div>

        {bulkMsg && (
          <div className="orbit-enter-card px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-semibold text-emerald-300">
            {bulkMsg}
          </div>
        )}

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center pt-0.5">
          {WEEKDAYS.map((w) => (
            <div key={w} className="text-[9.5px] sm:text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              {w}
            </div>
          ))}
        </div>

        {/* Balanced Calendar Grid: h-12 on Mobile (all 5 weeks above fold!), h-20 on Desktop */}
        <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {calendarCells.map((cell, idx) => {
            if (!cell.dateKey) {
              return <div key={`empty_${idx}`} className="h-12 sm:h-20 rounded-xl" />;
            }
            const rawDayRems = reminders.filter((r) => reminderOccursOn(r, cell.dateKey!));
            const dayRems = rawDayRems.filter(passEventsToggle);
            const dayTasks = tasksByDate.get(cell.dateKey) || [];
            const dayQuad = buildDayVisualQuadrant({
              dateKey: cell.dateKey,
              dayReminders: rawDayRems,
              dateImage: calendarImages[cell.dateKey],
              habitsDb,
              layers,
            });
            const isToday = cell.dateKey === todayKey;
            const isSelected = cell.dateKey === selectedDate;
            const openCount =
              dayRems.filter((r) => !isReminderDoneOn(r, cell.dateKey!)).length +
              dayTasks.filter((t) => t.status !== 'done').length;

            const allCompletedOnDay = dayRems.length > 0 && openCount === 0;
            const primaryIcon =
              dayRems.length > 0 ? resolveIconType(dayRems[0]) : dayTasks.length > 0 ? 'work' : null;
            const highlightCls = allCompletedOnDay
              ? 'bg-teal-500/15 border-teal-400/45'
              : primaryIcon
                ? getIconStyle(primaryIcon).cellBg
                : 'bg-orbit-bg border-white/8';

            const thumbs = dayQuad.cellThumbs;
            const hasPhoto = thumbs.length > 0;
            const dotColors: string[] = [];
            if (layers.shashti && dayQuad.hasShashti) dotColors.push('#D946EF');
            if (layers.birthday && dayQuad.hasBirthday) dotColors.push('#EC4899');
            if (layers.workout && dayQuad.hasWorkout) dotColors.push('#38BDF8');
            if (showEvents && dayRems.some((r) => !['festival', 'birthday'].includes(r.category))) {
              dotColors.push('#F59E0B');
            }
            if (
              showExternal &&
              (props.externalEventsCache || []).some(
                (ev) =>
                  enabledExtFeedIds.has(ev.calendarId) &&
                  (ev.date === cell.dateKey || (ev.endDate && cell.dateKey! >= ev.date && cell.dateKey! <= ev.endDate))
              )
            ) {
              dotColors.push('#38BDF8');
            }
            if (dayTasks.length > 0 && !dotColors.includes('#F59E0B')) dotColors.push('#F59E0B');

            return (
              <button
                key={cell.dateKey}
                type="button"
                aria-label={`${cell.day}${dayQuad.totalKcal > 0 ? `, ${dayQuad.totalKcal} kcal` : ''}${openCount > 0 ? `, ${openCount} open` : ''}`}
                onClick={() => setSelectedDate(cell.dateKey!)}
                className={`orbit-tap relative overflow-hidden h-12 sm:h-20 rounded-xl p-1 sm:p-1.5 flex flex-col justify-between text-left border transition cursor-pointer ${
                  isSelected
                    ? 'bg-emerald-500/18 border-emerald-500 ring-2 ring-emerald-500/35'
                    : isToday
                    ? `${highlightCls} ring-1 ring-indigo-500/65`
                    : `${highlightCls} hover:border-white/30`
                }`}
              >
                {hasPhoto && (
                  <>
                    {thumbs.length >= 2 ? (
                      <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 gap-[1px] bg-black/55 pointer-events-none">
                        {thumbs.slice(0, 4).map((th, ti) => (
                          <img
                            key={`${cell.dateKey}_th_${ti}`}
                            loading="lazy"
                            decoding="async"
                            src={th.url}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        ))}
                      </div>
                    ) : (
                      <img
                        loading="lazy"
                        decoding="async"
                        src={thumbs[0].url}
                        alt=""
                        className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/15 to-black/70 pointer-events-none" />
                  </>
                )}

                <div className={`relative z-10 flex items-center justify-between w-full ${hasPhoto ? 'dark-surface' : ''}`}>
                  <span
                    className={`text-[10.5px] sm:text-xs font-mono-num font-bold leading-none ${
                      hasPhoto
                        ? 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]'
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
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0 shadow sm:hidden"
                      aria-hidden="true"
                    />
                  )}
                  {openCount > 0 && (
                    <span className="hidden sm:inline text-[9px] font-mono-num font-bold px-1 rounded bg-black/45 text-white leading-tight">
                      {openCount}
                    </span>
                  )}
                </div>

                <div className="relative z-10 flex items-center justify-between gap-0.5 w-full">
                  <div className="flex items-center gap-[3px]">
                    {dotColors.slice(0, 3).map((c, di) => (
                      <span
                        key={di}
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: c }}
                      />
                    ))}
                    {layers.diet && dayQuad.totalKcal > 0 && (
                      <span className="sm:hidden w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                    )}
                  </div>
                  {layers.diet && dayQuad.totalKcal > 0 && (
                    <span
                      title={`${dayQuad.totalKcal} kcal · ${dayQuad.totalProteinG}g protein`}
                      className={`hidden sm:inline px-1 rounded font-mono-num text-[9.5px] font-bold leading-tight ${
                        hasPhoto
                          ? 'bg-emerald-500/80 text-slate-950'
                          : 'bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      {dayQuad.totalKcal}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Upcoming 14 Days Strip (desktop/tablet compact below grid) */}
        <div className="hidden sm:block pt-3 border-t border-white/8 space-y-2">
          <div className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
            <Bell className="w-3.5 h-3.5 text-amber-400" />
            Upcoming 14 Days ({visibleUpcomingReminders.length})
          </div>
          {visibleUpcomingReminders.length === 0 ? (
            <p className="text-xs text-slate-500">No upcoming reminders scheduled for the next 14 days.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {visibleUpcomingReminders.slice(0, 6).map((item) => {
                const iconMeta = getIconStyle(resolveIconType(item.reminder));
                return (
                  <button
                    key={`${item.dateKey}_${item.reminder.id}`}
                    type="button"
                    onClick={() => jumpToDate(item.dateKey)}
                    className="orbit-tap p-2.5 rounded-xl bg-orbit-bg border border-white/8 hover:border-emerald-500/40 cursor-pointer flex items-center gap-2 text-left"
                  >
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
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT: Selected Day (Photos + Agenda FIRST, collapsible + Add drawer!) */}
      <div className="lg:col-span-5 rounded-2xl bg-orbit-card border border-white/10 p-3.5 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[9.5px] font-extrabold uppercase tracking-wider text-emerald-400">
              Selected Day
            </div>
            <h3 className="text-sm sm:text-base font-extrabold text-white truncate">
              {selectedLabel}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setAddOpen((v) => !v)}
            className="orbit-tap px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{addOpen ? 'Close' : 'Add'}</span>
          </button>
        </div>

        {/* 2×2 Photo Quadrant: Morning | Lunch | Diet / Dinner | Workout / Occasion */}
        <DayQuadrantCard
          quadrant={selectedQuadrant}
          dateLabel={selectedLabel}
          onUploadSlotPhoto={(target, file) => void handleUploadSlotPhoto(target, file)}
          onRemoveOccasionPhoto={() => handleRemoveDateImage(selectedDate)}
        />

        {/* Collapsible Quick Add Reminder Drawer */}
        {addOpen && (
          <AddReminderDrawer
            title={title}
            time={time}
            repeat={repeat}
            category={category}
            tone={tone}
            notes={notes}
            photoDataUrl={photoDataUrl}
            waEnabled={waEnabled}
            waPhone={waPhone}
            waMsg={waMsg}
            waAutoOpen={waAutoOpen}
            setTitle={setTitle}
            setTime={setTime}
            setRepeat={setRepeat}
            setCategory={setCategory}
            setTone={setTone}
            setNotes={setNotes}
            setPhotoDataUrl={setPhotoDataUrl}
            setWaEnabled={setWaEnabled}
            setWaPhone={setWaPhone}
            setWaMsg={setWaMsg}
            setWaAutoOpen={setWaAutoOpen}
            onSubmit={handleAddReminder}
            onClose={() => setAddOpen(false)}
          />
        )}

        {/* Agenda (Reminders & Synced Events) */}
        <div className="space-y-2 pt-1 border-t border-white/8">
          <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
            Agenda ({visibleSelectedReminders.length})
          </div>
          {visibleSelectedReminders.length === 0 ? (
            <p className="text-xs text-slate-500 py-1.5">
              {selectedDayReminders.length > 0
                ? 'Hidden by active filter pills above.'
                : 'Quiet day — tap + Add or any photo quadrant above.'}
            </p>
          ) : (
            <div className="space-y-2">
              {visibleSelectedReminders.map((rem) => {
                const done = isReminderDoneOn(rem, selectedDate);
                const iconMeta = getIconStyle(resolveIconType(rem));
                const isEditing = editingRemId === rem.id;

                if (isEditing) {
                  return (
                    <form
                      key={rem.id}
                      onSubmit={handleSaveEditedReminder}
                      className="p-3 rounded-xl bg-orbit-bg border border-emerald-500/40 space-y-2"
                    >
                      <input
                        type="text"
                        required
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                      />
                      <div className="grid grid-cols-3 gap-1.5">
                        <input
                          type="date"
                          value={editDate}
                          onChange={(e) => setEditDate(e.target.value)}
                          className="px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-[11px] text-slate-200"
                        />
                        <input
                          type="time"
                          value={editTime}
                          onChange={(e) => setEditTime(e.target.value)}
                          className="px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-[11px] font-mono-num text-slate-200"
                        />
                        <select
                          value={editRepeat}
                          onChange={(e) => setEditRepeat(e.target.value as ReminderRepeat)}
                          className="px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-[11px] text-slate-200"
                        >
                          <option value="none" className="bg-orbit-card">Once</option>
                          <option value="daily" className="bg-orbit-card">Daily</option>
                          <option value="weekly" className="bg-orbit-card">Weekly</option>
                          <option value="monthly" className="bg-orbit-card">Monthly</option>
                          <option value="yearly" className="bg-orbit-card">Yearly</option>
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value as ReminderCategory)}
                          className="px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-[11px] text-slate-200"
                        >
                          {(Object.keys(CATEGORY_META) as ReminderCategory[]).map((k) => (
                            <option key={k} value={k} className="bg-orbit-card">
                              {CATEGORY_META[k].label}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          placeholder="Notes..."
                          value={editNotes}
                          onChange={(e) => setEditNotes(e.target.value)}
                          className="px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-[11px] text-slate-200"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <label className="orbit-tap inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 hover:border-emerald-500/40 text-[11px] font-semibold text-slate-200 cursor-pointer">
                            <Camera className="w-3.5 h-3.5 text-emerald-400" />
                            <span>{editPhotoDataUrl ? 'Change Photo' : 'Add Photo'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                if (!file) return;
                                try {
                                  const compressed = await compressImageFileToDataUrl(file, {
                                    maxDim: 720,
                                    quality: 0.78,
                                    preferWebP: true,
                                  });
                                  setEditPhotoDataUrl(compressed.dataUrl);
                                } catch {
                                  // ignore
                                }
                              }}
                            />
                          </label>
                          {editPhotoDataUrl && (
                            <div className="flex items-center gap-1.5">
                              <img
                                src={editPhotoDataUrl}
                                alt="Event photo preview"
                                className="w-8 h-8 rounded-lg object-cover border border-white/10"
                              />
                              <button
                                type="button"
                                onClick={() => setEditPhotoDataUrl('')}
                                className="text-[10.5px] text-rose-400 hover:underline cursor-pointer"
                              >
                                Remove
                              </button>
                            </div>
                          )}
                        </div>
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingRemId(null)}
                            className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-[11px] text-slate-400 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-[11px] cursor-pointer"
                          >
                            <Check className="w-3 h-3" /> Save
                          </button>
                        </div>
                      </div>
                    </form>
                  );
                }

                return (
                  <div
                    key={rem.id}
                    className={`p-3 rounded-xl border flex items-start justify-between gap-2 transition ${
                      done ? 'bg-teal-500/12 border-teal-400/40' : 'bg-orbit-bg border-white/8'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => handleToggleDone(rem, selectedDate)}
                        className="mt-0.5 text-slate-400 hover:text-teal-300 shrink-0 cursor-pointer"
                        title={done ? 'Completed — click to reopen' : 'Mark completed'}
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
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[10px]">
                          {rem.time && (
                            <span className="inline-flex items-center gap-0.5 text-slate-400 font-mono-num">
                              <Clock className="w-2.5 h-2.5" /> {rem.time}
                            </span>
                          )}
                          {rem.repeat !== 'none' && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-orbit-card text-slate-300 capitalize">
                              <Repeat className="w-2.5 h-2.5" /> {rem.repeat}
                            </span>
                          )}
                          <span className={`px-1.5 py-0.5 rounded font-semibold ${CATEGORY_META[rem.category].badge}`}>
                            {CATEGORY_META[rem.category].label}
                          </span>
                        </div>
                        {rem.notes && <p className="text-[11px] text-slate-400 mt-1">{rem.notes}</p>}
                        {rem.photoDataUrl && (
                          <button
                            type="button"
                            onClick={() => setPreviewPhoto({ title: rem.title, url: rem.photoDataUrl! })}
                            aria-label={`View photo for ${rem.title}`}
                            className="mt-1.5 block rounded-lg overflow-hidden border border-white/10 hover:border-emerald-500/45 cursor-pointer"
                          >
                            <img
                              loading="lazy"
                              decoding="async"
                              src={rem.photoDataUrl}
                              alt={rem.title}
                              className="w-16 h-16 object-cover"
                            />
                          </button>
                        )}
                        {rem.whatsappMessage && (
                          <button
                            type="button"
                            onClick={() =>
                              window.open(
                                buildWhatsAppUrl(rem.whatsappPhone, rem.whatsappMessage!),
                                '_blank',
                                'noopener'
                              )
                            }
                            className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-[10px] font-bold text-emerald-300 cursor-pointer"
                          >
                            <MessageCircle className="w-3 h-3" /> Send WhatsApp
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditReminder(rem)}
                        aria-label={`Edit ${rem.title}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-400 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteReminder(rem.id)}
                        aria-label={`Delete ${rem.title}`}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {selectedDayExternal.length > 0 && (
            <div className="pt-2.5 border-t border-white/8 space-y-2">
              <div className="flex items-center justify-between gap-2 text-[10.5px] font-bold uppercase tracking-wider text-sky-300">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarIcon className="w-3.5 h-3.5" /> External (.ics) ({selectedDayExternal.length})
                </span>
                <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-[10px] font-semibold normal-case">
                  Read-only
                </span>
              </div>
              {selectedDayExternal.map((ev) => {
                const feed = extFeedMap.get(ev.calendarId);
                return (
                  <div
                    key={ev.id}
                    className="p-2.5 rounded-xl bg-orbit-bg border border-sky-500/20 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: feed?.color || '#38BDF8' }}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">{ev.title}</div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {ev.allDay ? 'All day' : `${ev.startTime || ''}${ev.endTime ? `–${ev.endTime}` : ''}`}
                          {ev.location ? ` · ${ev.location}` : ''}
                        </div>
                      </div>
                    </div>
                    <span className="text-[10px] text-slate-500 shrink-0 truncate max-w-[90px]">
                      {feed?.name || 'External'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {selectedDayTasks.length > 0 && (
            <div className="pt-2.5 border-t border-white/8 space-y-2">
              <div className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-amber-300">
                <CheckSquare className="w-3.5 h-3.5" /> Tasks Due ({selectedDayTasks.length})
              </div>
              {selectedDayTasks.map((t) => (
                <div
                  key={t.id}
                  className="p-2.5 rounded-xl bg-orbit-bg border border-amber-500/20 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => onMarkTaskDone(t.id)}
                      className="text-slate-400 hover:text-emerald-400 cursor-pointer"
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

        {/* Mobile Upcoming 14 Days (sits cleanly AFTER Selected Day quadrant!) */}
        {visibleUpcomingReminders.length > 0 && (
          <div className="sm:hidden pt-2.5 border-t border-white/8 space-y-2">
            <div className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
              <Bell className="w-3.5 h-3.5 text-amber-400" /> Upcoming 14 Days ({visibleUpcomingReminders.length})
            </div>
            <div className="space-y-1.5">
              {visibleUpcomingReminders.slice(0, 5).map((item) => {
                const iconMeta = getIconStyle(resolveIconType(item.reminder));
                return (
                  <button
                    key={`m_${item.dateKey}_${item.reminder.id}`}
                    type="button"
                    onClick={() => jumpToDate(item.dateKey)}
                    className="orbit-tap w-full p-2.5 rounded-xl bg-orbit-bg border border-white/8 flex items-center gap-2 text-left cursor-pointer"
                  >
                    <span className={`p-1.5 rounded-lg shrink-0 ${iconMeta.chipCls}`}>
                      {iconMeta.el}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        {item.reminder.title}
                      </div>
                      <div className="text-[10px] text-slate-400">{item.label}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
      {icsModalOpen && props.onSaveExternalCalendars && (
        <ExternalCalendarsModal
          feeds={props.externalCalendars || []}
          events={props.externalEventsCache || []}
          onClose={() => setIcsModalOpen(false)}
          onSave={(feeds, events) => props.onSaveExternalCalendars?.(feeds, events)}
        />
      )}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 orbit-sheet-fade"
          onClick={() => setPreviewPhoto(null)}
        >
          <div
            className="sm:max-w-lg w-full rounded-t-3xl sm:rounded-2xl bg-orbit-card border border-white/15 overflow-hidden shadow-2xl pb-safe orbit-enter-soft"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-2.5 border-b border-white/8 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-white truncate">{previewPhoto.title}</span>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                className="orbit-tap min-h-[36px] px-3 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                Close
              </button>
            </div>
            <img src={previewPhoto.url} alt={previewPhoto.title} className="w-full max-h-[75vh] object-contain bg-black" />
          </div>
        </div>
      )}
    </div>
  );
};
