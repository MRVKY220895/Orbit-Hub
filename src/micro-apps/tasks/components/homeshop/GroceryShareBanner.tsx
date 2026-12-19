import React from 'react';
import { ExternalLink, Radio, Share2, Trash2, X } from 'lucide-react';

interface GroceryShareBannerProps {
  url: string;
  mode: 'cloud' | 'offline' | null;
  isLiveActive: boolean;
  onCopy: () => void;
  onStop: () => void;
  onDismiss: () => void;
}

export const GroceryShareBanner: React.FC<GroceryShareBannerProps> = ({
  url,
  mode,
  isLiveActive,
  onCopy,
  onStop,
  onDismiss,
}) => (
  <div className="px-3.5 py-2.5 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex flex-wrap items-center gap-2 text-xs">
    {mode === 'cloud' ? (
      <span className="inline-flex items-center gap-1.5 font-bold text-emerald-300 shrink-0">
        <Radio className="w-3.5 h-3.5 animate-pulse" />
        Live Link
      </span>
    ) : (
      <span className="inline-flex items-center gap-1.5 font-semibold text-cyan-200 shrink-0">
        <Share2 className="w-3.5 h-3.5 text-cyan-300" />
        Offline Link
      </span>
    )}
    <input
      readOnly
      value={url}
      onFocus={(e) => e.currentTarget.select()}
      aria-label="Shareable shopping checklist link"
      className="flex-1 min-w-[180px] px-2.5 py-1 rounded-lg bg-orbit-bg border border-white/10 text-[11px] font-mono text-slate-200"
    />
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="px-3 py-1 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-[11px] inline-flex items-center gap-1"
    >
      <ExternalLink className="w-3 h-3" /> Open
    </a>
    <button
      type="button"
      onClick={onCopy}
      className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-slate-100 font-semibold text-[11px] cursor-pointer"
    >
      Copy
    </button>
    {isLiveActive ? (
      <button
        type="button"
        onClick={onStop}
        title="Delete live link from cloud and stop syncing"
        className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer"
      >
        <Trash2 className="w-3 h-3" /> Stop
      </button>
    ) : (
      <button
        type="button"
        onClick={onDismiss}
        className="p-1 text-slate-400 hover:text-white cursor-pointer"
        aria-label="Dismiss link"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    )}
  </div>
);
