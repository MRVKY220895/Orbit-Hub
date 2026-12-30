import React, { useState } from 'react';
import { BookOpen, Film, Pencil, Pin, RotateCw, Sparkles, Trash2, X } from 'lucide-react';
import { orbitConfirm } from '../../../../shell/ConfirmDialog';
import type { WatchlistItem } from '../../types';
import { HalfStarRating } from './HalfStarRating';
import { MediaEditModal } from './MediaEditModal';
import { MediaQuotesReview } from './MediaQuotesReview';
import { MediaRecordsBlock } from './MediaRecordsBlock';
import {
  dateSpanDays,
  isBookItem,
  isSingleDateMedia,
  itemCaseClass,
  itemSizeBadge,
  itemSpineColor,
  makeMediaRecord,
  todayIsoLocal,
} from './mediaMeta';

interface MediaInspectorProps {
  item: WatchlistItem | null;
  isSheet?: boolean;
  slotIndex: number;
  slotTotal: number;
  onClose: () => void;
  onMove: (id: string, delta: -1 | 1) => void;
  onUpdateItem: (id: string, patch: (curr: WatchlistItem) => WatchlistItem) => void;
  onDeleteItem: (id: string) => void;
  onOpenCollection: (kind: 'books' | 'movies') => void;
  onShareItem: (id: string) => void;
  onNotify: (msg: string) => void;
}

