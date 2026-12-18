import React, { useMemo, useState } from 'react';
import {
  BookHeart,
  Film,
  Plus,
  Trash2,
  Star,
  ExternalLink,
  Sparkles,
  CheckCircle2,
  Calendar,
} from 'lucide-react';
import type { JournalEntry, WatchlistItem } from '../types';

interface LifestylePanelProps {
  journalEntries: JournalEntry[];
  watchlist: WatchlistItem[];
  onSaveJournal: (entries: JournalEntry[]) => void;
  onSaveWatchlist: (items: WatchlistItem[]) => void;
  onCreateTaskFromJournal: (title: string, dueDate: string) => void;
  onNotify: (msg: string) => void;
}

const MOODS: Array<{ id: JournalEntry['mood']; emoji: string; label: string }> = [
  { id: 'great', emoji: '😄', label: 'Great' },
  { id: 'calm', emoji: '😌', label: 'Calm' },
  { id: 'okay', emoji: '🙂', label: 'Okay' },
  { id: 'stressed', emoji: '😓', label: 'Stressed' },
  { id: 'low', emoji: '😔', label: 'Low' },
];

export const LifestylePanel: React.FC<LifestylePanelProps> = ({
  journalEntries,
  watchlist,
  onSaveJournal,
  onSaveWatchlist,
  onCreateTaskFromJournal,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<'journal' | 'watchlist'>('journal');
  const todayIso = new Date().toISOString().slice(0, 10);

  // ---- Daily Journal state ----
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

  // ---- Movies & Watchlist state ----
  const [wTitle, setWTitle] = useState('');
  const [wKind, setWKind] = useState<WatchlistItem['kind']>('movie');
  const [wPlatform, setWPlatform] = useState<WatchlistItem['platform']>('Netflix');
  const [wStatus, setWStatus] = useState<WatchlistItem['status']>('want');
  const [wLink, setWLink] = useState('');
  const [wRecBy, setWRecBy] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | WatchlistItem['status']>('all');

  const handleAddWatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wTitle.trim()) return;
    const item: WatchlistItem = {
      id: `watch_${Date.now().toString(36)}`,
      title: wTitle.trim(),
      kind: wKind,
      platform: wPlatform,
      status: wStatus,
      season: wKind === 'series' || wKind === 'anime' ? 1 : undefined,
      episode: wKind === 'series' || wKind === 'anime' ? 1 : undefined,
      rating: 0,
      link: wLink.trim() || undefined,
      recommendedBy: wRecBy.trim() || undefined,
      updatedAt: new Date().toISOString(),
    };
    onSaveWatchlist([item, ...watchlist]);
    setWTitle('');
    setWLink('');
    setWRecBy('');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-[#12151E] border border-white/8 w-fit">
        <button
          type="button"
          onClick={() => setSubTab('journal')}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
            subTab === 'journal'
              ? 'bg-emerald-500/20 text-emerald-300'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <BookHeart className="w-3.5 h-3.5" />
          Daily Journal ({journalEntries.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('watchlist')}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
            subTab === 'watchlist'
              ? 'bg-indigo-500/20 text-indigo-300'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Film className="w-3.5 h-3.5" />
          Movies &amp; Watchlist ({watchlist.length})
        </button>
      </div>

      {/* ================= DAILY JOURNAL ================= */}
      {subTab === 'journal' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <form
            onSubmit={handleSaveEntry}
            className="lg:col-span-2 p-5 rounded-2xl bg-[#12151E] border border-white/10 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-bold text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-emerald-400" />
                Journal Entry
              </div>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => loadDateIntoForm(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                {MOODS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMood(m.id)}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                      mood === m.id
                        ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                        : 'bg-[#0B0D12] border-white/8 text-slate-400 hover:text-white'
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
                      lvl <= energy ? 'bg-amber-500 text-slate-950' : 'bg-[#0B0D12] text-slate-500'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                3 Things I'm Grateful For Today
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  value={gratitude1}
                  onChange={(e) => setGratitude1(e.target.value)}
                  placeholder="1. ..."
                  className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                />
                <input
                  value={gratitude2}
                  onChange={(e) => setGratitude2(e.target.value)}
                  placeholder="2. ..."
                  className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                />
                <input
                  value={gratitude3}
                  onChange={(e) => setGratitude3(e.target.value)}
                  placeholder="3. ..."
                  className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Daily Reflection / Highlights
              </label>
              <textarea
                rows={5}
                value={reflection}
                onChange={(e) => setReflection(e.target.value)}
                placeholder="How did today go? Wins, thoughts, lessons..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white leading-relaxed"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                value={tomorrowPriority}
                onChange={(e) => setTomorrowPriority(e.target.value)}
                placeholder="Tomorrow's #1 Top Priority..."
                className="flex-1 px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
              />
              {tomorrowPriority.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    const nextDay = new Date(new Date(selectedDate).getTime() + 86400000)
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

          {/* Past Entries Sidebar */}
          <div className="p-4 rounded-2xl bg-[#12151E] border border-white/10 space-y-2.5 max-h-[540px] overflow-y-auto">
            <div className="text-xs font-bold text-slate-300 uppercase tracking-wider">
              Past Journal Entries ({journalEntries.length})
            </div>
            {journalEntries.length === 0 ? (
              <div className="text-xs text-slate-500 py-8 text-center">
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
                    className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                      selectedDate === entry.date
                        ? 'bg-emerald-500/15 border-emerald-500/35'
                        : 'bg-[#0B0D12] border-white/6 hover:border-white/15'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-bold text-white">
                      <span>{entry.date}</span>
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
      )}

      {/* ================= MOVIES & WATCHLIST ================= */}
      {subTab === 'watchlist' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddWatch}
            className="p-4 rounded-2xl bg-[#12151E] border border-white/8 grid grid-cols-1 sm:grid-cols-6 gap-2"
          >
            <input
              value={wTitle}
              onChange={(e) => setWTitle(e.target.value)}
              placeholder="Movie / Series Title"
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
              required
            />
            <select
              value={wKind}
              onChange={(e) => setWKind(e.target.value as WatchlistItem['kind'])}
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
            >
              <option value="movie">Movie</option>
              <option value="series">Web Series</option>
              <option value="anime">Anime</option>
              <option value="documentary">Documentary</option>
            </select>
            <select
              value={wPlatform}
              onChange={(e) => setWPlatform(e.target.value as WatchlistItem['platform'])}
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
            >
              <option>Netflix</option>
              <option>Prime Video</option>
              <option>JioHotstar</option>
              <option>YouTube</option>
              <option>Apple TV+</option>
              <option>Theater</option>
              <option>Other</option>
            </select>
            <select
              value={wStatus}
              onChange={(e) => setWStatus(e.target.value as WatchlistItem['status'])}
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
            >
              <option value="want">Want to Watch</option>
              <option value="watching">Watching</option>
              <option value="completed">Completed</option>
              <option value="dropped">Dropped</option>
            </select>
            <button
              type="submit"
              className="px-3 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
            <input
              value={wLink}
              onChange={(e) => setWLink(e.target.value)}
              placeholder="Watch / Trailer Link (optional)"
              className="sm:col-span-3 px-3 py-1.5 rounded-xl bg-[#0B0D12] border border-white/8 text-[11px] text-slate-200"
            />
            <input
              value={wRecBy}
              onChange={(e) => setWRecBy(e.target.value)}
              placeholder="Recommended by / Notes (optional)"
              className="sm:col-span-3 px-3 py-1.5 rounded-xl bg-[#0B0D12] border border-white/8 text-[11px] text-slate-200"
            />
          </form>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', 'All'],
                ['want', '🎯 Want to Watch'],
                ['watching', '▶️ Watching'],
                ['completed', '✅ Completed'],
                ['dropped', '⏹ Dropped'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setStatusFilter(id)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold cursor-pointer ${
                  statusFilter === id ? 'bg-indigo-500/20 text-indigo-300' : 'bg-white/5 text-slate-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {watchlist
              .filter((w) => statusFilter === 'all' || w.status === statusFilter)
              .map((w) => (
                <div key={w.id} className="p-4 rounded-2xl bg-[#12151E] border border-white/10 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-white">{w.title}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {w.kind.toUpperCase()} · {w.platform}
                        {w.recommendedBy ? ` · Rec: ${w.recommendedBy}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSaveWatchlist(watchlist.filter((x) => x.id !== w.id))}
                      className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Episode Tracker for Series/Anime */}
                  {(w.kind === 'series' || w.kind === 'anime') && (
                    <div className="flex items-center gap-2 text-xs text-slate-300">
                      <span className="font-mono bg-[#0B0D12] px-2 py-0.5 rounded-lg border border-white/8">
                        S{w.season || 1} · E{w.episode || 1}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onSaveWatchlist(
                            watchlist.map((x) =>
                              x.id === w.id ? { ...x, episode: (x.episode || 0) + 1, status: 'watching' } : x
                            )
                          )
                        }
                        className="px-2 py-0.5 rounded-lg bg-indigo-500/20 text-indigo-300 text-[11px] font-bold cursor-pointer"
                      >
                        +1 Ep
                      </button>
                    </div>
                  )}

                  {/* Star Rating + Status */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/6">
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() =>
                            onSaveWatchlist(
                              watchlist.map((x) => (x.id === w.id ? { ...x, rating: star } : x))
                            )
                          }
                          className="cursor-pointer"
                        >
                          <Star
                            className={`w-3.5 h-3.5 ${
                              star <= (w.rating || 0)
                                ? 'text-amber-400 fill-amber-400'
                                : 'text-slate-600'
                            }`}
                          />
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <select
                        value={w.status}
                        onChange={(e) =>
                          onSaveWatchlist(
                            watchlist.map((x) =>
                              x.id === w.id ? { ...x, status: e.target.value as WatchlistItem['status'] } : x
                            )
                          )
                        }
                        className="px-2 py-0.5 rounded-lg bg-[#0B0D12] border border-white/10 text-[10px] text-slate-200"
                      >
                        <option value="want">Want</option>
                        <option value="watching">Watching</option>
                        <option value="completed">Done</option>
                        <option value="dropped">Dropped</option>
                      </select>
                      {w.link && (
                        <a
                          href={w.link}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1 rounded-lg bg-white/5 text-indigo-300"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            {watchlist.length === 0 && (
              <div className="md:col-span-2 lg:col-span-3 p-8 text-center rounded-2xl border border-dashed border-white/10 text-xs text-slate-500">
                Your watchlist is empty. Add movies, series, anime, or documentaries to track!
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
