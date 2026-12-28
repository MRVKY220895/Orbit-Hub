import React, { useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, Film, Plus, Star } from 'lucide-react';
import type { WatchlistItem } from '../../types';
import { MediaDetailModal } from './MediaDetailModal';
import { MediaEditModal } from './MediaEditModal';
import {
  buildTimelineOptions,
  dateRangeLabel,
  isBookItem,
  itemCaseClass,
  itemSizeBadge,
  itemSpineColor,
  matchesTimeline,
  sortMediaItems,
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

const STATUS_BADGE: Record<WatchlistItem['status'], string> = {
  completed: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/35',
  watching: 'bg-amber-500/20 text-amber-300 border-amber-500/35',
  want: 'bg-sky-500/20 text-sky-300 border-sky-500/35',
  dropped: 'bg-rose-500/20 text-rose-300 border-rose-500/35',
};

/**
 * Clean poster/cover title-card grid for Books & Movies & Series.
 * Clicking any title card opens its full details & edit options inside MediaDetailModal.
 */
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
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);

  const activeItem = activeItemId ? items.find((i) => i.id === activeItemId) || null : null;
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

  const statusLabel = (s: WatchlistItem['status']) =>
    s === 'completed' ? doneLbl : s === 'watching' ? actLbl : s === 'want' ? 'Want' : 'Dropped';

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
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {visible.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveItemId(item.id)}
              className="orbit-tap group text-left rounded-2xl bg-orbit-card border border-white/10 hover:border-emerald-500/45 overflow-hidden transition flex flex-col cursor-pointer"
            >
              <div className={`relative w-full aspect-[2/3] overflow-hidden bg-orbit-bg ${itemCaseClass(item)}`}>
                {item.posterUrl ? (
                  <img
                    loading="lazy"
                    decoding="async"
                    src={item.posterUrl}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                  />
                ) : (
                  <div
                    style={{ backgroundColor: itemSpineColor(item) }}
                    className="media-cover-ink w-full h-full p-3 flex flex-col justify-between text-white"
                  >
                    <span className="text-[9px] font-bold uppercase opacity-80">{item.format || item.kind}</span>
                    <span className="text-xs font-extrabold leading-snug line-clamp-4">{item.title}</span>
                  </div>
                )}
                <span
                  className={`dark-surface absolute top-2 right-2 px-1.5 py-0.5 rounded-md border text-[9px] font-bold uppercase backdrop-blur-xs bg-black/55 ${STATUS_BADGE[item.status]}`}
                >
                  {statusLabel(item.status)}
                </span>
                {(item.rating || 0) > 0 && (
                  <span className="dark-surface absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md bg-black/70 text-amber-300 text-[10px] font-mono-num font-bold inline-flex items-center gap-0.5">
                    <Star className="w-2.5 h-2.5 fill-amber-300" />
                    {item.rating!.toFixed(1)}
                  </span>
                )}
              </div>

              <div className="p-2.5 space-y-1 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="text-xs font-bold text-white leading-snug line-clamp-2">
                    {item.title}
                  </h3>
                  <div className="text-[10.5px] text-slate-400 truncate mt-0.5">
                    {[item.releaseYear, itemSizeBadge(item)].filter(Boolean).join(' · ')}
                  </div>
                </div>
                <div className="text-[10px] text-slate-500 font-mono-num truncate">
                  {dateRangeLabel(item)}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {activeItem && (
        <MediaDetailModal
          item={activeItem}
          onClose={() => setActiveItemId(null)}
          onEdit={() => {
            setEditingItemId(activeItem.id);
          }}
          onUpdateItem={onUpdateItem}
          onDeleteItem={onDeleteItem}
          onShareItem={onShareItem}
          onNotify={onNotify}
        />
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
