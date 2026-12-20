import { describe, expect, it } from 'vitest';
import {
  buildCardBillPaymentTxn,
  computeCreditCardStats,
  isCreditCardAccount,
  summarizeCreditCards,
} from '../creditCardEngine';
import { computeAccountBalances, createEmptyFinanceDB, inferAccountGroup } from '../store';
import type { AccountMeta, Transaction } from '../types';

function makeCard(overrides: Partial<AccountMeta> = {}): AccountMeta {
  return {
    name: 'HDFC Regalia',
    group: 'credit_card',
    color: '#06B6D4',
    openingBalance: 0,
    creditLimit: 100000,
    statementDay: 15,
    dueDay: 5,
    last4: '4821',
    network: 'Visa',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeBank(overrides: Partial<AccountMeta> = {}): AccountMeta {
  return {
    name: 'HDFC Bank',
    group: 'bank',
    color: '#10B981',
    openingBalance: 50000,
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('creditCardEngine', () => {
  it('identifies credit card accounts and infers card names safely', () => {
    expect(isCreditCardAccount({ name: 'My Card', group: 'credit_card' })).toBe(true);
    expect(isCreditCardAccount({ name: 'HDFC Bank', group: 'bank' })).toBe(false);
    expect(inferAccountGroup('ICICI Coral Credit Card')).toBe('credit_card');
    expect(inferAccountGroup('Axis RuPay CC')).toBe('credit_card');
    expect(inferAccountGroup('HDFC Debit Bank')).toBe('bank');
  });

  it('tracks spending as negative balance and nullifies to ₹0 on bill payment transfer without double-counting expenses', () => {
    const accountsMeta: AccountMeta[] = [makeBank(), makeCard()];
    const spendTxn: Transaction = {
      id: 't_spend_1',
      timestamp: '2026-12-10T10:00:00.000Z',
      displayTime: '10 Dec 2026, 10:00 am',
      type: 'expense',
      amount: 5000,
      category: 'Dining',
      account: 'HDFC Regalia',
      notes: 'Dinner',
      updatedAt: '2026-12-10T10:00:00.000Z',
    };

    const afterSpend = computeAccountBalances({
      ...createEmptyFinanceDB('Test'),
      accounts: accountsMeta,
      transactions: [spendTxn],
    });
    const cardAfterSpend = afterSpend.find((a) => a.name === 'HDFC Regalia')!;
    const bankAfterSpend = afterSpend.find((a) => a.name === 'HDFC Bank')!;

    expect(cardAfterSpend.balance).toBe(-5000);
    expect(bankAfterSpend.balance).toBe(50000);

    const statsAfterSpend = computeCreditCardStats(cardAfterSpend, new Date('2026-12-12T00:00:00'));
    expect(statsAfterSpend.used).toBe(5000);
    expect(statsAfterSpend.available).toBe(95000);
    expect(statsAfterSpend.utilizationPct).toBe(5);
    expect(statsAfterSpend.health).toBe('healthy');
    expect(statsAfterSpend.isOverLimit).toBe(false);
    expect(statsAfterSpend.nextStatementDate).toBe('2026-12-15');
    expect(statsAfterSpend.nextDueDate).toBe('2027-01-05');

    // Now pay the bill via transfer (double-entry)
    const payTxn = buildCardBillPaymentTxn({
      fromAccount: 'HDFC Bank',
      cardAccount: 'HDFC Regalia',
      amount: 5000,
      dateStr: '2026-12-20',
      notes: 'Full bill pay',
    });
    expect(payTxn.type).toBe('transfer');
    expect(payTxn.account).toBe('HDFC Bank');
    expect(payTxn.toAccount).toBe('HDFC Regalia');

    const allTxns = [spendTxn, payTxn];
    const afterPay = computeAccountBalances({
      ...createEmptyFinanceDB('Test'),
      accounts: accountsMeta,
      transactions: allTxns,
    });
    const cardAfterPay = afterPay.find((a) => a.name === 'HDFC Regalia')!;
    const bankAfterPay = afterPay.find((a) => a.name === 'HDFC Bank')!;

    expect(cardAfterPay.balance).toBe(0);
    expect(bankAfterPay.balance).toBe(45000);

    const totalExpense = allTxns.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    expect(totalExpense).toBe(5000); // Zero double-counting!
  });

  it('handles refunds/surplus, moderate/high utilization, and over-limit states', () => {
    const surplus = computeCreditCardStats({ creditLimit: 50000, balance: 1200 });
    expect(surplus.used).toBe(0);
    expect(surplus.surplus).toBe(1200);
    expect(surplus.available).toBe(51200);
    expect(surplus.health).toBe('healthy');

    const moderate = computeCreditCardStats({ creditLimit: 100000, balance: -45000 });
    expect(moderate.utilizationPct).toBe(45);
    expect(moderate.health).toBe('moderate');
    expect(moderate.available).toBe(55000);

    const high = computeCreditCardStats({ creditLimit: 100000, balance: -82000 });
    expect(high.utilizationPct).toBe(82);
    expect(high.health).toBe('high');
    expect(high.isOverLimit).toBe(false);

    const over = computeCreditCardStats({ creditLimit: 50000, balance: -55000 });
    expect(over.utilizationPct).toBe(110);
    expect(over.available).toBe(0);
    expect(over.isOverLimit).toBe(true);
    expect(over.health).toBe('high');
  });

  it('summarizes multiple credit cards accurately and ignores bank accounts', () => {
    const accountsMeta: AccountMeta[] = [
      makeBank(),
      makeCard({ name: 'HDFC Regalia', creditLimit: 100000, openingBalance: -15000 }),
      makeCard({ name: 'Axis Ace', creditLimit: 50000, openingBalance: -60000, network: 'Mastercard' }),
    ];
    const computed = computeAccountBalances({
      ...createEmptyFinanceDB('Test'),
      accounts: accountsMeta,
      transactions: [],
    });
    const summary = summarizeCreditCards(computed);

    expect(summary.cards.length).toBe(2);
    expect(summary.totalLimit).toBe(150000);
    expect(summary.totalUsed).toBe(75000);
    expect(summary.totalAvailable).toBe(85000); // Regalia: 85k, Axis Ace: 0 (over limit)
    expect(summary.overallUtilizationPct).toBe(50);
    expect(summary.overLimitCount).toBe(1);
  });
});
