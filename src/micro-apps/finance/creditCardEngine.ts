import { formatDisplayTime } from './csvCodec';
import type { ComputedAccount } from './store';
import type { AccountMeta, Transaction } from './types';

export type CreditHealth = 'healthy' | 'moderate' | 'high';

export interface CreditCardStats {
  limit: number;
  used: number; // Positive outstanding due (>= 0). Spending drives balance negative; used = max(0, -balance)
  surplus: number; // Overpayment / refund credit above ₹0
  available: number; // Remaining spendable limit = max(0, limit + balance)
  utilizationPct: number; // 0..999
  isOverLimit: boolean;
  health: CreditHealth;
  nextStatementDate?: string; // YYYY-MM-DD
  nextDueDate?: string; // YYYY-MM-DD
  daysUntilDue?: number;
}

export interface CreditCardSummary {
  cards: ComputedAccount[];
  totalLimit: number;
  totalUsed: number;
  totalAvailable: number;
  totalSurplus: number;
  overallUtilizationPct: number;
  overLimitCount: number;
}

export function isCreditCardAccount(acc: Pick<AccountMeta, 'group' | 'name'>): boolean {
  return acc.group === 'credit_card';
}

function clampDay(year: number, monthIdx0: number, day: number): Date {
  const maxDay = new Date(year, monthIdx0 + 1, 0).getDate();
  return new Date(year, monthIdx0, Math.min(Math.max(1, Math.round(day)), maxDay));
}

function isoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function nextOccurrenceDate(dayOfMonth: number, now = new Date()): { dateIso: string; daysLeft: number } {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let candidate = clampDay(today.getFullYear(), today.getMonth(), dayOfMonth);
  if (candidate.getTime() < today.getTime()) {
    candidate = clampDay(today.getFullYear(), today.getMonth() + 1, dayOfMonth);
  }
  const daysLeft = Math.round((candidate.getTime() - today.getTime()) / 86_400_000);
  return { dateIso: isoDate(candidate), daysLeft };
}

/**
 * Double-entry credit card accounting:
 * - Card starts at ₹0 (or negative openingBalance for prior unbilled due)
 * - Swiping the card logs an `expense`, pushing balance into minus (e.g. -₹5,000)
 * - Paying the bill from Bank logs a `transfer` (Bank -> Card), pulling balance back to ₹0
 *   with ZERO double-counting of expenses
 * - Refunds/cashback log `income` on the card, reducing due (or creating positive surplus)
 */
export function computeCreditCardStats(
  acc: Pick<AccountMeta, 'creditLimit' | 'statementDay' | 'dueDay'> & { balance: number },
  now = new Date()
): CreditCardStats {
  const limit = Math.max(0, Number(acc.creditLimit) || 0);
  const bal = Math.round((Number(acc.balance) || 0) * 100) / 100;
  const used = Math.max(0, Math.round(-bal * 100) / 100);
  const surplus = Math.max(0, Math.round(bal * 100) / 100);
  const available = limit > 0 ? Math.max(0, Math.round((limit + bal) * 100) / 100) : 0;
  const utilizationPct = limit > 0 ? Math.round((used / limit) * 100) : 0;
  const isOverLimit = limit > 0 && used > limit;
  const health: CreditHealth =
    utilizationPct <= 30 ? 'healthy' : utilizationPct <= 70 ? 'moderate' : 'high';

  const stmtInfo =
    acc.statementDay && acc.statementDay >= 1 && acc.statementDay <= 31
      ? nextOccurrenceDate(acc.statementDay, now)
      : null;
  const dueInfo =
    acc.dueDay && acc.dueDay >= 1 && acc.dueDay <= 31
      ? nextOccurrenceDate(acc.dueDay, now)
      : null;

  return {
    limit,
    used,
    surplus,
    available,
    utilizationPct,
    isOverLimit,
    health,
    nextStatementDate: stmtInfo?.dateIso,
    nextDueDate: dueInfo?.dateIso,
    daysUntilDue: dueInfo?.daysLeft,
  };
}

export function summarizeCreditCards(accounts: ComputedAccount[]): CreditCardSummary {
  const cards = accounts.filter(isCreditCardAccount);
  let totalLimit = 0;
  let totalUsed = 0;
  let totalAvailable = 0;
  let totalSurplus = 0;
  let overLimitCount = 0;

  for (const c of cards) {
    const st = computeCreditCardStats(c);
    totalLimit += st.limit;
    totalUsed += st.used;
    totalAvailable += st.available;
    totalSurplus += st.surplus;
    if (st.isOverLimit) overLimitCount++;
  }

  return {
    cards,
    totalLimit: Math.round(totalLimit * 100) / 100,
    totalUsed: Math.round(totalUsed * 100) / 100,
    totalAvailable: Math.round(totalAvailable * 100) / 100,
    totalSurplus: Math.round(totalSurplus * 100) / 100,
    overallUtilizationPct: totalLimit > 0 ? Math.round((totalUsed / totalLimit) * 100) : 0,
    overLimitCount,
  };
}

/**
 * Builds a clean double-entry transfer that pays down a credit card bill from a bank/wallet account.
 * Never double-counts expenses!
 */
export function buildCardBillPaymentTxn(params: {
  fromAccount: string;
  cardAccount: string;
  amount: number;
  dateStr?: string;
  notes?: string;
}): Transaction {
  const cleanAmt = Math.round(Math.max(0, params.amount) * 100) / 100;
  const now = new Date();
  const when =
    params.dateStr && /^\d{4}-\d{2}-\d{2}$/.test(params.dateStr)
      ? new Date(`${params.dateStr}T${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:00`)
      : now;
  const safeWhen = Number.isNaN(when.getTime()) ? now : when;
  const nowIso = now.toISOString();

  return {
    id: `txn_ccpay_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: safeWhen.toISOString(),
    displayTime: formatDisplayTime(safeWhen),
    type: 'transfer',
    amount: cleanAmt,
    category: 'Credit Card Bill',
    account: params.fromAccount,
    toAccount: params.cardAccount,
    notes: params.notes?.trim() || `${params.cardAccount} bill payment`,
    updatedAt: nowIso,
  };
}
