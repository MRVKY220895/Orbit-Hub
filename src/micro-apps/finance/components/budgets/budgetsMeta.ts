import type { BillFrequency } from '../../types';

export const FREQUENCY_META: Record<
  BillFrequency,
  { label: string; short: string; intervalMonths: number }
> = {
  monthly: { label: 'Every Month', short: 'Monthly', intervalMonths: 1 },
  bimonthly: { label: 'Bi-Monthly (Every 2 mos)', short: 'Bi-Monthly', intervalMonths: 2 },
  quarterly: { label: 'Quarterly (Every 3 mos)', short: 'Quarterly', intervalMonths: 3 },
  'half-yearly': { label: 'Half-Yearly (Every 6 mos)', short: 'Half-Yearly', intervalMonths: 6 },
  yearly: { label: 'Yearly (Every 12 mos)', short: 'Yearly', intervalMonths: 12 },
};

export const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function inferDefaultFrequency(category: string): BillFrequency {
  const lower = category.toLowerCase();
  if (lower.includes('current') || lower.includes('electric') || lower.includes('eb') || lower.includes('sewage') || lower.includes('water')) {
    return 'bimonthly';
  }
  if (lower.includes('insurance')) return 'yearly';
  return 'monthly';
}

export function isBillDueInMonth(
  activeMonth: string,
  frequency: BillFrequency,
  anchorMonth: number
): { due: boolean; nextDueLabel: string } {
  const [yrStr, moStr] = activeMonth.split('-');
  const yr = parseInt(yrStr, 10) || new Date().getFullYear();
  const mo = parseInt(moStr, 10) || new Date().getMonth() + 1; // 1..12
  const interval = FREQUENCY_META[frequency].intervalMonths;
  if (interval === 1) return { due: true, nextDueLabel: `${MONTH_NAMES[mo - 1]} ${yr}` };

  const diff = ((mo - anchorMonth) % interval + interval) % interval;
  if (diff === 0) {
    return { due: true, nextDueLabel: `${MONTH_NAMES[mo - 1]} ${yr}` };
  }
  const monthsAhead = interval - diff;
  const nextDate = new Date(yr, mo - 1 + monthsAhead, 1);
  return {
    due: false,
    nextDueLabel: `${MONTH_NAMES[nextDate.getMonth()]} ${nextDate.getFullYear()}`,
  };
}

