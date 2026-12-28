import React, { useMemo, useState } from 'react';
import {
  Layers,
  LayoutGrid,
  List,
  PieChart,
  Search,
  X,
} from 'lucide-react';
import { getCurrencySymbol } from '../../../../core/currency';
import { getCategoryIcon } from '../../icons';
import { formatINR, formatMonthLabel, type ComputedAccount } from '../../store';
import type { BudgetEnvelopeItem, CustomIconConfig } from '../../types';

export interface ActiveEnvelopeRow extends BudgetEnvelopeItem {
  allocated: number;
  carryIn: number;
  spent: number;
  remaining: number;
  pct: number;
}

interface BucketUsageSectionProps {
  activeMonth: string;
  allActiveEnvelopes: ActiveEnvelopeRow[];
  accounts: ComputedAccount[];
  customCategoryIcons?: Record<string, CustomIconConfig>;
  envViewMode: 'pie' | 'compact' | 'table';
  envFilter: 'all' | 'daily' | 'tight' | 'unused';
  showAllEnvelopes: boolean;
  onChangeEnvViewMode: (mode: 'pie' | 'compact' | 'table') => void;
  onChangeEnvFilter: (f: 'all' | 'daily' | 'tight' | 'unused') => void;
  onToggleShowAll: () => void;
  onSelectCategoryLedger: (category: string) => void;
  onOpenPayday: () => void;
}

type ExtendedStatusFilter = 'all' | 'over' | 'remaining' | 'unused' | 'daily' | 'tight';
type SortMode = 'pct_desc' | 'remaining_desc' | 'budget_desc' | 'used_desc' | 'name_asc';

