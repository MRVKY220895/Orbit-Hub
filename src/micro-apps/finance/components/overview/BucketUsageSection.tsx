import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  CreditCard,
  Layers,
  Search,
  Tag,
  Wallet,
  X,
} from 'lucide-react';
import { getCurrencySymbol } from '../../../../core/currency';
import { getAccountBadge, getCategoryIcon } from '../../icons';
import { formatINR, formatMonthLabel, type ComputedAccount } from '../../store';
import type { BudgetEnvelopeItem, CustomIconConfig } from '../../types';

export interface ActiveEnvelopeRow extends BudgetEnvelopeItem {
  allocated: number;
  carryIn: number;
  spent: number;
  viaCardSpent?: number;
  remaining: number;
  pct: number;
  cycleMonths?: 1 | 2 | 3 | 6 | 12;
  cycleTarget?: number;
  statusKind?: 'ok' | 'saved_pool' | 'sinking_covered' | 'over';
}

interface BucketUsageSectionProps {
  activeMonth: string;
  allActiveEnvelopes: ActiveEnvelopeRow[];
  accounts: ComputedAccount[];
  customCategoryIcons?: Record<string, CustomIconConfig>;
  customAccountIcons?: Record<string, CustomIconConfig>;
  envViewMode: 'pie' | 'compact' | 'table';
  envFilter: 'all' | 'daily' | 'tight' | 'unused';
  showAllEnvelopes: boolean;
  onChangeEnvViewMode: (mode: 'pie' | 'compact' | 'table') => void;
  onChangeEnvFilter: (f: 'all' | 'daily' | 'tight' | 'unused') => void;
  onToggleShowAll: () => void;
  onSelectCategoryLedger: (category: string) => void;
  onOpenPayday: () => void;
}

type GroupMode = 'account' | 'category';
type StatusFilter = 'all' | 'over' | 'tight' | 'unused';
type SortMode = 'pct_desc' | 'remaining_desc' | 'budget_desc' | 'used_desc' | 'name_asc';

interface GroupBucketSummary {
  key: string;
  label: string;
  accounts: string[];
  rows: ActiveEnvelopeRow[];
  monthlyPlan: number;
  carryIn: number;
  pool: number;
  spent: number;
  viaCard: number;
  remaining: number;
  pct: number;
  overCount: number;
  liveBalance?: number;
}

const GROUP_PREF_KEY = 'orbit_bucket_group_mode_v1';

