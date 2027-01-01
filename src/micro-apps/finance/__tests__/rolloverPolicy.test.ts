import { describe, expect, it } from 'vitest';
import { computeEnvelopeMonthStatus, resolveEffectiveRollover } from '../store';
import type { AccountMeta, PaydayPlan, Transaction } from '../types';

function makePlan(): PaydayPlan {
  return {
    hubAccount: 'HDFC Account- Vignesh',
    contributors: [],
    completedTransfers: {},
    updatedAt: '2027-01-01T00:00:00.000Z',
    envelopes: [
      {
        id: 'env_grocery',
        label: 'Grocery',
        account: 'HDFC Account- Vignesh',
        category: 'Food',
        subCategory: 'Grocery',
        amount: 7500,
        startingBalance: 1500,
        mode: 'stay',
        // undefined -> follows account defaultRollover
      },
      {
        id: 'env_insurance',
        label: 'Insurance',
        account: 'HDFC Account- Vignesh',
        category: 'Health',
        subCategory: 'Insurance',
        amount: 2000,
        startingBalance: 500,
        mode: 'stay',
        rollover: true, // Always Rollover override
      },
      {
        id: 'env_gas',
        label: 'Gas Bill',
        account: 'Airtel Account - Vignesh',
        category: 'Bills',
        subCategory: 'Gas',
        amount: 1000,
        startingBalance: 300,
        mode: 'transfer',
        rollover: false, // Always Reset override
      },
    ],
  };
}

function makeTxn(partial: Partial<Transaction> & Pick<Transaction, 'id' | 'timestamp' | 'amount' | 'account' | 'category'>): Transaction {
  return {
    displayTime: partial.timestamp,
    type: 'expense',
    notes: '',
    updatedAt: partial.timestamp,
    ...partial,
  };
}

describe('Account & Bucket Rollover Policy', () => {
  it('resolves tri-state inheritance accurately', () => {
    const accounts: Array<Pick<AccountMeta, 'name' | 'defaultRollover'>> = [
      { name: 'HDFC Account- Vignesh', defaultRollover: false },
      { name: 'Airtel Account - Vignesh', defaultRollover: true },
      { name: 'Legacy Bank' },
    ];

    expect(resolveEffectiveRollover({ account: 'HDFC Account- Vignesh', rollover: undefined }, accounts)).toBe(false);
    expect(resolveEffectiveRollover({ account: 'HDFC Account- Vignesh', rollover: true }, accounts)).toBe(true);
    expect(resolveEffectiveRollover({ account: 'Airtel Account - Vignesh', rollover: undefined }, accounts)).toBe(true);
    expect(resolveEffectiveRollover({ account: 'Airtel Account - Vignesh', rollover: false }, accounts)).toBe(false);
    expect(resolveEffectiveRollover({ account: 'Legacy Bank', rollover: undefined }, accounts)).toBe(true);
    expect(resolveEffectiveRollover({ account: 'Unknown Bank', rollover: undefined }, accounts)).toBe(true);
  });

  it('ignores BOTH prior carryIn and startingBalance when account defaultRollover is false', () => {
    const plan = makePlan();
    const accounts: Array<Pick<AccountMeta, 'name' | 'group' | 'defaultRollover'>> = [
      { name: 'HDFC Account- Vignesh', group: 'bank', defaultRollover: false },
      { name: 'Airtel Account - Vignesh', group: 'bank', defaultRollover: true },
    ];
    const txns: Transaction[] = [
      // Prior month (Dec 2026) grocery spent 2500 -> unspent prior carry = 7500 - 2500 = 5000
      makeTxn({ id: 't1', timestamp: '2026-12-10T10:00:00.000Z', amount: 2500, account: 'HDFC Account- Vignesh', category: 'Food', subCategory: 'Grocery' }),
      // Jan 2027 grocery spent 8000 (over monthly 7500)
      makeTxn({ id: 't2', timestamp: '2027-01-05T10:00:00.000Z', amount: 8000, account: 'HDFC Account- Vignesh', category: 'Food', subCategory: 'Grocery' }),
    ];

    const st = computeEnvelopeMonthStatus(plan, 'env_grocery', '2027-01', txns, accounts);
    expect(st.effectiveRollover).toBe(false);
    expect(st.carryIn).toBe(0);
    expect(st.excludedCarryIn).toBe(5000);
    expect(st.excludedStartingBalance).toBe(1500);
    expect(st.poolTotal).toBe(7500);
    expect(st.remaining).toBe(-500);
    expect(st.statusKind).toBe('over');

    // Flipping account back to defaultRollover: true restores BOTH seamlessly (zero data loss)
    const accountsOn: Array<Pick<AccountMeta, 'name' | 'group' | 'defaultRollover'>> = [
      { name: 'HDFC Account- Vignesh', group: 'bank', defaultRollover: true },
    ];
    const restored = computeEnvelopeMonthStatus(plan, 'env_grocery', '2027-01', txns, accountsOn);
    expect(restored.effectiveRollover).toBe(true);
    expect(restored.carryIn).toBe(6500);
    expect(restored.excludedCarryIn).toBe(0);
    expect(restored.excludedStartingBalance).toBe(0);
    expect(restored.poolTotal).toBe(14000);
    expect(restored.remaining).toBe(6000);
    expect(restored.statusKind).toBe('saved_pool');
  });

  it('honors per-bucket true override inside a resetting account', () => {
    const plan = makePlan();
    const accounts: Array<Pick<AccountMeta, 'name' | 'group' | 'defaultRollover'>> = [
      { name: 'HDFC Account- Vignesh', group: 'bank', defaultRollover: false },
    ];
    const txns: Transaction[] = [
      makeTxn({ id: 't1', timestamp: '2026-12-10T10:00:00.000Z', amount: 0, account: 'HDFC Account- Vignesh', category: 'Health', subCategory: 'Insurance' }),
    ];

    const st = computeEnvelopeMonthStatus(plan, 'env_insurance', '2027-01', txns, accounts);
    expect(st.effectiveRollover).toBe(true);
    expect(st.carryIn).toBe(2500); // 500 start + 2000 unspent Dec
    expect(st.excludedCarryIn).toBe(0);
    expect(st.excludedStartingBalance).toBe(0);
    expect(st.poolTotal).toBe(4500);
  });

  it('honors per-bucket false override inside a rollover account', () => {
    const plan = makePlan();
    const accounts: Array<Pick<AccountMeta, 'name' | 'group' | 'defaultRollover'>> = [
      { name: 'Airtel Account - Vignesh', group: 'bank', defaultRollover: true },
    ];
    const txns: Transaction[] = [
      makeTxn({ id: 't1', timestamp: '2026-12-12T10:00:00.000Z', amount: 200, account: 'Airtel Account - Vignesh', category: 'Bills', subCategory: 'Gas' }),
    ];

    const st = computeEnvelopeMonthStatus(plan, 'env_gas', '2027-01', txns, accounts);
    expect(st.effectiveRollover).toBe(false);
    expect(st.carryIn).toBe(0);
    expect(st.excludedCarryIn).toBe(800);
    expect(st.excludedStartingBalance).toBe(300);
    expect(st.poolTotal).toBe(1000);
  });
});
