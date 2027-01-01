import React, { useMemo } from 'react';
import { CreditCard, Landmark, Layers, PiggyBank, Repeat, Users } from 'lucide-react';
import { computeCreditCardBillHolds, summarizeCreditCards } from '../creditCardEngine';
import { computeLoanAnalytics } from '../loanEngine';
import {
  buildCreditCardNameSet,
  computeEnvelopeMonthStatus,
  formatINR,
  getMonthKey,
  isCreditCardName,
  type ComputedAccount,
} from '../store';
import type {
  CategoryBudget,
  HomeStaffMember,
  LiabilityItem,
  PaydayPlan,
  RecurringBillConfig,
  SubscriptionItem,
  Transaction,
} from '../types';

interface AnalyticsInsightsPanelProps {
  filteredTransactions: Transaction[];
  allTransactions: Transaction[];
  accounts: ComputedAccount[];
  paydayPlan?: PaydayPlan;
  budgets?: CategoryBudget[];
  liabilities?: LiabilityItem[];
  subscriptions?: SubscriptionItem[];
  homeStaff?: HomeStaffMember[];
  recurringBills?: RecurringBillConfig[];
  activeMonth: string;
  onDrillDownAccount: (accountName: string) => void;
}

function monthlyNormalized(amount: number, cycle: string, customCycleMonths?: number): number {
  const n = Number(amount) || 0;
  if (cycle === 'bimonthly') return n / 2;
  if (cycle === 'quarterly') return n / 3;
  if (cycle === 'half-yearly') return n / 6;
  if (cycle === 'yearly') return n / 12;
  if (cycle === 'custom') return n / Math.min(60, Math.max(1, Number(customCycleMonths) || 1));
  return n;
}

/**
 * Full-spectrum Analytics panel unifying everything Orbit Hub now tracks:
 * - Savings Rate & Cash vs Credit Card Spend Split
 * - Credit Card Limit Utilization & CC Bill Hold
 * - Liabilities, Monthly EMIs & Debt-to-Income (DTI %)
 * - Fixed Monthly Floor (EMIs + Recurring Bills + Subscriptions + Home Staff)
 * - Live Envelope / Bucket Health (including spend routed via Credit Cards)
 */
