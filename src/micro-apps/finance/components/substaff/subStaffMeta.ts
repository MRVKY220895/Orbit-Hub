import type { HomeStaffMember, StaffLeaveType, SubscriptionItem } from '../../types';

export const formatMoney = (n: number, currency = 'INR') =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(n || 0);

export function getSubscriptionCycleMonths(
  s: Pick<SubscriptionItem, 'billingCycle' | 'customCycleMonths'>
): number {
  switch (s.billingCycle) {
    case 'bimonthly':
      return 2;
    case 'quarterly':
      return 3;
    case 'half-yearly':
      return 6;
    case 'yearly':
      return 12;
    case 'custom':
      return Math.min(60, Math.max(1, Math.round(Number(s.customCycleMonths) || 1)));
    default:
      return 1;
  }
}

export function formatSubscriptionCycle(
  s: Pick<SubscriptionItem, 'billingCycle' | 'customCycleMonths'>
): string {
  switch (s.billingCycle) {
    case 'bimonthly':
      return 'Every 2 mos';
    case 'quarterly':
      return 'Quarterly (3 mos)';
    case 'half-yearly':
      return 'Half-Yearly (6 mos)';
    case 'yearly':
      return 'Yearly (12 mos)';
    case 'custom': {
      const m = getSubscriptionCycleMonths(s);
      return m === 1 ? 'Monthly' : `Every ${m} mos`;
    }
    default:
      return 'Monthly';
  }
}

export function advanceRenewalDate(isoDate: string, months: number): string {
  const base = /^\d{4}-\d{2}-\d{2}$/.test(isoDate || '')
    ? new Date(`${isoDate}T00:00:00`)
    : new Date();
  const safe = Number.isNaN(base.getTime()) ? new Date() : base;
  const origDay = safe.getDate();
  const next = new Date(safe.getFullYear(), safe.getMonth() + months, 1);
  const maxDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
  next.setDate(Math.min(origDay, maxDay));
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(
    next.getDate()
  ).padStart(2, '0')}`;
}

export const monthlyEquivalent = (s: SubscriptionItem): number => {
  if (s.status !== 'active') return 0;
  return s.amount / getSubscriptionCycleMonths(s);
};

export function getCalendarDaysInMonth(monthKey: string): number {
  const match = /^(\d{4})-(\d{2})$/.exec((monthKey || '').trim());
  if (!match) return 30;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return 30;
  return new Date(year, month, 0).getDate();
}

export function computeMonthlyStaffSalary(member: HomeStaffMember, monthKey: string) {
  const defaultDays = getCalendarDaysInMonth(monthKey);
  const workingDays = Math.max(
    1,
    member.workingDaysPerMonth && member.workingDaysPerMonth > 0
      ? member.workingDaysPerMonth
      : defaultDays
  );
  const perDayRate = (member.monthlySalary || 0) / workingDays;
  const monthLeaves = (member.leaveRecords || []).filter((l) => l.date.startsWith(monthKey));

  let paidLeaveDays = 0;
  let deductedLeaveDays = 0;
  let sickDays = 0;
  let plannedDays = 0;

  for (const l of monthLeaves) {
    const weight = l.type === 'half_day' ? 0.5 : 1;
    if (l.type === 'sick') sickDays += weight;
    if (l.type === 'planned') plannedDays += weight;
    if (l.salaryImpact === 'included') {
      paidLeaveDays += weight;
    } else {
      deductedLeaveDays += weight;
    }
  }

  const allowedPaid = member.allowedPaidLeavesPerMonth ?? 2;
  const extraUnpaidFromPaidBucket = Math.max(0, paidLeaveDays - allowedPaid);
  const totalBillableDeductionDays = deductedLeaveDays + extraUnpaidFromPaidBucket;
  const deductionAmount = Math.round(totalBillableDeductionDays * perDayRate);
  const netPayable = Math.max(0, Math.round((member.monthlySalary || 0) - deductionAmount));
  const totalLeaveDays = paidLeaveDays + deductedLeaveDays;
  const presentDays = Math.max(0, workingDays - totalLeaveDays);

  return {
    workingDays,
    perDayRate,
    monthLeaves,
    paidLeaveDays,
    deductedLeaveDays,
    sickDays,
    plannedDays,
    allowedPaid,
    totalBillableDeductionDays,
    deductionAmount,
    netPayable,
    presentDays,
  };
}

export const LEAVE_LABELS: Record<StaffLeaveType, string> = {
  sick: 'Sick Leave',
  planned: 'Planned Leave',
  unplanned: 'Unplanned',
  half_day: 'Half Day (0.5d)',
};

