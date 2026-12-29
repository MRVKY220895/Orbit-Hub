import React from 'react';
import { getCurrencySymbol } from '../../../../core/currency';
import { CheckCircle2, Plus, Trash2, X, Send, Edit3, Check } from 'lucide-react';
import { formatINR } from '../../store';
import { getAccountBadge, getCategoryIcon } from '../../icons';
import type { BudgetEnvelopeItem } from '../../types';
import type { PaydayPlanController } from './usePaydayPlan';

export function usePaydayTransferCard(ctx: PaydayPlanController) {
  const { accounts, categories, customAccountIcons, customCategoryIcons, editDraft, editingItemId, handleAddEnvelope, handleDeleteEnvelope, handleEnvelopeAmountChange, handleRemoveBankGroup, handleSingleTapTransfer, inlineAddTarget, newAmount, newCategory, newLabel, newSubCategory, openInlineAdd, plan, saveEditItem, setEditDraft, setEditingItemId, setInlineAddTarget, setNewAmount, setNewCategory, setNewLabel, setNewSubCategory, startEditItem, subCategoriesMap, unmarkKey, updatePlan, upiLoadAnalysis } = ctx;
  const renderTransferCard = (
    group: { account: string; sourceAccount: string; total: number; items: BudgetEnvelopeItem[] },
    done: boolean
  ) => {
    const key = `transfer::${group.account}`;
    const badge = getAccountBadge(group.account, 'w-4 h-4', customAccountIcons);
    const dayBatch = upiLoadAnalysis.dayBatchByDest.get(group.account) || 1;

    return (
      <div
        key={group.account}
        className={`rounded-2xl border p-4 space-y-3 transition ${
          done
            ? 'bg-orbit-card/60 border-emerald-500/30'
            : 'bg-orbit-card border-white/8 hover:border-white/15'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: badge.bg, color: badge.color }}
            >
              {badge.icon}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold text-white truncate">{group.account}</span>
                {dayBatch === 2 && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 shrink-0">
                    Day 2 / NEFT
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                <span>From:</span>
                <select
                  value={group.sourceAccount}
                  onChange={(e) =>
                    updatePlan({
                      transferSourceOverrides: {
                        ...(plan.transferSourceOverrides || {}),
                        [group.account]: e.target.value,
                      },
                    })
                  }
                  className="bg-orbit-bg border border-white/10 rounded px-1.5 py-0.5 text-[10px] text-emerald-400 font-medium focus:outline-none max-w-[165px]"
                >
                  {accounts
                    .filter((a) => a.name !== group.account)
                    .map((a) => (
                      <option key={a.name} value={a.name} className="bg-orbit-card">
                        {a.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>
          </div>

          <div className="text-left sm:text-right shrink-0">
            <div className="text-lg font-bold font-mono-num text-white">{formatINR(group.total)}</div>
            <div className="flex items-center justify-end gap-1.5 mt-1">
              {done ? (
                <button
                  type="button"
                  onClick={() => unmarkKey(key)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 text-[11px] font-semibold text-emerald-400 hover:bg-emerald-500/25 transition"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Done · Undo
                </button>
              ) : (
                <button
                  type="button"
                  disabled={group.total <= 0}
                  onClick={() => handleSingleTapTransfer(group)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-[11px] font-semibold text-slate-950 transition"
                >
                  <Send className="w-3 h-3" /> Transfer & Mark
                </button>
              )}
              <button
                type="button"
                onClick={() => handleRemoveBankGroup(group.account)}
                title={`Remove ${group.account} transfer group`}
                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Editable sub-items */}
        <div className="divide-y divide-white/5 pt-2 border-t border-white/6">
          {group.items.map((item) => {
            const isEditing = editingItemId === item.id && editDraft;
            if (isEditing) {
              return (
                <div key={item.id} className="py-2 space-y-2 bg-orbit-bg p-2.5 rounded-xl my-1 border border-emerald-500/30">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={editDraft.label}
                      onChange={(e) => setEditDraft({ ...editDraft, label: e.target.value })}
                      placeholder="Budget name"
                      className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                    />
                    <input
                      type="number"
                      step="100"
                      value={editDraft.amount}
                      onChange={(e) => setEditDraft({ ...editDraft, amount: parseFloat(e.target.value) || 0 })}
                      className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={editDraft.account}
                      onChange={(e) => setEditDraft({ ...editDraft, account: e.target.value })}
                      className="px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-[11px] text-white focus:outline-none"
                    >
                      {accounts.map((a) => (
                        <option key={a.name} value={a.name} className="bg-orbit-card">{a.name}</option>
                      ))}
                    </select>
                    <select
                      value={editDraft.category}
                      onChange={(e) => setEditDraft({ ...editDraft, category: e.target.value, subCategory: undefined })}
                      className="px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-[11px] text-white focus:outline-none"
                    >
                      {categories.map((c) => (
                        <option key={c} value={c} className="bg-orbit-card">{c}</option>
                      ))}
                    </select>
                    <select
                      value={editDraft.subCategory || ''}
                      onChange={(e) => setEditDraft({ ...editDraft, subCategory: e.target.value || undefined })}
                      className="px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-[11px] text-white focus:outline-none"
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
                      onClick={() => { setEditingItemId(null); setEditDraft(null); }}
                      className="px-2.5 py-1 rounded-lg bg-white/5 text-[11px] text-slate-300"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={saveEditItem}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-[11px]"
                    >
                      <Check className="w-3 h-3" /> Save
                    </button>
                  </div>
                </div>
              );
            }

            const catIcon = getCategoryIcon(item.category, 'expense', 'w-3 h-3', customCategoryIcons);
            return (
              <div key={item.id} className="flex items-center justify-between gap-2 py-1.5 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${catIcon.bg} ${catIcon.text}`}>
                    {catIcon.icon}
                  </span>
                  <div className="min-w-0">
                    <span className="text-slate-200 truncate block">{item.label}</span>
                    <span className="text-[10px] text-slate-500 truncate block">
                      {item.category}
                      {item.subCategory ? ` › ${item.subCategory}` : ''}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <input
                    type="number"
                    step="100"
                    value={item.amount}
                    onChange={(e) => handleEnvelopeAmountChange(item.id, parseFloat(e.target.value) || 0)}
                    className="w-22 px-2 py-1 rounded-lg bg-orbit-bg border border-white/8 text-right font-mono-num text-xs text-white focus:border-emerald-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => startEditItem(item)}
                    title="Edit label, bank or category"
                    className="p-1 text-slate-500 hover:text-emerald-400 transition"
                  >
                    <Edit3 className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteEnvelope(item.id)}
                    title="Remove item"
                    className="p-1 text-slate-500 hover:text-rose-400 transition"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Inline Quick-Add directly inside this Bank Transfer card */}
        {inlineAddTarget?.kind === 'transfer' && inlineAddTarget.account === group.account ? (
          <form
            onSubmit={handleAddEnvelope}
            className="rounded-xl bg-orbit-bg border border-emerald-500/35 p-3 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-emerald-400">
                Add Budget to {group.account}
              </span>
              <button
                type="button"
                onClick={() => setInlineAddTarget(null)}
                className="text-slate-400 hover:text-white p-0.5"
                title="Cancel"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                required
                autoFocus
                placeholder="Budget name (e.g. Internet, Sewage...)"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:border-emerald-500 focus:outline-none"
              />
              <input
                type="number"
                required
                min="0"
                step="100"
                placeholder={`Monthly amount ${getCurrencySymbol()}`}
                value={newAmount}
                onChange={(e) => setNewAmount(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={newCategory}
                onChange={(e) => {
                  setNewCategory(e.target.value);
                  setNewSubCategory('');
                }}
                className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
              >
                {categories.map((c) => (
                  <option key={c} value={c} className="bg-orbit-card">{c}</option>
                ))}
              </select>
              <select
                value={newSubCategory}
                onChange={(e) => setNewSubCategory(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
              >
                <option value="" className="bg-orbit-card">Sub-Category: All {newCategory}</option>
                {(subCategoriesMap[newCategory] || []).map((sub) => (
                  <option key={sub} value={sub} className="bg-orbit-card">{sub}</option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setInlineAddTarget(null)}
                className="px-2.5 py-1 rounded-lg bg-white/5 text-[11px] text-slate-300 hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-[11px]"
              >
                Add Budget
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => openInlineAdd({ kind: 'transfer', account: group.account })}
            className="w-full py-1.5 rounded-lg border border-dashed border-white/10 hover:border-emerald-500/40 text-[11px] font-medium text-slate-400 hover:text-emerald-400 flex items-center justify-center gap-1 transition"
          >
            <Plus className="w-3 h-3" /> Add Budget to {group.account}
          </button>
        )}
      </div>
    );
  };
  return renderTransferCard;
};
