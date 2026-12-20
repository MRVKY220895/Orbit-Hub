import { formatDisplayTime } from './csvCodec';
import { computeLoanAnalytics } from './loanEngine';
import { getMonthKey } from './store';
import type { LiabilityItem, Transaction } from './types';

function addOneMonthIso(isoDate?: string): string {
  const base = isoDate && /^\d{4}-\d{2}-\d{2}$/.test(isoDate)
    ? new Date(`${isoDate}T00:00:00`)
    : new Date();
  const safe = Number.isNaN(base.getTime()) ? new Date() : base;
  const origDay = safe.getDate();
  const next = new Date(safe.getFullYear(), safe.getMonth() + 1, 1);
  const maxDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
  next.setDate(Math.min(origDay, maxDay));
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(
    next.getDate()
  ).padStart(2, '0')}`;
}

/**
 * Pure helper to build a Loan EMI expense transaction (works on Bank accounts AND Credit Cards)
 * and advance the linked LiabilityItem's paid installments, principal/interest split,
 * outstanding principal, next due date, and lastPaidMonths map.
 */
export function buildEmiPaymentAndUpdateLoan(params: {
  loan: LiabilityItem;
  account: string;
  amount?: number;
  dateStr?: string;
  notes?: string;
}): { txn: Transaction; updatedLoan: LiabilityItem; monthKey: string } {
  const { loan, account } = params;
  const analytics = computeLoanAnalytics(loan);
  const emiAmount = Math.round(Math.max(0, params.amount ?? analytics.effectiveEmi) * 100) / 100;

  const now = new Date();
  const payDate =
    params.dateStr && /^\d{4}-\d{2}-\d{2}$/.test(params.dateStr)
      ? new Date(`${params.dateStr}T${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:00`)
      : now;
  const safeDate = Number.isNaN(payDate.getTime()) ? now : payDate;
  const monthKey = getMonthKey(safeDate.toISOString());

  const nextInstallmentNo = (loan.installmentsPaid || 0) + 1;
  const txn: Transaction = {
    id: `txn_emi_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: safeDate.toISOString(),
    displayTime: formatDisplayTime(safeDate),
    type: 'expense',
    amount: emiAmount,
    category: 'Loan',
    subCategory: loan.name,
    account,
    notes: params.notes?.trim() || `EMI #${nextInstallmentNo} — ${loan.name}`,
    updatedAt: now.toISOString(),
  };

  const updatedLoan = applyEmiTransactionToLoan(loan, txn);
  return { txn, updatedLoan, monthKey };
}

/**
 * Advances a single LiabilityItem using an EMI expense transaction.
 * Idempotent per `monthKey` via `loan.lastPaidMonths` so a month is never double-counted.
 */
export function applyEmiTransactionToLoan(loan: LiabilityItem, txn: Transaction): LiabilityItem {
  const monthKey = getMonthKey(txn.timestamp);
  if (loan.lastPaidMonths?.[monthKey]) return loan;

  const analytics = computeLoanAnalytics(loan);
  const r = (loan.interestRate || 0) / 1200;
  const currentBal = Math.max(0, loan.outstandingPrincipal || analytics.statementPrincipal || 0);
  const interestPart = Math.round(currentBal * r * 100) / 100;
  const principalPart = Math.min(
    currentBal,
    Math.max(0, Math.round((txn.amount - interestPart) * 100) / 100)
  );
  const nextOutstanding = Math.max(0, Math.round((currentBal - principalPart) * 100) / 100);
  const nextPaid = (loan.installmentsPaid || 0) + 1;
  const nextRemaining =
    loan.installmentsRemaining !== undefined
      ? Math.max(0, loan.installmentsRemaining - 1)
      : loan.totalTenureMonths
      ? Math.max(0, loan.totalTenureMonths - nextPaid)
      : undefined;

  return {
    ...loan,
    paymentAccount: loan.paymentAccount || txn.account,
    installmentsPaid: nextPaid,
    installmentsRemaining: nextRemaining,
    principalPaid: Math.round(((loan.principalPaid || 0) + principalPart) * 100) / 100,
    interestPaid: Math.round(((loan.interestPaid || 0) + interestPart) * 100) / 100,
    outstandingPrincipal: nextOutstanding,
    nextDueDate: addOneMonthIso(loan.nextDueDate || txn.timestamp.slice(0, 10)),
    lastPaidMonths: {
      ...(loan.lastPaidMonths || {}),
      [monthKey]: txn.id,
    },
  };
}

/**
 * Matches a manually logged Loan expense transaction back to a linked LiabilityItem
 * so the Liabilities & Loans Tracker stays automatically synced even from New Entry!
 */
export function syncManualTransactionToLoans(
  liabilities: LiabilityItem[],
  txn: Transaction
): { liabilities: LiabilityItem[]; syncedLoanName?: string } {
  if (!liabilities.length || txn.deletedAt || txn.type !== 'expense') {
    return { liabilities };
  }
  const catLower = (txn.category || '').trim().toLowerCase();
  const subLower = (txn.subCategory || '').trim().toLowerCase();
  const notesLower = (txn.notes || '').trim().toLowerCase();
  const isLoanCat = catLower.includes('loan') || catLower.includes('emi');
  if (!isLoanCat) return { liabilities };

  const monthKey = getMonthKey(txn.timestamp);
  const matched = liabilities.find((l) => {
    if (l.lastPaidMonths?.[monthKey]) return false;
    const nameLower = l.name.trim().toLowerCase();
    const accountMatches = !l.paymentAccount || l.paymentAccount === txn.account;
    if (!accountMatches) return false;
    if (subLower && (subLower === nameLower || nameLower.includes(subLower) || subLower.includes(nameLower))) {
      return true;
    }
    return nameLower.length >= 3 && notesLower.includes(nameLower);
  });

  if (!matched) return { liabilities };
  const updated = applyEmiTransactionToLoan(matched, txn);
  return {
    liabilities: liabilities.map((l) => (l.id === matched.id ? updated : l)),
    syncedLoanName: matched.name,
  };
}
