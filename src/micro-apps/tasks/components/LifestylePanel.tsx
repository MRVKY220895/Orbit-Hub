import React, { useEffect, useMemo, useState } from 'react';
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
  Search,
  Loader2,
  Pencil,
  X,
  Share2,
  MessageSquareQuote,
} from 'lucide-react';
import { MovieShareCardModal } from './MovieShareCardModal';

function formatHalfStarsText(rating: number): string {
  const full = Math.floor(rating);
  const half = rating - full >= 0.5 ? 1 : 0;
  return '★'.repeat(full) + (half ? '½' : '') + '☆'.repeat(Math.max(0, 5 - full - half));
}

const HalfStarRating: React.FC<{ value: number; onChange: (v: number) => void }> = ({ value, onChange }) => {
  return (
    <div className="inline-flex items-center gap-0.5" title={`Rating: ${value ? `${value}/5` : 'Unrated'} (click left half for .5)`}>
      {[1, 2, 3, 4, 5].map((star) => {
        const isFull = value >= star;
        const isHalf = !isFull && value >= star - 0.5;
        return (
          <div key={star} className="relative w-4 h-4">
            <Star className="w-4 h-4 text-slate-600" />
            {isFull && <Star className="w-4 h-4 text-amber-400 fill-amber-400 absolute inset-0 pointer-events-none" />}
            {isHalf && (
              <div className="absolute inset-0 overflow-hidden w-1/2 pointer-events-none">
                <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
              </div>
            )}
            <button
              type="button"
              onClick={() => onChange(value === star - 0.5 ? 0 : star - 0.5)}
              className="absolute inset-y-0 left-0 w-1/2 cursor-pointer"
              aria-label={`Rate ${star - 0.5} stars`}
            />
            <button
              type="button"
              onClick={() => onChange(value === star ? 0 : star)}
              className="absolute inset-y-0 right-0 w-1/2 cursor-pointer"
              aria-label={`Rate ${star} stars`}
            />
          </div>
        );
      })}
      {value > 0 && <span className="ml-1 text-[10px] font-mono font-bold text-amber-300">{value.toFixed(1)}</span>}
    </div>
  );
};
import type { JournalEntry, WatchlistItem } from '../types';

const TMDB_API_KEY = (import.meta.env.VITE_TMDB_API_KEY || '').trim();
const TMDB_POSTER_BASE = 'https://image.tmdb.org/t/p/w500';
const TMDB_BACKDROP_BASE = 'https://image.tmdb.org/t/p/w780';

