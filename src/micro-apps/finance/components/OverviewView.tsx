import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  Tooltip,
  XAxis,
} from 'recharts';
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  Sparkles,
  Layers,
  ArrowRight,
  CheckCircle2,
  Clock,
  Zap,
  CalendarClock,
  LayoutGrid,
  List,
  PieChart,
  ChevronDown,
  ChevronRight,
  AlertCircle,
} from 'lucide-react';
import {
  computeEnvelopeMonthStatus,
  createDefaultPaydayPlan,
  formatINR,
  formatMonthLabel,
  getMonthKey,
  type ComputedAccount,
} from '../store';
import { getAccountBadge, getCategoryIcon } from '../icons';
import { describeDateRange, type DateRangeFilter } from './DateRangeBar';
import type { BillFrequency, CategoryBudget, CustomIconConfig, PaydayPlan, RecurringBillConfig, Transaction } from '../types';

const BILL_FREQ_MONTHS: Record<BillFrequency, number> = {
  monthly: 1,
  bimonthly: 2,
  quarterly: 3,
  'half-yearly': 6,
  yearly: 12,
};

interface OverviewViewProps {
  transactions: Transaction[];
  allTransactions: Transaction[];
  accounts: ComputedAccount[];
  paydayPlan?: PaydayPlan;
  budgets?: CategoryBudget[];
  recurringBills?: RecurringBillConfig[];
  dateRange: DateRangeFilter;
  customCategoryIcons?: Record<string, CustomIconConfig>;
  customAccountIcons?: Record<string, CustomIconConfig>;
  onEditTransaction: (t: Transaction) => void;
  onViewAllTransactions: () => void;
  onOpenPayday: () => void;
  onQuickAddPreset: (category: string, account: string) => void;
  onQuickPayBill: (account: string, category: string, amount: number, notes: string, subCategory?: string) => void;
  onPayRecurringBill?: (bill: RecurringBillConfig, activeMonth: string) => void;
  onSelectAccountLedger: (accountName: string) => void;
  onSelectCategoryLedger: (category: string) => void;
}

const QUICK_PRESETS = [
  { label: 'Veggies', category: 'Food', account: '' },
  { label: 'Grocery', category: 'Food', account: '' },
  { label: 'Milk', category: 'Food', account: '' },
  { label: 'Petrol', category: 'Transport', account: '' },
  { label: 'Entertainment', category: 'Entertainment', account: '' },
];

