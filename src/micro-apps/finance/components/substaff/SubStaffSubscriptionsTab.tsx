import React from 'react';
import { Plus, Trash2, ExternalLink, Calendar, ArrowUpRight, PauseCircle, PlayCircle, Pencil, X } from 'lucide-react';
import type { SubscriptionItem } from '../../types';
import { formatMoney } from './subStaffMeta';
import type { SubStaffController } from './useSubStaff';

export const SubStaffSubscriptionsTab: React.FC<{ ctx: SubStaffController }> = ({ ctx }) => {
  const { accounts, currency, defaultAccount, editingSubId, handleSaveSub, onLogExpenseToLedger, onSaveSubscriptions, resetSubForm, setSubAccount, setSubAmount, setSubCat, setSubCycle, setSubName, setSubRenewal, setSubUrl, startEditSub, subAccount, subAmount, subCat, subCycle, subName, subRenewal, subTab, subUrl, subscriptions } = ctx;
  return (
    <>
      {subTab === 'subscriptions' && (
        <div className="space-y-4">
          <form
            onSubmit={handleSaveSub}
            className="p-4 rounded-2xl bg-[#12151E] border border-white/8 grid grid-cols-1 sm:grid-cols-6 gap-2.5"
          >
            <input
              value={subName}
              onChange={(e) => setSubName(e.target.value)}
              placeholder="Subscription (e.g. Netflix, iCloud)"
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
              required
            />
            <select
              value={subCat}
              onChange={(e) => setSubCat(e.target.value as SubscriptionItem['category'])}
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
            >
              <option>OTT / Streaming</option>
              <option>Cloud &amp; Software</option>
              <option>Telecom &amp; Internet</option>
              <option>Fitness &amp; Health</option>
              <option>News &amp; Music</option>
              <option>Other</option>
            </select>
            <input
              type="number"
              min="1"
              value={subAmount}
              onChange={(e) => setSubAmount(e.target.value)}
              placeholder="Amount"
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
              required
            />
            <select
              value={subCycle}
              onChange={(e) => setSubCycle(e.target.value as SubscriptionItem['billingCycle'])}
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
            >
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
              <option value="half-yearly">Half-Yearly</option>
              <option value="yearly">Yearly</option>
            </select>
            <input
              type="date"
              value={subRenewal}
              onChange={(e) => setSubRenewal(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
            />
            <select
              value={subAccount}
              onChange={(e) => setSubAccount(e.target.value)}
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
            >
              {(accounts.length > 0 ? accounts : [defaultAccount]).map((acc) => (
                <option key={acc} value={acc}>
                  Pay via: {acc}
                </option>
              ))}
            </select>
            <input
              value={subUrl}
              onChange={(e) => setSubUrl(e.target.value)}
              placeholder="Manage URL (optional)"
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
            />
            <div className="sm:col-span-2 flex items-center gap-2">
              <button
                type="submit"
                className="flex-1 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> {editingSubId ? 'Update Sub' : 'Add Sub'}
              </button>
              {editingSubId && (
                <button
                  type="button"
                  onClick={resetSubForm}
                  className="px-3 py-2 rounded-xl bg-white/8 text-slate-300 text-xs cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {subscriptions.length === 0 ? (
              <div className="md:col-span-2 p-8 text-center rounded-2xl border border-dashed border-white/10 text-xs text-slate-500">
                No subscriptions yet. Add Netflix, iCloud, Broadband, Gym, etc. — renewals auto-sync to Calendar &amp; Reminders!
              </div>
            ) : (
              subscriptions.map((s) => (
                <div
                  key={s.id}
                  className={`p-4 rounded-2xl border transition ${
                    s.status === 'active'
                      ? 'bg-[#12151E] border-white/10'
                      : 'bg-[#12151E]/50 border-white/5 opacity-65'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white">{s.name}</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/8 text-slate-300">
                          {s.category}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-2">
                        <Calendar className="w-3 h-3 text-emerald-400" />
                        Renews: <strong className="text-slate-200">{s.nextRenewalDate}</strong> · {s.billingCycle}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-base font-extrabold text-emerald-400">
                        {formatMoney(s.amount, currency)}
                      </div>
                      <div className="text-[10px] text-slate-500">{s.account || defaultAccount}</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 mt-3 pt-2.5 border-t border-white/6">
                    <button
                      type="button"
                      onClick={() =>
                        onLogExpenseToLedger({
                          amount: s.amount,
                          category: 'Subscriptions',
                          subCategory: s.name,
                          account: s.account || defaultAccount,
                          notes: `${s.name} (${s.billingCycle}) renewal`,
                        })
                      }
                      className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <ArrowUpRight className="w-3 h-3" /> Log Payment
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onSaveSubscriptions(
                          subscriptions.map((x) =>
                            x.id === s.id
                              ? { ...x, status: x.status === 'active' ? 'paused' : 'active', updatedAt: new Date().toISOString() }
                              : x
                          )
                        )
                      }
                      className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      {s.status === 'active' ? <PauseCircle className="w-3 h-3" /> : <PlayCircle className="w-3 h-3" />}
                      {s.status === 'active' ? 'Pause' : 'Resume'}
                    </button>
                    {s.url && (
                      <a
                        href={s.url}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-indigo-300 text-[11px] flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" /> Manage
                      </a>
                    )}
                    <div className="ml-auto flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEditSub(s)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/8 cursor-pointer"
                        title="Edit Subscription"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSaveSubscriptions(subscriptions.filter((x) => x.id !== s.id))}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </>
  );
};
