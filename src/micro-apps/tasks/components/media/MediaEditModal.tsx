import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { WatchlistItem } from '../../types';
import { isBookItem, SPINE_PALETTE } from './mediaMeta';

interface MediaEditModalProps {
  item: WatchlistItem;
  onClose: () => void;
  onSave: (patch: (curr: WatchlistItem) => WatchlistItem) => void;
}

const BOOK_PLATFORMS: WatchlistItem['platform'][] = ['Physical', 'Kindle', 'Audible', 'Kobo', 'Other'];
const VIDEO_PLATFORMS: WatchlistItem['platform'][] = ['Netflix', 'Prime Video', 'JioHotstar', 'YouTube', 'Apple TV+', 'Theater', 'Other'];
const BOOK_FORMATS: NonNullable<WatchlistItem['format']>[] = ['Paperback', 'Hardcover', 'E-Book', 'Audiobook'];
const VIDEO_FORMATS: NonNullable<WatchlistItem['format']>[] = ['Digital', 'Blu-Ray', '4K UHD', 'DVD', 'Series', 'Anime'];

export const MediaEditModal: React.FC<MediaEditModalProps> = ({ item, onClose, onSave }) => {
  const [title, setTitle] = useState(item.title);
  const [kind, setKind] = useState<WatchlistItem['kind']>(item.kind);
  const [author, setAuthor] = useState(item.author || '');
  const [format, setFormat] = useState<NonNullable<WatchlistItem['format']>>(
    item.format || (item.kind === 'book' ? 'Paperback' : 'Digital')
  );
  const [platform, setPlatform] = useState<WatchlistItem['platform']>(item.platform);
  const [pages, setPages] = useState(item.pages ? String(item.pages) : '');
  const [pagesRead, setPagesRead] = useState(item.pagesRead ? String(item.pagesRead) : '');
  const [hours, setHours] = useState(item.hours ? String(item.hours) : '');
  const [releaseYear, setReleaseYear] = useState(item.releaseYear || '');
  const [language, setLanguage] = useState(item.language || '');
  const [genre, setGenre] = useState(item.genre || '');
  const [isbn, setIsbn] = useState(item.isbn || '');
  const [recommendedBy, setRecommendedBy] = useState(item.recommendedBy || '');
  const [posterUrl, setPosterUrl] = useState(item.posterUrl || '');
  const [link, setLink] = useState(item.link || '');
  const [spineColor, setSpineColor] = useState(item.spineColor || SPINE_PALETTE[0]);

  const book = kind === 'book' || isBookItem({ ...item, kind });
  const platforms = book ? BOOK_PLATFORMS : VIDEO_PLATFORMS;
  const formats = book ? BOOK_FORMATS : VIDEO_FORMATS;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    const parsedPages = Number(pages);
    const parsedRead = Number(pagesRead);
    const parsedHours = Number(hours);

    onSave((curr) => ({
      ...curr,
      title: cleanTitle,
      kind,
      author: author.trim() || undefined,
      format,
      platform,
      pages: book && Number.isFinite(parsedPages) && parsedPages > 0 ? Math.round(parsedPages) : curr.pages,
      pagesRead:
        book && Number.isFinite(parsedRead) && parsedRead >= 0 ? Math.round(parsedRead) : curr.pagesRead,
      hours: !book && Number.isFinite(parsedHours) && parsedHours > 0 ? parsedHours : curr.hours,
      releaseYear: releaseYear.trim() || undefined,
      language: language.trim() || undefined,
      genre: genre.trim() || undefined,
      isbn: isbn.trim() || undefined,
      recommendedBy: recommendedBy.trim() || undefined,
      posterUrl: posterUrl.trim() || undefined,
      link: link.trim() || undefined,
      spineColor,
      updatedAt: new Date().toISOString(),
    }));
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-label={`Edit ${item.title}`}
        className="w-full sm:max-w-lg max-h-[90dvh] overflow-y-auto bg-orbit-card border border-white/12 rounded-t-2xl sm:rounded-2xl p-4 sm:p-5 space-y-3.5 text-xs shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/8">
          <h3 className="text-sm sm:text-base font-bold text-white">
            Edit {book ? 'Book' : 'Movie / Series'} Details
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close edit dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white border border-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="sm:col-span-2 space-y-1">
            <span className="block text-[10.5px] font-semibold text-slate-400">Title</span>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
          </label>

          <label className="space-y-1">
            <span className="block text-[10.5px] font-semibold text-slate-400">
              {book ? 'Author' : 'Director / Creator'}
            </span>
            <input
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder={book ? 'e.g. Kalki Krishnamurthy' : 'e.g. Christopher Nolan'}
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
          </label>

          <label className="space-y-1">
            <span className="block text-[10.5px] font-semibold text-slate-400">Type</span>
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as WatchlistItem['kind'])}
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
            <span className="block text-[10.5px] font-semibold text-slate-400">Format</span>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as NonNullable<WatchlistItem['format']>)}
              className="media-select w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            >
              {formats.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="block text-[10.5px] font-semibold text-slate-400">Platform / Edition</span>
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value as WatchlistItem['platform'])}
              className="media-select w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            >
              {platforms.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>

          {book ? (
            <>
              <label className="space-y-1">
                <span className="block text-[10.5px] font-semibold text-slate-400">Total Pages</span>
                <input
                  type="number"
                  min={1}
                  value={pages}
                  onChange={(e) => setPages(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="block text-[10.5px] font-semibold text-slate-400">Pages Read</span>
                <input
                  type="number"
                  min={0}
                  value={pagesRead}
                  onChange={(e) => setPagesRead(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
                />
              </label>
            </>
          ) : (
            <label className="space-y-1">
              <span className="block text-[10.5px] font-semibold text-slate-400">Total Watch Hours</span>
              <input
                type="number"
                step="0.1"
                min={0.1}
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
              />
            </label>
          )}

          <label className="space-y-1">
            <span className="block text-[10.5px] font-semibold text-slate-400">Release Year</span>
            <input
              value={releaseYear}
              onChange={(e) => setReleaseYear(e.target.value)}
              placeholder="e.g. 2024"
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
            />
          </label>

          <label className="space-y-1">
            <span className="block text-[10.5px] font-semibold text-slate-400">Language</span>
            <input
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              placeholder="e.g. Tamil, English"
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
          </label>

          <label className="space-y-1">
            <span className="block text-[10.5px] font-semibold text-slate-400">Genre</span>
            <input
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              placeholder="e.g. Historical Fiction"
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
          </label>

          {book && (
            <label className="space-y-1">
              <span className="block text-[10.5px] font-semibold text-slate-400">ISBN</span>
              <input
                value={isbn}
                onChange={(e) => setIsbn(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
              />
            </label>
          )}

          <label className="space-y-1">
            <span className="block text-[10.5px] font-semibold text-slate-400">Recommended By</span>
            <input
              value={recommendedBy}
              onChange={(e) => setRecommendedBy(e.target.value)}
              placeholder="Friend or creator"
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
          </label>

          <label className="sm:col-span-2 space-y-1">
            <span className="block text-[10.5px] font-semibold text-slate-400">Cover / Poster URL</span>
            <input
              value={posterUrl}
              onChange={(e) => setPosterUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
          </label>

          <label className="sm:col-span-2 space-y-1">
            <span className="block text-[10.5px] font-semibold text-slate-400">Link (Goodreads / IMDb / Store)</span>
            <input
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://..."
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
          </label>

          <div className="sm:col-span-2 space-y-1.5">
            <span className="block text-[10.5px] font-semibold text-slate-400">Spine Color</span>
            <div className="flex flex-wrap gap-2">
              {SPINE_PALETTE.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Spine color ${hex}`}
                  onClick={() => setSpineColor(hex)}
                  style={{ backgroundColor: hex }}
                  className={`w-6 h-6 rounded-full cursor-pointer transition ${
                    spineColor === hex ? 'ring-2 ring-white ring-offset-2 ring-offset-orbit-card scale-105' : 'opacity-80 hover:opacity-100'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-white/8">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl border border-white/10 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
          >
            Save Changes
          </button>
        </div>
      </form>
    </div>
  );
};
