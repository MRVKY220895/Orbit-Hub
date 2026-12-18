import React from 'react';
import { getCurrencySymbol } from '../../../core/currency';
import { Trash2, CheckCircle2, Circle, Sparkles, Send } from 'lucide-react';
import type { TravelAppController } from './useTravelApp';

export const TravelBudgetSplitsChecklistTabs: React.FC<{ ctx: TravelAppController }> = ({ ctx }) => {
  const { activeTrip, budgetSummary, checkText, handleAddChecklist, handleAddSplitExpense, handleAddSplitMember, handleCopySplitsToFinances, handleImportCostsToSplits, handleSeedEssentials, newMemberName, setCheckText, setNewMemberName, setSpAmount, setSpPaidBy, setSpTitle, spAmount, spPaidBy, spTitle, splitCalc, splitMembers, tripTab, updateActiveTrip } = ctx;
  if (!activeTrip) return null;
  return (
    <>
            {tripTab === 'budget' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-2xl bg-orbit-card border border-white/8 p-4">
                    <div className="text-[10px] uppercase font-bold text-slate-400">Target Budget</div>
                    <div className="text-lg font-mono-num font-extrabold text-white mt-1">
                      {getCurrencySymbol()}{activeTrip.budgetTarget.toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-orbit-card border border-white/8 p-4">
                    <div className="text-[10px] uppercase font-bold text-slate-400">Planned Estimate</div>
                    <div className="text-lg font-mono-num font-extrabold text-indigo-300 mt-1">
                      {getCurrencySymbol()}{budgetSummary.totalEst.toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-orbit-card border border-white/8 p-4">
                    <div className="text-[10px] uppercase font-bold text-slate-400">Actual Spent</div>
                    <div className="text-lg font-mono-num font-extrabold text-emerald-300 mt-1">
                      {getCurrencySymbol()}{budgetSummary.totalAct.toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-orbit-card border border-white/8 p-4">
                    <div className="text-[10px] uppercase font-bold text-slate-400">
                      Per Person ({activeTrip.travelers})
                    </div>
                    <div className="text-lg font-mono-num font-extrabold text-amber-300 mt-1">
                      {getCurrencySymbol()}
                      {Math.round(
                        (budgetSummary.totalAct > 0 ? budgetSummary.totalAct : budgetSummary.totalEst) /
                          Math.max(1, activeTrip.travelers)
                      ).toLocaleString()}
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl bg-orbit-card border border-white/8 overflow-hidden">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-white/8 text-[10px] uppercase text-slate-400">
                        <th className="py-3 px-4">Category</th>
                        <th className="py-3 px-4 text-right">{`Estimated ${getCurrencySymbol()}`}</th>
                        <th className="py-3 px-4 text-right">{`Actual Spent ${getCurrencySymbol()}`}</th>
                        <th className="py-3 px-4 text-right">Variance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/6 font-mono-num">
                      {[
                        { label: 'Stays & Hotels', est: budgetSummary.estStays, act: budgetSummary.actStays },
                        { label: 'Transport & Transit', est: budgetSummary.estTr, act: budgetSummary.actTr },
                        { label: 'Activities & Food Stops', est: budgetSummary.estStops, act: budgetSummary.actStops },
                      ].map((row) => {
                        const diff = row.est - row.act;
                        if (!activeTrip) return null;
  return (
                          <tr key={row.label}>
                            <td className="py-3 px-4 font-sans font-semibold text-white">{row.label}</td>
                            <td className="py-3 px-4 text-right text-slate-300">{getCurrencySymbol()}{row.est.toLocaleString()}</td>
                            <td className="py-3 px-4 text-right text-white font-bold">{getCurrencySymbol()}{row.act.toLocaleString()}</td>
                            <td
                              className={`py-3 px-4 text-right font-bold ${
                                diff >= 0 ? 'text-emerald-300' : 'text-rose-400'
                              }`}
                            >
                              {diff >= 0 ? `+${getCurrencySymbol()}${diff.toLocaleString()} saved` : `-${getCurrencySymbol()}${Math.abs(diff).toLocaleString()} over`}
                            </td>
                          </tr>
                        );
                      })}
                      <tr className="bg-white/[0.03] font-extrabold">
                        <td className="py-3.5 px-4 font-sans text-white">TOTAL</td>
                        <td className="py-3.5 px-4 text-right text-indigo-300">
                          {getCurrencySymbol()}{budgetSummary.totalEst.toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4 text-right text-emerald-300">
                          {getCurrencySymbol()}{budgetSummary.totalAct.toLocaleString()}
                        </td>
                        <td
                          className={`py-3.5 px-4 text-right ${
                            budgetSummary.totalEst - budgetSummary.totalAct >= 0
                              ? 'text-emerald-300'
                              : 'text-rose-400'
                          }`}
                        >
                          {budgetSummary.totalEst - budgetSummary.totalAct >= 0
                            ? `${getCurrencySymbol()}${(budgetSummary.totalEst - budgetSummary.totalAct).toLocaleString()} under est`
                            : `${getCurrencySymbol()}${Math.abs(budgetSummary.totalEst - budgetSummary.totalAct).toLocaleString()} over est`}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tripTab === 'splits' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-7 space-y-4">
                  {/* Members & Actions */}
                  <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                        Trip Group Members ({splitMembers.length})
                      </h3>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={handleImportCostsToSplits}
                          className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-indigo-300"
                        >
                          Import Stays & Transport
                        </button>
                        <button
                          type="button"
                          onClick={handleCopySplitsToFinances}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[11px] font-bold text-slate-950"
                        >
                          <Send className="w-3 h-3" />
                          {activeTrip.syncedFinanceSplitGroupId
                            ? 'Update in Finances Splits'
                            : 'Copy to Finances Splits'}
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {splitMembers.map((m) => (
                        <span
                          key={m}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-500/15 text-indigo-300 text-xs font-semibold"
                        >
                          {m}
                          {m !== 'Me' && (
                            <button
                              type="button"
                              onClick={() =>
                                updateActiveTrip((t) => ({
                                  ...t,
                                  splitMembers: splitMembers.filter((x) => x !== m),
                                }))
                              }
                              className="hover:text-rose-400"
                            >
                              ×
                            </button>
                          )}
                        </span>
                      ))}
                    </div>

                    <form onSubmit={handleAddSplitMember} className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Add friend / traveler name..."
                        value={newMemberName}
                        onChange={(e) => setNewMemberName(e.target.value)}
                        className="flex-1 px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                      />
                      <button
                        type="submit"
                        disabled={!newMemberName.trim()}
                        className="px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-50 text-xs font-semibold text-white"
                      >
                        + Add Person
                      </button>
                    </form>
                  </div>

                  {/* Add Split Expense */}
                  <form
                    onSubmit={handleAddSplitExpense}
                    className="rounded-2xl bg-orbit-card border border-white/8 p-4 grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end"
                  >
                    <div className="col-span-2 sm:col-span-4">
                      <label className="text-[10px] text-slate-400 block mb-1">Expense Title *</label>
                      <input
                        type="text"
                        placeholder="e.g., Dinner, Scooter Rent..."
                        value={spTitle}
                        onChange={(e) => setSpTitle(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                      />
                    </div>
                    <div className="col-span-1 sm:col-span-3">
                      <label className="text-[10px] text-slate-400 block mb-1">{`Amount ${getCurrencySymbol()} *`}</label>
                      <input
                        type="number"
                        placeholder="2400"
                        value={spAmount}
                        onChange={(e) => setSpAmount(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white"
                      />
                    </div>
                    <div className="col-span-1 sm:col-span-3">
                      <label className="text-[10px] text-slate-400 block mb-1">Paid By</label>
                      <select
                        value={spPaidBy}
                        onChange={(e) => setSpPaidBy(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                      >
                        {splitMembers.map((m) => (
                          <option key={m} value={m} className="bg-orbit-card">
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-2 sm:col-span-2">
                      <button
                        type="submit"
                        disabled={!spTitle.trim() || !spAmount}
                        className="w-full py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-55 text-xs font-bold text-slate-950"
                      >
                        + Split
                      </button>
                    </div>
                  </form>

                  {/* Split Expenses List */}
                  <div className="rounded-2xl bg-orbit-card border border-white/8 divide-y divide-white/6 overflow-hidden">
                    {(activeTrip.splitExpenses || []).length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-8">
                        No split expenses yet. Add one above or click "Import Stays & Transport".
                      </p>
                    ) : (
                      (activeTrip.splitExpenses || []).map((exp) => (
                        <div key={exp.id} className="px-4 py-3 flex items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-white">{exp.title}</div>
                            <div className="text-[10px] text-slate-400">
                              Paid by <strong>{exp.paidBy}</strong> · Split equally across{' '}
                              {Object.keys(exp.shares).length} people
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono-num font-bold text-emerald-300">
                              {getCurrencySymbol()}{exp.amount.toLocaleString()}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateActiveTrip((t) => ({
                                  ...t,
                                  splitExpenses: (t.splitExpenses || []).filter((x) => x.id !== exp.id),
                                }))
                              }
                              className="p-1 text-slate-500 hover:text-rose-400"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Right: Settlements Summary */}
                <div className="lg:col-span-5 rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                      Who Owes Whom
                    </h3>
                    <span className="text-xs font-mono-num font-bold text-emerald-300">
                      Total: {getCurrencySymbol()}{splitCalc.totalSpent.toLocaleString()}
                    </span>
                  </div>

                  {splitCalc.settlements.length === 0 ? (
                    <p className="text-xs text-slate-400 py-4">Everyone is settled up!</p>
                  ) : (
                    <div className="space-y-2">
                      {splitCalc.settlements.map((s, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-xl bg-orbit-bg border border-white/8 flex items-center justify-between text-xs"
                        >
                          <span className="text-white">
                            <strong>{s.from}</strong> → <strong>{s.to}</strong>
                          </span>
                          <span className="font-mono-num font-extrabold text-amber-300">
                            {getCurrencySymbol()}{s.amount.toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <p className="text-[11px] text-slate-400 pt-2 border-t border-white/8">
                    Click <strong>Copy to Finances Splits</strong> anytime to push this trip group directly into
                    your Finances → Splits tab for UPI payment links & ledger sync.
                  </p>
                </div>
              </div>
            )}

            {tripTab === 'checklist' && (
              <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-3 max-w-3xl">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Packing Checklist ({activeTrip.checklist.filter((c) => c.packed).length}/
                    {activeTrip.checklist.length})
                  </h3>
                  <button
                    type="button"
                    onClick={handleSeedEssentials}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 text-[11px] font-semibold text-indigo-300"
                  >
                    <Sparkles className="w-3 h-3" /> Add Essentials
                  </button>
                </div>

                <form onSubmit={handleAddChecklist} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Add item to pack..."
                    value={checkText}
                    onChange={(e) => setCheckText(e.target.value)}
                    className="flex-1 px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                  />
                  <button
                    type="submit"
                    disabled={!checkText.trim()}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-500 text-xs font-bold text-slate-950"
                  >
                    Add
                  </button>
                </form>

                <div className="space-y-1.5">
                  {activeTrip.checklist.map((item) => (
                    <div
                      key={item.id}
                      className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/6 flex items-center justify-between gap-2"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          updateActiveTrip((t) => ({
                            ...t,
                            checklist: t.checklist.map((c) =>
                              c.id === item.id ? { ...c, packed: !c.packed } : c
                            ),
                          }))
                        }
                        className="flex items-center gap-2 text-left flex-1"
                      >
                        {item.packed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        ) : (
                          <Circle className="w-4 h-4 text-slate-500 shrink-0" />
                        )}
                        <span
                          className={`text-xs ${
                            item.packed ? 'line-through text-slate-500' : 'text-slate-200'
                          }`}
                        >
                          {item.text}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateActiveTrip((t) => ({
                            ...t,
                            checklist: t.checklist.filter((c) => c.id !== item.id),
                          }))
                        }
                        className="text-slate-500 hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
    </>
  );
};
