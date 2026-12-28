import React, { useMemo, useState } from 'react';
import { getCurrencySymbol } from '../../../core/currency';
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Bar,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Palette, ArrowLeftRight, TrendingUp, Activity, Clock, Repeat } from 'lucide-react';
import {
  formatINR,
  formatMonthLabel,
  getMonthKey,
  inferCategoryKind,
  type ComputedAccount,
} from '../store';
import { getCategoryIcon } from '../icons';
import { describeDateRange, type DateRangeFilter } from './DateRangeBar';
import { AnalyticsInsightsPanel } from './AnalyticsInsightsPanel';
import { MoneyFlowSankey } from './analytics/MoneyFlowSankey';
import { CashflowWaterfallChart } from './analytics/CashflowWaterfallChart';
import { SpendingCalendarHeatmap } from './analytics/SpendingCalendarHeatmap';
import { CategoryTreemapCard } from './analytics/CategoryTreemapCard';
import { RhythmHeatmapCard } from './analytics/RhythmHeatmapCard';
import { ItemizedSpendCard } from './analytics/ItemizedSpendCard';
import type {
  CategoryBudget,
  CategoryKind,
  CustomIconConfig,
  HomeStaffMember,
  LiabilityItem,
  PaydayPlan,
  RecurringBillConfig,
  SubscriptionItem,
  Transaction,
} from '../types';

interface AnalyticsViewProps {
  filteredTransactions: Transaction[];
  allTransactions: Transaction[];
  accounts: ComputedAccount[];
  availableMonths: string[];
  dateRange: DateRangeFilter;
  categoryKinds?: Record<string, CategoryKind>;
  customCategoryIcons?: Record<string, CustomIconConfig>;
  paydayPlan?: PaydayPlan;
  budgets?: CategoryBudget[];
  liabilities?: LiabilityItem[];
  subscriptions?: SubscriptionItem[];
  homeStaff?: HomeStaffMember[];
  recurringBills?: RecurringBillConfig[];
  onDrillDownCategory: (category: string) => void;
  onDrillDownAccount: (accountName: string) => void;
  onCustomizeCategoryIcon: (category: string) => void;
}

