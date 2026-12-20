import React from 'react';
import { getCurrencySymbol } from '../../../../core/currency';
import { Plus, X, RefreshCw, Trash2, ChevronDown, ChevronRight, CreditCard } from 'lucide-react';
import { computeCreditCardStats, isCreditCardAccount } from '../../creditCardEngine';
import { formatINR } from '../../store';
import { getAccountBadge, getCategoryIcon } from '../../icons';
import type { AccountMeta } from '../../types';
import { ACCOUNT_GROUP_LABELS } from './AccountMetaEditor';
import type { AccountsViewController } from './useAccountsView';

export const AccountsTableView: React.FC<{ ctx: AccountsViewController }> = ({ ctx }) => {
  const { accountInsights, accounts, addingBucketForAccount, bucketAmount, bucketCategory, bucketLabel, bucketSubCategory, categories, customAccountIcons, customCategoryIcons, expandedTableRows, filteredAccounts, handleBucketAmountChange, handleCreateBucket, handleDeleteBucket, handleMoveBucketAccount, handleToggleBucketRollover, onOpenCategoryLedger, onSelectAccount, onUpdateAccountMeta, setAddingBucketForAccount, setBucketAmount, setBucketCategory, setBucketLabel, setBucketSubCategory, setExpandedTableRows, setPayingCard, subCategoriesMap } = ctx;
  return (
        <div className="rounded-2xl bg-orbit-card border border-white/8 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-[10px] uppercase tracking-wider text-slate-500 border-b border-white/8 bg-white/[0.02]">
                  <th className="text-left py-3 px-4">Account & Buckets</th>
                  <th className="text-left py-3 px-3">Group</th>
                  <th className="text-right py-3 px-3">This Month In</th>
                  <th className="text-right py-3 px-3">This Month Out</th>
                  <th className="text-right py-3 px-3">Buckets Reserved</th>
                  <th className="text-right py-3 px-4">Live Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 font-mono-num">
                {filteredAccounts.map((acc) => {
                  const isCard = isCreditCardAccount(acc);
                  const ccStats = isCard ? computeCreditCardStats(acc) : null;
                  const badge = isCard && !customAccountIcons?.[acc.name]
                    ? { icon: <CreditCard className="w-3.5 h-3.5" />, code: 'CARD', color: '#06B6D4', bg: 'rgba(6, 182, 212, 0.16)' }
                    : getAccountBadge(acc.name, 'w-3.5 h-3.5', customAccountIcons);
                  const mf = accountInsights.monthFlow.get(acc.name) || { in: 0, out: 0 };
                  const res = accountInsights.reserved.get(acc.name) || 0;
                  const ccHold = isCard ? 0 : accountInsights.ccHolds.holdByBank.get(acc.name) || 0;
                  const buckets = accountInsights.bucketsByAcc.get(acc.name) || [];
                  const isOpen = Boolean(expandedTableRows[acc.name]);

                  return (
                    <React.Fragment key={acc.name}>
                      <tr className="hover:bg-white/[0.03] transition">
                        <td className="py-3 px-4 font-sans">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedTableRows((prev) => ({
                                  ...prev,
                                  [acc.name]: !prev[acc.name],
                                }))
                              }
                              title={isOpen ? 'Collapse category buckets' : 'Expand category buckets'}
                              className="p-1 rounded-md hover:bg-white/10 text-slate-400 hover:text-white transition shrink-0"
                            >
                              {isOpen ? (
                                <ChevronDown className="w-4 h-4 text-emerald-400" />
                              ) : (
                                <ChevronRight className="w-4 h-4" />
                              )}
                            </button>
                            <span
                              className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                              style={{ backgroundColor: badge.bg, color: badge.color }}
                            >
                              {badge.icon}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => onSelectAccount(acc.name)}
                                  className="font-semibold text-white hover:text-emerald-400 transition truncate"
                                >
                                  {acc.name}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedTableRows((prev) => ({
                                      ...prev,
                                      [acc.name]: !prev[acc.name],
                                    }))
                                  }
                                  className="text-[10px] px-1.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 font-medium shrink-0"
                                >
                                  {buckets.length} bucket{buckets.length !== 1 ? 's' : ''}
                                </button>
                              </div>
                              {acc.note && <div className="text-[10px] text-slate-500">{acc.note}</div>}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 font-sans text-[10px] text-slate-400">
                          {onUpdateAccountMeta ? (
                            <select
                              aria-label={`Change type for ${acc.name}`}
                              value={acc.group}
                              onChange={(e) =>
                                onUpdateAccountMeta(acc.name, { group: e.target.value as AccountMeta['group'] })
                              }
                              className="px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-[10px] text-slate-200 focus:border-cyan-400 focus:outline-none cursor-pointer"
                            >
                              {(Object.keys(ACCOUNT_GROUP_LABELS) as AccountMeta['group'][]).map((g) => (
                                <option key={g} value={g} className="bg-orbit-card text-white">
                                  {ACCOUNT_GROUP_LABELS[g]}
                                </option>
                              ))}
                            </select>
                          ) : isCard ? (
                            <span className="text-cyan-300 font-bold uppercase">
                              Credit Card{acc.last4 ? ` · ${acc.last4}` : ''}
                            </span>
                          ) : (
                            <span className="uppercase">{acc.group}</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right text-emerald-400">+{formatINR(mf.in, true)}</td>
                        <td className="py-3 px-3 text-right text-rose-400">-{formatINR(mf.out, true)}</td>
                        <td className="py-3 px-3 text-right text-indigo-300">
                          {isCard && ccStats && ccStats.limit > 0
                            ? `${ccStats.utilizationPct}% / ${formatINR(ccStats.limit, true)}`
                            : (
                              <span>
                                {formatINR(res + ccHold, true)}
                                {ccHold > 0 && (
                                  <span className="block text-[9px] font-sans text-cyan-300">
                                    +{formatINR(ccHold, true)} CC Hold
                                  </span>
                                )}
                              </span>
                            )}
                        </td>
                        <td className={`py-3 px-4 text-right font-bold ${acc.balance >= 0 ? 'text-white' : 'text-rose-400'}`}>
                          <div className="inline-flex items-center gap-2 justify-end">
                            <span>{formatINR(acc.balance)}</span>
                            {isCard && (
                              <button
                                type="button"
                                onClick={() => setPayingCard(acc)}
                                className="font-sans px-2 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/30 text-[10px] font-bold cursor-pointer"
                              >
                                Pay
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>

                      {/* Sub-dropdown Row: All Category Buckets inside this Account */}
                      {isOpen && (
                        <tr className="bg-orbit-bg/80">
                          <td colSpan={6} className="px-6 py-3 font-sans">
                            <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                  Category Buckets in {acc.name}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAddingBucketForAccount(addingBucketForAccount === acc.name ? null : acc.name);
                                    setBucketLabel('');
                                    setBucketAmount('');
                                    setBucketCategory(categories[0] || 'others');
                                  }}
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 hover:text-emerald-300"
                                >
                                  <Plus className="w-3 h-3" /> Add Bucket
                                </button>
                              </div>

                              {addingBucketForAccount === acc.name && (
                                <form
                                  onSubmit={handleCreateBucket}
                                  className="p-2.5 rounded-xl bg-orbit-card border border-emerald-500/35 grid grid-cols-1 sm:grid-cols-5 gap-2 items-center"
                                >
                                  <input
                                    type="text"
                                    required
                                    autoFocus
                                    placeholder="Bucket name (e.g. Internet, Sewage)"
                                    value={bucketLabel}
                                    onChange={(e) => setBucketLabel(e.target.value)}
                                    className="px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
                                  />
                                  <select
                                    value={bucketCategory}
                                    onChange={(e) => {
                                      setBucketCategory(e.target.value);
                                      setBucketSubCategory('');
                                    }}
                                    className="px-2 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
                                  >
                                    {categories.map((c) => (
                                      <option key={c} value={c} className="bg-orbit-card">{c}</option>
                                    ))}
                                  </select>
                                  <select
                                    value={bucketSubCategory}
                                    onChange={(e) => setBucketSubCategory(e.target.value)}
                                    className="px-2 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
                                  >
                                    <option value="" className="bg-orbit-card">All {bucketCategory}</option>
                                    {(subCategoriesMap[bucketCategory] || []).map((sub) => (
                                      <option key={sub} value={sub} className="bg-orbit-card">{sub}</option>
                                    ))}
                                  </select>
                                  <input
                                    type="number"
                                    step="100"
                                    placeholder={`Payday Add ${getCurrencySymbol()}`}
                                    value={bucketAmount}
                                    onChange={(e) => setBucketAmount(e.target.value)}
                                    className="px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                                  />
                                  <div className="flex gap-1.5">
                                    <button type="submit" className="flex-1 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs">
                                      Add
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setAddingBucketForAccount(null)}
                                      className="px-2 py-1.5 rounded-lg bg-white/5 text-slate-400"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </form>
                              )}

                              {buckets.length === 0 ? (
                                <p className="text-xs text-slate-500 py-2">No category buckets assigned to {acc.name} yet.</p>
                              ) : (
                                <div className="rounded-xl border border-white/8 overflow-hidden">
                                  <table className="w-full text-[11px]">
                                    <thead>
                                      <tr className="text-[10px] uppercase text-slate-500 bg-orbit-card border-b border-white/6">
                                        <th className="text-left py-2 px-3">Category Bucket</th>
                                        <th className="text-right py-2 px-2">Prev Accum.</th>
                                        <th className="text-right py-2 px-2">Payday Add</th>
                                        <th className="text-right py-2 px-2">Spent</th>
                                        <th className="text-right py-2 px-3">Available</th>
                                        <th className="text-right py-2 px-3">Move / Actions</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/5 font-mono-num">
                                      {buckets.map((item) => {
                                        const over = item.remaining < 0;
                                        const isAcc = item.rollover !== false;
                                        const iconStyle = getCategoryIcon(item.category, 'expense', 'w-3 h-3', customCategoryIcons);
                                        return (
                                          <tr key={item.id} className="hover:bg-white/[0.02]">
                                            <td className="py-2 px-3 font-sans">
                                              <button
                                                type="button"
                                                onClick={() => onOpenCategoryLedger(acc.name, item.category)}
                                                className="flex items-center gap-2 hover:text-emerald-400 transition"
                                              >
                                                <span className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${iconStyle.bg} ${iconStyle.text}`}>
                                                  {iconStyle.icon}
                                                </span>
                                                <span className="font-medium text-slate-200">{item.label}</span>
                                              </button>
                                            </td>
                                            <td className="py-2 px-2 text-right text-indigo-300">
                                              {item.carryIn > 0 ? formatINR(item.carryIn) : '—'}
                                            </td>
                                            <td className="py-2 px-2 text-right">
                                              <input
                                                type="number"
                                                step="100"
                                                value={item.allocated}
                                                onChange={(e) => handleBucketAmountChange(item.id, parseFloat(e.target.value) || 0)}
                                                className="w-20 px-1.5 py-0.5 rounded bg-orbit-card border border-white/10 text-right text-white font-semibold focus:outline-none"
                                              />
                                            </td>
                                            <td className="py-2 px-2 text-right text-slate-300">{formatINR(item.spent)}</td>
                                            <td className={`py-2 px-3 text-right font-bold ${over ? 'text-rose-400' : 'text-emerald-400'}`}>
                                              {over ? `-${formatINR(Math.abs(item.remaining))}` : formatINR(item.remaining)}
                                            </td>
                                            <td className="py-2 px-3 text-right font-sans">
                                              <div className="inline-flex items-center gap-1.5">
                                                <button
                                                  type="button"
                                                  onClick={() => handleToggleBucketRollover(item.id)}
                                                  title={isAcc ? 'Accumulates monthly' : 'Resets monthly'}
                                                  className={`p-1 rounded ${isAcc ? 'bg-emerald-500/15 text-emerald-400' : 'text-slate-500 hover:text-white'}`}
                                                >
                                                  <RefreshCw className="w-3 h-3" />
                                                </button>
                                                <select
                                                  value={item.account}
                                                  onChange={(e) => handleMoveBucketAccount(item.id, e.target.value)}
                                                  title="Move bucket to another account"
                                                  className="px-1.5 py-0.5 rounded bg-orbit-card border border-white/10 text-[10px] text-slate-300 focus:outline-none max-w-[120px]"
                                                >
                                                  {accounts.map((a) => (
                                                    <option key={a.name} value={a.name} className="bg-orbit-card">{a.name}</option>
                                                  ))}
                                                </select>
                                                <button
                                                  type="button"
                                                  onClick={() => handleDeleteBucket(item.id)}
                                                  className="p-1 text-slate-500 hover:text-rose-400"
                                                >
                                                  <Trash2 className="w-3 h-3" />
                                                </button>
                                              </div>
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
  );
};
