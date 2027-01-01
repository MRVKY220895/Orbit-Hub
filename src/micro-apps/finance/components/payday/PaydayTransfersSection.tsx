import React from 'react';
import { getCurrencySymbol } from '../../../../core/currency';
import { CheckCircle2, Plus, Trash2, X, CheckCheck, Edit3, Clock, ChevronDown, ChevronUp } from 'lucide-react';
import { formatINR, formatMonthLabel } from '../../store';
import { getCategoryIcon } from '../../icons';
import { usePaydayTransferCard } from './PaydayTransferCard';
import type { PaydayPlanController } from './usePaydayPlan';

export const PaydayTransfersSection: React.FC<{ ctx: PaydayPlanController }> = ({ ctx }) => {
  const { accounts, activeMonth, categories, completedPayouts, completedTransfers, customCategoryIcons, editDraft, editingItemId, handleAddEnvelope, handleDeleteEnvelope, handleDirectPayout, handleEnvelopeAmountChange, handleExecuteAllRemaining, hubStayEnvelopes, inlineAddTarget, newAccount, newAmount, newCategory, newLabel, newSubCategory, openInlineAdd, pendingPayouts, pendingTransfers, plan, saveEditItem, setEditDraft, setEditingItemId, setInlineAddTarget, setNewAccount, setNewAmount, setNewCategory, setNewLabel, setNewSubCategory, setShowStep3Details, setSplitFilter, showStep3Details, splitFilter, startEditItem, subCategoriesMap, totalCompletedCount, totalPendingCount, unmarkKey } = ctx;
  const renderTransferCard = usePaydayTransferCard(ctx);
  return (
          <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowStep3Details((v) => !v)}
                className="flex items-center gap-2 text-left group"
              >
                <span className="w-7 h-7 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-extrabold flex items-center justify-center shrink-0">
                  3
                </span>
                <div>
                  <h3 className="text-sm font-bold text-white group-hover:text-indigo-300 transition flex items-center gap-1.5">
                    Edit Transfer Breakdown by Bank &amp; Direct Payouts
                    {showStep3Details ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {totalPendingCount} pending · {totalCompletedCount} completed · Expand to tweak individual items or source banks
                  </p>
                </div>
              </button>

              {pendingTransfers.filter((g) => g.total > 0).length > 0 && (
                <button
                  type="button"
                  onClick={handleExecuteAllRemaining}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-xs font-semibold text-white transition"
                >
                  <CheckCheck className="w-4 h-4" /> Transfer All Pending ({pendingTransfers.filter((g) => g.total > 0).length})
                </button>
              )}
            </div>

            {showStep3Details && (
              <div className="space-y-4 pt-3 border-t border-white/6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-orbit-bg border border-white/8 w-fit">
                    <button
                      type="button"
                      onClick={() => setSplitFilter('pending')}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                        splitFilter === 'pending'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" /> Pending ({totalPendingCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setSplitFilter('completed')}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                        splitFilter === 'completed'
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Completed ({totalCompletedCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setSplitFilter('all')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                        splitFilter === 'all' ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      All
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openInlineAdd({ kind: 'new-bank' })}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 transition"
                    >
                      <Plus className="w-3.5 h-3.5 text-emerald-400" /> Add Bank Transfer
                    </button>
                    <button
                      type="button"
                      onClick={() => openInlineAdd({ kind: 'direct' })}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-xs font-semibold text-amber-300 transition"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Direct Payout
                    </button>
                  </div>
                </div>

                {/* Inline form to start a transfer to a new bank account */}
                {inlineAddTarget?.kind === 'new-bank' && (
                  <form
                    onSubmit={handleAddEnvelope}
                    className="rounded-2xl bg-orbit-bg border border-emerald-500/35 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-xs font-semibold text-emerald-400">New Bank Transfer Budget</h4>
                        <p className="text-[11px] text-slate-400">Pick which bank account receives this budget from {plan.hubAccount}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setInlineAddTarget(null)}
                        className="p-1 text-slate-400 hover:text-white"
                        title="Cancel"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Transfer To Bank</label>
                        <select
                          value={newAccount}
                          onChange={(e) => setNewAccount(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                        >
                          {accounts
                            .filter((a) => a.name !== plan.hubAccount)
                            .map((a) => (
                              <option key={a.name} value={a.name} className="bg-orbit-card">{a.name}</option>
                            ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Budget Label</label>
                        <input
                          type="text"
                          required
                          autoFocus
                          placeholder="e.g. Internet, EMI..."
                          value={newLabel}
                          onChange={(e) => setNewLabel(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs text-white focus:border-emerald-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Category</label>
                        <select
                          value={newCategory}
                          onChange={(e) => {
                            setNewCategory(e.target.value);
                            setNewSubCategory('');
                          }}
                          className="w-full px-2.5 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                        >
                          {categories.map((c) => (
                            <option key={c} value={c} className="bg-orbit-card">{c}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Sub-Category</label>
                        <select
                          value={newSubCategory}
                          onChange={(e) => setNewSubCategory(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                        >
                          <option value="" className="bg-orbit-card">All {newCategory}</option>
                          {(subCategoriesMap[newCategory] || []).map((sub) => (
                            <option key={sub} value={sub} className="bg-orbit-card">{sub}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">{`Monthly Amount (${getCurrencySymbol()})`}</label>
                        <div className="flex gap-1.5">
                          <input
                            type="number"
                            required
                            min="0"
                            step="100"
                            placeholder="1000"
                            value={newAmount}
                            onChange={(e) => setNewAmount(e.target.value)}
                            className="flex-1 min-w-0 px-2.5 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                          />
                          <button
                            type="submit"
                            className="px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs shrink-0"
                          >
                            Add
                          </button>
                        </div>
                      </div>
                    </div>
                  </form>
                )}

          {/* Pending Section */}
          {(splitFilter === 'pending' || splitFilter === 'all') && (
            <div className="space-y-4">
              {pendingTransfers.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" /> Pending Bank Transfers ({pendingTransfers.length})
                  </h3>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                    {pendingTransfers.map((g) => renderTransferCard(g, false))}
                  </div>
                </div>
              )}

              {(pendingPayouts.length > 0 || inlineAddTarget?.kind === 'direct') && (
                <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                      Pending Direct Payouts ({pendingPayouts.length})
                    </h3>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono-num text-slate-400">
                        {formatINR(pendingPayouts.reduce((s, i) => s + i.amount, 0))}
                      </span>
                      <button
                        type="button"
                        onClick={() => openInlineAdd({ kind: 'direct' })}
                        className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-[11px] font-semibold text-amber-300 flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" /> Add Payout
                      </button>
                    </div>
                  </div>

                  {inlineAddTarget?.kind === 'direct' && (
                    <form
                      onSubmit={handleAddEnvelope}
                      className="rounded-xl bg-orbit-bg border border-amber-500/35 p-3 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-amber-300">
                          New Direct Payout (Paid directly to person / landlord / biller)
                        </span>
                        <button
                          type="button"
                          onClick={() => setInlineAddTarget(null)}
                          className="text-slate-400 hover:text-white p-0.5"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                        <input
                          type="text"
                          required
                          autoFocus
                          placeholder="Payee / Label (e.g. Rent, Family Support)"
                          value={newLabel}
                          onChange={(e) => setNewLabel(e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:border-amber-500 focus:outline-none"
                        />
                        <select
                          value={newAccount}
                          onChange={(e) => setNewAccount(e.target.value)}
                          title="Pay from which account"
                          className="px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                        >
                          {accounts.map((a) => (
                            <option key={a.name} value={a.name} className="bg-orbit-card">From: {a.name}</option>
                          ))}
                        </select>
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
                        <div className="flex gap-1.5">
                          <input
                            type="number"
                            required
                            min="0"
                            step="100"
                            placeholder={`${getCurrencySymbol()} Amount`}
                            value={newAmount}
                            onChange={(e) => setNewAmount(e.target.value)}
                            className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                          />
                          <button
                            type="submit"
                            className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs shrink-0"
                          >
                            Add
                          </button>
                        </div>
                      </div>
                    </form>
                  )}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {pendingPayouts.map((item) => {
                      const iconStyle = getCategoryIcon(item.category, 'expense', 'w-3.5 h-3.5', customCategoryIcons);
                      const isEditing = editingItemId === item.id && editDraft;
                      if (isEditing && editDraft) {
                        return (
                          <div
                            key={item.id}
                            className="p-2.5 rounded-xl bg-orbit-bg border border-emerald-500/40 space-y-2"
                          >
                            <div className="grid grid-cols-2 gap-1.5">
                              <input
                                type="text"
                                value={editDraft.label}
                                onChange={(e) => setEditDraft({ ...editDraft, label: e.target.value })}
                                className="px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                              />
                              <input
                                type="number"
                                step="100"
                                value={editDraft.amount}
                                onChange={(e) => setEditDraft({ ...editDraft, amount: parseFloat(e.target.value) || 0 })}
                                className="px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                              />
                            </div>
                            <div className="grid grid-cols-3 gap-1.5">
                              <select
                                value={editDraft.account}
                                onChange={(e) => setEditDraft({ ...editDraft, account: e.target.value })}
                                className="px-1.5 py-1 rounded-lg bg-orbit-card border border-white/10 text-[10px] text-white focus:outline-none"
                              >
                                {accounts.map((a) => (
                                  <option key={a.name} value={a.name} className="bg-orbit-card">{a.name}</option>
                                ))}
                              </select>
                              <select
                                value={editDraft.category}
                                onChange={(e) => setEditDraft({ ...editDraft, category: e.target.value, subCategory: undefined })}
                                className="px-1.5 py-1 rounded-lg bg-orbit-card border border-white/10 text-[10px] text-white focus:outline-none"
                              >
                                {categories.map((c) => (
                                  <option key={c} value={c} className="bg-orbit-card">{c}</option>
                                ))}
                              </select>
                              <select
                                value={editDraft.subCategory || ''}
                                onChange={(e) => setEditDraft({ ...editDraft, subCategory: e.target.value || undefined })}
                                className="px-1.5 py-1 rounded-lg bg-orbit-card border border-white/10 text-[10px] text-white focus:outline-none"
                              >
                                <option value="" className="bg-orbit-card">All {editDraft.category}</option>
                                {(subCategoriesMap[editDraft.category] || []).map((sub) => (
                                  <option key={sub} value={sub} className="bg-orbit-card">{sub}</option>
                                ))}
                              </select>
                            </div>
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingItemId(null);
                                  setEditDraft(null);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-white/5 text-[11px] text-slate-400"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={saveEditItem}
                                className="px-3 py-1 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-[11px]"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        );
                      }
                      return (
                        <div
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-orbit-bg border border-white/6"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${iconStyle.bg} ${iconStyle.text}`}>
                              {iconStyle.icon}
                            </span>
                            <div className="min-w-0">
                              <span className="text-xs font-medium text-slate-200 truncate block">{item.label}</span>
                              <span className="text-[10px] text-slate-500 truncate block">
                                {item.account} · {item.category}{item.subCategory ? ` › ${item.subCategory}` : ''}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <input
                              type="number"
                              step="100"
                              value={item.amount}
                              onChange={(e) => handleEnvelopeAmountChange(item.id, parseFloat(e.target.value) || 0)}
                              className="w-20 px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-right font-mono-num text-xs text-white focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleDirectPayout(item)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-semibold transition"
                            >
                              Log Paid
                            </button>
                            <button
                              type="button"
                              onClick={() => startEditItem(item)}
                              title="Edit payout details"
                              className="p-1 text-slate-400 hover:text-emerald-400"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteEnvelope(item.id)}
                              className="p-1 text-slate-500 hover:text-rose-400"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {pendingTransfers.length === 0 && pendingPayouts.length === 0 && (
                <div className="rounded-2xl bg-orbit-card border border-emerald-500/25 p-8 text-center space-y-1">
                  <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-white">All payday transfers & payouts are complete for {formatMonthLabel(activeMonth)}!</p>
                  <p className="text-xs text-slate-400">Switch to the Completed tab to review or undo any mark.</p>
                </div>
              )}
            </div>
          )}

          {/* Completed Section */}
          {(splitFilter === 'completed' || splitFilter === 'all') && (
            <div className="space-y-4">
              {completedTransfers.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Completed Bank Transfers ({completedTransfers.length})
                  </h3>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                    {completedTransfers.map((g) => renderTransferCard(g, true))}
                  </div>
                </div>
              )}

              {completedPayouts.length > 0 && (
                <div className="rounded-2xl bg-orbit-card border border-emerald-500/20 p-4 space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                    Completed Direct Payouts ({completedPayouts.length})
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {completedPayouts.map((item) => {
                      const key = `direct::${item.id}`;
                      const iconStyle = getCategoryIcon(item.category, 'expense', 'w-3.5 h-3.5', customCategoryIcons);
                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-orbit-bg border border-emerald-500/20"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${iconStyle.bg} ${iconStyle.text}`}>
                              {iconStyle.icon}
                            </span>
                            <span className="text-xs font-medium text-slate-200 truncate">{item.label}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xs font-mono-num text-emerald-400 font-semibold">
                              {formatINR(item.amount)}
                            </span>
                            <button
                              type="button"
                              onClick={() => unmarkKey(key)}
                              className="text-[11px] text-slate-400 hover:text-white underline"
                            >
                              Undo
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {splitFilter === 'completed' && completedTransfers.length === 0 && completedPayouts.length === 0 && (
                <div className="rounded-2xl bg-orbit-card border border-white/8 p-8 text-center">
                  <p className="text-xs text-slate-400">No transfers marked completed for {formatMonthLabel(activeMonth)} yet.</p>
                </div>
              )}
            </div>
          )}

          {/* Hub Daily Envelopes Summary */}
          <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-white">Stays in {plan.hubAccount} (Daily Buckets)</h3>
                <p className="text-[11px] text-slate-400">No transfer needed — stays in your hub account for daily spends</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-mono-num text-emerald-400 font-bold">
                  {formatINR(hubStayEnvelopes.reduce((s, i) => s + i.amount, 0))}
                </span>
                <button
                  type="button"
                  onClick={() => openInlineAdd({ kind: 'stay' })}
                  className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-medium text-slate-300 flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> Add Daily Budget
                </button>
              </div>
            </div>

            {inlineAddTarget?.kind === 'stay' && (
              <form
                onSubmit={handleAddEnvelope}
                className="rounded-xl bg-orbit-bg border border-emerald-500/35 p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-emerald-400">
                    Add Daily Budget in {plan.hubAccount}
                  </span>
                  <button
                    type="button"
                    onClick={() => setInlineAddTarget(null)}
                    className="text-slate-400 hover:text-white p-0.5"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="Budget label (e.g. Grocery, Milk)"
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:border-emerald-500 focus:outline-none"
                  />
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
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      required
                      min="0"
                      step="100"
                      placeholder={`${getCurrencySymbol()} Amount`}
                      value={newAmount}
                      onChange={(e) => setNewAmount(e.target.value)}
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs shrink-0"
                    >
                      Add
                    </button>
                  </div>
                </div>
              </form>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {hubStayEnvelopes.map((item) => {
                const catIcon = getCategoryIcon(item.category, 'expense', 'w-3 h-3', customCategoryIcons);
                const isEditing = editingItemId === item.id && editDraft;
                if (isEditing && editDraft) {
                  return (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-xl bg-orbit-bg border border-emerald-500/40 space-y-2"
                    >
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          value={editDraft.label}
                          onChange={(e) => setEditDraft({ ...editDraft, label: e.target.value })}
                          className="px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                        />
                        <input
                          type="number"
                          step="100"
                          value={editDraft.amount}
                          onChange={(e) => setEditDraft({ ...editDraft, amount: parseFloat(e.target.value) || 0 })}
                          className="px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        <select
                          value={editDraft.account}
                          onChange={(e) => {
                            const nextAcc = e.target.value;
                            setEditDraft({
                              ...editDraft,
                              account: nextAcc,
                              mode: nextAcc === plan.hubAccount ? 'stay' : 'transfer',
                            });
                          }}
                          className="px-1.5 py-1 rounded-lg bg-orbit-card border border-white/10 text-[10px] text-white focus:outline-none"
                        >
                          {accounts.map((a) => (
                            <option key={a.name} value={a.name} className="bg-orbit-card">{a.name}</option>
                          ))}
                        </select>
                        <select
                          value={editDraft.category}
                          onChange={(e) => setEditDraft({ ...editDraft, category: e.target.value, subCategory: undefined })}
                          className="px-1.5 py-1 rounded-lg bg-orbit-card border border-white/10 text-[10px] text-white focus:outline-none"
                        >
                          {categories.map((c) => (
                            <option key={c} value={c} className="bg-orbit-card">{c}</option>
                          ))}
                        </select>
                        <select
                          value={editDraft.subCategory || ''}
                          onChange={(e) => setEditDraft({ ...editDraft, subCategory: e.target.value || undefined })}
                          className="px-1.5 py-1 rounded-lg bg-orbit-card border border-white/10 text-[10px] text-white focus:outline-none"
                        >
                          <option value="" className="bg-orbit-card">All {editDraft.category}</option>
                          {(subCategoriesMap[editDraft.category] || []).map((sub) => (
                            <option key={sub} value={sub} className="bg-orbit-card">{sub}</option>
                          ))}
                        </select>
                      </div>
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingItemId(null);
                            setEditDraft(null);
                          }}
                          className="px-2 py-1 rounded-lg bg-white/5 text-[11px] text-slate-400"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={saveEditItem}
                          className="px-3 py-1 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-[11px]"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  );
                }
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/6 text-xs min-w-0"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${catIcon.bg} ${catIcon.text}`}>
                        {catIcon.icon}
                      </span>
                      <div className="min-w-0 flex-1">
                        <span className="text-slate-200 font-medium truncate block" title={item.label}>
                          {item.label}
                        </span>
                        <span
                          className="text-[10px] text-slate-500 truncate block"
                          title={`${item.category}${item.subCategory ? ` › ${item.subCategory}` : ''}`}
                        >
                          {item.category}{item.subCategory ? ` › ${item.subCategory}` : ''}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <input
                        type="number"
                        step="100"
                        value={item.amount}
                        onChange={(e) => handleEnvelopeAmountChange(item.id, parseFloat(e.target.value) || 0)}
                        className="w-[70px] px-1.5 py-1 rounded-lg bg-orbit-card border border-white/8 text-right font-mono-num text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => startEditItem(item)}
                        title="Edit daily bucket"
                        className="p-1 text-slate-400 hover:text-emerald-400 shrink-0 cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteEnvelope(item.id)}
                        title="Remove daily bucket"
                        className="p-1 text-slate-500 hover:text-rose-400 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
              </div>
            )}
          </div>
  );
};
