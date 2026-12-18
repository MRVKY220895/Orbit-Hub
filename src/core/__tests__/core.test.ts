import { describe, it, expect } from 'vitest';
import { encryptVaultPayload, decryptVaultPayload } from '../vaultCrypto';
import { mergeFinanceDatabases } from '../../micro-apps/finance/store';
import {
  computeMonthlyStaffSalary,
  getCalendarDaysInMonth,
} from '../../micro-apps/finance/components/SubscriptionsStaffView';
import type { FinanceDatabase, HomeStaffMember } from '../../micro-apps/finance/types';

function makeMinimalDb(): FinanceDatabase {
  return {
    version: 3,
    currency: 'INR',
    accounts: [],
    transactions: [],
    budgets: [],
    goals: [],
    customCategories: [],
    archivedCategories: [],
    recurringBills: [],
    subscriptions: [],
    homeStaff: [],
    invoices: [],
    updatedAt: new Date().toISOString(),
  };
}

describe('Orbit Hub Core Security & Finance Logic', () => {
  it('encrypts and decrypts payloads with AES-256-GCM and rejects wrong passphrases', async () => {
    const secret = JSON.stringify({ accounts: [{ name: 'HDFC', balance: 125000 }] });
    const encrypted = await encryptVaultPayload(secret, 'StrongPassphrase#2026');
    expect(encrypted.encrypted).toBe(true);
    expect(encrypted.alg).toBe('AES-256-GCM');
    expect(encrypted.iterations).toBe(310_000);
    expect(encrypted.ciphertext).not.toContain('HDFC');

    const decrypted = await decryptVaultPayload(encrypted, 'StrongPassphrase#2026');
    expect(decrypted).toBe(secret);

    await expect(decryptVaultPayload(encrypted, 'WrongPassphrase')).rejects.toThrow();
  });

  it('calculates exact calendar days per month (28, 29, 30, 31) for Home Staff salary', () => {
    expect(getCalendarDaysInMonth('2025-02')).toBe(28);
    expect(getCalendarDaysInMonth('2024-02')).toBe(29);
    expect(getCalendarDaysInMonth('2026-04')).toBe(30);
    expect(getCalendarDaysInMonth('2026-01')).toBe(31);

    const staff: HomeStaffMember = {
      id: 'staff-1',
      name: 'Lakshmi',
      role: 'Cook',
      monthlySalary: 9300,
      payDay: 1,
      active: true,
      allowedPaidLeavesPerMonth: 2,
      payments: [],
      updatedAt: new Date().toISOString(),
      leaveRecords: [
        { id: 'l1', date: '2026-01-05', type: 'sick', salaryImpact: 'included' },
        { id: 'l2', date: '2026-01-12', type: 'unplanned', salaryImpact: 'deducted' },
        { id: 'l3', date: '2026-01-20', type: 'half_day', salaryImpact: 'deducted' },
      ],
    };

    // Jan 2026 has 31 days => 9300 / 31 = 300/day; 1.5 deducted days = 450 deducted => 8850 net
    const res = computeMonthlyStaffSalary(staff, '2026-01');
    expect(res.workingDays).toBe(31);
    expect(res.perDayRate).toBe(300);
    expect(res.paidLeaveDays).toBe(1);
    expect(res.deductedLeaveDays).toBe(1.5);
    expect(res.deductionAmount).toBe(450);
    expect(res.netPayable).toBe(8850);
  });

  it('preserves homeStaff, subscriptions, and invoices during mergeFinanceDatabases', () => {
    const now = new Date().toISOString();
    const local = makeMinimalDb();
    local.homeStaff = [
      {
        id: 's1',
        name: 'Maid',
        role: 'Maid / Housekeeping',
        monthlySalary: 5000,
        payDay: 5,
        active: true,
        payments: [],
        updatedAt: now,
      },
    ];
    local.subscriptions = [
      {
        id: 'sub1',
        name: 'Spotify',
        amount: 119,
        billingCycle: 'monthly',
        nextRenewalDate: '2026-02-01',
        category: 'News & Music',
        status: 'active',
        updatedAt: now,
      },
    ];
    local.invoices = [
      {
        id: 'inv1',
        invoiceNo: 'INV-001',
        vendor: 'Maid',
        category: 'Home Staff',
        amount: 5000,
        issueDate: '2026-01-31',
        status: 'paid',
        updatedAt: now,
      },
    ];

    const remote = makeMinimalDb();
    const merged = mergeFinanceDatabases(local, remote);
    expect(merged.homeStaff?.length).toBe(1);
    expect(merged.subscriptions?.length).toBe(1);
    expect(merged.invoices?.length).toBe(1);
  });
});
