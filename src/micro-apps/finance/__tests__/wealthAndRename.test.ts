import { describe, expect, it } from 'vitest';
import {
  syncAllPastTransactionsToWealth,
  syncTransactionToAssets,
  syncTransactionToInsurances,
} from '../wealthSync';
import {
  computeAccountBalances,
  createEmptyFinanceDB,
  deleteEmptyAccountInFinanceDB,
  mergeFinanceDatabases,
  mergeSubCategoryInFinanceDB,
  renameAccountInFinanceDB,
} from '../store';
import {
  advanceRenewalDate,
  formatSubscriptionCycle,
  getSubscriptionCycleMonths,
  monthlyEquivalent,
} from '../components/substaff/subStaffMeta';
import type { InsurancePolicy, OtherAsset, SubscriptionItem, Transaction } from '../types';

const makeTxn = (overrides: Partial<Transaction>): Transaction => ({
  id: 'txn_1',
  timestamp: '2027-01-05T10:00:00.000Z',
  displayTime: 'Jan 05, 2027 10:00 AM',
  type: 'expense',
  amount: 5000,
  category: 'Savings',
  account: 'HDFC Daily Spend',
  notes: '',
  updatedAt: '2027-01-05T10:00:00.000Z',
  ...overrides,
});

describe('wealthSync', () => {
  it('syncs Gold purchases into Gold asset idempotently while preserving existing gain', () => {
    const assets: OtherAsset[] = [
      {
        id: 'ast_gold',
        name: 'Digital Gold',
        assetClass: 'Gold',
        owner: 'Joint',
        investedAmount: 50000,
        currentValue: 56000,
      },
    ];
    const txn = makeTxn({ id: 'txn_gold_1', amount: 10000, category: 'Savings', subCategory: 'Gold', notes: 'Tanishq coin' });
    const res = syncTransactionToAssets(assets, txn);
    expect(res.syncedAssetName).toBe('Digital Gold');
    expect(res.assets[0].investedAmount).toBe(60000);
    expect(res.assets[0].currentValue).toBe(66000);

    // Re-running with same txn ID never double counts
    const dup = syncTransactionToAssets(res.assets, txn);
    expect(dup.syncedAssetName).toBeUndefined();
    expect(dup.assets[0].investedAmount).toBe(60000);
  });

  it('respects linkedAccount filter when syncing assets', () => {
    const assets: OtherAsset[] = [
      {
        id: 'ast_ppf',
        name: 'PPF Account',
        assetClass: 'EPF / PPF',
        owner: 'Primary',
        investedAmount: 100000,
        currentValue: 112000,
        linkedAccount: 'SBI Savings',
      },
    ];
    const wrongAcc = syncTransactionToAssets(assets, makeTxn({ id: 't1', account: 'HDFC Daily Spend', notes: 'PPF deposit' }));
    expect(wrongAcc.syncedAssetName).toBeUndefined();
    const rightAcc = syncTransactionToAssets(assets, makeTxn({ id: 't2', account: 'SBI Savings', notes: 'PPF deposit' }));
    expect(rightAcc.syncedAssetName).toBe('PPF Account');
    expect(rightAcc.assets[0].investedAmount).toBe(105000);
  });

  it('marks matching InsurancePolicy paid for the billing period and advances nextPaymentDate', () => {
    const policies: InsurancePolicy[] = [
      {
        id: 'ins_1',
        name: 'HDFC Ergo Personal Health',
        kind: 'Personal Health',
        provider: 'HDFC Ergo',
        sumAssured: 1000000,
        annualPremium: 18000,
        paymentFrequency: 'Monthly',
        monthlyPremium: 1500,
        renewalMonth: 'Jan 2028',
        nextPaymentDate: '2027-01-05',
        coveredPerson: 'Self',
      },
    ];
    const txn = makeTxn({ id: 'txn_ins_1', amount: 1500, category: 'Health', subCategory: 'Insurance', notes: 'HDFC Ergo health premium' });
    const res = syncTransactionToInsurances(policies, txn);
    expect(res.syncedPolicyName).toBe('HDFC Ergo Personal Health');
    expect(res.periodKey).toBe('2027-01');
    expect(res.insurances[0].lastPaidPeriods?.['2027-01']).toBe('txn_ins_1');
    expect(res.insurances[0].nextPaymentDate).toBe('2027-02-05');

    // Second payment in same month does not double-advance
    const dup = syncTransactionToInsurances(res.insurances, makeTxn({ id: 'txn_ins_2', amount: 1500, category: 'Health', subCategory: 'Insurance', notes: 'HDFC Ergo premium' }));
    expect(dup.syncedPolicyName).toBeUndefined();
  });

  it('backfills past asset purchases and insurance payments chronologically', () => {
    const assets: OtherAsset[] = [
      { id: 'ast_1', name: 'Family Gold', assetClass: 'Gold', owner: 'Joint', investedAmount: 0, currentValue: 0 },
    ];
    const insurances: InsurancePolicy[] = [
      { id: 'pol_1', name: 'LIC Term Life', kind: 'Term Life', provider: 'LIC', sumAssured: 5000000, annualPremium: 12000, paymentFrequency: 'Annual', renewalMonth: 'Jan 2027', nextPaymentDate: '2027-01-10', coveredPerson: 'Self' },
    ];
    const res = syncAllPastTransactionsToWealth({
      transactions: [
        makeTxn({ id: 'g2', timestamp: '2027-01-15T10:00:00Z', amount: 8000, notes: 'Gold coin' }),
        makeTxn({ id: 'g1', timestamp: '2027-01-02T10:00:00Z', amount: 5000, notes: 'Digital Gold buy' }),
        makeTxn({ id: 'p1', timestamp: '2027-01-10T10:00:00Z', amount: 12000, category: 'Bills', notes: 'LIC Term Life annual policy premium' }),
      ],
      assets,
      insurances,
    });
    expect(res.assetSyncCount).toBe(2);
    expect(res.assets[0].investedAmount).toBe(13000);
    expect(res.insuranceSyncCount).toBe(1);
    expect(res.insurances[0].lastPaidPeriods?.['2027']).toBe('p1');
    expect(res.insurances[0].nextPaymentDate).toBe('2028-01-10');
  });
});

