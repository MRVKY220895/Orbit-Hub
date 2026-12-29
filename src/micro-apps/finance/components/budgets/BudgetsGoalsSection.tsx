import React, { useMemo } from 'react';
import { getCurrencySymbol } from '../../../../core/currency';
import { Plus, Trash2, Trophy, X, TrendingUp } from 'lucide-react';
import {
  computeEnvelopeMonthStatus,
  doesTransactionMatchEnvelope,
  formatINR,
  formatMonthLabel,
} from '../../store';
import type { BudgetsViewController } from './useBudgetsView';

export const BudgetsGoalsSection: React.FC<{ ctx: BudgetsViewController }> = ({ ctx }) => {
  const {
    accountMap,
    accounts,
    activeMonth,
    cumulativeByCategory,
    dueThisMonthTotal,
    goalAccount,
    goalKind,
    goalMonthly,
    goalName,
    goalTarget,
    goals,
    handleAddGoal,
    monthlyAvgBillsTotal,
    onSaveGoals,
    paydayPlan,
    recurringBills,
    setGoalAccount,
    setGoalKind,
    setGoalMonthly,
    setGoalName,
    setGoalTarget,
    setShowAddGoal,
    showAddGoal,
    transactions,
  } = ctx;

  const billStats = useMemo(() => {
    let paidCount = 0;
    let pendingCount = 0;
    let pendingTotal = 0;
    let overCount = 0;

    for (const bill of recurringBills) {
      if (bill.paidThisMonth) paidCount += 1;
      else if (bill.dueThisMonth) {
        pendingCount += 1;
        pendingTotal += bill.payableNow;
      }
      const matched = paydayPlan?.envelopes.find((env) =>
        doesTransactionMatchEnvelope(
          {
            account: bill.account,
            type: 'expense',
            category: bill.category,
            subCategory: bill.subCategory,
            notes: bill.name,
          },
          env
        )
      );
      if (matched && paydayPlan) {
        const st = computeEnvelopeMonthStatus(
          paydayPlan,
          matched.id,
          activeMonth,
          transactions,
          accounts
        );
        if (st.remaining < 0) overCount += 1;
      }
    }

    const totalBills = recurringBills.length;
    const paidPct = totalBills > 0 ? Math.round((paidCount / totalBills) * 100) : 0;
    return { totalBills, paidCount, paidPct, pendingCount, pendingTotal, overCount };
  }, [recurringBills, paydayPlan, activeMonth, transactions, accounts]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white tracking-tight flex items-start sm:items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400 shrink-0 mt-1 sm:mt-0" />
            <span>Savings Targets, Debt Payoff &amp; Recurring Bills</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Live progress toward milestones &amp; recurring bills for{' '}
            <span className="text-emerald-400 font-semibold">{formatMonthLabel(activeMonth)}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddGoal((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-slate-950 transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Add Target
        </button>
      </div>

      {/* 4-Tile KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="rounded-2xl bg-orbit-card border border-white/8 px-3.5 py-3">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Due in {formatMonthLabel(activeMonth)}
          </span>
          <strong className="block text-base sm:text-lg font-extrabold font-mono-num text-white mt-0.5">
            {formatINR(dueThisMonthTotal)}
          </strong>
          <span className="block text-[11px] font-mono-num text-slate-400">
            Avg {formatINR(monthlyAvgBillsTotal)}/mo
          </span>
        </div>

        <div className="rounded-2xl bg-orbit-card border border-white/8 px-3.5 py-3">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Paid
          </span>
          <strong className="block text-base sm:text-lg font-extrabold font-mono-num text-emerald-400 mt-0.5">
            {billStats.paidCount} / {billStats.totalBills}
          </strong>
          <span className="block text-[11px] font-mono-num text-slate-400">
            {billStats.paidPct}% cleared
          </span>
        </div>

        <div className="rounded-2xl bg-orbit-card border border-white/8 px-3.5 py-3">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Pending
          </span>
          <strong className="block text-base sm:text-lg font-extrabold font-mono-num text-amber-400 mt-0.5">
            {formatINR(billStats.pendingTotal)}
          </strong>
          <span className="block text-[11px] text-slate-400">
            {billStats.pendingCount} bill{billStats.pendingCount === 1 ? '' : 's'} waiting
          </span>
        </div>

        <div className="rounded-2xl bg-orbit-card border border-white/8 px-3.5 py-3">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Over Bucket
          </span>
          <strong
            className={`block text-base sm:text-lg font-extrabold font-mono-num mt-0.5 ${
              billStats.overCount > 0 ? 'text-rose-400' : 'text-emerald-400'
            }`}
          >
            {billStats.overCount}
          </strong>
          <span className="block text-[11px] text-slate-400">
            {billStats.overCount > 0 ? 'Needs top-up' : 'All within pool'}
          </span>
        </div>
      </div>

      {/* Add Target Form */}
      {showAddGoal && (
        <form
          onSubmit={handleAddGoal}
          className="rounded-2xl bg-orbit-card border border-emerald-500/35 p-4 grid grid-cols-1 sm:grid-cols-6 gap-3 items-end"
        >
          <div className="sm:col-span-2">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Target Name
            </label>
            <input
              type="text"
              required
              placeholder="e.g. House Downpayment, Car Fund..."
              value={goalName}
              onChange={(e) => setGoalName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Type
            </label>
            <select
              value={goalKind}
              onChange={(e) => setGoalKind(e.target.value as 'savings' | 'debt')}
              className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="savings" className="bg-orbit-card">Savings Goal</option>
              <option value="debt" className="bg-orbit-card">Debt / Loan Payoff</option>
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Linked Account
            </label>
            <select
              value={goalAccount}
              onChange={(e) => setGoalAccount(e.target.value)}
              className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="" className="bg-orbit-card">None (Manual)</option>
              {accounts.map((a) => (
                <option key={a.name} value={a.name} className="bg-orbit-card">
                  {a.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              {`Target / Monthly ${getCurrencySymbol()}`}
            </label>
            <div className="flex gap-1.5">
              <input
                type="number"
                required
                placeholder="Target"
                value={goalTarget}
                onChange={(e) => setGoalTarget(e.target.value)}
                className="w-1/2 px-2 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white focus:outline-none focus:border-emerald-500"
              />
              <input
                type="number"
                placeholder="/mo"
                value={goalMonthly}
                onChange={(e) => setGoalMonthly(e.target.value)}
                className="w-1/2 px-2 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
          <div className="flex gap-1.5">
            <button
              type="submit"
              className="flex-1 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs h-[34px] cursor-pointer"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => setShowAddGoal(false)}
              className="px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white h-[34px] cursor-pointer"
              aria-label="Cancel adding target"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </form>
      )}

      {/* Milestones Container */}
      <section className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white">Savings &amp; Debt Milestones</h3>
            <p className="text-[11px] text-slate-400">
              Live balance, monthly contribution, ETA &amp; progress ring
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddGoal(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/8 text-[11px] font-semibold text-slate-200 transition cursor-pointer"
          >
            <Plus className="w-3 h-3" /> Add Target
          </button>
        </div>

        {goals.length === 0 ? (
          <div className="rounded-xl bg-orbit-bg border border-dashed border-white/10 px-4 py-6 text-center">
            <p className="text-xs text-slate-400">
              No savings goals or debt payoff targets yet. Click <strong>+ Add Target</strong> to track milestones with ETA projections.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {goals.map((g) => {
              const current = g.linkedAccount
                ? accountMap.get(g.linkedAccount)?.balance || 0
                : g.linkedCategory
                ? cumulativeByCategory.get(g.linkedCategory) || 0
                : g.manualAmount || 0;

              const pct = g.targetAmount > 0 ? Math.min(100, (current / g.targetAmount) * 100) : 0;
              const remaining = Math.max(0, g.targetAmount - current);
              const monthsLeft =
                remaining > 0 && g.monthlyContribution > 0
                  ? Math.ceil(remaining / g.monthlyContribution)
                  : 0;

              const projectedDate =
                monthsLeft > 0
                  ? new Date(
                      new Date().getFullYear(),
                      new Date().getMonth() + monthsLeft,
                      1
                    ).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
                  : 'Achieved!';

              const radius = 19;
              const circ = 2 * Math.PI * radius;
              const offset = circ - (pct / 100) * circ;
              const stroke = g.kind === 'debt' ? '#6366F1' : '#10B981';

              return (
                <div
                  key={g.id}
                  className="rounded-xl bg-orbit-bg border border-white/8 px-3.5 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <span
                      className={`inline-block text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                        g.kind === 'debt'
                          ? 'bg-indigo-500/15 text-indigo-300'
                          : 'bg-emerald-500/15 text-emerald-400'
                      }`}
                    >
                      {g.kind === 'debt' ? 'Debt Payoff' : 'Savings Goal'}
                    </span>
                    <h4 className="text-[13px] font-bold text-white truncate">{g.name}</h4>
                    <div className="text-[11.5px] font-mono-num">
                      <strong className="text-white">{formatINR(current)}</strong>{' '}
                      <span className="text-slate-400">
                        of {formatINR(g.targetAmount)} · ETA {projectedDate}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-mono-num text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <TrendingUp className="w-3 h-3 text-emerald-400" />
                        {formatINR(g.monthlyContribution, true)}/mo
                      </span>
                      {monthsLeft > 0 && <span>· {monthsLeft} mos left</span>}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <div className="relative w-12 h-12 flex items-center justify-center">
                      <svg className="w-12 h-12 -rotate-90" viewBox="0 0 46 46">
                        <circle
                          cx="23"
                          cy="23"
                          r={radius}
                          fill="none"
                          stroke="rgba(148,163,184,0.2)"
                          strokeWidth="4.5"
                        />
                        <circle
                          cx="23"
                          cy="23"
                          r={radius}
                          fill="none"
                          stroke={stroke}
                          strokeWidth="4.5"
                          strokeLinecap="round"
                          strokeDasharray={circ}
                          strokeDashoffset={offset}
                        />
                      </svg>
                      <span className="absolute text-[10.5px] font-extrabold font-mono-num text-white">
                        {Math.round(pct)}%
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSaveGoals(goals.filter((x) => x.id !== g.id))}
                      title="Delete target"
                      aria-label={`Delete ${g.name}`}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
