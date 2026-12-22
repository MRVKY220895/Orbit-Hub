import React, { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Lock, Sparkles } from 'lucide-react';
import type { JournalEntry } from '../../types';
import { todayIsoLocal } from './mediaMeta';

interface MediaJournalTabProps {
  journalEntries: JournalEntry[];
  onSaveJournal: (entries: JournalEntry[]) => void;
  onCreateTaskFromJournal: (title: string, dueDate: string) => void;
  onShareMoodRecap: () => void;
  onNotify: (msg: string) => void;
}

const MOODS: Array<{ id: JournalEntry['mood']; emoji: string; label: string; pixelClass: string }> = [
  { id: 'great', emoji: '😄', label: 'Great', pixelClass: 'bg-emerald-500 text-slate-950' },
  { id: 'calm', emoji: '😌', label: 'Calm', pixelClass: 'bg-sky-500 text-slate-950' },
  { id: 'okay', emoji: '🙂', label: 'Okay', pixelClass: 'bg-indigo-500 text-white' },
  { id: 'stressed', emoji: '😓', label: 'Stressed', pixelClass: 'bg-amber-500 text-slate-950' },
  { id: 'low', emoji: '😔', label: 'Low', pixelClass: 'bg-slate-500 text-white' },
];

export const MediaJournalTab: React.FC<MediaJournalTabProps> = ({
  journalEntries,
  onSaveJournal,
  onCreateTaskFromJournal,
  onShareMoodRecap,
  onNotify,
}) => {
  const todayIso = todayIsoLocal();
  const [selectedDate, setSelectedDate] = useState(todayIso);

  const existingEntry = useMemo(
    () => journalEntries.find((e) => e.date === selectedDate),
    [journalEntries, selectedDate]
  );

  const [mood, setMood] = useState<JournalEntry['mood']>(existingEntry?.mood || 'calm');
  const [energy, setEnergy] = useState<number>(existingEntry?.energy || 4);
  const [gratitude1, setGratitude1] = useState(existingEntry?.gratitude?.[0] || '');
  const [gratitude2, setGratitude2] = useState(existingEntry?.gratitude?.[1] || '');
  const [gratitude3, setGratitude3] = useState(existingEntry?.gratitude?.[2] || '');
  const [reflection, setReflection] = useState(existingEntry?.reflection || '');
  const [tomorrowPriority, setTomorrowPriority] = useState(existingEntry?.tomorrowPriority || '');

  const loadDateIntoForm = (dateStr: string) => {
    setSelectedDate(dateStr);
    const found = journalEntries.find((e) => e.date === dateStr);
    setMood(found?.mood || 'calm');
    setEnergy(found?.energy || 4);
    setGratitude1(found?.gratitude?.[0] || '');
    setGratitude2(found?.gratitude?.[1] || '');
    setGratitude3(found?.gratitude?.[2] || '');
    setReflection(found?.reflection || '');
    setTomorrowPriority(found?.tomorrowPriority || '');
  };

  const handleSaveEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const entry: JournalEntry = {
      date: selectedDate,
      mood,
      energy,
      gratitude: [gratitude1, gratitude2, gratitude3].map((s) => s.trim()).filter(Boolean),
      reflection: reflection.trim(),
      tomorrowPriority: tomorrowPriority.trim() || undefined,
      tags: [],
      updatedAt: new Date().toISOString(),
    };
    const others = journalEntries.filter((x) => x.date !== selectedDate);
    onSaveJournal([entry, ...others].sort((a, b) => b.date.localeCompare(a.date)));
    onNotify(`Saved Daily Journal for ${selectedDate}!`);
  };

  const monthKey = selectedDate.slice(0, 7);
  const monthLabel = useMemo(() => {
    const d = new Date(`${monthKey}-01T00:00:00`);
    return Number.isNaN(d.getTime())
      ? monthKey
      : d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  }, [monthKey]);

  const monthPixels = useMemo(() => {
    const [yStr, mStr] = monthKey.split('-');
    const days = new Date(Number(yStr), Number(mStr), 0).getDate() || 30;
    const byDate = new Map(journalEntries.map((e) => [e.date, e.mood]));
    return Array.from({ length: days }, (_, i) => {
      const day = i + 1;
      const iso = `${monthKey}-${String(day).padStart(2, '0')}`;
      return { day, iso, mood: byDate.get(iso) || null };
    });
  }, [journalEntries, monthKey]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <form
        onSubmit={handleSaveEntry}
        className="lg:col-span-7 p-4 sm:p-5 rounded-2xl bg-orbit-card border border-white/10 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-bold text-white flex items-center gap-2">
            <Calendar className="w-4 h-4 text-emerald-400" />
            Daily Journal
          </div>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => loadDateIntoForm(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white font-mono-num"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {MOODS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMood(m.id)}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  mood === m.id
                    ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                    : 'bg-orbit-bg border-white/8 text-slate-400 hover:text-white'
                }`}
              >
                {m.emoji} {m.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <span>Energy:</span>
            {[1, 2, 3, 4, 5].map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setEnergy(lvl)}
                className={`w-6 h-6 rounded-lg text-[11px] font-bold cursor-pointer ${
                  lvl <= energy ? 'bg-amber-500 text-slate-950' : 'bg-orbit-bg text-slate-500'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            3 Things I&apos;m Grateful For Today
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              value={gratitude1}
              onChange={(e) => setGratitude1(e.target.value)}
              placeholder="1. ..."
              className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
            <input
              value={gratitude2}
              onChange={(e) => setGratitude2(e.target.value)}
              placeholder="2. ..."
              className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
            <input
              value={gratitude3}
              onChange={(e) => setGratitude3(e.target.value)}
              placeholder="3. ..."
              className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Daily Reflection / Highlights
          </label>
          <textarea
            rows={4}
            value={reflection}
            onChange={(e) => setReflection(e.target.value)}
            placeholder="How did today go? Wins, thoughts, lessons..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white leading-relaxed"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            value={tomorrowPriority}
            onChange={(e) => setTomorrowPriority(e.target.value)}
            placeholder="Tomorrow's #1 Top Priority..."
            className="flex-1 min-w-[180px] px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
          />
          {tomorrowPriority.trim() && (
            <button
              type="button"
              onClick={() => {
                const nextDay = new Date(new Date(`${selectedDate}T00:00:00`).getTime() + 86400000)
                  .toISOString()
                  .slice(0, 10);
                onCreateTaskFromJournal(tomorrowPriority.trim(), nextDay);
                onNotify(`Added "${tomorrowPriority.trim()}" to Life Desk Tasks!`);
              }}
              className="px-3 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/30 text-indigo-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" /> Send to Tasks
            </button>
          )}
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1 cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> Save Entry
          </button>
        </div>
      </form>

      <div className="lg:col-span-5 space-y-3">
        <div className="p-4 rounded-2xl bg-orbit-card border border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-white">{monthLabel} Mood Pixels</span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold text-emerald-300">
              <Lock className="w-3 h-3" /> Private
            </span>
          </div>
          <div className="grid grid-cols-10 gap-1">
            {monthPixels.map((px) => {
              const moodSpec = px.mood ? MOODS.find((m) => m.id === px.mood) : null;
              return (
                <button
                  key={px.iso}
                  type="button"
                  onClick={() => loadDateIntoForm(px.iso)}
                  title={`${px.iso}${moodSpec ? ` · ${moodSpec.label}` : ''}`}
                  className={`aspect-square rounded-md flex items-center justify-center text-[9px] font-mono-num font-bold cursor-pointer transition hover:scale-105 ${
                    moodSpec ? moodSpec.pixelClass : 'bg-white/6 text-slate-500'
                  } ${selectedDate === px.iso ? 'ring-2 ring-emerald-400' : ''}`}
                >
                  {px.day}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={onShareMoodRecap}
            className="w-full py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" /> Share Mood Recap
          </button>
        </div>

        <div className="p-4 rounded-2xl bg-orbit-card border border-white/10 space-y-2 max-h-[300px] overflow-y-auto">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Past Entries ({journalEntries.length})
          </div>
          {journalEntries.length === 0 ? (
            <div className="text-xs text-slate-500 py-6 text-center">
              Write your first daily reflection!
            </div>
          ) : (
            journalEntries.map((entry) => {
              const m = MOODS.find((x) => x.id === entry.mood);
              return (
                <button
                  key={entry.date}
                  type="button"
                  onClick={() => loadDateIntoForm(entry.date)}
                  className={`w-full text-left p-2.5 rounded-xl border transition cursor-pointer ${
                    selectedDate === entry.date
                      ? 'bg-emerald-500/15 border-emerald-500/35'
                      : 'bg-orbit-bg border-white/6 hover:border-white/15'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-bold text-white">
                    <span className="font-mono-num">{entry.date}</span>
                    <span>
                      {m?.emoji} · ⚡{entry.energy}/5
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 line-clamp-2 mt-1">
                    {entry.reflection || entry.gratitude.join(' · ') || 'No notes'}
                  </p>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
