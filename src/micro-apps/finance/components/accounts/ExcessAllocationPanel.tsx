import React, { useState } from 'react';
import { CheckCircle2, Layers, ShieldCheck, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { getCurrencySymbol } from '../../../../core/currency';
import {
  buildEvenSplitAllocation,
  type AccountAllocationSummary,
  type AllocationBucketSnapshot,
} from '../../bucketAllocation';
import { formatINR } from '../../store';
import type { AccountMeta } from '../../types';

interface ExcessAllocationPanelProps {
  accountName: string;
  accountBalance: number;
  unallocatedPolicy?: AccountMeta['unallocatedPolicy'];
  unallocatedNote?: string;
  buckets: AllocationBucketSnapshot[];
  summary: AccountAllocationSummary;
  onApplyAllocations: (allocations: Record<string, number>) => void;
  onCoverOverdrawnPriorPool: (deficits: Array<{ id: string; deficit: number }>) => void;
  onUpdatePolicy?: (policy: 'auto' | 'keep_unallocated', note?: string) => void;
}

/**
 * Reconciles Balance vs Accumulated Bucket Reserves inside any Bank/Wallet account:
 * 1) Cover overdrawn buckets from missing prior savings (clears false OVER without double-deducting today's cash)
 * 2) Manually allocate real excess unallocated cash into buckets' saved pools (or split evenly)
 * 3) Intentionally mark excess cash as an "Unallocated Fund" buffer with an optional note
 */
export const ExcessAllocationPanel: React.FC<ExcessAllocationPanelProps> = ({
  accountName,
  accountBalance,
  unallocatedPolicy,
  unallocatedNote,
  buckets,
  summary,
  onApplyAllocations,
  onCoverOverdrawnPriorPool,
  onUpdatePolicy,
}) => {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [bufferNote, setBufferNote] = useState(unallocatedNote || '');

  if (!buckets.length) return null;
  const hasExcess = summary.excessUnallocated > 0.005;
  const hasOverdrawn = summary.overdrawnBuckets.length > 0;
  const isMarkedUnallocated = unallocatedPolicy === 'keep_unallocated';

  if (!hasExcess && !hasOverdrawn && !isMarkedUnallocated) {
    return (
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/8 border border-emerald-500/20 text-[10.5px] text-emerald-300">
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <CheckCircle2 className="w-3.5 h-3.5" />
          Fully Allocated · Balance {formatINR(accountBalance)} matches buckets
        </span>
      </div>
    );
  }

  const totalDraft = Object.values(draft).reduce((s, v) => s + Math.max(0, parseFloat(v) || 0), 0);
  const remainingAfter = Math.round((summary.excessUnallocated - totalDraft) * 100) / 100;

  const handleEvenSplit = () => {
    const split = buildEvenSplitAllocation(
      summary.excessUnallocated,
      buckets.map((b) => b.id)
    );
    const next: Record<string, string> = {};
    for (const [id, amt] of Object.entries(split)) next[id] = amt > 0 ? String(amt) : '';
    setDraft(next);
  };

  const handleApply = () => {
    const clean: Record<string, number> = {};
    for (const [id, raw] of Object.entries(draft)) {
      const val = Math.round((parseFloat(raw) || 0) * 100) / 100;
      if (val > 0) clean[id] = val;
    }
    if (Object.keys(clean).length === 0) return;
    onApplyAllocations(clean);
    setDraft({});
    setOpen(false);
  };

  return (
    <div className="space-y-2 pt-2 border-t border-white/6">
      {/* Compact Status & Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {hasExcess && isMarkedUnallocated ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 font-semibold">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              Unallocated Fund: {formatINR(summary.excessUnallocated)}
              {unallocatedNote ? ` · ${unallocatedNote}` : ''}
            </span>
          ) : hasExcess ? (
            <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
              <Layers className="w-3.5 h-3.5 shrink-0" />
              Excess {formatINR(summary.excessUnallocated)} not in buckets yet
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {hasOverdrawn && (
            <button
              type="button"
              onClick={() => onCoverOverdrawnPriorPool(summary.overdrawnBuckets)}
              title="Adds missing prior savings to overdrawn buckets so they stop showing red OVER (does not spend today's bank balance)."
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-cyan-300 text-[10.5px] font-bold transition cursor-pointer"
            >
              <Sparkles className="w-3 h-3" /> Cover Prior ({formatINR(summary.overdrawnTotal, true)})
            </button>
          )}
          {hasExcess && (
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[10.5px] font-bold transition cursor-pointer ${
                open
                  ? 'bg-indigo-500/25 border-indigo-400/50 text-indigo-200'
                  : 'bg-white/5 hover:bg-indigo-500/15 border-white/10 text-slate-200 hover:text-indigo-200'
              }`}
            >
              <SlidersHorizontal className="w-3 h-3" /> {open ? 'Close' : 'Allocate / Mark'}
            </button>
          )}
        </div>
      </div>

      {/* Expandable Inline Excess Allocator */}
      {open && hasExcess && (
        <div
          aria-label={`Allocate excess funds for ${accountName}`}
          className="p-3 rounded-xl bg-orbit-card border border-indigo-500/30 space-y-2.5 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-bold text-white block">
                Assign Excess {formatINR(summary.excessUnallocated)} in {accountName}
              </span>
              <span className="text-[10px] text-slate-400">
                Adds directly to each bucket&apos;s accumulated pool (keeps monthly payday amounts untouched).
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleEvenSplit}
                className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[10.5px] text-slate-200 cursor-pointer"
              >
                Split Evenly
              </button>
              <button
                type="button"
                onClick={() => setDraft({})}
                className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[10.5px] text-slate-400 cursor-pointer"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
                aria-label="Close allocator"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
            {buckets.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/6"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-white truncate block">{b.label}</span>
                  <span className="text-[10px] font-mono-num text-slate-400">
                    Current {b.remaining >= 0 ? formatINR(b.remaining, true) : `-${formatINR(Math.abs(b.remaining), true)}`}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-[11px] text-slate-500">+{getCurrencySymbol()}</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0"
                    aria-label={`Allocate to ${b.label}`}
                    value={draft[b.id] || ''}
                    onChange={(e) => setDraft((prev) => ({ ...prev, [b.id]: e.target.value }))}
                    className="w-24 px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-right font-mono-num text-xs text-white focus:border-indigo-400 focus:outline-none"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/8 text-[11px]">
            <span className={`font-mono-num font-bold ${remainingAfter < -0.01 ? 'text-rose-400' : 'text-emerald-400'}`}>
              Remaining Unallocated: {formatINR(remainingAfter)}
            </span>
            <button
              type="button"
              disabled={totalDraft <= 0 || remainingAfter < -0.01}
              onClick={handleApply}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-xs transition cursor-pointer"
            >
              Apply Allocation
            </button>
          </div>

          {onUpdatePolicy && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/6">
              <input
                type="text"
                placeholder="Optional note (e.g. Airtel reserve buffer)"
                value={bufferNote}
                onChange={(e) => setBufferNote(e.target.value)}
                className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-[11px] text-white focus:outline-none"
              />
              {isMarkedUnallocated ? (
                <button
                  type="button"
                  onClick={() => {
                    onUpdatePolicy('auto', undefined);
                    setOpen(false);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-[11px] font-semibold text-slate-200 cursor-pointer"
                >
                  Unmark Buffer
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onUpdatePolicy('keep_unallocated', bufferNote.trim() || undefined);
                    setOpen(false);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/35 text-[11px] font-bold text-amber-200 cursor-pointer"
                >
                  Mark as Unallocated Fund
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
