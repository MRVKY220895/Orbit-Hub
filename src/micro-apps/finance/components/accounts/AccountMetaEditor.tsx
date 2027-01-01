import React from 'react';
import { Check, Trash2, X } from 'lucide-react';
import { getCurrencySymbol } from '../../../../core/currency';
import type { AccountMeta, CreditCardNetwork } from '../../types';

export interface AccountMetaDraft {
  name: string;
  group: AccountMeta['group'];
  note: string;
  defaultRollover: boolean;
  creditLimit: string;
  statementDay: string;
  dueDay: string;
  last4: string;
  network: CreditCardNetwork;
}

interface AccountMetaEditorProps {
  accountName: string;
  draft: AccountMetaDraft;
  error?: string | null;
  canDelete?: boolean;
  onDelete?: () => void;
  onChange: (updater: (prev: AccountMetaDraft) => AccountMetaDraft) => void;
  onSave: () => void;
  onCancel: () => void;
}

export const ACCOUNT_GROUP_LABELS: Record<AccountMeta['group'], string> = {
  bank: 'Bank Account',
  savings: 'Savings / Emergency',
  wallet: 'Cash in Hand / Wallet',
  credit_card: 'Credit Card',
  loan: 'Loan / EMI Account',
};

/**
 * Inline editor for ANY account's classification/type (move Bank <-> Savings/Emergency <-> Cash in Hand <-> Credit Card <-> Loan),
 * optional note, and Credit Card rules when type is 'credit_card'.
 */
export const AccountMetaEditor: React.FC<AccountMetaEditorProps> = ({
  accountName,
  draft,
  error,
  canDelete = false,
  onDelete,
  onChange,
  onSave,
  onCancel,
}) => {
  const isCard = draft.group === 'credit_card';

  return (
    <div
      aria-label={`Edit account ${accountName}`}
      className="p-3 rounded-xl bg-orbit-bg border border-cyan-500/30 space-y-2.5 text-xs"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <label className="sm:col-span-2 space-y-1">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
            Account Name
          </span>
          <input
            type="text"
            aria-label={`Account name for ${accountName}`}
            placeholder="e.g. HDFC Daily Spend"
            value={draft.name}
            onChange={(e) => onChange((d) => ({ ...d, name: e.target.value }))}
            className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-white font-semibold focus:border-cyan-400 focus:outline-none"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
            Account Type
          </span>
          <select
            aria-label={`Account type for ${accountName}`}
            value={draft.group}
            onChange={(e) =>
              onChange((d) => ({ ...d, group: e.target.value as AccountMeta['group'] }))
            }
            className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-white focus:border-cyan-400 focus:outline-none"
          >
            {(Object.keys(ACCOUNT_GROUP_LABELS) as AccountMeta['group'][]).map((g) => (
              <option key={g} value={g} className="bg-orbit-card text-white">
                {ACCOUNT_GROUP_LABELS[g]}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Note / Tag (Optional)
          </span>
          <input
            type="text"
            placeholder="e.g. Emergency backup, Physical wallet..."
            value={draft.note}
            onChange={(e) => onChange((d) => ({ ...d, note: e.target.value }))}
            className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-white focus:border-cyan-400 focus:outline-none"
          />
        </label>
      </div>
      {draft.group !== 'credit_card' && draft.group !== 'loan' && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/8">
          <div className="min-w-0">
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-300">
              Bucket Rollover Default
            </span>
            <span className="block text-[10.5px] text-slate-400">
              {draft.defaultRollover
                ? 'Unspent balances carry into next month (unless a bucket overrides).'
                : 'Buckets reset to ₹0 carry-in and ignore starting balance each month.'}
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={draft.defaultRollover}
            aria-label={`Default rollover for ${accountName}`}
            onClick={() => onChange((d) => ({ ...d, defaultRollover: !d.defaultRollover }))}
            className={`inline-flex items-center gap-1.5 rounded-full border pl-1 pr-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition cursor-pointer shrink-0 ${
              draft.defaultRollover
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
            }`}
          >
            <span
              className={`w-6 h-3.5 rounded-full relative transition-colors ${
                draft.defaultRollover ? 'bg-emerald-500' : 'bg-amber-500/60'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-2.5 h-2.5 rounded-full bg-white shadow transition-transform ${
                  draft.defaultRollover ? 'translate-x-2.5' : 'translate-x-0'
                }`}
              />
            </span>
            <span>{draft.defaultRollover ? 'Rollover' : 'Reset'}</span>
          </button>
        </div>
      )}

      {error && (
        <p className="text-[11px] font-semibold text-rose-400">{error}</p>
      )}

      {isCard && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1.5 border-t border-white/8">
          <label className="space-y-1">
            <span className="text-[10px] text-slate-400">{`Credit Limit (${getCurrencySymbol()})`}</span>
            <input
              type="number"
              min="0"
              step="1"
              placeholder="100000"
              value={draft.creditLimit}
              onChange={(e) => onChange((d) => ({ ...d, creditLimit: e.target.value }))}
              className="w-full px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-white font-mono-num focus:border-cyan-400 focus:outline-none"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] text-slate-400">Network</span>
            <select
              value={draft.network}
              onChange={(e) => onChange((d) => ({ ...d, network: e.target.value as CreditCardNetwork }))}
              className="w-full px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-white focus:border-cyan-400 focus:outline-none"
            >
              <option value="Visa">Visa</option>
              <option value="Mastercard">Mastercard</option>
              <option value="RuPay">RuPay</option>
              <option value="Amex">Amex</option>
              <option value="Other">Other</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[10px] text-slate-400">Last 4 Digits</span>
            <input
              type="text"
              maxLength={4}
              placeholder="4821"
              value={draft.last4}
              onChange={(e) =>
                onChange((d) => ({ ...d, last4: e.target.value.replace(/\D/g, '').slice(0, 4) }))
              }
              className="w-full px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-white font-mono-num focus:border-cyan-400 focus:outline-none"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] text-slate-400">Bill Day (1-31)</span>
            <input
              type="number"
              min="1"
              max="31"
              placeholder="15"
              value={draft.statementDay}
              onChange={(e) => onChange((d) => ({ ...d, statementDay: e.target.value }))}
              className="w-full px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-white font-mono-num focus:border-cyan-400 focus:outline-none"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] text-slate-400">Due Day (1-31)</span>
            <input
              type="number"
              min="1"
              max="31"
              placeholder="5"
              value={draft.dueDay}
              onChange={(e) => onChange((d) => ({ ...d, dueDay: e.target.value }))}
              className="w-full px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-white font-mono-num focus:border-cyan-400 focus:outline-none"
            />
          </label>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div>
          {canDelete && onDelete && (
            <button
              type="button"
              onClick={onDelete}
              title="Remove this empty/duplicate account permanently (synced across devices)"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-xs font-semibold text-rose-400 transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Remove Empty Account
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-slate-300 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" /> Cancel
          </button>
          <button
            type="button"
            onClick={onSave}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" /> Save Account
          </button>
        </div>
      </div>
    </div>
  );
};