type AnalyticsLens = 'all' | 'flow' | 'spending' | 'habits' | 'health';

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  filteredTransactions,
  allTransactions,
  accounts,
  availableMonths,
  dateRange,
  categoryKinds,
  customCategoryIcons,
  paydayPlan,
  budgets,
  liabilities,
  subscriptions,
  homeStaff,
  recurringBills,
  onDrillDownCategory,
  onDrillDownAccount,
  onCustomizeCategoryIcon,
}) => {
  const activeMonth = dateRange.month || availableMonths[0] || getMonthKey(new Date().toISOString());
  const [lens, setLens] = useState<AnalyticsLens>('all');
  const [compareMonthA, setCompareMonthA] = useState(availableMonths[1] || availableMonths[0] || '');
  const [compareMonthB, setCompareMonthB] = useState(availableMonths[0] || '');
  // 1. Monthly Income vs Expense + Net Savings Line
  const monthlySeries = useMemo(() => {
    const map = new Map<string, { month: string; label: string; income: number; expense: number; net: number }>();
    for (const t of allTransactions) {
      const m = getMonthKey(t.timestamp);
      if (!map.has(m)) {
        map.set(m, { month: m, label: formatMonthLabel(m), income: 0, expense: 0, net: 0 });
      }
      const entry = map.get(m)!;
      if (t.type === 'income') entry.income += t.amount;
      else if (t.type === 'expense') entry.expense += t.amount;
      entry.net = entry.income - entry.expense;
    }
    return Array.from(map.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-14);
  }, [allTransactions]);

  // 2. Cumulative Net Worth Trajectory across all accounts
  const netWorthSeries = useMemo(() => {
    const openingTotal = accounts.reduce((s, a) => s + (a.openingBalance || 0), 0);
    const sorted = [...allTransactions].sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );
    let running = openingTotal;
    const byMonth = new Map<string, { label: string; netWorth: number }>();
    for (const t of sorted) {
      if (t.type === 'income') running += t.amount;
      else if (t.type === 'expense') running -= t.amount;
      const m = getMonthKey(t.timestamp);
      byMonth.set(m, { label: formatMonthLabel(m), netWorth: Math.round(running) });
    }
    return Array.from(byMonth.values());
  }, [allTransactions, accounts]);

  // 3. Daily Spending Velocity for the active date range
  const dailySpendSeries = useMemo(() => {
    const map = new Map<string, { day: string; spend: number }>();
    const sorted = [...filteredTransactions]
      .filter((t) => t.type === 'expense')
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    for (const t of sorted) {
      const d = new Date(t.timestamp);
      const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      const prev = map.get(label) || { day: label, spend: 0 };
      prev.spend += t.amount;
      map.set(label, prev);
    }
    return Array.from(map.values()).slice(-31);
  }, [filteredTransactions]);

  // 4. Category Breakdown (filtered by DateRange)
  const categoryData = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of filteredTransactions) {
      if (t.type !== 'expense') continue;
      map.set(t.category, (map.get(t.category) || 0) + t.amount);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, value]) => ({ name, value }));
  }, [filteredTransactions]);

  const totalCategorySpend = categoryData.reduce((s, d) => s + d.value, 0);

  // 5. Account Flow Comparison
  const accountFlowData = useMemo(
    () =>
      accounts.map((a) => ({
        name: a.name,
        short: a.name.length > 18 ? `${a.name.slice(0, 16)}…` : a.name,
        balance: a.balance,
        inflow: a.totalIn,
        outflow: a.totalOut,
      })),
    [accounts]
  );

  // 6. 50/30/20 Needs vs Wants vs Savings Breakdown
  const rule503020 = useMemo(() => {
    let need = 0;
    let want = 0;
    let savings = 0;
    for (const t of filteredTransactions) {
      if (t.type !== 'expense') continue;
      const k = inferCategoryKind(t.category, categoryKinds);
      if (k === 'need') need += t.amount;
      else if (k === 'want') want += t.amount;
      else savings += t.amount;
    }
    const total = need + want + savings;
    return {
      need,
      want,
      savings,
      total,
      needPct: total > 0 ? Math.round((need / total) * 100) : 0,
      wantPct: total > 0 ? Math.round((want / total) * 100) : 0,
      savingsPct: total > 0 ? Math.round((savings / total) * 100) : 0,
    };
  }, [filteredTransactions, categoryKinds]);

  // 7. Side-by-Side Month Comparison (Month A vs Month B)
  const monthComparison = useMemo(() => {
    if (!compareMonthA || !compareMonthB) return [];
    const mapA = new Map<string, number>();
    const mapB = new Map<string, number>();
    const cats = new Set<string>();

    for (const t of allTransactions) {
      if (t.type !== 'expense') continue;
      const mk = getMonthKey(t.timestamp);
      if (mk === compareMonthA) {
        mapA.set(t.category, (mapA.get(t.category) || 0) + t.amount);
        cats.add(t.category);
      } else if (mk === compareMonthB) {
        mapB.set(t.category, (mapB.get(t.category) || 0) + t.amount);
        cats.add(t.category);
      }
    }

    return Array.from(cats)
      .map((category) => {
        const a = mapA.get(category) || 0;
        const b = mapB.get(category) || 0;
        const diff = b - a;
        return { category, a, b, diff };
      })
      .sort((x, y) => Math.abs(y.diff) - Math.abs(x.diff))
      .slice(0, 12);
  }, [allTransactions, compareMonthA, compareMonthB]);

  // 8. Income Breakdown & Drill-Down
  const incomeAnalytics = useMemo(() => {
    const byCategory = new Map<string, { amount: number; count: number }>();
    const byAccount = new Map<string, { amount: number; count: number }>();
    let totalIncome = 0;
    let totalCount = 0;

    for (const t of filteredTransactions) {
      if (t.type !== 'income') continue;
      totalIncome += t.amount;
      totalCount++;
      const c = byCategory.get(t.category) || { amount: 0, count: 0 };
      c.amount += t.amount;
      c.count++;
      byCategory.set(t.category, c);

      const a = byAccount.get(t.account) || { amount: 0, count: 0 };
      a.amount += t.amount;
      a.count++;
      byAccount.set(t.account, a);
    }

    return {
      totalIncome,
      totalCount,
      byCategory: Array.from(byCategory.entries())
        .map(([name, v]) => ({ name, ...v }))
        .sort((a, b) => b.amount - a.amount),
      byAccount: Array.from(byAccount.entries())
        .map(([name, v]) => ({ name, ...v }))
        .sort((a, b) => b.amount - a.amount),
    };
  }, [filteredTransactions]);

  // 9. Spending Habits & Frequency Intelligence ("How Often Am I Spending?")
  const habitAnalytics = useMemo(() => {
    const expenses = filteredTransactions.filter((t) => t.type === 'expense');
    const totalSpend = expenses.reduce((s, t) => s + t.amount, 0);
    const avgTicket = expenses.length > 0 ? totalSpend / expenses.length : 0;

    const spendDays = new Set<string>();
    const dayOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => ({
      day,
      spend: 0,
      count: 0,
    }));
    const timeBuckets = [
      { slot: 'Morning (5-11)', spend: 0, count: 0 },
      { slot: 'Afternoon (12-16)', spend: 0, count: 0 },
      { slot: 'Evening (17-21)', spend: 0, count: 0 },
      { slot: 'Late Night (22-4)', spend: 0, count: 0 },
    ];
    const ticketBuckets = [
      { label: `< ${getCurrencySymbol()}100`, count: 0, spend: 0 },
      { label: `${getCurrencySymbol()}100–500`, count: 0, spend: 0 },
      { label: `${getCurrencySymbol()}500–2k`, count: 0, spend: 0 },
      { label: `${getCurrencySymbol()}2k–10k`, count: 0, spend: 0 },
      { label: `${getCurrencySymbol()}10k+`, count: 0, spend: 0 },
    ];
    const freqByCategory = new Map<string, { count: number; total: number }>();

    let minTs = Infinity;
    let maxTs = -Infinity;

    for (const t of expenses) {
      const d = new Date(t.timestamp);
      const ts = d.getTime();
      if (ts < minTs) minTs = ts;
      if (ts > maxTs) maxTs = ts;
      spendDays.add(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`);

      const dow = dayOfWeek[d.getDay()];
      dow.spend += t.amount;
      dow.count++;

      const hr = d.getHours();
      const tb = hr >= 5 && hr < 12 ? 0 : hr >= 12 && hr < 17 ? 1 : hr >= 17 && hr < 22 ? 2 : 3;
      timeBuckets[tb].spend += t.amount;
      timeBuckets[tb].count++;

      const bIdx = t.amount < 100 ? 0 : t.amount < 500 ? 1 : t.amount < 2000 ? 2 : t.amount < 10000 ? 3 : 4;
      ticketBuckets[bIdx].count++;
      ticketBuckets[bIdx].spend += t.amount;

      const fc = freqByCategory.get(t.category) || { count: 0, total: 0 };
      fc.count++;
      fc.total += t.amount;
      freqByCategory.set(t.category, fc);
    }

    const spanDays =
      expenses.length > 0 ? Math.max(1, Math.round((maxTs - minTs) / 86400_000) + 1) : 1;
    const noSpendDays = Math.max(0, spanDays - spendDays.size);
    const txnsPerDay = expenses.length / spanDays;
    const peakDay = [...dayOfWeek].sort((a, b) => b.spend - a.spend)[0];

    const mostFrequent = Array.from(freqByCategory.entries())
      .map(([category, v]) => ({ category, count: v.count, total: v.total, avg: v.total / v.count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 7);

    return {
      expenseCount: expenses.length,
      avgTicket,
      noSpendDays,
      spanDays,
      txnsPerDay,
      peakDay,
      dayOfWeek,
      timeBuckets,
      ticketBuckets,
      mostFrequent,
    };
  }, [filteredTransactions]);

  const maxCompareAbs = useMemo(
    () => Math.max(...monthComparison.map((r) => Math.abs(r.diff)), 1),
    [monthComparison]
  );

  const show = (section: Exclude<AnalyticsLens, 'all'>) => lens === 'all' || lens === section;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white tracking-tight">Interactive Analytics Studio</h2>
          <p className="text-xs text-slate-400">
            Showing insights for <span className="text-emerald-400 font-medium">{describeDateRange(dateRange)}</span> · Click any flow, tile, day or account to drill down
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Analytics section filter"
          className="flex items-center gap-0.5 p-0.5 rounded-xl bg-orbit-card border border-white/8 overflow-x-auto no-scrollbar max-w-full"
        >
          {(
            [
              { id: 'all', label: 'All Views' },
              { id: 'flow', label: 'Money Flow' },
              { id: 'spending', label: 'Spending' },
              { id: 'habits', label: 'Habits' },
              { id: 'health', label: 'Health & Items' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={lens === t.id}
              onClick={() => setLens(t.id)}
              className={`orbit-tap px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                lens === t.id
                  ? 'bg-emerald-500/18 text-emerald-300 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Centerpiece 1: Money Flow Sankey + Cashflow Waterfall Bridge */}
      {show('flow') && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-7">
            <MoneyFlowSankey
              transactions={filteredTransactions}
              onDrillDownCategory={onDrillDownCategory}
              onDrillDownAccount={onDrillDownAccount}
            />
          </div>
          <div className="xl:col-span-5">
            <CashflowWaterfallChart
              transactions={filteredTransactions}
              categoryKinds={categoryKinds}
            />
          </div>
        </div>
      )}

      {/* Interactive Centerpiece 2: Spending Intensity Calendar + Category Treemap */}
      {show('spending') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6">
            <SpendingCalendarHeatmap
              allTransactions={allTransactions}
              activeMonth={activeMonth}
              onDrillDownCategory={onDrillDownCategory}
            />
          </div>
          <div className="lg:col-span-6">
            <CategoryTreemapCard
              transactions={filteredTransactions}
              onDrillDownCategory={onDrillDownCategory}
            />
          </div>
        </div>
      )}

      {/* Interactive Centerpiece 3: Financial Health Radial Gauges + Day×Time Leak Heatmap */}
      {show('habits') && (
        <RhythmHeatmapCard
          filteredTransactions={filteredTransactions}
          allTransactions={allTransactions}
          accounts={accounts}
          paydayPlan={paydayPlan}
          liabilities={liabilities}
          activeMonth={activeMonth}
        />
      )}

      {show('health') && (
        <AnalyticsInsightsPanel
          filteredTransactions={filteredTransactions}
          allTransactions={allTransactions}
          accounts={accounts}
          paydayPlan={paydayPlan}
          budgets={budgets}
          liabilities={liabilities}
          subscriptions={subscriptions}
          homeStaff={homeStaff}
          recurringBills={recurringBills}
          activeMonth={activeMonth}
          onDrillDownAccount={onDrillDownAccount}
        />
      )}

      {/* Interactive Centerpiece 4: Itemized Bill Intelligence (per-item price trends!) */}
      {show('health') && (
        <ItemizedSpendCard
          filteredTransactions={filteredTransactions}
          allTransactions={allTransactions}
        />
      )}

      {/* Row 1: Net Worth Trajectory + Daily Spend Velocity */}
      {show('flow') && (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl bg-orbit-card border border-white/8 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white">Net Worth Growth Over Time</h3>
            <span className="text-[11px] font-mono-num text-emerald-400">
              {formatINR(accounts.reduce((s, a) => s + a.balance, 0))}
            </span>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={netWorthSeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="nwGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#94A3B8', fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#94A3B8', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(v) => formatINR(Number(v), true)} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0B0D12', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '12px', fontSize: '12px', color: '#F8FAFC' }}
                  formatter={(v) => [formatINR(Number(v)), 'Net Worth']}
                />
                <Area type="monotone" dataKey="netWorth" stroke="#10B981" strokeWidth={2.5} fill="url(#nwGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-orbit-card border border-white/8 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white">Daily Spending Spikes</h3>
            <span className="text-[11px] text-slate-400">{describeDateRange(dateRange)}</span>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailySpendSeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                <XAxis dataKey="day" tick={{ fill: '#94A3B8', fontSize: 10 }} axisLine={false} tickLine={false} minTickGap={16} />
                <YAxis tick={{ fill: '#94A3B8', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(v) => formatINR(Number(v), true)} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0B0D12', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '12px', fontSize: '12px', color: '#F8FAFC' }}
                  formatter={(v) => [formatINR(Number(v)), 'Spent']}
                />
                <Bar dataKey="spend" fill="#F59E0B" radius={[4, 4, 0, 0]} maxBarSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
      )}

      {/* Row 2: Monthly Income vs Expense + Net Savings Composed Chart */}
      {show('flow') && (
      <div className="rounded-2xl bg-orbit-card border border-white/8 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 className="text-sm font-semibold text-white">Monthly Income, Expense & Net Savings</h3>
          <div className="flex items-center gap-4 text-[11px]">
            <span className="flex items-center gap-1.5 text-slate-300">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> Income
            </span>
            <span className="flex items-center gap-1.5 text-slate-300">
              <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" /> Expense
            </span>
            <span className="flex items-center gap-1.5 text-slate-300">
              <span className="w-2.5 h-0.5 bg-indigo-400" /> Net Savings
            </span>
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={monthlySeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => formatINR(Number(v), true)} />
              <Tooltip
                cursor={{ fill: 'rgba(148,163,184,0.06)' }}
                contentStyle={{ backgroundColor: '#0B0D12', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '12px', fontSize: '12px', color: '#F8FAFC' }}
                formatter={(value) => formatINR(Number(value))}
              />
              <Bar dataKey="income" name="Income" fill="#10B981" radius={[5, 5, 0, 0]} maxBarSize={20} />
              <Bar dataKey="expense" name="Expense" fill="#F43F5E" radius={[5, 5, 0, 0]} maxBarSize={20} />
              <Line type="monotone" dataKey="net" name="Net Cashflow" stroke="#818CF8" strokeWidth={2.5} dot={{ r: 3 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
      )}

      {/* Row 3: Clickable Category Breakdown Ledger */}
      {show('spending') && (
      <div className="rounded-2xl bg-orbit-card border border-white/8 p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-white">Category Breakdown (Click to Drill Down)</h3>
          <span className="text-xs font-mono-num text-slate-400">{formatINR(totalCategorySpend)}</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2 max-h-72 overflow-y-auto pr-1">
          {categoryData.map((item) => {
            const pct = totalCategorySpend > 0 ? (item.value / totalCategorySpend) * 100 : 0;
            const iconStyle = getCategoryIcon(item.name, 'expense', 'w-3.5 h-3.5', customCategoryIcons);
            return (
              <div
                key={item.name}
                className="flex items-center justify-between gap-2 text-xs py-1.5 px-2 rounded-xl hover:bg-white/[0.04] transition"
              >
                <button
                  type="button"
                  onClick={() => onDrillDownCategory(item.name)}
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${iconStyle.bg} ${iconStyle.text}`}>
                    {iconStyle.icon}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <span className="text-slate-200 truncate font-medium block">{item.name}</span>
                    <div className="h-1 rounded-full bg-slate-500/15 overflow-hidden">
                      <div className="h-full rounded-full bg-emerald-500/80" style={{ width: `${Math.min(100, pct)}%` }} />
                    </div>
                  </div>
                </button>
                <div className="flex items-center gap-2 shrink-0 font-mono-num">
                  <span className="text-slate-400 text-[10.5px]">{pct.toFixed(1)}%</span>
                  <span className="text-white font-semibold w-20 text-right">{formatINR(item.value, true)}</span>
                  <button
                    type="button"
                    onClick={() => onCustomizeCategoryIcon(item.name)}
                    title={`Change icon for ${item.name}`}
                    className="p-1 rounded-md text-slate-500 hover:text-emerald-400 hover:bg-emerald-500/10 transition cursor-pointer"
                  >
                    <Palette className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
          {categoryData.length === 0 && (
            <p className="text-xs text-slate-500 py-8 text-center md:col-span-2">No expense data for this date range.</p>
          )}
        </div>
      </div>
      )}

      {/* Row 4: Account Flow Comparison */}
      {show('flow') && (
      <div className="rounded-2xl bg-orbit-card border border-white/8 p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-white">Account Flow Comparison (Click Bar to Drill Down)</h3>
          <span className="text-[11px] text-slate-400">Lifetime Inflow vs Outflow</span>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={accountFlowData}
              layout="vertical"
              margin={{ top: 4, right: 16, left: 10, bottom: 4 }}
              onClick={(state) => {
                const payload = state?.activePayload?.[0]?.payload as { name?: string } | undefined;
                if (payload?.name) onDrillDownAccount(payload.name);
              }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" horizontal={false} />
              <XAxis type="number" tick={{ fill: '#94A3B8', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(v) => formatINR(Number(v), true)} />
              <YAxis type="category" dataKey="short" width={130} tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip
                cursor={{ fill: 'rgba(148,163,184,0.06)' }}
                contentStyle={{ backgroundColor: '#0B0D12', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '12px', fontSize: '12px', color: '#F8FAFC' }}
                formatter={(v) => formatINR(Number(v))}
              />
              <Bar dataKey="inflow" name="Inflow" fill="#10B981" radius={[0, 4, 4, 0]} maxBarSize={12} className="cursor-pointer" />
              <Bar dataKey="outflow" name="Outflow" fill="#F43F5E" radius={[0, 4, 4, 0]} maxBarSize={12} className="cursor-pointer" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      )}

      {/* Row 5: 50/30/20 Breakdown + Side-by-Side Month Comparison */}
      {show('spending') && (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 50/30/20 Needs vs Wants vs Savings */}
        <div className="lg:col-span-5 rounded-2xl bg-orbit-card border border-white/8 p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-white">Needs vs Wants vs Savings (50/30/20)</h3>
            <p className="text-[11px] text-slate-400">
              {describeDateRange(dateRange)} · Customize tags in Categories tab
            </p>
          </div>

          <div className="h-3 rounded-full bg-white/5 overflow-hidden flex">
            <div className="bg-sky-400 h-full" style={{ width: `${rule503020.needPct}%` }} />
            <div className="bg-amber-400 h-full" style={{ width: `${rule503020.wantPct}%` }} />
            <div className="bg-emerald-400 h-full" style={{ width: `${rule503020.savingsPct}%` }} />
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-orbit-bg border border-white/6">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
                <span className="text-slate-200 font-medium">Needs (Target ~50%)</span>
              </div>
              <div className="font-mono-num">
                <strong className="text-white">{formatINR(rule503020.need)}</strong>{' '}
                <span className="text-sky-400">({rule503020.needPct}%)</span>
              </div>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-orbit-bg border border-white/6">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                <span className="text-slate-200 font-medium">Wants (Target ~30%)</span>
              </div>
              <div className="font-mono-num">
                <strong className="text-white">{formatINR(rule503020.want)}</strong>{' '}
                <span className="text-amber-400">({rule503020.wantPct}%)</span>
              </div>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-orbit-bg border border-white/6">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                <span className="text-slate-200 font-medium">Savings & Debt Payoff (Target 20%+)</span>
              </div>
              <div className="font-mono-num">
                <strong className="text-white">{formatINR(rule503020.savings)}</strong>{' '}
                <span className="text-emerald-400">({rule503020.savingsPct}%)</span>
              </div>
            </div>
          </div>
        </div>

        {/* Compare Two Months Side-by-Side */}
        <div className="lg:col-span-7 rounded-2xl bg-orbit-card border border-white/8 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <ArrowLeftRight className="w-4 h-4 text-indigo-400" />
              Compare Two Months
            </h3>
            <div className="flex items-center gap-1.5">
              <select
                value={compareMonthA}
                onChange={(e) => setCompareMonthA(e.target.value)}
                className="px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
              >
                {availableMonths.map((m) => (
                  <option key={m} value={m} className="bg-orbit-card">{formatMonthLabel(m)}</option>
                ))}
              </select>
              <span className="text-xs text-slate-500">vs</span>
              <select
                value={compareMonthB}
                onChange={(e) => setCompareMonthB(e.target.value)}
                className="px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-xs text-emerald-400 font-semibold focus:outline-none"
              >
                {availableMonths.map((m) => (
                  <option key={m} value={m} className="bg-orbit-card">{formatMonthLabel(m)}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto max-h-60 overflow-y-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-[10px] uppercase tracking-wider text-slate-500 border-b border-white/8">
                  <th className="text-left py-2">Category</th>
                  <th className="text-right py-2">{compareMonthA ? formatMonthLabel(compareMonthA) : 'Month A'}</th>
                  <th className="text-right py-2">{compareMonthB ? formatMonthLabel(compareMonthB) : 'Month B'}</th>
                  <th className="text-right py-2">Delta</th>
                  <th className="text-left py-2 pl-2 hidden sm:table-cell w-24">Shift</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 font-mono-num">
                {monthComparison.map((row) => {
                  const shiftW = Math.min(100, Math.round((Math.abs(row.diff) / maxCompareAbs) * 100));
                  return (
                    <tr
                      key={row.category}
                      onClick={() => onDrillDownCategory(row.category)}
                      className="hover:bg-white/[0.03] cursor-pointer"
                    >
                      <td className="py-2 pr-2 font-sans text-slate-200 truncate max-w-[160px]">{row.category}</td>
                      <td className="py-2 text-right text-slate-400">{formatINR(row.a)}</td>
                      <td className="py-2 text-right text-white">{formatINR(row.b)}</td>
                      <td
                        className={`py-2 text-right font-semibold ${
                          row.diff > 0 ? 'text-rose-400' : row.diff < 0 ? 'text-emerald-400' : 'text-slate-500'
                        }`}
                      >
                        {row.diff > 0 ? '+' : ''}
                        {formatINR(row.diff)}
                      </td>
                      <td className="py-2 pl-2 hidden sm:table-cell">
                        <div className="grid grid-cols-2 items-center gap-0.5 h-2">
                          <div className="flex justify-end h-full">
                            {row.diff < 0 && (
                              <div className="h-full rounded-l bg-emerald-400" style={{ width: `${shiftW}%` }} />
                            )}
                          </div>
                          <div className="flex justify-start h-full">
                            {row.diff > 0 && (
                              <div className="h-full rounded-r bg-rose-400" style={{ width: `${shiftW}%` }} />
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      )}
      {/* Row 6: Income Drill-Down + Spending Habits & Frequency Intelligence */}
      {show('habits') && (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Income Sources & Accounts Drill-Down */}
        <div className="lg:col-span-5 rounded-2xl bg-orbit-card border border-emerald-500/20 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              Income Drill-Down
            </h3>
            <span className="text-sm font-mono-num font-bold text-emerald-400">
              +{formatINR(incomeAnalytics.totalIncome)}
            </span>
          </div>

          <div className="space-y-2">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">By Source (Click to inspect)</div>
            {incomeAnalytics.byCategory.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">No income recorded in this date range.</p>
            ) : (
              incomeAnalytics.byCategory.map((item) => {
                const iconStyle = getCategoryIcon(item.name, 'income', 'w-3.5 h-3.5', customCategoryIcons);
                const pct = incomeAnalytics.totalIncome > 0 ? Math.round((item.amount / incomeAnalytics.totalIncome) * 100) : 0;
                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => onDrillDownCategory(item.name)}
                    className="w-full flex items-center justify-between gap-2 p-2.5 rounded-xl bg-orbit-bg border border-white/6 hover:border-emerald-500/40 transition text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${iconStyle.bg} ${iconStyle.text}`}>
                        {iconStyle.icon}
                      </span>
                      <div className="text-left min-w-0">
                        <div className="font-semibold text-white truncate">{item.name}</div>
                        <div className="text-[10px] text-slate-500">{item.count} credit{item.count > 1 ? 's' : ''} · {pct}%</div>
                      </div>
                    </div>
                    <span className="font-mono-num font-bold text-emerald-400 shrink-0">+{formatINR(item.amount)}</span>
                  </button>
                );
              })
            )}
          </div>

          {incomeAnalytics.byAccount.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-white/6">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Credited Into Accounts</div>
              {incomeAnalytics.byAccount.map((acc) => (
                <button
                  key={acc.name}
                  type="button"
                  onClick={() => onDrillDownAccount(acc.name)}
                  className="w-full flex items-center justify-between text-xs py-1.5 px-2 rounded-lg hover:bg-white/5 transition"
                >
                  <span className="text-slate-300 truncate">{acc.name}</span>
                  <span className="font-mono-num text-emerald-400 font-medium">+{formatINR(acc.amount)}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Spending Habits & Frequency ("How Often Am I Spending?") */}
        <div className="lg:col-span-7 rounded-2xl bg-orbit-card border border-white/8 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-amber-400" />
              Spending Habits & Frequency
            </h3>
            <span className="text-[11px] text-slate-400">{describeDateRange(dateRange)}</span>
          </div>

          {/* 4 Habit Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl bg-orbit-bg border border-white/6">
              <span className="block text-[10px] text-slate-500">Spend Frequency</span>
              <span className="text-base font-bold font-mono-num text-white">
                {habitAnalytics.txnsPerDay.toFixed(1)}<span className="text-[10px] font-normal text-slate-400">/day</span>
              </span>
            </div>
            <div className="p-3 rounded-xl bg-orbit-bg border border-white/6">
              <span className="block text-[10px] text-slate-500">Avg Ticket Size</span>
              <span className="text-base font-bold font-mono-num text-amber-400">
                {formatINR(habitAnalytics.avgTicket, true)}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-orbit-bg border border-white/6">
              <span className="block text-[10px] text-slate-500">No-Spend Days</span>
              <span className="text-base font-bold font-mono-num text-emerald-400">
                {habitAnalytics.noSpendDays} <span className="text-[10px] font-normal text-slate-400">of {habitAnalytics.spanDays}d</span>
              </span>
            </div>
            <div className="p-3 rounded-xl bg-orbit-bg border border-white/6">
              <span className="block text-[10px] text-slate-500">Peak Spend Day</span>
              <span className="text-base font-bold text-rose-400">
                {habitAnalytics.peakDay?.day || '—'}
              </span>
            </div>
          </div>

          {/* Day of Week Bar Chart */}
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Spending by Day of Week
            </div>
            <div className="h-40 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={habitAnalytics.dayOfWeek} margin={{ top: 4, right: 6, left: 0, bottom: 0 }}>
                  <XAxis dataKey="day" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#94A3B8', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(v) => formatINR(Number(v), true)} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0B0D12', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '10px', fontSize: '12px', color: '#F8FAFC' }}
                    formatter={(v, name) => (name === 'spend' ? [formatINR(Number(v)), 'Total Spent'] : [v, 'Transactions'])}
                  />
                  <Bar dataKey="spend" fill="#6366F1" radius={[5, 5, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
      )}

      {/* Row 7: Time-of-Day Rhythm + Ticket Size + Most Frequent Habits */}
      {show('habits') && (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Time of Day */}
        <div className="rounded-2xl bg-orbit-card border border-white/8 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-sky-400" /> When You Spend
          </h3>
          <div className="space-y-2.5">
            {habitAnalytics.timeBuckets.map((tb) => {
              const pct = habitAnalytics.expenseCount > 0 ? Math.round((tb.count / habitAnalytics.expenseCount) * 100) : 0;
              return (
                <div key={tb.slot} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">{tb.slot}</span>
                    <span className="font-mono-num text-slate-400">
                      {tb.count}x · <strong className="text-white">{formatINR(tb.spend, true)}</strong>
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
                    <div className="h-full bg-sky-400 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Ticket Size Distribution */}
        <div className="rounded-2xl bg-orbit-card border border-white/8 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">Spend Size Distribution</h3>
          <div className="space-y-2.5">
            {habitAnalytics.ticketBuckets.map((tb) => {
              const pct = habitAnalytics.expenseCount > 0 ? Math.round((tb.count / habitAnalytics.expenseCount) * 100) : 0;
              return (
                <div key={tb.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300 font-mono-num">{tb.label}</span>
                    <span className="font-mono-num text-slate-400">
                      {tb.count} txns ({pct}%) · <strong className="text-white">{formatINR(tb.spend, true)}</strong>
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
                    <div className="h-full bg-amber-400 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Most Frequent Habits */}
        <div className="rounded-2xl bg-orbit-card border border-white/8 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Repeat className="w-4 h-4 text-emerald-400" /> Most Frequent Habits
          </h3>
          <div className="space-y-2">
            {habitAnalytics.mostFrequent.map((h) => {
              const iconStyle = getCategoryIcon(h.category, 'expense', 'w-3.5 h-3.5', customCategoryIcons);
              return (
                <button
                  key={h.category}
                  type="button"
                  onClick={() => onDrillDownCategory(h.category)}
                  className="w-full flex items-center justify-between gap-2 text-xs p-2 rounded-xl bg-orbit-bg border border-white/6 hover:border-emerald-500/40 transition text-left"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${iconStyle.bg} ${iconStyle.text}`}>
                      {iconStyle.icon}
                    </span>
                    <span className="text-slate-200 truncate font-medium">{h.category}</span>
                  </div>
                  <div className="font-mono-num text-right shrink-0">
                    <span className="text-emerald-400 font-semibold">{h.count}x</span>
                    <span className="text-slate-500 text-[10px] block">avg {formatINR(h.avg, true)}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      )}
    </div>
  );
};
