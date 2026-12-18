import type { HomeStaffMember, StaffLeaveType, SubscriptionItem } from '../../types';

export const formatMoney = (n: number, currency = 'INR') =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(n || 0);

export const monthlyEquivalent = (s: SubscriptionItem): number => {
  if (s.status !== 'active') return 0;
  switch (s.billingCycle) {
    case 'quarterly':
      return s.amount / 3;
    case 'half-yearly':
      return s.amount / 6;
    case 'yearly':
      return s.amount / 12;
    default:
      return s.amount;
  }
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