describe('renameAccountInFinanceDB', () => {
  it('rejects empty names and case-insensitive collisions', () => {
    const db = createEmptyFinanceDB('Test', 'INR');
    db.accounts = [
      { name: 'HDFC Main', openingBalance: 1000, color: '#10B981', group: 'bank', updatedAt: '2027-01-01T00:00:00Z' },
      { name: 'Axis Savings', openingBalance: 5000, color: '#6366F1', group: 'savings', updatedAt: '2027-01-01T00:00:00Z' },
    ];
    expect(renameAccountInFinanceDB(db, 'HDFC Main', '   ').error).toMatch(/empty/i);
    expect(renameAccountInFinanceDB(db, 'HDFC Main', 'axis savings').error).toMatch(/exists/i);
  });

  it('cascades account rename across transactions, goals, bills, paydayPlan, icons, and wealthProfile', () => {
    const db = createEmptyFinanceDB('Test', 'INR');
    db.accounts = [
      { name: 'Old HDFC', openingBalance: 1000, color: '#10B981', group: 'bank', updatedAt: '2027-01-01T00:00:00Z' },
    ];
    db.transactions = [
      makeTxn({ id: 'tx1', account: 'Old HDFC', toAccount: 'Axis' }),
      makeTxn({ id: 'tx2', account: 'Axis', toAccount: 'Old HDFC' }),
    ];
    db.goals = [{ id: 'g1', name: 'Trip', kind: 'savings', targetAmount: 50000, linkedAccount: 'Old HDFC', monthlyContribution: 5000, updatedAt: '2027-01-01T00:00:00Z' }];
    db.recurringBills = [{ id: 'b1', name: 'Rent', category: 'Bills', amount: 15000, account: 'Old HDFC', frequency: 'monthly', anchorMonth: 1, updatedAt: '2027-01-01T00:00:00Z' }];
    db.customAccountIcons = { 'Old HDFC': { iconKey: 'Landmark', colorKey: 'emerald' } };
    db.paydayPlan = {
      hubAccount: 'Old HDFC',
      contributors: [{ id: 'c1', name: 'Salary', sourceAccount: 'Old HDFC', originalSalary: 80000, budgetedShare: 70000 }],
      envelopes: [{ id: 'e1', label: 'Grocery', account: 'Old HDFC', category: 'Food', amount: 5000, mode: 'stay' }],
      transferSourceOverrides: { 'Old HDFC': 'Axis', Axis: 'Old HDFC' },
      completedTransfers: { '2027-01': ['transfer::Old HDFC'] },
      completedTimestamps: { '2027-01': { 'transfer::Old HDFC': '2027-01-01T09:00:00Z' } },
      runbookOrder: ['transfer::Old HDFC'],
      runbookHiddenKeys: ['transfer::Old HDFC'],
      updatedAt: '2027-01-01T00:00:00Z',
    };
    db.wealthProfile = {
      ...db.wealthProfile!,
      liabilities: [{ id: 'l1', name: 'Loan', outstandingPrincipal: 100000, monthlyEmi: 5000, interestRate: 10, paymentAccount: 'Old HDFC', owner: 'Self' }],
      assets: [{ id: 'a1', name: 'Gold', assetClass: 'Gold', owner: 'Self', investedAmount: 10000, currentValue: 10000, linkedAccount: 'Old HDFC' }],
      insurances: [{ id: 'p1', name: 'Health', kind: 'Health', sumAssured: 500000, annualPremium: 12000, renewalMonth: 'Jan 2028', paymentAccount: 'Old HDFC', coveredPerson: 'Self' }],
    };

    const { next, error, finalName } = renameAccountInFinanceDB(db, 'Old HDFC', 'HDFC Daily Spend');
    expect(error).toBeUndefined();
    expect(finalName).toBe('HDFC Daily Spend');
    expect(next.accounts[0].name).toBe('HDFC Daily Spend');
    expect(next.transactions[0].account).toBe('HDFC Daily Spend');
    expect(next.transactions[1].toAccount).toBe('HDFC Daily Spend');
    expect(next.goals?.[0].linkedAccount).toBe('HDFC Daily Spend');
    expect(next.recurringBills?.[0].account).toBe('HDFC Daily Spend');
    expect(next.customAccountIcons?.['HDFC Daily Spend']).toBeDefined();
    expect(next.customAccountIcons?.['Old HDFC']).toBeUndefined();
    expect(next.paydayPlan?.hubAccount).toBe('HDFC Daily Spend');
    expect(next.paydayPlan?.contributors[0].sourceAccount).toBe('HDFC Daily Spend');
    expect(next.paydayPlan?.envelopes[0].account).toBe('HDFC Daily Spend');
    expect(next.paydayPlan?.transferSourceOverrides?.['HDFC Daily Spend']).toBe('Axis');
    expect(next.paydayPlan?.transferSourceOverrides?.['Axis']).toBe('HDFC Daily Spend');
    expect(next.paydayPlan?.completedTransfers['2027-01']).toEqual(['transfer::HDFC Daily Spend']);
    expect(next.paydayPlan?.completedTimestamps?.['2027-01']['transfer::HDFC Daily Spend']).toBe('2027-01-01T09:00:00Z');
    expect(next.paydayPlan?.runbookOrder).toEqual(['transfer::HDFC Daily Spend']);
    expect(next.paydayPlan?.runbookHiddenKeys).toEqual(['transfer::HDFC Daily Spend']);
    expect(next.wealthProfile?.liabilities[0].paymentAccount).toBe('HDFC Daily Spend');
    expect(next.wealthProfile?.assets[0].linkedAccount).toBe('HDFC Daily Spend');
    expect(next.wealthProfile?.insurances[0].paymentAccount).toBe('HDFC Daily Spend');
  });
});

