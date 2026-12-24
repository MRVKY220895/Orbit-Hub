import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Bell, Calendar as CalendarIcon, ChevronLeft, ChevronRight, Plus, CheckCircle2, Circle, Trash2, Clock, Repeat, CheckSquare, Palmtree, Dumbbell, PartyPopper, Target, Cake, ImagePlus, Volume2, MessageCircle, Sparkles, ShieldCheck, Upload, Download, RefreshCw, Edit3, Check, Utensils } from 'lucide-react';
import { loadMicroAppData, saveMicroAppData } from '../../../core/db';
import { compressImageFileToDataUrl } from '../../../core/imageCompress';
import type { CalTrackFoodItem, HabitsDatabase } from '../../habits/types';
import { buildWhatsAppUrl, playReminderTone, REMINDER_TONES } from '../../../core/reminderNotifier';
import type { ReminderToneId } from '../../../core/types';
import type { ReminderCategory, ReminderRepeat } from '../types';
import { useCalendarReminders, type CalendarRemindersPanelProps } from './calendar/useCalendarReminders';
import { CATEGORY_META, WEEKDAYS, resolveIconType } from './calendar/calendarMeta';
import {
  DEFAULT_CALENDAR_LAYERS,
  buildDayVisualQuadrant,
  filterReminderByLayers,
  type CalendarLayerId,
  type CalendarLayerState,
  type DayPhotoSlot,
} from './calendar/dayPhotoAggregator';
import { DayQuadrantCard } from './calendar/DayQuadrantCard';

