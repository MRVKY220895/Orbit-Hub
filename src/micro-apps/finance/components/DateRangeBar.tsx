import React, { useState } from 'react';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, SlidersHorizontal } from 'lucide-react';
import { formatMonthLabel, getMonthKey } from '../store';
import type { Transaction } from '../types';

export type DatePreset = 'month' | '30d' | '90d' | 'year' | 'all' | 'custom';

export interface DateRangeFilter {
  preset: DatePreset;
  month: string; // YYYY-MM when preset === 'month'
  from: string;  // YYYY-MM-DD when preset === 'custom'
  to: string;    // YYYY-MM-DD when preset === 'custom'
}

function toISODate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function filterTransactionsByDateRange(
  transactions: Transaction[],
  filter: DateRangeFilter
): Transaction[] {
  if (filter.preset === 'all') return transactions;

  if (filter.preset === 'month') {
    return transactions.filter((t) => getMonthKey(t.timestamp) === filter.month);
  }

  // Anchor relative presets to latest transaction date or today (whichever is later)
  const latestTs = transactions.length > 0 ? new Date(transactions[0].timestamp) : new Date();
  const anchor = latestTs.getTime() > Date.now() ? latestTs : new Date();

  if (filter.preset === '30d' || filter.preset === '90d') {
    const days = filter.preset === '30d' ? 30 : 90;
    const start = new Date(anchor.getTime() - days * 86400_000);
    return transactions.filter((t) => new Date(t.timestamp).getTime() >= start.getTime());
  }

  if (filter.preset === 'year') {
    const yr = anchor.getFullYear();
    return transactions.filter((t) => new Date(t.timestamp).getFullYear() === yr);
  }

  if (filter.preset === 'custom') {
    const fromTime = filter.from ? new Date(`${filter.from}T00:00:00`).getTime() : -Infinity;
    const toTime = filter.to ? new Date(`${filter.to}T23:59:59.999`).getTime() : Infinity;
    return transactions.filter((t) => {
      const ts = new Date(t.timestamp).getTime();
      return ts >= fromTime && ts <= toTime;
    });
  }

  return transactions;
}

export function describeDateRange(filter: DateRangeFilter): string {
  switch (filter.preset) {
    case 'all':
      return 'All Time';
    case 'month':
      return formatMonthLabel(filter.month);
    case '30d':
      return 'Last 30 Days';
    case '90d':
      return 'Last 3 Months';
    case 'year':
      return 'This Year';
    case 'custom':
      if (filter.from && filter.to) return `${filter.from} → ${filter.to}`;
      if (filter.from) return `From ${filter.from}`;
      if (filter.to) return `Until ${filter.to}`;
      return 'Custom Range';
  }
}

interface DateRangeBarProps {
  filter: DateRangeFilter;
  availableMonths: string[];
  onChange: (next: DateRangeFilter) => void;
  /** On month-scoped views (Bills & Targets / Account Buckets / Payday Runbook), always show the compact month stepper. */
  monthOnly?: boolean;
}

export const DateRangeBar: React.FC<DateRangeBarProps> = ({ filter, availableMonths, onChange, monthOnly = false }) => {
  const [expanded, setExpanded] = useState(false);
  const effectivePreset: DatePreset = monthOnly ? 'month' : filter.preset;
  const monthOptions = availableMonths.includes(filter.month)
    ? availableMonths
    : [filter.month, ...availableMonths].filter(Boolean);
  const monthIdx = monthOptions.indexOf(filter.month);
  const canPrev = effectivePreset === 'month' && monthIdx >= 0 && monthIdx < monthOptions.length - 1;
  const canNext = effectivePreset === 'month' && monthIdx > 0;

  const presets: Array<{ id: DatePreset; label: string }> = [
    { id: 'month', label: 'Month' },
    { id: '30d', label: '30D' },
    { id: '90d', label: '3M' },
    { id: 'year', label: 'Year' },
    { id: 'all', label: 'All' },
    { id: 'custom', label: 'Custom' },
  ];

  const handlePreset = (preset: DatePreset) => {
    if (preset === 'custom' && !filter.from && !filter.to) {
      const now = new Date();
      const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400_000);
      onChange({ ...filter, preset, from: toISODate(thirtyDaysAgo), to: toISODate(now) });
    } else {
      onChange({ ...filter, preset });
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {/* Compact Collapsed Filter Trigger */}
      {!monthOnly && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] font-semibold transition ${
            expanded
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
              : 'bg-orbit-card border-white/8 text-slate-300 hover:border-white/20'
          }`}
          title="Expand or collapse date range presets"
        >
          <SlidersHorizontal className="w-3 h-3 text-emerald-400" />
          <span>{presets.find((p) => p.id === filter.preset)?.label || 'Month'}</span>
          <ChevronDown className={`w-3 h-3 transition-transform ${expanded ? 'rotate-180' : ''}`} />
        </button>
      )}

      {/* Expanded Preset Pills */}
      {!monthOnly && expanded && (
        <div className="flex items-center gap-0.5 p-0.5 rounded-xl bg-orbit-card border border-white/8">
          {presets.map((p) => {
            const active = filter.preset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  handlePreset(p.id);
                  if (p.id !== 'custom') setExpanded(false);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                  active
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Month Stepper when preset === 'month' or monthOnly */}
      {effectivePreset === 'month' && (
        <div className="flex items-center gap-0.5 bg-orbit-card border border-white/8 rounded-xl p-0.5">
          <button
            type="button"
            disabled={!canPrev}
            onClick={() => canPrev && onChange({ ...filter, preset: 'month', month: monthOptions[monthIdx + 1] })}
            className="p-1 rounded-lg text-slate-400 hover:text-white disabled:opacity-30 transition cursor-pointer disabled:cursor-default"
            title="Previous month"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <select
            aria-label="Active finance month"
            value={filter.month}
            onChange={(e) => onChange({ ...filter, preset: 'month', month: e.target.value })}
            className="bg-transparent text-xs font-semibold text-white px-1.5 py-0.5 focus:outline-none cursor-pointer"
          >
            {monthOptions.map((m) => (
              <option key={m} value={m} className="bg-orbit-card">
                {formatMonthLabel(m)}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={!canNext}
            onClick={() => canNext && onChange({ ...filter, preset: 'month', month: monthOptions[monthIdx - 1] })}
            className="p-1 rounded-lg text-slate-400 hover:text-white disabled:opacity-30 transition cursor-pointer disabled:cursor-default"
            title="Next month"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Custom Date Inputs */}
      {!monthOnly && filter.preset === 'custom' && (
        <div className="flex items-center gap-1.5 bg-orbit-card border border-white/8 rounded-xl px-2.5 py-1">
          <Calendar className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <input
            type="date"
            value={filter.from}
            onChange={(e) => onChange({ ...filter, from: e.target.value })}
            className="bg-transparent text-[11px] font-mono-num text-white focus:outline-none"
          />
          <span className="text-slate-500 text-xs">→</span>
          <input
            type="date"
            value={filter.to}
            onChange={(e) => onChange({ ...filter, to: e.target.value })}
            className="bg-transparent text-[11px] font-mono-num text-white focus:outline-none"
          />
        </div>
      )}
    </div>
  );
};