export const BucketUsageSection: React.FC<BucketUsageSectionProps> = ({
  activeMonth,
  allActiveEnvelopes,
  accounts,
  customCategoryIcons,
  envViewMode,
  envFilter,
  showAllEnvelopes,
  onChangeEnvViewMode,
  onChangeEnvFilter,
  onToggleShowAll,
  onSelectCategoryLedger,
  onOpenPayday,
}) => {
  const [accountFilter, setAccountFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<ExtendedStatusFilter>(envFilter);
  const [search, setSearch] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('pct_desc');
  const [groupByAccount, setGroupByAccount] = useState(true);

  const liveBalMap = useMemo(
    () => new Map(accounts.map((a) => [a.name, a.balance])),
    [accounts]
  );

  // Per-account Allocated / Used / Remaining rollup across ALL active buckets this month
  const accountSummaries = useMemo(() => {
    const map = new Map<
      string,
      { account: string; count: number; allocated: number; used: number; remaining: number; pct: number; overCount: number }
    >();
    for (const env of allActiveEnvelopes) {
      const budget = env.allocated + env.carryIn;
      const cur = map.get(env.account) || {
        account: env.account,
        count: 0,
        allocated: 0,
        used: 0,
        remaining: 0,
        pct: 0,
        overCount: 0,
      };
      cur.count += 1;
      cur.allocated += budget;
      cur.used += env.spent;
      cur.remaining += budget - env.spent;
      if (env.remaining < 0) cur.overCount += 1;
      map.set(env.account, cur);
    }
    return Array.from(map.values())
      .map((s) => ({
        ...s,
        allocated: Math.round(s.allocated * 100) / 100,
        used: Math.round(s.used * 100) / 100,
        remaining: Math.round(s.remaining * 100) / 100,
        pct: s.allocated > 0 ? Math.round((s.used / s.allocated) * 100) : 0,
      }))
      .sort((a, b) => b.allocated - a.allocated);
  }, [allActiveEnvelopes]);

  const grandTotals = useMemo(() => {
    const allocated = accountSummaries.reduce((s, a) => s + a.allocated, 0);
    const used = accountSummaries.reduce((s, a) => s + a.used, 0);
    const remaining = allocated - used;
    return {
      allocated: Math.round(allocated * 100) / 100,
      used: Math.round(used * 100) / 100,
      remaining: Math.round(remaining * 100) / 100,
      pct: allocated > 0 ? Math.round((used / allocated) * 100) : 0,
    };
  }, [accountSummaries]);

  const overCountAll = useMemo(
    () => allActiveEnvelopes.filter((e) => e.remaining < 0).length,
    [allActiveEnvelopes]
  );

  const filteredEnvs = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = allActiveEnvelopes.filter((e) => {
      if (accountFilter !== 'ALL' && e.account !== accountFilter) return false;
      if (statusFilter === 'over' && e.remaining >= 0) return false;
      if (statusFilter === 'remaining' && e.remaining <= 0) return false;
      if (statusFilter === 'unused' && e.spent !== 0) return false;
      if (statusFilter === 'daily' && e.mode !== 'stay') return false;
      if (statusFilter === 'tight' && e.pct < 75) return false;
      if (q) {
        const hay = `${e.label} ${e.category} ${e.subCategory || ''} ${e.account}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortMode === 'remaining_desc') return b.remaining - a.remaining;
      if (sortMode === 'budget_desc') return b.allocated + b.carryIn - (a.allocated + a.carryIn);
      if (sortMode === 'used_desc') return b.spent - a.spent;
      if (sortMode === 'name_asc') return a.label.localeCompare(b.label);
      return b.pct - a.pct;
    });
  }, [allActiveEnvelopes, accountFilter, statusFilter, search, sortMode]);

  const filteredTotals = useMemo(() => {
    const allocated = filteredEnvs.reduce((s, e) => s + e.allocated + e.carryIn, 0);
    const used = filteredEnvs.reduce((s, e) => s + e.spent, 0);
    const remaining = allocated - used;
    return {
      allocated: Math.round(allocated * 100) / 100,
      used: Math.round(used * 100) / 100,
      remaining: Math.round(remaining * 100) / 100,
      pct: allocated > 0 ? Math.round((used / allocated) * 100) : 0,
    };
  }, [filteredEnvs]);

  const autoExpanded = Boolean(accountFilter !== 'ALL' || search.trim() || statusFilter !== 'all');
  const displayedEnvs = showAllEnvelopes || autoExpanded ? filteredEnvs : filteredEnvs.slice(0, 8);

  const groupedForTable = useMemo(() => {
    const groups: Array<{
      account: string;
      rows: ActiveEnvelopeRow[];
      allocated: number;
      used: number;
      remaining: number;
      pct: number;
    }> = [];
    const map = new Map<string, ActiveEnvelopeRow[]>();
    for (const row of displayedEnvs) {
      const list = map.get(row.account) || [];
      list.push(row);
      map.set(row.account, list);
    }
    for (const [account, rows] of map.entries()) {
      const allocated = rows.reduce((s, r) => s + r.allocated + r.carryIn, 0);
      const used = rows.reduce((s, r) => s + r.spent, 0);
      groups.push({
        account,
        rows,
        allocated: Math.round(allocated * 100) / 100,
        used: Math.round(used * 100) / 100,
        remaining: Math.round((allocated - used) * 100) / 100,
        pct: allocated > 0 ? Math.round((used / allocated) * 100) : 0,
      });
    }
    return groups.sort((a, b) => b.allocated - a.allocated);
  }, [displayedEnvs]);

  const applyStatusFilter = (id: ExtendedStatusFilter) => {
    setStatusFilter(id);
    if (id === 'all' || id === 'daily' || id === 'tight' || id === 'unused') {
      onChangeEnvFilter(id);
    }
  };

  if (allActiveEnvelopes.length === 0) return null;

  const hasFilters = accountFilter !== 'ALL' || statusFilter !== 'all' || Boolean(search.trim());

  return (
    <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-3.5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Layers className="w-4 h-4 text-indigo-400 shrink-0" />
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-white truncate">
              Bucket Usage &amp; Remaining ({formatMonthLabel(activeMonth)})
            </h3>
            <p className="text-[11px] font-mono-num text-slate-400">
              Total Allocated <strong className="text-slate-200">{formatINR(grandTotals.allocated)}</strong>
              {' · '}Used <strong className="text-slate-200">{formatINR(grandTotals.used)}</strong>
              {' · '}
              <strong className={grandTotals.remaining < 0 ? 'text-rose-400' : 'text-emerald-400'}>
                {grandTotals.remaining < 0
                  ? `Over ${formatINR(Math.abs(grandTotals.remaining))}`
                  : `Left ${formatINR(grandTotals.remaining)}`}
              </strong>{' '}
              ({grandTotals.pct}%)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* View Mode Switcher */}
          <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-orbit-bg border border-white/8">
            <button
              type="button"
              onClick={() => onChangeEnvViewMode('pie')}
              title="Pie Ring Cards"
              aria-label="Pie Ring Cards view"
              className={`p-1 rounded-md transition cursor-pointer ${
                envViewMode === 'pie' ? 'bg-emerald-500/20 text-emerald-400' : 'text-slate-400 hover:text-white'
              }`}
            >
              <PieChart className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onChangeEnvViewMode('compact')}
              title="Compact Grid"
              aria-label="Compact Grid view"
              className={`p-1 rounded-md transition cursor-pointer ${
                envViewMode === 'compact' ? 'bg-emerald-500/20 text-emerald-400' : 'text-slate-400 hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onChangeEnvViewMode('table')}
              title="Table View"
              aria-label="Table view"
              className={`p-1 rounded-md transition cursor-pointer ${
                envViewMode === 'table' ? 'bg-emerald-500/20 text-emerald-400' : 'text-slate-400 hover:text-white'
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenPayday}
            className="text-xs font-medium text-emerald-400 hover:text-emerald-300 transition cursor-pointer"
          >
            Manage →
          </button>
        </div>
      </div>

      {/* Per-Account Allocation Rollup Cards (click any account to filter!) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {accountSummaries.map((acc) => {
          const active = accountFilter === acc.account;
          const over = acc.remaining < 0;
          const clamped = Math.min(100, Math.max(0, acc.pct));
          const liveBal = liveBalMap.get(acc.account);
          return (
            <button
              key={acc.account}
              type="button"
              aria-pressed={active}
              onClick={() => setAccountFilter((cur) => (cur === acc.account ? 'ALL' : acc.account))}
              className={`orbit-tap text-left p-2.5 rounded-xl border transition space-y-1.5 cursor-pointer ${
                active
                  ? 'bg-emerald-500/12 border-emerald-500/50 ring-1 ring-emerald-500/25'
                  : 'bg-orbit-bg/85 border-white/8 hover:border-emerald-500/35'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white truncate">{acc.account}</span>
                <span className={`text-[10.5px] font-mono-num font-bold shrink-0 ${over ? 'text-rose-400' : 'text-slate-300'}`}>
                  {acc.pct}%
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1 text-[10.5px] font-mono-num">
                <div>
                  <div className="text-[9.5px] font-sans uppercase text-slate-500">Allocated</div>
                  <div className="text-slate-200 font-semibold truncate">{formatINR(acc.allocated, true)}</div>
                </div>
                <div>
                  <div className="text-[9.5px] font-sans uppercase text-slate-500">Used</div>
                  <div className="text-slate-200 font-semibold truncate">{formatINR(acc.used, true)}</div>
                </div>
                <div className="text-right">
                  <div className="text-[9.5px] font-sans uppercase text-slate-500">Remaining</div>
                  <div className={`font-bold truncate ${over ? 'text-rose-400' : 'text-emerald-400'}`}>
                    {over ? `-${formatINR(Math.abs(acc.remaining), true)}` : formatINR(acc.remaining, true)}
                  </div>
                </div>
              </div>
              <div className="h-1.5 rounded-full bg-slate-500/20 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    over ? 'bg-rose-500' : acc.pct >= 80 ? 'bg-amber-400' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${clamped}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-500">
                <span>
                  {acc.count} bucket{acc.count === 1 ? '' : 's'}
                  {acc.overCount > 0 && <span className="text-rose-400 font-semibold"> · {acc.overCount} over</span>}
                </span>
                {liveBal !== undefined && (
                  <span className="font-mono-num">Bal: {formatINR(liveBal, true)}</span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Filters Row: Search + Account Dropdown + Status Pills + Sort + Group Toggle */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <div className="relative flex-1 min-w-[160px] sm:max-w-[210px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            aria-label="Filter buckets"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search buckets..."
            className="w-full h-8 pl-8 pr-7 rounded-lg bg-orbit-bg border border-white/10 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500/50 focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear bucket search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        <select
          aria-label="Filter buckets by account"
          value={accountFilter}
          onChange={(e) => setAccountFilter(e.target.value)}
          className="h-8 px-2.5 rounded-lg bg-orbit-bg border border-white/10 text-xs text-slate-200 focus:outline-none max-w-[220px]"
        >
          <option value="ALL" className="bg-orbit-card">All Accounts ({allActiveEnvelopes.length})</option>
          {accountSummaries.map((a) => (
            <option key={a.account} value={a.account} className="bg-orbit-card">
              {a.account} ({a.count})
            </option>
          ))}
        </select>

        <select
          aria-label="Sort buckets"
          value={sortMode}
          onChange={(e) => setSortMode(e.target.value as SortMode)}
          className="h-8 px-2 rounded-lg bg-orbit-bg border border-white/10 text-xs text-slate-200 focus:outline-none"
        >
          <option value="pct_desc" className="bg-orbit-card">Sort: % Used</option>
          <option value="remaining_desc" className="bg-orbit-card">Sort: Most Left</option>
          <option value="budget_desc" className="bg-orbit-card">Sort: Highest Budget</option>
          <option value="used_desc" className="bg-orbit-card">Sort: Highest Used</option>
          <option value="name_asc" className="bg-orbit-card">Sort: Name (A–Z)</option>
        </select>

        <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-orbit-bg border border-white/8 overflow-x-auto no-scrollbar max-w-full">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'over', label: overCountAll > 0 ? `Over (${overCountAll})` : 'Over' },
              { id: 'remaining', label: 'Remaining' },
              { id: 'unused', label: `Unused (${getCurrencySymbol()}0)` },
              { id: 'daily', label: 'Daily' },
              { id: 'tight', label: '≥75%' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => applyStatusFilter(f.id)}
              className={`px-2 py-1 rounded-md text-[10.5px] font-semibold whitespace-nowrap transition cursor-pointer ${
                statusFilter === f.id
                  ? f.id === 'over'
                    ? 'bg-rose-500/20 text-rose-300'
                    : 'bg-indigo-500/20 text-indigo-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {envViewMode === 'table' && (
          <button
            type="button"
            aria-pressed={groupByAccount}
            onClick={() => setGroupByAccount((v) => !v)}
            className={`h-8 px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition ${
              groupByAccount
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-orbit-bg border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            Group by Account
          </button>
        )}

        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setAccountFilter('ALL');
              setSearch('');
              applyStatusFilter('all');
            }}
            className="inline-flex items-center gap-1 h-8 px-2 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] text-slate-300 cursor-pointer"
          >
            <X className="w-3 h-3" /> Reset
          </button>
        )}

        {!autoExpanded && filteredEnvs.length > 8 && (
          <button
            type="button"
            onClick={onToggleShowAll}
            className="ml-auto text-[11px] font-semibold px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition cursor-pointer"
          >
            {showAllEnvelopes ? 'Show top 8' : `Show all (${filteredEnvs.length})`}
          </button>
        )}
      </div>

      {/* Content */}
      {displayedEnvs.length === 0 ? (
        <p className="text-xs text-slate-500 py-5 text-center">No buckets match these filters.</p>
      ) : envViewMode === 'pie' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {displayedEnvs.map((env) => {
            const over = env.remaining < 0;
            const clampedPct = Math.min(100, Math.max(0, env.pct));
            const radius = 16;
            const circumference = 2 * Math.PI * radius;
            const dashOffset = circumference - (clampedPct / 100) * circumference;
            const strokeColor = over ? '#F43F5E' : env.pct >= 80 ? '#F59E0B' : '#10B981';
            const iconStyle = getCategoryIcon(env.category, 'expense', 'w-3.5 h-3.5', customCategoryIcons);

            return (
              <button
                key={env.id}
                type="button"
                onClick={() => onSelectCategoryLedger(env.category)}
                className="text-left p-3 rounded-xl bg-orbit-bg/80 border border-white/6 hover:border-emerald-500/40 transition flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${iconStyle.bg} ${iconStyle.text}`}>
                      {iconStyle.icon}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate flex items-center gap-1">
                        <span className="truncate">{env.label}</span>
                        {env.carryIn > 0 && (
                          <span className="text-[9px] px-1 py-0.5 rounded bg-indigo-500/15 text-indigo-400 shrink-0">
                            +roll
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">{env.account}</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] font-mono-num">
                    <span className="text-slate-400">
                      Budget <strong className="text-slate-200">{formatINR(env.allocated + env.carryIn, true)}</strong>
                    </span>
                    <span className="text-slate-400">
                      Used <strong className="text-slate-200">{formatINR(env.spent, true)}</strong>
                    </span>
                    <span className={over ? 'text-rose-400 font-semibold' : 'text-emerald-400 font-semibold'}>
                      {over ? `Over ${formatINR(Math.abs(env.remaining), true)}` : `Left ${formatINR(env.remaining, true)}`}
                    </span>
                  </div>
                </div>
                <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
                  <svg className="w-12 h-12 -rotate-90" viewBox="0 0 40 40">
                    <circle cx="20" cy="20" r={radius} fill="none" stroke="rgba(148,163,184,0.18)" strokeWidth="4.5" />
                    <circle
                      cx="20"
                      cy="20"
                      r={radius}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth="4.5"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={dashOffset}
                    />
                  </svg>
                  <span className={`absolute text-[10px] font-bold font-mono-num ${over ? 'text-rose-400' : 'text-slate-200'}`}>
                    {Math.round(env.pct)}%
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      ) : envViewMode === 'compact' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {displayedEnvs.map((env) => {
            const over = env.remaining < 0;
            const iconStyle = getCategoryIcon(env.category, 'expense', 'w-3 h-3', customCategoryIcons);
            return (
              <button
                key={env.id}
                type="button"
                onClick={() => onSelectCategoryLedger(env.category)}
                className="text-left p-2.5 rounded-xl bg-orbit-bg/80 border border-white/6 hover:border-emerald-500/40 transition space-y-1.5 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${iconStyle.bg} ${iconStyle.text}`}>
                      {iconStyle.icon}
                    </span>
                    <span className="text-[11px] font-semibold text-white truncate">{env.label}</span>
                  </div>
                  <span className={`text-[10px] font-mono-num font-bold ${over ? 'text-rose-400' : 'text-slate-300'}`}>
                    {Math.round(env.pct)}%
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 truncate">{env.account}</div>
                <div className="text-[10.5px] font-mono-num flex items-center justify-between">
                  <span className="text-slate-400">
                    {formatINR(env.spent, true)} / {formatINR(env.allocated + env.carryIn, true)}
                  </span>
                  <span className={over ? 'text-rose-400 font-semibold' : 'text-emerald-400 font-semibold'}>
                    {over ? `-${formatINR(Math.abs(env.remaining), true)}` : formatINR(env.remaining, true)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-[10px] uppercase tracking-wider text-slate-500 border-b border-white/8">
                <th className="text-left py-2 pr-2">Bucket</th>
                {!groupByAccount && <th className="text-left py-2 pr-2">Account</th>}
                <th className="text-right py-2 px-2">Allocated</th>
                <th className="text-right py-2 px-2">Used</th>
                <th className="text-right py-2 px-2">Remaining</th>
                <th className="text-right py-2 pl-2">%</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 font-mono-num">
              {groupByAccount
                ? groupedForTable.map((grp) => {
                    const gOver = grp.remaining < 0;
                    return (
                      <React.Fragment key={grp.account}>
                        <tr className="bg-white/[0.035] border-t border-white/8">
                          <td className="py-2 pr-2 font-sans font-bold text-slate-200">
                            <span className="inline-flex items-center gap-1.5">
                              <span>{grp.account}</span>
                              <span className="text-[10px] font-normal text-slate-500">
                                ({grp.rows.length})
                              </span>
                            </span>
                          </td>
                          <td className="py-2 px-2 text-right font-bold text-slate-200">{formatINR(grp.allocated)}</td>
                          <td className="py-2 px-2 text-right font-bold text-slate-200">{formatINR(grp.used)}</td>
                          <td className={`py-2 px-2 text-right font-bold ${gOver ? 'text-rose-400' : 'text-emerald-400'}`}>
                            {gOver ? `-${formatINR(Math.abs(grp.remaining))}` : formatINR(grp.remaining)}
                          </td>
                          <td className={`py-2 pl-2 text-right font-bold ${gOver ? 'text-rose-400' : 'text-slate-300'}`}>
                            {grp.pct}%
                          </td>
                        </tr>
                        {grp.rows.map((env) => {
                          const over = env.remaining < 0;
                          return (
                            <tr
                              key={env.id}
                              onClick={() => onSelectCategoryLedger(env.category)}
                              className="hover:bg-white/[0.03] cursor-pointer"
                            >
                              <td className="py-2 pr-2 pl-4 font-sans font-medium text-slate-300">
                                <span className="inline-flex items-center gap-1.5">
                                  <span>{env.label}</span>
                                  {env.carryIn > 0 && (
                                    <span className="text-[9px] px-1 py-0.5 rounded bg-indigo-500/15 text-indigo-400">
                                      +roll
                                    </span>
                                  )}
                                </span>
                              </td>
                              <td className="py-2 px-2 text-right text-slate-400">{formatINR(env.allocated + env.carryIn)}</td>
                              <td className="py-2 px-2 text-right text-slate-200">{formatINR(env.spent)}</td>
                              <td className={`py-2 px-2 text-right font-semibold ${over ? 'text-rose-400' : 'text-emerald-400'}`}>
                                {over ? `-${formatINR(Math.abs(env.remaining))}` : formatINR(env.remaining)}
                              </td>
                              <td className={`py-2 pl-2 text-right ${over ? 'text-rose-400 font-semibold' : 'text-slate-400'}`}>
                                {Math.round(env.pct)}%
                              </td>
                            </tr>
                          );
                        })}
                      </React.Fragment>
                    );
                  })
                : displayedEnvs.map((env) => {
                    const over = env.remaining < 0;
                    return (
                      <tr
                        key={env.id}
                        onClick={() => onSelectCategoryLedger(env.category)}
                        className="hover:bg-white/[0.03] cursor-pointer"
                      >
                        <td className="py-2 pr-2 font-sans font-medium text-slate-200">{env.label}</td>
                        <td className="py-2 pr-2 font-sans text-[11px] text-slate-500 truncate max-w-[160px]">{env.account}</td>
                        <td className="py-2 px-2 text-right text-slate-400">{formatINR(env.allocated + env.carryIn)}</td>
                        <td className="py-2 px-2 text-right text-slate-200">{formatINR(env.spent)}</td>
                        <td className={`py-2 px-2 text-right font-semibold ${over ? 'text-rose-400' : 'text-emerald-400'}`}>
                          {over ? `-${formatINR(Math.abs(env.remaining))}` : formatINR(env.remaining)}
                        </td>
                        <td className={`py-2 pl-2 text-right ${over ? 'text-rose-400 font-semibold' : 'text-slate-400'}`}>
                          {Math.round(env.pct)}%
                        </td>
                      </tr>
                    );
                  })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-white/10 font-mono-num text-xs bg-white/[0.02]">
                <td className="py-2 pr-2 font-sans font-bold text-white" colSpan={groupByAccount ? 1 : 2}>
                  Filtered Total ({filteredEnvs.length} bucket{filteredEnvs.length === 1 ? '' : 's'})
                </td>
                <td className="py-2 px-2 text-right font-bold text-white">{formatINR(filteredTotals.allocated)}</td>
                <td className="py-2 px-2 text-right font-bold text-white">{formatINR(filteredTotals.used)}</td>
                <td className={`py-2 px-2 text-right font-bold ${filteredTotals.remaining < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                  {filteredTotals.remaining < 0 ? `-${formatINR(Math.abs(filteredTotals.remaining))}` : formatINR(filteredTotals.remaining)}
                </td>
                <td className="py-2 pl-2 text-right font-bold text-slate-200">{filteredTotals.pct}%</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
};
