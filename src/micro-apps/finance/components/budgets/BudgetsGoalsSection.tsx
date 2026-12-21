import React from 'react';
import { getCurrencySymbol } from '../../../../core/currency';
import { Plus, Trash2, Trophy, X, TrendingUp } from 'lucide-react';
import { formatINR, formatMonthLabel } from '../../store';
import type { BudgetsViewController } from './useBudgetsView';

export const BudgetsGoalsSection: React.FC<{ ctx: BudgetsViewController }> = ({ ctx }) => {
  const { accountMap, accounts, activeMonth, cumulativeByCategory, goalAccount, goalKind, goalMonthly, goalName, goalTarget, goals, handleAddGoal, onSaveGoals, setGoalAccount, setGoalKind, setGoalMonthly, setGoalName, setGoalTarget, setShowAddGoal, showAddGoal } = ctx;
  return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400" />
              Savings Targets, Debt Payoff & Recurring Bills
            </h2>
            <p className="text-xs text-slate-400">
              Live progress toward milestones & recurring bills for{' '}
              <span className="text-emerald-400 font-medium">{formatMonthLabel(activeMonth)}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddGoal((v) => !v)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-slate-950 transition"
          >
            <Plus className="w-3.5 h-3.5" /> Add Target
          </button>
        </div>

        {showAddGoal && (
          <form
            onSubmit={handleAddGoal}
            className="rounded-2xl bg-orbit-card border border-emerald-500/35 p-4 grid grid-cols-1 sm:grid-cols-6 gap-3 items-end"
          >
            <div className="sm:col-span-2">
              <label className="block text-[11px] text-slate-400 mb-1">Target Name</label>
              <input
                type="text"
                required
                placeholder="e.g. House Downpayment, Car Fund..."
                value={goalName}
                onChange={(e) => setGoalName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Type</label>
              <select
                value={goalKind}
                onChange={(e) => setGoalKind(e.target.value as 'savings' | 'debt')}
                className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
              >
                <option value="savings" className="bg-orbit-card">Savings Goal</option>
                <option value="debt" className="bg-orbit-card">Debt / Loan Payoff</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Linked Account</label>
              <select
                value={goalAccount}
                onChange={(e) => setGoalAccount(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
              >
                <option value="" className="bg-orbit-card">None (Manual)</option>
                {accounts.map((a) => (
                  <option key={a.name} value={a.name} className="bg-orbit-card">{a.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">{`Target / Monthly ${getCurrencySymbol()}`}</label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  required
                  placeholder="Target"
                  value={goalTarget}
                  onChange={(e) => setGoalTarget(e.target.value)}
                  className="w-1/2 px-2 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                />
                <input
                  type="number"
                  placeholder="/mo"
                  value={goalMonthly}
                  onChange={(e) => setGoalMonthly(e.target.value)}
                  className="w-1/2 px-2 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                />
              </div>
            </div>
            <div className="flex gap-1.5">
              <button
                type="submit"
                className="flex-1 py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-xs h-[34px]"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setShowAddGoal(false)}
                className="px-2.5 py-2 rounded-xl bg-white/5 text-slate-400 hover:text-white h-[34px]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                ? new Date(new Date().getFullYear(), new Date().getMonth() + monthsLeft, 1).toLocaleDateString(
                    'en-US',
                    { month: 'short', year: 'numeric' }
                  )
                : 'Achieved!';

            const radius = 20;
            const circ = 2 * Math.PI * radius;
            const offset = circ - (pct / 100) * circ;
            const stroke = g.kind === 'debt' ? '#6366F1' : '#10B981';

            return (
              <div
                key={g.id}
                className="rounded-2xl bg-orbit-card border border-white/8 p-4 flex items-center justify-between gap-4"
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span
                        className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                          g.kind === 'debt'
                            ? 'bg-indigo-500/15 text-indigo-300'
                            : 'bg-emerald-500/15 text-emerald-400'
                        }`}
                      >
                        {g.kind === 'debt' ? 'Debt Payoff' : 'Savings Goal'}
                      </span>
                      <h3 className="text-sm font-bold text-white truncate mt-1">{g.name}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSaveGoals(goals.filter((x) => x.id !== g.id))}
                      className="p-1 text-slate-500 hover:text-rose-400 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="text-xs font-mono-num">
                    <strong className="text-white">{formatINR(current)}</strong>{' '}
                    <span className="text-slate-500">of {formatINR(g.targetAmount)}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <TrendingUp className="w-3 h-3 text-emerald-400" />
                      {formatINR(g.monthlyContribution, true)}/mo
                    </span>
                    <span>·</span>
                    <span>
                      ETA: <strong className="text-slate-200">{projectedDate}</strong>
                      {monthsLeft > 0 ? ` (${monthsLeft} mos)` : ''}
                    </span>
                  </div>
                </div>

                {/* Circular Progress Ring */}
                <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
                  <svg className="w-14 h-14 -rotate-90" viewBox="0 0 48 48">
                    <circle cx="24" cy="24" r={radius} fill="none" stroke="rgba(148,163,184,0.16)" strokeWidth="5" />
                    <circle
                      cx="24"
                      cy="24"
                      r={radius}
                      fill="none"
                      stroke={stroke}
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeDasharray={circ}
                      strokeDashoffset={offset}
                    />
                  </svg>
                  <span className="absolute text-[11px] font-bold font-mono-num text-white">
                    {Math.round(pct)}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
  );
};
