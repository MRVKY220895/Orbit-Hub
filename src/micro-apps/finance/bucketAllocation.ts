import type { BudgetEnvelopeItem } from './types';

const NON_DAILY_PATTERN =
  /\b(bill|bills|rent|sewage|water|current|electric|electricity|eb|gas|internet|wi-?fi|broadband|fiber|recharge|phone|mobile|loan|emi|insurance|maint(?:enance|ainance)?|society|tax|school|tuition|fee|fees|medicine|medical|health|doctor|hospital|saving|savings|emergency|gold|sip|mutual|fd|ppf|epf|subscription|ott|netflix|spotify|prime|staff|maid|cook|driver|salary|rice|grocery|groceries|pantry)\b/i;

const DAILY_VARIABLE_PATTERN =
  /\b(food|dining|hotel|restaurant|swiggy|zomato|snack|snacks|coffee|tea|veggie|vegetable|milk|meat|fuel|petrol|diesel|commute|transport|cab|uber|ola|shopping|entertainment|movie|personal|daily)\b/i;

/**
 * Per-day spending allowance ("₹X/day left") ONLY makes sense for active variable daily-spend
 * envelopes (Food, Dining, Snacks, Fuel, Coffee, Entertainment, Shopping) — NEVER for fixed bills
 * (Gas bill, Current bill, Sewage, Internet, Rent, Maintenance, Medicine, Rice, Loans, Savings)
 * or multi-month sinking funds, or buckets that haven't even started spending yet!
 */
export function shouldShowDailyAllowance(bucket: {
  label: string;
  category: string;
  subCategory?: string;
  cycleMonths?: number;
  spent?: number;
}): boolean {
  if (bucket.cycleMonths && bucket.cycleMonths > 1) return false;
  if ((bucket.spent ?? 0) <= 0) return false;
  const combined = `${bucket.label} ${bucket.category} ${bucket.subCategory || ''}`.trim();
  if (NON_DAILY_PATTERN.test(combined)) return false;
  return DAILY_VARIABLE_PATTERN.test(combined);
}

export interface AllocationBucketSnapshot extends BudgetEnvelopeItem {
  allocated: number;
  carryIn: number;
  spent: number;
  remaining: number;
  cycleMonths: 1 | 2 | 3 | 6 | 12;
  statusKind: 'ok' | 'saved_pool' | 'sinking_covered' | 'over';
}

export interface AccountAllocationSummary {
  bucketReserved: number;
  ccHold: number;
  totalReserved: number;
  /** Positive bank cash not yet assigned to any bucket or CC bill hold */
  excessUnallocated: number;
  /** Positive shortfall if buckets reserve more than actual bank balance */
  shortfall: number;
  /** Buckets whose spent exceeds their recorded pool (allocated + carryIn) */
  overdrawnBuckets: Array<{ id: string; label: string; deficit: number }>;
  overdrawnTotal: number;
}

/**
 * Computes exact zero-based envelope reconciliation for a Bank/Wallet account:
 * Balance = Total Reserved (unspent buckets + CC Bill Hold) + Excess Unallocated (or - Shortfall).
 */
export function computeAccountAllocationSummary(
  accountBalance: number,
  buckets: AllocationBucketSnapshot[],
  ccHold = 0
): AccountAllocationSummary {
  const bucketReserved = Math.round(
    buckets.reduce((s, b) => s + Math.max(0, b.remaining), 0) * 100
  ) / 100;
  const cleanHold = Math.round(Math.max(0, ccHold) * 100) / 100;
  const totalReserved = Math.round((bucketReserved + cleanHold) * 100) / 100;
  const delta = Math.round((accountBalance - totalReserved) * 100) / 100;

  const overdrawnBuckets = buckets
    .filter((b) => b.statusKind === 'over' && b.remaining < 0)
    .map((b) => ({
      id: b.id,
      label: b.label,
      deficit: Math.round(Math.abs(b.remaining) * 100) / 100,
    }));
  const overdrawnTotal = Math.round(
    overdrawnBuckets.reduce((s, b) => s + b.deficit, 0) * 100
  ) / 100;

  return {
    bucketReserved,
    ccHold: cleanHold,
    totalReserved,
    excessUnallocated: delta > 0.005 ? delta : 0,
    shortfall: delta < -0.005 ? Math.abs(delta) : 0,
    overdrawnBuckets,
    overdrawnTotal,
  };
}

/**
 * Splits a positive excess amount evenly across target buckets (rounding to paise/cents
 * so the sum matches `excessAmount` exactly).
 */
export function buildEvenSplitAllocation(
  excessAmount: number,
  bucketIds: string[]
): Record<string, number> {
  if (!bucketIds.length || excessAmount <= 0) return {};
  const per = Math.floor((excessAmount / bucketIds.length) * 100) / 100;
  const result: Record<string, number> = {};
  let assigned = 0;
  bucketIds.forEach((id, idx) => {
    if (idx === bucketIds.length - 1) {
      result[id] = Math.round((excessAmount - assigned) * 100) / 100;
    } else {
      result[id] = per;
      assigned = Math.round((assigned + per) * 100) / 100;
    }
  });
  return result;
}
