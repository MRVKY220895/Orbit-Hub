import { describe, expect, it } from 'vitest';
import { getMonthKey, resolveMonthActionDate } from '../store';

describe('resolveMonthActionDate', () => {
  it('returns the exact current Date when monthKey matches today or is empty/invalid', () => {
    const now = new Date(2026, 11, 31, 18, 20, 15, 0);
    expect(resolveMonthActionDate('2026-12', now)).toBe(now);
    expect(resolveMonthActionDate(undefined, now)).toBe(now);
    expect(resolveMonthActionDate('', now)).toBe(now);
    expect(resolveMonthActionDate('bad-key', now)).toBe(now);
  });

  it('stamps future-month Runbook actions on the 1st of that month and keeps Dec clean', () => {
    const dec31 = new Date(2026, 11, 31, 18, 20, 10, 0);
    const salaryDate = resolveMonthActionDate('2027-01', dec31);
    expect(getMonthKey(salaryDate.toISOString())).toBe('2027-01');
    expect(salaryDate.getFullYear()).toBe(2027);
    expect(salaryDate.getMonth()).toBe(0);
    expect(salaryDate.getDate()).toBe(1);

    // Subsequent click 30s later stays strictly after salary (salary = 1st transaction of Jan)
    const dec31Later = new Date(2026, 11, 31, 18, 20, 40, 0);
    const transferDate = resolveMonthActionDate('2027-01', dec31Later);
    expect(transferDate.getTime()).toBeGreaterThan(salaryDate.getTime());
    expect(getMonthKey(transferDate.toISOString())).toBe('2027-01');
  });

  it('clamps early-morning local hours to 06:00+ so UTC date stays on the 1st of Jan too', () => {
    const justAfterMidnight = new Date(2026, 11, 31, 0, 15, 5, 0);
    const resolved = resolveMonthActionDate('2027-01', justAfterMidnight);
    expect(resolved.getDate()).toBe(1);
    expect(resolved.getHours()).toBeGreaterThanOrEqual(6);
    expect(resolved.getMinutes()).toBe(15);
    expect(resolved.getSeconds()).toBe(5);
  });

  it('stamps past-month actions on the last day of that month', () => {
    const dec31 = new Date(2026, 11, 31, 14, 0, 0, 0);
    const novDate = resolveMonthActionDate('2026-11', dec31);
    expect(getMonthKey(novDate.toISOString())).toBe('2026-11');
    expect(novDate.getDate()).toBe(30);
  });
});
