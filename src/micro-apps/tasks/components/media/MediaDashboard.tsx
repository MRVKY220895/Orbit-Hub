import React, { useMemo } from 'react';
import { BookOpen, Film, Star, Share2, ArrowRight } from 'lucide-react';
import type { JournalEntry, WatchlistItem } from '../../types';
import {
  buildTimelineOptions,
  isBookItem,
  itemDefaultHours,
  itemSpineColor,
  matchesTimeline,
} from './mediaMeta';

interface MediaDashboardProps {
  items: WatchlistItem[];
  journalEntries: JournalEntry[];
  timeline: string;
  onTimelineChange: (val: string) => void;
  onOpenCollection: (kind: 'books' | 'movies') => void;
  onFilterByStar: (star: number) => void;
  onShareItem: (id: string) => void;
}

function computeJournalStreak(entries: JournalEntry[]): number {
  if (entries.length === 0) return 0;
  const dates = new Set(entries.map((e) => e.date));
  const cur = new Date();
  let streak = 0;
  for (let i = 0; i < 366; i++) {
    const k = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`;
    if (dates.has(k)) {
      streak++;
      cur.setDate(cur.getDate() - 1);
    } else if (i === 0) {
      cur.setDate(cur.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

export const MediaDashboard: React.FC<MediaDashboardProps> = ({
  items,
  journalEntries,
  timeline,
  onTimelineChange,
  onOpenCollection,
  onFilterByStar,
  onShareItem,
}) => {
  const timelineOptions = useMemo(() => buildTimelineOptions(items), [items]);
  const filtered = useMemo(
    () => items.filter((it) => matchesTimeline(it, timeline)),
    [items, timeline]
  );

  const books = useMemo(() => filtered.filter(isBookItem), [filtered]);
  const movies = useMemo(() => filtered.filter((it) => !isBookItem(it)), [filtered]);

  const rated = useMemo(() => filtered.filter((x) => (x.rating || 0) > 0), [filtered]);
  const avgRating = useMemo(
    () =>
      rated.length > 0
        ? (rated.reduce((sum, x) => sum + (x.rating || 0), 0) / rated.length).toFixed(1)
        : '—',
    [rated]
  );
  const pagesRead = useMemo(
    () =>
      books
        .filter((b) => b.status === 'completed')
        .reduce((sum, b) => sum + (b.pages || 0), 0) +
      books
        .filter((b) => b.status === 'watching')
        .reduce((sum, b) => sum + (b.pagesRead || 0), 0),
    [books]
  );
  const watchHours = useMemo(
    () =>
      movies
        .filter((m) => m.status === 'completed')
        .reduce((sum, m) => sum + itemDefaultHours(m), 0)
        .toFixed(1),
    [movies]
  );
  const totalRecords = useMemo(
    () => filtered.reduce((sum, x) => sum + (x.records?.length || 0), 0),
    [filtered]
  );
  const streak = useMemo(() => computeJournalStreak(journalEntries), [journalEntries]);

  const buckets = useMemo(() => {
    const arr = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map((star) => ({
      star,
      count: rated.filter((x) => Math.round((x.rating || 0) * 2) / 2 === star).length,
    }));
    const maxCount = Math.max(1, ...arr.map((b) => b.count));
    return { arr, maxCount };
  }, [rated]);

  const activeItems = useMemo(
    () => filtered.filter((x) => x.status === 'watching'),
    [filtered]
  );

  const renderCoverStrip = (list: WatchlistItem[]) => (
    <div className="flex items-end gap-1.5 min-h-[62px]">
      {list.length === 0 ? (
        <span className="text-[11px] text-slate-500">No titles yet — add from Search &amp; Add</span>
      ) : (
        list.slice(0, 5).map((item) =>
          item.posterUrl ? (
            <img loading="lazy" decoding="async"
              key={item.id}
              src={item.posterUrl}
              alt={item.title}
              className="w-10 h-15 rounded-md object-cover shadow-md border border-white/10 shrink-0"
            />
          ) : (
            <div
              key={item.id}
              style={{ backgroundColor: itemSpineColor(item) }}
              className="media-cover-ink w-10 h-15 rounded-md p-1 flex items-center justify-center text-center text-[7px] font-bold text-white leading-tight shadow-md shrink-0 overflow-hidden"
            >
              <span className="line-clamp-3 break-words">{item.title}</span>
            </div>
          )
        )
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs font-bold text-slate-400">
          Overview {timeline === 'all' ? '· All Time' : `· ${timelineOptions.find((o) => o.value === timeline)?.label || ''}`}
        </span>
        <select
          aria-label="Filter dashboard timeline"
          value={timeline}
          onChange={(e) => onTimelineChange(e.target.value)}
          className="media-select min-w-[132px] px-3 py-1.5 rounded-xl bg-orbit-card border border-white/10 text-xs font-semibold text-white"
        >
          {timelineOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Clickable Cupboard Entry Cards -> Jump straight to Full Lists */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onOpenCollection('books')}
          className="text-left p-4 rounded-2xl bg-orbit-card border border-white/10 hover:border-emerald-500/50 transition space-y-3 cursor-pointer"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-sm font-extrabold text-white flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-emerald-400" />
                Book Cupboard
                <ArrowRight className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Read, reading, wishlist, dates &amp; reviews
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono-num font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              {books.length}
            </span>
          </div>
          {renderCoverStrip(books)}
          <div className="flex flex-wrap gap-3 text-[11px] text-slate-400">
            <span>
              <strong className="text-white font-mono-num">
                {books.filter((b) => b.status === 'completed').length}
              </strong>{' '}
              read
            </span>
            <span>
              <strong className="text-white font-mono-num">
                {books.filter((b) => b.status === 'watching').length}
              </strong>{' '}
              reading
            </span>
            <span>
              <strong className="text-white font-mono-num">
                {books.filter((b) => b.status === 'want').length}
              </strong>{' '}
              want
            </span>
            <span>
              <strong className="text-white font-mono-num">{pagesRead.toLocaleString()}</strong> pages
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenCollection('movies')}
          className="text-left p-4 rounded-2xl bg-orbit-card border border-white/10 hover:border-indigo-400/50 transition space-y-3 cursor-pointer"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-sm font-extrabold text-white flex items-center gap-1.5">
                <Film className="w-4 h-4 text-indigo-400" />
                Movies &amp; Series
                <ArrowRight className="w-3.5 h-3.5 text-indigo-400" />
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Watched, S#E# tracker, ratings &amp; reviews
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono-num font-bold bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
              {movies.length}
            </span>
          </div>
          {renderCoverStrip(movies)}
          <div className="flex flex-wrap gap-3 text-[11px] text-slate-400">
            <span>
              <strong className="text-white font-mono-num">
                {movies.filter((m) => m.status === 'completed').length}
              </strong>{' '}
              watched
            </span>
            <span>
              <strong className="text-white font-mono-num">
                {movies.filter((m) => m.status === 'watching').length}
              </strong>{' '}
              watching
            </span>
            <span>
              <strong className="text-white font-mono-num">{watchHours}h</strong> watch hrs
            </span>
          </div>
        </button>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="p-3.5 rounded-2xl bg-orbit-card border border-white/10">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Avg Rating</div>
          <div className="text-2xl font-extrabold font-mono-num text-amber-300 mt-1 flex items-center gap-1.5">
            <Star className="w-5 h-5 text-amber-400 fill-amber-400 shrink-0" />
            <span>{avgRating}</span>
          </div>
          <div className="text-[10px] text-slate-500">{rated.length} rated</div>
        </div>
        <div className="p-3.5 rounded-2xl bg-orbit-card border border-white/10">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Pages Read</div>
          <div className="text-2xl font-extrabold font-mono-num text-emerald-300 mt-1">
            {pagesRead.toLocaleString()}
          </div>
          <div className="text-[10px] text-slate-500">{totalRecords} records logged</div>
        </div>
        <div className="p-3.5 rounded-2xl bg-orbit-card border border-white/10">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Watch Time</div>
          <div className="text-2xl font-extrabold font-mono-num text-indigo-300 mt-1">{watchHours}h</div>
          <div className="text-[10px] text-slate-500">films &amp; series</div>
        </div>
        <div className="p-3.5 rounded-2xl bg-orbit-card border border-white/10">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Journal Streak</div>
          <div className="text-2xl font-extrabold font-mono-num text-emerald-300 mt-1">{streak}d</div>
          <div className="text-[10px] text-slate-500">{journalEntries.length} private entries</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-7 p-4 rounded-2xl bg-orbit-card border border-white/10 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-white flex items-center gap-1.5">
              <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
              Rating Distribution
            </span>
            <span className="text-[10px] text-slate-500">Click bar to filter Cupboard</span>
          </div>
          <div className="flex items-end gap-1.5 h-28 pt-3">
            {buckets.arr.map((b) => {
              const pct = b.count > 0 ? Math.max(16, Math.round((b.count / buckets.maxCount) * 100)) : 6;
              return (
                <button
                  key={b.star}
                  type="button"
                  onClick={() => onFilterByStar(b.star)}
                  title={`${b.star.toFixed(1)}★ (${b.count})`}
                  className="flex-1 flex flex-col items-center gap-1 cursor-pointer group"
                >
                  <div className="w-full h-20 flex items-end">
                    <div
                      className={`w-full rounded-t-md transition-all group-hover:brightness-125 ${
                        b.count > 0 ? 'bg-gradient-to-t from-emerald-500 to-amber-400' : 'bg-white/10'
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                  <span className="text-[9px] font-mono-num text-slate-400">
                    {b.star % 1 === 0 ? b.star : '½'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 p-4 rounded-2xl bg-orbit-card border border-white/10 space-y-2">
          <div className="text-xs font-extrabold text-white">
            Currently In Progress ({activeItems.length})
          </div>
          {activeItems.length === 0 ? (
            <div className="text-xs text-slate-500 py-6 text-center">
              Nothing marked Reading or Watching yet.
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {activeItems.slice(0, 5).map((item) => {
                const book = isBookItem(item);
                return (
                  <div
                    key={item.id}
                    onClick={() => onOpenCollection(book ? 'books' : 'movies')}
                    className="py-2 flex items-center gap-2.5 cursor-pointer hover:bg-white/[0.03] rounded-lg px-1 transition"
                  >
                    {item.posterUrl ? (
                      <img loading="lazy" decoding="async" src={item.posterUrl} alt="" className="w-8 h-12 rounded object-cover shrink-0" />
                    ) : (
                      <div
                        style={{ backgroundColor: itemSpineColor(item) }}
                        className="w-8 h-12 rounded shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white truncate">{item.title}</div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {book
                          ? `${item.pagesRead || 0}/${item.pages || 260}p`
                          : `S${item.season || 1}E${item.episode || 1} · ${item.platform}`}
                        {item.startDate ? ` · Started ${item.startDate}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onShareItem(item.id);
                      }}
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-emerald-500/20 text-slate-300 hover:text-emerald-300 cursor-pointer shrink-0"
                      title="Share Review Card"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
