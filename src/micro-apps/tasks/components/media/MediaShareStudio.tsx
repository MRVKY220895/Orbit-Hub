import React, { useMemo, useState } from 'react';
import { Check, Download, Lock } from 'lucide-react';
import { buildOrbitDeepLink } from '../../../../core/socialShare';
import { SocialShareBar } from '../../../../shell/SocialShareBar';
import type { JournalEntry, WatchlistItem } from '../../types';
import { getItemQuotes } from './MediaQuotesReview';
import {
  dateRangeLabel,
  formatHalfStarsText,
  isBookItem,
  itemSizeBadge,
  itemSpineColor,
  SHARE_THEMES,
  todayIsoLocal,
  type ShareFormat,
  type ShareRatio,
  type ShareThemeId,
} from './mediaMeta';

interface MediaShareStudioProps {
  items: WatchlistItem[];
  journalEntries: JournalEntry[];
  creatorHandle: string;
  initialItemId?: string | null;
  initialFormat?: ShareFormat;
  onSaveHandle: (handle: string) => void;
  onNotify: (msg: string) => void;
}

function loadCorsImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
): number {
  const words = text.split(/\s+/);
  let line = '';
  let lines = 0;
  let currY = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines++;
      if (lines >= maxLines) {
        ctx.fillText(`${line.slice(0, -1)}…`, x, currY);
        return currY + lineHeight;
      }
      ctx.fillText(line, x, currY);
      line = word;
      currY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, currY);
    currY += lineHeight;
  }
  return currY;
}

