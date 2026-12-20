import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, CreditCard, ShieldCheck, X } from 'lucide-react';
import { getCurrencySymbol } from '../../../../core/currency';
import { computeCreditCardStats, type CreditCardBillHoldEntry } from '../../creditCardEngine';
import { formatINR, type ComputedAccount } from '../../store';

interface PayCardBillModalProps {
  card: ComputedAccount | null;
  accounts: ComputedAccount[];
  billHolds?: CreditCardBillHoldEntry[];
  defaultFromAccount?: string;
  onClose: () => void;
  onConfirmPay: (fromAccount: string, cardName: string, amount: number, dateStr: string, notes: string) => void;
}

function todayDateStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

/**
 * Clean mobile-friendly modal to pay a Credit Card bill via a double-entry transfer
 * (From Bank/Wallet -> To Credit Card). Nullifies card balance back to ₹0 with zero double-counting!
 */
export const PayCardBillModal: React.FC<PayCardBillModalProps> = ({
  card,
  accounts,
  billHolds = [],
  defaultFromAccount,
  onClose,
  onConfirmPay,
}) => {
  const sourceAccounts = useMemo(
    () => accounts.filter((a) => a.group !== 'credit_card' && a.group !== 'loan' && a.name !== card?.name),
    [accounts, card?.name]
  );

  const [fromAccount, setFromAccount] = useState('');
  const [amount, setAmount] = useState('');
  const [dateStr, setDateStr] = useState(todayDateStr);
  const [notes, setNotes] = useState('');

  const stats = useMemo(() => (card ? computeCreditCardStats(card) : null), [card]);

  useEffect(() => {
    if (!card || !stats) return;
    const topFundedBank =
      billHolds.find((h) => sourceAccounts.some((a) => a.name === h.bank))?.bank;
    const preferred =
      topFundedBank ||
      (defaultFromAccount && sourceAccounts.some((a) => a.name === defaultFromAccount)
        ? defaultFromAccount
        : undefined) ||
      [...sourceAccounts].sort((a, b) => b.balance - a.balance)[0]?.name ||
      '';
    setFromAccount(preferred);
    setAmount(stats.used > 0 ? String(stats.used) : '');
    setDateStr(todayDateStr());
    setNotes(`${card.name} bill payment`);
  }, [card, stats?.used, defaultFromAccount, sourceAccounts, billHolds]);

  if (!card || !stats) return null;

  const payAmt = Math.max(0, parseFloat(amount) || 0);
  const srcMeta = sourceAccounts.find((a) => a.name === fromAccount);
  const srcAfter = srcMeta ? Math.round((srcMeta.balance - payAmt) * 100) / 100 : 0;
  const cardAfter = Math.round((card.balance + payAmt) * 100) / 100;
  const dueAfter = Math.max(0, Math.round(-cardAfter * 100) / 100);
  const clearsInFull = stats.used > 0 && dueAfter === 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fromAccount || payAmt <= 0) return;
    onConfirmPay(fromAccount, card.name, payAmt, dateStr, notes.trim());
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Pay ${card.name} Bill`}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-orbit-card border border-cyan-500/30 shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-white/8">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-cyan-500/15 text-cyan-300 flex items-center justify-center shrink-0">
              <CreditCard className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-white truncate">Pay Card Bill</h3>
              <p className="text-[11px] text-slate-400 truncate">
                {card.name}
                {card.last4 ? ` · •••• ${card.last4}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Pay Bill Modal"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/8 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4">
          <div className="p-3 rounded-xl bg-orbit-bg border border-white/8 flex items-center justify-between gap-2 text-xs">
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-slate-400">
                Current Due
              </span>
              <span className={`text-lg font-extrabold font-mono-num ${stats.used > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                {stats.used > 0 ? formatINR(stats.used) : `${getCurrencySymbol()}0 Cleared`}
              </span>
            </div>
            {stats.limit > 0 && (
              <div className="text-right font-mono-num">
                <span className="block text-[10px] uppercase tracking-wider text-slate-400 font-sans">
                  Limit · Avail
                </span>
                <span className="text-xs text-slate-200">
                  {formatINR(stats.limit, true)} · <strong className="text-cyan-300">{formatINR(stats.available, true)}</strong>
                </span>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Pay From Bank Account
            </label>
            <select
              required
              value={fromAccount}
              onChange={(e) => setFromAccount(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-orbit-bg border border-white/10 text-sm text-white focus:border-cyan-400 focus:outline-none"
            >
              <option value="" disabled className="bg-orbit-card text-slate-400">
                Select bank / wallet...
              </option>
              {sourceAccounts.map((a) => (
                <option key={a.name} value={a.name} className="bg-orbit-card text-white">
                  {a.name} ({formatINR(a.balance)})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Payment Amount
                </label>
                {stats.used > 0 && (
                  <button
                    type="button"
                    onClick={() => setAmount(String(stats.used))}
                    className="text-[10.5px] font-bold text-cyan-300 hover:underline cursor-pointer"
                  >
                    Full Due
                  </button>
                )}
              </div>
              <input
                type="number"
                required
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2.5 rounded-xl bg-orbit-bg border border-white/10 text-sm font-mono-num font-bold text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Payment Date
              </label>
              <input
                type="date"
                required
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-orbit-bg border border-white/10 text-sm font-mono-num text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>

          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Note (e.g. HDFC BillDesk / CRED)"
            className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:border-cyan-400 focus:outline-none"
          />

          {/* Live Double-Entry Preview */}
          {srcMeta && payAmt > 0 && (
            <div className="p-3 rounded-xl bg-orbit-bg/85 border border-emerald-500/25 space-y-1.5 text-[11px]">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono-num">
                <span className="text-slate-300 font-sans truncate">{srcMeta.name}</span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="text-slate-400">{formatINR(srcMeta.balance, true)}</span>
                  <ArrowRight className="w-3 h-3 text-slate-500" />
                  <strong className={srcAfter < 0 ? 'text-rose-400' : 'text-white'}>
                    {formatINR(srcAfter, true)}
                  </strong>
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono-num">
                <span className="text-cyan-300 font-sans truncate">{card.name} Due</span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="text-rose-400">{formatINR(stats.used, true)}</span>
                  <ArrowRight className="w-3 h-3 text-slate-500" />
                  <strong className={dueAfter === 0 ? 'text-emerald-400' : 'text-amber-300'}>
                    {dueAfter === 0 ? `${getCurrencySymbol()}0 Cleared!` : formatINR(dueAfter, true)}
                  </strong>
                </span>
              </div>
              <p className="text-[10px] text-slate-400 flex items-center gap-1 pt-0.5">
                <ShieldCheck className="w-3 h-3 text-emerald-400 shrink-0" />
                Logged as a transfer — zero double-counting of monthly expenses.
              </p>
              {billHolds.length > 0 && (
                <div className="mt-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/20 px-2 py-1.5 text-[10px] text-cyan-200 space-y-0.5">
                  {billHolds.map((h) => (
                    <div key={h.bank}>
                      <strong>{formatINR(h.amount, true)}</strong> already reserved from <strong>{h.bank}</strong> ({h.buckets.join(', ')}) — paying clears the hold with zero double-deduction.
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!fromAccount || payAmt <= 0}
              className="orbit-tap inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-extrabold text-xs cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              {clearsInFull ? 'Pay & Clear Card' : 'Record Card Payment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
