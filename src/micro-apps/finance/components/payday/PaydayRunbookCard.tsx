import React from 'react';
import { getCurrencySymbol } from '../../../../core/currency';
import { orbitConfirm } from '../../../../shell/ConfirmDialog';
import { ArrowRight, Trash2, Edit3, Check, ShieldCheck, AlertTriangle, Wand2, SlidersHorizontal, ArrowUp, ArrowDown, Eye, EyeOff, RotateCcw } from 'lucide-react';
import { formatINR } from '../../store';
import type { PaydayPlanController } from './usePaydayPlan';

export const PaydayRunbookCard: React.FC<{ ctx: PaydayPlanController }> = ({ ctx }) => {
  const { accounts, allRunbookSteps, categories, customizeGuide, directPayouts, editDraft, editingItemId, handleAutoOptimizeUPI, handleDeleteEnvelope, handleDirectPayout, handleRemoveBankGroup, handleSingleTapTransfer, includePayoutsInGuide, lastStoppedInfo, moveRunbookStep, orderedRunbook, plan, saveEditItem, setCustomizeGuide, setEditDraft, setEditingItemId, setShowStep3Details, setSplitFilter, startEditItem, subCategoriesMap, toggleHideRunbookStep, unmarkKey, updatePlan, upiLimit, upiLoadAnalysis, visibleRunbookCount, visibleRunbookDone } = ctx;
  return (
          <div
            className={`rounded-2xl border p-4 space-y-3 ${
              upiLoadAnalysis.anyOverLimit
                ? 'bg-rose-500/[0.06] border-rose-500/35'
                : 'bg-orbit-card border-emerald-500/25'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-7 h-7 rounded-full text-xs font-extrabold flex items-center justify-center shrink-0 ${
                    upiLoadAnalysis.anyOverLimit
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'bg-emerald-500/15 text-emerald-400'
                  }`}
                >
                  2
                </span>
                {upiLoadAnalysis.anyOverLimit ? (
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                )}
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-white">
                    UPI Daily Limit Optimizer ({formatINR(upiLimit, true)} / account / day)
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {upiLoadAnalysis.anyOverLimit
                      ? `One or more source accounts exceed the ${getCurrencySymbol()}1L UPI daily limit. Click Auto-Optimize to split across both salary accounts!`
                      : `All payday outflows stay safely within the ${getCurrencySymbol()}1,00,000 daily UPI limit per bank account.`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 text-[11px] text-slate-400">
                  <span>{`Limit ${getCurrencySymbol()}`}</span>
                  <input
                    type="number"
                    step="10000"
                    value={upiLimit}
                    onChange={(e) => updatePlan({ upiDailyLimit: Math.max(10000, parseFloat(e.target.value) || 100000) })}
                    className="w-24 px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 font-mono-num text-xs text-white focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAutoOptimizeUPI}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold transition"
                >
                  <Wand2 className="w-3.5 h-3.5" /> Auto-Optimize UPI
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {upiLoadAnalysis.sources.map((src) => (
                <div key={src.account} className="p-3 rounded-xl bg-orbit-bg border border-white/6 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-200 truncate pr-2">{src.account}</span>
                    <span className={`font-mono-num font-bold shrink-0 ${src.overLimit ? 'text-rose-400' : 'text-emerald-400'}`}>
                      {formatINR(src.total)} / {formatINR(upiLimit, true)}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/8 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        src.overLimit ? 'bg-rose-500' : src.pct >= 85 ? 'bg-amber-400' : 'bg-emerald-500'
                      }`}
                      style={{ width: `${src.pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono-num">
                    <span>{src.count} outgoing transfer{src.count > 1 ? 's' : ''}</span>
                    <span>
                      {src.overLimit
                        ? `Over by ${formatINR(src.total - upiLimit)} — split to Day 2 or NEFT`
                        : `${formatINR(upiLimit - src.total)} UPI headroom left`}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Step-by-Step Transfer & Payout Runbook + Customization + Last Updated Bookmark */}
            {(allRunbookSteps.length > 0 || customizeGuide) && (
              <div className="pt-3 border-t border-white/8 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                      Step-by-Step Payday Transfer Guide ({visibleRunbookDone}/{visibleRunbookCount} done)
                    </span>
                    <button
                      type="button"
                      onClick={() => setCustomizeGuide((v) => !v)}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold transition ${
                        customizeGuide
                          ? 'bg-indigo-500 text-white'
                          : 'bg-white/5 hover:bg-white/10 text-slate-300'
                      }`}
                    >
                      <SlidersHorizontal className="w-3 h-3" />
                      {customizeGuide ? 'Done Customizing' : 'Customize'}
                    </button>
                  </div>
                  <span className="text-[11px] text-slate-400 font-mono-num">
                    {lastStoppedInfo
                      ? `Last updated: ${lastStoppedInfo.time} (${lastStoppedInfo.label})`
                      : `Plan updated: ${new Date(plan.updatedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}`}
                  </span>
                </div>

                {customizeGuide && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-indigo-500/10 border border-indigo-500/25 text-[11px]">
                    <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includePayoutsInGuide}
                        onChange={(e) => updatePlan({ runbookIncludePayouts: e.target.checked })}
                        className="accent-emerald-500 rounded"
                      />
                      <span>Include Direct Payouts ({directPayouts.length}) in Step-by-Step Guide</span>
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        updatePlan({
                          runbookOrder: [],
                          runbookHiddenKeys: [],
                          runbookIncludePayouts: true,
                        })
                      }
                      className="inline-flex items-center gap-1 text-slate-300 hover:text-white transition"
                    >
                      <RotateCcw className="w-3 h-3" /> Reset Order & Visibility
                    </button>
                  </div>
                )}

                <div className="space-y-1.5">
                  {orderedRunbook.map((step, idx) => {
                    const isEditingDirect =
                      step.kind === 'direct' && editingItemId === step.item.id && editDraft;

                    if (isEditingDirect && editDraft) {
                      return (
                        <div
                          key={step.key}
                          className="p-3 rounded-xl bg-orbit-bg border border-emerald-500/40 space-y-2 text-xs"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                            <input
                              type="text"
                              value={editDraft.label}
                              onChange={(e) => setEditDraft({ ...editDraft, label: e.target.value })}
                              placeholder="Payout name"
                              className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                            />
                            <select
                              value={editDraft.account}
                              onChange={(e) => setEditDraft({ ...editDraft, account: e.target.value })}
                              className="px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                            >
                              {accounts.map((a) => (
                                <option key={a.name} value={a.name} className="bg-orbit-card">{a.name}</option>
                              ))}
                            </select>
                            <select
                              value={editDraft.category}
                              onChange={(e) => setEditDraft({ ...editDraft, category: e.target.value, subCategory: undefined })}
                              className="px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                            >
                              {categories.map((c) => (
                                <option key={c} value={c} className="bg-orbit-card">{c}</option>
                              ))}
                            </select>
                            <select
                              value={editDraft.subCategory || ''}
                              onChange={(e) => setEditDraft({ ...editDraft, subCategory: e.target.value || undefined })}
                              className="px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                            >
                              <option value="" className="bg-orbit-card">All {editDraft.category}</option>
                              {(subCategoriesMap[editDraft.category] || []).map((sub) => (
                                <option key={sub} value={sub} className="bg-orbit-card">{sub}</option>
                              ))}
                            </select>
                            <input
                              type="number"
                              step="100"
                              value={editDraft.amount}
                              onChange={(e) => setEditDraft({ ...editDraft, amount: parseFloat(e.target.value) || 0 })}
                              className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                            />
                          </div>
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingItemId(null);
                                setEditDraft(null);
                              }}
                              className="px-3 py-1 rounded-lg bg-white/5 text-slate-400 text-[11px]"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={saveEditItem}
                              className="px-3.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-[11px]"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={step.key}
                        className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs transition ${
                          step.hidden
                            ? 'bg-orbit-bg/40 border-dashed border-white/10 opacity-50'
                            : step.done
                            ? 'bg-emerald-500/[0.06] border-emerald-500/25 opacity-75'
                            : 'bg-orbit-bg border-white/8'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                              step.done
                                ? 'bg-emerald-500/20 text-emerald-400'
                                : step.kind === 'direct'
                                ? 'bg-amber-500/20 text-amber-300'
                                : 'bg-indigo-500/20 text-indigo-300'
                            }`}
                          >
                            {step.done ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-slate-200">{step.sourceAccount}</span>
                              <ArrowRight className="w-3 h-3 text-slate-500 shrink-0" />
                              <span className="font-semibold text-white">{step.targetLabel}</span>
                              {step.kind === 'direct' ? (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded uppercase bg-amber-500/15 text-amber-300">
                                  Direct Payout
                                </span>
                              ) : (
                                <span
                                  className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase ${
                                    step.day === 1
                                      ? 'bg-emerald-500/15 text-emerald-400'
                                      : 'bg-amber-500/20 text-amber-300'
                                  }`}
                                >
                                  {step.day === 1 ? 'Day 1 · UPI' : 'Day 2 · UPI / NEFT'}
                                </span>
                              )}
                            </div>
                            {step.completedAt && (
                              <span className="text-[10px] text-emerald-400/80 font-mono-num">
                                Completed {new Date(step.completedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono-num font-bold text-white">{formatINR(step.amount)}</span>
                          {customizeGuide ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => moveRunbookStep(step.key, -1)}
                                disabled={idx === 0}
                                title="Move step up"
                                className="p-1 rounded bg-white/5 hover:bg-white/10 disabled:opacity-30 text-slate-300"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveRunbookStep(step.key, 1)}
                                disabled={idx === orderedRunbook.length - 1}
                                title="Move step down"
                                className="p-1 rounded bg-white/5 hover:bg-white/10 disabled:opacity-30 text-slate-300"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleHideRunbookStep(step.key)}
                                title={step.hidden ? 'Show step in guide' : 'Hide step from guide'}
                                className="p-1 rounded bg-white/5 hover:bg-white/10 text-slate-300"
                              >
                                {step.hidden ? <EyeOff className="w-3.5 h-3.5 text-rose-400" /> : <Eye className="w-3.5 h-3.5 text-emerald-400" />}
                              </button>
                            </div>
                          ) : (
                            <>
                              {step.done ? (
                                <button
                                  type="button"
                                  onClick={() => unmarkKey(step.key)}
                                  className="text-[11px] text-slate-400 hover:text-white underline"
                                >
                                  Undo
                                </button>
                              ) : step.kind === 'transfer' ? (
                                <button
                                  type="button"
                                  onClick={() => handleSingleTapTransfer(step.group)}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-semibold transition"
                                >
                                  Mark Completed
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleDirectPayout(step.item)}
                                  className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-semibold transition"
                                >
                                  Log Paid
                                </button>
                              )}

                              {/* Edit & Delete controls on every guide step */}
                              <button
                                type="button"
                                onClick={() => {
                                  if (step.kind === 'direct') {
                                    startEditItem(step.item);
                                  } else {
                                    setShowStep3Details(true);
                                    setSplitFilter('all');
                                  }
                                }}
                                title={step.kind === 'direct' ? 'Edit direct payout' : 'Edit bank transfer items in Step 3'}
                                className="p-1 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-white/5 transition"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (step.kind === 'direct') {
                                    if (await orbitConfirm({ title: 'Delete Direct Payout', message: `Delete direct payout "${step.item.label}"?` })) {
                                      handleDeleteEnvelope(step.item.id);
                                    }
                                  } else {
                                    handleRemoveBankGroup(step.group.account);
                                  }
                                }}
                                title={step.kind === 'direct' ? 'Delete direct payout' : 'Remove bank transfer group'}
                                className="p-1 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
  );
};