export const MediaShareStudio: React.FC<MediaShareStudioProps> = ({
  items,
  journalEntries,
  creatorHandle,
  initialItemId,
  initialFormat = 'single',
  onSaveHandle,
  onNotify,
}) => {
  const [format, setFormat] = useState<ShareFormat>(initialFormat);
  const [ratio, setRatio] = useState<ShareRatio>('916');
  const [themeId, setThemeId] = useState<ShareThemeId>('obsidian');
  const [selectedId, setSelectedId] = useState<string>(initialItemId || items[0]?.id || '');
  const [search, setSearch] = useState('');
  const [chip, setChip] = useState<'all' | 'book' | 'movie' | 'top' | 'recent'>('all');
  const [showRating, setShowRating] = useState(true);
  const [showReview, setShowReview] = useState(true);
  const [showQuote, setShowQuote] = useState(false);
  const [showDate, setShowDate] = useState(true);
  const [downloading, setDownloading] = useState(false);

  const handle = creatorHandle || '@orbit.reader';
  const curMonth = todayIsoLocal().slice(0, 7);
  const theme = SHARE_THEMES.find((t) => t.id === themeId) || SHARE_THEMES[0];
  const activeItem = items.find((x) => x.id === selectedId) || items[0] || null;
  const activeQuote = activeItem ? getItemQuotes(activeItem)[0] || '' : '';

  const pickerItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((x) => {
        if (chip === 'book' && !isBookItem(x)) return false;
        if (chip === 'movie' && isBookItem(x)) return false;
        if (chip === 'top' && (x.rating || 0) < 4.5) return false;
        if (chip === 'recent' && !(x.completedDate || x.startDate || x.updatedAt).startsWith(curMonth)) {
          return false;
        }
        if (q && !`${x.title} ${x.author || ''}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => (b.rating || 0) - (a.rating || 0));
  }, [items, search, chip, curMonth]);

  const books = useMemo(() => items.filter(isBookItem).slice(0, 5), [items]);
  const movies = useMemo(() => items.filter((x) => !isBookItem(x)).slice(0, 5), [items]);
  const top4 = useMemo(
    () => [...items].sort((a, b) => (b.rating || 0) - (a.rating || 0)).slice(0, 4),
    [items]
  );

  const monthPixels = useMemo(() => {
    const byDate = new Map(journalEntries.map((e) => [e.date, e.mood]));
    return Array.from({ length: 24 }, (_, i) => {
      const iso = `${curMonth}-${String(i + 1).padStart(2, '0')}`;
      return byDate.get(iso) || null;
    });
  }, [journalEntries, curMonth]);

  const shelfShareUrl = buildOrbitDeepLink({ ref: 'shelf', app: 'tasks' });
  const buildCaption = () => {
    if (format === 'single' && activeItem) {
      return [
        `${isBookItem(activeItem) ? '📖' : '🎬'} ${activeItem.title}${activeItem.releaseYear ? ` (${activeItem.releaseYear})` : ''}`,
        showRating && activeItem.rating ? `${formatHalfStarsText(activeItem.rating)} (${activeItem.rating.toFixed(1)}/5)` : '',
        showQuote && activeQuote ? `“${activeQuote}”` : '',
        showReview && activeItem.review ? activeItem.review : '',
        showDate ? dateRangeLabel(activeItem) : '',
        `${handle} · Track yours free on Orbit Hub: ${shelfShareUrl}`,
      ]
        .filter(Boolean)
        .join('\n');
    }
    if (format === 'shelfie') {
      return `📚 My ${curMonth.slice(0, 4)} Shelfie — ${books.length} books & ${movies.length} movies/series.\n${handle} · Orbit Hub: ${shelfShareUrl}`;
    }
    if (format === 'top4') {
      return `🏆 My Top 4:\n${top4.map((t, i) => `${i + 1}. ${t.title}`).join('\n')}\n${handle} · Orbit Hub: ${shelfShareUrl}`;
    }
    return `🔒 ${curMonth} Mood Pixel Recap (private text hidden).\n${handle} · Orbit Hub: ${shelfShareUrl}`;
  };

  const buildPosterCanvas = async (): Promise<HTMLCanvasElement | null> => {
    const W = 1080;
    const H = ratio === '916' ? 1920 : ratio === '45' ? 1350 : 1080;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, theme.bgStops[0]);
    grad.addColorStop(0.55, theme.bgStops[1]);
    grad.addColorStop(1, theme.bgStops[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = theme.borderColor;
    ctx.lineWidth = 4;
    ctx.strokeRect(48, 48, W - 96, H - 96);

    ctx.fillStyle = theme.mutedColor;
    ctx.font = '800 28px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(
      format === 'single' && activeItem
        ? isBookItem(activeItem)
            ? 'BOOK REVIEW'
            : 'MOVIE REVIEW'
          : format === 'shelfie'
          ? 'SHELFIE'
          : format === 'top4'
          ? 'TOP 4'
          : 'MOOD RECAP',
        96,
        128
      );
      ctx.textAlign = 'right';
      ctx.fillText('ORBIT HUB', W - 96, 128);

      if (format === 'single' && activeItem) {
        const pW = 360;
        const pH = 540;
        const pX = (W - pW) / 2;
        const pY = ratio === '11' ? 185 : 240;
        if (activeItem.posterUrl) {
          const img = await loadCorsImage(activeItem.posterUrl);
          if (img) ctx.drawImage(img, pX, pY, pW, pH);
          else {
            ctx.fillStyle = itemSpineColor(activeItem);
            ctx.fillRect(pX, pY, pW, pH);
          }
        } else {
          ctx.fillStyle = itemSpineColor(activeItem);
          ctx.fillRect(pX, pY, pW, pH);
        }
        ctx.textAlign = 'center';
        ctx.fillStyle = theme.textColor;
        ctx.font = '800 50px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        let y = drawWrappedText(ctx, activeItem.title, W / 2, pY + pH + 84, W - 180, 60, 2);
        ctx.fillStyle = theme.mutedColor;
        ctx.font = '600 26px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        ctx.fillText(
          [activeItem.author, activeItem.releaseYear, itemSizeBadge(activeItem)].filter(Boolean).join(' · '),
          W / 2,
          y + 12
        );
        y += 66;
        if (showRating && activeItem.rating) {
          ctx.fillStyle = '#F59E0B';
          ctx.font = '700 48px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
          ctx.fillText(`${formatHalfStarsText(activeItem.rating)}  ${activeItem.rating.toFixed(1)}`, W / 2, y + 18);
          y += 72;
        }
        if (showQuote && activeQuote) {
          ctx.fillStyle = theme.mutedColor;
          ctx.font = 'italic 400 28px Georgia, serif';
          y = drawWrappedText(ctx, `“${activeQuote}”`, W / 2, y + 20, W - 200, 40, 2);
        }
        if (showReview && activeItem.review) {
          ctx.fillStyle = theme.textColor;
          ctx.font = '500 28px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
          drawWrappedText(ctx, activeItem.review, W / 2, y + 22, W - 200, 40, 3);
        }
      } else {
        ctx.textAlign = 'center';
        ctx.fillStyle = theme.textColor;
        ctx.font = '800 54px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        ctx.fillText(
          format === 'shelfie' ? 'Books & Movies' : format === 'top4' ? 'My Top 4' : `${curMonth} Mood`,
          W / 2,
          280
        );
        ctx.font = '600 30px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        ctx.fillStyle = theme.mutedColor;
        const summary =
          format === 'top4'
            ? top4.map((t) => t.title).join(' · ')
            : format === 'shelfie'
            ? `${books.length} Books · ${movies.length} Movies & Series`
            : `${journalEntries.length} private entries logged`;
        drawWrappedText(ctx, summary, W / 2, 400, W - 200, 46, 4);
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = theme.mutedColor;
      ctx.font = '700 26px ui-monospace, monospace';
    ctx.fillText(handle, 96, H - 96);
    if (showDate && format === 'single' && activeItem) {
      ctx.textAlign = 'right';
      ctx.fillText(dateRangeLabel(activeItem), W - 96, H - 96);
    }
    return canvas;
  };

  const renderPosterFile = async (): Promise<File | null> => {
    try {
      const canvas = await buildPosterCanvas();
      if (!canvas) return null;
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) return null;
      return new File([blob], `orbit-media-${format}-${themeId}.png`, { type: 'image/png' });
    } catch {
      return null;
    }
  };

  const handleDownloadPng = async () => {
    setDownloading(true);
    try {
      const canvas = await buildPosterCanvas();
      if (!canvas) return;
      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `orbit-media-${format}-${themeId}.png`;
      a.click();
      onNotify(`Downloaded 1080px ${theme.name} PNG!`);
    } catch {
      await navigator.clipboard?.writeText(buildCaption());
      onNotify('Copied text caption (cover CORS blocked PNG).');
    } finally {
      setDownloading(false);
    }
  };

  const ratioSizeClass =
    ratio === '45' ? 'w-[306px] min-h-[382px]' : ratio === '11' ? 'w-[306px] min-h-[306px]' : 'w-[292px] min-h-[456px]';

  const moodColor = (m: JournalEntry['mood'] | null) =>
    m === 'great'
      ? 'bg-emerald-500'
      : m === 'calm'
      ? 'bg-sky-500'
      : m === 'okay'
      ? 'bg-indigo-500'
      : m === 'stressed'
      ? 'bg-amber-500'
      : m === 'low'
      ? 'bg-slate-500'
      : 'bg-white/15';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[356px_minmax(0,1fr)] gap-4 items-start">
      <div className="p-4 rounded-2xl bg-orbit-card border border-white/10 space-y-3.5">
        {/* Card Format */}
        <div className="space-y-1.5">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
            Card Format
          </div>
          <div className="hidden sm:grid grid-cols-4 gap-1 p-1 rounded-xl bg-orbit-bg border border-white/10">
            {(
              [
                ['single', 'Review'],
                ['shelfie', 'Shelfie'],
                ['top4', 'Top 4'],
                ['journal', 'Mood'],
              ] as const
            ).map(([k, l]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFormat(k)}
                className={`py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                  format === k ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
          <div className="sm:hidden grid grid-cols-2 gap-2">
            <select
              aria-label="Share format"
              value={format}
              onChange={(e) => setFormat(e.target.value as ShareFormat)}
              className="media-select px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-bold text-white"
            >
              <option value="single">Format: Review Card</option>
              <option value="shelfie">Format: Shelfie</option>
              <option value="top4">Format: Top 4</option>
              <option value="journal">Format: Mood Recap</option>
            </select>
            <select
              aria-label="Share aspect ratio"
              value={ratio}
              onChange={(e) => setRatio(e.target.value as ShareRatio)}
              className="media-select px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-bold text-white"
            >
              <option value="916">Size: 9:16</option>
              <option value="45">Size: 4:5</option>
              <option value="11">Size: 1:1</option>
            </select>
          </div>
        </div>

        {/* Smart Searchable Title Picker */}
        {format === 'single' && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              <span>Pick Title (Smart Filter)</span>
              <span className="font-mono-num text-emerald-300">{pickerItems.length}</span>
            </div>
            <div className="p-2 rounded-xl bg-orbit-bg border border-white/10 space-y-2">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title or author..."
                className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white"
              />
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    ['all', 'All'],
                    ['book', 'Books'],
                    ['movie', 'Movies'],
                    ['top', '4.5★+'],
                    ['recent', 'This Month'],
                  ] as const
                ).map(([k, l]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setChip(k)}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border cursor-pointer ${
                      chip === k
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-orbit-card border-white/10 text-slate-400'
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>
              <div className="max-h-40 overflow-y-auto space-y-1">
                {pickerItems.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedId(p.id)}
                    className={`w-full flex items-center gap-2 p-1.5 rounded-lg text-left border cursor-pointer ${
                      activeItem?.id === p.id
                        ? 'bg-emerald-500/15 border-emerald-500/40'
                        : 'border-transparent hover:bg-orbit-card'
                    }`}
                  >
                    {p.posterUrl ? (
                      <img loading="lazy" decoding="async" src={p.posterUrl} alt="" className="w-7 h-10 rounded object-cover shrink-0" />
                    ) : (
                      <div
                        style={{ backgroundColor: itemSpineColor(p) }}
                        className="w-7 h-10 rounded shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white truncate">{p.title}</div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {isBookItem(p) ? 'Book' : 'Screen'} · {p.author || p.platform}
                      </div>
                    </div>
                    <span className="text-[10.5px] font-mono-num font-bold text-amber-300">
                      {p.rating ? `${p.rating.toFixed(1)}★` : '—'}
                    </span>
                  </button>
                ))}
                {pickerItems.length === 0 && (
                  <div className="text-[11px] text-slate-500 text-center py-4">No matching titles.</div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 5 Circular Color Theme Swatches */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
            <span>Theme</span>
            <span className="normal-case tracking-normal text-white">{theme.name}</span>
          </div>
          <div className="flex items-center gap-2.5">
            {SHARE_THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                title={t.name}
                aria-label={`Select ${t.name} theme`}
                style={{ background: t.dot }}
                onClick={() => setThemeId(t.id)}
                className={`w-7 h-7 rounded-full border-2 transition cursor-pointer ${
                  themeId === t.id ? 'border-emerald-400 ring-2 ring-emerald-500/35 scale-110' : 'border-white/20'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Aspect Ratio (Desktop) */}
        <div className="hidden sm:block space-y-1.5">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
            Aspect Ratio
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ['916', '9:16 Story'],
                ['45', '4:5 Feed'],
                ['11', '1:1 Sq'],
              ] as const
            ).map(([k, l]) => (
              <button
                key={k}
                type="button"
                onClick={() => setRatio(k)}
                className={`py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
                  ratio === k
                    ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-300'
                    : 'bg-orbit-bg border-white/10 text-slate-400'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        {format === 'single' && (
          <div className="space-y-1.5">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              Include on Card
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  [showRating, () => setShowRating((v) => !v), 'Rating'],
                  [showReview, () => setShowReview((v) => !v), 'Review'],
                  [showQuote, () => setShowQuote((v) => !v), 'Quote'],
                  [showDate, () => setShowDate((v) => !v), 'Date'],
                ] as const
              ).map(([on, toggle, label]) => (
                <button
                  key={label}
                  type="button"
                  onClick={toggle}
                  className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold border inline-flex items-center gap-1 cursor-pointer ${
                    on
                      ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-300'
                      : 'bg-orbit-bg border-white/10 text-slate-400'
                  }`}
                >
                  {on && <Check className="w-3 h-3 shrink-0" />}
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}

        <input
          type="text"
          value={creatorHandle}
          onChange={(e) => onSaveHandle(e.target.value)}
          placeholder="@yourhandle"
          className="w-full px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
        />

        <button
          type="button"
          disabled={downloading}
          onClick={() => void handleDownloadPng()}
          className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          {downloading ? 'Rendering...' : 'Download 1080px PNG'}
        </button>

        <SocialShareBar
          title={activeItem ? `${activeItem.title} — Orbit Hub` : 'My Orbit Hub Shelfie'}
          text={buildCaption()}
          url={shelfShareUrl}
          hashtags={['orbithub', format === 'single' && activeItem && isBookItem(activeItem) ? 'books' : 'movies']}
          getFile={renderPosterFile}
          onNotify={onNotify}
        />
      </div>

      {/* Live Export Poster Preview */}
      <div className="p-5 rounded-2xl bg-orbit-card border border-white/10 flex items-center justify-center min-h-[460px]">
        <div
          className={`${ratioSizeClass} rounded-2xl p-5 flex flex-col justify-between shadow-2xl border ${theme.cardClass}`}
          style={{
            background: `linear-gradient(155deg, ${theme.bgStops[0]}, ${theme.bgStops[1]} 58%, ${theme.bgStops[2]})`,
            color: theme.textColor,
          }}
        >
          <div className="flex justify-between text-[9px] font-extrabold tracking-[0.12em] opacity-75">
            <span>
              {format === 'single' && activeItem
                ? isBookItem(activeItem)
                  ? 'BOOK REVIEW'
                  : 'MOVIE REVIEW'
                : format === 'shelfie'
                ? 'SHELFIE'
                : format === 'top4'
                ? 'TOP 4'
                : 'MOOD RECAP'}
            </span>
            <span>ORBIT HUB</span>
          </div>

          {format === 'single' && activeItem ? (
            <div className="text-center space-y-2 my-3">
              {activeItem.posterUrl ? (
                <img loading="lazy" decoding="async"
                  src={activeItem.posterUrl}
                  alt={activeItem.title}
                  className="w-28 h-42 object-cover rounded-lg mx-auto shadow-xl"
                />
              ) : (
                <div
                  style={{ backgroundColor: itemSpineColor(activeItem) }}
                  className="media-cover-ink w-28 h-42 rounded-lg mx-auto shadow-xl p-3 flex flex-col justify-between text-left text-white font-extrabold text-xs"
                >
                  <span className="text-[8px] uppercase opacity-75">{activeItem.format || activeItem.kind}</span>
                  <span className="leading-tight line-clamp-4">{activeItem.title}</span>
                </div>
              )}
              <div className="text-[15px] font-black leading-tight">{activeItem.title}</div>
              <div className="text-[10.5px] opacity-75">
                {[activeItem.author, activeItem.releaseYear, itemSizeBadge(activeItem)]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
              {showRating && activeItem.rating ? (
                <div className="font-mono-num text-xs font-extrabold text-amber-400">
                  {formatHalfStarsText(activeItem.rating)} {activeItem.rating.toFixed(1)}
                </div>
              ) : null}
              {showQuote && activeQuote && (
                <div className="font-serif italic text-[11px] opacity-85">“{activeQuote}”</div>
              )}
              {showReview && activeItem.review && (
                <div className="text-[11px] opacity-90 leading-snug line-clamp-3">{activeItem.review}</div>
              )}
            </div>
          ) : format === 'shelfie' ? (
            <div className="space-y-3 my-4">
              <div className="text-lg font-black">Books &amp; Movies</div>
              <div className="space-y-2">
                <div className="flex items-end justify-center gap-1 min-h-[70px]">
                  {books.map((b) =>
                    b.posterUrl ? (
                      <img loading="lazy" decoding="async" key={b.id} src={b.posterUrl} alt="" className="w-9 h-14 object-cover rounded shadow" />
                    ) : (
                      <div key={b.id} style={{ backgroundColor: itemSpineColor(b) }} className="w-9 h-14 rounded shadow" />
                    )
                  )}
                </div>
                <div className="h-1.5 rounded bg-white/25" />
                <div className="flex items-end justify-center gap-1 min-h-[70px]">
                  {movies.map((m) =>
                    m.posterUrl ? (
                      <img loading="lazy" decoding="async" key={m.id} src={m.posterUrl} alt="" className="w-9 h-14 object-cover rounded shadow" />
                    ) : (
                      <div key={m.id} style={{ backgroundColor: itemSpineColor(m) }} className="w-9 h-14 rounded shadow" />
                    )
                  )}
                </div>
                <div className="h-1.5 rounded bg-white/25" />
              </div>
            </div>
          ) : format === 'top4' ? (
            <div className="grid grid-cols-2 gap-2 my-4">
              {top4.map((t) =>
                t.posterUrl ? (
                  <img loading="lazy" decoding="async" key={t.id} src={t.posterUrl} alt="" className="w-full h-32 object-cover rounded-lg" />
                ) : (
                  <div
                    key={t.id}
                    style={{ backgroundColor: itemSpineColor(t) }}
                    className="w-full h-32 rounded-lg p-2 flex items-end text-white text-xs font-bold"
                  >
                    {t.title}
                  </div>
                )
              )}
            </div>
          ) : (
            <div className="space-y-3 my-4">
              <div className="text-sm font-black">{curMonth} Mood Pixels</div>
              <div className="grid grid-cols-6 gap-1.5">
                {monthPixels.map((m, i) => (
                  <div key={i} className={`aspect-square rounded ${moodColor(m)}`} />
                ))}
              </div>
              <div className="text-[10px] opacity-75 inline-flex items-center gap-1">
                <Lock className="w-3 h-3 shrink-0" /> Private text hidden
              </div>
            </div>
          )}

          <div className="flex justify-between items-center text-[10px] opacity-75 font-mono-num">
            <strong>{handle}</strong>
            <span>{showDate && format === 'single' && activeItem ? dateRangeLabel(activeItem) : ''}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
