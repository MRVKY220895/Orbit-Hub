import { describe, expect, it } from 'vitest';
import {
  buildEvenSplitAllocation,
  computeAccountAllocationSummary,
  shouldShowDailyAllowance,
} from '../bucketAllocation';
import type { AllocationBucketSnapshot } from '../bucketAllocation';

function makeSnap(overrides: Partial<AllocationBucketSnapshot>): AllocationBucketSnapshot {
  return {
    id: 'env_x',
    label: 'Bucket',
    account: 'Airtel Account - Vignesh',
    category: 'Bills',
    amount: 1000,
    mode: 'stay',
    rollover: true,
    allocated: 1000,
    carryIn: 0,
    spent: 0,
    remaining: 1000,
    cycleMonths: 1,
    statusKind: 'ok',
    ...overrides,
  };
}

describe('bucketAllocation', () => {
  it('hides contradictory /day left on bills, maintenance, gas, medicine, rice, sinking funds & unspent buckets', () => {
    expect(shouldShowDailyAllowance({ label: 'Sewage', category: 'Bills', subCategory: 'Sewage / Water', spent: 0 })).toBe(false);
    expect(shouldShowDailyAllowance({ label: 'Current bill', category: 'Bills', subCategory: 'Electricity', spent: 0 })).toBe(false);
    expect(shouldShowDailyAllowance({ label: 'Gas bill', category: 'Bills', subCategory: 'Gas', spent: 686.5 })).toBe(false);
    expect(shouldShowDailyAllowance({ label: 'Medicine', category: 'Bills', subCategory: 'Medicine', spent: 200 })).toBe(false);
    expect(shouldShowDailyAllowance({ label: 'Rice', category: 'Grocery', subCategory: 'Rice', spent: 0 })).toBe(false);
    expect(shouldShowDailyAllowance({ label: 'Kakashi maintainance', category: 'Bills', spent: 0 })).toBe(false);
    expect(shouldShowDailyAllowance({ label: 'Internet', category: 'Bills', cycleMonths: 6, spent: 1000 })).toBe(false);
    expect(shouldShowDailyAllowance({ label: 'Snacks', category: 'Food', spent: 0 })).toBe(false);

    // True active variable daily-spend buckets DO show /day left
    expect(shouldShowDailyAllowance({ label: 'Dining Out', category: 'Food', subCategory: 'Dining / Hotel', spent: 400 })).toBe(true);
    expect(shouldShowDailyAllowance({ label: 'Snacks', category: 'Food', subCategory: 'Snacks & Coffee', spent: 150 })).toBe(true);
    expect(shouldShowDailyAllowance({ label: 'Fuel', category: 'Transport', subCategory: 'Petrol / Fuel', spent: 500 })).toBe(true);
  });

  it('reconciles Airtel Account - Vignesh (₹13,253.53) excess cash and overdrawn Internet accurately', () => {
    const buckets: AllocationBucketSnapshot[] = [
      makeSnap({ id: 'internet', label: 'Internet', allocated: 1000, spent: 3212.2, remaining: -2212.2, statusKind: 'over' }),
      makeSnap({ id: 'sewage', label: 'Sewage', allocated: 1500, remaining: 1500 }),
      makeSnap({ id: 'current', label: 'Current bill', allocated: 1000, remaining: 1000 }),
      makeSnap({ id: 'gas', label: 'Gas bill', allocated: 1000, spent: 686.5, remaining: 313.5 }),
      makeSnap({ id: 'med', label: 'Medicine', allocated: 1000, remaining: 1000 }),
      makeSnap({ id: 'rice', label: 'Rice', category: 'Grocery', allocated: 1000, remaining: 1000 }),
      makeSnap({ id: 'kakashi', label: 'Kakashi maintainance', allocated: 2000, remaining: 2000 }),
    ];

    const summary = computeAccountAllocationSummary(13253.53, buckets, 0);
    expect(summary.bucketReserved).toBe(6813.5);
    expect(summary.excessUnallocated).toBe(6440.03);
    expect(summary.shortfall).toBe(0);
    expect(summary.overdrawnTotal).toBe(2212.2);
    expect(summary.overdrawnBuckets).toEqual([{ id: 'internet', label: 'Internet', deficit: 2212.2 }]);

    // Even split rounds to exact paise matching 6440.03
    const split = buildEvenSplitAllocation(summary.excessUnallocated, ['sewage', 'current', 'kakashi']);
    const totalSplit = Math.round(Object.values(split).reduce((s, v) => s + v, 0) * 100) / 100;
    expect(totalSplit).toBe(6440.03);
  });
});