export const AnalyticsInsightsPanel: React.FC<AnalyticsInsightsPanelProps> = ({
  filteredTransactions,
  allTransactions,
  accounts,
  paydayPlan,
  liabilities = [],
  subscriptions = [],
  homeStaff = [],
  recurringBills = [],
  activeMonth,
  onDrillDownAccount,
}) => {
  const metrics = useMemo(() => {
    const income = filteredTransactions
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + t.amount, 0);
    const expense = filteredTransactions
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);
    const net = income - expense;
    const savingsRatePct = income > 0 ? Math.round((net / income) * 100) : 0;

    const ccNames = buildCreditCardNameSet(accounts);
    const cardSpend = filteredTransactions
      .filter((t) => t.type === 'expense' && isCreditCardName(t.account, ccNames))
      .reduce((s, t) => s + t.amount, 0);
    const bankSpend = Math.max(0, expense - cardSpend);
    const cardSharePct = expense > 0 ? Math.round((cardSpend / expense) * 100) : 0;

    const ccSummary = summarizeCreditCards(accounts);
    const holds = computeCreditCardBillHolds(
      allTransactions,
      accounts,
      paydayPlan?.envelopes || [],
      paydayPlan?.hubAccount
    );

    const activeLoans = liabilities
      .map((l) => ({ loan: l, analytics: computeLoanAnalytics(l) }))
      .filter((x) => x.analytics.livePrincipal > 0);
    const monthlyEmi = activeLoans.reduce((s, x) => s + x.analytics.effectiveEmi, 0);
    const totalDebt = activeLoans.reduce((s, x) => s + x.analytics.livePrincipal, 0);

    // DTI against filtered income (falls back to active-month income if range has 0 income)
    const activeMonthIncome = allTransactions
      .filter((t) => !t.deletedAt && t.type === 'income' && getMonthKey(t.timestamp) === activeMonth)
      .reduce((s, t) => s + t.amount, 0);
    const dtiBase = income > 0 ? income : activeMonthIncome;
    const dtiPct = dtiBase > 0 ? Math.round((monthlyEmi / dtiBase) * 100) : 0;

    const activeSubs = subscriptions.filter((s) => s.status === 'active');
    const subsMo = activeSubs.reduce((s, i) => s + monthlyNormalized(i.amount, i.billingCycle, i.customCycleMonths), 0);

    const activeStaff = homeStaff.filter((s) => s.active);
    const staffMo = activeStaff.reduce((s, i) => s + (Number(i.monthlySalary) || 0), 0);

    const billsMo = recurringBills.reduce(
      (s, b) => s + monthlyNormalized(b.myShareAmount ?? b.amount, b.frequency),
      0
    );

    const fixedFloor = monthlyEmi + subsMo + staffMo + billsMo;

    const envelopes = (paydayPlan?.envelopes || [])
      .map((e) => ({
        ...e,
        ...computeEnvelopeMonthStatus(paydayPlan!, e.id, activeMonth, allTransactions, accounts),
      }))
      .filter((e) => e.allocated > 0 || e.carryIn > 0 || e.spent > 0)
      .sort((a, b) => b.pct - a.pct);

    const overBudgetCount = envelopes.filter((e) => e.remaining < 0).length;

    return {
      income,
      expense,
      net,
      savingsRatePct,
      cardSpend,
      bankSpend,
      cardSharePct,
      ccSummary,
      totalHold: holds.totalHold,
      activeLoans,
      monthlyEmi,
      totalDebt,
      dtiPct,
      activeSubs,
      subsMo,
      activeStaff,
      staffMo,
      billsMo,
      fixedFloor,
      envelopes,
      overBudgetCount,
    };
  }, [filteredTransactions, allTransactions, accounts, paydayPlan, liabilities, subscriptions, homeStaff, recurringBills, activeMonth]);

  return (
    <div className="space-y-4">
      {/* Unified Executive KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
            <PiggyBank className="w-3.5 h-3.5 text-emerald-400" /> Savings Rate
          </div>
          <div
            className={`text-xl font-extrabold font-mono-num ${
              metrics.income <= 0
                ? 'text-slate-300'
                : metrics.savingsRatePct >= 20
                ? 'text-emerald-400'
                : metrics.savingsRatePct >= 0
                ? 'text-amber-300'
                : 'text-rose-400'
            }`}
          >
            {metrics.income > 0 ? `${metrics.savingsRatePct}%` : '—'}
          </div>
          <div className="text-[11px] font-mono-num text-slate-400 truncate">
            Net {formatINR(metrics.net, true)}
          </div>
        </div>

        <div className="rounded-2xl bg-orbit-card border border-cyan-500/20 p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-cyan-300 font-semibold">
            <CreditCard className="w-3.5 h-3.5" /> Credit Cards
          </div>
          <div
            className={`text-xl font-extrabold font-mono-num ${
              metrics.ccSummary.overallUtilizationPct > 70
                ? 'text-rose-400'
                : metrics.ccSummary.overallUtilizationPct > 30
                ? 'text-amber-300'
                : 'text-cyan-300'
            }`}
          >
            {metrics.ccSummary.cards.length > 0 ? `${metrics.ccSummary.overallUtilizationPct}% used` : '0 cards'}
          </div>
          <div className="text-[11px] font-mono-num text-slate-400 truncate">
            {metrics.ccSummary.cards.length > 0
              ? `Due ${formatINR(metrics.ccSummary.totalUsed, true)} · Hold ${formatINR(metrics.totalHold, true)}`
              : 'Add cards under Accounts'}
          </div>
        </div>

        <div className="rounded-2xl bg-orbit-card border border-rose-500/20 p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-rose-300 font-semibold">
            <Landmark className="w-3.5 h-3.5" /> EMIs &amp; Debt (DTI)
          </div>
          <div className="text-xl font-extrabold font-mono-num text-white">
            {formatINR(metrics.monthlyEmi, true)}
            <span className="text-[11px] font-normal text-slate-400">/mo</span>
          </div>
          <div className="text-[11px] font-mono-num text-slate-400 truncate">
            {metrics.activeLoans.length > 0
              ? `${metrics.dtiPct}% DTI · Bal ${formatINR(metrics.totalDebt, true)}`
              : 'No active loans'}
          </div>
        </div>

        <div className="rounded-2xl bg-orbit-card border border-indigo-500/20 p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-indigo-300 font-semibold">
            <Repeat className="w-3.5 h-3.5" /> Fixed Monthly Floor
          </div>
          <div className="text-xl font-extrabold font-mono-num text-indigo-300">
            {formatINR(metrics.fixedFloor, true)}
          </div>
          <div className="text-[11px] font-mono-num text-slate-400 truncate">
            Subs {formatINR(metrics.subsMo, true)} · Staff {formatINR(metrics.staffMo, true)}
          </div>
        </div>
      </div>

      {/* Payment Rail Split + Fixed Obligations Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5 text-cyan-400" /> Payment Mode Split
            </h3>
            <span className="text-[11px] font-mono-num text-slate-400">
              Total {formatINR(metrics.expense, true)}
            </span>
          </div>
          <div className="h-3 rounded-full bg-white/8 overflow-hidden flex gap-0.5">
            {metrics.expense > 0 && (
              <>
                <div
                  className="h-full bg-emerald-400 transition-all duration-500"
                  style={{ width: `${Math.max(0, 100 - metrics.cardSharePct)}%` }}
                  title={`Bank / UPI / Wallet: ${formatINR(metrics.bankSpend)}`}
                />
                {metrics.cardSharePct > 0 && (
                  <div
                    className="h-full bg-cyan-400 transition-all duration-500"
                    style={{ width: `${metrics.cardSharePct}%` }}
                    title={`Credit Cards: ${formatINR(metrics.cardSpend)}`}
                  />
                )}
              </>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2.5 text-xs font-mono-num">
            <div className="p-2.5 rounded-xl bg-orbit-bg border border-white/6">
              <span className="block text-[10px] font-sans text-emerald-400 font-semibold">
                Bank / UPI / Wallet ({100 - metrics.cardSharePct}%)
              </span>
              <span className="text-sm font-bold text-white">{formatINR(metrics.bankSpend)}</span>
            </div>
            <div className="p-2.5 rounded-xl bg-orbit-bg border border-cyan-500/20">
              <span className="block text-[10px] font-sans text-cyan-300 font-semibold">
                Credit Cards ({metrics.cardSharePct}%)
              </span>
              <span className="text-sm font-bold text-cyan-200">{formatINR(metrics.cardSpend)}</span>
            </div>
          </div>

          {/* Per-card dues list */}
          {metrics.ccSummary.cards.length > 0 && (
            <div className="space-y-1.5 pt-1">
              {metrics.ccSummary.cards.map((c) => {
                const used = Math.max(0, -c.balance);
                const pct = c.creditLimit && c.creditLimit > 0 ? Math.round((used / c.creditLimit) * 100) : 0;
                return (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => onDrillDownAccount(c.name)}
                    className="w-full flex items-center justify-between gap-2 text-[11px] px-2.5 py-1.5 rounded-lg hover:bg-white/[0.04] transition cursor-pointer"
                  >
                    <span className="text-slate-200 truncate">{c.name}</span>
                    <span className="font-mono-num text-cyan-300 shrink-0">
                      {used > 0 ? `-${formatINR(used, true)}` : '₹0 Clear'}
                      {c.creditLimit ? ` · ${pct}%` : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-indigo-400" /> Monthly Commitments Breakdown
            </h3>
            <span className="text-[11px] font-mono-num text-indigo-300 font-bold">
              {formatINR(metrics.fixedFloor)}/mo
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono-num">
            <div className="p-2.5 rounded-xl bg-orbit-bg border border-rose-500/15">
              <span className="block text-[9.5px] font-sans text-rose-300">Loan EMIs ({metrics.activeLoans.length})</span>
              <span className="font-bold text-white">{formatINR(metrics.monthlyEmi, true)}</span>
            </div>
            <div className="p-2.5 rounded-xl bg-orbit-bg border border-amber-500/15">
              <span className="block text-[9.5px] font-sans text-amber-300">Bills ({recurringBills.length})</span>
              <span className="font-bold text-white">{formatINR(metrics.billsMo, true)}</span>
            </div>
            <div className="p-2.5 rounded-xl bg-orbit-bg border border-purple-500/15">
              <span className="block text-[9.5px] font-sans text-purple-300">Subs ({metrics.activeSubs.length})</span>
              <span className="font-bold text-white">{formatINR(metrics.subsMo, true)}</span>
            </div>
            <div className="p-2.5 rounded-xl bg-orbit-bg border border-emerald-500/15">
              <span className="block text-[9.5px] font-sans text-emerald-300">Staff ({metrics.activeStaff.length})</span>
              <span className="font-bold text-white">{formatINR(metrics.staffMo, true)}</span>
            </div>
          </div>
          {metrics.activeLoans.length > 0 && (
            <div className="space-y-1.5 pt-1">
              {metrics.activeLoans.slice(0, 4).map(({ loan, analytics }) => (
                <div
                  key={loan.id}
                  className="flex items-center justify-between gap-2 text-[11px] px-2.5 py-1.5 rounded-lg bg-orbit-bg/70"
                >
                  <div className="min-w-0 truncate">
                    <span className="text-slate-200 font-semibold">{loan.name}</span>
                    {loan.paymentAccount && (
                      <span className="ml-1.5 text-[9.5px] text-cyan-300">via {loan.paymentAccount}</span>
                    )}
                  </div>
                  <span className="font-mono-num text-rose-300 shrink-0">
                    {formatINR(analytics.effectiveEmi, true)}/mo · {analytics.liveEmisRemaining} left
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Live Bucket / Envelope Health (Credit-Card Aware) */}
      {metrics.envelopes.length > 0 && (
        <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-emerald-400" /> Bucket Health ({activeMonth})
            </h3>
            <span className="text-[11px] text-slate-400">
              {metrics.envelopes.length} active
              {metrics.overBudgetCount > 0 && (
                <span className="ml-2 px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-400 font-semibold text-[10px]">
                  {metrics.overBudgetCount} over budget
                </span>
              )}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {metrics.envelopes.slice(0, 6).map((env) => {
              const totalAvail = env.allocated + env.carryIn;
              const pct = totalAvail > 0 ? Math.round((env.spent / totalAvail) * 100) : 0;
              const over = env.remaining < 0;
              return (
                <div
                  key={env.id}
                  className={`p-3 rounded-xl bg-orbit-bg border space-y-1.5 text-xs ${
                    over ? 'border-rose-500/35' : 'border-white/6'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white truncate">{env.label}</span>
                    <span className={`font-mono-num text-[11px] font-bold shrink-0 ${over ? 'text-rose-400' : 'text-emerald-400'}`}>
                      {pct}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/8 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${over ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-400' : 'bg-emerald-400'}`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-1 text-[10px] font-mono-num text-slate-400">
                    <span className="truncate">
                      {formatINR(env.spent, true)} / {formatINR(totalAvail, true)}
                      {env.viaCardSpent > 0 && (
                        <span className="ml-1 text-cyan-300">({formatINR(env.viaCardSpent, true)} CC)</span>
                      )}
                    </span>
                    <span className={over ? 'text-rose-400' : 'text-slate-300'}>
                      {over ? `Over ${formatINR(Math.abs(env.remaining), true)}` : `${formatINR(env.remaining, true)} left`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
