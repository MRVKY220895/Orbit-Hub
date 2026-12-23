import React, { useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, ExternalLink, Film, Pencil, Plus, Trash2 } from 'lucide-react';
import { orbitConfirm } from '../../../../shell/ConfirmDialog';
import type { WatchlistItem } from '../../types';
import { HalfStarRating } from './HalfStarRating';
import { MediaEditModal } from './MediaEditModal';
import { MediaQuotesReview } from './MediaQuotesReview';
import { MediaRecordsBlock } from './MediaRecordsBlock';
import {
  buildTimelineOptions,
  dateRangeLabel,
  dateSpanDays,
  isBookItem,
  itemCaseClass,
  itemSizeBadge,
  itemSpineColor,
  makeMediaRecord,
  matchesTimeline,
  sortMediaItems,
  todayIsoLocal,
} from './mediaMeta';

interface MediaCollectionListProps {
  collectionKind: 'books' | 'movies';
  items: WatchlistItem[];
  timeline: string;
  onTimelineChange: (val: string) => void;
  onBackToCupboard: () => void;
  onOpenSearch: () => void;
  onUpdateItem: (id: string, patch: (curr: WatchlistItem) => WatchlistItem) => void;
  onDeleteItem: (id: string) => void;
  onShareItem: (id: string) => void;
  onNotify: (msg: string) => void;
}

