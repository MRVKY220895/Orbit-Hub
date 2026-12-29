import React from 'react';
import { ResponsiveContainer, AreaChart, Area, Tooltip, XAxis } from 'recharts';
import { TrendingUp, TrendingDown, Wallet, Sparkles, ArrowRight, CheckCircle2, Clock, Zap, CalendarClock, ChevronDown, ChevronRight, AlertCircle } from 'lucide-react';
import { buildCreditCardNameSet, computeEnvelopeMonthStatus, formatINR, formatMonthLabel, getMonthKey, resolveEnvelopeForTransaction } from '../store';
import { getAccountBadge, getCategoryIcon } from '../icons';
import { describeDateRange } from './DateRangeBar';
import { BucketUsageSection } from './overview/BucketUsageSection';
import { useOverviewView, type OverviewViewProps } from './overview/useOverviewView';
import { QUICK_PRESETS } from './overview/overviewMeta';

export const OverviewView: React.FC<OverviewViewProps> = (props) => {
  const ctx = useOverviewView(props);
  const { accounts, activeMonth, allTransactions, budgets, changeEnvViewMode, customAccountIcons, customCategoryIcons, dateRange, envFilter, envViewMode, envelopeSummary, expandedOverviewAccounts, liquidTotal, onEditTransaction, onOpenPayday, onPayRecurringBill, onQuickAddPreset, onQuickPayBill, onSelectAccountLedger, onSelectCategoryLedger, onViewAllTransactions, plan, prevMonthKey, savingsTotal, setEnvFilter, setExpandedOverviewAccounts, setShowActivityBudgetBadges, setShowAllEnvelopes, showActivityBudgetBadges, showAllEnvelopes, spendSparkline, stats, totalNetWorth, transactions } = ctx;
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

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 w-full sm:w-auto">
          <div className="flex flex-wrap items-center gap-1.5 max-w-full">
            <span className="text-[10px] uppercase tracking-wider text-slate-500 flex items-center gap-1 mr-0.5 shrink-0">
              <Zap className="w-3 h-3 text-amber-400" />
              <span className="hidden sm:inline">Quick Add:</span>
            </span>
            {QUICK_PRESETS.map((p) => {
              const iconStyle = getCategoryIcon(p.category, 'expense', 'w-3 h-3', customCategoryIcons);
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => onQuickAddPreset(p.category, p.account)}
                  className="orbit-tap inline-flex items-center gap-1.5 px-2.5 py-2 sm:py-1.5 rounded-xl bg-orbit-card border border-white/8 hover:border-emerald-500/40 text-[11px] font-medium text-slate-200 whitespace-nowrap shrink-0 transition cursor-pointer"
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
            className="orbit-tap flex items-center justify-between sm:justify-start gap-2 px-3.5 py-2 rounded-xl bg-orbit-card border border-white/10 hover:border-emerald-500/40 text-xs font-medium text-slate-200 transition cursor-pointer w-full sm:w-auto"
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

      {/* 4 Upgraded KPI Cards — Mobile: Hero Bezel + 2-up Income/Spent + Full Remaining */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-3.5">
        <div className="orbit-bezel orbit-hero-bezel col-span-2 sm:col-span-1">
          <div className="orbit-bezel-inner orbit-hero-card h-full bg-gradient-to-br from-[#151B28] to-[#11141D] p-3.5 sm:p-4">
            <div className="flex items-center justify-between mb-1.5 sm:mb-2.5">
              <span className="text-xs font-medium text-slate-400">Total Net Balance</span>
              <div className="w-7 h-7 rounded-lg bg-emerald-500/15 flex items-center justify-center text-emerald-400">
                <Wallet className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-2xl font-bold font-mono-num text-white tracking-tight">
              {formatINR(totalNetWorth)}
            </div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-1.5 text-[11px] font-mono-num text-slate-400">
              <span>Liquid: <strong className="text-slate-200">{formatINR(liquidTotal, true)}</strong></span>
              <span>·</span>
              <span>Savings: <strong className="text-emerald-400">{formatINR(savingsTotal, true)}</strong></span>
            </div>
          </div>
        </div>

        <div className="orbit-kpi-p1 rounded-2xl bg-orbit-card border border-white/8 p-3.5 sm:p-4 min-w-0">
          <div className="flex items-center justify-between gap-1 mb-1.5 sm:mb-2.5">
            <span className="text-[11px] sm:text-xs font-medium text-slate-400 truncate">Income ({describeDateRange(dateRange)})</span>
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-emerald-500/15 flex items-center justify-center text-emerald-400 shrink-0">
              <TrendingUp className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-lg sm:text-2xl font-bold font-mono-num text-emerald-400 tracking-tight truncate">
            +{formatINR(stats.income)}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] sm:text-[11px] mt-1.5 sm:mt-2">
            <span className="text-slate-500">{transactions.filter((t) => t.type === 'income').length} inflows</span>
            {dateRange.preset === 'month' && stats.incomeDeltaPct !== null && (
              <span className={`font-mono-num font-semibold ${stats.incomeDeltaPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {stats.incomeDeltaPct >= 0 ? '↑' : '↓'} {Math.abs(stats.incomeDeltaPct)}%
              </span>
            )}
          </div>
        </div>

        <div className="orbit-kpi-p2 rounded-2xl bg-orbit-card border border-white/8 p-3.5 sm:p-4 min-w-0">
          <div className="flex items-center justify-between gap-1 mb-1.5 sm:mb-2.5">
            <span className="text-[11px] sm:text-xs font-medium text-slate-400 truncate">Spent vs Plan</span>
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-rose-500/15 flex items-center justify-center text-rose-400 shrink-0">
              <TrendingDown className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="flex items-baseline justify-between gap-1">
            <div className="text-lg sm:text-2xl font-bold font-mono-num text-rose-400 tracking-tight truncate">
              -{formatINR(stats.expense)}
            </div>
            {dateRange.preset === 'month' && stats.expenseDeltaPct !== null && (
              <span className={`text-[10px] sm:text-[11px] font-mono-num font-semibold shrink-0 ${stats.expenseDeltaPct <= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {stats.expenseDeltaPct >= 0 ? '↑' : '↓'}{Math.abs(stats.expenseDeltaPct)}%
              </span>
            )}
          </div>
          <div className="h-1.5 rounded-full bg-white/8 overflow-hidden mt-2">
            {envelopeSummary.usagePct > 0 && (
              <div
                className={`h-full rounded-full transition-all ${
                  envelopeSummary.usagePct >= 95
                    ? 'bg-rose-500'
                    : envelopeSummary.usagePct >= 75
                    ? 'bg-amber-400'
                    : 'bg-emerald-500'
                }`}
                style={{ width: `${Math.min(100, envelopeSummary.usagePct)}%` }}
              />
            )}
          </div>
        </div>

        <div className="orbit-kpi-p3 col-span-2 sm:col-span-1 rounded-2xl bg-orbit-card border border-white/8 p-3.5 sm:p-4 flex sm:block items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center justify-between mb-1 sm:mb-2.5">
              <span className="text-xs font-medium text-slate-400">Plan Remaining ({formatMonthLabel(activeMonth)})</span>
              <div className="hidden sm:flex w-7 h-7 rounded-lg bg-indigo-500/15 items-center justify-center text-indigo-400">
                <Sparkles className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono-num text-white tracking-tight">
              {formatINR(envelopeSummary.totalRemaining)}
            </div>
          </div>
          <p className="text-[11px] text-slate-500 sm:mt-2 shrink-0 text-right sm:text-left">
            Net:{' '}
            <span className={`font-mono-num font-medium ${stats.net >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {stats.net >= 0 ? '+' : ''}
              {formatINR(stats.net, true)}
            </span>
            {stats.income >= 100 && Math.abs(stats.savingsRate) <= 999 ? ` (${stats.savingsRate}%)` : ''}
          </p>
        </div>
      </div>

      {/* Actual Account Balances Quick Strip (All Banks Visible Above the Fold) */}
      {accounts.length > 0 && (
        <div className="rounded-2xl bg-orbit-card border border-white/8 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5 text-emerald-400" /> Actual Account Balances ({accounts.length})
            </span>
            <span className="text-xs font-mono-num font-bold text-white">
              Total: {formatINR(totalNetWorth)}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:[grid-template-columns:repeat(auto-fit,minmax(148px,1fr))] gap-2">
            {accounts.map((acc) => {
              const badge = getAccountBadge(acc.name, 'w-3.5 h-3.5', customAccountIcons);
              return (
                <button
                  key={acc.name}
                  type="button"
                  onClick={() => onSelectAccountLedger(acc.name)}
                  className="text-left p-2.5 rounded-xl bg-orbit-bg border border-white/6 hover:border-emerald-500/40 transition flex flex-col justify-between gap-1.5"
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

      {/* Budget Envelopes Usage & Remaining — Account-Wise / Category-Wise Explorer */}
      <BucketUsageSection
        activeMonth={activeMonth}
        allActiveEnvelopes={envelopeSummary.allActiveEnvelopes}
        accounts={accounts}
        customCategoryIcons={customCategoryIcons}
        customAccountIcons={customAccountIcons}
        envViewMode={envViewMode}
        envFilter={envFilter}
        showAllEnvelopes={showAllEnvelopes}
        onChangeEnvViewMode={changeEnvViewMode}
        onChangeEnvFilter={setEnvFilter}
        onToggleShowAll={() => setShowAllEnvelopes((v) => !v)}
        onSelectCategoryLedger={onSelectCategoryLedger}
        onOpenPayday={onOpenPayday}
      />

      {/* Upcoming Unpaid Bills Countdown Strip */}
      {envelopeSummary.upcomingBills.length > 0 && (
        <div className="rounded-2xl bg-orbit-card border border-amber-500/20 p-4 space-y-3">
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
                  className="p-2.5 rounded-xl bg-orbit-bg border border-white/6 flex flex-col justify-between gap-2"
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
          <div className="rounded-2xl bg-orbit-card border border-white/8 p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-semibold text-white">Accounts & Balances</h3>
                <span className="text-[10px] font-mono-num text-emerald-400 font-semibold">
                  Actual Total: {formatINR(totalNetWorth)}
                </span>
              </div>
              <span className="hidden sm:inline text-[11px] text-slate-500">Expand for buckets · Click name for ledger</span>
            </div>
            <div className="space-y-2">
              {accounts.map((acc) => {
                const badge = getAccountBadge(acc.name, 'w-3.5 h-3.5', customAccountIcons);
                const accBuckets = plan.envelopes
                  .filter((e) => e.account === acc.name)
                  .map((e) => ({
                    ...e,
                    ...computeEnvelopeMonthStatus(plan, e.id, activeMonth, allTransactions, accounts),
                  }));
                const isExpanded = Boolean(expandedOverviewAccounts[acc.name]);

                return (
                  <div
                    key={acc.name}
                    className="rounded-xl bg-orbit-bg/80 border border-white/5 overflow-hidden transition"
                  >
                    <div className="flex items-center justify-between text-xs py-2 px-2.5 hover:bg-white/[0.04] transition">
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
                      <div className="px-3 pb-2.5 pt-1.5 border-t border-white/5 space-y-1.5 bg-orbit-sidebar/60">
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
          <div className="rounded-2xl bg-orbit-card border border-white/8 p-5">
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
            <div className="rounded-2xl bg-orbit-card border border-white/8 p-5">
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
          <div className="rounded-2xl bg-orbit-card border border-white/8 p-5">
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
                  const env = resolveEnvelopeForTransaction(t, plan.envelopes, {
                    creditCardNames: buildCreditCardNameSet(accounts),
                    allEnvelopes: plan.envelopes,
                    hubAccount: plan.hubAccount,
                  });

                  if (env) {
                    const st = computeEnvelopeMonthStatus(plan, env.id, tMonth, allTransactions, accounts);
                    const totalAvail = st.allocated + st.carryIn;
                    const spentPct = totalAvail > 0 ? Math.round((st.spent / totalAvail) * 100) : 0;
                    const remPct = Math.max(0, 100 - spentPct);
                    const over = st.remaining < 0;
                    const isSinkingCovered = st.statusKind === 'sinking_covered';
                    const isSavedPool = st.statusKind === 'saved_pool';
                    const overBadge = st.statusKind === 'over';
                    const capDenom = Math.max(totalAvail, st.cycleMonths > 1 ? st.cycleTarget : 0);
                    const displayPct = capDenom > 0 ? Math.round((st.spent / capDenom) * 100) : spentPct;
                    budgetBadge = (
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-mono-num font-semibold px-1.5 py-0.5 rounded-md mt-1 ${
                          overBadge
                            ? 'bg-rose-500/15 text-rose-400'
                            : isSinkingCovered || isSavedPool
                            ? 'bg-cyan-500/15 text-cyan-300'
                            : spentPct >= 80
                            ? 'bg-amber-500/15 text-amber-300'
                            : 'bg-emerald-500/15 text-emerald-400'
                        }`}
                      >
                        {isSinkingCovered
                          ? `${st.cycleMonths}M Bill Covered (${displayPct}% of ${formatINR(st.cycleTarget, true)})`
                          : isSavedPool
                          ? `From Saved Pool · ${remPct}% left (${formatINR(st.remaining, true)})`
                          : overBadge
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