describe('subscription cycle helpers', () => {
  it('supports bi-monthly, quarterly, and custom N-month cycles plus renewal advancement', () => {
    const customSub: SubscriptionItem = {
      id: 's1',
      name: 'Country Delight',
      category: 'Other',
      amount: 400,
      billingCycle: 'custom',
      customCycleMonths: 4,
      nextRenewalDate: '2027-01-31',
      status: 'active',
      updatedAt: '2027-01-01T00:00:00Z',
    };
    expect(getSubscriptionCycleMonths(customSub)).toBe(4);
    expect(formatSubscriptionCycle(customSub)).toBe('Every 4 mos');
    expect(monthlyEquivalent(customSub)).toBe(100);
    expect(formatSubscriptionCycle({ billingCycle: 'bimonthly' })).toBe('Every 2 mos');
    expect(formatSubscriptionCycle({ billingCycle: 'quarterly' })).toBe('Quarterly (3 mos)');
    expect(advanceRenewalDate('2027-01-31', 1)).toBe('2027-02-28');
    expect(advanceRenewalDate('2027-01-01', 4)).toBe('2027-05-01');
  });
});

describe('cloud sync rename tombstones, delete empty account & merge sub-categories', () => {
  it('never resurrects a renamed-away ghost account during Cloud Sync mergeFinanceDB', () => {
    const oldTs = '2027-01-01T10:00:00.000Z';
    const remote = createEmptyFinanceDB('Test', 'INR');
    remote.accounts = [
      { name: 'HDFC Daily spend account- Vignesh', openingBalance: 0, color: '#10B981', group: 'bank', updatedAt: oldTs },
    ];
    remote.transactions = [
      makeTxn({ id: 't1', account: 'HDFC Daily spend account- Vignesh', amount: 2500, updatedAt: oldTs }),
    ];
    remote.updatedAt = oldTs;

    // Local renames it to HDFC Account- Vignesh
    const renamed = renameAccountInFinanceDB(remote, 'HDFC Daily spend account- Vignesh', 'HDFC Account- Vignesh').next;
    const merged = mergeFinanceDatabases(renamed, remote);
    const activeNames = computeAccountBalances(merged).map((a) => a.name);
    expect(activeNames).toEqual(['HDFC Account- Vignesh']);
    expect(merged.transactions[0].account).toBe('HDFC Account- Vignesh');
  });

  it('tombstones deleted empty accounts so they stay hidden after Cloud Sync merge', () => {
    const db = createEmptyFinanceDB('Test', 'INR');
    db.accounts = [
      { name: 'Ghost Account', openingBalance: 0, color: '#10B981', group: 'bank', updatedAt: '2027-01-01T10:00:00.000Z' },
      { name: 'Real Account', openingBalance: 5000, color: '#6366F1', group: 'bank', updatedAt: '2027-01-01T10:00:00.000Z' },
    ];
    const del = deleteEmptyAccountInFinanceDB(db, 'Ghost Account');
    expect(del.error).toBeUndefined();
    const merged = mergeFinanceDatabases(del.next, db);
    expect(computeAccountBalances(merged).map((a) => a.name)).toEqual(['Real Account']);
  });

  it('merges sub-categories across different parent categories and cascades to bills & envelopes', () => {
    const db = createEmptyFinanceDB('Test', 'INR');
    db.subCategories = {
      Health: ['Google Drive Sub', 'Insurance'],
      Entertainment: ['Google Drive Subscription', 'OTT Subscriptions'],
    };
    db.transactions = [
      makeTxn({ id: 'gd1', category: 'Health', subCategory: 'Google Drive Sub', amount: 1000 }),
    ];
    db.recurringBills = [
      { id: 'b1', name: 'Google Drive', category: 'Health', subCategory: 'Google Drive Sub', amount: 1000, account: 'HDFC', frequency: 'monthly', anchorMonth: 1, updatedAt: '2027-01-01T00:00:00Z' },
    ];
    db.paydayPlan = {
      hubAccount: 'HDFC',
      contributors: [],
      envelopes: [
        { id: 'e1', label: 'Google Drive Sub', account: 'HDFC', category: 'Health', subCategory: 'Google Drive Sub', amount: 1000, mode: 'stay' },
      ],
      completedTransfers: {},
      updatedAt: '2027-01-01T00:00:00Z',
    };

    const res = mergeSubCategoryInFinanceDB(
      db,
      'Health',
      'Google Drive Sub',
      'Entertainment',
      'Google Drive Subscription'
    );
    expect(res.error).toBeUndefined();
    expect(res.next.subCategories?.Health).toEqual(['Insurance']);
    expect(res.next.subCategories?.Entertainment).toContain('Google Drive Subscription');
    expect(res.next.transactions[0].category).toBe('Entertainment');
    expect(res.next.transactions[0].subCategory).toBe('Google Drive Subscription');
    expect(res.next.recurringBills?.[0].category).toBe('Entertainment');
    expect(res.next.recurringBills?.[0].subCategory).toBe('Google Drive Subscription');
    expect(res.next.paydayPlan?.envelopes[0].category).toBe('Entertainment');
    expect(res.next.paydayPlan?.envelopes[0].subCategory).toBe('Google Drive Subscription');
  });
});
