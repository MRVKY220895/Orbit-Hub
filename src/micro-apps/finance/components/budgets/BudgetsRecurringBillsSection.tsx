import React, { useMemo, useState } from 'react';
import { getCurrencySymbol } from '../../../../core/currency';
import {
  Plus,
  Trash2,
  Repeat,
  X,
  Edit3,
  ChevronUp,
  CalendarClock,
  Users,
  RotateCcw,
  Check,
  SlidersHorizontal,
} from 'lucide-react';
import {
  computeEnvelopeMonthStatus,
  doesTransactionMatchEnvelope,
  formatINR,
  formatMonthLabel,
} from '../../store';
import { getCategoryIcon } from '../../icons';
import type { BillFrequency, RecurringBillConfig } from '../../types';
import { FREQUENCY_META, MONTH_NAMES } from './budgetsMeta';
import type { BudgetsViewController } from './useBudgetsView';

type BillFilter = 'all' | 'due' | 'paid' | 'over';

export const BudgetsRecurringBillsSection: React.FC<{ ctx: BudgetsViewController }> = ({ ctx }) => {
  const {
    accounts,
    activeMonth,
    billAccount,
    billAmount,
    billAnchorMonth,
    billCategory,
    billCyclePaid,
    billFreq,
    billInstallment,
    billMyShare,
    billName,
    billShareMode,
    billSharedWith,
    billSplitGroupId,
    billSplitPct,
    billSubCategory,
    categories,
    customCategoryIcons,
    dueThisMonthTotal,
    editingBillId,
    handleSaveBillForm,
    monthlyAvgBillsTotal,
    onPayRecurringBill,
    onPostBillCycleToSplits,
    onQuickPayRecurring,
    onSaveRecurringBills,
    paydayPlan,
    recurringBillConfigs,
    recurringBills,
    setBillAccount,
    setBillAmount,
    setBillAnchorMonth,
    setBillCategory,
    setBillCyclePaid,
    setBillCyclePosted,
    setBillFreq,
    setBillInstallment,
    setBillIsCustom,
    setBillMyShare,
    setBillName,
    setBillShareMode,
    setBillSharedWith,
    setBillSplitGroupId,
    setBillSplitPct,
    setBillSubCategory,
    setEditingBillId,
    setShowBillForm,
    showBillForm,
    splitGroups,
    subCategoriesMap,
    transactions,
    upsertBillConfig,
  } = ctx;

  const [billFilter, setBillFilter] = useState<BillFilter>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const enrichedBills = useMemo(() => {
    return recurringBills.map((bill) => {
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
          ? computeEnvelopeMonthStatus(
              paydayPlan,
              matchedBucket.id,
              activeMonth,
              transactions,
              accounts
            )
          : null;
      const isOver = Boolean(matchedBucketStatus && matchedBucketStatus.remaining < 0);
      return { bill, matchedBucket, matchedBucketStatus, isOver };
    });
  }, [recurringBills, paydayPlan, activeMonth, transactions, accounts]);

  const counts = useMemo(() => {
    const due = enrichedBills.filter((x) => !x.bill.paidThisMonth && x.bill.dueThisMonth).length;
    const paid = enrichedBills.filter((x) => x.bill.paidThisMonth).length;
    const over = enrichedBills.filter((x) => x.isOver).length;
    return { all: enrichedBills.length, due, paid, over };
  }, [enrichedBills]);

  const visibleBills = useMemo(() => {
    if (billFilter === 'due') return enrichedBills.filter((x) => !x.bill.paidThisMonth && x.bill.dueThisMonth);
    if (billFilter === 'paid') return enrichedBills.filter((x) => x.bill.paidThisMonth);
    if (billFilter === 'over') return enrichedBills.filter((x) => x.isOver);
    return enrichedBills;
  }, [enrichedBills, billFilter]);

  const openFullEdit = (bill: (typeof recurringBills)[number]) => {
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
  };

  return (
    <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-3.5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Repeat className="w-4 h-4 text-indigo-400 shrink-0" />
            Recurring Bills &amp; EMIs Checklist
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
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/8 text-xs font-semibold text-slate-200 transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Add Bill
        </button>
      </div>

      {/* Full Add / Edit Bill Form (100% preserved including 3-mode Splits) */}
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
              className="p-1 text-slate-400 hover:text-white cursor-pointer"
              aria-label="Close bill form"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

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
                className={`text-left px-2.5 py-2 rounded-lg transition cursor-pointer ${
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
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Bill Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Rent, Current Bill (EB), Sewage, OTT"
                value={billName}
                onChange={(e) => setBillName(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Frequency
              </label>
              <select
                value={billFreq}
                onChange={(e) => setBillFreq(e.target.value as BillFrequency)}
                className="w-full px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                {(Object.keys(FREQUENCY_META) as BillFrequency[]).map((f) => (
                  <option key={f} value={f} className="bg-orbit-card">
                    {FREQUENCY_META[f].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Cycle Start Month
              </label>
              <select
                value={billAnchorMonth}
                onChange={(e) => setBillAnchorMonth(e.target.value)}
                className="w-full px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                {MONTH_NAMES.map((m, idx) => (
                  <option key={m} value={idx + 1} className="bg-orbit-card">
                    {m} {billFreq === 'bimonthly' ? (idx % 2 === 0 ? '(Odd mos)' : '(Even mos)') : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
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
                className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Pay From Account
              </label>
              <select
                value={billAccount}
                onChange={(e) => setBillAccount(e.target.value)}
                className="w-full px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                {accounts.map((a) => (
                  <option key={a.name} value={a.name} className="bg-orbit-card">
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {billShareMode !== 'regular' && (() => {
            const fullAmt = parseFloat(billAmount) || 0;
            const myShareNum =
              billMyShare.trim() !== '' ? parseFloat(billMyShare) || 0 : Math.round((fullAmt / 2) * 100) / 100;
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
                        Auto-create / match &quot;{billSharedWith.trim() || 'Family'}&quot;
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
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Category
                </label>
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
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Sub-Category (optional)
                </label>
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
                className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs cursor-pointer"
              >
                {editingBillId ? 'Update Bill' : 'Save Bill'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Filter Pills + Progressive Disclosure Hint */}
      {recurringBills.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `All (${counts.all})` },
                { id: 'due', label: `Pending (${counts.due})` },
                { id: 'paid', label: `Paid (${counts.paid})` },
                { id: 'over', label: `Over (${counts.over})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setBillFilter(f.id)}
                className={`px-3 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                  billFilter === f.id
                    ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-400'
                    : 'bg-orbit-bg border-white/8 text-slate-400 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <span className="text-[11px] text-slate-400 hidden sm:inline-flex items-center gap-1">
            Click any bill or <Edit3 className="w-3 h-3 inline shrink-0" /> to edit frequency, split settings &amp; cycle
          </span>
        </div>
      )}

      {/* Calm Ledger List */}
      {recurringBills.length === 0 ? (
        <p className="text-xs text-slate-500 py-6 text-center">
          No recurring bills detected yet. Click <strong>+ Add Bill</strong> to set up monthly, bi-monthly (Current/Sewage), or yearly (Insurance) bills.
        </p>
      ) : visibleBills.length === 0 ? (
        <div className="rounded-xl bg-orbit-bg border border-white/8 px-4 py-6 text-center">
          <p className="text-xs text-slate-400">No bills match this filter.</p>
        </div>
      ) : (
        <div className="rounded-xl border border-white/8 overflow-hidden bg-orbit-bg">
          <div className="hidden md:grid md:grid-cols-[minmax(200px,1.8fr)_104px_minmax(150px,1.15fr)_106px_112px_32px] items-center gap-3 px-3.5 py-2 bg-orbit-card border-b border-white/8 text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
            <span>Bill &amp; Category</span>
            <span>Frequency</span>
            <span>Bucket / Repayment</span>
            <span className="text-right">Cycle Amt</span>
            <span className="text-center">Action</span>
            <span />
          </div>

          <div className="divide-y divide-white/8">
            {visibleBills.map(({ bill, matchedBucket, matchedBucketStatus, isOver }) => {
              const isOpen = expandedId === bill.id;
              const catStyle = getCategoryIcon(bill.category, 'expense', 'w-3.5 h-3.5', customCategoryIcons);
              const myShareVal =
                bill.myShareAmount ??
                (bill.shareMode === 'regular' ? bill.amount : Math.round((bill.amount / 2) * 100) / 100);
              const isInstallmentPlan =
                bill.shareMode === 'family-pays-installment' &&
                myShareVal > 0 &&
                bill.payableNow < myShareVal;
              const cyclePct = isInstallmentPlan
                ? Math.min(100, Math.round((bill.cyclePaidSoFar / myShareVal) * 100))
                : 0;
              const barPct = isInstallmentPlan
                ? cyclePct
                : isOver
                ? 100
                : matchedBucketStatus
                ? matchedBucketStatus.remaining === 0
                  ? 100
                  : Math.min(100, Math.round(matchedBucketStatus.pct))
                : 0;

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

              const payButton = bill.paidThisMonth ? (
                <span className="inline-flex items-center justify-center gap-1 w-full px-2.5 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-400 text-[11px] font-bold whitespace-nowrap">
                  <Check className="w-3 h-3" /> Paid
                </span>
              ) : bill.dueThisMonth ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onPayRecurringBill) {
                      onPayRecurringBill(billConfigPayload, activeMonth);
                    } else {
                      onQuickPayRecurring(
                        bill.account,
                        bill.category,
                        bill.payableNow,
                        `${formatMonthLabel(activeMonth)} ${bill.name}`,
                        bill.subCategory,
                        activeMonth
                      );
                    }
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-[11px] font-bold transition whitespace-nowrap cursor-pointer"
                >
                  {bill.shareMode === 'i-pay-split'
                    ? 'Pay + Split'
                    : bill.shareMode === 'family-pays-installment'
                    ? 'Pay + Sync'
                    : 'Pay Now'}
                </button>
              ) : (
                <span className="inline-flex items-center justify-center gap-1 w-full text-[10.5px] font-mono-num text-slate-400 whitespace-nowrap">
                  <CalendarClock className="w-3 h-3 shrink-0" />
                  {bill.nextDueLabel}
                </span>
              );

              return (
                <div
                  key={bill.id}
                  className={`${isOver ? 'shadow-[inset_3px_0_0_#f43f5e] bg-rose-500/[0.04]' : ''} ${
                    isOpen ? 'bg-emerald-500/[0.05]' : ''
                  }`}
                >
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setExpandedId((prev) => (prev === bill.id ? null : bill.id))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setExpandedId((prev) => (prev === bill.id ? null : bill.id));
                      }
                    }}
                    className={`w-full grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(200px,1.8fr)_104px_minmax(150px,1.15fr)_106px_112px_32px] items-center gap-x-3 gap-y-2 px-3.5 py-2.5 text-left transition hover:bg-white/5 cursor-pointer ${
                      !bill.dueThisMonth && !bill.paidThisMonth ? 'opacity-85' : ''
                    }`}
                  >
                    {/* Col 1: Bill & Category */}
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${catStyle.bg} ${catStyle.text}`}
                      >
                        {catStyle.icon}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <strong className="text-[12.5px] font-bold text-white truncate">
                            {bill.name}
                          </strong>
                          {bill.shareMode === 'i-pay-split' && (
                            <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 shrink-0">
                              Split · {bill.sharedWith || 'Family'}
                            </span>
                          )}
                          {bill.shareMode === 'family-pays-installment' && (
                            <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 shrink-0">
                              Paid by {bill.sharedWith || 'Family'}
                            </span>
                          )}
                        </div>
                        <div className="text-[10.5px] text-slate-400 truncate">
                          {bill.category}
                          {bill.subCategory ? ` › ${bill.subCategory}` : ''}
                          {bill.fromPaydayBucket ? ' · Payday Bucket' : ''}
                        </div>
                      </div>
                    </div>

                    {/* Mobile Right Compact Stack */}
                    <div className="md:hidden flex flex-col items-end gap-1 shrink-0">
                      <strong className="text-[12.5px] font-extrabold font-mono-num text-white">
                        {formatINR(bill.payableNow)}
                      </strong>
                      <div className="min-w-[82px]">{payButton}</div>
                    </div>

                    {/* Col 2: Frequency (Desktop) */}
                    <div className="hidden md:block">
                      <span className="inline-block text-[9.5px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-white/5 text-slate-300">
                        {FREQUENCY_META[bill.frequency].short}
                      </span>
                    </div>

                    {/* Col 3: Bucket / Repayment Bar (Desktop) */}
                    <div className="hidden md:block min-w-0">
                      {isInstallmentPlan ? (
                        <>
                          <div className="flex justify-between text-[10px] font-mono-num">
                            <span className="text-slate-400 truncate pr-1">
                              Repaid {formatINR(bill.cyclePaidSoFar, true)}
                            </span>
                            <span className={`font-bold ${isOver ? 'text-rose-400' : 'text-indigo-300'}`}>
                              {cyclePct}%
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-white/8 overflow-hidden mt-1">
                            <div
                              className={`h-full rounded-full ${isOver ? 'bg-rose-500' : 'bg-indigo-500'}`}
                              style={{ width: `${barPct}%` }}
                            />
                          </div>
                        </>
                      ) : matchedBucket && matchedBucketStatus ? (
                        <>
                          <div className="flex justify-between text-[10px] font-mono-num">
                            <span className="text-slate-400 truncate pr-1">{matchedBucket.label}</span>
                            <span
                              className={`font-bold shrink-0 ${
                                isOver
                                  ? 'text-rose-400'
                                  : matchedBucketStatus.remaining === 0
                                  ? 'text-slate-400'
                                  : 'text-emerald-400'
                              }`}
                            >
                              {isOver
                                ? `${formatINR(matchedBucketStatus.remaining, true)} over`
                                : `${formatINR(matchedBucketStatus.remaining, true)} left`}
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-white/8 overflow-hidden mt-1">
                            <div
                              className={`h-full rounded-full ${
                                isOver
                                  ? 'bg-rose-500'
                                  : matchedBucketStatus.remaining === 0
                                  ? 'bg-slate-400/40'
                                  : 'bg-emerald-500'
                              }`}
                              style={{ width: `${Math.max(0, barPct)}%` }}
                            />
                          </div>
                        </>
                      ) : (
                        <span className="text-[10.5px] text-slate-500">{bill.account}</span>
                      )}
                    </div>

                    {/* Col 4: Cycle Amount (Desktop) */}
                    <div className="hidden md:block text-right font-mono-num">
                      <strong className="text-[12.5px] font-bold text-white block">
                        {formatINR(bill.payableNow)}
                      </strong>
                      {bill.frequency !== 'monthly' && (
                        <span className="text-[9.5px] text-slate-400 block">
                          {formatINR(bill.monthlyEquivalent, true)}/mo
                        </span>
                      )}
                    </div>

                    {/* Col 5: Action (Desktop) */}
                    <div className="hidden md:block">{payButton}</div>

                    {/* Col 6: Expand / Edit Icon (Desktop) */}
                    <div className="hidden md:flex justify-center text-slate-400">
                      {isOpen ? <ChevronUp className="w-4 h-4" /> : <Edit3 className="w-3.5 h-3.5" />}
                    </div>
                  </div>

                  {/* Single Inline Edit Tray (Progressive Disclosure) */}
                  {isOpen && (
                    <div className="px-3.5 py-3 bg-orbit-card border-t border-dashed border-white/10 flex flex-wrap items-end justify-between gap-3">
                      <div className="flex flex-wrap items-end gap-2.5">
                        <div>
                          <label className="block text-[9.5px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                            Frequency
                          </label>
                          <select
                            value={bill.frequency}
                            onChange={(e) =>
                              upsertBillConfig({
                                ...billConfigPayload,
                                frequency: e.target.value as BillFrequency,
                              })
                            }
                            className="h-8 px-2 rounded-lg bg-orbit-bg border border-white/10 text-xs font-semibold text-white focus:outline-none focus:border-emerald-500"
                          >
                            {(Object.keys(FREQUENCY_META) as BillFrequency[]).map((f) => (
                              <option key={f} value={f} className="bg-orbit-card">
                                {FREQUENCY_META[f].label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[9.5px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                            Amount ({getCurrencySymbol()})
                          </label>
                          <input
                            key={`${bill.id}-${bill.amount}`}
                            type="number"
                            step="10"
                            defaultValue={bill.amount}
                            onBlur={(e) => {
                              const next = parseFloat(e.target.value);
                              if (!Number.isNaN(next) && next >= 0 && next !== bill.amount) {
                                upsertBillConfig({ ...billConfigPayload, amount: next });
                              }
                            }}
                            className="h-8 w-24 px-2 rounded-lg bg-orbit-bg border border-white/10 text-xs font-mono-num text-right text-white focus:outline-none focus:border-emerald-500"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => openFullEdit(bill)}
                          className="h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/8 text-[11px] font-semibold text-slate-200 transition cursor-pointer"
                        >
                          <SlidersHorizontal className="w-3 h-3 text-indigo-400" />
                          Edit Mode / Splits
                        </button>

                        {isInstallmentPlan && (
                          <>
                            {!bill.cyclePostedToSplits && onPostBillCycleToSplits ? (
                              <button
                                type="button"
                                onClick={() => onPostBillCycleToSplits(billConfigPayload, activeMonth)}
                                className="h-8 px-2.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 text-[11px] font-semibold cursor-pointer"
                              >
                                Post {formatINR(myShareVal, true)} to Splits
                              </button>
                            ) : (
                              <span className="h-8 inline-flex items-center gap-1 px-2.5 rounded-lg bg-emerald-500/15 text-emerald-400 text-[10.5px] font-bold">
                                <Check className="w-3 h-3 shrink-0" /> Synced w/ Splits
                              </span>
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
                                className="h-8 inline-flex items-center gap-1 px-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/8 text-[11px] font-semibold text-slate-300 cursor-pointer"
                              >
                                <RotateCcw className="w-3 h-3" /> New Cycle
                              </button>
                            )}
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {bill.isCustom && (
                          <button
                            type="button"
                            onClick={() => {
                              onSaveRecurringBills(recurringBillConfigs.filter((c) => c.id !== bill.id));
                              setExpandedId(null);
                            }}
                            className="h-8 inline-flex items-center gap-1 px-2.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-[11px] font-bold text-rose-400 transition cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" /> Remove
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setExpandedId(null)}
                          className="h-8 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold transition cursor-pointer"
                        >
                          Done
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