export const CalendarRemindersPanel: React.FC<CalendarRemindersPanelProps> = (props) => {
  const ctx = useCalendarReminders(props);
  const { bulkMsg, calendarCells, calendarImages, category, editCategory, editDate, editNotes, editRepeat, editTime, editTitle, editingRemId, getIconStyle, handleAddReminder, handleDeleteReminder, handleDownloadFestivalTemplate, handleExportReminders, handleImportFestivalsFile, handleQuickLoadFestivals, handleRemoveDateImage, handleSaveEditedReminder, handleSyncAppsClick, handleToggleDone, handleUploadDateImage, isReminderDoneOn, jumpToDate, month, monthLabel, notes, onMarkTaskDone, onSaveCalendarImages, onSyncAcrossApps, reminderOccursOn, reminders, repeat, selectedDate, selectedDayReminders, selectedDayTasks, selectedLabel, setCategory, setEditCategory, setEditDate, setEditNotes, setEditRepeat, setEditTime, setEditTitle, setEditingRemId, setNotes, setRepeat, setSelectedDate, setTime, setTitle, setTone, setViewDate, setWaAutoOpen, setWaEnabled, setWaMsg, setWaPhone, startEditReminder, syncingApps, tasksByDate, time, title, todayKey, tone, upcomingReminders, waAutoOpen, waEnabled, waMsg, waPhone, year } = ctx;

  const [habitsDb, setHabitsDb] = useState<HabitsDatabase | null>(null);
  const [habitsTick, setHabitsTick] = useState(0);
  const [layers, setLayers] = useState<CalendarLayerState>(DEFAULT_CALENDAR_LAYERS);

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

  const toggleLayer = (id: CalendarLayerId) => {
    setLayers((prev) => ({ ...prev, [id]: !prev[id] }));
  };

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
    () => selectedDayReminders.filter((r) => filterReminderByLayers(r, layers)),
    [selectedDayReminders, layers]
  );

  const visibleUpcomingReminders = useMemo(
    () => upcomingReminders.filter((item) => filterReminderByLayers(item.reminder, layers)),
    [upcomingReminders, layers]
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
    if (target === 'occasion') {
      onSaveCalendarImages({ ...calendarImages, [selectedDate]: compressed.dataUrl });
      return;
    }
    if (!props.profileId) {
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
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Interactive Monthly Calendar with Pastel Highlights & Small Icons */}
      <div className="lg:col-span-7 rounded-2xl bg-orbit-card border border-white/8 p-4 sm:p-5 space-y-4">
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

        {/* Layer Toggle Strip (Shashti, Birthdays, Diet, Workout) */}
        <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mr-1">
            Show:
          </span>
          {(
            [
              { id: 'shashti', label: 'Shashti', icon: Sparkles, activeCls: 'bg-fuchsia-500/20 border-fuchsia-500/45 text-fuchsia-300' },
              { id: 'birthday', label: 'Birthdays', icon: Cake, activeCls: 'bg-pink-500/20 border-pink-500/45 text-pink-300' },
              { id: 'diet', label: 'Diet', icon: Utensils, activeCls: 'bg-emerald-500/20 border-emerald-500/45 text-emerald-300' },
              { id: 'workout', label: 'Workout', icon: Dumbbell, activeCls: 'bg-cyan-500/20 border-cyan-500/45 text-cyan-300' },
            ] as const
          ).map(({ id, label, icon: Icon, activeCls }) => {
            const on = layers[id];
            return (
              <button
                key={id}
                type="button"
                aria-pressed={on}
                onClick={() => toggleLayer(id)}
                className={`orbit-tap inline-flex items-center gap-1 px-2.5 py-1 rounded-full border font-semibold transition cursor-pointer ${
                  on
                    ? activeCls
                    : 'bg-orbit-bg border-white/10 text-slate-500 line-through'
                }`}
              >
                <Icon className="w-3 h-3" />
                <span>{label}</span>
              </button>
            );
          })}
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
        <div className="flex flex-wrap items-center gap-1.5 p-2.5 rounded-xl bg-orbit-bg border border-white/6">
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
            const rawDayRems = reminders.filter((r) => reminderOccursOn(r, cell.dateKey!));
            const dayRems = rawDayRems.filter((r) => filterReminderByLayers(r, layers));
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

            // Highlight cell with distinct Completed emerald-teal color when all events on this day are done
            const allCompletedOnDay = dayRems.length > 0 && openCount === 0;
            const primaryIcon =
              dayRems.length > 0 ? resolveIconType(dayRems[0]) : dayTasks.length > 0 ? 'work' : null;
            const highlightCls = allCompletedOnDay
              ? 'bg-teal-500/18 border-teal-400/50'
              : primaryIcon
                ? getIconStyle(primaryIcon).cellBg
                : 'bg-orbit-bg border-white/6';

            // Unique icons for this day
            const iconBadges = Array.from(
              new Map(dayRems.map((r) => [resolveIconType(r), getIconStyle(resolveIconType(r))])).entries()
            );
            const thumbs = dayQuad.cellThumbs;
            const hasPhoto = thumbs.length > 0;

            return (
              <button
                key={cell.dateKey}
                type="button"
                onClick={() => setSelectedDate(cell.dateKey!)}
                className={`relative overflow-hidden h-18 sm:h-20 rounded-xl p-1.5 flex flex-col justify-between text-left border transition cursor-pointer ${
                  isSelected
                    ? 'bg-emerald-500/20 border-emerald-500 ring-2 ring-emerald-500/40'
                    : isToday
                    ? `${highlightCls} ring-1 ring-indigo-500/60`
                    : `${highlightCls} hover:border-white/30`
                }`}
              >
                {hasPhoto && (
                  <>
                    {thumbs.length >= 2 ? (
                      <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 gap-[1px] bg-black/50 pointer-events-none">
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
                <div className="relative z-10 flex items-center justify-between">
                  <span
                    className={`text-xs font-mono-num font-bold ${
                      hasPhoto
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
                    <span className="text-[9px] font-mono-num font-bold px-1 rounded bg-black/45 text-white">
                      {openCount}
                    </span>
                  )}
                </div>

                {/* Small Icons Strip */}
                <div className="relative z-10 flex flex-wrap items-center gap-0.5">
                  {iconBadges.slice(0, 2).map(([k, meta]) => (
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
                  {layers.workout && dayQuad.hasWorkout && (
                    <span
                      title="Workout logged"
                      className="p-0.5 rounded-md inline-flex items-center justify-center bg-cyan-500/25 text-cyan-200"
                    >
                      <Dumbbell className="w-2.5 h-2.5" />
                    </span>
                  )}
                  {layers.diet && dayQuad.totalKcal > 0 && (
                    <span
                      title={`${dayQuad.totalKcal} kcal · ${dayQuad.totalProteinG}g protein`}
                      className="px-1 rounded bg-emerald-500/25 text-emerald-200 font-mono-num text-[8.5px] font-bold"
                    >
                      {dayQuad.totalKcal}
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
            <Bell className="w-3.5 h-3.5 text-amber-400" /> Upcoming Reminders & Events ({visibleUpcomingReminders.length})
          </div>
          {visibleUpcomingReminders.length === 0 ? (
            <p className="text-xs text-slate-500">No upcoming reminders scheduled for the next 14 days.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {visibleUpcomingReminders.slice(0, 8).map((item) => {
                const iconMeta = getIconStyle(resolveIconType(item.reminder));
                return (
                  <div
                    key={`${item.dateKey}_${item.reminder.id}`}
                    onClick={() => jumpToDate(item.dateKey)}
                    className="p-2.5 rounded-xl bg-orbit-bg border border-white/6 hover:border-emerald-500/40 cursor-pointer flex items-center justify-between gap-2"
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
                          {item.reminder.time ? ` Â· ${item.reminder.time}` : ''}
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
        <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 sm:p-5 space-y-3.5">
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

          {/* Day Visual Quadrant: Morning | Lunch | Diet/Dinner | Workout/Occasion */}
          <DayQuadrantCard
            quadrant={selectedQuadrant}
            dateLabel={selectedLabel}
            onUploadSlotPhoto={(target, file) => void handleUploadSlotPhoto(target, file)}
            onRemoveOccasionPhoto={() => handleRemoveDateImage(selectedDate)}
          />

          <form onSubmit={handleAddReminder} className="space-y-2.5 pt-1">
            <input
              type="text"
              placeholder="Add reminder (e.g., Pay rent, Doctor visit, Birthday...)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-slate-200 focus:outline-none"
              />
              <select
                value={repeat}
                onChange={(e) => setRepeat(e.target.value as ReminderRepeat)}
                className="px-2 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200 focus:outline-none"
              >
                <option value="none" className="bg-orbit-card">Once</option>
                <option value="daily" className="bg-orbit-card">Daily</option>
                <option value="weekly" className="bg-orbit-card">Weekly</option>
                <option value="monthly" className="bg-orbit-card">Monthly</option>
                <option value="yearly" className="bg-orbit-card">Yearly</option>
              </select>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ReminderCategory)}
                className="px-2 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200 focus:outline-none"
              >
                {(Object.keys(CATEGORY_META) as ReminderCategory[]).map((k) => (
                  <option key={k} value={k} className="bg-orbit-card">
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
                className="flex-1 px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200 focus:outline-none"
              >
                {REMINDER_TONES.map((rt) => (
                  <option key={rt.id} value={rt.id} className="bg-orbit-card">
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
              <div className="p-2.5 rounded-xl bg-orbit-bg border border-emerald-500/30 space-y-2">
                <input
                  type="text"
                  placeholder="Recipient WhatsApp phone with country code (e.g. 919876543210, optional)"
                  value={waPhone}
                  onChange={(e) => setWaPhone(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-[11px] font-mono-num text-white"
                />
                <textarea
                  rows={2}
                  placeholder="Scheduled WhatsApp message to send at reminder time..."
                  value={waMsg}
                  onChange={(e) => setWaMsg(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white"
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
                className="flex-1 px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none"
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
        <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-2.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Reminders & Synced Events ({visibleSelectedReminders.length})
          </div>
          {visibleSelectedReminders.length === 0 ? (
            <p className="text-xs text-slate-500 py-3">
              {selectedDayReminders.length > 0
                ? 'Filtered out by active layer toggles above.'
                : 'No reminders for this date.'}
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
                        className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                      />
                      <div className="grid grid-cols-3 gap-1.5">
                        <input
                          type="date"
                          value={editDate}
                          onChange={(e) => setEditDate(e.target.value)}
                          className="px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-[11px] text-slate-200"
                        />
                        <input
                          type="time"
                          value={editTime}
                          onChange={(e) => setEditTime(e.target.value)}
                          className="px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-[11px] font-mono-num text-slate-200"
                        />
                        <select
                          value={editRepeat}
                          onChange={(e) => setEditRepeat(e.target.value as ReminderRepeat)}
                          className="px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-[11px] text-slate-200"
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
                          className="px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-[11px] text-slate-200"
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
                          className="px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-[11px] text-slate-200"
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
                        : 'bg-orbit-bg border-white/6'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => handleToggleDone(rem, selectedDate)}
                        className="mt-0.5 text-slate-400 hover:text-teal-300 shrink-0"
                        title={done ? 'Completed â€” click to mark open' : 'Mark completed'}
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
                  className="p-2.5 rounded-xl bg-orbit-bg border border-amber-500/20 flex items-center justify-between gap-2"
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
