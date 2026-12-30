import React, { useRef, useState } from 'react';
import { getCurrencySymbol } from '../../../core/currency';
import { orbitConfirm } from '../../../shell/ConfirmDialog';
import {
  Landmark,
  Upload,
  Plus,
  Trash2,
  X,
  ChevronDown,
  ChevronUp,
  Calculator,
  Calendar,
  Check,
  CheckCircle2,
  FileText,
  Sparkles,
} from 'lucide-react';
import { formatINR, getMonthKey, type ComputedAccount } from '../store';
import {
  autoCalculateLoanStanding,
  computeLoanAnalytics,
  extractTextFromPDF,
  parseLoanStatementText,
} from '../loanEngine';
import type { LiabilityItem } from '../types';

interface LoansSectionProps {
  liabilities: LiabilityItem[];
  accounts?: ComputedAccount[];
  onSaveLiabilities: (next: LiabilityItem[]) => void;
  onPayEmi?: (loanId: string, account: string, amount: number) => void;
}

const EMPTY_DRAFT: Omit<LiabilityItem, 'id'> = {
  name: '',
  lender: '',
  accountNo: '',
  originalAmount: 0,
  principalPaid: 0,
  interestPaid: 0,
  outstandingPrincipal: 0,
  monthlyEmi: 0,
  interestRate: 11,
  totalTenureMonths: 60,
  installmentsPaid: 0,
  installmentsRemaining: 60,
  startDate: '',
  nextDueDate: '',
  maturityDate: '',
  statementAsOfDate: '',
  bouncedCount: 0,
  paymentAccount: '',
  owner: 'Joint',
};