export const MediaCollectionList: React.FC<MediaCollectionListProps> = ({
  collectionKind,
  items,
  timeline,
  onTimelineChange,
  onBackToCupboard,
  onOpenSearch,
  onUpdateItem,
  onDeleteItem,
  onShareItem,
  onNotify,
}) => {
  const isBook = collectionKind === 'books';
  const [statusFilter, setStatusFilter] = useState<'all' | WatchlistItem['status']>('all');
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const today = todayIsoLocal();
  const editingItem = editingItemId ? items.find((i) => i.id === editingItemId) || null : null;

  const timelineOptions = useMemo(() => buildTimelineOptions(items), [items]);
  const rawList = useMemo(
    () => items.filter((it) => (isBook ? isBookItem(it) : !isBookItem(it))),
    [items, isBook]
  );

  const visible = useMemo(() => {
    const filtered = rawList.filter((it) => {
      if (!matchesTimeline(it, timeline)) return false;
      if (statusFilter !== 'all' && it.status !== statusFilter) return false;
      return true;
    });
    return sortMediaItems(filtered, 'recent');
  }, [rawList, timeline, statusFilter]);

  const doneLbl = isBook ? 'Read' : 'Watched';
  const actLbl = isBook ? 'Reading' : 'Watching';

  const statusCounts = {
    all: rawList.length,
    completed: rawList.filter((x) => x.status === 'completed').length,
    watching: rawList.filter((x) => x.status === 'watching').length,
    want: rawList.filter((x) => x.status === 'want').length,
    dropped: rawList.filter((x) => x.status === 'dropped').length,
  };

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBackToCupboard}
            className="px-2.5 py-1.5 rounded-xl bg-orbit-card border border-white/10 text-xs font-bold text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Cupboard
          </button>
          <h2 className="text-base font-extrabold text-white flex items-center gap-1.5">
            {isBook ? <BookOpen className="w-4 h-4 text-emerald-400" /> : <Film className="w-4 h-4 text-indigo-400" />}
            {isBook ? 'Books' : 'Movies & Series'}
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono-num bg-white/8 text-slate-300">
              {visible.length}
            </span>
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Collection timeline"
            value={timeline}
            onChange={(e) => onTimelineChange(e.target.value)}
            className="hidden sm:block media-select px-2.5 py-1.5 rounded-xl bg-orbit-card border border-white/10 text-xs font-semibold text-white"
          >
            {timelineOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={onOpenSearch}
            className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add
          </button>
        </div>
      </div>

      {/* Desktop Status Pills */}
      <div className="hidden sm:flex flex-wrap gap-1.5">
        {(
          [
            ['all', `All (${statusCounts.all})`],
            ['completed', `${doneLbl} (${statusCounts.completed})`],
            ['watching', `${actLbl} (${statusCounts.watching})`],
            ['want', `Want (${statusCounts.want})`],
            ['dropped', `Dropped (${statusCounts.dropped})`],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setStatusFilter(k)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
              statusFilter === k
                ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-300'
                : 'bg-orbit-card border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {/* Mobile Dropdowns */}
      <div className="sm:hidden grid grid-cols-2 gap-2">
        <select
          aria-label="Status filter"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | WatchlistItem['status'])}
          className="media-select w-full px-2.5 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs font-bold text-white"
        >
          <option value="all">Status: All ({statusCounts.all})</option>
          <option value="completed">{doneLbl} ({statusCounts.completed})</option>
          <option value="watching">{actLbl} ({statusCounts.watching})</option>
          <option value="want">Want ({statusCounts.want})</option>
          <option value="dropped">Dropped ({statusCounts.dropped})</option>
        </select>
        <select
          aria-label="Mobile collection timeline"
          value={timeline}
          onChange={(e) => onTimelineChange(e.target.value)}
          className="media-select w-full px-2.5 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs font-bold text-white"
        >
          {timelineOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      {visible.length === 0 ? (
        <div className="p-8 rounded-2xl bg-orbit-card border border-white/10 text-center text-xs text-slate-500">
          No titles match this status &amp; timeline filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {visible.map((item) => {
            const endDate = item.completedDate || item.watchedDate || '';
            const span = dateSpanDays(item.startDate, endDate);
            const pct = isBook
              ? Math.min(100, Math.round(((item.pagesRead || 0) / Math.max(1, item.pages || 260)) * 100))
              : 0;
            return (
              <div
                key={item.id}
                className="p-3.5 rounded-2xl bg-orbit-card border border-white/10 hover:border-emerald-500/40 transition flex flex-col gap-2.5"
              >
                <div className="flex gap-3 items-start">
                  <button
                    type="button"
                    onClick={() => onShareItem(item.id)}
                    className={`w-16 h-24 rounded-md overflow-hidden shrink-0 shadow-md border-0 p-0 cursor-pointer ${itemCaseClass(item)}`}
                  >
                    {item.posterUrl ? (
                      <img loading="lazy" decoding="async" src={item.posterUrl} alt={item.title} className="w-full h-full object-cover" />
                    ) : (
                      <div
                        style={{ backgroundColor: itemSpineColor(item) }}
                        className="media-cover-ink w-full h-full p-1.5 flex items-center justify-center text-center text-[8.5px] font-bold text-white leading-tight"
                      >
                        <span className="line-clamp-3">{item.title}</span>
                      </div>
                    )}
                  </button>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-start justify-between gap-1">
                      <h3 className="text-sm font-extrabold text-white leading-snug break-words">
                        {item.title}
                      </h3>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          aria-label={`Edit ${item.title}`}
                          title="Edit details"
                          onClick={() => setEditingItemId(item.id)}
                          className="p-1 text-slate-400 hover:text-emerald-300 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${item.title}`}
                          onClick={async () => {
                            const ok = await orbitConfirm({
                              title: `Remove "${item.title}"?`,
                              message: 'This deletes the title and all its captured records.',
                              confirmLabel: 'Remove',
                              tone: 'danger',
                            });
                            if (ok) onDeleteItem(item.id);
                          }}
                          className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-1">
                      {item.author && <span>{item.author} Â·</span>}
                      {item.releaseYear && <span>{item.releaseYear} Â·</span>}
                      <span className="font-mono-num">{itemSizeBadge(item)}</span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      <span className="px-1.5 py-0.5 rounded-full text-[9.5px] font-bold bg-white/8 text-slate-300">
                        {item.platform}
                      </span>
                      {item.tmdbRating ? (
                        <span className="px-1.5 py-0.5 rounded-full text-[9.5px] font-bold bg-amber-500/15 text-amber-300">
                          TMDB â˜… {item.tmdbRating}
                        </span>
                      ) : null}
                      {item.recommendedBy && (
                        <span className="px-1.5 py-0.5 rounded-full text-[9.5px] font-bold bg-white/8 text-slate-300">
                          by {item.recommendedBy}
                        </span>
                      )}
                      {(item.reCount || 0) > 1 && (
                        <span className="px-1.5 py-0.5 rounded-full text-[9.5px] font-bold bg-emerald-500/15 text-emerald-300">
                          {isBook ? 'Re-read' : 'Re-watch'} {item.reCount}Ã—
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9.5px] font-mono-num font-bold border ${
                          endDate
                            ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                            : item.startDate
                            ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                            : 'bg-orbit-bg border-white/10 text-slate-400'
                        }`}
                      >
                        {dateRangeLabel(item)}
                      </span>
                      {span && (
                        <span className="px-2 py-0.5 rounded-full text-[9.5px] font-mono-num font-bold bg-orbit-bg border border-white/10 text-slate-300">
                          {span}
                        </span>
                      )}
                    </div>
                    <HalfStarRating
                      size="sm"
                      value={item.rating || 0}
                      onChange={(val) =>
                        onUpdateItem(item.id, (curr) => ({
                          ...curr,
                          rating: val,
                          updatedAt: new Date().toISOString(),
                        }))
                      }
                    />
                  </div>
                </div>

                {/* Start & Complete Date pickers */}
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-0.5">
                    <span className="text-[9px] font-extrabold uppercase tracking-wider text-slate-500">
                      Start Date
                    </span>
                    <input
                      type="date"
                      value={item.startDate || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        onUpdateItem(item.id, (curr) => ({
                          ...curr,
                          startDate: val || undefined,
                          updatedAt: new Date().toISOString(),
                        }));
                        onNotify('Start date saved!');
                      }}
                      className="w-full px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-[10.5px] font-mono-num text-white"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-[9px] font-extrabold uppercase tracking-wider text-slate-500">
                      Complete Date
                    </span>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => {
                        const val = e.target.value;
                        onUpdateItem(item.id, (curr) => ({
                          ...curr,
                          completedDate: val || undefined,
                          watchedDate: val || undefined,
                          status: val ? 'completed' : curr.status,
                          updatedAt: new Date().toISOString(),
                        }));
                        onNotify('Complete date saved!');
                      }}
                      className="w-full px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-[10.5px] font-mono-num text-white"
                    />
                  </label>
                </div>

                {isBook && item.status === 'watching' && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10.5px] text-slate-400">
                      <span>Progress</span>
                      <span className="font-mono-num">
                        {item.pagesRead || 0}/{item.pages || 260}p ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-orbit-bg overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                )}

                <MediaQuotesReview
                  item={item}
                  compact
                  onUpdateItem={onUpdateItem}
                  onNotify={onNotify}
                />

                <MediaRecordsBlock item={item} onUpdateItem={onUpdateItem} onNotify={onNotify} />

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/6">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <select
                      aria-label={`Status for ${item.title}`}
                      value={item.status}
                      onChange={(e) => {
                        const s = e.target.value as WatchlistItem['status'];
                        onUpdateItem(item.id, (curr) => {
                          const next: WatchlistItem = {
                            ...curr,
                            status: s,
                            updatedAt: new Date().toISOString(),
                          };
                          if (s === 'watching' && !curr.startDate) next.startDate = today;
                          if (s === 'completed') {
                            if (!curr.startDate) next.startDate = today;
                            if (!curr.completedDate && !curr.watchedDate) {
                              next.completedDate = today;
                              next.watchedDate = today;
                            }
                            if (isBook && curr.pages) next.pagesRead = curr.pages;
                          }
                          return next;
                        });
                        onNotify('Updated status!');
                      }}
                      className="media-select px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-[11px] font-semibold text-white"
                    >
                      <option value="want">Want</option>
                      <option value="watching">{actLbl}</option>
                      <option value="completed">{doneLbl}</option>
                      <option value="dropped">Dropped</option>
                    </select>
                    {(item.kind === 'series' || item.kind === 'anime') && (
                      <button
                        type="button"
                        onClick={() => {
                          const ep = (item.episode || 0) + 1;
                          onUpdateItem(item.id, (curr) => ({
                            ...curr,
                            episode: ep,
                            status: 'watching',
                            records: [
                              makeMediaRecord('Progress', `Watched S${curr.season || 1}E${ep}.`, today),
                              ...(curr.records || []),
                            ],
                            updatedAt: new Date().toISOString(),
                          }));
                          onNotify(`Updated S${item.season || 1}E${ep}`);
                        }}
                        className="px-2 py-1 rounded-lg bg-indigo-500/15 border border-indigo-500/35 text-indigo-300 text-[11px] font-bold cursor-pointer"
                      >
                        S{item.season || 1}E{item.episode || 1} +1
                      </button>
                    )}
                    {isBook && item.status === 'watching' && (
                      <button
                        type="button"
                        onClick={() => {
                          const maxP = item.pages || 260;
                          const nextP = Math.min(maxP, (item.pagesRead || 0) + 25);
                          onUpdateItem(item.id, (curr) => ({
                            ...curr,
                            pagesRead: nextP,
                            status: nextP >= maxP ? 'completed' : 'watching',
                            completedDate: nextP >= maxP ? curr.completedDate || today : curr.completedDate,
                            updatedAt: new Date().toISOString(),
                          }));
                          onNotify(`+25 pages (${nextP}/${maxP}p)!`);
                        }}
                        className="px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-[11px] font-bold text-slate-300 cursor-pointer"
                      >
                        +25p
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const rc = (item.reCount || 0) + 1;
                        onUpdateItem(item.id, (curr) => ({
                          ...curr,
                          reCount: rc,
                          records: [
                            makeMediaRecord(
                              isBook ? 'Re-read' : 'Re-watch',
                              `${isBook ? 'Re-read' : 'Re-watch'} #${rc}`,
                              today
                            ),
                            ...(curr.records || []),
                          ],
                          updatedAt: new Date().toISOString(),
                        }));
                        onNotify('Logged!');
                      }}
                      className="px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-[11px] font-bold text-slate-300 cursor-pointer"
                    >
                      â†» +1
                    </button>
                    {item.link && (
                      <a
                        href={item.link}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1.5 rounded-lg bg-white/5 text-indigo-300"
                        title="Open link"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onShareItem(item.id)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-[11px] cursor-pointer"
                  >
                    âœ¨ Share Review
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editingItem && (
        <MediaEditModal
          item={editingItem}
          onClose={() => setEditingItemId(null)}
          onSave={(patch) => {
            onUpdateItem(editingItem.id, patch);
            onNotify('Details updated!');
          }}
        />
      )}
    </div>
  );
};
