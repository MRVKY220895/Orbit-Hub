import React, { useMemo, useState } from 'react';
import { Layers, Plus, SlidersHorizontal, X } from 'lucide-react';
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

type BasisMode = 'month' | 'rollover';
type DetailMode = 'category' | 'account';
type StatusFilter = 'all' | 'over' | 'tight' | 'unused';

const BASIS_PREF_KEY = 'orbit_bucket_basis_v1';
const DETAIL_PREF_KEY = 'orbit_bucket_detail_mode_v1';

const CAT_BAR_COLORS = [
  '#7C3AED',
  '#0EA5E9',
  '#10B981',
  '#2563EB',
  '#F59E0B',
  '#F43F5E',
  '#EC4899',
  '#14B8A6',
  '#64748B',
];

function shortLabel(name: string, max = 16): string {
  const clean = name.trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

export const BucketUsageSection: React.FC<BucketUsageSectionProps> = ({
  activeMonth,
  allActiveEnvelopes,
  accounts,
  customCategoryIcons,
  customAccountIcons,
  onSelectCategoryLedger,
  onOpenPayday,
}) => {
  const [basis, setBasis] = useState<BasisMode>(() =>
    localStorage.getItem(BASIS_PREF_KEY) === 'rollover' ? 'rollover' : 'month'
  );
  const [detailMode, setDetailMode] = useState<DetailMode>(() =>
    localStorage.getItem(DETAIL_PREF_KEY) === 'account' ? 'account' : 'category'
  );
  const [selectedAccount, setSelectedAccount] = useState<string>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [inspectedId, setInspectedId] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const changeBasis = (next: BasisMode) => {
    setBasis(next);
    localStorage.setItem(BASIS_PREF_KEY, next);
  };

  const changeDetailMode = (next: DetailMode) => {
    setDetailMode(next);
    localStorage.setItem(DETAIL_PREF_KEY, next);
  };

  const accountOptions = useMemo(
    () => Array.from(new Set(allActiveEnvelopes.map((e) => e.account))).sort((a, b) => a.localeCompare(b)),
    [allActiveEnvelopes]
  );

  const categoryOptions = useMemo(
    () => Array.from(new Set(allActiveEnvelopes.map((e) => e.category))).sort((a, b) => a.localeCompare(b)),
    [allActiveEnvelopes]
  );

  const effectiveAccount =
    selectedAccount === 'ALL' || accountOptions.includes(selectedAccount) ? selectedAccount : 'ALL';
  const effectiveCategory =
    selectedCategory === 'ALL' || categoryOptions.includes(selectedCategory) ? selectedCategory : 'ALL';

  const bankBalMap = useMemo(
    () => new Map(accounts.map((a) => [a.name, a.balance])),
    [accounts]
  );

  const baseEnriched = useMemo(() => {
    return allActiveEnvelopes
      .filter(
        (e) =>
          (effectiveAccount === 'ALL' || e.account === effectiveAccount) &&
          (effectiveCategory === 'ALL' || e.category === effectiveCategory)
      )
      .map((e) => {
        const pool = basis === 'month' ? e.allocated : e.allocated + e.carryIn;
        const left = Math.round((pool - e.spent) * 100) / 100;
        const isSinking = e.statusKind === 'sinking_covered';
        const over = left < 0 && !isSinking;
        const pct = pool > 0 ? Math.round((e.spent / pool) * 100) : e.spent > 0 ? 100 : 0;
        const tight = !over && !isSinking && pct >= 75;
        const unused = e.spent === 0;
        return { ...e, pool: Math.round(pool * 100) / 100, left, pct, over, tight, unused, isSinking };
      })
      .sort((a, b) => b.pct - a.pct || b.spent - a.spent);
  }, [allActiveEnvelopes, effectiveAccount, effectiveCategory, basis]);

  const counts = useMemo(
    () => ({
      all: baseEnriched.length,
      over: baseEnriched.filter((e) => e.over).length,
      tight: baseEnriched.filter((e) => e.tight).length,
      unused: baseEnriched.filter((e) => e.unused).length,
    }),
    [baseEnriched]
  );

  const shownBuckets = useMemo(() => {
    return baseEnriched.filter((e) => {
      if (statusFilter === 'over') return e.over;
      if (statusFilter === 'tight') return e.tight;
      if (statusFilter === 'unused') return e.unused;
      return true;
    });
  }, [baseEnriched, statusFilter]);

  const summary = useMemo(() => {
    const plan = baseEnriched.reduce((s, e) => s + e.allocated, 0);
    const carryIn = baseEnriched.reduce((s, e) => s + e.carryIn, 0);
    const pool = basis === 'month' ? plan : plan + carryIn;
    const spent = baseEnriched.reduce((s, e) => s + e.spent, 0);
    const left = pool - spent;
    const usedPct = pool > 0 ? Math.round((spent / pool) * 100) : 0;
    return {
      plan: Math.round(plan * 100) / 100,
      carryIn: Math.round(carryIn * 100) / 100,
      pool: Math.round(pool * 100) / 100,
      spent: Math.round(spent * 100) / 100,
      left: Math.round(left * 100) / 100,
      usedPct,
    };
  }, [baseEnriched, basis]);

  // Right panel rows respect the opposite dropdown so clicking a row filters cleanly
  const rightRows = useMemo(() => {
    const source = allActiveEnvelopes.filter((e) =>
      detailMode === 'category'
        ? effectiveAccount === 'ALL' || e.account === effectiveAccount
        : effectiveCategory === 'ALL' || e.category === effectiveCategory
    );
    const totalSpent = Math.max(
      1,
      source.reduce((s, e) => s + e.spent, 0)
    );

    if (detailMode === 'category') {
      const map = new Map<string, { key: string; spent: number; pool: number }>();
      for (const e of source) {
        const cur = map.get(e.category) || { key: e.category, spent: 0, pool: 0 };
        cur.spent += e.spent;
        cur.pool += basis === 'month' ? e.allocated : e.allocated + e.carryIn;
        map.set(e.category, cur);
      }
      return Array.from(map.values())
        .sort((a, b) => b.spent - a.spent || b.pool - a.pool)
        .map((r, idx) => ({
          ...r,
          share: source.some((e) => e.spent > 0) ? Math.round((r.spent / totalSpent) * 100) : 0,
          barColor: CAT_BAR_COLORS[idx % CAT_BAR_COLORS.length],
          bank: undefined as number | undefined,
          shortfall: 0,
        }));
    }

    const map = new Map<string, { key: string; spent: number; pool: number }>();
    for (const e of source) {
      const cur = map.get(e.account) || { key: e.account, spent: 0, pool: 0 };
      cur.spent += e.spent;
      cur.pool += basis === 'month' ? e.allocated : e.allocated + e.carryIn;
      map.set(e.account, cur);
    }
    return Array.from(map.values())
      .sort((a, b) => b.spent - a.spent || b.pool - a.pool)
      .map((r, idx) => {
        const bank = bankBalMap.get(r.key) ?? 0;
        const left = r.pool - r.spent;
        return {
          ...r,
          share: source.some((e) => e.spent > 0) ? Math.round((r.spent / totalSpent) * 100) : 0,
          barColor: CAT_BAR_COLORS[idx % CAT_BAR_COLORS.length],
          bank,
          shortfall: Math.round(Math.max(0, left - bank) * 100) / 100,
        };
      });
  }, [allActiveEnvelopes, detailMode, effectiveAccount, effectiveCategory, basis, bankBalMap]);

  const bankTotal = useMemo(() => {
    if (effectiveAccount === 'ALL') {
      return accountOptions.reduce((s, acc) => s + (bankBalMap.get(acc) ?? 0), 0);
    }
    return bankBalMap.get(effectiveAccount) ?? 0;
  }, [effectiveAccount, accountOptions, bankBalMap]);

  const shortfallVsBank = Math.round(Math.max(0, summary.left - bankTotal) * 100) / 100;

  if (allActiveEnvelopes.length === 0) {
    return (
      <section
        aria-label={`Bucket Usage and Remaining for ${formatMonthLabel(activeMonth)}`}
        className="rounded-2xl bg-orbit-card border border-white/8 p-6 sm:p-8 flex flex-col items-center text-center gap-2.5"
      >
        <div className="w-11 h-11 rounded-2xl bg-emerald-500/12 border border-emerald-500/25 flex items-center justify-center text-emerald-400">
          <Layers className="w-5 h-5" />
        </div>
        <div className="space-y-1 max-w-sm">
          <h3 className="text-sm font-bold text-white">No budget buckets yet</h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            Split your monthly income into buckets (Food, Bills, Savings) to see live utilisation rings and real bank cash checks here.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenPayday}
          className="orbit-tap mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Create First Bucket
        </button>
      </section>
    );
  }

  const activeFilterCount =
    (effectiveAccount !== 'ALL' ? 1 : 0) +
    (effectiveCategory !== 'ALL' ? 1 : 0) +
    (statusFilter !== 'all' ? 1 : 0);

  const inspected =
    shownBuckets.find((b) => b.id === inspectedId) || shownBuckets[0] || baseEnriched[0] || null;
  const ringR = 15;
  const ringCirc = 2 * Math.PI * ringR;

  return (
    <section
      aria-label={`Bucket Usage and Remaining for ${formatMonthLabel(activeMonth)}`}
      className="rounded-2xl bg-orbit-card border border-white/8 p-4 sm:p-5 space-y-3.5"
    >
      {/* Slim Unified Header — Visual Hierarchy & Progressive Disclosure */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/12 border border-emerald-500/25 flex items-center justify-center text-emerald-400 shrink-0">
            <Layers className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <h3 className="text-sm font-bold text-white truncate">
                Bucket Usage &amp; Remaining ({formatMonthLabel(activeMonth)})
              </h3>
              {counts.over > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/35 text-[10px] font-extrabold font-mono-num tabular-nums text-rose-400 shrink-0">
                  {counts.over} over
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400 truncate font-mono-num tabular-nums">
              {basis === 'month'
                ? `${baseEnriched.length} buckets · This month’s plan`
                : `${baseEnriched.length} buckets · Incl. +${formatINR(summary.carryIn, true)} rollover`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto justify-between sm:justify-end">
          <div
            role="tablist"
            aria-label="Bucket budget basis"
            className="flex items-center gap-0.5 p-0.5 rounded-xl bg-orbit-bg border border-white/8 shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={basis === 'month'}
              onClick={() => changeBasis('month')}
              className={`orbit-tap px-2 sm:px-2.5 py-1 rounded-lg text-[10.5px] sm:text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                basis === 'month'
                  ? 'bg-emerald-500/18 text-emerald-300 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              This Month
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={basis === 'rollover'}
              onClick={() => changeBasis('rollover')}
              className={`orbit-tap px-2 sm:px-2.5 py-1 rounded-lg text-[10.5px] sm:text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                basis === 'rollover'
                  ? 'bg-emerald-500/18 text-emerald-300 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              Incl. Rollover
            </button>
          </div>

          <button
            type="button"
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((v) => !v)}
            className={`orbit-tap inline-flex items-center gap-1 h-8 px-2 sm:px-2.5 rounded-xl border text-[10.5px] sm:text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              filtersOpen || activeFilterCount > 0
                ? 'bg-emerald-500/14 border-emerald-500/35 text-emerald-300'
                : 'bg-orbit-bg border-white/8 text-slate-300 hover:text-white'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="font-mono-num tabular-nums text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-500/20">
                {activeFilterCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenPayday}
            className="text-[11px] sm:text-xs font-semibold text-emerald-400 hover:text-emerald-300 transition-colors cursor-pointer whitespace-nowrap"
          >
            Edit →
          </button>
        </div>
      </div>

      {/* Progressive Disclosure Filter Drawer (hidden at rest so basics breathe!) */}
      {(filtersOpen || activeFilterCount > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-orbit-bg/75 border border-white/8 orbit-enter-card">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `All (${counts.all})` },
                { id: 'over', label: `Over (${counts.over})` },
                { id: 'tight', label: `≥75% (${counts.tight})` },
                { id: 'unused', label: `Unused (${counts.unused})` },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setStatusFilter(p.id)}
                className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold font-mono-num tabular-nums border transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === p.id
                    ? p.id === 'over'
                      ? 'bg-rose-500/15 border-rose-500/40 text-rose-400'
                      : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                    : 'bg-orbit-card border-white/8 text-slate-400 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <select
              aria-label="Filter buckets by account"
              value={effectiveAccount}
              onChange={(e) => setSelectedAccount(e.target.value)}
              className="h-8 px-2.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-semibold text-slate-100 focus:border-emerald-500/50 focus:outline-none cursor-pointer max-w-[180px]"
            >
              <option value="ALL" className="bg-orbit-card">
                All Accounts ({accountOptions.length})
              </option>
              {accountOptions.map((acc) => (
                <option key={acc} value={acc} className="bg-orbit-card">
                  {shortLabel(acc, 24)}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter buckets by category"
              value={effectiveCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="h-8 px-2.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-semibold text-slate-100 focus:border-emerald-500/50 focus:outline-none cursor-pointer max-w-[170px]"
            >
              <option value="ALL" className="bg-orbit-card">
                All Categories ({categoryOptions.length})
              </option>
              {categoryOptions.map((cat) => (
                <option key={cat} value={cat} className="bg-orbit-card">
                  {cat}
                </option>
              ))}
            </select>

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelectedAccount('ALL');
                  setSelectedCategory('ALL');
                  setStatusFilter('all');
                }}
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-slate-300 cursor-pointer"
              >
                <X className="w-3 h-3" /> Reset
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Two-Panel Zero-Scroll Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-stretch">
        {/* LEFT PANEL: All Ring Cards (Zero Scroll!) */}
        <div className="xl:col-span-8 rounded-2xl bg-orbit-bg/75 border border-white/8 p-2.5 flex flex-col justify-between gap-2 min-w-0">
          {shownBuckets.length === 0 ? (
            <div className="py-12 px-4 flex flex-col items-center justify-center text-center gap-2">
              <p className="text-xs font-semibold text-slate-300">No buckets match these filters</p>
              <p className="text-[11px] text-slate-400">Try clearing the active Account, Category, or status filter.</p>
              <button
                type="button"
                onClick={() => {
                  setSelectedAccount('ALL');
                  setSelectedCategory('ALL');
                  setStatusFilter('all');
                }}
                className="mt-1 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[11px] font-bold cursor-pointer"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {shownBuckets.map((b) => {
                const iconStyle = getCategoryIcon(b.category, 'expense', 'w-4 h-4', customCategoryIcons);
                const stroke = b.over
                  ? '#F43F5E'
                  : b.isSinking
                  ? '#22D3EE'
                  : b.tight
                  ? '#F59E0B'
                  : b.unused
                  ? 'rgba(148,163,184,0.45)'
                  : '#10B981';
                const clamped = Math.min(100, Math.max(0, b.pct));
                const dash = `${(clamped / 100) * ringCirc} ${ringCirc}`;
                const statusTxt = b.over
                  ? `Over ${formatINR(Math.abs(b.left), true)}`
                  : b.isSinking
                  ? 'Covered'
                  : b.unused
                  ? `${formatINR(b.left, true)} unused`
                  : `${formatINR(b.left, true)} left`;

                return (
                  <button
                    key={b.id}
                    type="button"
                    onMouseEnter={() => setInspectedId(b.id)}
                    onFocus={() => setInspectedId(b.id)}
                    onClick={() => {
                      setInspectedId(b.id);
                      onSelectCategoryLedger(b.category);
                    }}
                    title={`${b.label}: Spent ${formatINR(b.spent)} of ${formatINR(b.pool)} (${b.account})`}
                    className={`rounded-xl border px-2.5 py-2 text-left transition-colors cursor-pointer min-w-0 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2 ${
                      b.over
                        ? 'bg-rose-500/10 border-rose-500/35 hover:border-rose-400/60'
                        : b.tight
                        ? 'bg-orbit-card border-amber-500/30 hover:border-amber-400/55'
                        : 'bg-orbit-card border-white/8 hover:border-emerald-500/40'
                    }`}
                  >
                    {/* Desktop: icon + text left, ring right | Mobile: icon + ring top row, text below */}
                    <div className="flex items-center justify-between sm:justify-start gap-2 min-w-0 sm:flex-1">
                      <span className={`shrink-0 ${b.over ? 'text-rose-400' : iconStyle.text}`}>
                        {iconStyle.icon}
                      </span>
                      <div className="hidden sm:block min-w-0 flex-1 space-y-0.5">
                        <div className="text-[11px] font-bold text-white leading-tight line-clamp-2">{b.label}</div>
                        <div
                          className={`text-[10px] font-mono-num tabular-nums font-bold leading-tight flex items-center gap-1 truncate ${
                            b.over
                              ? 'text-rose-400'
                              : b.isSinking
                              ? 'text-cyan-300'
                              : b.unused
                              ? 'text-slate-400'
                              : 'text-emerald-400'
                          }`}
                        >
                          <span className="truncate">{statusTxt}</span>
                          {b.viaCardSpent && b.viaCardSpent > 0 ? (
                            <span className="text-[8.5px] px-1 rounded bg-cyan-500/15 text-cyan-300 shrink-0">
                              CC
                            </span>
                          ) : null}
                        </div>
                      </div>

                      {/* Mobile ring */}
                      <div className="relative sm:hidden w-9 h-9 shrink-0 flex items-center justify-center">
                        <svg viewBox="0 0 38 38" className="w-9 h-9">
                          <circle cx="19" cy="19" r={ringR} fill="none" stroke="rgba(148,163,184,0.2)" strokeWidth="4" />
                          <circle
                            cx="19"
                            cy="19"
                            r={ringR}
                            fill="none"
                            stroke={stroke}
                            strokeWidth="4"
                            strokeLinecap="round"
                            strokeDasharray={dash}
                            transform="rotate(-90 19 19)"
                          />
                        </svg>
                        <span className={`absolute text-[9px] font-extrabold font-mono-num tabular-nums leading-none tracking-[-0.03em] translate-y-[0.5px] ${b.over ? 'text-rose-400' : 'text-white'}`}>
                          {b.pct}%
                        </span>
                      </div>
                    </div>

                    {/* Mobile text row */}
                    <div className="sm:hidden min-w-0 w-full">
                      <div className="text-[11px] font-bold text-white leading-tight line-clamp-2">{b.label}</div>
                      <div
                        className={`text-[10px] font-mono-num font-bold truncate ${
                          b.over
                            ? 'text-rose-400'
                            : b.isSinking
                            ? 'text-cyan-300'
                            : b.unused
                            ? 'text-slate-400'
                            : 'text-emerald-400'
                        }`}
                      >
                        {statusTxt}
                      </div>
                    </div>

                    {/* Desktop ring */}
                    <div className="relative hidden sm:flex w-[38px] h-[38px] shrink-0 items-center justify-center">
                      <svg viewBox="0 0 38 38" className="w-[38px] h-[38px]">
                        <circle cx="19" cy="19" r={ringR} fill="none" stroke="rgba(148,163,184,0.2)" strokeWidth="4" />
                        <circle
                          cx="19"
                          cy="19"
                          r={ringR}
                          fill="none"
                          stroke={stroke}
                          strokeWidth="4"
                          strokeLinecap="round"
                          strokeDasharray={dash}
                          transform="rotate(-90 19 19)"
                        />
                      </svg>
                      <span className={`absolute text-[9px] font-extrabold font-mono-num tabular-nums leading-none tracking-[-0.03em] translate-y-[0.5px] ${b.over ? 'text-rose-400' : 'text-white'}`}>
                        {b.pct}%
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Slim Live Inspector Strip */}
          {inspected && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-orbit-card border border-white/8 text-[10.5px] text-slate-400">
              <span className="min-w-0 truncate">
                <strong className="text-white">{inspected.label}</strong>
                {' · '}
                {shortLabel(inspected.account, 22)}
                {' · '}
                {inspected.category}
                {inspected.viaCardSpent && inspected.viaCardSpent > 0 ? (
                  <span className="ml-1.5 text-cyan-300 font-semibold">
                    {formatINR(inspected.viaCardSpent, true)} via CC
                  </span>
                ) : null}
              </span>
              <span className="font-mono-num shrink-0">
                Spent <strong className="text-white">{formatINR(inspected.spent, true)}</strong> of{' '}
                <strong className="text-white">{formatINR(inspected.pool, true)}</strong>
                {basis === 'rollover' && inspected.carryIn > 0
                  ? ` (${formatINR(inspected.allocated, true)} + ${formatINR(inspected.carryIn, true)} roll)`
                  : ''}
              </span>
            </div>
          )}
        </div>

        {/* RIGHT PANEL: Used Amount Details (Category | Account) */}
        <aside
          aria-label="Used Amount Details"
          className="xl:col-span-4 rounded-2xl bg-orbit-bg/75 border border-white/8 p-4 flex flex-col gap-3 min-w-0"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h4 className="text-[14px] font-bold text-white flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-emerald-400 shrink-0" />
                Used Amount Details
              </h4>
              <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                {detailMode === 'category'
                  ? `${formatINR(summary.spent, true)} across categories`
                  : `${rightRows.length} accounts · bank check`}
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Used amount breakdown mode"
              className="flex items-center gap-0.5 p-0.5 rounded-lg bg-orbit-card border border-white/8 shrink-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={detailMode === 'category'}
                onClick={() => changeDetailMode('category')}
                className={`px-2 py-1 rounded-md text-[10.5px] font-semibold transition-colors cursor-pointer ${
                  detailMode === 'category'
                    ? 'bg-emerald-500/18 text-emerald-300'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Category
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={detailMode === 'account'}
                onClick={() => changeDetailMode('account')}
                className={`px-2 py-1 rounded-md text-[10.5px] font-semibold transition-colors cursor-pointer ${
                  detailMode === 'account'
                    ? 'bg-emerald-500/18 text-emerald-300'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Account
              </button>
            </div>
          </div>

          <div className="flex-1 flex flex-col justify-between gap-2">
            {rightRows.map((row) => {
              const isSelected =
                detailMode === 'category'
                  ? effectiveCategory === row.key
                  : effectiveAccount === row.key;
              const catIco =
                detailMode === 'category'
                  ? getCategoryIcon(row.key, 'expense', 'w-4 h-4', customCategoryIcons)
                  : null;
              const accBadge =
                detailMode === 'account'
                  ? getAccountBadge(row.key, 'w-4 h-4', customAccountIcons)
                  : null;

              return (
                <button
                  key={row.key}
                  type="button"
                  onClick={() => {
                    if (detailMode === 'category') {
                      setSelectedCategory((cur) => (cur === row.key ? 'ALL' : row.key));
                    } else {
                      setSelectedAccount((cur) => (cur === row.key ? 'ALL' : row.key));
                    }
                  }}
                  className={`flex items-center gap-2.5 px-2 py-1.5 -mx-2 rounded-xl border text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-500/12 border-emerald-500/35'
                      : 'border-transparent hover:bg-orbit-card'
                  }`}
                >
                  {detailMode === 'category' && catIco ? (
                    <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${catIco.bg} ${catIco.text}`}>
                      {catIco.icon}
                    </span>
                  ) : (
                    accBadge && (
                      <span
                        className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                        style={{ backgroundColor: accBadge.bg, color: accBadge.color }}
                      >
                        {accBadge.icon}
                      </span>
                    )
                  )}
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-bold text-white truncate">
                        {shortLabel(row.key, 22)}
                      </span>
                      <span className="flex items-baseline gap-2 font-mono-num shrink-0">
                        <span className="text-xs font-extrabold text-white">
                          {formatINR(row.spent, true)}
                        </span>
                        <span className="text-[10.5px] text-slate-400 w-8 text-right">
                          {row.share}%
                        </span>
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-500/18 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${row.spent > 0 ? Math.max(3, row.share) : 0}%`,
                          backgroundColor: row.barColor,
                        }}
                      />
                    </div>
                    {detailMode === 'account' && row.bank !== undefined && (
                      <div className="flex items-center justify-between text-[9.5px] font-mono-num text-slate-400">
                        <span>Bank: {formatINR(row.bank, true)}</span>
                        {row.shortfall > 0 ? (
                          <span className="text-amber-300 font-bold">
                            Short {formatINR(row.shortfall, true)}
                          </span>
                        ) : (
                          <span className="text-emerald-400 font-bold">Covered</span>
                        )}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Soft Emerald Total Used Footer Bar */}
          <div className="rounded-xl bg-emerald-500/12 border border-emerald-500/30 px-3.5 py-2.5 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-white">Total Used</span>
              <span className="text-sm font-extrabold font-mono-num text-white">
                {formatINR(summary.spent, true)} ({summary.usedPct}%)
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-mono-num text-slate-300">
              <span>
                {basis === 'rollover'
                  ? `Pool ${formatINR(summary.pool, true)} · Left ${formatINR(summary.left, true)}`
                  : `Plan ${formatINR(summary.pool, true)} · Left ${formatINR(summary.left, true)}`}
              </span>
              {shortfallVsBank > 0 ? (
                <span className="px-2 py-0.5 rounded-full bg-amber-500/18 border border-amber-500/35 text-amber-300 font-bold text-[9.5px]">
                  Short {formatINR(shortfallVsBank, true)} vs bank
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full bg-orbit-card border border-emerald-500/30 text-emerald-400 font-bold text-[9.5px]">
                  Bank {formatINR(bankTotal, true)}
                </span>
              )}
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
};
