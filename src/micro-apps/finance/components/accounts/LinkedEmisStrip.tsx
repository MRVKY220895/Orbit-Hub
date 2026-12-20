import React from 'react';
import { CheckCircle2, Landmark } from 'lucide-react';
import { computeLoanAnalytics } from '../../loanEngine';
import { formatINR } from '../../store';
import type { LiabilityItem } from '../../types';

interface LinkedEmisStripProps {
  accountName: string;
  activeMonth: string;
  liabilities: LiabilityItem[];
  onPayLoanEmi?: (loanId: string, account: string, amount: number) => void;
}

/**
 * Shows all Loans/EMIs linked to a specific Bank Account or Credit Card,
 * with 1-click Pay/Log EMI synced straight back to Liabilities & Loans Tracker.
 */
export const LinkedEmisStrip: React.FC<LinkedEmisStripProps> = ({
  accountName,
  activeMonth,
  liabilities,
  onPayLoanEmi,
}) => {
  const linked = liabilities.filter((l) => l.paymentAccount === accountName);
  if (linked.length === 0) return null;

  return (
    <div className="space-y-1.5 pt-2 border-t border-white/6">
      <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-rose-300">
        <span className="inline-flex items-center gap-1">
          <Landmark className="w-3 h-3" /> Linked EMIs ({linked.length})
        </span>
        <span className="text-slate-500 font-normal normal-case">Synced with Loans Tracker</span>
      </div>
      {linked.map((loan) => {
        const analytics = computeLoanAnalytics(loan);
        const isPaid = Boolean(loan.lastPaidMonths?.[activeMonth]);
        return (
          <div
            key={loan.id}
            className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-orbit-bg/80 border border-rose-500/15 text-[11px]"
          >
            <div className="min-w-0">
              <div className="font-semibold text-white truncate">{loan.name}</div>
              <div className="text-[10px] font-mono-num text-slate-400">
                EMI {formatINR(analytics.effectiveEmi)} · Bal {formatINR(analytics.livePrincipal, true)} · {analytics.liveEmisRemaining} left
              </div>
            </div>
            {onPayLoanEmi && analytics.effectiveEmi > 0 && analytics.livePrincipal > 0 && (
              isPaid ? (
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 text-[10px] font-semibold shrink-0">
                  <CheckCircle2 className="w-3 h-3" /> Paid ✓
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onPayLoanEmi(loan.id, accountName, analytics.effectiveEmi)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/35 text-rose-200 text-[10px] font-bold transition cursor-pointer shrink-0"
                >
                  <CheckCircle2 className="w-3 h-3" /> Log EMI
                </button>
              )
            )}
          </div>
        );
      })}
    </div>
  );
};