interface TmdbSearchResult {
  id: number;
  media_type: 'movie' | 'tv' | 'person';
  title?: string;
  name?: string;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  release_date?: string;
  first_air_date?: string;
  vote_average?: number;
}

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
  const [subTab, setSubTab] = useState<'journal' | 'watchlist'>('watchlist');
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

  // ---- Movies & Watchlist + TMDB Live Search ----
  const [tmdbQuery, setTmdbQuery] = useState('');
  const [tmdbResults, setTmdbResults] = useState<TmdbSearchResult[]>([]);
  const [tmdbLoading, setTmdbLoading] = useState(false);

  const [editingWId, setEditingWId] = useState<string | null>(null);
  const [wTitle, setWTitle] = useState('');
  const [wKind, setWKind] = useState<WatchlistItem['kind']>('movie');
  const [wPlatform, setWPlatform] = useState<WatchlistItem['platform']>('Netflix');
  const [wStatus, setWStatus] = useState<WatchlistItem['status']>('want');
  const [wLink, setWLink] = useState('');
  const [wRecBy, setWRecBy] = useState('');
  const [wPoster, setWPoster] = useState('');
  const [wBackdrop, setWBackdrop] = useState('');
  const [wOverview, setWOverview] = useState('');
  const [wYear, setWYear] = useState('');
  const [wTmdbRating, setWTmdbRating] = useState<number | undefined>(undefined);
  const [wReview, setWReview] = useState('');
  const [wPersonalRating, setWPersonalRating] = useState<number>(0);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [reviewDraft, setReviewDraft] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | WatchlistItem['status']>('all');
  const [shareCardItem, setShareCardItem] = useState<WatchlistItem | null>(null);

  // Movies Cinema Dashboard KPI stats + Rating Distribution Histogram (0.5★ -> 5.0★)
  const movieStats = useMemo(() => {
    const total = watchlist.length;
    const watched = watchlist.filter((w) => w.status === 'completed');
    const watching = watchlist.filter((w) => w.status === 'watching').length;
    const toWatch = watchlist.filter((w) => w.status === 'want').length;
    const rated = watchlist.filter((w) => (w.rating || 0) > 0);
    const avgRating =
      rated.length > 0
        ? Math.round((rated.reduce((s, w) => s + (w.rating || 0), 0) / rated.length) * 10) / 10
        : 0;
    const buckets = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map((star) => ({
      star,
      count: rated.filter((w) => Math.round((w.rating || 0) * 2) / 2 === star).length,
    }));
    const maxBucket = Math.max(1, ...buckets.map((b) => b.count));
    const platformCounts = watchlist.reduce<Record<string, number>>((acc, w) => {
      acc[w.platform] = (acc[w.platform] || 0) + 1;
      return acc;
    }, {});
    const topPlatforms = Object.entries(platformCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);
    return {
      total,
      watchedCount: watched.length,
      watching,
      toWatch,
      ratedCount: rated.length,
      avgRating,
      buckets,
      maxBucket,
      topPlatforms,
    };
  }, [watchlist]);

  useEffect(() => {
    const q = tmdbQuery.trim();
    if (q.length < 2) {
      setTmdbResults([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setTmdbLoading(true);
      try {
        const res = await fetch(
          `https://api.themoviedb.org/3/search/multi?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(q)}&include_adult=false`
        );
        if (!res.ok) return;
        const json = (await res.json()) as { results?: TmdbSearchResult[] };
        if (!cancelled) {
          setTmdbResults(
            (json.results || [])
              .filter((r) => r.media_type === 'movie' || r.media_type === 'tv')
              .slice(0, 6)
          );
        }
      } catch {
        if (!cancelled) setTmdbResults([]);
      } finally {
        if (!cancelled) setTmdbLoading(false);
      }
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [tmdbQuery]);

  const handleQuickAddFromTmdb = (r: TmdbSearchResult) => {
    const title = r.title || r.name || 'Untitled';
    const isTv = r.media_type === 'tv';
    const year = (r.release_date || r.first_air_date || '').slice(0, 4);
    const item: WatchlistItem = {
      id: `watch_${Date.now().toString(36)}`,
      title,
      kind: isTv ? 'series' : 'movie',
      platform: wPlatform,
      status: 'want',
      season: isTv ? 1 : undefined,
      episode: isTv ? 1 : undefined,
      rating: 0,
      tmdbId: r.id,
      tmdbRating: r.vote_average ? Math.round(r.vote_average * 10) / 10 : undefined,
      releaseYear: year || undefined,
      posterUrl: r.poster_path ? `${TMDB_POSTER_BASE}${r.poster_path}` : undefined,
      backdropUrl: r.backdrop_path ? `${TMDB_BACKDROP_BASE}${r.backdrop_path}` : undefined,
      overview: r.overview || undefined,
      link: `https://www.themoviedb.org/${isTv ? 'tv' : 'movie'}/${r.id}`,
      updatedAt: new Date().toISOString(),
    };
    onSaveWatchlist([item, ...watchlist]);
    setTmdbQuery('');
    setTmdbResults([]);
    onNotify(`Added "${title}" (${year || 'TMDB'}) to Watchlist!`);
  };

  const resetWatchForm = () => {
    setEditingWId(null);
    setWTitle('');
    setWKind('movie');
    setWPlatform('Netflix');
    setWStatus('want');
    setWLink('');
    setWRecBy('');
    setWPoster('');
    setWBackdrop('');
    setWOverview('');
    setWYear('');
    setWTmdbRating(undefined);
    setWReview('');
    setWPersonalRating(0);
  };

  const handleSaveWatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wTitle.trim()) return;
    if (editingWId) {
      onSaveWatchlist(
        watchlist.map((w) =>
          w.id === editingWId
            ? {
                ...w,
                title: wTitle.trim(),
                kind: wKind,
                platform: wPlatform,
                status: wStatus,
                link: wLink.trim() || undefined,
                recommendedBy: wRecBy.trim() || undefined,
                posterUrl: wPoster.trim() || w.posterUrl,
                backdropUrl: wBackdrop.trim() || w.backdropUrl,
                overview: wOverview.trim() || w.overview,
                releaseYear: wYear.trim() || w.releaseYear,
                tmdbRating: wTmdbRating ?? w.tmdbRating,
                review: wReview.trim() || undefined,
                rating: wPersonalRating || w.rating || 0,
                updatedAt: new Date().toISOString(),
              }
            : w
        )
      );
      onNotify('Watchlist item updated');
    } else {
      const item: WatchlistItem = {
        id: `watch_${Date.now().toString(36)}`,
        title: wTitle.trim(),
        kind: wKind,
        platform: wPlatform,
        status: wStatus,
        season: wKind === 'series' || wKind === 'anime' ? 1 : undefined,
        episode: wKind === 'series' || wKind === 'anime' ? 1 : undefined,
        rating: wPersonalRating || 0,
        link: wLink.trim() || undefined,
        recommendedBy: wRecBy.trim() || undefined,
        review: wReview.trim() || undefined,
        watchedDate: wStatus === 'completed' ? todayIso : undefined,
        posterUrl: wPoster.trim() || undefined,
        backdropUrl: wBackdrop.trim() || undefined,
        overview: wOverview.trim() || undefined,
        releaseYear: wYear.trim() || undefined,
        tmdbRating: wTmdbRating,
        updatedAt: new Date().toISOString(),
      };
      onSaveWatchlist([item, ...watchlist]);
    }
    resetWatchForm();
  };

  const startEditWatch = (w: WatchlistItem) => {
    setEditingWId(w.id);
    setWTitle(w.title);
    setWKind(w.kind);
    setWPlatform(w.platform);
    setWStatus(w.status);
    setWLink(w.link || '');
    setWRecBy(w.recommendedBy || '');
    setWPoster(w.posterUrl || '');
    setWBackdrop(w.backdropUrl || '');
    setWOverview(w.overview || '');
    setWYear(w.releaseYear || '');
    setWTmdbRating(w.tmdbRating);
    setWReview(w.review || '');
    setWPersonalRating(w.rating || 0);
  };

  const handleShareWatchItem = async (w: WatchlistItem) => {
    const lines = [
      `🎬 ${w.title}${w.releaseYear ? ` (${w.releaseYear})` : ''}`,
      w.rating ? `My Rating: ${formatHalfStarsText(w.rating)} (${w.rating.toFixed(1)}/5)` : `Status: ${w.status.toUpperCase()}`,
      `Platform: ${w.platform}${w.tmdbRating ? ` · TMDB ★ ${w.tmdbRating}` : ''}`,
      w.review ? `“${w.review}”` : '',
      w.link || '',
    ].filter(Boolean);
    const text = lines.join('\n');
    if (navigator.share) {
      try {
        await navigator.share({ title: w.title, text });
        return;
      } catch {}
    }
    await navigator.clipboard.writeText(text);
    onNotify(`Copied shareable review card for "${w.title}"!`);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-[#12151E] border border-white/8 w-fit">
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

      {/* ================= MOVIES & WATCHLIST (TMDB POWERED!) ================= */}
      {subTab === 'watchlist' && (
        <div className="space-y-4">
          {/* Movies Cinema Dashboard (KPI Bento + Rating Distribution Histogram) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-5 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2.5">
              <div className="p-3.5 rounded-2xl bg-[#12151E] border border-white/10">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Watched</div>
                <div className="text-2xl font-extrabold font-mono-num text-emerald-400 mt-1">
                  {movieStats.watchedCount}
                </div>
                <div className="text-[10px] text-slate-500">of {movieStats.total} logged</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#12151E] border border-white/10">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Avg Rating</div>
                <div className="text-2xl font-extrabold font-mono-num text-amber-400 mt-1">
                  {movieStats.avgRating > 0 ? `★ ${movieStats.avgRating.toFixed(1)}` : '—'}
                </div>
                <div className="text-[10px] text-slate-500">{movieStats.ratedCount} rated</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#12151E] border border-white/10">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">To Watch</div>
                <div className="text-2xl font-extrabold font-mono-num text-indigo-400 mt-1">
                  {movieStats.toWatch}
                </div>
                <div className="text-[10px] text-slate-500">{movieStats.watching} in progress</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#12151E] border border-white/10">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Top Platform</div>
                <div className="text-sm font-extrabold text-white mt-2 truncate">
                  {movieStats.topPlatforms[0]?.[0] || '—'}
                </div>
                <div className="text-[10px] text-slate-500">
                  {movieStats.topPlatforms[0] ? `${movieStats.topPlatforms[0][1]} titles` : 'Add titles below'}
                </div>
              </div>
            </div>

            {/* Cinema Star Rating Distribution Histogram (0.5★ -> 5.0★) */}
            <div className="lg:col-span-7 p-4 rounded-2xl bg-[#12151E] border border-white/10 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                  Rating Distribution (0.5★ – 5.0★)
                </div>
                <span className="text-[10px] text-slate-500">Tap Share on any title for PNG Poster Card</span>
              </div>
              <div className="h-24 flex items-end gap-1.5 pt-3">
                {movieStats.buckets.map((b) => {
                  const pct = b.count > 0 ? Math.max(16, Math.round((b.count / movieStats.maxBucket) * 100)) : 6;
                  return (
                    <div key={b.star} className="flex-1 flex flex-col items-center gap-1 group">
                      <div className="text-[9px] font-mono-num text-slate-400 opacity-0 group-hover:opacity-100 transition">
                        {b.count}
                      </div>
                      <div className="w-full flex items-end h-14">
                        <div
                          title={`${b.star.toFixed(1)}★ — ${b.count} title(s)`}
                          className={`w-full rounded-t-md transition-all ${
                            b.count > 0
                              ? 'bg-gradient-to-t from-emerald-500 to-amber-400'
                              : 'bg-white/8'
                          }`}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[9px] font-mono-num text-slate-500">
                        {b.star % 1 === 0 ? `${b.star}★` : '½'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* TMDB Live Movie & Series Search Bar */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-indigo-500/10 via-[#12151E] to-purple-500/10 border border-indigo-500/30 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-indigo-300 flex items-center gap-1.5">
                <Film className="w-4 h-4" />
                Live TMDB Search — Auto-Fetch Posters, Ratings &amp; Synopsis
              </div>
              <span className="text-[10px] text-slate-400">Powered by TMDB v3</span>
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-indigo-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={tmdbQuery}
                onChange={(e) => setTmdbQuery(e.target.value)}
                placeholder="Search any Movie, Web Series, or Anime on TMDB (e.g. Interstellar, Vikram, Breaking Bad)..."
                className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#0B0D12] border border-indigo-500/30 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-400"
              />
              {tmdbLoading && (
                <Loader2 className="w-4 h-4 text-indigo-400 animate-spin absolute right-3.5 top-1/2 -translate-y-1/2" />
              )}
            </div>

            {tmdbResults.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
                {tmdbResults.map((r) => {
                  const title = r.title || r.name || 'Untitled';
                  const year = (r.release_date || r.first_air_date || '').slice(0, 4);
                  return (
                    <div
                      key={`${r.media_type}_${r.id}`}
                      className="p-2.5 rounded-xl bg-[#0B0D12] border border-white/10 flex gap-2.5 hover:border-indigo-400/60 transition"
                    >
                      {r.poster_path ? (
                        <img
                          src={`${TMDB_POSTER_BASE}${r.poster_path}`}
                          alt={title}
                          className="w-12 h-18 rounded-lg object-cover shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-18 rounded-lg bg-white/5 flex items-center justify-center text-slate-500 shrink-0">
                          <Film className="w-4 h-4" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="text-xs font-bold text-white truncate">{title}</div>
                          <div className="text-[10px] text-slate-400">
                            {r.media_type === 'tv' ? 'SERIES' : 'MOVIE'} {year ? `· ${year}` : ''}
                            {r.vote_average ? ` · ★ ${r.vote_average.toFixed(1)}` : ''}
                          </div>
                          {r.overview && (
                            <p className="text-[10px] text-slate-500 line-clamp-2 mt-0.5">{r.overview}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleQuickAddFromTmdb(r)}
                          className="mt-1.5 self-start px-2.5 py-1 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white text-[10px] font-bold cursor-pointer"
                        >
                          + Add to Watchlist
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Manual Add / Edit Form */}
          <form
            onSubmit={handleSaveWatch}
            className="p-4 rounded-2xl bg-[#12151E] border border-white/8 grid grid-cols-1 sm:grid-cols-6 gap-2"
          >
            <input
              value={wTitle}
              onChange={(e) => setWTitle(e.target.value)}
              placeholder={editingWId ? 'Edit Title' : 'Or add manually: Movie / Series Title'}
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
            <div className="flex items-center gap-1.5">
              <button
                type="submit"
                className="flex-1 px-3 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> {editingWId ? 'Save' : 'Add'}
              </button>
              {editingWId && (
                <button type="button" onClick={resetWatchForm} className="p-2 rounded-xl bg-white/8 text-slate-300 cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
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

          {/* Cinema Bento Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {watchlist
              .filter((w) => statusFilter === 'all' || w.status === statusFilter)
              .map((w, idx) => (
                <div
                  key={w.id}
                  className={`group rounded-3xl bg-[#12151E] border border-white/10 overflow-hidden flex flex-col justify-between shadow-lg hover:border-indigo-400/40 transition ${
                    idx === 0 && watchlist.length >= 3 && w.backdropUrl ? 'md:col-span-2' : ''
                  }`}
                >
                  {/* Subtle Cinema Backdrop Header */}
                  <div className="relative">
                    {w.backdropUrl && (
                      <div
                        className="h-28 w-full bg-cover bg-center"
                        style={{ backgroundImage: `url(${w.backdropUrl})` }}
                      />
                    )}
                    <div
                      className={`${
                        w.backdropUrl
                          ? 'absolute inset-0 bg-gradient-to-t from-[#0B0D12] via-[#0B0D12]/65 to-[#0B0D12]/25'
                          : ''
                      }`}
                    />
                  </div>

                  <div className={`p-4 flex gap-3.5 ${w.backdropUrl ? '-mt-16 relative z-10' : ''}`}>
                    {w.posterUrl ? (
                      <img
                        src={w.posterUrl}
                        alt={w.title}
                        className="w-20 h-28 rounded-xl object-cover border border-white/15 shadow-xl shrink-0"
                      />
                    ) : (
                      <div className="w-20 h-28 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-slate-500 shrink-0">
                        <Film className="w-6 h-6" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div
                        className={`flex items-start justify-between gap-1 ${
                          w.backdropUrl ? 'dark-surface rounded-xl px-2 py-1 bg-[#0B0D12]/70 backdrop-blur-sm' : ''
                        }`}
                      >
                        <div>
                          <div className="text-sm font-extrabold text-white leading-tight">{w.title}</div>
                          <div className="text-[11px] text-slate-300 flex flex-wrap items-center gap-1.5 mt-0.5">
                            <span className="uppercase font-semibold">{w.kind}</span>
                            {w.releaseYear && <span>· {w.releaseYear}</span>}
                            <span>· {w.platform}</span>
                            {w.tmdbRating ? (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold text-[10px]">
                                ★ {w.tmdbRating}
                              </span>
                            ) : null}
                          </div>
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setShareCardItem(w)}
                            className="p-1.5 rounded-lg text-slate-300 hover:text-emerald-300 hover:bg-white/10 cursor-pointer"
                            title="Open Cinema Share Card (PNG + Copy)"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditWatch(w)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/8 cursor-pointer"
                            title="Edit"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onSaveWatchlist(watchlist.filter((x) => x.id !== w.id))}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {w.review ? (
                        <p className="text-xs italic text-emerald-200/90 bg-emerald-500/8 border border-emerald-500/20 rounded-xl px-2.5 py-1.5">
                          “{w.review}”
                        </p>
                      ) : w.overview ? (
                        <p className="text-[11px] text-slate-400 line-clamp-2">{w.overview}</p>
                      ) : null}

                      {reviewingId === w.id ? (
                        <div className="flex items-center gap-1.5 pt-1">
                          <input
                            value={reviewDraft}
                            onChange={(e) => setReviewDraft(e.target.value)}
                            placeholder="Write your short review..."
                            className="flex-1 px-2.5 py-1 rounded-lg bg-[#0B0D12] border border-white/15 text-xs text-white"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => {
                              onSaveWatchlist(
                                watchlist.map((x) =>
                                  x.id === w.id ? { ...x, review: reviewDraft.trim() || undefined } : x
                                )
                              );
                              setReviewingId(null);
                              onNotify('Review saved!');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-bold text-[10px] cursor-pointer"
                          >
                            Save
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setReviewingId(w.id);
                            setReviewDraft(w.review || '');
                          }}
                          className="inline-flex items-center gap-1 text-[10px] text-indigo-300 hover:underline cursor-pointer"
                        >
                          <MessageSquareQuote className="w-3 h-3" />
                          {w.review ? 'Edit Review' : '+ Write Review'}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="px-4 py-2.5 bg-[#0B0D12]/70 border-t border-white/6 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      {(w.kind === 'series' || w.kind === 'anime') && (
                        <div className="flex items-center gap-1 text-[11px] text-slate-300">
                          <span className="font-mono bg-[#12151E] px-1.5 py-0.5 rounded border border-white/8">
                            S{w.season || 1}E{w.episode || 1}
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
                            className="px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 text-[10px] font-bold cursor-pointer"
                          >
                            +1
                          </button>
                        </div>
                      )}
                      <HalfStarRating
                        value={w.rating || 0}
                        onChange={(val) =>
                          onSaveWatchlist(
                            watchlist.map((x) => (x.id === w.id ? { ...x, rating: val } : x))
                          )
                        }
                      />
                    </div>

                    <div className="flex items-center gap-1.5">
                      <select
                        value={w.status}
                        onChange={(e) =>
                          onSaveWatchlist(
                            watchlist.map((x) =>
                              x.id === w.id
                                ? {
                                    ...x,
                                    status: e.target.value as WatchlistItem['status'],
                                    watchedDate: e.target.value === 'completed' ? todayIso : x.watchedDate,
                                  }
                                : x
                            )
                          )
                        }
                        className="px-2 py-0.5 rounded-lg bg-[#12151E] border border-white/10 text-[10px] text-slate-200"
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
          </div>
        </div>
      )}
      <MovieShareCardModal
        item={shareCardItem}
        onClose={() => setShareCardItem(null)}
        onNotify={onNotify}
      />
    </div>
  );
};
