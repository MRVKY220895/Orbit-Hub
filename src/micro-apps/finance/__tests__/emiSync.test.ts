import { describe, expect, it } from 'vitest';
import { buildEmiPaymentAndUpdateLoan, syncManualTransactionToLoans } from '../emiSync';
import { computeAccountBalances, createEmptyFinanceDB } from '../store';
import type { AccountMeta, LiabilityItem, Transaction } from '../types';

const sampleLoan = (overrides: Partial<LiabilityItem> = {}): LiabilityItem => ({
  id: 'loan_1',
  name: 'Personal Loan (Kotak)',
  lender: 'Kotak',
  originalAmount: 500000,
  outstandingPrincipal: 300000,
  monthlyEmi: 12000,
  interestRate: 12,
  totalTenureMonths: 60,
  installmentsPaid: 20,
  installmentsRemaining: 40,
  nextDueDate: '2026-12-15',
  paymentAccount: 'HDFC Bank',
  owner: 'Vignesh',
  ...overrides,
});

describe('emiSync', () => {
  it('logs EMI on a Bank Account and updates principal, interest, installments & next due date', () => {
    const loan = sampleLoan();
    const { txn, updatedLoan, monthKey } = buildEmiPaymentAndUpdateLoan({
      loan,
      account: 'HDFC Bank',
      dateStr: '2026-12-15',
    });

    expect(txn.type).toBe('expense');
    expect(txn.category).toBe('Loan');
    expect(txn.subCategory).toBe('Personal Loan (Kotak)');
    expect(txn.amount).toBe(12000);
    expect(monthKey).toBe('2026-12');

    // 1% monthly interest on 3,00,000 = 3,000 interest, 9,000 principal
    expect(updatedLoan.interestPaid).toBe(3000);
    expect(updatedLoan.principalPaid).toBe(9000);
    expect(updatedLoan.outstandingPrincipal).toBe(291000);
    expect(updatedLoan.installmentsPaid).toBe(21);
    expect(updatedLoan.installmentsRemaining).toBe(39);
    expect(updatedLoan.nextDueDate).toBe('2027-01-15');
    expect(updatedLoan.lastPaidMonths?.['2026-12']).toBe(txn.id);
  });

  it('logs EMI on a Credit Card (drives card balance negative) and stays idempotent per month', () => {
    const card: AccountMeta = {
      name: 'HDFC PIXEL CARD',
      group: 'credit_card',
      color: '#06B6D4',
      openingBalance: 0,
      creditLimit: 100000,
      updatedAt: '2026-12-01T00:00:00.000Z',
    };
    const loan = sampleLoan({ name: 'Phone No-Cost EMI', paymentAccount: 'HDFC PIXEL CARD', interestRate: 0, outstandingPrincipal: 24000, monthlyEmi: 4000, totalTenureMonths: 6, installmentsPaid: 0, installmentsRemaining: 6 });

    const { txn, updatedLoan } = buildEmiPaymentAndUpdateLoan({
      loan,
      account: 'HDFC PIXEL CARD',
      dateStr: '2026-12-20',
    });
    const computed = computeAccountBalances({
      ...createEmptyFinanceDB('Test'),
      accounts: [card],
      transactions: [txn],
    });
    expect(computed[0].balance).toBe(-4000);
    expect(updatedLoan.outstandingPrincipal).toBe(20000);

    // Re-syncing the same month does NOT double-deduct!
    const dup = syncManualTransactionToLoans([updatedLoan], {
      ...txn,
      id: 'txn_dup_dec',
    });
    expect(dup.syncedLoanName).toBeUndefined();
    expect(dup.liabilities[0].outstandingPrincipal).toBe(20000);
  });

  it('auto-syncs a manually entered Loan expense to the matching linked liability', () => {
    const loan = sampleLoan();
    const manualTxn: Transaction = {
      id: 'txn_manual_emi',
      timestamp: '2026-12-16T10:00:00.000Z',
      displayTime: 'Dec 16, 2026 10:00 AM',
      type: 'expense',
      amount: 12000,
      category: 'Loan',
      subCategory: 'Personal Loan (Kotak)',
      account: 'HDFC Bank',
      notes: 'Auto debit',
      updatedAt: '2026-12-16T10:00:00.000Z',
    };
    const res = syncManualTransactionToLoans([loan], manualTxn);
    expect(res.syncedLoanName).toBe('Personal Loan (Kotak)');
    expect(res.liabilities[0].outstandingPrincipal).toBe(291000);
    expect(res.liabilities[0].installmentsPaid).toBe(21);
  });
});
