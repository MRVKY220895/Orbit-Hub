import React, { useState } from 'react';
import { Loader2, Search, Upload } from 'lucide-react';
import { compressImageFileToDataUrl } from '../../../../core/imageCompress';
import type { WatchlistItem } from '../../types';
import {
  BIGBOOK_UNAVAILABLE_MSG,
  fetchTmdbRuntimeHours,
  getBigBookQuotaLeft,
  getSavedTmdbKey,
  hasEnvTmdbKey,
  isBigBookQuotaExhausted,
  saveTmdbKey,
  searchBigBookApi,
  searchOpenLibrary,
  searchTmdbMulti,
  type MediaSearchHit,
} from './mediaApi';
import { BOOK_LANGUAGES, makeMediaRecord, SPINE_PALETTE, todayIsoLocal } from './mediaMeta';

interface MediaSearchTabProps {
  existingCount: number;
  onAddItem: (item: WatchlistItem, goTo: 'books' | 'movies') => void;
  onNotify: (msg: string) => void;
}

type SearchSource = 'openlibrary' | 'bigbook' | 'tmdb' | 'manual';

export const MediaSearchTab: React.FC<MediaSearchTabProps> = ({
  existingCount,
  onAddItem,
  onNotify,
}) => {
  const [source, setSource] = useState<SearchSource>('openlibrary');
  const [query, setQuery] = useState('');
  const [lang, setLang] = useState('');
  const [tmdbKey, setTmdbKey] = useState(() => (hasEnvTmdbKey() ? '' : getSavedTmdbKey()));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState<MediaSearchHit[]>([]);

  // Manual Add state
  const [manKind, setManKind] = useState<WatchlistItem['kind']>('book');
  const [manTitle, setManTitle] = useState('');
  const [manAuthor, setManAuthor] = useState('');
  const [manStatus, setManStatus] = useState<WatchlistItem['status']>('want');
  const [manSize, setManSize] = useState('240');
  const [manPlatform, setManPlatform] = useState<WatchlistItem['platform']>('Physical');
  const [manStartDate, setManStartDate] = useState('');
  const [manCompletedDate, setManCompletedDate] = useState('');
  const [manNote, setManNote] = useState('');
  const [manCover, setManCover] = useState('');

  const handleRunSearch = async () => {
    const q = query.trim();
    if (q.length < 2) return;
    setLoading(true);
    setError('');
    setResults([]);
    try {
      if (source === 'openlibrary') {
        const hits = await searchOpenLibrary(q, lang);
        setResults(hits);
        if (hits.length === 0) setError('No results found. Try Manual Add for indie/regional editions.');
      } else if (source === 'bigbook') {
        const hits = await searchBigBookApi(q);
        setResults(hits);
      } else if (source === 'tmdb') {
        if (!hasEnvTmdbKey() && tmdbKey.trim()) saveTmdbKey(tmdbKey);
        const hits = await searchTmdbMulti(q, tmdbKey || undefined);
        setResults(hits);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleAddHit = async (hit: MediaSearchHit) => {
    const isBook = hit.kind === 'book';
    const today = todayIsoLocal();
    let hours = !isBook ? hit.sizeVal : undefined;
    if (!isBook && hit.tmdbId) {
      const exact = await fetchTmdbRuntimeHours(hit.tmdbId, hit.kind === 'series', tmdbKey || undefined);
      if (exact) hours = exact;
    }
    const item: WatchlistItem = {
      id: `${isBook ? 'book' : 'watch'}_${Date.now().toString(36)}`,
      title: hit.title,
      kind: hit.kind,
      author: isBook ? hit.creator : undefined,
      format: isBook ? 'Paperback' : hit.kind === 'series' ? 'Series' : 'Blu-Ray',
      platform: isBook ? 'Physical' : 'Netflix',
      status: 'want',
      pages: isBook ? hit.sizeVal : undefined,
      pagesRead: isBook ? 0 : undefined,
      hours,
      isbn: hit.isbn,
      language: hit.language,
      season: hit.kind === 'series' || hit.kind === 'anime' ? 1 : undefined,
      episode: hit.kind === 'series' || hit.kind === 'anime' ? 1 : undefined,
      rating: 0,
      tmdbId: hit.tmdbId,
      tmdbRating: hit.tmdbRating,
      releaseYear: hit.year || undefined,
      posterUrl: hit.coverUrl || undefined,
      backdropUrl: hit.backdropUrl,
      overview: hit.overview,
      link: hit.link,
      spineColor: SPINE_PALETTE[existingCount % SPINE_PALETTE.length],
      shelfOrder: 0,
      records: [makeMediaRecord('Note', `Added from ${source === 'openlibrary' ? 'Open Library' : source === 'bigbook' ? 'Big Book' : 'TMDB'}.`, today)],
      updatedAt: new Date().toISOString(),
    };
    onAddItem(item, isBook ? 'books' : 'movies');
    onNotify(`Added "${hit.title}"!`);
  };

  const handleManualCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await compressImageFileToDataUrl(file, { maxDim: 540, quality: 0.82 });
      setManCover(res.dataUrl);
      onNotify('Cover photo attached!');
    } catch {
      onNotify('Could not read cover photo.');
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const title = manTitle.trim();
    if (!title) return;
    const isBook = manKind === 'book';
    const today = todayIsoLocal();
    const sizeNum = Math.max(1, Number(manSize) || (isBook ? 240 : 2.3));
    const startDate = manStartDate || (manStatus !== 'want' ? today : '');
    const completedDate = manStatus === 'completed' ? manCompletedDate || today : manCompletedDate;
    const recs = [];
    if (startDate) recs.push(makeMediaRecord('Started', 'Added manually.', startDate));
    if (completedDate) {
      recs.push(makeMediaRecord('Finished', manNote.trim() || 'Completed.', completedDate));
    } else if (manNote.trim()) {
      recs.push(makeMediaRecord('Note', manNote.trim(), startDate || today));
    }

    const item: WatchlistItem = {
      id: `${isBook ? 'book' : 'watch'}_${Date.now().toString(36)}`,
      title,
      kind: manKind,
      author: manAuthor.trim() || undefined,
      format: isBook ? 'Paperback' : manKind === 'series' ? 'Series' : manKind === 'anime' ? 'Anime' : 'Blu-Ray',
      platform: manPlatform,
      status: manStatus,
      pages: isBook ? Math.round(sizeNum) : undefined,
      pagesRead: isBook ? (manStatus === 'completed' ? Math.round(sizeNum) : 0) : undefined,
      hours: isBook ? undefined : sizeNum,
      season: manKind === 'series' || manKind === 'anime' ? 1 : undefined,
      episode: manKind === 'series' || manKind === 'anime' ? 1 : undefined,
      rating: 0,
      reCount: manStatus === 'completed' ? 1 : 0,
      startDate: startDate || undefined,
      completedDate: completedDate || undefined,
      watchedDate: completedDate || undefined,
      review: manNote.trim() || undefined,
      posterUrl: manCover || undefined,
      spineColor: SPINE_PALETTE[existingCount % SPINE_PALETTE.length],
      shelfOrder: 0,
      records: recs,
      updatedAt: new Date().toISOString(),
    };
    onAddItem(item, isBook ? 'books' : 'movies');
    onNotify(`Added "${title}"!`);
    setManTitle('');
    setManAuthor('');
    setManNote('');
    setManCover('');
  };

  const quotaLeft = source === 'bigbook' ? getBigBookQuotaLeft() : '';
  const quotaExceeded = source === 'bigbook' && isBigBookQuotaExhausted();

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-orbit-card border border-white/10 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-extrabold text-white">Search &amp; Add</h2>
        <div className="inline-flex flex-wrap gap-1 p-1 rounded-xl bg-orbit-bg border border-white/10">
          {(
            [
              ['openlibrary', 'Open Lib'],
              ['bigbook', 'Big Book'],
              ['tmdb', 'TMDB'],
              ['manual', 'Manual'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setSource(id);
                setResults([]);
                setError('');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                source === id ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {source === 'openlibrary' && (
        <div className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void handleRunSearch()}
              placeholder="Search books in any language..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
          </div>
          <select
            aria-label="Book language"
            value={lang}
            onChange={(e) => setLang(e.target.value)}
            className="media-select px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-semibold text-white"
          >
            {BOOK_LANGUAGES.map(([code, label]) => (
              <option key={code || 'all'} value={code}>
                {label}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleRunSearch()}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Search
          </button>
        </div>
      )}

      {source === 'bigbook' && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                disabled={quotaExceeded}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && !quotaExceeded && void handleRunSearch()}
                placeholder="Search English books..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white disabled:opacity-50"
              />
            </div>
            <button
              type="button"
              disabled={loading || quotaExceeded}
              onClick={() => void handleRunSearch()}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Search
            </button>
          </div>
          {quotaExceeded ? (
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/35 text-xs text-amber-300 font-medium">
              {BIGBOOK_UNAVAILABLE_MSG}
            </div>
          ) : quotaLeft ? (
            <div className="text-[10.5px] text-slate-400 font-mono-num">
              Quota remaining today: {quotaLeft} Â· Book data by Big Book API
            </div>
          ) : null}
        </div>
      )}

      {source === 'tmdb' && (
        <div className="flex flex-wrap gap-2">
          {!hasEnvTmdbKey() && (
            <input
              type="password"
              value={tmdbKey}
              onChange={(e) => setTmdbKey(e.target.value)}
              placeholder="TMDB v3 API key"
              className="flex-1 min-w-[160px] px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
          )}
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void handleRunSearch()}
              placeholder="Search Movies, Series, or Anime..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleRunSearch()}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Search
          </button>
        </div>
      )}

      {source === 'manual' && (
        <form onSubmit={handleManualSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          <label className="space-y-1">
            <span className="text-[10px] font-bold uppercase text-slate-400">Type</span>
            <select
              value={manKind}
              onChange={(e) => {
                const k = e.target.value as WatchlistItem['kind'];
                setManKind(k);
                setManPlatform(k === 'book' ? 'Physical' : 'Netflix');
                setManSize(k === 'book' ? '240' : k === 'series' ? '10' : '2.3');
              }}
              className="media-select w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            >
              <option value="book">Book</option>
              <option value="movie">Movie</option>
              <option value="series">Series</option>
              <option value="anime">Anime</option>
              <option value="documentary">Documentary</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-bold uppercase text-slate-400">Title *</span>
            <input
              type="text"
              required
              value={manTitle}
              onChange={(e) => setManTitle(e.target.value)}
              placeholder="Title (any language)"
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-bold uppercase text-slate-400">
              {manKind === 'book' ? 'Author' : 'Director / Creator'}
            </span>
            <input
              type="text"
              value={manAuthor}
              onChange={(e) => setManAuthor(e.target.value)}
              placeholder="Optional"
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-bold uppercase text-slate-400">Status</span>
            <select
              value={manStatus}
              onChange={(e) => setManStatus(e.target.value as WatchlistItem['status'])}
              className="media-select w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            >
              <option value="want">Want</option>
              <option value="watching">{manKind === 'book' ? 'Reading' : 'Watching'}</option>
              <option value="completed">{manKind === 'book' ? 'Read' : 'Watched'}</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-bold uppercase text-slate-400">Start Date</span>
            <input
              type="date"
              value={manStartDate}
              onChange={(e) => setManStartDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-bold uppercase text-slate-400">Complete Date</span>
            <input
              type="date"
              value={manCompletedDate}
              onChange={(e) => setManCompletedDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-bold uppercase text-slate-400">
              {manKind === 'book' ? 'Pages' : 'Watch Hours'}
            </span>
            <input
              type="number"
              step={manKind === 'book' ? '1' : '0.1'}
              value={manSize}
              onChange={(e) => setManSize(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-bold uppercase text-slate-400">Platform</span>
            <select
              value={manPlatform}
              onChange={(e) => setManPlatform(e.target.value as WatchlistItem['platform'])}
              className="media-select w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            >
              {manKind === 'book' ? (
                <>
                  <option value="Physical">Physical</option>
                  <option value="Kindle">Kindle</option>
                  <option value="Audible">Audible</option>
                  <option value="Kobo">Kobo</option>
                  <option value="Other">Other</option>
                </>
              ) : (
                <>
                  <option value="Netflix">Netflix</option>
                  <option value="Prime Video">Prime Video</option>
                  <option value="JioHotstar">JioHotstar</option>
                  <option value="Apple TV+">Apple TV+</option>
                  <option value="YouTube">YouTube</option>
                  <option value="Theater">Theater</option>
                  <option value="Other">Other</option>
                </>
              )}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-bold uppercase text-slate-400">Cover Photo</span>
            <span className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-300 cursor-pointer hover:border-emerald-500/40">
              <Upload className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{manCover ? 'Cover attached âœ“' : 'Upload cover'}</span>
              <input type="file" accept="image/*" onChange={handleManualCover} className="sr-only" />
            </span>
          </label>
          <label className="space-y-1 sm:col-span-2 lg:col-span-3">
            <span className="text-[10px] font-bold uppercase text-slate-400">Initial Record / Note</span>
            <input
              type="text"
              value={manNote}
              onChange={(e) => setManNote(e.target.value)}
              placeholder="Where you got it, first impression, or recommendation source..."
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
          </label>
          <button
            type="submit"
            className="sm:col-span-2 lg:col-span-3 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer"
          >
            + Add to {manKind === 'book' ? 'Books' : 'Movies & Series'} with Record
          </button>
        </form>
      )}

      {error && <div className="text-xs text-amber-300 font-medium">{error}</div>}

      {results.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {results.map((hit) => (
            <div
              key={hit.uid}
              className="p-2.5 rounded-xl bg-orbit-bg border border-white/10 flex gap-2.5 items-center hover:border-emerald-500/40 transition"
            >
              {hit.coverUrl ? (
                <img loading="lazy" decoding="async" src={hit.coverUrl} alt={hit.title} className="w-12 h-18 rounded-md object-cover shrink-0" />
              ) : (
                <div className="w-12 h-18 rounded-md bg-white/5 flex items-center justify-center text-lg shrink-0">
                  {hit.kind === 'book' ? 'ðŸ“–' : 'ðŸŽ¬'}
                </div>
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-xs font-extrabold text-white truncate">{hit.title}</div>
                <div className="text-[10.5px] text-slate-400 font-mono-num truncate">
                  {hit.creator} {hit.year ? `Â· ${hit.year}` : ''} Â·{' '}
                  {hit.kind === 'book' ? `${hit.sizeVal}p` : `${hit.sizeVal}h`}
                </div>
                <button
                  type="button"
                  onClick={() => void handleAddHit(hit)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[10.5px] font-extrabold cursor-pointer"
                >
                  + Add
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
