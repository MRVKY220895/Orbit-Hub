import React, { useMemo, useState } from 'react';
import {
  CreditCard,
  Layers,
  List,
  PieChart as PieChartIcon,
} from 'lucide-react';
import { getCategoryIcon } from '../../icons';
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
type ChartMode = 'bar' | 'pie';

const BASIS_PREF_KEY = 'orbit_bucket_basis_v1';
const CHART_PREF_KEY = 'orbit_bucket_chart_v1';
const PIE_PALETTE = ['#10B981', '#06B6D4', '#818CF8', '#F59E0B', '#F43F5E', '#14B8A6', '#0EA5E9', '#FB923C'];

function shortAccountLabel(name: string): string {
  const clean = name.trim();
  return clean.length > 16 ? `${clean.slice(0, 15)}…` : clean;
}

export const BucketUsageSection: React.FC<BucketUsageSectionProps> = ({
  activeMonth,
  allActiveEnvelopes,
  accounts,
  customCategoryIcons,
  onSelectCategoryLedger,
  onOpenPayday,
}) => {
  const [basis, setBasis] = useState<BasisMode>(() =>
    localStorage.getItem(BASIS_PREF_KEY) === 'rollover' ? 'rollover' : 'month'
  );
  const [chartMode, setChartMode] = useState<ChartMode>(() =>
    localStorage.getItem(CHART_PREF_KEY) === 'pie' ? 'pie' : 'bar'
  );
  const [selectedAccount, setSelectedAccount] = useState<string>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  const changeBasis = (next: BasisMode) => {
    setBasis(next);
    localStorage.setItem(BASIS_PREF_KEY, next);
  };

  const changeChartMode = (next: ChartMode) => {
    setChartMode(next);
    localStorage.setItem(CHART_PREF_KEY, next);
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

  const filtered = useMemo(() => {
    const list = allActiveEnvelopes.filter(
      (e) =>
        (effectiveAccount === 'ALL' || e.account === effectiveAccount) &&
        (effectiveCategory === 'ALL' || e.category === effectiveCategory)
    );
    return [...list].sort((a, b) => {
      const pA = basis === 'month' ? a.allocated : a.allocated + a.carryIn;
      const pB = basis === 'month' ? b.allocated : b.allocated + b.carryIn;
      const pctA = pA > 0 ? a.spent / pA : a.spent > 0 ? 999 : 0;
      const pctB = pB > 0 ? b.spent / pB : b.spent > 0 ? 999 : 0;
      return pctB - pctA || b.spent - a.spent;
    });
  }, [allActiveEnvelopes, effectiveAccount, effectiveCategory, basis]);

  const summary = useMemo(() => {
    const plan = filtered.reduce((s, e) => s + e.allocated, 0);
    const carryIn = filtered.reduce((s, e) => s + e.carryIn, 0);
    const pool = basis === 'month' ? plan : plan + carryIn;
    const spent = filtered.reduce((s, e) => s + e.spent, 0);
    const cc = filtered.reduce((s, e) => s + (e.viaCardSpent || 0), 0);
    const left = pool - spent;
    const pct = pool > 0 ? Math.round((spent / pool) * 100) : 0;
    const overCount = filtered.filter((e) => {
      const p = basis === 'month' ? e.allocated : e.allocated + e.carryIn;
      return e.spent > p && e.statusKind !== 'sinking_covered';
    }).length;
    return {
      plan: Math.round(plan * 100) / 100,
      carryIn: Math.round(carryIn * 100) / 100,
      pool: Math.round(pool * 100) / 100,
      spent: Math.round(spent * 100) / 100,
      cc: Math.round(cc * 100) / 100,
      left: Math.round(left * 100) / 100,
      pct,
      overCount,
    };
  }, [filtered, basis]);

  // Right section grouping adapts cleanly to active dropdowns
  const groupKind: 'account' | 'category' | 'bucket' =
    effectiveAccount === 'ALL' ? 'account' : effectiveCategory === 'ALL' ? 'category' : 'bucket';

  const graphItems = useMemo(() => {
    const map = new Map<string, { label: string; pool: number; spent: number; cc: number }>();
    for (const e of filtered) {
      const key =
        groupKind === 'account' ? e.account : groupKind === 'category' ? e.category : e.label;
      const cur = map.get(key) || { label: key, pool: 0, spent: 0, cc: 0 };
      cur.pool += basis === 'month' ? e.allocated : e.allocated + e.carryIn;
      cur.spent += e.spent;
      cur.cc += e.viaCardSpent || 0;
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.spent - a.spent || b.pool - a.pool);
  }, [filtered, groupKind, basis]);

  const pieModel = useMemo(() => {
    const active = graphItems.filter((g) => g.spent > 0);
    const total = Math.max(
      1,
      active.reduce((s, g) => s + g.spent, 0)
    );
    const r = 64;
    const circ = 2 * Math.PI * r;
    let offset = 0;
    const segments = active.map((g, idx) => {
      const frac = g.spent / total;
      const len = Math.max(2, frac * circ);
      const seg = {
        ...g,
        color: PIE_PALETTE[idx % PIE_PALETTE.length],
        dashArray: `${len} ${Math.max(0, circ - len)}`,
        dashOffset: -offset,
        share: Math.round(frac * 100),
      };
      offset += frac * circ;
      return seg;
    });
    return { r, segments, hasSpend: active.length > 0 };
  }, [graphItems]);

  // Real Bank Cash vs Plan Left reconciliation
  const bankTotal = useMemo(() => {
    if (effectiveAccount === 'ALL') {
      return accountOptions.reduce((s, acc) => s + (bankBalMap.get(acc) ?? 0), 0);
    }
    return bankBalMap.get(effectiveAccount) ?? 0;
  }, [effectiveAccount, accountOptions, bankBalMap]);

  const shortfallVsBank = Math.round(Math.max(0, summary.left - bankTotal) * 100) / 100;

  if (allActiveEnvelopes.length === 0) return null;

  const handleGraphClick = (label: string) => {
    if (groupKind === 'account') {
      setSelectedAccount((cur) => (cur === label ? 'ALL' : label));
    } else if (groupKind === 'category') {
      setSelectedCategory((cur) => (cur === label ? 'ALL' : label));
    }
  };

  const isOver = summary.left < 0;

  return (
    <section
      aria-label={`Bucket Usage and Remaining for ${formatMonthLabel(activeMonth)}`}
      className="rounded-2xl bg-orbit-card border border-white/8 p-4 sm:p-5 space-y-3.5"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/12 border border-emerald-500/25 flex items-center justify-center text-emerald-400 shrink-0">
            <Layers className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-white truncate">
              Bucket Usage &amp; Remaining ({formatMonthLabel(activeMonth)})
            </h3>
            <p className="text-[11px] text-slate-400 truncate">
              {basis === 'month'
                ? 'Fixed two-section view · This month’s plan only'
                : `Fixed two-section view · Incl. prior rollover (+${formatINR(summary.carryIn, true)} carry-in)`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {/* Option 1: This Month vs Incl. Rollover */}
          <div
            role="tablist"
            aria-label="Bucket budget basis"
            className="flex items-center gap-0.5 p-0.5 rounded-xl bg-orbit-bg border border-white/8"
          >
            <button
              type="button"
              role="tab"
              aria-selected={basis === 'month'}
              onClick={() => changeBasis('month')}
              className={`orbit-tap px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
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
              className={`orbit-tap px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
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
            onClick={onOpenPayday}
            className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 transition-colors cursor-pointer whitespace-nowrap"
          >
            Edit Plan →
          </button>
        </div>
      </div>

      {/* Two Fixed-Height Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
        {/* LEFT SECTION: Account & Category Dropdowns + Fixed Scrollable Details */}
        <div className="lg:col-span-7 rounded-xl bg-orbit-bg/85 border border-white/8 p-3.5 flex flex-col gap-2.5 lg:h-[430px] min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-white inline-flex items-center gap-1.5">
              <List className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              Account &amp; Category Details
            </span>
            <span className="text-[11px] font-mono-num text-slate-400 shrink-0">
              {filtered.length} bucket{filtered.length === 1 ? '' : 's'}
              {summary.overCount > 0 && (
                <span className="text-rose-400 font-semibold"> · {summary.overCount} over</span>
              )}
            </span>
          </div>

          {/* Dropdown Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="space-y-1 min-w-0">
              <label
                htmlFor="bucket-account-filter"
                className="block text-[9.5px] font-bold uppercase tracking-wider text-slate-500"
              >
                Account
              </label>
              <select
                id="bucket-account-filter"
                aria-label="Filter buckets by account"
                value={effectiveAccount}
                onChange={(e) => setSelectedAccount(e.target.value)}
                className="w-full h-8.5 px-2.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-semibold text-slate-100 focus:border-emerald-500/50 focus:outline-none cursor-pointer"
              >
                <option value="ALL" className="bg-orbit-card">
                  All Accounts ({accountOptions.length})
                </option>
                {accountOptions.map((acc) => (
                  <option key={acc} value={acc} className="bg-orbit-card">
                    {acc}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1 min-w-0">
              <label
                htmlFor="bucket-category-filter"
                className="block text-[9.5px] font-bold uppercase tracking-wider text-slate-500"
              >
                Category
              </label>
              <select
                id="bucket-category-filter"
                aria-label="Filter buckets by category"
                value={effectiveCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full h-8.5 px-2.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-semibold text-slate-100 focus:border-emerald-500/50 focus:outline-none cursor-pointer"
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
            </div>
          </div>

          {/* Selection Equation Strip */}
          <div className="grid grid-cols-3 gap-2 rounded-lg bg-orbit-card border border-white/6 px-3 py-2">
            <div className="min-w-0">
              <span className="block text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
                {basis === 'month' ? 'Plan' : 'Pool'}
              </span>
              <span className="block text-sm font-extrabold font-mono-num text-white truncate">
                {formatINR(summary.pool, true)}
              </span>
              {basis === 'rollover' && summary.carryIn > 0 && (
                <span className="block text-[9.5px] font-mono-num text-slate-400 truncate">
                  {formatINR(summary.plan, true)} + {formatINR(summary.carryIn, true)} roll
                </span>
              )}
            </div>
            <div className="min-w-0 text-center">
              <span className="block text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
                Spent
              </span>
              <span className="block text-sm font-extrabold font-mono-num text-slate-100 truncate">
                {formatINR(summary.spent, true)}
              </span>
              {summary.cc > 0 && (
                <span className="block text-[9.5px] font-mono-num text-cyan-300 truncate">
                  {formatINR(summary.cc, true)} via CC
                </span>
              )}
            </div>
            <div className="min-w-0 text-right">
              <span
                className={`block text-[9.5px] font-bold uppercase tracking-wider ${
                  isOver ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {isOver ? 'Over' : 'Left'}
              </span>
              <span
                className={`block text-sm font-extrabold font-mono-num truncate ${
                  isOver ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {isOver ? `-${formatINR(Math.abs(summary.left), true)}` : formatINR(summary.left, true)}
              </span>
              <span className="block text-[9.5px] font-mono-num text-slate-400">
                {summary.pct}% used
              </span>
            </div>
          </div>

          {/* Fixed-Height Scrollable Bucket Details */}
          <div
            aria-label="Scrollable bucket details"
            className="flex-1 min-h-0 max-h-[290px] lg:max-h-none overflow-y-auto pr-1 space-y-1.5"
          >
            {filtered.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                No buckets match this Account + Category pair.
              </div>
            ) : (
              filtered.map((env) => {
                const pool = basis === 'month' ? env.allocated : env.allocated + env.carryIn;
                const left = pool - env.spent;
                const isSinking = env.statusKind === 'sinking_covered';
                const over = left < 0 && !isSinking;
                const pct = pool > 0 ? Math.round((env.spent / pool) * 100) : env.spent > 0 ? 100 : 0;
                const cc = env.viaCardSpent || 0;
                const bank = Math.max(0, env.spent - cc);
                const bankW = pool > 0 ? Math.min(100, (bank / pool) * 100) : 0;
                const ccW = pool > 0 ? Math.min(Math.max(0, 100 - bankW), (cc / pool) * 100) : 0;
                const iconStyle = getCategoryIcon(env.category, 'expense', 'w-3.5 h-3.5', customCategoryIcons);

                return (
                  <button
                    key={env.id}
                    type="button"
                    onClick={() => onSelectCategoryLedger(env.category)}
                    className={`w-full rounded-lg bg-orbit-card border p-2.5 text-left space-y-1.5 transition-colors cursor-pointer hover:border-emerald-500/40 ${
                      over ? 'border-rose-500/35' : 'border-white/6'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0 flex-1">
                        <span
                          className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 mt-0.5 ${iconStyle.bg} ${iconStyle.text}`}
                        >
                          {iconStyle.icon}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-white truncate">{env.label}</div>
                          <div className="flex flex-wrap items-center gap-1 mt-0.5">
                            <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-white/6 text-slate-400">
                              {env.category}
                            </span>
                            {effectiveAccount === 'ALL' && (
                              <span className="text-[9.5px] text-slate-500 truncate">
                                {shortAccountLabel(env.account)}
                              </span>
                            )}
                            {basis === 'rollover' && env.carryIn > 0 && (
                              <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-indigo-500/12 text-indigo-300 font-mono-num">
                                +{formatINR(env.carryIn, true)} roll
                              </span>
                            )}
                            {env.cycleMonths && env.cycleMonths > 1 && (
                              <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-cyan-500/12 text-cyan-300">
                                {env.cycleMonths}M cycle
                              </span>
                            )}
                            {cc > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-[9.5px] px-1.5 py-0.5 rounded bg-cyan-500/12 text-cyan-300 font-mono-num">
                                <CreditCard className="w-2.5 h-2.5" /> {formatINR(cc, true)}
                              </span>
                            )}
                            {isSinking && (
                              <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 font-semibold">
                                Cycle Covered
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0 font-mono-num">
                        <div
                          className={`text-xs font-bold ${
                            over ? 'text-rose-400' : isSinking ? 'text-cyan-300' : 'text-emerald-400'
                          }`}
                        >
                          {over
                            ? `Over ${formatINR(Math.abs(left), true)}`
                            : isSinking
                            ? 'Covered'
                            : `${formatINR(left, true)} left`}
                        </div>
                        <div className="text-[10px] text-slate-400">{pct}%</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-slate-500/18 overflow-hidden flex">
                        <div
                          className={`h-full ${
                            over
                              ? 'bg-rose-500'
                              : isSinking
                              ? 'bg-cyan-400'
                              : pct >= 80
                              ? 'bg-amber-400'
                              : 'bg-emerald-500'
                          }`}
                          style={{ width: `${over ? 100 : bankW}%` }}
                        />
                        {!over && ccW > 0 && (
                          <div className="h-full bg-cyan-400" style={{ width: `${ccW}%` }} />
                        )}
                      </div>
                      <span className="text-[10px] font-mono-num text-slate-400 shrink-0">
                        {formatINR(env.spent, true)} / {formatINR(pool, true)}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT SECTION: Utilisation & Graph (Bar | Pie) */}
        <div className="lg:col-span-5 rounded-xl bg-orbit-bg/85 border border-white/8 p-3.5 flex flex-col gap-2.5 lg:h-[430px] min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <span className="text-xs font-bold text-white inline-flex items-center gap-1.5">
                <PieChartIcon className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                Utilisation &amp; Graph
              </span>
              <p className="text-[10.5px] text-slate-400 truncate mt-0.5">
                {groupKind === 'account'
                  ? 'By Account · Click to filter left'
                  : groupKind === 'category'
                  ? `By Category in ${shortAccountLabel(effectiveAccount)}`
                  : `Buckets in ${effectiveCategory}`}
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Bucket chart type"
              className="flex items-center gap-0.5 p-0.5 rounded-lg bg-orbit-card border border-white/8 shrink-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={chartMode === 'bar'}
                onClick={() => changeChartMode('bar')}
                className={`px-2.5 py-1 rounded-md text-[10.5px] font-semibold transition-colors cursor-pointer ${
                  chartMode === 'bar'
                    ? 'bg-emerald-500/18 text-emerald-300'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Bar
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={chartMode === 'pie'}
                onClick={() => changeChartMode('pie')}
                className={`px-2.5 py-1 rounded-md text-[10.5px] font-semibold transition-colors cursor-pointer ${
                  chartMode === 'pie'
                    ? 'bg-emerald-500/18 text-emerald-300'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Pie
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500" /> Bank / UPI
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-cyan-400" /> Via CC
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-500" /> Over
            </span>
          </div>

          {/* Graph Host */}
          {graphItems.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-500 py-8">
              No data to chart.
            </div>
          ) : chartMode === 'bar' ? (
            <div className="flex-1 min-h-0 max-h-[260px] lg:max-h-none overflow-y-auto pr-1 space-y-2.5">
              {graphItems.map((g) => {
                const pct = g.pool > 0 ? Math.round((g.spent / g.pool) * 100) : g.spent > 0 ? 100 : 0;
                const over = g.spent > g.pool;
                const bank = Math.max(0, g.spent - g.cc);
                const bW = g.pool > 0 ? Math.min(100, (bank / g.pool) * 100) : 0;
                const cW = g.pool > 0 ? Math.min(Math.max(0, 100 - bW), (g.cc / g.pool) * 100) : 0;
                const clickable = groupKind !== 'bucket';

                return (
                  <button
                    key={g.label}
                    type="button"
                    disabled={!clickable}
                    onClick={() => handleGraphClick(g.label)}
                    className={`w-full text-left space-y-1 group ${clickable ? 'cursor-pointer' : 'cursor-default'}`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-slate-200 truncate group-hover:text-emerald-300 transition-colors">
                        {g.label}
                      </span>
                      <span className="font-mono-num text-slate-400 shrink-0">
                        {formatINR(g.spent, true)} / {formatINR(g.pool, true)} ·{' '}
                        <strong
                          className={
                            over ? 'text-rose-400' : pct >= 80 ? 'text-amber-300' : 'text-emerald-400'
                          }
                        >
                          {pct}%
                        </strong>
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-500/18 overflow-hidden flex">
                      <div
                        className={`h-full transition-all duration-200 ${
                          over ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-400' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${over ? 100 : bW}%` }}
                      />
                      {!over && cW > 0 && (
                        <div className="h-full bg-cyan-400 transition-all duration-200" style={{ width: `${cW}%` }} />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-3">
              {pieModel.hasSpend ? (
                <>
                  <div className="relative w-42 h-42 shrink-0 flex items-center justify-center">
                    <svg viewBox="0 0 164 164" className="w-42 h-42" role="img" aria-label="Bucket utilisation pie chart">
                      <circle
                        cx="82"
                        cy="82"
                        r={pieModel.r}
                        fill="none"
                        stroke="rgba(148,163,184,0.18)"
                        strokeWidth="18"
                      />
                      {pieModel.segments.map((seg) => (
                        <circle
                          key={seg.label}
                          cx="82"
                          cy="82"
                          r={pieModel.r}
                          fill="none"
                          stroke={seg.color}
                          strokeWidth="18"
                          strokeDasharray={seg.dashArray}
                          strokeDashoffset={seg.dashOffset}
                          transform="rotate(-90 82 82)"
                          className={groupKind !== 'bucket' ? 'cursor-pointer' : ''}
                          onClick={() => handleGraphClick(seg.label)}
                        />
                      ))}
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-4">
                      <span
                        className={`text-2xl font-extrabold font-mono-num leading-none ${
                          isOver ? 'text-rose-400' : 'text-white'
                        }`}
                      >
                        {summary.pct}%
                      </span>
                      <span className="text-[10px] font-medium text-slate-400 mt-1">
                        {isOver ? 'Over plan' : `of ${formatINR(summary.pool, true)}`}
                      </span>
                    </div>
                  </div>

                  <div className="w-full max-h-[116px] overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1 pr-1 text-[11px]">
                    {pieModel.segments.map((seg) => (
                      <button
                        key={seg.label}
                        type="button"
                        disabled={groupKind === 'bucket'}
                        onClick={() => handleGraphClick(seg.label)}
                        className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg hover:bg-orbit-card transition-colors text-left cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5 min-w-0">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: seg.color }}
                          />
                          <span className="truncate text-slate-200">{seg.label}</span>
                        </span>
                        <span className="font-mono-num text-slate-400 shrink-0">{seg.share}%</span>
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-xs text-slate-500 py-6">No spend recorded for this selection yet.</p>
              )}
            </div>
          )}

          {/* Real Bank Cash vs Plan Reconciliation Footer */}
          <div className="pt-2.5 border-t border-white/8 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="text-slate-400">
              Bank Balance:{' '}
              <strong className="font-mono-num text-white">{formatINR(bankTotal, true)}</strong>
            </span>
            {shortfallVsBank > 0 ? (
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/14 border border-amber-500/32 text-amber-300 font-mono-num font-bold text-[10.5px]">
                Short {formatINR(shortfallVsBank, true)} vs bank
              </span>
            ) : isOver ? (
              <span className="px-2.5 py-0.5 rounded-full bg-rose-500/14 border border-rose-500/32 text-rose-400 font-mono-num font-bold text-[10.5px]">
                Over plan by {formatINR(Math.abs(summary.left), true)}
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/14 border border-emerald-500/32 text-emerald-300 font-bold text-[10.5px]">
                Cash covers plan
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
