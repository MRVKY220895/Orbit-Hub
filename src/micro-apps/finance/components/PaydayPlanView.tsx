import React from 'react';
import { Layers, Send, Sparkles } from 'lucide-react';
import { formatMonthLabel } from '../store';
import { usePaydayPlan, type PaydayPlanViewProps } from './payday/usePaydayPlan';
import { PaydaySalaryPoolCard } from './payday/PaydaySalaryPoolCard';
import { PaydayRunbookCard } from './payday/PaydayRunbookCard';
import { PaydayTransfersSection } from './payday/PaydayTransfersSection';
import { PaydayBucketsSection } from './payday/PaydayBucketsSection';

export const PaydayPlanView: React.FC<PaydayPlanViewProps> = (props) => {
  const ctx = usePaydayPlan(props);
  const { activeMonth, embeddedInAccounts, onBackToAccounts, setSubView, subView, visibleRunbookCount, visibleRunbookDone } = ctx;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            Account Buckets & Payday Split
          </h2>
          <p className="text-xs text-slate-400">
            Track accumulated category balances inside each bank account & run your payday split ({formatMonthLabel(activeMonth)})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {embeddedInAccounts && onBackToAccounts ? (
            <button
              type="button"
              onClick={onBackToAccounts}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 transition"
            >
              ← Back to Accounts & Buckets
            </button>
          ) : (
            <div className="flex items-center gap-1 p-1 rounded-xl bg-orbit-card border border-white/8">
              <button
                type="button"
                onClick={() => setSubView('envelopes')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  subView === 'envelopes'
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" /> Account Buckets
              </button>
              <button
                type="button"
                onClick={() => setSubView('split')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  subView === 'split'
                    ? 'bg-indigo-500/20 text-indigo-400'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Send className="w-3.5 h-3.5" /> Payday Runbook
                {visibleRunbookCount - visibleRunbookDone > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-mono-num">
                    {visibleRunbookCount - visibleRunbookDone}
                  </span>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
      {subView === 'split' && (
        <div className="space-y-4">
          <PaydaySalaryPoolCard ctx={ctx} />
          <PaydayRunbookCard ctx={ctx} />
          <PaydayTransfersSection ctx={ctx} />
        </div>
      )}
      {subView === 'envelopes' && <PaydayBucketsSection ctx={ctx} />}
    </div>
  );
};