export const BucketUsageSection: React.FC<BucketUsageSectionProps> = ({
  activeMonth,
  allActiveEnvelopes,
  accounts,
  customCategoryIcons,
  customAccountIcons,
  onSelectCategoryLedger,
  onOpenPayday,
}) => {
  const [groupMode, setGroupMode] = useState<GroupMode>(() => {
    const saved = localStorage.getItem(GROUP_PREF_KEY);
    return saved === 'category' ? 'category' : 'account';
  });
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('pct_desc');
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});
  const [userTouchedExpand, setUserTouchedExpand] = useState(false);

  const changeGroupMode = (next: GroupMode) => {
    setGroupMode(next);
    setExpandedKeys({});
    setUserTouchedExpand(false);
    localStorage.setItem(GROUP_PREF_KEY, next);
  };

  const liveBalMap = useMemo(
    () => new Map(accounts.map((a) => [a.name, a.balance])),
    [accounts]
  );

  // Grand totals across ALL active buckets this month
  const grandTotals = useMemo(() => {
    let monthlyPlan = 0;
    let carryIn = 0;
    let spent = 0;
    let viaCard = 0;
    let overCount = 0;
    let tightCount = 0;
    let unusedCount = 0;

    for (const e of allActiveEnvelopes) {
      monthlyPlan += e.allocated;
      carryIn += e.carryIn;
      spent += e.spent;
      viaCard += e.viaCardSpent || 0;
      if (e.remaining < 0 && e.statusKind !== 'sinking_covered') overCount += 1;
      if (e.pct >= 75) tightCount += 1;
      if (e.spent === 0) unusedCount += 1;
    }

    const pool = Math.round((monthlyPlan + carryIn) * 100) / 100;
    spent = Math.round(spent * 100) / 100;
    viaCard = Math.round(viaCard * 100) / 100;
    const bankSpent = Math.max(0, Math.round((spent - viaCard) * 100) / 100);
    const remaining = Math.round((pool - spent) * 100) / 100;
    const pct = pool > 0 ? Math.round((spent / pool) * 100) : 0;

    return {
      monthlyPlan: Math.round(monthlyPlan * 100) / 100,
      carryIn: Math.round(carryIn * 100) / 100,
      pool,
      spent,
      viaCard,
      bankSpent,
      remaining,
      pct,
      overCount,
      tightCount,
      unusedCount,
    };
  }, [allActiveEnvelopes]);

  const filteredEnvs = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = allActiveEnvelopes.filter((e) => {
      if (statusFilter === 'over' && !(e.remaining < 0 && e.statusKind !== 'sinking_covered')) return false;
      if (statusFilter === 'tight' && e.pct < 75) return false;
      if (statusFilter === 'unused' && e.spent !== 0) return false;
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
  }, [allActiveEnvelopes, statusFilter, search, sortMode]);

  const groups = useMemo<GroupBucketSummary[]>(() => {
    const map = new Map<string, ActiveEnvelopeRow[]>();
    for (const row of filteredEnvs) {
      const k = groupMode === 'account' ? row.account : row.category;
      const list = map.get(k) || [];
      list.push(row);
      map.set(k, list);
    }

    const out: GroupBucketSummary[] = [];
    for (const [key, rows] of map.entries()) {
      const monthlyPlan = rows.reduce((s, r) => s + r.allocated, 0);
      const carryIn = rows.reduce((s, r) => s + r.carryIn, 0);
      const pool = monthlyPlan + carryIn;
      const spent = rows.reduce((s, r) => s + r.spent, 0);
      const viaCard = rows.reduce((s, r) => s + (r.viaCardSpent || 0), 0);
      const remaining = pool - spent;
      const pct = pool > 0 ? Math.round((spent / pool) * 100) : 0;
      const overCount = rows.filter((r) => r.remaining < 0 && r.statusKind !== 'sinking_covered').length;
      const accNames = Array.from(new Set(rows.map((r) => r.account)));

      out.push({
        key,
        label: key,
        accounts: accNames,
        rows,
        monthlyPlan: Math.round(monthlyPlan * 100) / 100,
        carryIn: Math.round(carryIn * 100) / 100,
        pool: Math.round(pool * 100) / 100,
        spent: Math.round(spent * 100) / 100,
        viaCard: Math.round(viaCard * 100) / 100,
        remaining: Math.round(remaining * 100) / 100,
        pct,
        overCount,
        liveBalance: groupMode === 'account' ? liveBalMap.get(key) : undefined,
      });
    }

    return out.sort((a, b) => {
      if (sortMode === 'remaining_desc') return b.remaining - a.remaining;
      if (sortMode === 'used_desc') return b.spent - a.spent;
      if (sortMode === 'name_asc') return a.label.localeCompare(b.label);
      if (sortMode === 'pct_desc') return b.pct - a.pct || b.pool - a.pool;
      return b.pool - a.pool;
    });
  }, [filteredEnvs, groupMode, liveBalMap, sortMode]);

  const filteredTotals = useMemo(() => {
    const pool = filteredEnvs.reduce((s, e) => s + e.allocated + e.carryIn, 0);
    const spent = filteredEnvs.reduce((s, e) => s + e.spent, 0);
    const remaining = pool - spent;
    return {
      pool: Math.round(pool * 100) / 100,
      spent: Math.round(spent * 100) / 100,
      remaining: Math.round(remaining * 100) / 100,
      pct: pool > 0 ? Math.round((spent / pool) * 100) : 0,
    };
  }, [filteredEnvs]);

  if (allActiveEnvelopes.length === 0) return null;

  const hasFilters = statusFilter !== 'all' || Boolean(search.trim());
  const isGroupExpanded = (key: string, idx: number) => {
    if (hasFilters) return true;
    if (userTouchedExpand || key in expandedKeys) return Boolean(expandedKeys[key]);
    // Smart default: show all open if <=2 groups; otherwise open the first group cleanly so user grasps the structure instantly
    return groups.length <= 2 || idx === 0;
  };

  const allExpanded = groups.length > 0 && groups.every((g, i) => isGroupExpanded(g.key, i));

  const toggleAllGroups = () => {
    const nextState: Record<string, boolean> = {};
    for (const g of groups) nextState[g.key] = !allExpanded;
    setExpandedKeys(nextState);
    setUserTouchedExpand(true);
  };

  const toggleGroup = (key: string, idx: number) => {
    const cur = isGroupExpanded(key, idx);
    setExpandedKeys((prev) => {
      const next = { ...prev };
      if (!userTouchedExpand) {
        groups.forEach((g, i) => {
          next[g.key] = groups.length <= 2 || i === 0;
        });
      }
      next[key] = !cur;
      return next;
    });
    setUserTouchedExpand(true);
  };

  const overallBankPct =
    grandTotals.pool > 0 ? Math.min(100, (grandTotals.bankSpent / grandTotals.pool) * 100) : 0;
  const overallCcPct =
    grandTotals.pool > 0
      ? Math.min(Math.max(0, 100 - overallBankPct), (grandTotals.viaCard / grandTotals.pool) * 100)
      : 0;
  const overallOver = grandTotals.remaining < 0;

  return (
    <section
      aria-label={`Bucket Usage and Remaining for ${formatMonthLabel(activeMonth)}`}
      className="rounded-2xl bg-orbit-card border border-white/8 p-4 sm:p-5 space-y-4"
    >
      {/* Header + Primary Group Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/12 border border-emerald-500/25 flex items-center justify-center text-emerald-400 shrink-0">
            <Layers className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-white truncate">
              Bucket Usage &amp; Remaining ({formatMonthLabel(activeMonth)})
            </h3>
            <p className="text-[11px] text-slate-400 truncate">
              Pool = {formatINR(grandTotals.monthlyPlan, true)} monthly
              {grandTotals.carryIn > 0 ? ` + ${formatINR(grandTotals.carryIn, true)} carried over` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div
            role="tablist"
            aria-label="Group buckets by"
            className="flex items-center gap-0.5 p-0.5 rounded-xl bg-orbit-bg border border-white/8"
          >
            <button
              type="button"
              role="tab"
              aria-selected={groupMode === 'account'}
              onClick={() => changeGroupMode('account')}
              className={`orbit-tap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                groupMode === 'account'
                  ? 'bg-emerald-500/18 text-emerald-300 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              <Wallet className="w-3 h-3" /> By Account
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={groupMode === 'category'}
              onClick={() => changeGroupMode('category')}
              className={`orbit-tap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                groupMode === 'category'
                  ? 'bg-emerald-500/18 text-emerald-300 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              <Tag className="w-3 h-3" /> By Category
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenPayday}
            className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 transition-colors cursor-pointer whitespace-nowrap"
          >
            Edit Plan →
          </button>
        </div>
      </div>

      {/* Crystal-Clear 3-Number Equation Strip: Budget Pool − Spent = Left */}
      <div className="rounded-xl bg-orbit-bg/90 border border-white/8 p-3.5 space-y-2.5">
        <div className="grid grid-cols-3 gap-2 sm:gap-4 items-end">
          <div className="min-w-0">
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Total Pool
            </span>
            <span className="text-base sm:text-xl font-bold font-mono-num text-white tabular-nums block truncate">
              {formatINR(grandTotals.pool, true)}
            </span>
          </div>
          <div className="min-w-0 text-center">
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Spent ({grandTotals.pct}%)
            </span>
            <span className="text-base sm:text-xl font-bold font-mono-num text-slate-200 tabular-nums block truncate">
              {formatINR(grandTotals.spent, true)}
            </span>
          </div>
          <div className="min-w-0 text-right">
            <span
              className={`block text-[10px] font-semibold uppercase tracking-wider ${
                overallOver ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              {overallOver ? 'Over Budget' : 'Remaining'}
            </span>
            <span
              className={`text-base sm:text-xl font-bold font-mono-num tabular-nums block truncate ${
                overallOver ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              {overallOver
                ? `-${formatINR(Math.abs(grandTotals.remaining), true)}`
                : formatINR(grandTotals.remaining, true)}
            </span>
          </div>
        </div>

        {/* Stacked Progress Bar: Bank/UPI vs Credit Card vs Remaining */}
        <div className="h-2.5 rounded-full bg-slate-500/18 overflow-hidden flex">
          <div
            className={`h-full transition-all duration-300 ${
              overallOver ? 'bg-rose-500' : grandTotals.pct >= 85 ? 'bg-amber-400' : 'bg-emerald-500'
            }`}
            style={{ width: `${overallOver ? 100 : overallBankPct}%` }}
          />
          {!overallOver && overallCcPct > 0 && (
            <div
              className="h-full bg-cyan-400 transition-all duration-300"
              style={{ width: `${overallCcPct}%` }}
            />
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-slate-400">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${overallOver ? 'bg-rose-500' : 'bg-emerald-500'}`} />
              Bank/UPI: <strong className="font-mono-num text-slate-200">{formatINR(grandTotals.bankSpent, true)}</strong>
            </span>
            {grandTotals.viaCard > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-cyan-400" />
                Via Credit Card: <strong className="font-mono-num text-cyan-300">{formatINR(grandTotals.viaCard, true)}</strong>
              </span>
            )}
          </div>
          <span>
            {allActiveEnvelopes.length} bucket{allActiveEnvelopes.length === 1 ? '' : 's'} · {accounts.filter((a) => allActiveEnvelopes.some((e) => e.account === a.name)).length} account{accounts.filter((a) => allActiveEnvelopes.some((e) => e.account === a.name)).length === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {/* Streamlined Controls */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[155px] sm:max-w-[230px]">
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

        <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-orbit-bg border border-white/8 overflow-x-auto no-scrollbar max-w-full">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'over', label: grandTotals.overCount > 0 ? `Over (${grandTotals.overCount})` : 'Over' },
              { id: 'tight', label: grandTotals.tightCount > 0 ? `≥75% (${grandTotals.tightCount})` : '≥75%' },
              { id: 'unused', label: `Unused (${getCurrencySymbol()}0)` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`px-2.5 py-1 rounded-md text-[10.5px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                statusFilter === f.id
                  ? f.id === 'over'
                    ? 'bg-rose-500/20 text-rose-300'
                    : 'bg-emerald-500/18 text-emerald-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <select
          aria-label="Sort buckets"
          value={sortMode}
          onChange={(e) => setSortMode(e.target.value as SortMode)}
          className="h-8 px-2.5 rounded-lg bg-orbit-bg border border-white/10 text-xs text-slate-200 focus:outline-none"
        >
          <option value="pct_desc" className="bg-orbit-card">Sort: % Used</option>
          <option value="remaining_desc" className="bg-orbit-card">Sort: Most Left</option>
          <option value="budget_desc" className="bg-orbit-card">Sort: Highest Pool</option>
          <option value="used_desc" className="bg-orbit-card">Sort: Highest Spent</option>
          <option value="name_asc" className="bg-orbit-card">Sort: Name (A–Z)</option>
        </select>

        {groups.length > 1 && !hasFilters && (
          <button
            type="button"
            onClick={toggleAllGroups}
            className="ml-auto h-8 px-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            {allExpanded ? 'Collapse all' : 'Expand all'}
          </button>
        )}

        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setStatusFilter('all');
            }}
            className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] text-slate-300 cursor-pointer"
          >
            <X className="w-3 h-3" /> Reset
          </button>
        )}
      </div>

      {/* Collapsible Account-Wise or Category-Wise Cards */}
      {groups.length === 0 ? (
        <div className="py-8 text-center rounded-xl bg-orbit-bg/60 border border-white/6 space-y-2">
          <p className="text-xs text-slate-400">No buckets match these filters.</p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setStatusFilter('all');
            }}
            className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {groups.map((grp, idx) => {
            const expanded = isGroupExpanded(grp.key, idx);
            const gOver = grp.remaining < 0;
            const gBank = Math.max(0, grp.spent - grp.viaCard);
            const gBankPct = grp.pool > 0 ? Math.min(100, (gBank / grp.pool) * 100) : 0;
            const gCcPct =
              grp.pool > 0
                ? Math.min(Math.max(0, 100 - gBankPct), (grp.viaCard / grp.pool) * 100)
                : 0;

            const accBadge =
              groupMode === 'account'
                ? getAccountBadge(grp.label, 'w-3.5 h-3.5', customAccountIcons)
                : null;
            const catStyle =
              groupMode === 'category'
                ? getCategoryIcon(grp.label, 'expense', 'w-3.5 h-3.5', customCategoryIcons)
                : null;

            return (
              <div
                key={grp.key}
                className={`rounded-xl border transition-colors overflow-hidden ${
                  expanded
                    ? 'bg-orbit-bg/75 border-emerald-500/25'
                    : 'bg-orbit-bg/55 border-white/8 hover:border-white/15'
                }`}
              >
                {/* Group Header Row */}
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => toggleGroup(grp.key, idx)}
                  className="w-full p-3 sm:p-3.5 text-left hover:bg-white/[0.025] transition-colors cursor-pointer space-y-2"
                >
                  <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span className="text-slate-400 shrink-0">
                        {expanded ? (
                          <ChevronDown className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <ChevronRight className="w-4 h-4" />
                        )}
                      </span>
                      {groupMode === 'account' && accBadge ? (
                        <span
                          className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                          style={{ backgroundColor: accBadge.bg, color: accBadge.color }}
                        >
                          {accBadge.icon}
                        </span>
                      ) : (
                        catStyle && (
                          <span
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${catStyle.bg} ${catStyle.text}`}
                          >
                            {catStyle.icon}
                          </span>
                        )
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[13px] font-bold text-white truncate">
                            {grp.label}
                          </span>
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-white/6 text-slate-400 shrink-0">
                            {grp.rows.length}
                          </span>
                          {grp.overCount > 0 && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-rose-500/15 text-rose-400 shrink-0">
                              {grp.overCount} over
                            </span>
                          )}
                        </div>
                        <div className="text-[10.5px] text-slate-400 truncate mt-0.5">
                          {groupMode === 'account' ? (
                            <>
                              {grp.carryIn > 0 ? `+${formatINR(grp.carryIn, true)} carried over · ` : ''}
                              {grp.liveBalance !== undefined
                                ? `Bank Balance: ${formatINR(grp.liveBalance, true)}`
                                : `${grp.rows.length} bucket${grp.rows.length === 1 ? '' : 's'}`}
                            </>
                          ) : (
                            <>Across {grp.accounts.join(', ')}</>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Crisp 3-Column Tabular Figures */}
                    <div className="grid grid-cols-3 gap-3 sm:gap-5 w-full sm:w-auto pl-6 sm:pl-0 text-[11px] font-mono-num shrink-0">
                      <div>
                        <span className="block text-[9.5px] font-sans uppercase text-slate-500">Pool</span>
                        <span className="font-semibold text-slate-200">{formatINR(grp.pool, true)}</span>
                      </div>
                      <div>
                        <span className="block text-[9.5px] font-sans uppercase text-slate-500">Spent</span>
                        <span className="font-semibold text-slate-200">{formatINR(grp.spent, true)}</span>
                      </div>
                      <div className="text-right">
                        <span className="block text-[9.5px] font-sans uppercase text-slate-500">
                          {gOver ? 'Over' : 'Left'}
                        </span>
                        <span className={`font-bold ${gOver ? 'text-rose-400' : 'text-emerald-400'}`}>
                          {gOver ? `-${formatINR(Math.abs(grp.remaining), true)}` : formatINR(grp.remaining, true)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Proportional Group Progress Bar */}
                  <div className="flex items-center gap-2 pl-6">
                    <div className="flex-1 h-1.5 rounded-full bg-slate-500/18 overflow-hidden flex">
                      <div
                        className={`h-full transition-all duration-300 ${
                          gOver ? 'bg-rose-500' : grp.pct >= 80 ? 'bg-amber-400' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${gOver ? 100 : gBankPct}%` }}
                      />
                      {!gOver && gCcPct > 0 && (
                        <div
                          className="h-full bg-cyan-400 transition-all duration-300"
                          style={{ width: `${gCcPct}%` }}
                        />
                      )}
                    </div>
                    <span
                      className={`text-[10.5px] font-mono-num font-bold w-9 text-right shrink-0 ${
                        gOver ? 'text-rose-400' : grp.pct >= 80 ? 'text-amber-300' : 'text-slate-300'
                      }`}
                    >
                      {grp.pct}%
                    </span>
                  </div>
                </button>

                {/* Expanded Individual Buckets */}
                {expanded && (
                  <div className="border-t border-white/6 divide-y divide-white/5 bg-orbit-card/45">
                    {grp.rows.map((env) => {
                      const pool = env.allocated + env.carryIn;
                      const isOver = env.remaining < 0 && env.statusKind !== 'sinking_covered';
                      const isSinking = env.statusKind === 'sinking_covered';
                      const isSaved = env.statusKind === 'saved_pool';
                      const viaCc = env.viaCardSpent || 0;
                      const bankPart = Math.max(0, env.spent - viaCc);
                      const rowBarDenom = Math.max(pool, env.cycleMonths && env.cycleMonths > 1 && env.cycleTarget ? env.cycleTarget : 0);
                      const bankW = rowBarDenom > 0 ? Math.min(100, (bankPart / rowBarDenom) * 100) : 0;
                      const ccW = rowBarDenom > 0 ? Math.min(Math.max(0, 100 - bankW), (viaCc / rowBarDenom) * 100) : 0;
                      const rowIcon = getCategoryIcon(env.category, 'expense', 'w-3.5 h-3.5', customCategoryIcons);

                      return (
                        <button
                          key={env.id}
                          type="button"
                          onClick={() => onSelectCategoryLedger(env.category)}
                          className="w-full px-3.5 py-2.5 sm:pl-12 hover:bg-white/[0.03] transition-colors text-left flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 cursor-pointer"
                        >
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            <span
                              className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 mt-0.5 ${rowIcon.bg} ${rowIcon.text}`}
                            >
                              {rowIcon.icon}
                            </span>
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                <span className="text-xs font-semibold text-slate-100 truncate">
                                  {env.label}
                                </span>
                                {groupMode === 'category' && (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/6 text-slate-400 shrink-0">
                                    {env.account}
                                  </span>
                                )}
                                {env.cycleMonths && env.cycleMonths > 1 && (
                                  <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-cyan-500/12 text-cyan-300 shrink-0">
                                    {env.cycleMonths}M cycle
                                  </span>
                                )}
                                {env.carryIn > 0 && (
                                  <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-indigo-500/12 text-indigo-300 font-mono-num shrink-0">
                                    +{formatINR(env.carryIn, true)} saved
                                  </span>
                                )}
                                {viaCc > 0 && (
                                  <span className="inline-flex items-center gap-0.5 text-[9.5px] px-1.5 py-0.5 rounded bg-cyan-500/12 text-cyan-300 font-mono-num shrink-0">
                                    <CreditCard className="w-2.5 h-2.5" /> {formatINR(viaCc, true)}
                                  </span>
                                )}
                                {isSinking && (
                                  <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 font-semibold shrink-0">
                                    Cycle Covered
                                  </span>
                                )}
                                {isSaved && (
                                  <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 font-semibold shrink-0">
                                    From Saved
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-2">
                                <div className="flex-1 max-w-[220px] h-1.5 rounded-full bg-slate-500/18 overflow-hidden flex">
                                  <div
                                    className={`h-full ${
                                      isOver
                                        ? 'bg-rose-500'
                                        : isSinking || isSaved
                                        ? 'bg-cyan-400'
                                        : env.pct >= 80
                                        ? 'bg-amber-400'
                                        : 'bg-emerald-500'
                                    }`}
                                    style={{ width: `${isOver ? 100 : bankW}%` }}
                                  />
                                  {!isOver && ccW > 0 && (
                                    <div className="h-full bg-cyan-400" style={{ width: `${ccW}%` }} />
                                  )}
                                </div>
                                <span className="text-[10px] font-mono-num text-slate-400">
                                  {formatINR(env.spent, true)} / {formatINR(pool, true)}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 pl-8 sm:pl-0 text-xs font-mono-num shrink-0">
                            <span
                              className={`font-bold ${
                                isOver
                                  ? 'text-rose-400'
                                  : isSinking
                                  ? 'text-cyan-300'
                                  : 'text-emerald-400'
                              }`}
                            >
                              {isOver
                                ? `Over ${formatINR(Math.abs(env.remaining), true)}`
                                : isSinking
                                ? 'Covered'
                                : `${formatINR(env.remaining, true)} left`}
                            </span>
                            <span className="text-[10.5px] text-slate-400 w-9 text-right">
                              {Math.round(env.pct)}%
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Filtered Total Footer (only when filters are active so it never repeats the top bar) */}
      {hasFilters && filteredEnvs.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/8 text-xs font-mono-num">
          <span className="font-sans font-semibold text-slate-300">
            Filtered Total ({filteredEnvs.length} bucket{filteredEnvs.length === 1 ? '' : 's'})
          </span>
          <div className="flex items-center gap-3">
            <span className="text-slate-400">
              Pool <strong className="text-white">{formatINR(filteredTotals.pool)}</strong>
            </span>
            <span className="text-slate-400">
              Spent <strong className="text-white">{formatINR(filteredTotals.spent)}</strong>
            </span>
            <span className={`font-bold ${filteredTotals.remaining < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
              {filteredTotals.remaining < 0
                ? `-${formatINR(Math.abs(filteredTotals.remaining))}`
                : formatINR(filteredTotals.remaining)}
            </span>
          </div>
        </div>
      )}
    </section>
  );
};
