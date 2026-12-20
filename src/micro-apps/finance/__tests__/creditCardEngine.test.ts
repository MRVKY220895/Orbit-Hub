import { describe, expect, it } from 'vitest';
import {
  buildCardBillPaymentTxn,
  computeCreditCardBillHolds,
  computeCreditCardStats,
  isCreditCardAccount,
  summarizeCreditCards,
} from '../creditCardEngine';
import {
  computeAccountBalances,
  computeEnvelopeMonthStatus,
  createDefaultPaydayPlan,
  createEmptyFinanceDB,
  inferAccountGroup,
  resolveEnvelopeForTransaction,
} from '../store';
import type { AccountMeta, PaydayPlan, Transaction } from '../types';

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

  it('debits Bank Grocery bucket immediately on Credit Card spend, holds cash for CC bill, and clears hold on Pay Bill with zero double-deduction', () => {
    const accountsMeta: AccountMeta[] = [
      makeBank({ name: 'HDFC Bank', openingBalance: 50000 }),
      makeCard({ name: 'HDFC PIXEL CARD', creditLimit: 100000, openingBalance: 0 }),
    ];
    const paydayPlan: PaydayPlan = {
      ...createDefaultPaydayPlan('Test', 'HDFC Bank'),
      envelopes: [
        {
          id: 'env_grocery',
          label: 'Grocery',
          account: 'HDFC Bank',
          category: 'Food',
          subCategory: 'Grocery',
          amount: 5000,
          mode: 'stay',
          rollover: false,
        },
      ],
    };

    // Spend ₹1,040 Grocery (top-level category 'Grocery' matching Food > Grocery bucket) on HDFC PIXEL CARD
    const ccGroceryTxn: Transaction = {
      id: 't_zepto_1',
      timestamp: '2026-12-20T15:51:00.000Z',
      displayTime: 'Dec 20, 2026 9:21 PM',
      type: 'expense',
      amount: 1040,
      category: 'Grocery',
      account: 'HDFC PIXEL CARD',
      notes: 'Zepto, washing liquid and soap',
      updatedAt: '2026-12-20T15:51:00.000Z',
    };

    // Step 1: After Credit Card spend (before paying card bill)
    const afterSpendAccounts = computeAccountBalances({
      ...createEmptyFinanceDB('Test'),
      accounts: accountsMeta,
      transactions: [ccGroceryTxn],
    });
    const bank1 = afterSpendAccounts.find((a) => a.name === 'HDFC Bank')!;
    const card1 = afterSpendAccounts.find((a) => a.name === 'HDFC PIXEL CARD')!;
    expect(bank1.balance).toBe(50000);
    expect(card1.balance).toBe(-1040);

    const envStatus1 = computeEnvelopeMonthStatus(
      paydayPlan,
      'env_grocery',
      '2026-12',
      [ccGroceryTxn],
      afterSpendAccounts
    );
    expect(envStatus1.spent).toBe(1040);
    expect(envStatus1.viaCardSpent).toBe(1040);
    expect(envStatus1.remaining).toBe(3960);

    const holds1 = computeCreditCardBillHolds(
      [ccGroceryTxn],
      afterSpendAccounts,
      paydayPlan.envelopes,
      paydayPlan.hubAccount
    );
    expect(holds1.holdByBank.get('HDFC Bank')).toBe(1040);
    expect(holds1.holdByCard.get('HDFC PIXEL CARD')?.[0].buckets).toEqual(['Grocery']);
    // Free Cash stays EXACT: 50000 - (3960 bucket remaining + 1040 CC Hold) = 45000
    expect(bank1.balance - (envStatus1.remaining + (holds1.holdByBank.get('HDFC Bank') || 0))).toBe(45000);

    // Step 2: Pay off HDFC PIXEL CARD from HDFC Bank (double-entry transfer)
    const payTxn = buildCardBillPaymentTxn({
      fromAccount: 'HDFC Bank',
      cardAccount: 'HDFC PIXEL CARD',
      amount: 1040,
      dateStr: '2026-12-25',
    });
    const txnsAfterPay = [ccGroceryTxn, payTxn];
    const afterPayAccounts = computeAccountBalances({
      ...createEmptyFinanceDB('Test'),
      accounts: accountsMeta,
      transactions: txnsAfterPay,
    });
    const bank2 = afterPayAccounts.find((a) => a.name === 'HDFC Bank')!;
    const card2 = afterPayAccounts.find((a) => a.name === 'HDFC PIXEL CARD')!;
    expect(bank2.balance).toBe(48960);
    expect(card2.balance).toBe(0);

    const envStatus2 = computeEnvelopeMonthStatus(
      paydayPlan,
      'env_grocery',
      '2026-12',
      txnsAfterPay,
      afterPayAccounts
    );
    expect(envStatus2.spent).toBe(1040); // ZERO double-deduction!
    expect(envStatus2.remaining).toBe(3960);

    const holds2 = computeCreditCardBillHolds(
      txnsAfterPay,
      afterPayAccounts,
      paydayPlan.envelopes,
      paydayPlan.hubAccount
    );
    expect(holds2.holdByBank.get('HDFC Bank') || 0).toBe(0); // Hold cleared!
    // Free Cash stays EXACT: 48960 - (3960 bucket remaining + 0 hold) = 45000
    expect(bank2.balance - (envStatus2.remaining + (holds2.holdByBank.get('HDFC Bank') || 0))).toBe(45000);
  });

  it('respects explicit Card Only (__none__) override and LIFO prevents ghost holds from paid prior-month spends', () => {
    const accountsMeta: AccountMeta[] = [
      makeBank({ name: 'HDFC Bank', openingBalance: 50000 }),
      makeCard({ name: 'HDFC PIXEL CARD', creditLimit: 100000, openingBalance: 0 }),
    ];
    const paydayPlan: PaydayPlan = {
      ...createDefaultPaydayPlan('Test', 'HDFC Bank'),
      envelopes: [
        {
          id: 'env_grocery',
          label: 'Grocery',
          account: 'HDFC Bank',
          category: 'Grocery',
          amount: 5000,
          mode: 'stay',
          rollover: false,
        },
      ],
    };

    // Card Only spend does NOT touch HDFC Bank's Grocery bucket
    const cardOnlyTxn: Transaction = {
      id: 't_card_only',
      timestamp: '2026-12-20T10:00:00.000Z',
      displayTime: 'Dec 20, 2026 10:00 AM',
      type: 'expense',
      amount: 800,
      category: 'Grocery',
      account: 'HDFC PIXEL CARD',
      bucketAccount: '__none__',
      notes: 'Friend reimbursed',
      updatedAt: '2026-12-20T10:00:00.000Z',
    };
    const comp1 = computeAccountBalances({
      ...createEmptyFinanceDB('Test'),
      accounts: accountsMeta,
      transactions: [cardOnlyTxn],
    });
    expect(
      computeEnvelopeMonthStatus(paydayPlan, 'env_grocery', '2026-12', [cardOnlyTxn], comp1).spent
    ).toBe(0);
    expect(
      computeCreditCardBillHolds([cardOnlyTxn], comp1, paydayPlan.envelopes, 'HDFC Bank').totalHold
    ).toBe(0);

    // LIFO check: Dec Grocery ₹1,040 paid off, then Jan unbucketed Movie ₹500 -> NO ghost hold on HDFC Bank!
    const decGrocery: Transaction = {
      id: 't_dec_groc',
      timestamp: '2026-12-10T10:00:00.000Z',
      displayTime: 'Dec 10, 2026 10:00 AM',
      type: 'expense',
      amount: 1040,
      category: 'Grocery',
      account: 'HDFC PIXEL CARD',
      notes: 'Old grocery',
      updatedAt: '2026-12-10T10:00:00.000Z',
    };
    const decPay = buildCardBillPaymentTxn({
      fromAccount: 'HDFC Bank',
      cardAccount: 'HDFC PIXEL CARD',
      amount: 1040,
      dateStr: '2026-12-25',
    });
    const janMovie: Transaction = {
      id: 't_jan_mov',
      timestamp: '2027-01-05T10:00:00.000Z',
      displayTime: 'Jan 05, 2027 10:00 AM',
      type: 'expense',
      amount: 500,
      category: 'Entertainment',
      account: 'HDFC PIXEL CARD',
      notes: 'Cinema',
      updatedAt: '2027-01-05T10:00:00.000Z',
    };
    const txns = [decGrocery, decPay, janMovie];
    const comp2 = computeAccountBalances({
      ...createEmptyFinanceDB('Test'),
      accounts: accountsMeta,
      transactions: txns,
    });
    expect(
      computeCreditCardBillHolds(txns, comp2, paydayPlan.envelopes, 'HDFC Bank').totalHold
    ).toBe(0);
  });

  it('never falsely binds unrelated sub-category buckets (prevents fake 0% spent badges on Overview)', () => {
    const envelopes: PaydayPlan['envelopes'] = [
      {
        id: 'env_others_vac',
        label: 'Vacation',
        account: 'HDFC Bank',
        category: 'Others',
        subCategory: 'Vacation',
        amount: 10000,
        mode: 'stay',
      },
      {
        id: 'env_groc_all',
        label: 'Grocery',
        account: 'HDFC Bank',
        category: 'Grocery',
        amount: 5000,
        mode: 'stay',
      },
    ];
    const haircutTxn: Transaction = {
      id: 't_haircut',
      timestamp: '2026-12-20T15:50:00.000Z',
      displayTime: 'Dec 20, 2026 9:20 PM',
      type: 'expense',
      amount: 349,
      category: 'Others',
      account: 'HDFC PIXEL CARD',
      notes: 'hair cut',
      updatedAt: '2026-12-20T15:50:00.000Z',
    };
    const grocTxn: Transaction = {
      id: 't_groc',
      timestamp: '2026-12-20T15:51:00.000Z',
      displayTime: 'Dec 20, 2026 9:21 PM',
      type: 'expense',
      amount: 1040,
      category: 'Grocery',
      account: 'HDFC PIXEL CARD',
      notes: 'Zepto',
      updatedAt: '2026-12-20T15:51:00.000Z',
    };
    const opts = {
      creditCardNames: new Set(['HDFC PIXEL CARD']),
      allEnvelopes: envelopes,
      hubAccount: 'HDFC Bank',
    };
    expect(resolveEnvelopeForTransaction(haircutTxn, envelopes, opts)).toBeNull();
    expect(resolveEnvelopeForTransaction(grocTxn, envelopes, opts)?.id).toBe('env_groc_all');
  });

  it('handles multi-month sinking funds (Airtel 6-month Internet bill) without false OVER alerts', () => {
    const billTxn = (amt: number): Transaction => ({
      id: `t_net_${amt}`,
      timestamp: '2026-12-20T10:00:00.000Z',
      displayTime: 'Dec 20, 2026',
      type: 'expense',
      amount: amt,
      category: 'Bills',
      subCategory: 'Internet / Wi-Fi',
      account: 'Airtel',
      notes: '6-month broadband',
      updatedAt: '2026-12-20T10:00:00.000Z',
    });

    // Scenario A: Prior saved pool ₹5,000 + Dec ₹1,000 = ₹6,000 -> pay ₹6,000 -> saved_pool, NOT over!
    const planPool: PaydayPlan = {
      ...createDefaultPaydayPlan('Test', 'Airtel'),
      envelopes: [
        {
          id: 'env_net',
          label: 'Internet',
          account: 'Airtel',
          category: 'Bills',
          subCategory: 'Internet / Wi-Fi',
          amount: 1000,
          startingBalance: 5000,
          cycleMonths: 6,
          mode: 'stay',
          rollover: true,
        },
      ],
    };
    const stPool = computeEnvelopeMonthStatus(planPool, 'env_net', '2026-12', [billTxn(6000)]);
    expect(stPool.poolTotal).toBe(6000);
    expect(stPool.remaining).toBe(0);
    expect(stPool.statusKind).toBe('saved_pool');

    // Scenario B: No prior months logged yet, 6M cycle ₹1,000/mo (₹6,000 target), pay ₹6,000 -> sinking_covered, NOT 600% OVER!
    const planCycle: PaydayPlan = {
      ...planPool,
      envelopes: [{ ...planPool.envelopes[0], startingBalance: 0 }],
    };
    const stCycle = computeEnvelopeMonthStatus(planCycle, 'env_net', '2026-12', [billTxn(6000)]);
    expect(stCycle.cycleTarget).toBe(6000);
    expect(Math.round(stCycle.pct)).toBe(100);
    expect(stCycle.statusKind).toBe('sinking_covered');

    // Scenario C: Paying ₹6,500 truly exceeds both pool (₹1,000) and 6M target (₹6,000) -> over!
    const stOver = computeEnvelopeMonthStatus(planCycle, 'env_net', '2026-12', [billTxn(6500)]);
    expect(stOver.statusKind).toBe('over');
  });
});
