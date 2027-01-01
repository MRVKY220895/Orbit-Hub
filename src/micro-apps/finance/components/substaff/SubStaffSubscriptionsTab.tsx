import React from 'react';
import { Plus, Trash2, ExternalLink, Calendar, ArrowUpRight, PauseCircle, PlayCircle, Pencil, X } from 'lucide-react';
import type { SubscriptionItem } from '../../types';
import {
  advanceRenewalDate,
  formatMoney,
  formatSubscriptionCycle,
  getSubscriptionCycleMonths,
} from './subStaffMeta';
import type { SubStaffController } from './useSubStaff';

export const SubStaffSubscriptionsTab: React.FC<{ ctx: SubStaffController }> = ({ ctx }) => {
  const {
    accounts,
    currency,
    defaultAccount,
    editingSubId,
    handleSaveSub,
    onLogExpenseToLedger,
    onSaveSubscriptions,
    resetSubForm,
    setSubAccount,
    setSubAmount,
    setSubCat,
    setSubCustomMonths,
    setSubCycle,
    setSubName,
    setSubRenewal,
    setSubUrl,
    startEditSub,
    subAccount,
    subAmount,
    subCat,
    subCustomMonths,
    subCycle,
    subName,
    subRenewal,
    subTab,
    subUrl,
    subscriptions,
  } = ctx;

  return (
    <>
      {subTab === 'subscriptions' && (
        <div className="space-y-4">
          <form
            onSubmit={handleSaveSub}
            className="p-4 rounded-2xl bg-orbit-card border border-white/8 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-6 gap-2.5 items-end">
              <label className="sm:col-span-2 space-y-1">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Subscription Name *
                </span>
                <input
                  value={subName}
                  onChange={(e) => setSubName(e.target.value)}
                  placeholder="e.g. Netflix, Country Delight, iCloud"
                  className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:border-emerald-500 focus:outline-none"
                  required
                />
              </label>

              <label className="space-y-1">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Category
                </span>
                <select
                  value={subCat}
                  onChange={(e) => setSubCat(e.target.value as SubscriptionItem['category'])}
                  className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                >
                  <option>OTT / Streaming</option>
                  <option>Cloud &amp; Software</option>
                  <option>Telecom &amp; Internet</option>
                  <option>Fitness &amp; Health</option>
                  <option>News &amp; Music</option>
                  <option>Other</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Amount *
                </span>
                <input
                  type="number"
                  min="1"
                  value={subAmount}
                  onChange={(e) => setSubAmount(e.target.value)}
                  placeholder="e.g. 300"
                  className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white focus:border-emerald-500 focus:outline-none"
                  required
                />
              </label>

              <label className="space-y-1">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Billing Cycle
                </span>
                <select
                  aria-label="Billing cycle"
                  value={subCycle}
                  onChange={(e) => setSubCycle(e.target.value as SubscriptionItem['billingCycle'])}
                  className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                >
                  <option value="monthly">Monthly (Every 1 mo)</option>
                  <option value="bimonthly">Bi-Monthly (Every 2 mos)</option>
                  <option value="quarterly">Quarterly (Every 3 mos)</option>
                  <option value="half-yearly">Half-Yearly (Every 6 mos)</option>
                  <option value="yearly">Yearly (Every 12 mos)</option>
                  <option value="custom">Custom (Every N mos)</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                  Next Renewal Date
                </span>
                <input
                  type="date"
                  aria-label="Next renewal date"
                  title="Upcoming billing / renewal date (reminder fires on this date)"
                  value={subRenewal}
                  onChange={(e) => setSubRenewal(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-slate-200 focus:border-emerald-500 focus:outline-none"
                />
              </label>
            </div>

            {subCycle === 'custom' && (
              <div className="flex flex-wrap items-center gap-2.5 px-3 py-2 rounded-xl bg-indigo-500/10 border border-indigo-500/25 text-xs">
                <span className="font-semibold text-indigo-300">Custom cycle:</span>
                <span className="text-slate-300">Renews every</span>
                <input
                  type="number"
                  min={1}
                  max={60}
                  aria-label="Custom cycle months"
                  value={subCustomMonths}
                  onChange={(e) => setSubCustomMonths(e.target.value)}
                  className="w-16 px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-center font-mono-num text-white focus:border-indigo-400 focus:outline-none"
                />
                <span className="text-slate-300">month{Number(subCustomMonths) === 1 ? '' : 's'}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-6 gap-2.5 items-end">
              <label className="sm:col-span-2 space-y-1">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Pay Via Account
                </span>
                <select
                  value={subAccount}
                  onChange={(e) => setSubAccount(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                >
                  {(accounts.length > 0 ? accounts : [defaultAccount]).map((acc) => (
                    <option key={acc} value={acc}>
                      {acc}
                    </option>
                  ))}
                </select>
              </label>

              <label className="sm:col-span-2 space-y-1">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Manage URL (Optional)
                </span>
                <input
                  value={subUrl}
                  onChange={(e) => setSubUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:border-emerald-500 focus:outline-none"
                />
              </label>

              <div className="sm:col-span-2 flex items-center gap-2">
                <button
                  type="submit"
                  className="flex-1 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1 cursor-pointer h-[34px]"
                >
                  <Plus className="w-3.5 h-3.5" /> {editingSubId ? 'Update Sub' : 'Add Sub'}
                </button>
                {editingSubId && (
                  <button
                    type="button"
                    onClick={resetSubForm}
                    className="px-3 py-2 rounded-xl bg-white/8 text-slate-300 text-xs cursor-pointer h-[34px]"
                    title="Cancel edit"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <p className="text-[10.5px] text-slate-400">
              Tip: <strong>Next Renewal Date</strong> is the upcoming date you&apos;ll be charged next — Calendar reminders fire on that date, and clicking <strong>Log Payment</strong> logs the expense and advances the renewal date automatically.
            </p>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {subscriptions.length === 0 ? (
              <div className="md:col-span-2 p-8 text-center rounded-2xl border border-dashed border-white/10 text-xs text-slate-500">
                No subscriptions yet. Add Netflix, iCloud, Broadband, Gym, etc. — renewals auto-sync to Calendar &amp; Reminders!
              </div>
            ) : (
              subscriptions.map((s) => {
                const cycleLabel = formatSubscriptionCycle(s);
                const cycleMonths = getSubscriptionCycleMonths(s);
                return (
                  <div
                    key={s.id}
                    className={`p-4 rounded-2xl border transition ${
                      s.status === 'active'
                        ? 'bg-orbit-card border-white/10'
                        : 'bg-orbit-card/50 border-white/5 opacity-65'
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
                        <div className="text-[11px] text-slate-400 mt-1 flex flex-wrap items-center gap-1.5">
                          <Calendar className="w-3 h-3 text-emerald-400 shrink-0" />
                          <span>
                            Next renewal:{' '}
                            <strong className="font-mono-num text-slate-200">{s.nextRenewalDate}</strong>
                          </span>
                          <span>·</span>
                          <span>{cycleLabel}</span>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-base font-extrabold font-mono-num text-emerald-400">
                          {formatMoney(s.amount, currency)}
                        </div>
                        <div className="text-[10px] text-slate-500">{s.account || defaultAccount}</div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mt-3 pt-2.5 border-t border-white/6">
                      <button
                        type="button"
                        onClick={() => {
                          onLogExpenseToLedger({
                            amount: s.amount,
                            category: 'Subscriptions',
                            subCategory: s.name,
                            account: s.account || defaultAccount,
                            notes: `${s.name} (${cycleLabel}) renewal`,
                          });
                          const nextDate = advanceRenewalDate(s.nextRenewalDate, cycleMonths);
                          onSaveSubscriptions(
                            subscriptions.map((x) =>
                              x.id === s.id
                                ? { ...x, nextRenewalDate: nextDate, updatedAt: new Date().toISOString() }
                                : x
                            )
                          );
                        }}
                        title={`Log ${formatMoney(s.amount, currency)} expense and move renewal forward by ${cycleMonths} month${cycleMonths === 1 ? '' : 's'}`}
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
                                ? {
                                    ...x,
                                    status: x.status === 'active' ? 'paused' : 'active',
                                    updatedAt: new Date().toISOString(),
                                  }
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
                );
              })
            )}
          </div>
        </div>
      )}
    </>
  );
};