export const OverviewView: React.FC<OverviewViewProps> = ({
  transactions,
  allTransactions,
  accounts,
  paydayPlan: incomingPlan,
  budgets = [],
  recurringBills = [],
  dateRange,
  customCategoryIcons,
  customAccountIcons,
  onEditTransaction,
  onViewAllTransactions,
  onOpenPayday,
  onQuickAddPreset,
  onQuickPayBill,
  onPayRecurringBill,
  onSelectAccountLedger,
  onSelectCategoryLedger,
}) => {
  const plan = incomingPlan || createDefaultPaydayPlan();
  const [showAllEnvelopes, setShowAllEnvelopes] = useState(false);
  const [expandedOverviewAccounts, setExpandedOverviewAccounts] = useState<Record<string, boolean>>({});
  const [showActivityBudgetBadges, setShowActivityBudgetBadges] = useState(true);
  const [envViewMode, setEnvViewMode] = useState<'pie' | 'compact' | 'table'>(() => {
    const saved = localStorage.getItem('orbit_overview_env_view');
    return saved === 'compact' || saved === 'table' ? saved : 'pie';
  });
  const [envFilter, setEnvFilter] = useState<'all' | 'daily' | 'tight' | 'unused'>('all');

  const changeEnvViewMode = (mode: 'pie' | 'compact' | 'table') => {
    setEnvViewMode(mode);
    localStorage.setItem('orbit_overview_env_view', mode);
  };

  const activeMonth =
    dateRange.preset === 'month' && dateRange.month
      ? dateRange.month
      : getMonthKey(allTransactions[0]?.timestamp || new Date().toISOString());

  // Previous month key for Month-over-Month delta badges
  const prevMonthKey = useMemo(() => {
    const [y, m] = activeMonth.split('-').map(Number);
    const d = new Date(y, (m || 1) - 2, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }, [activeMonth]);

  const stats = useMemo(() => {
    let income = 0;
    let expense = 0;
    let transfers = 0;
    const catTotals = new Map<string, number>();

    for (const t of transactions) {
      if (t.type === 'income') income += t.amount;
      else if (t.type === 'expense') {
        expense += t.amount;
        catTotals.set(t.category, (catTotals.get(t.category) || 0) + t.amount);
      } else {
        transfers += t.amount;
      }
    }

    // Previous month comparison
    let prevIncome = 0;
    let prevExpense = 0;
    for (const t of allTransactions) {
      if (getMonthKey(t.timestamp) !== prevMonthKey) continue;
      if (t.type === 'income') prevIncome += t.amount;
      else if (t.type === 'expense') prevExpense += t.amount;
    }

    const net = income - expense;
    const savingsRate = income > 0 ? Math.round((net / income) * 100) : 0;
    const incomeDeltaPct = prevIncome > 0 ? Math.round(((income - prevIncome) / prevIncome) * 100) : null;
    const expenseDeltaPct = prevExpense > 0 ? Math.round(((expense - prevExpense) / prevExpense) * 100) : null;

    const topCategories = Array.from(catTotals.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    return { income, expense, transfers, net, savingsRate, incomeDeltaPct, expenseDeltaPct, topCategories };
  }, [transactions, allTransactions, prevMonthKey]);

  // Budget & Envelope Usage (rollover-aware!) + Upcoming Unpaid Recurring Bills
  const envelopeSummary = useMemo(() => {
    const items = plan.envelopes
      .map((e) => {
        const status = computeEnvelopeMonthStatus(plan, e.id, activeMonth, allTransactions);
        return { ...e, ...status };
      })
      .filter((e) => e.allocated > 0 || e.carryIn > 0 || e.spent > 0);

    const totalBudget = items.reduce((s, i) => s + i.allocated + i.carryIn, 0);
    const totalUsed = items.reduce((s, i) => s + i.spent, 0);
    const totalRemaining = Math.max(0, totalBudget - totalUsed);
    const usagePct = totalBudget > 0 ? Math.min(100, (totalUsed / totalBudget) * 100) : 0;

    const completed = new Set(plan.completedTransfers[activeMonth] || []);
    const transferDestAccounts = new Set(
      plan.envelopes
        .filter((e) => e.mode === 'transfer' && e.account !== plan.hubAccount && e.amount > 0)
        .map((e) => e.account)
    );
    const pendingTransfers = Array.from(transferDestAccounts).filter(
      (acc) => !completed.has(`transfer::${acc}`)
    ).length;

    const allActiveEnvelopes = [...items].sort((a, b) => b.pct - a.pct);

    // Upcoming unpaid bills strictly synced with Bills & Goals (recurringBills)
    const [, moStr] = activeMonth.split('-');
    const activeMoNum = parseInt(moStr, 10) || new Date().getMonth() + 1;

    const isBillPaid = (bill: RecurringBillConfig) => {
      if (bill.paidMonths?.[activeMonth]) return true;
      const cLow = bill.category.trim().toLowerCase();
      const sLow = (bill.subCategory || '').trim().toLowerCase();
      const nLow = bill.name.trim().toLowerCase();
      for (const t of allTransactions) {
        if (t.deletedAt || t.type !== 'expense') continue;
        if (getMonthKey(t.timestamp) !== activeMonth) continue;
        const tCat = t.category.trim().toLowerCase();
        const tSub = (t.subCategory || '').trim().toLowerCase();
        const tNotes = (t.notes || '').trim().toLowerCase();
        if (sLow) {
          if (tCat === cLow && tSub === sLow) return true;
          if (!tSub && tCat === sLow) return true;
          if (!tSub && tCat === cLow && tNotes && (tNotes.includes(sLow) || (nLow.length >= 3 && tNotes.includes(nLow)))) {
            return true;
          }
        } else {
          if (nLow && nLow === cLow && tCat === cLow) return true;
          if (nLow && (tCat === nLow || tSub === nLow)) return true;
          if (tCat === cLow && nLow.length >= 3 && tNotes.includes(nLow)) return true;
        }
      }
      return false;
    };

    const upcomingBills = recurringBills
      .filter((b) => {
        const payable =
          b.shareMode === 'family-pays-installment'
            ? b.installmentAmount ?? b.myShareAmount ?? b.amount
            : b.amount;
        if (payable <= 0) return false;
        const interval = BILL_FREQ_MONTHS[b.frequency] || 1;
        const anchor = b.anchorMonth || 1;
        const dueThisMonth =
          b.shareMode === 'family-pays-installment'
            ? true
            : interval === 1 || ((activeMoNum - anchor) % interval + interval) % interval === 0;
        if (!dueThisMonth) return false;
        return !isBillPaid(b);
      })
      .map((b) => {
        const payable =
          b.shareMode === 'family-pays-installment'
            ? b.installmentAmount ?? b.myShareAmount ?? b.amount
            : b.amount;
        return {
          id: b.id,
          label: b.name,
          category: b.category,
          subCategory: b.subCategory,
          account: b.account || accounts[0]?.name || '',
          allocated: payable,
          sharedWith: b.sharedWith,
          shareMode: b.shareMode,
          config: b,
        };
      })
      .sort((a, b) => b.allocated - a.allocated)
      .slice(0, 5);

    return {
      totalBudget,
      totalUsed,
      totalRemaining,
      usagePct,
      pendingTransfers,
      allActiveEnvelopes,
      upcomingBills,
    };
  }, [allTransactions, plan, activeMonth, recurringBills, accounts]);

  const spendSparkline = useMemo(() => {
    const map = new Map<string, { day: string; spend: number }>();
    const expenses = [...transactions]
      .filter((t) => t.type === 'expense')
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    for (const t of expenses) {
      const d = new Date(t.timestamp);
      const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      const prev = map.get(label) || { day: label, spend: 0 };
      prev.spend += t.amount;
      map.set(label, prev);
    }
    return Array.from(map.values()).slice(-14);
  }, [transactions]);

  const totalNetWorth = useMemo(() => accounts.reduce((sum, a) => sum + a.balance, 0), [accounts]);
  const savingsTotal = useMemo(
    () => accounts.filter((a) => a.group === 'savings').reduce((s, a) => s + a.balance, 0),
    [accounts]
  );
  const liquidTotal = totalNetWorth - savingsTotal;

  return (
    <div className="space-y-5">
      {/* Header Row + Quick-Add Chips */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white tracking-tight">Financial Command Center</h2>
          <p className="text-xs text-slate-400">
            {transactions.length} transactions ·{' '}
            <span className="text-emerald-400 font-medium">{describeDateRange(dateRange)}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden md:flex items-center gap-1.5">
            <span className="text-[10px] uppercase tracking-wider text-slate-500 flex items-center gap-1 mr-0.5">
              <Zap className="w-3 h-3 text-amber-400" /> Quick Add:
            </span>
            {QUICK_PRESETS.map((p) => {
              const iconStyle = getCategoryIcon(p.category, 'expense', 'w-3 h-3', customCategoryIcons);
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => onQuickAddPreset(p.category, p.account)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#12151E] border border-white/8 hover:border-emerald-500/40 text-[11px] font-medium text-slate-200 transition"
                >
                  <span className={iconStyle.text}>{iconStyle.icon}</span>
                  <span>{p.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onOpenPayday}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#12151E] border border-white/10 hover:border-emerald-500/40 text-xs font-medium text-slate-200 transition"
          >
            {envelopeSummary.pendingTransfers > 0 ? (
              <>
                <Clock className="w-3.5 h-3.5 text-amber-400" />
                <span>
                  <strong className="text-amber-300">{envelopeSummary.pendingTransfers}</strong> payday split
                  {envelopeSummary.pendingTransfers > 1 ? 's' : ''} pending
                </span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Payday splits done</span>
              </>
            )}
            <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
          </button>
        </div>
      </div>

      {/* 4 Upgraded KPI Cards with Month-over-Month Deltas */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="rounded-2xl bg-gradient-to-br from-[#151B28] to-[#11141D] border border-white/8 p-4">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-medium text-slate-400">Total Net Balance</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-500/15 flex items-center justify-center text-emerald-400">
              <Wallet className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-bold font-mono-num text-white tracking-tight">
            {formatINR(totalNetWorth)}
          </div>
          <div className="flex items-center gap-3 mt-2 text-[11px] font-mono-num text-slate-400">
            <span>Liquid: <strong className="text-slate-200">{formatINR(liquidTotal, true)}</strong></span>
            <span>·</span>
            <span>Savings: <strong className="text-emerald-400">{formatINR(savingsTotal, true)}</strong></span>
          </div>
        </div>

        <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-medium text-slate-400">Income ({describeDateRange(dateRange)})</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-500/15 flex items-center justify-center text-emerald-400">
              <TrendingUp className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-bold font-mono-num text-emerald-400 tracking-tight">
            +{formatINR(stats.income)}
          </div>
          <div className="flex items-center justify-between text-[11px] mt-2">
            <span className="text-slate-500">{transactions.filter((t) => t.type === 'income').length} inflows</span>
            {dateRange.preset === 'month' && stats.incomeDeltaPct !== null && (
              <span className={`font-mono-num font-semibold ${stats.incomeDeltaPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {stats.incomeDeltaPct >= 0 ? '↑' : '↓'} {Math.abs(stats.incomeDeltaPct)}% vs {formatMonthLabel(prevMonthKey).split(' ')[0]}
              </span>
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-medium text-slate-400">Spent vs Monthly Plan</span>
            <div className="w-7 h-7 rounded-lg bg-rose-500/15 flex items-center justify-center text-rose-400">
              <TrendingDown className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div className="text-2xl font-bold font-mono-num text-rose-400 tracking-tight">
              -{formatINR(stats.expense)}
            </div>
            {dateRange.preset === 'month' && stats.expenseDeltaPct !== null && (
              <span className={`text-[11px] font-mono-num font-semibold ${stats.expenseDeltaPct <= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {stats.expenseDeltaPct >= 0 ? '↑' : '↓'} {Math.abs(stats.expenseDeltaPct)}%
              </span>
            )}
          </div>
          <div className="h-1.5 rounded-full bg-white/6 overflow-hidden mt-2.5">
            <div
              className={`h-full rounded-full transition-all ${
                envelopeSummary.usagePct >= 95
                  ? 'bg-rose-500'
                  : envelopeSummary.usagePct >= 75
                  ? 'bg-amber-400'
                  : 'bg-emerald-500'
              }`}
              style={{ width: `${envelopeSummary.usagePct}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-medium text-slate-400">Plan Remaining ({formatMonthLabel(activeMonth)})</span>
            <div className="w-7 h-7 rounded-lg bg-indigo-500/15 flex items-center justify-center text-indigo-400">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-bold font-mono-num text-white tracking-tight">
            {formatINR(envelopeSummary.totalRemaining)}
          </div>
          <p className="text-[11px] text-slate-500 mt-2">
            Net:{' '}
            <span className={`font-mono-num font-medium ${stats.net >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {stats.net >= 0 ? '+' : ''}
              {formatINR(stats.net, true)}
            </span>
            {stats.income > 0 ? ` (${stats.savingsRate}% saved)` : ''}
          </p>
        </div>
      </div>

      {/* Actual Account Balances Quick Strip (All Banks Visible Above the Fold) */}
      {accounts.length > 0 && (
        <div className="rounded-2xl bg-[#12151E] border border-white/8 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5 text-emerald-400" /> Actual Account Balances ({accounts.length})
            </span>
            <span className="text-xs font-mono-num font-bold text-white">
              Total: {formatINR(totalNetWorth)}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {accounts.map((acc) => {
              const badge = getAccountBadge(acc.name, 'w-3.5 h-3.5', customAccountIcons);
              return (
                <button
                  key={acc.name}
                  type="button"
                  onClick={() => onSelectAccountLedger(acc.name)}
                  className="text-left p-2.5 rounded-xl bg-[#0B0D12] border border-white/6 hover:border-emerald-500/40 transition flex flex-col justify-between gap-1.5"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-6 h-6 rounded-md flex items-center justify-center shrink-0"
                      style={{ backgroundColor: badge.bg, color: badge.color }}
                    >
                      {badge.icon}
                    </span>
                    <span className="text-[11px] font-medium text-slate-300 truncate">{acc.name}</span>
                  </div>
                  <div
                    className={`text-sm font-bold font-mono-num truncate ${
                      acc.balance >= 0 ? 'text-white' : 'text-rose-400'
                    }`}
                  >
                    {formatINR(acc.balance)}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Budget Envelopes Usage & Remaining Strip (Custom View: Pie / Compact / Table) */}
      {envelopeSummary.allActiveEnvelopes.length > 0 && (() => {
        const filteredEnvs = envelopeSummary.allActiveEnvelopes.filter((e) => {
          if (envFilter === 'daily') return e.mode === 'stay';
          if (envFilter === 'tight') return e.pct >= 75;
          if (envFilter === 'unused') return e.spent === 0;
          return true;
        });
        const displayedEnvs = showAllEnvelopes ? filteredEnvs : filteredEnvs.slice(0, 6);

        return (
          <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-400" />
                <h3 className="text-sm font-semibold text-white">
                  Envelope Usage & Remaining ({formatMonthLabel(activeMonth)})
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {/* Filter Pill */}
                <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[#0B0D12] border border-white/8">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'unused', label: 'Unused (₹0)' },
                      { id: 'daily', label: 'Daily' },
                      { id: 'tight', label: '≥75%' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setEnvFilter(f.id)}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition ${
                        envFilter === f.id ? 'bg-indigo-500/20 text-indigo-300' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {/* Custom Layout Switcher */}
                <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[#0B0D12] border border-white/8">
                  <button
                    type="button"
                    onClick={() => changeEnvViewMode('pie')}
                    title="Pie Ring Cards"
                    className={`p-1 rounded-md transition ${
                      envViewMode === 'pie' ? 'bg-emerald-500/20 text-emerald-400' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <PieChart className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => changeEnvViewMode('compact')}
                    title="Compact Grid"
                    className={`p-1 rounded-md transition ${
                      envViewMode === 'compact' ? 'bg-emerald-500/20 text-emerald-400' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => changeEnvViewMode('table')}
                    title="Table View"
                    className={`p-1 rounded-md transition ${
                      envViewMode === 'table' ? 'bg-emerald-500/20 text-emerald-400' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <List className="w-3.5 h-3.5" />
                  </button>
                </div>

                {filteredEnvs.length > 6 && (
                  <button
                    type="button"
                    onClick={() => setShowAllEnvelopes((v) => !v)}
                    className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition"
                  >
                    {showAllEnvelopes ? 'Show top 6' : `Show all (${filteredEnvs.length})`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenPayday}
                  className="text-xs font-medium text-emerald-400 hover:text-emerald-300 transition"
                >
                  Manage →
                </button>
              </div>
            </div>

            {displayedEnvs.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No envelopes match this filter.</p>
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
                      className="text-left p-3 rounded-xl bg-[#0B0D12]/80 border border-white/6 hover:border-emerald-500/40 transition flex items-center justify-between gap-3"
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

                        <div className="flex items-center gap-2 text-[11px] font-mono-num">
                          <span className="text-slate-400">
                            Used <strong className="text-slate-200">{formatINR(env.spent, true)}</strong>
                          </span>
                          <span className="text-slate-600">·</span>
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
                      className="text-left p-2.5 rounded-xl bg-[#0B0D12]/80 border border-white/6 hover:border-emerald-500/40 transition space-y-1.5"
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
                      <div className="text-[11px] font-mono-num flex items-center justify-between">
                        <span className="text-slate-500">{formatINR(env.spent, true)}</span>
                        <span className={over ? 'text-rose-400 font-semibold' : 'text-emerald-400 font-semibold'}>
                          {over ? `-${formatINR(Math.abs(env.remaining), true)}` : `${formatINR(env.remaining, true)}`}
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
                      <th className="text-left py-2">Envelope</th>
                      <th className="text-left py-2">Account</th>
                      <th className="text-right py-2">Budget</th>
                      <th className="text-right py-2">Used</th>
                      <th className="text-right py-2">Remaining</th>
                      <th className="text-right py-2">%</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 font-mono-num">
                    {displayedEnvs.map((env) => {
                      const over = env.remaining < 0;
                      return (
                        <tr
                          key={env.id}
                          onClick={() => onSelectCategoryLedger(env.category)}
                          className="hover:bg-white/[0.03] cursor-pointer"
                        >
                          <td className="py-2 pr-2 font-sans font-medium text-slate-200">{env.label}</td>
                          <td className="py-2 pr-2 font-sans text-[11px] text-slate-500 truncate max-w-[140px]">{env.account}</td>
                          <td className="py-2 text-right text-slate-400">{formatINR(env.allocated + env.carryIn)}</td>
                          <td className="py-2 text-right text-slate-200">{formatINR(env.spent)}</td>
                          <td className={`py-2 text-right font-semibold ${over ? 'text-rose-400' : 'text-emerald-400'}`}>
                            {over ? `-${formatINR(Math.abs(env.remaining))}` : formatINR(env.remaining)}
                          </td>
                          <td className="py-2 text-right text-slate-400">{Math.round(env.pct)}%</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })()}

      {/* Upcoming Unpaid Bills Countdown Strip */}
      {envelopeSummary.upcomingBills.length > 0 && (
        <div className="rounded-2xl bg-[#12151E] border border-amber-500/20 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm font-semibold text-white">
                Unpaid Bills & EMIs ({formatMonthLabel(activeMonth)})
              </h3>
            </div>
            <span className="text-xs font-mono-num text-amber-300 font-semibold">
              {formatINR(envelopeSummary.upcomingBills.reduce((s, b) => s + b.allocated, 0))} due
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {envelopeSummary.upcomingBills.map((bill) => {
              const iconStyle = getCategoryIcon(bill.category, 'expense', 'w-3.5 h-3.5', customCategoryIcons);
              return (
                <div
                  key={bill.id}
                  className="p-2.5 rounded-xl bg-[#0B0D12] border border-white/6 flex flex-col justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${iconStyle.bg} ${iconStyle.text}`}>
                      {iconStyle.icon}
                    </span>
                    <span className="text-xs font-semibold text-slate-200 truncate">{bill.label}</span>
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-mono-num font-bold text-white">{formatINR(bill.allocated, true)}</span>
                    <button
                      type="button"
                      onClick={() => {
                        if (onPayRecurringBill) {
                          onPayRecurringBill(bill.config, activeMonth);
                        } else {
                          onQuickPayBill(
                            bill.account,
                            bill.category,
                            bill.allocated,
                            `${formatMonthLabel(activeMonth)} ${bill.label}`,
                            bill.subCategory
                          );
                        }
                      }}
                      className="px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 text-[10px] font-semibold transition"
                    >
                      {bill.shareMode && bill.shareMode !== 'regular' ? 'Pay + Sync' : 'Pay Now'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Split: Left (Accounts + Top Categories) | Right (Spend Rhythm + Recent Activity) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 space-y-5">
          {/* Account Balances (with expandable Accumulated Category Buckets) */}
          <div className="rounded-2xl bg-[#12151E] border border-white/8 p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-semibold text-white">Accounts & Balances</h3>
                <span className="text-[10px] font-mono-num text-emerald-400 font-semibold">
                  Actual Total: {formatINR(totalNetWorth)}
                </span>
              </div>
              <span className="text-[11px] text-slate-500">Expand for buckets · Click name for ledger</span>
            </div>
            <div className="space-y-2">
              {accounts.map((acc) => {
                const badge = getAccountBadge(acc.name, 'w-3.5 h-3.5', customAccountIcons);
                const accBuckets = plan.envelopes
                  .filter((e) => e.account === acc.name)
                  .map((e) => ({
                    ...e,
                    ...computeEnvelopeMonthStatus(plan, e.id, activeMonth, allTransactions),
                  }));
                const isExpanded = Boolean(expandedOverviewAccounts[acc.name]);

                return (
                  <div
                    key={acc.name}
                    className="rounded-xl bg-[#0B0D12]/80 border border-white/5 overflow-hidden transition"
                  >
                    <div className="flex items-center justify-between text-xs py-2 px-2.5 hover:bg-[#141824] transition">
                      <div className="flex items-center gap-2 min-w-0">
                        {accBuckets.length > 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedOverviewAccounts((prev) => ({
                                ...prev,
                                [acc.name]: !prev[acc.name],
                              }))
                            }
                            title={isExpanded ? 'Hide category buckets' : 'Show accumulated category buckets'}
                            className="p-0.5 rounded hover:bg-white/10 text-slate-400 hover:text-white shrink-0"
                          >
                            {isExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5" />
                            )}
                          </button>
                        ) : (
                          <span className="w-4 shrink-0" />
                        )}
                        <span
                          className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                          style={{ backgroundColor: badge.bg, color: badge.color }}
                        >
                          {badge.icon}
                        </span>
                        <button
                          type="button"
                          onClick={() => onSelectAccountLedger(acc.name)}
                          className="text-slate-200 hover:text-emerald-400 font-medium truncate text-left transition"
                        >
                          {acc.name}
                        </button>
                        {accBuckets.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedOverviewAccounts((prev) => ({
                                ...prev,
                                [acc.name]: !prev[acc.name],
                              }))
                            }
                            className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 shrink-0"
                          >
                            {accBuckets.length}
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectAccountLedger(acc.name)}
                        className={`font-mono-num font-semibold shrink-0 ml-2 ${
                          acc.balance >= 0 ? 'text-slate-100' : 'text-rose-400'
                        }`}
                      >
                        {formatINR(acc.balance)}
                      </button>
                    </div>

                    {/* Expanded Accumulated Category Buckets */}
                    {isExpanded && accBuckets.length > 0 && (
                      <div className="px-3 pb-2.5 pt-1.5 border-t border-white/5 space-y-1.5 bg-[#0E1118]/60">
                        {accBuckets.map((b) => {
                          const catStyle = getCategoryIcon(b.category, 'expense', 'w-3 h-3', customCategoryIcons);
                          const over = b.remaining < 0;
                          return (
                            <button
                              key={b.id}
                              type="button"
                              onClick={() => onSelectCategoryLedger(b.category)}
                              className="w-full flex items-center justify-between gap-2 text-[11px] py-1 px-2 rounded-lg hover:bg-white/5 transition text-left"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${catStyle.bg} ${catStyle.text}`}>
                                  {catStyle.icon}
                                </span>
                                <div className="min-w-0">
                                  <span className="text-slate-200 font-medium truncate block">{b.label}</span>
                                  <span className="text-[9px] font-mono-num text-slate-500 block">
                                    {b.carryIn > 0 ? `Prev ${formatINR(b.carryIn, true)} + ` : ''}
                                    {formatINR(b.allocated, true)}/mo · Spent {formatINR(b.spent, true)}
                                  </span>
                                </div>
                              </div>
                              <span className={`font-mono-num font-bold shrink-0 ${over ? 'text-rose-400' : 'text-emerald-400'}`}>
                                {over ? `-${formatINR(Math.abs(b.remaining))}` : formatINR(b.remaining)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Top Spending Categories */}
          <div className="rounded-2xl bg-[#12151E] border border-white/8 p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-white">Top Spending Categories</h3>
              <span className="text-[11px] font-mono-num text-slate-400">
                {formatINR(stats.expense, true)}
              </span>
            </div>

            {stats.topCategories.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No expenses in this period.</p>
            ) : (
              <div className="space-y-3">
                {stats.topCategories.map(([cat, amt]) => {
                  const pct = stats.expense > 0 ? Math.min(100, (amt / stats.expense) * 100) : 0;
                  const catStyle = getCategoryIcon(cat, 'expense', 'w-3.5 h-3.5', customCategoryIcons);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => onSelectCategoryLedger(cat)}
                      className="w-full text-left group"
                    >
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <div className="flex items-center gap-2 min-w-0 pr-2">
                          <span className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${catStyle.bg} ${catStyle.text}`}>
                            {catStyle.icon}
                          </span>
                          <span className="text-slate-200 font-medium truncate group-hover:text-emerald-400 transition">
                            {cat}
                          </span>
                        </div>
                        <span className="font-mono-num text-slate-300 shrink-0">
                          {formatINR(amt)} <span className="text-slate-500">({pct.toFixed(0)}%)</span>
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-400"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Spending Pulse Chart + Recent Activity */}
        <div className="lg:col-span-7 space-y-5">
          {spendSparkline.length > 1 && (
            <div className="rounded-2xl bg-[#12151E] border border-white/8 p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-white">Spending Pulse</h3>
                <span className="text-[11px] text-slate-400">{describeDateRange(dateRange)}</span>
              </div>
              <div className="h-36 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={spendSparkline} margin={{ top: 4, right: 6, left: 6, bottom: 0 }}>
                    <defs>
                      <linearGradient id="pulseGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#F43F5E" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#F43F5E" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="day" tick={{ fill: '#94A3B8', fontSize: 10 }} axisLine={false} tickLine={false} minTickGap={18} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0B0D12',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '10px',
                        fontSize: '12px',
                        color: '#F8FAFC',
                      }}
                      formatter={(v) => [formatINR(Number(v)), 'Spent']}
                    />
                    <Area type="monotone" dataKey="spend" stroke="#F43F5E" strokeWidth={2} fill="url(#pulseGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Recent Transactions (with Budget % Spent/Remaining + Unbudgeted Highlight Toggle) */}
          <div className="rounded-2xl bg-[#12151E] border border-white/8 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2.5">
                <h3 className="text-sm font-semibold text-white">Recent Activity</h3>
                <button
                  type="button"
                  onClick={() => setShowActivityBudgetBadges((v) => !v)}
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border transition ${
                    showActivityBudgetBadges
                      ? 'bg-indigo-500/15 border-indigo-500/35 text-indigo-300'
                      : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  {showActivityBudgetBadges ? 'Budget % On' : 'Show Budget %'}
                </button>
              </div>
              <button
                onClick={onViewAllTransactions}
                className="text-xs font-medium text-emerald-400 hover:text-emerald-300 transition"
              >
                View full ledger →
              </button>
            </div>

            <div className="divide-y divide-white/5">
              {transactions.slice(0, 9).map((t) => {
                const iconStyle = getCategoryIcon(t.category, t.type, 'w-4 h-4', customCategoryIcons);

                // Compute live envelope/cap % spent & remaining for expenses
                let budgetBadge: React.ReactNode = null;
                if (showActivityBudgetBadges && t.type === 'expense') {
                  const tMonth = getMonthKey(t.timestamp);
                  const env =
                    plan.envelopes.find(
                      (e) => e.account === t.account && e.category.toLowerCase() === t.category.toLowerCase()
                    ) ||
                    plan.envelopes.find(
                      (e) => e.category.toLowerCase() === t.category.toLowerCase()
                    );

                  if (env) {
                    const st = computeEnvelopeMonthStatus(plan, env.id, tMonth, allTransactions);
                    const totalAvail = st.allocated + st.carryIn;
                    const spentPct = totalAvail > 0 ? Math.round((st.spent / totalAvail) * 100) : 0;
                    const remPct = Math.max(0, 100 - spentPct);
                    const over = st.remaining < 0;
                    budgetBadge = (
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-mono-num font-semibold px-1.5 py-0.5 rounded-md mt-1 ${
                          over
                            ? 'bg-rose-500/15 text-rose-400'
                            : spentPct >= 80
                            ? 'bg-amber-500/15 text-amber-300'
                            : 'bg-emerald-500/15 text-emerald-400'
                        }`}
                      >
                        {over
                          ? `${spentPct}% spent · Over ${formatINR(Math.abs(st.remaining), true)}`
                          : `${spentPct}% spent · ${remPct}% left (${formatINR(st.remaining, true)})`}
                      </span>
                    );
                  } else {
                    const cap = budgets.find((b) => b.category.toLowerCase() === t.category.toLowerCase());
                    if (cap && cap.monthlyLimit > 0) {
                      let capSpent = 0;
                      for (const x of allTransactions) {
                        if (x.deletedAt || x.type !== 'expense') continue;
                        if (getMonthKey(x.timestamp) === tMonth && x.category.toLowerCase() === t.category.toLowerCase()) {
                          capSpent += x.amount;
                        }
                      }
                      const spentPct = Math.round((capSpent / cap.monthlyLimit) * 100);
                      const rem = cap.monthlyLimit - capSpent;
                      const remPct = Math.max(0, 100 - spentPct);
                      const over = rem < 0;
                      budgetBadge = (
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-mono-num font-semibold px-1.5 py-0.5 rounded-md mt-1 ${
                            over
                              ? 'bg-rose-500/15 text-rose-400'
                              : spentPct >= 80
                              ? 'bg-amber-500/15 text-amber-300'
                              : 'bg-emerald-500/15 text-emerald-400'
                          }`}
                        >
                          {over
                            ? `${spentPct}% of cap · Over ${formatINR(Math.abs(rem), true)}`
                            : `${spentPct}% of cap · ${remPct}% left (${formatINR(rem, true)})`}
                        </span>
                      );
                    } else {
                      budgetBadge = (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-md mt-1 bg-amber-500/15 text-amber-300 border border-amber-500/25">
                          <AlertCircle className="w-2.5 h-2.5" /> Unbudgeted
                        </span>
                      );
                    }
                  }
                }

                return (
                  <button
                    key={t.id}
                    onClick={() => onEditTransaction(t)}
                    className="w-full flex items-center justify-between gap-3 py-3 hover:bg-white/[0.02] px-2 -mx-2 rounded-xl transition text-left"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${iconStyle.bg} ${iconStyle.text}`}
                      >
                        {iconStyle.icon}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-100 truncate flex items-center gap-1.5">
                          <span className="truncate">
                            {t.type === 'transfer' ? `${t.account} → ${t.toAccount}` : t.category}
                          </span>
                          {t.type !== 'transfer' && t.subCategory && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 shrink-0">
                              › {t.subCategory}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {t.displayTime} · {t.type === 'transfer' ? 'Transfer' : t.account}
                          {t.notes ? ` · ${t.notes.replace(/\s+/g, ' ')}` : ''}
                        </div>
                        {budgetBadge}
                      </div>
                    </div>

                    <div
                      className={`text-sm font-semibold font-mono-num shrink-0 ${
                        t.type === 'income'
                          ? 'text-emerald-400'
                          : t.type === 'transfer'
                          ? 'text-indigo-300'
                          : 'text-slate-100'
                      }`}
                    >
                      {t.type === 'income' ? '+' : t.type === 'expense' ? '-' : ''}
                      {formatINR(t.amount)}
                    </div>
                  </button>
                );
              })}

              {transactions.length === 0 && (
                <p className="text-xs text-slate-500 py-10 text-center">
                  No transactions recorded for this period.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