export const MediaInspector: React.FC<MediaInspectorProps> = ({
  item,
  isSheet = false,
  slotIndex,
  slotTotal,
  onClose,
  onMove,
  onUpdateItem,
  onDeleteItem,
  onOpenCollection,
  onShareItem,
  onNotify,
}) => {
  const [previewSpine, setPreviewSpine] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  if (!item) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 px-4 py-12 text-slate-400">
        <div className="w-14 h-20 rounded-lg border-2 border-dashed border-white/15 bg-orbit-bg flex items-center justify-center text-slate-400">
          <BookOpen className="w-6 h-6" />
        </div>
        <strong className="text-sm text-white">Select a Book or Movie</strong>
        <p className="text-xs leading-relaxed">
          Click any title in the cupboard to turn it 90° face-out, log start/complete dates &amp; records, edit reviews, or share a review card.
        </p>
        <div className="flex flex-wrap gap-2 justify-center pt-1">
          <button
            type="button"
            onClick={() => onOpenCollection('books')}
            className="px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 hover:border-emerald-500/40 text-xs font-semibold text-slate-300 flex items-center gap-1 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" /> Books List
          </button>
          <button
            type="button"
            onClick={() => onOpenCollection('movies')}
            className="px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 hover:border-indigo-400/40 text-xs font-semibold text-slate-300 flex items-center gap-1 cursor-pointer"
          >
            <Film className="w-3.5 h-3.5" /> Movies List
          </button>
        </div>
      </div>
    );
  }

  const book = isBookItem(item);
  const singleDate = isSingleDateMedia(item);
  const doneLbl = book ? 'Read' : 'Watched';
  const actLbl = book ? 'Reading' : 'Watching';
  const endDate = item.completedDate || item.watchedDate || '';
  const span = singleDate ? '' : dateSpanDays(item.startDate, endDate);
  const spineColor = itemSpineColor(item);
  const today = todayIsoLocal();

  const cover3D = (
    <button
      type="button"
      onClick={() => setPreviewSpine((s) => !s)}
      title="Tap to preview cover ⇄ spine"
      className={`media-detail-3d ${isSheet ? 'sm' : ''} block border-0 bg-transparent p-0`}
    >
      <div className={`media-detail-3d-box ${previewSpine ? 'is-spine' : 'is-face'}`}>
        <div className={`media-detail-3d-face ${itemCaseClass(item)}`}>
          {item.posterUrl ? (
            <img loading="lazy" decoding="async" src={item.posterUrl} alt={item.title} className="w-full h-full object-cover" />
          ) : (
            <div
              style={{ backgroundColor: spineColor }}
              className="media-cover-ink w-full h-full p-2.5 flex flex-col justify-between text-white text-left"
            >
              <span className="text-[9px] font-bold opacity-80 uppercase">{item.format || item.kind}</span>
              <span className="text-[11px] font-extrabold leading-tight line-clamp-4">{item.title}</span>
            </div>
          )}
        </div>
        <div className="media-detail-3d-spine" style={{ backgroundColor: spineColor }}>
          {item.title.slice(0, 18)}
        </div>
      </div>
    </button>
  );

  const handleStatusChange = (nextStatus: WatchlistItem['status']) => {
    onUpdateItem(item.id, (curr) => {
      const next: WatchlistItem = {
        ...curr,
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      };
      const recs = [...(curr.records || [])];
      if (nextStatus === 'watching' && !curr.startDate) {
        next.startDate = today;
        recs.unshift(makeMediaRecord('Started', `Started ${book ? 'reading' : 'watching'}.`, today));
      }
      if (nextStatus === 'completed') {
        if (!curr.startDate) next.startDate = today;
        if (!curr.completedDate && !curr.watchedDate) {
          next.completedDate = today;
          next.watchedDate = today;
        }
        if (book && curr.pages) next.pagesRead = curr.pages;
        recs.unshift(
          makeMediaRecord(
            'Finished',
            `Completed (${dateSpanDays(next.startDate, next.completedDate || today)}).`,
            next.completedDate || today
          )
        );
      }
      next.records = recs;
      return next;
    });
    onNotify(`Marked ${nextStatus === 'completed' ? doneLbl : nextStatus === 'watching' ? actLbl : nextStatus}!`);
  };

  const handleDateChange = (field: 'startDate' | 'completedDate', val: string) => {
    onUpdateItem(item.id, (curr) => {
      const next: WatchlistItem = {
        ...curr,
        [field]: val || undefined,
        updatedAt: new Date().toISOString(),
      };
      if (field === 'completedDate') {
        next.watchedDate = val || undefined;
        if (val) {
          next.status = 'completed';
          if (book && curr.pages && !curr.pagesRead) next.pagesRead = curr.pages;
        }
      }
      return next;
    });
    onNotify(`${field === 'startDate' ? 'Start' : 'Complete'} date saved!`);
  };

  const handlePagesChange = (rawVal: number) => {
    const maxPages = item.pages || 260;
    const n = Math.max(0, Math.min(maxPages, Number.isNaN(rawVal) ? 0 : rawVal));
    onUpdateItem(item.id, (curr) => {
      const next: WatchlistItem = {
        ...curr,
        pagesRead: n,
        updatedAt: new Date().toISOString(),
      };
      if (n >= maxPages && curr.status !== 'completed') {
        next.status = 'completed';
        if (!curr.completedDate) next.completedDate = today;
        if (!curr.startDate) next.startDate = today;
      } else if (n > 0 && curr.status === 'want') {
        next.status = 'watching';
        if (!curr.startDate) next.startDate = today;
      }
      return next;
    });
  };

  const handleDelete = async () => {
    const ok = await orbitConfirm({
      title: `Remove "${item.title}"?`,
      message: 'This removes the title and its captured records from your cupboard.',
      confirmLabel: 'Remove',
      tone: 'danger',
    });
    if (ok) {
      onDeleteItem(item.id);
      onClose();
    }
  };

  return (
    <div className="space-y-2.5 min-w-0">
      {isSheet ? (
        <div className="flex items-center gap-3">
          {cover3D}
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap gap-1">
              <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase ${book ? 'bg-amber-500/15 text-amber-300' : 'bg-indigo-500/15 text-indigo-300'}`}>
                {item.format || item.kind}
              </span>
              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-mono-num font-bold bg-emerald-500/15 text-emerald-300">
                {itemSizeBadge(item)}
              </span>
              {span && (
                <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-mono-num font-bold ${endDate ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}`}>
                  {span}
                </span>
              )}
            </div>
            <h3 className="text-[15px] font-extrabold text-white leading-tight break-words">{item.title}</h3>
            <div className="text-[11px] text-slate-400">
              {item.author || item.genre || item.releaseYear || item.kind} · {item.platform} · Slot #{slotIndex + 1}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="p-1.5 rounded-lg border border-white/10 text-slate-400 hover:text-white cursor-pointer self-start shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <>
          <div className="relative flex justify-center items-center">
            {cover3D}
            <button
              type="button"
              onClick={onClose}
              title="Put back (Esc)"
              aria-label="Put back"
              className="absolute top-0 right-0 p-1.5 rounded-lg border border-white/10 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="text-center space-y-1 min-w-0">
            <div className="flex flex-wrap gap-1 justify-center">
              <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase ${book ? 'bg-amber-500/15 text-amber-300' : 'bg-indigo-500/15 text-indigo-300'}`}>
                {item.format || item.kind}
              </span>
              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-mono-num font-bold bg-emerald-500/15 text-emerald-300">
                {itemSizeBadge(item)}
              </span>
              {span && (
                <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-mono-num font-bold ${endDate ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}`}>
                  {span}
                </span>
              )}
            </div>
            <h3 className="text-[15.5px] font-extrabold text-white leading-tight break-words">{item.title}</h3>
            <div className="text-[11px] text-slate-400">
              {item.author || item.releaseYear || item.kind} · {item.platform} · Slot #{slotIndex + 1}
            </div>
          </div>
        </>
      )}

      {/* Action buttons */}
      <div className={`flex flex-wrap gap-1.5 ${isSheet ? 'justify-start' : 'justify-center'}`}>
        <button
          type="button"
          onClick={() => {
            const nextPin = !item.faceOut;
            onUpdateItem(item.id, (curr) => ({
              ...curr,
              faceOut: nextPin,
              updatedAt: new Date().toISOString(),
            }));
            onNotify(nextPin ? 'Pinned Face-Out!' : 'Unpinned — tucks spine-in when closed');
          }}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1 transition cursor-pointer ${
            item.faceOut
              ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-300'
              : 'bg-orbit-bg border-white/10 text-slate-200 hover:border-emerald-500/40'
          }`}
        >
          {item.faceOut ? (
            <>
              <Pin className="w-3 h-3 shrink-0" /> Pinned
            </>
          ) : (
            <>
              <RotateCw className="w-3 h-3 shrink-0" /> Pin Face-Out
            </>
          )}
        </button>
        <button
          type="button"
          disabled={slotIndex <= 0}
          onClick={() => onMove(item.id, -1)}
          className="px-2 py-1 rounded-lg text-[11px] font-bold border border-white/10 bg-orbit-bg text-slate-300 disabled:opacity-35 cursor-pointer"
          title="Move left"
        >
          ←
        </button>
        <button
          type="button"
          disabled={slotIndex >= slotTotal - 1}
          onClick={() => onMove(item.id, 1)}
          className="px-2 py-1 rounded-lg text-[11px] font-bold border border-white/10 bg-orbit-bg text-slate-300 disabled:opacity-35 cursor-pointer"
          title="Move right"
        >
          →
        </button>
        <button
          type="button"
          onClick={() => setEditOpen(true)}
          className="px-2 py-1 rounded-lg text-[11px] font-bold border border-white/10 bg-orbit-bg text-slate-200 hover:border-emerald-500/40 inline-flex items-center gap-1 cursor-pointer"
          title="Edit details"
        >
          <Pencil className="w-3 h-3" /> Edit
        </button>
        <button
          type="button"
          onClick={() => onOpenCollection(book ? 'books' : 'movies')}
          className="px-2 py-1 rounded-lg text-[11px] font-bold border border-white/10 bg-orbit-bg text-slate-300 hover:border-emerald-500/40 cursor-pointer"
        >
          List ↗
        </button>
        <button
          type="button"
          onClick={handleDelete}
          aria-label="Delete title"
          title="Remove title"
          className="p-1.5 rounded-lg border border-white/10 bg-orbit-bg text-slate-400 hover:text-rose-400 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Single Watched Date for Movies; Start & Complete Dates for Books & Series */}
      {singleDate ? (
        <label className="block space-y-1 min-w-0">
          <span className="block text-[9.5px] font-extrabold uppercase tracking-wider text-slate-400">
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
            className="w-full px-2 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-[10.5px] font-mono-num text-white"
          />
        </label>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1 min-w-0">
            <span className="block text-[9.5px] font-extrabold uppercase tracking-wider text-slate-400">
              Start Date
            </span>
            <input
              type="date"
              value={item.startDate || ''}
              onChange={(e) => handleDateChange('startDate', e.target.value)}
              className="w-full px-2 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-[10.5px] font-mono-num text-white"
            />
          </label>
          <label className="space-y-1 min-w-0">
            <span className="block text-[9.5px] font-extrabold uppercase tracking-wider text-slate-400">
              Complete Date
            </span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => handleDateChange('completedDate', e.target.value)}
              className="w-full px-2 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-[10.5px] font-mono-num text-white"
            />
          </label>
        </div>
      )}

      {/* Status + Progress / Episode + Re-count */}
      <div className="flex flex-wrap items-center gap-1.5">
        <select
          aria-label="Item status"
          value={item.status}
          onChange={(e) => handleStatusChange(e.target.value as WatchlistItem['status'])}
          className="media-select px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-[11px] font-semibold text-white"
        >
          <option value="want">Want</option>
          <option value="watching">{actLbl}</option>
          <option value="completed">{doneLbl}</option>
          <option value="dropped">Dropped</option>
        </select>

        {book ? (
          <div className="flex items-center gap-1">
            <input
              type="number"
              min={0}
              max={item.pages || 260}
              value={item.pagesRead || 0}
              onChange={(e) => handlePagesChange(Number(e.target.value))}
              className="w-14 px-1.5 py-1 rounded-lg bg-orbit-bg border border-white/10 text-[11px] font-mono-num text-center text-white"
            />
            <span className="text-[10px] font-mono-num text-slate-500">/{item.pages || 260}p</span>
            <button
              type="button"
              onClick={() => handlePagesChange((item.pagesRead || 0) + 25)}
              className="px-1.5 py-1 rounded-lg bg-orbit-bg border border-white/10 text-[10px] font-bold text-slate-300 hover:border-emerald-500/40 cursor-pointer"
            >
              +25p
            </button>
          </div>
        ) : item.kind === 'series' || item.kind === 'anime' ? (
          <button
            type="button"
            onClick={() => {
              const nextEp = (item.episode || 0) + 1;
              onUpdateItem(item.id, (curr) => ({
                ...curr,
                episode: nextEp,
                status: 'watching',
                records: [
                  makeMediaRecord('Progress', `Watched S${curr.season || 1}E${nextEp}.`, today),
                  ...(curr.records || []),
                ],
                updatedAt: new Date().toISOString(),
              }));
              onNotify(`Logged S${item.season || 1}E${nextEp}`);
            }}
            className="px-2 py-1 rounded-lg bg-indigo-500/15 border border-indigo-500/35 text-indigo-300 text-[10.5px] font-bold cursor-pointer"
          >
            S{item.season || 1}E{item.episode || 1} +1
          </button>
        ) : null}

        <button
          type="button"
          onClick={() => {
            const nextCount = (item.reCount || 0) + 1;
            onUpdateItem(item.id, (curr) => ({
              ...curr,
              reCount: nextCount,
              records: [
                makeMediaRecord(
                  book ? 'Re-read' : 'Re-watch',
                  `${book ? 'Re-read' : 'Re-watch'} #${nextCount}`,
                  today
                ),
                ...(curr.records || []),
              ],
              updatedAt: new Date().toISOString(),
            }));
            onNotify('Logged!');
          }}
          className="ml-auto px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-[10.5px] font-bold text-slate-300 hover:border-emerald-500/40 cursor-pointer"
        >
          ↻ {item.reCount || 0}Ã—
        </button>
      </div>

      {/* Half-star rating */}
      <div className="flex items-center justify-between py-0.5">
        <HalfStarRating
          value={item.rating || 0}
          onChange={(val) => {
            onUpdateItem(item.id, (curr) => ({
              ...curr,
              rating: val,
              updatedAt: new Date().toISOString(),
            }));
            onNotify(val > 0 ? `Rated ${val.toFixed(1)}★` : 'Rating cleared');
          }}
        />
      </div>

      {/* Separate Quotes (What I Liked) & My Review */}
      <MediaQuotesReview item={item} onUpdateItem={onUpdateItem} onNotify={onNotify} />

      {/* Records Capture Log */}
      <MediaRecordsBlock item={item} onUpdateItem={onUpdateItem} onNotify={onNotify} />

      <button
        type="button"
        onClick={() => onShareItem(item.id)}
        className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
      >
        <Sparkles className="w-3.5 h-3.5" /> Share Review Card
      </button>

      {editOpen && (
        <MediaEditModal
          item={item}
          onClose={() => setEditOpen(false)}
          onSave={(patch) => {
            onUpdateItem(item.id, patch);
            onNotify('Details updated!');
          }}
        />
      )}
    </div>
  );
};
