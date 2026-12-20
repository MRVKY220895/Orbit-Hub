import React from 'react';
import { getCurrencySymbol } from '../../../../core/currency';
import { Plus, Trash2, Repeat, X, Edit3, CalendarClock, Users, RotateCcw } from 'lucide-react';
import { computeEnvelopeMonthStatus, doesTransactionMatchEnvelope, formatINR, formatMonthLabel } from '../../store';
import { getCategoryIcon } from '../../icons';
import type { BillFrequency, RecurringBillConfig } from '../../types';
import { FREQUENCY_META, MONTH_NAMES } from './budgetsMeta';
import type { BudgetsViewController } from './useBudgetsView';

export const BudgetsRecurringBillsSection: React.FC<{ ctx: BudgetsViewController }> = ({ ctx }) => {
  const { accounts, activeMonth, billAccount, billAmount, billAnchorMonth, billCategory, billCyclePaid, billFreq, billInstallment, billMyShare, billName, billShareMode, billSharedWith, billSplitGroupId, billSplitPct, billSubCategory, categories, customCategoryIcons, dueThisMonthTotal, editingBillId, handleSaveBillForm, monthlyAvgBillsTotal, onPayRecurringBill, onPostBillCycleToSplits, onQuickPayRecurring, onSaveRecurringBills, paydayPlan, recurringBillConfigs, recurringBills, setBillAccount, setBillAmount, setBillAnchorMonth, setBillCategory, setBillCyclePaid, setBillCyclePosted, setBillFreq, setBillInstallment, setBillIsCustom, setBillMyShare, setBillName, setBillShareMode, setBillSharedWith, setBillSplitGroupId, setBillSplitPct, setBillSubCategory, setEditingBillId, setShowBillForm, showBillForm, splitGroups, subCategoriesMap, transactions, upsertBillConfig } = ctx;
  return (
      <div className="rounded-2xl bg-orbit-card border border-white/8 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Repeat className="w-4 h-4 text-indigo-400" />
              Recurring Bills & EMIs Checklist
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Due in <strong className="text-emerald-400">{formatMonthLabel(activeMonth)}</strong>:{' '}
              <strong className="font-mono-num text-white">{formatINR(dueThisMonthTotal)}</strong> · Monthly Avg:{' '}
              <strong className="font-mono-num text-indigo-300">{formatINR(monthlyAvgBillsTotal)}/mo</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingBillId(null);
              setBillName('');
              setBillCategory(categories.includes('Bills') ? 'Bills' : categories[0] || 'others');
              setBillSubCategory('');
              setBillAmount('');
              setBillAccount(accounts[0]?.name || '');
              setBillFreq('monthly');
              setBillAnchorMonth(String(parseInt(activeMonth.split('-')[1], 10) || 1));
              setBillIsCustom(true);
              setBillShareMode('regular');
              setBillSharedWith('');
              setBillSplitGroupId('');
              setBillSplitPct('50');
              setBillMyShare('');
              setBillInstallment('');
              setBillCyclePaid('0');
              setBillCyclePosted(false);
              setShowBillForm((v) => !v);
            }}
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 transition"
          >
            <Plus className="w-3.5 h-3.5" /> Add Bill
          </button>
        </div>

        {showBillForm && (
          <form
            onSubmit={handleSaveBillForm}
            className="p-3.5 rounded-xl bg-orbit-bg border border-indigo-500/35 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white">
                {editingBillId ? 'Edit Recurring Bill & Split Settings' : 'Add Recurring Bill'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setShowBillForm(false);
                  setEditingBillId(null);
                }}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* 3-Mode Bill Type Switcher */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 p-1 rounded-xl bg-orbit-card border border-white/8">
              {(
                [
                  { id: 'regular', label: 'Regular (My Bill)', sub: 'Paid by me in full' },
                  { id: 'i-pay-split', label: 'I Pay Full → Split', sub: `e.g. ACT Internet ${getCurrencySymbol()}6k split 50/50` },
                  { id: 'family-pays-installment', label: 'Family Pays → I Repay', sub: `e.g. Insurance ${getCurrencySymbol()}40k (${getCurrencySymbol()}2k/mo) or OTT ${getCurrencySymbol()}300` },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setBillShareMode(m.id)}
                  className={`text-left px-2.5 py-2 rounded-lg transition ${
                    billShareMode === m.id
                      ? 'bg-indigo-500/20 border border-indigo-500/40 text-white'
                      : 'text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  <div className="text-[11px] font-semibold flex items-center gap-1.5">
                    {m.id !== 'regular' && <Users className="w-3 h-3 text-indigo-400 shrink-0" />}
                    {m.label}
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">{m.sub}</div>
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-6 gap-2.5 items-end">
              <div className="sm:col-span-2">
                <label className="block text-[10px] text-slate-400 mb-1">Bill Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Rent, Current Bill (EB), Sewage, OTT"
                  value={billName}
                  onChange={(e) => setBillName(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Frequency</label>
                <select
                  value={billFreq}
                  onChange={(e) => setBillFreq(e.target.value as BillFrequency)}
                  className="w-full px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                >
                  {(Object.keys(FREQUENCY_META) as BillFrequency[]).map((f) => (
                    <option key={f} value={f} className="bg-orbit-card">
                      {FREQUENCY_META[f].label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Cycle Start Month</label>
                <select
                  value={billAnchorMonth}
                  onChange={(e) => setBillAnchorMonth(e.target.value)}
                  className="w-full px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                >
                  {MONTH_NAMES.map((m, idx) => (
                    <option key={m} value={idx + 1} className="bg-orbit-card">
                      {m} {billFreq === 'bimonthly' ? (idx % 2 === 0 ? '(Odd mos)' : '(Even mos)') : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">
                  {billShareMode === 'regular' ? `Amount ${getCurrencySymbol()}` : `Full Cycle Bill ${getCurrencySymbol()}`}
                </label>
                <input
                  type="number"
                  step="10"
                  placeholder={billShareMode === 'family-pays-installment' ? 'e.g. 40000' : 'e.g. 6000'}
                  value={billAmount}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setBillAmount(nextVal);
                    const full = parseFloat(nextVal);
                    const pct = parseFloat(billSplitPct);
                    if (billShareMode !== 'regular' && !Number.isNaN(full) && full > 0 && !Number.isNaN(pct)) {
                      setBillMyShare(String(Math.round((full * pct) / 100)));
                    }
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Pay From Account</label>
                <select
                  value={billAccount}
                  onChange={(e) => setBillAccount(e.target.value)}
                  className="w-full px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                >
                  {accounts.map((a) => (
                    <option key={a.name} value={a.name} className="bg-orbit-card">
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {/* Shared Family Split Settings */}
            {billShareMode !== 'regular' && (() => {
              const fullAmt = parseFloat(billAmount) || 0;
              const myShareNum = billMyShare.trim() !== '' ? parseFloat(billMyShare) || 0 : Math.round((fullAmt / 2) * 100) / 100;
              const otherOwes = Math.max(0, Math.round((fullAmt - myShareNum) * 100) / 100);
              const interval = FREQUENCY_META[billFreq].intervalMonths;
              const suggestedMonthly = Math.round((myShareNum / interval) * 100) / 100;
              return (
                <div className="p-3 rounded-xl bg-indigo-500/[0.06] border border-indigo-500/25 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-indigo-300 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" />
                      {billShareMode === 'i-pay-split'
                        ? 'Split Sync: Pay Full in Ledger → Track Owed in Splits'
                        : 'Family-Paid Sync: Track Cycle Progress + Monthly Repayment in Splits & Ledger'}
                    </span>
                    {billShareMode === 'i-pay-split' && fullAmt > 0 && (
                      <span className="font-mono-num text-emerald-400 font-semibold">
                        {billSharedWith.trim() || 'Family'} owes {formatINR(otherOwes)}
                      </span>
                    )}
                  </div>
                  <div className={`grid grid-cols-1 ${billShareMode === 'family-pays-installment' ? 'sm:grid-cols-6' : 'sm:grid-cols-4'} gap-2.5`}>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">
                        {billShareMode === 'i-pay-split' ? 'Split With (Person) *' : 'Paid By (Family Person) *'}
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Family Member"
                        value={billSharedWith}
                        onChange={(e) => setBillSharedWith(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">Sync to Split Group</label>
                      <select
                        value={billSplitGroupId}
                        onChange={(e) => setBillSplitGroupId(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                      >
                        <option value="" className="bg-orbit-card">
                          Auto-create / match "{billSharedWith.trim() || 'Family'}"
                        </option>
                        {splitGroups.map((g) => (
                          <option key={g.id} value={g.id} className="bg-orbit-card">
                            {g.name} ({g.members.join(', ')})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">
                        My Split % {fullAmt > 0 ? `(Other: ${Math.max(0, 100 - (parseFloat(billSplitPct) || 0))}%)` : ''}
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="1"
                        placeholder="50"
                        value={billSplitPct}
                        onChange={(e) => {
                          const pVal = e.target.value;
                          setBillSplitPct(pVal);
                          const pNum = parseFloat(pVal);
                          if (fullAmt > 0 && !Number.isNaN(pNum)) {
                            const clamped = Math.min(100, Math.max(0, pNum));
                            setBillMyShare(String(Math.round((fullAmt * clamped) / 100)));
                          }
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">
                        My Total Share {getCurrencySymbol()} {fullAmt > 0 ? `(auto ${formatINR(myShareNum, true)})` : ''}
                      </label>
                      <input
                        type="number"
                        step="10"
                        placeholder={fullAmt > 0 ? String(Math.round(fullAmt / 2)) : 'e.g. 3000'}
                        value={billMyShare}
                        onChange={(e) => {
                          const sVal = e.target.value;
                          setBillMyShare(sVal);
                          const sNum = parseFloat(sVal);
                          if (fullAmt > 0 && !Number.isNaN(sNum)) {
                            setBillSplitPct(String(Math.round((sNum / fullAmt) * 100)));
                          }
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                      />
                    </div>
                    {billShareMode === 'family-pays-installment' && (
                      <>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">
                            Monthly Payment {getCurrencySymbol()} {suggestedMonthly > 0 ? `(auto ${formatINR(suggestedMonthly, true)})` : ''}
                          </label>
                          <input
                            type="number"
                            step="10"
                            placeholder={suggestedMonthly > 0 ? String(suggestedMonthly) : 'e.g. 2000'}
                            value={billInstallment}
                            onChange={(e) => setBillInstallment(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">{`Already Paid This Cycle ${getCurrencySymbol()}`}</label>
                          <input
                            type="number"
                            step="100"
                            placeholder="0"
                            value={billCyclePaid}
                            onChange={(e) => setBillCyclePaid(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                          />
                        </div>
                      </>
                    )}
                  </div>
                </div>
              );
            })()}

            <div className="flex flex-wrap items-end justify-between gap-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 flex-1 max-w-md">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Category</label>
                  <select
                    value={billCategory}
                    onChange={(e) => {
                      setBillCategory(e.target.value);
                      setBillSubCategory('');
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c} className="bg-orbit-card">
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Sub-Category (optional)</label>
                  <select
                    value={billSubCategory}
                    onChange={(e) => setBillSubCategory(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                  >
                    <option value="" className="bg-orbit-card">All {billCategory}</option>
                    {(subCategoriesMap[billCategory] || []).map((sub) => (
                      <option key={sub} value={sub} className="bg-orbit-card">
                        {sub}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowBillForm(false);
                    setEditingBillId(null);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white/5 text-xs text-slate-400"
                >
                  Cancel
                </button>
                <button type="submit" className="px-4 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs">
                  {editingBillId ? 'Update Bill' : 'Save Bill'}
                </button>
              </div>
            </div>
          </form>
        )}

        {recurringBills.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center">
            No recurring bills detected yet. Click <strong>+ Add Bill</strong> to set up monthly, bi-monthly (Current/Sewage), or yearly (Insurance) bills.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {recurringBills.map((bill) => {
              const catStyle = getCategoryIcon(bill.category, 'expense', 'w-3.5 h-3.5', customCategoryIcons);
              const myShareVal = bill.myShareAmount ?? (bill.shareMode === 'regular' ? bill.amount : Math.round((bill.amount / 2) * 100) / 100);
              const otherShareVal = Math.max(0, Math.round((bill.amount - myShareVal) * 100) / 100);
              const isInstallmentPlan =
                bill.shareMode === 'family-pays-installment' &&
                myShareVal > 0 &&
                bill.payableNow < myShareVal;
              const cyclePct = isInstallmentPlan ? Math.min(100, (bill.cyclePaidSoFar / myShareVal) * 100) : 0;
              const cycleRemaining = isInstallmentPlan ? Math.max(0, Math.round((myShareVal - bill.cyclePaidSoFar) * 100) / 100) : 0;
              const linkedGroup = bill.splitGroupId ? splitGroups.find((g) => g.id === bill.splitGroupId) : undefined;
              const matchedBucket = paydayPlan?.envelopes.find((env) =>
                doesTransactionMatchEnvelope(
                  {
                    account: bill.account,
                    type: 'expense',
                    category: bill.category,
                    subCategory: bill.subCategory,
                    notes: bill.name,
                  },
                  env
                )
              );
              const matchedBucketStatus =
                matchedBucket && paydayPlan
                  ? computeEnvelopeMonthStatus(paydayPlan, matchedBucket.id, activeMonth, transactions, accounts)
                  : null;
              const billConfigPayload: RecurringBillConfig = {
                id: bill.id,
                name: bill.name,
                category: bill.category,
                subCategory: bill.subCategory,
                amount: bill.amount,
                account: bill.account,
                frequency: bill.frequency,
                anchorMonth: bill.anchorMonth,
                isCustom: bill.isCustom,
                shareMode: bill.shareMode,
                sharedWith: bill.sharedWith,
                splitGroupId: bill.splitGroupId,
                myShareAmount: bill.myShareAmount,
                installmentAmount: bill.installmentAmount,
                cyclePaidSoFar: bill.cyclePaidSoFar,
                cyclePostedToSplits: bill.cyclePostedToSplits,
                updatedAt: new Date().toISOString(),
              };

              return (
                <div
                  key={bill.id}
                  className={`p-3 rounded-xl border space-y-2.5 transition ${
                    bill.dueThisMonth
                      ? 'bg-orbit-bg border-white/8'
                      : 'bg-orbit-bg/60 border-white/5 opacity-80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${catStyle.bg} ${catStyle.text}`}>
                        {catStyle.icon}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-semibold text-slate-100 truncate">{bill.name}</span>
                          {bill.fromPaydayBucket && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 shrink-0">
                              Payday Bucket
                            </span>
                          )}
                          {bill.shareMode !== 'regular' && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 shrink-0">
                              {bill.shareMode === 'i-pay-split'
                                ? `Split · ${bill.sharedWith || 'Family'}`
                                : `Paid by ${bill.sharedWith || 'Family'}`}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">
                          {bill.category}
                          {bill.subCategory ? ` › ${bill.subCategory}` : ''}
                          {linkedGroup ? ` · Group: ${linkedGroup.name}` : ''}
                        </div>
                        {matchedBucket && matchedBucketStatus && (
                          <div className="text-[10px] text-emerald-400/90 font-mono-num truncate">
                            Bucket: {matchedBucket.label} ({formatINR(matchedBucketStatus.remaining, true)} left)
                          </div>
                        )}
                        <div className="text-[11px] text-slate-400 font-mono-num">
                          {bill.shareMode === 'i-pay-split' ? (
                            <>
                              Full {formatINR(bill.amount, true)} · Mine {formatINR(myShareVal, true)} ·{' '}
                              <span className="text-emerald-400">{bill.sharedWith || 'Family'} owes {formatINR(otherShareVal, true)}</span>
                            </>
                          ) : bill.shareMode === 'family-pays-installment' ? (
                            <>
                              <strong className="text-white">{formatINR(bill.payableNow, true)}/mo</strong>
                              {bill.amount > bill.payableNow && (
                                <span> · Policy {formatINR(bill.amount, true)}</span>
                              )}
                            </>
                          ) : (
                            <>
                              ~{formatINR(bill.amount)}
                              {bill.frequency !== 'monthly' && (
                                <span> ({formatINR(bill.monthlyEquivalent, true)}/mo)</span>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingBillId(bill.id);
                          setBillName(bill.name);
                          setBillCategory(bill.category);
                          setBillSubCategory(bill.subCategory || '');
                          setBillAmount(String(bill.amount));
                          setBillAccount(bill.account);
                          setBillFreq(bill.frequency);
                          setBillAnchorMonth(String(bill.anchorMonth));
                          setBillIsCustom(bill.isCustom);
                          setBillShareMode(bill.shareMode);
                          setBillSharedWith(bill.sharedWith || '');
                          setBillSplitGroupId(bill.splitGroupId || '');
                          setBillSplitPct(
                            bill.amount > 0 && bill.myShareAmount !== undefined
                              ? String(Math.round((bill.myShareAmount / bill.amount) * 100))
                              : '50'
                          );
                          setBillMyShare(bill.myShareAmount !== undefined ? String(bill.myShareAmount) : '');
                          setBillInstallment(bill.installmentAmount !== undefined ? String(bill.installmentAmount) : '');
                          setBillCyclePaid(String(bill.cyclePaidSoFar || 0));
                          setBillCyclePosted(Boolean(bill.cyclePostedToSplits));
                          setShowBillForm(true);
                        }}
                        title="Edit bill & split settings"
                        className="p-1 text-slate-400 hover:text-emerald-400"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      {bill.isCustom && (
                        <button
                          type="button"
                          onClick={() =>
                            onSaveRecurringBills(recurringBillConfigs.filter((c) => c.id !== bill.id))
                          }
                          title="Remove custom bill"
                          className="p-1 text-slate-500 hover:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Annual / Cycle Repayment Progress Bar for Family-Paid Installment Bills */}
                  {isInstallmentPlan && (
                    <div className="p-2 rounded-lg bg-orbit-card border border-white/6 space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] font-mono-num">
                        <span className="text-slate-400">
                          Repaid <strong className="text-emerald-400">{formatINR(bill.cyclePaidSoFar, true)}</strong> / {formatINR(myShareVal, true)}
                        </span>
                        <span className="text-slate-300 font-semibold">
                          {cycleRemaining > 0 ? `${formatINR(cycleRemaining, true)} left` : 'Cycle Complete ✓'}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/8 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400 transition-all"
                          style={{ width: `${cyclePct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[10px]">
                        {!bill.cyclePostedToSplits && onPostBillCycleToSplits ? (
                          <button
                            type="button"
                            onClick={() => onPostBillCycleToSplits(billConfigPayload, activeMonth)}
                            className="text-indigo-300 hover:text-indigo-200 underline"
                          >
                            Post {formatINR(myShareVal, true)} share to Splits
                          </button>
                        ) : (
                          <span className="text-emerald-400/80">Synced with Splits ✓</span>
                        )}
                        {bill.cyclePaidSoFar > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              upsertBillConfig({
                                ...billConfigPayload,
                                cyclePaidSoFar: 0,
                                cyclePostedToSplits: false,
                              })
                            }
                            title="Reset cycle for next policy year"
                            className="inline-flex items-center gap-1 text-slate-400 hover:text-white"
                          >
                            <RotateCcw className="w-2.5 h-2.5" /> New Cycle
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Frequency quick selector + Due status / Pay button */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/6">
                    <select
                      value={bill.frequency}
                      onChange={(e) => {
                        const nextFreq = e.target.value as BillFrequency;
                        upsertBillConfig({
                          ...billConfigPayload,
                          frequency: nextFreq,
                        });
                      }}
                      title="Change bill frequency"
                      className="px-2 py-0.5 rounded-lg bg-orbit-card border border-white/10 text-[10px] font-semibold text-indigo-300 focus:outline-none"
                    >
                      {(Object.keys(FREQUENCY_META) as BillFrequency[]).map((f) => (
                        <option key={f} value={f} className="bg-orbit-card">
                          {FREQUENCY_META[f].short}
                        </option>
                      ))}
                    </select>

                    {bill.paidThisMonth ? (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 shrink-0">
                        Paid
                      </span>
                    ) : bill.dueThisMonth ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (onPayRecurringBill) {
                            onPayRecurringBill(billConfigPayload, activeMonth);
                          } else {
                            onQuickPayRecurring(
                              bill.account,
                              bill.category,
                              bill.payableNow,
                              `${formatMonthLabel(activeMonth)} ${bill.name}`,
                              bill.subCategory
                            );
                          }
                        }}
                        className="text-[10px] font-semibold px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 shrink-0 transition"
                      >
                        {bill.shareMode === 'i-pay-split'
                          ? `Pay ${formatINR(bill.payableNow, true)} + Split`
                          : bill.shareMode === 'family-pays-installment'
                          ? `Pay ${formatINR(bill.payableNow, true)} + Sync`
                          : 'Pay Now'}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] text-slate-400 font-mono-num shrink-0">
                        <CalendarClock className="w-3 h-3 text-slate-500" />
                        Next: {bill.nextDueLabel}
                      </span>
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
