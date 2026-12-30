import React, { useState } from 'react';
import { X, Download, Copy, Check, Film, Star } from 'lucide-react';
import { buildOrbitDeepLink } from '../../../core/socialShare';
import { SocialShareBar } from '../../../shell/SocialShareBar';
import type { WatchlistItem } from '../types';

interface MovieShareCardModalProps {
  item: WatchlistItem | null;
  reviewerName?: string;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

function formatStarLine(rating: number): string {
  const full = Math.floor(rating);
  const half = rating - full >= 0.5 ? 1 : 0;
  return '★'.repeat(full) + (half ? '½' : '') + '☆'.repeat(Math.max(0, 5 - full - half));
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
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      lines++;
      if (lines >= maxLines) {
        ctx.fillText(`${line.slice(0, -1)}…`, x, currY);
        return currY + lineHeight;
      }
      ctx.fillText(line, x, currY);
      line = words[i];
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

export const MovieShareCardModal: React.FC<MovieShareCardModalProps> = ({
  item,
  reviewerName = 'Orbit Member',
  onClose,
  onNotify,
}) => {
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [themeTone, setThemeTone] = useState<'obsidian' | 'emerald' | 'crimson'>('obsidian');

  if (!item) return null;

  const rating = item.rating || 0;
  const starStr = rating > 0 ? formatStarLine(rating) : 'Unrated';

  const cinemaUrl = buildOrbitDeepLink({ ref: 'cinema', app: 'tasks' });
  const buildReviewText = () =>
    [
      `🎬 ${item.title}${item.releaseYear ? ` (${item.releaseYear})` : ''}`,
      `${item.kind.toUpperCase()} · ${item.platform}${rating > 0 ? ` · ${starStr} (${rating.toFixed(1)}/5)` : ''}`,
      item.review ? `“${item.review}”` : item.overview ? item.overview.slice(0, 140) : '',
      `— Reviewed by ${reviewerName} on Orbit Hub`,
      cinemaUrl,
    ]
      .filter(Boolean)
      .join('\n');

  const handleCopyText = () => {
    navigator.clipboard?.writeText(buildReviewText());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    onNotify('Copied cinema review card text!');
  };

  const handleDownloadPng = async () => {
    setDownloading(true);
    try {
      const W = 1080;
      const H = 1350;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Base background gradient
      const bgGrad = ctx.createLinearGradient(0, 0, W, H);
      if (themeTone === 'emerald') {
        bgGrad.addColorStop(0, '#071A17');
        bgGrad.addColorStop(0.55, '#0B1218');
        bgGrad.addColorStop(1, '#05080D');
      } else if (themeTone === 'crimson') {
        bgGrad.addColorStop(0, '#200B14');
        bgGrad.addColorStop(0.55, '#120D16');
        bgGrad.addColorStop(1, '#08090E');
      } else {
        bgGrad.addColorStop(0, '#141824');
        bgGrad.addColorStop(0.5, '#0B0D12');
        bgGrad.addColorStop(1, '#06070A');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // Atmospheric backdrop header
      if (item.backdropUrl) {
        const bd = await loadCorsImage(item.backdropUrl);
        if (bd) {
          ctx.save();
          ctx.globalAlpha = 0.34;
          const scale = Math.max(W / bd.width, 620 / bd.height);
          const dw = bd.width * scale;
          const dh = bd.height * scale;
          ctx.drawImage(bd, (W - dw) / 2, 0, dw, dh);
          ctx.restore();

          const fade = ctx.createLinearGradient(0, 120, 0, 640);
          fade.addColorStop(0, 'rgba(11,13,18,0)');
          fade.addColorStop(1, '#0B0D12');
          ctx.fillStyle = fade;
          ctx.fillRect(0, 120, W, 540);
        }
      }

      // Outer cinema frame border
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 3;
      ctx.strokeRect(44, 44, W - 88, H - 88);

      // Poster (centered upper-middle)
      const posterW = 360;
      const posterH = 540;
      const posterX = (W - posterW) / 2;
      const posterY = 120;

      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = 45;
      ctx.shadowOffsetY = 20;
      ctx.fillStyle = '#181C27';
      ctx.fillRect(posterX, posterY, posterW, posterH);
      ctx.restore();

      if (item.posterUrl) {
        const poster = await loadCorsImage(item.posterUrl);
        if (poster) {
          ctx.drawImage(poster, posterX, posterY, posterW, posterH);
        }
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(posterX, posterY, posterW, posterH);

      // Title
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 50px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      const afterTitleY = drawWrappedText(ctx, item.title, W / 2, 740, W - 160, 60, 2);

      // Meta pill line
      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 26px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      const metaParts = [
        item.releaseYear,
        item.kind.toUpperCase(),
        item.platform,
        item.tmdbRating ? `TMDB ★ ${item.tmdbRating}` : '',
      ].filter(Boolean);
      ctx.fillText(metaParts.join('  ·  '), W / 2, afterTitleY + 18);

      // Gold Personal Star Rating
      ctx.fillStyle = '#FBBF24';
      ctx.font = '700 58px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillText(starStr, W / 2, afterTitleY + 102);

      if (rating > 0) {
        ctx.fillStyle = '#34D399';
        ctx.font = '700 26px ui-monospace, SFMono-Regular, monospace';
        ctx.fillText(`${rating.toFixed(1)} / 5.0`, W / 2, afterTitleY + 144);
      }

      // Personal Review Quote
      const quoteText = item.review
        ? `“${item.review}”`
        : item.overview
        ? item.overview
        : 'Logged in my personal cinema diary.';
      ctx.fillStyle = '#E2E8F0';
      ctx.font = 'italic 400 30px Georgia, serif';
      drawWrappedText(ctx, quoteText, W / 2, afterTitleY + 215, W - 200, 44, 4);

      // Footer Attribution
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.moveTo(120, H - 140);
      ctx.lineTo(W - 120, H - 140);
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 24px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillText(`Reviewed by ${reviewerName}`, 120, H - 88);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#34D399';
      ctx.font = '800 24px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillText('ORBIT HUB CINEMA', W - 120, H - 88);

      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `${item.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-review-card.png`;
      a.click();
      onNotify('Downloaded PNG Cinema Share Card!');
    } catch {
      onNotify('Could not render PNG — copied text summary instead.');
      handleCopyText();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4 orbit-sheet-fade">
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-orbit-card border border-white/15 shadow-2xl overflow-hidden pb-safe orbit-enter-soft">
        <div className="sm:hidden flex justify-center pt-2 pb-1">
          <div className="w-9 h-1 rounded-full bg-white/20" aria-hidden="true" />
        </div>
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
          <div className="text-xs font-extrabold text-white flex items-center gap-2">
            <Film className="w-4 h-4 text-emerald-400" />
            Cinema Share Card
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share card"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Live Poster Card Preview (Always crisp dark cinema card) */}
          <div
            className={`dark-surface relative rounded-2xl overflow-hidden border border-white/15 p-5 text-center shadow-2xl ${
              themeTone === 'emerald'
                ? 'bg-gradient-to-b from-[#08221D] via-[#0B1218] to-[#05080D]'
                : themeTone === 'crimson'
                ? 'bg-gradient-to-b from-[#290E1B] via-[#130D16] to-[#08090E]'
                : 'bg-gradient-to-b from-[#171C2A] via-orbit-bg to-[#06070A]'
            }`}
          >
            {item.backdropUrl && (
              <div
                className="absolute inset-x-0 top-0 h-40 bg-cover bg-center opacity-30 pointer-events-none"
                style={{ backgroundImage: `url(${item.backdropUrl})` }}
              />
            )}
            <div className="relative z-10 flex flex-col items-center">
              {item.posterUrl ? (
                <img loading="lazy" decoding="async"
                  src={item.posterUrl}
                  alt={item.title}
                  className="w-28 h-42 rounded-xl object-cover shadow-2xl border border-white/20"
                />
              ) : (
                <div className="w-28 h-42 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center">
                  <Film className="w-8 h-8 text-slate-300" />
                </div>
              )}

              <h3 className="text-base font-extrabold text-white mt-3.5 leading-tight">{item.title}</h3>
              <div className="text-[11px] text-slate-300 mt-1">
                {[item.releaseYear, item.kind.toUpperCase(), item.platform].filter(Boolean).join(' · ')}
              </div>

              <div className="flex items-center justify-center gap-1.5 mt-2.5 text-amber-300 font-bold text-lg">
                <span>{starStr}</span>
                {rating > 0 && (
                  <span className="text-xs font-mono-num text-emerald-300">({rating.toFixed(1)})</span>
                )}
              </div>

              {(item.review || item.overview) && (
                <p className="text-xs italic text-slate-200 mt-2.5 line-clamp-3 max-w-xs">
                  {item.review ? `“${item.review}”` : item.overview}
                </p>
              )}

              <div className="w-full mt-4 pt-2.5 border-t border-white/10 flex items-center justify-between text-[10px]">
                <span className="text-slate-400">Reviewed by {reviewerName}</span>
                <span className="font-extrabold tracking-wider text-emerald-300 flex items-center gap-1">
                  <Star className="w-3 h-3 fill-current" /> ORBIT CINEMA
                </span>
              </div>
            </div>
          </div>

          {/* Card Backdrop Tone Selector */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400 font-semibold">Card Tone</span>
            <div className="flex items-center gap-1.5">
              {(
                [
                  ['obsidian', 'Obsidian'],
                  ['emerald', 'Emerald'],
                  ['crimson', 'Noir'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setThemeTone(id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                    themeTone === id
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-white/5 text-slate-400'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={downloading}
              onClick={handleDownloadPng}
              className="py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              {downloading ? 'Rendering...' : 'Download PNG'}
            </button>
            <button
              type="button"
              onClick={handleCopyText}
              className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copied!' : 'Copy Review'}
            </button>
          </div>

          <SocialShareBar
            title={`${item.title} — Orbit Hub Review`}
            text={buildReviewText()}
            url={cinemaUrl}
            hashtags={['orbithub', 'movies', 'review']}
            onNotify={onNotify}
          />
        </div>
      </div>
    </div>
  );
};
