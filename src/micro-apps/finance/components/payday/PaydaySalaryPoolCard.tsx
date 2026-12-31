import React from 'react';
import { getCurrencySymbol } from '../../../../core/currency';
import { CheckCircle2, Plus, Trash2, X, Edit3, IndianRupee, Copy, ChevronDown, ChevronUp } from 'lucide-react';
import { formatINR } from '../../store';
import type { PaydayPlanController } from './usePaydayPlan';

export const PaydaySalaryPoolCard: React.FC<{ ctx: PaydayPlanController }> = ({ ctx }) => {
  const { accounts, activeMonth, completedKeys, editingSalaryId, handleCopyPrevMonthOverrides, handleDeleteSalaryContributor, handleSaveSalaryContributor, markKeyDone, onLogSalaryIncome, plan, salBank, salBudgeted, salName, salOriginal, setEditingSalaryId, setSalBank, setSalBudgeted, setSalName, setSalOriginal, setShowSalaryForm, setShowStep1Salary, showSalaryForm, showStep1Salary, totalBudgetedSalary, totalNonBudgeted, totalOriginal, unallocated, unmarkKey, updatePlan } = ctx;
  return (
          <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-7 h-7 rounded-full bg-emerald-500/15 text-emerald-400 text-xs font-extrabold flex items-center justify-center shrink-0">
            1
          </span>
          <button
            type="button"
            onClick={() => setShowStep1Salary((v) => !v)}
            className="flex items-center gap-2 text-left group cursor-pointer"
          >
            <div>
              <h3 className="text-sm font-bold text-white group-hover:text-emerald-300 transition flex items-center gap-1.5">
                Salary Pool &amp; Hub Account
                {showStep1Salary ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
              </h3>
              <p className="text-[11px] text-slate-400">
                Hub: <strong className="text-emerald-400">{plan.hubAccount}</strong> · Edit income sources, personal share &amp; log salary income
              </p>
            </div>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3.5 text-xs font-mono-num">
          <div>
            <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400 block">Original</span>
            <span className="text-white font-bold">{formatINR(totalOriginal)}</span>
          </div>
          <div>
            <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400 block">Budgeted</span>
            <span className="text-emerald-400 font-bold">{formatINR(totalBudgetedSalary)}</span>
          </div>
          <div>
            <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400 block">Personal</span>
            <span className="text-indigo-400 font-bold">{formatINR(totalNonBudgeted)}</span>
          </div>
          <div>
            <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400 block">Unallocated</span>
            <span className={`font-extrabold ${unallocated === 0 ? 'text-emerald-400' : unallocated > 0 ? 'text-amber-400' : 'text-rose-400'}`}>
              {unallocated >= 0 ? '+' : ''}
              {formatINR(unallocated)}
            </span>
          </div>
        </div>
      </div>

            {showStep1Salary && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/6 text-[11px] text-slate-400">
                  <div className="flex items-center gap-1.5">
                    <span>Source Hub Bank:</span>
                    <select
                      value={plan.hubAccount}
                      onChange={(e) => updatePlan({ hubAccount: e.target.value })}
                      className="px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-xs font-medium text-emerald-400 focus:outline-none"
                    >
                      {accounts.map((a) => (
                        <option key={a.name} value={a.name} className="bg-orbit-card">
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSalaryId(null);
                        setSalName('');
                        setSalBank(accounts[0]?.name || plan.hubAccount);
                        setSalOriginal('');
                        setSalBudgeted('');
                        setShowSalaryForm((v) => !v);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-semibold transition"
                    >
                      <Plus className="w-3 h-3" /> Add Salary
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyPrevMonthOverrides}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-emerald-400 transition"
                    >
                      <Copy className="w-3 h-3" /> Copy Last Month's Amounts
                    </button>
                  </div>
                </div>

                {showSalaryForm && (
                  <form
                    onSubmit={handleSaveSalaryContributor}
                    className="p-3.5 rounded-xl bg-orbit-bg border border-emerald-500/35 grid grid-cols-1 sm:grid-cols-5 gap-2.5 items-end"
                  >
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">Salary Name *</label>
                      <input
                        type="text"
                        required
                        autoFocus
                        placeholder="e.g. Partner Salary"
                        value={salName}
                        onChange={(e) => setSalName(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">Salary Bank</label>
                      <select
                        value={salBank}
                        onChange={(e) => setSalBank(e.target.value)}
                        className="w-full px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                      >
                        {accounts.map((a) => (
                          <option key={a.name} value={a.name} className="bg-orbit-card">{a.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">{`Original Salary ${getCurrencySymbol()}`}</label>
                      <input
                        type="number"
                        step="500"
                        placeholder="e.g. 85000"
                        value={salOriginal}
                        onChange={(e) => setSalOriginal(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">{`Budgeted Share ${getCurrencySymbol()}`}</label>
                      <input
                        type="number"
                        step="500"
                        placeholder="e.g. 50000"
                        value={salBudgeted}
                        onChange={(e) => setSalBudgeted(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-emerald-500/30 text-xs font-mono-num text-emerald-400 focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="submit"
                        className="flex-1 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs"
                      >
                        {editingSalaryId ? 'Save' : 'Add'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowSalaryForm(false);
                          setEditingSalaryId(null);
                        }}
                        className="p-1.5 rounded-lg bg-white/5 text-slate-400 hover:text-white"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </form>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {plan.contributors.map((c) => {
                const personal = (c.originalSalary || 0) - (c.budgetedShare || 0);
                const salKey = `salary::${c.id}`;
                const salLogged = completedKeys.has(salKey);
                return (
                  <div
                    key={c.id}
                    className="rounded-xl bg-orbit-bg border border-white/6 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-white">{c.name}</div>
                        <div className="text-[10px] text-indigo-400 font-mono-num">
                          Personal share: {formatINR(personal)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {salLogged ? (
                          <button
                            type="button"
                            onClick={() => unmarkKey(salKey)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/15 text-[10px] font-semibold text-emerald-400"
                          >
                            <CheckCircle2 className="w-3 h-3" /> Salary Logged
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              onLogSalaryIncome(c.sourceAccount || plan.hubAccount, c.budgetedShare, c.name, activeMonth);
                              markKeyDone(salKey);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-[10px] font-semibold text-emerald-400 transition"
                          >
                            <IndianRupee className="w-3 h-3" /> Log Salary
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSalaryId(c.id);
                            setSalName(c.name);
                            setSalBank(c.sourceAccount || plan.hubAccount);
                            setSalOriginal(String(c.originalSalary || 0));
                            setSalBudgeted(String(c.budgetedShare || 0));
                            setShowSalaryForm(true);
                          }}
                          title="Edit salary contributor"
                          className="p-1 text-slate-400 hover:text-emerald-400"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        {plan.contributors.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteSalaryContributor(c.id, c.name)}
                            title="Remove salary contributor"
                            className="p-1 text-slate-500 hover:text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[10px] text-slate-500 mb-0.5">Salary Bank</label>
                        <select
                          value={c.sourceAccount || plan.hubAccount}
                          onChange={(e) => {
                            const val = e.target.value;
                            updatePlan({
                              contributors: plan.contributors.map((x) =>
                                x.id === c.id ? { ...x, sourceAccount: val } : x
                              ),
                            });
                          }}
                          className="w-full px-1.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-[11px] text-slate-200 focus:outline-none"
                        >
                          {accounts.map((a) => (
                            <option key={a.name} value={a.name} className="bg-orbit-card">{a.name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-500 mb-0.5">{`Original ${getCurrencySymbol()}`}</label>
                        <input
                          type="number"
                          step="500"
                          value={c.originalSalary}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 0;
                            updatePlan({
                              contributors: plan.contributors.map((x) =>
                                x.id === c.id ? { ...x, originalSalary: val } : x
                              ),
                            });
                          }}
                          className="w-full px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:border-emerald-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-500 mb-0.5">{`Budgeted ${getCurrencySymbol()}`}</label>
                        <input
                          type="number"
                          step="500"
                          value={c.budgetedShare}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 0;
                            updatePlan({
                              contributors: plan.contributors.map((x) =>
                                x.id === c.id ? { ...x, budgetedShare: val } : x
                              ),
                            });
                          }}
                          className="w-full px-2 py-1.5 rounded-lg bg-orbit-card border border-emerald-500/30 text-xs font-mono-num text-emerald-400 focus:border-emerald-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
                </div>
              </>
            )}
          </div>
  );
};
