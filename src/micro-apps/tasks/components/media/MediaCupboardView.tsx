import React, { useEffect, useMemo, useState } from 'react';
import { AlignCenter, AlignLeft, AlignRight, ArrowRight, BookOpen, Film, Search, Star } from 'lucide-react';
import type { WatchlistItem } from '../../types';
import { MediaInspector } from './MediaInspector';
import {
  buildTimelineOptions,
  getItemMetrics,
  isBookItem,
  itemCaseClass,
  itemSizeBadge,
  itemSpineCap,
  itemSpineColor,
  matchesTimeline,
  packCupboardTiers,
  sortMediaItems,
  type MediaDisplayMode,
  type MediaSortKey,
} from './mediaMeta';

interface MediaCupboardViewProps {
  items: WatchlistItem[];
  timeline: string;
  onTimelineChange: (val: string) => void;
  starBucket: number;
  onClearStarBucket: () => void;
  onUpdateItem: (id: string, patch: (curr: WatchlistItem) => WatchlistItem) => void;
  onDeleteItem: (id: string) => void;
  onReorderKind: (kind: 'book' | 'movie', orderedIds: string[]) => void;
  onToggleAllFace: (kind: 'book' | 'movie', faceOut: boolean) => void;
  onOpenCollection: (kind: 'books' | 'movies') => void;
  onShareItem: (id: string) => void;
  onNotify: (msg: string) => void;
}

