import React, { useState } from 'react';
import { MessageSquareText, Plus, Quote, X } from 'lucide-react';
import type { WatchlistItem } from '../../types';

export function getItemQuotes(item: WatchlistItem): string[] {
  if (Array.isArray(item.quotes) && item.quotes.length > 0) {
    return item.quotes.filter((q) => Boolean(q && q.trim()));
  }
  return item.quote && item.quote.trim() ? [item.quote.trim()] : [];
}

interface MediaQuotesReviewProps {
  item: WatchlistItem;
  compact?: boolean;
  onUpdateItem: (id: string, patch: (curr: WatchlistItem) => WatchlistItem) => void;
  onNotify: (msg: string) => void;
}

export const MediaQuotesReview: React.FC<MediaQuotesReviewProps> = ({
  item,
  compact = false,
  onUpdateItem,
  onNotify,
}) => {
  const [newQuote, setNewQuote] = useState('');
  const [addingQuote, setAddingQuote] = useState(false);
  const [reviewDraft, setReviewDraft] = useState<string | null>(null);

  const quotes = getItemQuotes(item);

  const persistQuotes = (nextQuotes: string[]) => {
    const cleaned = nextQuotes.map((q) => q.trim()).filter(Boolean);
    onUpdateItem(item.id, (curr) => ({
      ...curr,
      quotes: cleaned.length > 0 ? cleaned : undefined,
      quote: cleaned[0] || undefined,
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleAddQuote = () => {
    const val = newQuote.trim();
    if (!val) return;
    persistQuotes([...quotes, val]);
    setNewQuote('');
    setAddingQuote(false);
    onNotify('Quote saved!');
  };

  const handleRemoveQuote = (idx: number) => {
    persistQuotes(quotes.filter((_, i) => i !== idx));
    onNotify('Quote removed.');
  };

  const handleSaveReview = (val: string) => {
    const trimmed = val.trim();
    setReviewDraft(null);
    if (trimmed !== (item.review || '')) {
      onUpdateItem(item.id, (curr) => ({
        ...curr,
        review: trimmed || undefined,
        updatedAt: new Date().toISOString(),
      }));
      onNotify('Review saved!');
    }
  };

  return (
    <div className="space-y-2.5">
      {/* Separate Section 1: Quotes (What I liked) */}
      <div className="p-2.5 rounded-xl bg-orbit-bg border border-white/8 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
            <Quote className="w-3 h-3" />
            Quotes · What I Liked
            <span className="font-mono-num text-slate-400">{quotes.length}</span>
          </span>
          <button
            type="button"
            onClick={() => setAddingQuote((v) => !v)}
            className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg text-[10px] font-semibold border border-white/10 text-slate-300 hover:border-emerald-500/40 cursor-pointer"
          >
            {addingQuote ? 'Cancel' : (
              <>
                <Plus className="w-2.5 h-2.5" /> Add
              </>
            )}
          </button>
        </div>

        {quotes.length > 0 ? (
          <div className="space-y-1.5">
            {(compact ? quotes.slice(0, 2) : quotes).map((q, i) => (
              <div
                key={`${i}_${q.slice(0, 12)}`}
                className="flex items-start justify-between gap-2 border-l-2 border-emerald-500/70 pl-2.5 py-0.5"
              >
                <p className="font-serif italic text-[11.5px] text-slate-200 leading-snug break-words">
                  “{q}”
                </p>
                <button
                  type="button"
                  aria-label="Remove quote"
                  onClick={() => handleRemoveQuote(i)}
                  className="text-slate-500 hover:text-rose-400 shrink-0 cursor-pointer p-0.5"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
            {compact && quotes.length > 2 && (
              <div className="text-[10px] text-slate-500 pl-2.5">
                +{quotes.length - 2} more quote{quotes.length - 2 === 1 ? '' : 's'}
              </div>
            )}
          </div>
        ) : !addingQuote ? (
          <p className="text-[10.5px] text-slate-500">
            Save favourite lines or moments you liked.
          </p>
        ) : null}

        {addingQuote && (
          <div className="flex gap-1.5 pt-1">
            <input
              type="text"
              value={newQuote}
              onChange={(e) => setNewQuote(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddQuote();
                }
              }}
              placeholder="Paste or type a line you liked..."
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-[11.5px] italic font-serif text-white"
            />
            <button
              type="button"
              onClick={handleAddQuote}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] cursor-pointer shrink-0"
            >
              Save
            </button>
          </div>
        )}
      </div>

      {/* Separate Section 2: My Review */}
      <div className="p-2.5 rounded-xl bg-orbit-bg border border-white/8 space-y-1.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-300 flex items-center gap-1.5">
          <MessageSquareText className="w-3 h-3" />
          My Review
        </span>
        <textarea
          rows={compact ? 2 : 3}
          aria-label={`Review for ${item.title}`}
          value={reviewDraft !== null ? reviewDraft : item.review || ''}
          onChange={(e) => setReviewDraft(e.target.value)}
          onBlur={(e) => handleSaveReview(e.target.value)}
          placeholder="Write your takeaway, rating reasoning, or who should read/watch this..."
          className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-[11.5px] text-white leading-relaxed resize-y"
        />
        {reviewDraft !== null && reviewDraft.trim() !== (item.review || '') && (
          <div className="flex justify-end">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                handleSaveReview(reviewDraft);
              }}
              className="px-2.5 py-1 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-[10.5px] cursor-pointer"
            >
              Save Review
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
