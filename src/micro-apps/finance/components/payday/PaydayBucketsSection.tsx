import React from 'react';
import { getCurrencySymbol } from '../../../../core/currency';
import { Plus, Trash2, Send, Wallet, RefreshCw, ArrowRightLeft } from 'lucide-react';
import { formatINR } from '../../store';
import { getAccountBadge, getCategoryIcon } from '../../icons';
import type { PaydayPlanController } from './usePaydayPlan';

export const PaydayBucketsSection: React.FC<{ ctx: PaydayPlanController }> = ({ ctx }) => {
  const { accounts, categories, customAccountIcons, customCategoryIcons, envelopesByAccount, handleAddEnvelope, handleDeleteEnvelope, handleEnvelopeAmountChange, handleMoveEnvelopeToAccount, handleToggleRollover, inlineAddTarget, newAmount, newCategory, newLabel, newSubCategory, onOpenCategoryLedger, openInlineAdd, plan, setInlineAddTarget, setNewAmount, setNewCategory, setNewLabel, setNewSubCategory, setSubView, subCategoriesMap } = ctx;
  return (
        <div className="space-y-5">
          <div className="rounded-2xl bg-gradient-to-r from-[#151B28] to-orbit-card border border-emerald-500/25 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Wallet className="w-5 h-5 text-emerald-400 shrink-0" />
              <div>
                <h3 className="text-sm font-semibold text-white">Accumulated Category Buckets per Bank Account</h3>
                <p className="text-[11px] text-slate-400">
                  See exactly how much has accumulated from previous months + this payday inside each bank account. Move any category between accounts in 1 click.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSubView('split')}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/35 text-xs font-semibold text-indigo-300 transition"
            >
              <Send className="w-3.5 h-3.5" /> Open Payday Runbook
            </button>
          </div>

          {envelopesByAccount.length === 0 ? (
            <div className="rounded-2xl bg-orbit-card border border-dashed border-white/10 p-8 text-center space-y-2">
              <p className="text-sm font-semibold text-white">No Account Buckets Set Up Yet</p>
              <p className="text-xs text-slate-400">
                Click <strong>+ Add Budget Bucket</strong> above to assign categories like Internet, Sewage, Current Bill, or Daily Spends to your bank accounts.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {envelopesByAccount.map((group) => {
                const badge = getAccountBadge(group.accountName, 'w-4 h-4', customAccountIcons);
                return (
                  <div
                    key={group.accountName}
                    className="rounded-2xl bg-orbit-card border border-white/8 p-5 flex flex-col justify-between space-y-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/6">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                            style={{ backgroundColor: badge.bg, color: badge.color }}
                          >
                            {badge.icon}
                          </span>
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold text-white truncate">{group.accountName}</h3>
                            <span className="text-[11px] text-slate-400">
                              {group.items.length} category bucket{group.items.length > 1 ? 's' : ''}
                            </span>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="block text-[10px] uppercase text-slate-500">Actual Bank Balance</span>
                          <span className="text-base font-bold font-mono-num text-white">
                            {formatINR(group.actualBalance)}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-3 mt-4">
                        {group.items.map((item) => {
                          const over = item.remaining < 0;
                          const isAccumulating = item.rollover !== false;
                          const iconStyle = getCategoryIcon(item.category, 'expense', 'w-3.5 h-3.5', customCategoryIcons);

                          return (
                            <div
                              key={item.id}
                              className="p-3 rounded-xl bg-orbit-bg border border-white/6 space-y-2"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <button
                                  type="button"
                                  onClick={() => onOpenCategoryLedger(group.accountName, item.category)}
                                  className="flex items-center gap-2 min-w-0 text-left group"
                                >
                                  <span className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${iconStyle.bg} ${iconStyle.text}`}>
                                    {iconStyle.icon}
                                  </span>
                                  <span className="font-semibold text-white truncate group-hover:text-emerald-400 transition">
                                    {item.label}
                                  </span>
                                </button>

                                <span
                                  className={`font-mono-num font-bold px-2 py-0.5 rounded-md text-xs ${
                                    over
                                      ? 'bg-rose-500/15 text-rose-400'
                                      : item.remaining === 0
                                      ? 'bg-white/5 text-slate-400'
                                      : 'bg-emerald-500/15 text-emerald-400'
                                  }`}
                                >
                                  {over ? `-${formatINR(Math.abs(item.remaining))}` : `${formatINR(item.remaining)} available`}
                                </span>
                              </div>

                              {/* Clear Accumulation Formula Strip */}
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-mono-num text-slate-400">
                                {item.carryIn > 0 && (
                                  <span className="text-indigo-300">
                                    Prev Accumulated: <strong>{formatINR(item.carryIn)}</strong>
                                  </span>
                                )}
                                <span className="flex items-center gap-1">
                                  Payday Add:
                                  <input
                                    type="number"
                                    step="100"
                                    value={item.amount}
                                    onChange={(e) => handleEnvelopeAmountChange(item.id, parseFloat(e.target.value) || 0)}
                                    className="w-18 px-1.5 py-0.5 rounded bg-orbit-card border border-white/10 text-right text-white font-semibold focus:border-emerald-500 focus:outline-none"
                                  />
                                </span>
                                <span>
                                  Spent: <strong className="text-slate-200">{formatINR(item.spent)}</strong>
                                </span>
                              </div>

                              {/* Quick Controls: Accumulate Toggle + 1-Click Move to Another Account + Delete */}
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/5 text-[10px]">
                                <button
                                  type="button"
                                  onClick={() => handleToggleRollover(item.id)}
                                  title="Toggle whether unspent money accumulates month-to-month"
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold transition ${
                                    isAccumulating
                                      ? 'bg-emerald-500/15 text-emerald-400'
                                      : 'bg-white/5 text-slate-400 hover:text-white'
                                  }`}
                                >
                                  <RefreshCw className="w-3 h-3" />
                                  {isAccumulating ? 'Accumulates Monthly' : 'Resets Monthly'}
                                </button>

                                <div className="flex items-center gap-1.5">
                                  <span className="text-slate-500 flex items-center gap-1">
                                    <ArrowRightLeft className="w-3 h-3" />
                                  </span>
                                  <select
                                    value={item.account}
                                    onChange={(e) => handleMoveEnvelopeToAccount(item.id, e.target.value)}
                                    title="Move this category bucket to another bank account"
                                    className="px-2 py-0.5 rounded-md bg-orbit-card border border-white/10 text-[10px] text-slate-300 focus:border-emerald-500 focus:outline-none max-w-[140px]"
                                  >
                                    {accounts.map((a) => (
                                      <option key={a.name} value={a.name} className="bg-orbit-card">
                                        {a.name}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteEnvelope(item.id)}
                                    title="Remove bucket"
                                    className="p-1 text-slate-500 hover:text-rose-400"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-white/6 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num">
                        <span className="text-slate-400">
                          Total Reserved in Buckets: <strong className="text-white">{formatINR(group.totalRemaining)}</strong>
                        </span>
                        <span className={group.buffer >= 0 ? 'text-emerald-400' : 'text-amber-400'}>
                          {group.buffer >= 0
                            ? `Unassigned Free Cash: +${formatINR(group.buffer)}`
                            : `Short vs Buckets: ${formatINR(group.buffer)}`}
                        </span>
                      </div>
                      {((inlineAddTarget?.kind === 'transfer' && inlineAddTarget.account === group.accountName) ||
                        (inlineAddTarget?.kind === 'stay' && group.accountName === plan.hubAccount)) ? (
                        <form
                          onSubmit={handleAddEnvelope}
                          className="rounded-xl bg-orbit-bg border border-emerald-500/35 p-3 space-y-2"
                        >
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              required
                              autoFocus
                              placeholder="Budget name"
                              value={newLabel}
                              onChange={(e) => setNewLabel(e.target.value)}
                              className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                            />
                            <input
                              type="number"
                              required
                              min="0"
                              step="100"
                              placeholder={`${getCurrencySymbol()} Amount`}
                              value={newAmount}
                              onChange={(e) => setNewAmount(e.target.value)}
                              className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <select
                              value={newCategory}
                              onChange={(e) => {
                                setNewCategory(e.target.value);
                                setNewSubCategory('');
                              }}
                              className="px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                            >
                              {categories.map((c) => (
                                <option key={c} value={c} className="bg-orbit-card">{c}</option>
                              ))}
                            </select>
                            <select
                              value={newSubCategory}
                              onChange={(e) => setNewSubCategory(e.target.value)}
                              className="px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                            >
                              <option value="" className="bg-orbit-card">All {newCategory}</option>
                              {(subCategoriesMap[newCategory] || []).map((sub) => (
                                <option key={sub} value={sub} className="bg-orbit-card">{sub}</option>
                              ))}
                            </select>
                          </div>
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setInlineAddTarget(null)}
                              className="px-2.5 py-1 rounded-lg bg-white/5 text-[11px] text-slate-300"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              className="px-3 py-1 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-[11px]"
                            >
                              Add Bucket
                            </button>
                          </div>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            openInlineAdd(
                              group.accountName === plan.hubAccount
                                ? { kind: 'stay' }
                                : { kind: 'transfer', account: group.accountName }
                            )
                          }
                          className="w-full py-1.5 rounded-lg border border-dashed border-white/10 hover:border-emerald-500/40 text-[11px] font-medium text-slate-400 hover:text-emerald-400 flex items-center justify-center gap-1 transition"
                        >
                          <Plus className="w-3 h-3" /> Add Category Bucket to {group.accountName}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
  );
};