export const LoansSection: React.FC<LoansSectionProps> = ({
  liabilities,
  accounts = [],
  onSaveLiabilities,
  onPayEmi,
}) => {
  const activeMonthKey = getMonthKey(new Date().toISOString());
  const fileRef = useRef<HTMLInputElement>(null);
  const [parsing, setParsing] = useState(false);
  const [parseNotice, setParseNotice] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Omit<LiabilityItem, 'id'>>(EMPTY_DRAFT);
  const [autoCalcEnabled, setAutoCalcEnabled] = useState(true);

  // Per-loan collapsed schedule & prepayment simulator inputs (schedules shown by default!)
  const [collapsedSchedules, setCollapsedSchedules] = useState<Record<string, boolean>>({});
  const [prepayInputs, setPrepayInputs] = useState<Record<string, { lump: string; extra: string }>>({});

  const applyAutoCalc = (
    next: Omit<LiabilityItem, 'id'>,
    forceCalc = false
  ): Omit<LiabilityItem, 'id'> => {
    if (!autoCalcEnabled && !forceCalc) return next;
    if ((next.originalAmount || 0) <= 0) return next;
    const calc = autoCalculateLoanStanding({
      originalAmount: next.originalAmount,
      interestRate: next.interestRate,
      totalTenureMonths: next.totalTenureMonths,
      installmentsPaid: next.installmentsPaid,
      monthlyEmi: next.monthlyEmi,
    });
    return {
      ...next,
      monthlyEmi: next.monthlyEmi > 0 ? next.monthlyEmi : calc.monthlyEmi,
      outstandingPrincipal: calc.outstandingPrincipal,
      principalPaid: calc.principalPaid,
      interestPaid: calc.interestPaid,
      installmentsRemaining: calc.installmentsRemaining,
    };
  };

  const updateDraftAndCalc = (patch: Partial<Omit<LiabilityItem, 'id'>>) => {
    setDraft((prev) => applyAutoCalc({ ...prev, ...patch }));
  };

  const handleUploadPDF = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParsing(true);
    setParseNotice(null);
    try {
      const text = await extractTextFromPDF(file);
      const parsed = parseLoanStatementText(text);

      // Check if an existing loan matches this accountNo so we update it in-place
      const matched = parsed.accountNo
        ? liabilities.find((l) => l.accountNo && l.accountNo === parsed.accountNo)
        : undefined;

      setEditingId(matched?.id || null);
      setAutoCalcEnabled(false); // Preserve exact bank-reported PDF values until user clicks Auto-calc
      setDraft({
        ...EMPTY_DRAFT,
        ...(matched || {}),
        ...parsed,
        owner: matched?.owner || 'Joint',
      });
      setShowForm(true);
      setParseNotice(
        matched
          ? `Extracted updated statement for existing Loan #${parsed.accountNo}. Review and click Save.`
          : `Extracted loan details from "${file.name}". Review any fields below and click Save.`
      );
    } catch (err) {
      setParseNotice(
        err instanceof Error ? `PDF parse error: ${err.message}` : 'Could not read PDF statement.'
      );
    } finally {
      setParsing(false);
      e.target.value = '';
    }
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.name.trim()) return;
    const computed = computeLoanAnalytics({ ...draft, id: editingId || 'tmp' });
    const normalized: Omit<LiabilityItem, 'id'> = {
      ...draft,
      monthlyEmi: draft.monthlyEmi > 0 ? draft.monthlyEmi : computed.effectiveEmi,
      outstandingPrincipal:
        draft.outstandingPrincipal > 0 ? draft.outstandingPrincipal : computed.statementPrincipal,
    };
    if (editingId) {
      onSaveLiabilities(
        liabilities.map((l) => (l.id === editingId ? { ...normalized, id: editingId } : l))
      );
    } else {
      onSaveLiabilities([
        ...liabilities,
        { ...normalized, id: `liab_${Date.now().toString(36)}` },
      ]);
    }
    setShowForm(false);
    setEditingId(null);
    setDraft(EMPTY_DRAFT);
    setParseNotice(null);
  };

  return (
    <div className="rounded-2xl bg-orbit-card border border-white/8 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Landmark className="w-4 h-4 text-rose-400" />
            Liabilities & Loans Tracker
          </h3>
          <p className="text-xs text-slate-400">
            Upload any Bank Loan Statement PDF (Kotak, HDFC, Axis, SBI, ICICI…) to auto-track closed principal, pending balance, closing date & prepayment savings
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={handleUploadPDF}
          />
          <button
            type="button"
            disabled={parsing}
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 disabled:opacity-50 text-xs font-semibold text-white transition"
          >
            <Upload className="w-3.5 h-3.5" />
            {parsing ? 'Reading PDF...' : 'Upload Loan PDF'}
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setAutoCalcEnabled(true);
              setDraft(EMPTY_DRAFT);
              setParseNotice(null);
              setShowForm((v) => !v);
            }}
            className="flex items-center gap-1 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 transition"
          >
            <Plus className="w-3.5 h-3.5" /> Add Manually
          </button>
        </div>
      </div>

      {parseNotice && (
        <div className="orbit-stage-next rounded-xl bg-indigo-500/10 border border-indigo-500/30 px-3.5 py-2.5 text-xs text-indigo-300 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <FileText className="w-4 h-4 shrink-0" />
            {parseNotice}
          </span>
          <button type="button" onClick={() => setParseNotice(null)} className="text-slate-400 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Review / Add / Edit Loan Form */}
      {showForm && (
        <form
          onSubmit={handleSaveForm}
          className="orbit-stage-next rounded-2xl bg-orbit-bg border border-indigo-500/35 p-4 space-y-3.5"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white">
              {editingId ? 'Update Loan Details' : 'New Loan / Imported Statement'}
            </span>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="p-1 text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Loan Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Personal Loan (Kotak)"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="w-full px-2.5 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Lender / Bank</label>
              <input
                type="text"
                placeholder="Kotak Mahindra Bank"
                value={draft.lender || ''}
                onChange={(e) => setDraft({ ...draft, lender: e.target.value })}
                className="w-full px-2.5 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Loan Account No.</label>
              <input
                type="text"
                placeholder="86315012"
                value={draft.accountNo || ''}
                onChange={(e) => setDraft({ ...draft, accountNo: e.target.value })}
                className="w-full px-2.5 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">{`Original Loan ${getCurrencySymbol()}`}</label>
              <input
                type="number"
                step="0.01"
                placeholder="e.g. 1412886"
                value={draft.originalAmount || ''}
                onChange={(e) => updateDraftAndCalc({ originalAmount: parseFloat(e.target.value) || 0 })}
                className="w-full px-2.5 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[10px] text-slate-400" title="Balance printed on your bank loan statement (before any elapsed EMIs since statement date)">{`Statement Baseline ${getCurrencySymbol()} *`}</label>
                <button
                  type="button"
                  onClick={() => {
                    setAutoCalcEnabled(true);
                    setDraft((prev) => applyAutoCalc(prev, true));
                  }}
                  title="Auto-calculate Pending Principal from Original Loan, Rate, EMI & Paid EMIs"
                  className={`text-[9px] font-semibold px-1.5 py-0.5 rounded inline-flex items-center gap-1 transition ${
                    autoCalcEnabled
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-indigo-500/20 text-indigo-300 hover:bg-indigo-500/30'
                  }`}
                >
                  {autoCalcEnabled ? (
                    <>
                      <Check className="w-2.5 h-2.5 shrink-0" /> Auto
                    </>
                  ) : (
                    'Auto-calc'
                  )}
                </button>
              </div>
              <input
                type="number"
                step="0.01"
                required
                placeholder="Auto-calculated"
                value={draft.outstandingPrincipal || ''}
                onChange={(e) => {
                  const val = parseFloat(e.target.value) || 0;
                  setAutoCalcEnabled(false);
                  setDraft((prev) => ({
                    ...prev,
                    outstandingPrincipal: val,
                    principalPaid:
                      (prev.originalAmount || 0) > 0
                        ? Math.max(0, Math.round(((prev.originalAmount || 0) - val) * 100) / 100)
                        : prev.principalPaid,
                  }));
                }}
                className="w-full px-2.5 py-2 rounded-xl bg-orbit-card border border-rose-500/30 text-xs font-mono-num text-rose-300 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">{`Closed Principal ${getCurrencySymbol()}`}</label>
              <input
                type="number"
                step="0.01"
                placeholder="Auto-calculated"
                value={draft.principalPaid || ''}
                onChange={(e) => {
                  const val = parseFloat(e.target.value) || 0;
                  setAutoCalcEnabled(false);
                  setDraft((prev) => ({
                    ...prev,
                    principalPaid: val,
                    outstandingPrincipal:
                      (prev.originalAmount || 0) > 0
                        ? Math.max(0, Math.round(((prev.originalAmount || 0) - val) * 100) / 100)
                        : prev.outstandingPrincipal,
                  }));
                }}
                className="w-full px-2.5 py-2 rounded-xl bg-orbit-card border border-emerald-500/30 text-xs font-mono-num text-emerald-300 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">{`Interest Paid So Far ${getCurrencySymbol()}`}</label>
              <input
                type="number"
                step="0.01"
                placeholder="Auto-calculated"
                value={draft.interestPaid || ''}
                onChange={(e) => setDraft({ ...draft, interestPaid: parseFloat(e.target.value) || 0 })}
                className="w-full px-2.5 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">{`Monthly EMI ${getCurrencySymbol()}`}</label>
              <input
                type="number"
                step="0.01"
                placeholder="Auto from tenure"
                value={draft.monthlyEmi || ''}
                onChange={(e) => updateDraftAndCalc({ monthlyEmi: parseFloat(e.target.value) || 0 })}
                className="w-full px-2.5 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Interest Rate %</label>
              <input
                type="number"
                step="0.01"
                value={draft.interestRate}
                onChange={(e) => updateDraftAndCalc({ interestRate: parseFloat(e.target.value) || 0 })}
                className="w-full px-2.5 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">EMIs Paid / Total</label>
              <div className="flex gap-1">
                <input
                  type="number"
                  placeholder="Paid"
                  value={draft.installmentsPaid || ''}
                  onChange={(e) => {
                    const paid = parseInt(e.target.value, 10) || 0;
                    updateDraftAndCalc({
                      installmentsPaid: paid,
                      installmentsRemaining: Math.max(0, (draft.totalTenureMonths || 0) - paid),
                    });
                  }}
                  className="w-1/2 px-2 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                />
                <input
                  type="number"
                  placeholder="Total"
                  value={draft.totalTenureMonths || ''}
                  onChange={(e) => {
                    const total = parseInt(e.target.value, 10) || 0;
                    updateDraftAndCalc({
                      totalTenureMonths: total,
                      installmentsRemaining: Math.max(0, total - (draft.installmentsPaid || 0)),
                    });
                  }}
                  className="w-1/2 px-2 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Next EMI Due Date</label>
              <input
                type="date"
                value={draft.nextDueDate || ''}
                onChange={(e) => setDraft({ ...draft, nextDueDate: e.target.value })}
                className="w-full px-2 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Maturity / Closing Date</label>
              <input
                type="date"
                value={draft.maturityDate || ''}
                onChange={(e) => setDraft({ ...draft, maturityDate: e.target.value })}
                className="w-full px-2 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
              />
            </div>
          </div>

          {accounts.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[10px] text-cyan-300 mb-1 font-semibold">
                  EMI Debit Account / Credit Card
                </label>
                <select
                  aria-label="EMI debit account or credit card"
                  value={draft.paymentAccount || ''}
                  onChange={(e) => setDraft({ ...draft, paymentAccount: e.target.value || undefined })}
                  className="w-full px-2.5 py-2 rounded-xl bg-orbit-card border border-cyan-500/30 text-xs text-white focus:border-cyan-400 focus:outline-none"
                >
                  <option value="" className="bg-orbit-card text-slate-400">
                    Unlinked (choose when paying)
                  </option>
                  {accounts.map((a) => (
                    <option key={a.name} value={a.name} className="bg-orbit-card text-white">
                      {a.name} ({a.group === 'credit_card' ? 'Credit Card' : a.group})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-end pb-1 text-[10px] text-slate-400">
                Links this loan directly to that Bank Account or Credit Card — logging an EMI updates both balances &amp; this tracker automatically.
              </div>
            </div>
          )}

          {/* Live EMI Schedule Preview inside form */}
          {(() => {
            const preview = computeLoanAnalytics({ ...draft, id: 'preview' });
            if (preview.schedule.length === 0) return null;
            return (
              <div className="rounded-xl bg-orbit-card border border-white/8 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-emerald-400">
                    Live EMI Schedule Preview ({preview.schedule.length} EMIs · {formatINR(preview.effectiveEmi)}/mo)
                  </span>
                  <span className="font-mono-num text-slate-400">
                    Closes: <strong className="text-white">{preview.closingDateLabel}</strong> · Future Interest:{' '}
                    <strong className="text-amber-300">{formatINR(preview.futureInterestRemaining, true)}</strong>
                  </span>
                </div>
                <div className="overflow-x-auto max-h-36 overflow-y-auto rounded-lg border border-white/6">
                  <table className="w-full text-[11px] font-mono-num">
                    <thead className="sticky top-0 bg-orbit-bg">
                      <tr className="text-[10px] text-slate-500 border-b border-white/8">
                        <th className="text-left py-1.5 px-2.5">EMI #</th>
                        <th className="text-left py-1.5 px-2.5">Due Date</th>
                        <th className="text-right py-1.5 px-2.5">EMI</th>
                        <th className="text-right py-1.5 px-2.5">Principal</th>
                        <th className="text-right py-1.5 px-2.5">Interest</th>
                        <th className="text-right py-1.5 px-2.5">Closing Bal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {preview.schedule.slice(0, 12).map((row) => (
                        <tr key={row.installmentNo}>
                          <td className="py-1 px-2.5 text-slate-300">#{row.installmentNo}</td>
                          <td className="py-1 px-2.5 font-sans text-slate-300">{row.dueDate}</td>
                          <td className="py-1 px-2.5 text-right text-slate-200">{formatINR(row.emi)}</td>
                          <td className="py-1 px-2.5 text-right text-emerald-400">{formatINR(row.principal)}</td>
                          <td className="py-1 px-2.5 text-right text-amber-300">{formatINR(row.interest)}</td>
                          <td className="py-1 px-2.5 text-right text-white font-semibold">{formatINR(row.closingBalance)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {preview.schedule.length > 12 && (
                  <p className="text-[10px] text-slate-500">
                    Showing next 12 of {preview.schedule.length} EMIs — save the loan to view the complete schedule until {getCurrencySymbol()}0.
                  </p>
                )}
              </div>
            );
          })()}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-xl bg-white/5 text-xs text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition"
            >
              {editingId ? 'Save Updated Loan' : 'Save Loan'}
            </button>
          </div>
        </form>
      )}

      {/* Rich Loan Tracker Cards */}
      {liabilities.length === 0 ? (
        <div className="rounded-xl bg-orbit-bg/60 border border-dashed border-white/10 p-6 text-center space-y-1">
          <p className="text-xs font-medium text-slate-300">No loans or liabilities tracked yet.</p>
          <p className="text-[11px] text-slate-500">
            Click <strong>Upload Loan PDF</strong> to import any bank loan statement automatically, or add one manually.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {liabilities.map((loan) => {
            const pInput = prepayInputs[loan.id] || { lump: '', extra: '' };
            const analytics = computeLoanAnalytics(
              loan,
              parseFloat(pInput.lump) || 0,
              parseFloat(pInput.extra) || 0
            );
            const isExpanded = !collapsedSchedules[loan.id];
            const totalTenure = loan.totalTenureMonths || analytics.liveEmisPaid + analytics.liveEmisRemaining;

            const radius = 22;
            const circ = 2 * Math.PI * radius;
            const dashOffset = circ - (analytics.closedPct / 100) * circ;

            return (
              <div
                key={loan.id}
                className="rounded-2xl bg-orbit-bg border border-white/8 p-4 sm:p-5 space-y-4"
              >
                {/* Loan Header */}
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    {/* Closed % Donut Ring */}
                    <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
                      <svg className="w-14 h-14 -rotate-90" viewBox="0 0 52 52">
                        <circle cx="26" cy="26" r={radius} fill="none" stroke="rgba(244,63,94,0.2)" strokeWidth="5" />
                        <circle
                          cx="26"
                          cy="26"
                          r={radius}
                          fill="none"
                          stroke="#10B981"
                          strokeWidth="5"
                          strokeLinecap="round"
                          strokeDasharray={circ}
                          strokeDashoffset={dashOffset}
                        />
                      </svg>
                      <span className="absolute text-[11px] font-bold font-mono-num text-emerald-400">
                        {Math.round(analytics.closedPct)}%
                      </span>
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {loan.lender && (
                          <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300">
                            {loan.lender}
                          </span>
                        )}
                        {loan.accountNo && (
                          <span className="text-[10px] font-mono-num text-slate-400">
                            A/C #{loan.accountNo}
                          </span>
                        )}
                        <span className="text-[10px] font-mono-num text-slate-500">
                          · {loan.interestRate}% p.a. · EMI {formatINR(analytics.effectiveEmi)}
                        </span>
                        {loan.paymentAccount && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 font-semibold">
                            {accounts.find((a) => a.name === loan.paymentAccount)?.group === 'credit_card' ? 'Card EMI' : 'Auto-debit'}: {loan.paymentAccount}
                          </span>
                        )}
                      </div>
                      <h4 className="text-base font-bold text-white truncate mt-0.5">{loan.name}</h4>
                      {loan.statementAsOfDate && (
                        <p className="text-[10px] text-slate-500 font-mono-num mt-0.5">
                          Statement as of {loan.statementAsOfDate} · Live balance auto-projected to today
                          {loan.bouncedCount === 0 ? ' · 0 Bounced EMIs' : ''}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {onPayEmi && analytics.effectiveEmi > 0 && analytics.livePrincipal > 0 && (
                      loan.lastPaidMonths?.[activeMonthKey] ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-semibold text-emerald-300">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Paid ({activeMonthKey})
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            const targetAcc = loan.paymentAccount || accounts[0]?.name || '';
                            if (!targetAcc) return;
                            onPayEmi(loan.id, targetAcc, analytics.effectiveEmi);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold transition cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Pay EMI
                        </button>
                      )
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(loan.id);
                        setAutoCalcEnabled(false);
                        setDraft({ ...EMPTY_DRAFT, ...loan });
                        setShowForm(true);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-medium text-slate-300 transition"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (await orbitConfirm({ title: 'Delete Loan', message: `Delete loan "${loan.name}"?` })) {
                          onSaveLiabilities(liabilities.filter((x) => x.id !== loan.id));
                        }
                      }}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* 6 Precision Loan KPI Tiles */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  <div className="p-3 rounded-xl bg-orbit-card border border-white/6">
                    <span className="block text-[10px] text-slate-500">Original Loan</span>
                    <span className="text-sm font-bold font-mono-num text-white">
                      {formatINR(loan.originalAmount || analytics.statementPrincipal, true)}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-orbit-card border border-emerald-500/20">
                    <span className="block text-[10px] text-emerald-400">Closed Principal</span>
                    <span className="text-sm font-bold font-mono-num text-emerald-400">
                      {formatINR(analytics.livePrincipalClosed)}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-orbit-card border border-rose-500/25">
                    <span className="block text-[10px] text-rose-400">Live Pending Principal</span>
                    <span className="text-sm font-bold font-mono-num text-rose-400">
                      {formatINR(analytics.livePrincipal)}
                    </span>
                    {Math.abs(analytics.statementPrincipal - analytics.livePrincipal) >= 1 && (
                      <span className="block text-[10px] text-slate-500 font-mono-num mt-0.5">
                        Baseline: {formatINR(analytics.statementPrincipal, true)}
                      </span>
                    )}
                  </div>
                  <div className="p-3 rounded-xl bg-orbit-card border border-white/6">
                    <span className="block text-[10px] text-slate-500">EMIs Paid / Left</span>
                    <span className="text-sm font-bold font-mono-num text-white">
                      {analytics.liveEmisPaid}/{totalTenure}{' '}
                      <span className="text-xs text-amber-400">({analytics.liveEmisRemaining} left)</span>
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-orbit-card border border-white/6">
                    <span className="block text-[10px] text-slate-500">Future Interest</span>
                    <span className="text-sm font-bold font-mono-num text-amber-300">
                      {formatINR(analytics.futureInterestRemaining, true)}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-orbit-card border border-indigo-500/25">
                    <span className="block text-[10px] text-indigo-300 flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> Closing Date
                    </span>
                    <span className="text-sm font-bold font-mono-num text-white">
                      {analytics.closingDateLabel}
                    </span>
                  </div>
                </div>

                {/* Prepayment / Part-Payment Simulator */}
                <div className="rounded-xl bg-orbit-card border border-white/6 p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-xs font-semibold text-indigo-300 flex items-center gap-1.5">
                      <Calculator className="w-3.5 h-3.5" /> Prepayment Simulator:
                    </span>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      <span>{`Lump Sum ${getCurrencySymbol()}`}</span>
                      <input
                        type="number"
                        step="10000"
                        placeholder="e.g. 100000"
                        value={pInput.lump}
                        onChange={(e) =>
                          setPrepayInputs((prev) => ({
                            ...prev,
                            [loan.id]: { ...pInput, lump: e.target.value },
                          }))
                        }
                        className="w-24 px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 font-mono-num text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      <span>{`+Extra /mo ${getCurrencySymbol()}`}</span>
                      <input
                        type="number"
                        step="1000"
                        placeholder="e.g. 5000"
                        value={pInput.extra}
                        onChange={(e) =>
                          setPrepayInputs((prev) => ({
                            ...prev,
                            [loan.id]: { ...pInput, extra: e.target.value },
                          }))
                        }
                        className="w-22 px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 font-mono-num text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  {analytics.prepayInterestSaved > 0 || analytics.prepayMonthsSaved > 0 ? (
                    <div className="flex flex-wrap items-center gap-3 text-xs font-mono-num">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 font-semibold">
                        <Sparkles className="w-3 h-3" /> Save {formatINR(analytics.prepayInterestSaved)} interest
                      </span>
                      <span className="text-indigo-300 font-semibold">
                        {analytics.prepayMonthsSaved} mos faster → {analytics.prepayNewClosingLabel}
                      </span>
                    </div>
                  ) : (
                    <span className="text-[11px] text-slate-500">
                      Total remaining outflow: <strong className="font-mono-num text-slate-300">{formatINR(analytics.totalRemainingPayable)}</strong>
                    </span>
                  )}
                </div>

                {/* Expandable Month-by-Month Amortization Schedule */}
                {analytics.schedule.length > 0 && (
                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedSchedules((prev) => ({
                          ...prev,
                          [loan.id]: !prev[loan.id],
                        }))
                      }
                      className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:text-emerald-300 transition"
                    >
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      {(() => {
                        const elapsedCnt = analytics.schedule.filter((r) => r.isElapsedSinceStatement).length;
                        const remCnt = analytics.schedule.length - elapsedCnt;
                        const summary =
                          elapsedCnt > 0
                            ? `${analytics.schedule.length} EMIs (${elapsedCnt} elapsed · ${remCnt} left until ${getCurrencySymbol()}0)`
                            : `${analytics.schedule.length} EMIs until ${getCurrencySymbol()}0`;
                        return isExpanded
                          ? `EMI Amortization Schedule (${summary})`
                          : `Show EMI Amortization Schedule (${summary})`;
                      })()}
                    </button>

                    {isExpanded && (
                      <div className="mt-3 overflow-x-auto max-h-64 overflow-y-auto rounded-xl border border-white/8">
                        <table className="w-full text-xs font-mono-num">
                          <thead className="sticky top-0 bg-orbit-card">
                            <tr className="text-[10px] uppercase tracking-wider text-slate-500 border-b border-white/8">
                              <th className="text-left py-2 px-3">EMI #</th>
                              <th className="text-left py-2 px-3">Due Date</th>
                              <th className="text-right py-2 px-3">EMI</th>
                              <th className="text-right py-2 px-3">Principal</th>
                              <th className="text-right py-2 px-3">Interest</th>
                              <th className="text-right py-2 px-3">Closing Bal</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/5">
                            {analytics.schedule.map((row) => (
                              <tr
                                key={row.installmentNo}
                                className={row.isElapsedSinceStatement ? 'bg-emerald-500/[0.04] opacity-75' : ''}
                              >
                                <td className="py-1.5 px-3 text-slate-300 flex items-center gap-1">
                                  #{row.installmentNo}
                                  {row.isElapsedSinceStatement && (
                                    <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                                  )}
                                </td>
                                <td className="py-1.5 px-3 font-sans text-slate-300">{row.dueDate}</td>
                                <td className="py-1.5 px-3 text-right text-slate-200">{formatINR(row.emi)}</td>
                                <td className="py-1.5 px-3 text-right text-emerald-400">{formatINR(row.principal)}</td>
                                <td className="py-1.5 px-3 text-right text-amber-300">{formatINR(row.interest)}</td>
                                <td className="py-1.5 px-3 text-right font-semibold text-white">{formatINR(row.closingBalance)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