export const MediaCupboardView: React.FC<MediaCupboardViewProps> = ({
  items,
  timeline,
  onTimelineChange,
  starBucket,
  onClearStarBucket,
  onUpdateItem,
  onDeleteItem,
  onReorderKind,
  onToggleAllFace,
  onOpenCollection,
  onShareItem,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<MediaSortKey>('custom');
  const [displayMode, setDisplayMode] = useState<MediaDisplayMode>('cupboard');
  const [shelfAlign, setShelfAlign] = useState<'left' | 'center' | 'right'>(() => {
    try {
      const saved = localStorage.getItem('orbit_cupboard_align');
      if (saved === 'left' || saved === 'center' || saved === 'right') return saved;
    } catch {
      // ignore
    }
    return 'center';
  });
  const setAndSaveAlign = (next: 'left' | 'center' | 'right') => {
    setShelfAlign(next);
    try {
      localStorage.setItem('orbit_cupboard_align', next);
      window.dispatchEvent(new CustomEvent('orbit-pref-updated', { detail: { key: 'orbit_cupboard_align' } }));
    } catch {
      // ignore
    }
  };

  React.useEffect(() => {
    const onSynced = () => {
      try {
        const saved = localStorage.getItem('orbit_cupboard_align');
        if (saved === 'left' || saved === 'center' || saved === 'right') setShelfAlign(saved);
      } catch {
        // ignore
      }
    };
    window.addEventListener('orbit-prefs-synced', onSynced);
    return () => window.removeEventListener('orbit-prefs-synced', onSynced);
  }, []);
  const justifyCls =
    shelfAlign === 'left'
      ? '!justify-start'
      : shelfAlign === 'right'
      ? '!justify-end'
      : '!justify-center';
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragKind, setDragKind] = useState<'book' | 'movie' | null>(null);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selectedId) setSelectedId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedId]);

  const timelineOptions = useMemo(() => buildTimelineOptions(items), [items]);

  const filteredBooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = items.filter((it) => {
      if (!isBookItem(it)) return false;
      if (!matchesTimeline(it, timeline)) return false;
      if (starBucket > 0 && Math.round((it.rating || 0) * 2) / 2 !== starBucket) return false;
      if (
        q &&
        !`${it.title} ${it.author || ''} ${it.review || ''} ${it.platform}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
    return sortMediaItems(list, sortBy);
  }, [items, timeline, starBucket, search, sortBy]);

  const filteredMovies = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = items.filter((it) => {
      if (isBookItem(it)) return false;
      if (!matchesTimeline(it, timeline)) return false;
      if (starBucket > 0 && Math.round((it.rating || 0) * 2) / 2 !== starBucket) return false;
      if (
        q &&
        !`${it.title} ${it.author || ''} ${it.review || ''} ${it.platform}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
    return sortMediaItems(list, sortBy);
  }, [items, timeline, starBucket, search, sortBy]);

  const selectedItem = useMemo(
    () => (selectedId ? items.find((x) => x.id === selectedId) || null : null),
    [items, selectedId]
  );

  const selectedIsBook = selectedItem ? isBookItem(selectedItem) : false;
  const activeList = selectedItem ? (selectedIsBook ? filteredBooks : filteredMovies) : [];
  const slotIndex = selectedItem ? activeList.findIndex((x) => x.id === selectedItem.id) : -1;

  const booksAllFace = filteredBooks.length > 0 && filteredBooks.every((b) => Boolean(b.faceOut));
  const moviesAllFace = filteredMovies.length > 0 && filteredMovies.every((m) => Boolean(m.faceOut));
  const bothAllFace = booksAllFace && moviesAllFace;

  const handleMove = (id: string, delta: -1 | 1) => {
    const targetList = isBookItem(items.find((x) => x.id === id)!) ? filteredBooks : filteredMovies;
    const ids = targetList.map((x) => x.id);
    const idx = ids.indexOf(id);
    const nextIdx = idx + delta;
    if (idx < 0 || nextIdx < 0 || nextIdx >= ids.length) return;
    const [moved] = ids.splice(idx, 1);
    ids.splice(nextIdx, 0, moved);
    setSortBy('custom');
    onReorderKind(isBookItem(targetList[0]) ? 'book' : 'movie', ids);
  };

  const handleDrop = (targetId: string, kind: 'book' | 'movie') => {
    if (!dragId || dragId === targetId || dragKind !== kind) return;
    const list = kind === 'book' ? filteredBooks : filteredMovies;
    const ids = list.map((x) => x.id);
    const fi = ids.indexOf(dragId);
    const ti = ids.indexOf(targetId);
    if (fi < 0 || ti < 0) return;
    const [moved] = ids.splice(fi, 1);
    ids.splice(ti, 0, moved);
    setSortBy('custom');
    onReorderKind(kind, ids);
    setDragId(null);
    setDragKind(null);
    onNotify('Rearranged cupboard!');
  };

  const renderCupboardUnit = (kind: 'book' | 'movie', list: WatchlistItem[]) => {
    const isBook = kind === 'book';
    const allFace = isBook ? booksAllFace : moviesAllFace;
    const isMobGrid = isMobile && displayMode === 'covers';
    const maxW = isMobile ? 304 : 716;

    const handleToggleCupboardFace = () => {
      const next = !allFace;
      onToggleAllFace(kind, next);
      if (isMobile) {
        setDisplayMode(next ? 'covers' : 'cupboard');
      }
      onNotify(next ? 'Turned all face-out!' : 'Tucked all spine-in!');
    };

    const chunkedMobRows: WatchlistItem[][] = [];
    if (isMobGrid) {
      for (let i = 0; i < list.length; i += 3) chunkedMobRows.push(list.slice(i, i + 3));
    }

    const tiers = !isMobGrid ? packCupboardTiers(list, maxW, displayMode, selectedId) : [];

    return (
      <div className="media-cupboard">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 pb-2">
          <button
            type="button"
            onClick={() => onOpenCollection(isBook ? 'books' : 'movies')}
            className="inline-flex items-center gap-1.5 text-sm font-extrabold text-white hover:text-emerald-300 transition cursor-pointer"
          >
            {isBook ? (
              <BookOpen className="w-4 h-4 text-emerald-400" />
            ) : (
              <Film className="w-4 h-4 text-indigo-400" />
            )}
            <span>{isBook ? 'Book Cupboard' : 'Movies & Series'}</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono-num bg-white/8 text-slate-300">
              {list.length}
            </span>
            <span className="text-[11px] font-bold text-emerald-300 inline-flex items-center gap-0.5">
              View List <ArrowRight className="w-3 h-3" />
            </span>
          </button>

          <button
            type="button"
            onClick={handleToggleCupboardFace}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
              allFace
                ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-300'
                : 'bg-transparent border-white/10 text-slate-300 hover:border-emerald-500/40'
            }`}
          >
            {allFace ? '↺ Spine-In' : '↻ Face-Out'}
          </button>
        </div>

        <div className="text-[10.5px] text-slate-400 px-3 sm:px-4 pb-2.5">
          Tap header for full list &amp; reviews · Click lifted title again (or Esc) to put back
        </div>

        {list.length === 0 ? (
          <div className="px-4 py-10 text-center text-xs text-slate-500">
            No {isBook ? 'books' : 'movies or series'} match your filter yet.
          </div>
        ) : isMobGrid ? (
          chunkedMobRows.map((row, ri) => (
            <React.Fragment key={`${kind}_m_${ri}`}>
              <div className="media-cubby">
                <div className={`media-cubby-row ${row.length === 3 ? 'is-mob-grid' : `gap-2.5 pb-0 ${justifyCls}`}`}>
                  {row.map((item, idx) => {
                    const isSel = selectedId === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        style={{ '--wave': `${idx * 45}ms` } as React.CSSProperties}
                        onClick={() => setSelectedId((cur) => (cur === item.id ? null : item.id))}
                        className={`media-mob-face relative ${row.length === 3 ? 'w-full' : 'w-[30%] max-w-[104px]'} aspect-[2/3] rounded-md overflow-hidden bg-slate-900 shadow-lg border-0 p-0 cursor-pointer ${itemCaseClass(item)} ${
                          isSel ? 'ring-2 ring-emerald-400' : ''
                        }`}
                      >
                        {item.posterUrl ? (
                          <img loading="lazy" decoding="async" src={item.posterUrl} alt={item.title} className="w-full h-full object-cover" />
                        ) : (
                          <div
                            style={{ backgroundColor: itemSpineColor(item) }}
                            className="media-cover-ink w-full h-full p-2 pb-6 flex flex-col justify-between text-white text-left"
                          >
                            <span className="text-[7.5px] uppercase font-bold opacity-75">
                              {item.format || item.kind}
                            </span>
                            <span className="text-[10px] font-extrabold leading-tight line-clamp-3">
                              {item.title}
                            </span>
                          </div>
                        )}
                        <div className="absolute bottom-1 inset-x-1 flex justify-between pointer-events-none">
                          <span className="text-[8px] font-mono-num font-bold bg-black/80 text-white px-1 rounded">
                            {itemSizeBadge(item)}
                          </span>
                          {item.rating ? (
                            <span className="text-[8px] font-mono-num font-bold bg-black/80 text-amber-300 px-1 rounded inline-flex items-center gap-0.5">
                              <Star className="w-2 h-2 fill-amber-300 shrink-0" />
                              {item.rating.toFixed(1)}
                            </span>
                          ) : null}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="media-cubby-plank" />
            </React.Fragment>
          ))
        ) : (
          tiers.map((row, ri) => (
            <React.Fragment key={`${kind}_t_${ri}`}>
              <div className="media-cubby">
                <div className={`media-cubby-row ${justifyCls} ${displayMode === 'covers' ? 'is-face-row' : ''}`}>
                  {row.map(({ item, metrics, isFace, width }, idx) => {
                    const isSel = selectedId === item.id;
                    const cap = itemSpineCap(item);
                    const slotStyle = {
                      '--wave': `${idx * 26}ms`,
                      '--sw': `${metrics.spineW}px`,
                      '--cw': `${metrics.covW}px`,
                      width: `${width}px`,
                      height: `${isFace ? metrics.covH : metrics.spineH}px`,
                    } as React.CSSProperties;

                    return (
                      <div
                        key={item.id}
                        draggable={!isMobile}
                        onDragStart={() => {
                          setDragId(item.id);
                          setDragKind(kind);
                        }}
                        onDragOver={(e) => {
                          if (dragKind === kind) {
                            e.preventDefault();
                            e.currentTarget.classList.add('drag-over');
                          }
                        }}
                        onDragLeave={(e) => e.currentTarget.classList.remove('drag-over')}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.currentTarget.classList.remove('drag-over');
                          handleDrop(item.id, kind);
                        }}
                        onDragEnd={() => {
                          setDragId(null);
                          setDragKind(null);
                        }}
                        onClick={() => setSelectedId((cur) => (cur === item.id ? null : item.id))}
                        style={slotStyle}
                        className={`media-cb-slot ${isFace ? 'mode-face' : 'mode-spine'} ${
                          isSel ? 'selected' : ''
                        } ${dragId === item.id ? 'dragging' : ''}`}
                      >
                        <div className="media-cb-book">
                          <div
                            className="media-cb-spine"
                            style={{ backgroundColor: itemSpineColor(item) }}
                          >
                            {item.status === 'watching' && <div className="media-spine-ribbon" />}
                            {isBook ? (
                              <div className="w-full h-0.5 rounded bg-white/35" />
                            ) : (
                              <div className={`w-full text-[6px] font-black text-center px-0.5 py-0.5 rounded-sm ${cap.cls}`}>
                                {cap.label}
                              </div>
                            )}
                            <div className={`media-spine-txt ${isBook ? 'book-font' : ''}`}>
                              {item.title}
                            </div>
                            <div className="text-[6.5px] font-mono-num font-extrabold bg-black/45 text-amber-200 px-1 py-0.5 rounded">
                              {itemSizeBadge(item)}
                            </div>
                          </div>

                          <div className={`media-cb-cover ${itemCaseClass(item)}`}>
                            {item.posterUrl ? (
                              <img loading="lazy" decoding="async"
                                src={item.posterUrl}
                                alt={item.title}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div
                                style={{ backgroundColor: itemSpineColor(item) }}
                                className="media-cover-ink w-full h-full p-2 pb-6 flex flex-col justify-between text-white"
                              >
                                <span className="text-[8px] uppercase font-bold opacity-80">
                                  {item.format || item.kind}
                                </span>
                                <span className="text-[10px] font-extrabold leading-tight line-clamp-4">
                                  {item.title}
                                </span>
                              </div>
                            )}
                            <div className="absolute bottom-1 inset-x-1 flex justify-between pointer-events-none">
                              <span className="text-[7.5px] font-mono-num font-bold bg-black/85 text-white px-1 rounded">
                                {itemSizeBadge(item)}
                              </span>
                              {item.rating ? (
                                <span className="text-[7.5px] font-mono-num font-bold bg-black/85 text-amber-300 px-1 rounded inline-flex items-center gap-0.5">
                                  <Star className="w-2 h-2 fill-amber-300 shrink-0" />
                                  {item.rating.toFixed(1)}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="media-cubby-plank" />
            </React.Fragment>
          ))
        )}
      </div>
    );
  };

  return (
    <div
      className="grid grid-cols-1 lg:grid-cols-[352px_minmax(0,1fr)] gap-4 items-start"
      onClick={(e) => {
        const t = e.target as HTMLElement;
        if (
          selectedId &&
          !isMobile &&
          !t.closest('.media-cb-slot, aside, button, input, select, textarea, a')
        ) {
          setSelectedId(null);
        }
      }}
    >
      {/* Permanent Fixed Left Inspector (Desktop — zero layout shift on click!) */}
      <aside
        className={`hidden lg:flex flex-col sticky top-4 rounded-2xl bg-orbit-card border p-3.5 min-h-[540px] max-h-[calc(100vh-2rem)] overflow-y-auto ${
          selectedItem ? 'border-emerald-500/45 shadow-lg' : 'border-white/10'
        }`}
      >
        <MediaInspector
          item={selectedItem}
          slotIndex={slotIndex}
          slotTotal={activeList.length}
          onClose={() => setSelectedId(null)}
          onMove={handleMove}
          onUpdateItem={onUpdateItem}
          onDeleteItem={onDeleteItem}
          onOpenCollection={onOpenCollection}
          onShareItem={onShareItem}
          onNotify={onNotify}
        />
      </aside>

      {/* Right Column: Filters + Centered Cupboards */}
      <div className="min-w-0 space-y-4">
        {/* Desktop Filter Bar */}
        <div className="hidden sm:grid grid-cols-[minmax(130px,1.4fr)_1fr_1fr_auto_auto] gap-2 p-2.5 rounded-2xl bg-orbit-card border border-white/10 items-center">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter cupboard..."
              className="w-full pl-8 pr-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
          </div>
          <select
            aria-label="Cupboard timeline"
            value={timeline}
            onChange={(e) => onTimelineChange(e.target.value)}
            className="media-select px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-semibold text-white"
          >
            {timelineOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Cupboard sort order"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as MediaSortKey)}
            className="media-select px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-semibold text-white"
          >
            <option value="custom">My Cupboard</option>
            <option value="recent">Recent First</option>
            <option value="size">Thickest</option>
            <option value="rating">Top Rated</option>
            <option value="title">A–Z</option>
          </select>
          <div className="inline-flex p-0.5 rounded-xl bg-orbit-bg border border-white/10">
            <button
              type="button"
              onClick={() => {
                setDisplayMode('cupboard');
                onToggleAllFace('book', false);
                onToggleAllFace('movie', false);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                displayMode === 'cupboard' ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400'
              }`}
            >
              Spines
            </button>
            <button
              type="button"
              onClick={() => setDisplayMode('covers')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                displayMode === 'covers' ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400'
              }`}
            >
              Covers
            </button>
          </div>
          <div
            className="inline-flex p-0.5 rounded-xl bg-orbit-bg border border-white/10"
            role="group"
            aria-label="Shelf alignment"
          >
            {(
              [
                ['left', 'Arrange Left', AlignLeft],
                ['center', 'Arrange Center', AlignCenter],
                ['right', 'Arrange Right', AlignRight],
              ] as const
            ).map(([id, title, Icon]) => (
              <button
                key={id}
                type="button"
                title={title}
                aria-label={title}
                onClick={() => setAndSaveAlign(id)}
                className={`p-1.5 rounded-lg cursor-pointer transition ${
                  shelfAlign === id ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            ))}
          </div>
        </div>

        {/* Mobile Compact Dropdown Controls (Zero Horizontal Overflow!) */}
        <div className="sm:hidden space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label="Mobile shelf view"
              value={displayMode}
              onChange={(e) => {
                const v = e.target.value as MediaDisplayMode;
                setDisplayMode(v);
                const isCov = v === 'covers';
                onToggleAllFace('book', isCov);
                onToggleAllFace('movie', isCov);
              }}
              className="media-select w-full px-2.5 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs font-bold text-white"
            >
              <option value="cupboard">View: 3D Spines</option>
              <option value="covers">View: Covers</option>
            </select>
            <select
              aria-label="Mobile timeline filter"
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
          <div className="flex items-center gap-2">
            <select
              aria-label="Mobile sort order"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as MediaSortKey)}
              className="media-select flex-1 px-2.5 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs font-bold text-white"
            >
              <option value="custom">Order: My Cupboard</option>
              <option value="recent">Order: Recent</option>
              <option value="size">Order: Thickest</option>
              <option value="rating">Order: Top Rated</option>
            </select>
            <button
              type="button"
              onClick={() => {
                const next = !bothAllFace;
                onToggleAllFace('book', next);
                onToggleAllFace('movie', next);
                setDisplayMode(next ? 'covers' : 'cupboard');
              }}
              className={`px-3 py-2 rounded-xl text-xs font-bold border shrink-0 cursor-pointer ${
                bothAllFace
                  ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-300'
                  : 'bg-orbit-card border-white/10 text-slate-200'
              }`}
            >
              {bothAllFace ? '↺ Spine-In' : '↻ Face-Out'}
            </button>
          </div>
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-[11px] font-bold text-slate-400">Shelf Align</span>
            <div className="inline-flex p-0.5 rounded-xl bg-orbit-card border border-white/10">
              {(
                [
                  ['left', 'Left', AlignLeft],
                  ['center', 'Center', AlignCenter],
                  ['right', 'Right', AlignRight],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setAndSaveAlign(id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                    shelfAlign === id ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400'
                  }`}
                >
                  <Icon className="w-3 h-3" /> {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {starBucket > 0 && (
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-bold inline-flex items-center gap-1">
              <span>{starBucket.toFixed(1)}</span>
              <Star className="w-3 h-3 fill-amber-300 shrink-0" />
              <span>filter active</span>
            </span>
            <button
              type="button"
              onClick={onClearStarBucket}
              className="px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-xs font-semibold text-slate-300 cursor-pointer"
            >
              Clear
            </button>
          </div>
        )}

        {renderCupboardUnit('book', filteredBooks)}
        {renderCupboardUnit('movie', filteredMovies)}
      </div>

      {/* Mobile Bottom Sheet Detail Drawer */}
      {isMobile && selectedItem && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedId(null);
          }}
        >
          <div className="w-full max-h-[88vh] rounded-t-3xl bg-orbit-card border-t border-white/15 px-4 pt-2.5 pb-6 overflow-y-auto space-y-3">
            <div className="w-10 h-1 rounded-full bg-white/20 mx-auto" />
            <MediaInspector
              item={selectedItem}
              isSheet
              slotIndex={slotIndex}
              slotTotal={activeList.length}
              onClose={() => setSelectedId(null)}
              onMove={handleMove}
              onUpdateItem={onUpdateItem}
              onDeleteItem={onDeleteItem}
              onOpenCollection={onOpenCollection}
              onShareItem={onShareItem}
              onNotify={onNotify}
            />
          </div>
        </div>
      )}
    </div>
  );
};
