import React from 'react';
import { ExternalLink, Pencil, RotateCw, Sparkles, Trash2, X } from 'lucide-react';
import { orbitConfirm } from '../../../../shell/ConfirmDialog';
import type { WatchlistItem } from '../../types';
import { HalfStarRating } from './HalfStarRating';
import { MediaQuotesReview } from './MediaQuotesReview';
import { MediaRecordsBlock } from './MediaRecordsBlock';
import {
  dateRangeLabel,
  dateSpanDays,
  isBookItem,
  isSingleDateMedia,
  itemCaseClass,
  itemSizeBadge,
  itemSpineColor,
  makeMediaRecord,
  todayIsoLocal,
} from './mediaMeta';

interface MediaDetailModalProps {
  item: WatchlistItem;
  onClose: () => void;
  onEdit: () => void;
  onUpdateItem: (id: string, patch: (curr: WatchlistItem) => WatchlistItem) => void;
  onDeleteItem: (id: string) => void;
  onShareItem: (id: string) => void;
  onNotify: (msg: string) => void;
}

/**
 * Full detail modal shown ONLY when the user clicks a title card in Books or Movies & Series.
 * Movies show a single Watched Date; Books & Series show Start & Complete Dates.
 */
export const MediaDetailModal: React.FC<MediaDetailModalProps> = ({
  item,
  onClose,
  onEdit,
  onUpdateItem,
  onDeleteItem,
  onShareItem,
  onNotify,
}) => {
  const isBook = isBookItem(item);
  const singleDate = isSingleDateMedia(item);
  const doneLbl = isBook ? 'Read' : 'Watched';
  const actLbl = isBook ? 'Reading' : 'Watching';
  const endDate = item.completedDate || item.watchedDate || '';
  const span = singleDate ? '' : dateSpanDays(item.startDate, endDate);
  const today = todayIsoLocal();
  const pct = isBook
    ? Math.min(100, Math.round(((item.pagesRead || 0) / Math.max(1, item.pages || 260)) * 100))
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-label={item.title}
        className="orbit-sheet-in w-full sm:max-w-lg max-h-[92dvh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-orbit-card border border-white/12 shadow-2xl overflow-hidden"
      >
        {/* Top bar */}
        <div className="px-4 sm:px-5 py-3 border-b border-white/8 flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {isBook ? 'Book Details' : item.kind === 'movie' ? 'Movie Details' : 'Series Details'}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onEdit}
              aria-label={`Edit ${item.title}`}
              className="px-2.5 py-1 rounded-lg bg-orbit-bg border border-white/10 hover:border-emerald-500/40 text-xs font-semibold text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" /> Edit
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
                if (ok) {
                  onDeleteItem(item.id);
                  onClose();
                }
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close details"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          <div className="flex gap-3.5 items-start">
            <div className={`w-20 h-28 rounded-lg overflow-hidden shrink-0 shadow-md ${itemCaseClass(item)}`}>
              {item.posterUrl ? (
                <img
                  loading="lazy"
                  decoding="async"
                  src={item.posterUrl}
                  alt={item.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div
                  style={{ backgroundColor: itemSpineColor(item) }}
                  className="media-cover-ink w-full h-full p-2 flex items-center justify-center text-center text-[10px] font-bold text-white leading-tight"
                >
                  <span className="line-clamp-4">{item.title}</span>
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              <h3 className="text-base sm:text-lg font-extrabold text-white leading-snug break-words">
                {item.title}
              </h3>
              <div className="text-xs text-slate-400 flex flex-wrap items-center gap-1.5">
                {item.author && <span>{item.author} ·</span>}
                {item.releaseYear && <span>{item.releaseYear} ·</span>}
                <span className="font-mono-num">{itemSizeBadge(item)}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/8 text-slate-300">
                  {item.platform}
                </span>
                {item.tmdbRating ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300">
                    TMDB ★ {item.tmdbRating}
                  </span>
                ) : null}
                {item.recommendedBy && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/8 text-slate-300">
                    by {item.recommendedBy}
                  </span>
                )}
                {(item.reCount || 0) > 1 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300">
                    {isBook ? 'Re-read' : 'Re-watch'} {item.reCount}×
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-mono-num font-bold border ${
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
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono-num font-bold bg-orbit-bg border border-white/10 text-slate-300">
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

          {item.overview && (
            <p className="text-xs text-slate-400 leading-relaxed">{item.overview}</p>
          )}

          {/* Single Watched Date for Movies; Start & Complete Dates for Books & Series */}
          {singleDate ? (
            <label className="block space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Watched Date
              </span>
              <input
                type="date"
                value={endDate || item.startDate || ''}
                onChange={(e) => {
                  const val = e.target.value;
                  onUpdateItem(item.id, (curr) => ({
                    ...curr,
                    completedDate: val || undefined,
                    watchedDate: val || undefined,
                    startDate: undefined,
                    status: val ? 'completed' : curr.status,
                    updatedAt: new Date().toISOString(),
                  }));
                  onNotify('Watched date saved!');
                }}
                className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
              />
            </label>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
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
                  className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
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
                  className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
                />
              </label>
            </div>
          )}

          {isBook && item.status === 'watching' && (
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-slate-400">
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

          <MediaQuotesReview item={item} compact onUpdateItem={onUpdateItem} onNotify={onNotify} />

          <MediaRecordsBlock item={item} onUpdateItem={onUpdateItem} onNotify={onNotify} />
        </div>

        {/* Sticky footer actions */}
        <div className="px-4 sm:px-5 py-3 border-t border-white/8 flex flex-wrap items-center justify-between gap-2 shrink-0 bg-orbit-card">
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
                  if (!singleDate && s === 'watching' && !curr.startDate) next.startDate = today;
                  if (s === 'completed') {
                    if (!singleDate && !curr.startDate) next.startDate = today;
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
              className="media-select px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-semibold text-white"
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
                className="px-2.5 py-1.5 rounded-xl bg-indigo-500/15 border border-indigo-500/35 text-indigo-300 text-xs font-bold cursor-pointer"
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
                className="px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-bold text-slate-300 cursor-pointer"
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
              className="px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-semibold text-slate-300 inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCw className="w-3 h-3" /> +1
            </button>

            {item.link && (
              <a
                href={item.link}
                target="_blank"
                rel="noreferrer"
                className="p-1.5 rounded-xl bg-white/5 text-indigo-300"
                title="Open link"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>

          <button
            type="button"
            onClick={() => onShareItem(item.id)}
            className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" /> Share Review
          </button>
        </div>
      </div>
    </div>
  );
};
