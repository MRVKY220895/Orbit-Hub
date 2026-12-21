import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { APP_VERSION } from '../version';
import { formatMoney, getActiveCurrency, getCurrencyLocale, getCurrencySymbol, setActiveCurrency } from '../currency';
import { clearDiagnostics, getDiagnostics, logDiagnostic } from '../diagnostics';
import { estimateDataUrlBytes, isCompressibleImage } from '../imageCompress';
import { encryptVaultPayload, decryptVaultPayload } from '../vaultCrypto';
import { mergeFinanceDatabases } from '../../micro-apps/finance/store';
import {
  computeMonthlyStaffSalary,
  getCalendarDaysInMonth,
} from '../../micro-apps/finance/components/SubscriptionsStaffView';
import {
  PERMANENT_ADMIN_EMAIL,
  getProfileEffectiveRole,
  isConfiguredAdminProfile,
  isPrimaryCloudAdmin,
} from '../rbac';
import { applyItemOrder, mergeOrder } from '../tabOrder';
import {
  GENERIC_MASTER_TEMPLATE_ROWS,
  buildChecklistCsv,
  buildMasterSheetCsv,
  buildShareableChecklistUrl,
  formatQuantifiedQty,
  parseGroceryMasterSheetText,
  parseQuantifiedQty,
  resetItemsQuantities,
  seedToGroceryItems,
  upsertItemsByName,
} from '../../micro-apps/tasks/components/homeshop/groceryMaster';
import {
  cloneMasterItemForActive,
  mergeMissingFromMaster,
} from '../../micro-apps/tasks/components/homeshop/useMasterListActions';
import {
  buildShortShopUrl,
  generateShortShopId,
  mergeSharedItemsIntoPantry,
  selectNeedToBuyForLink,
  toSharedShopItems,
} from '../sharedShopSync';
import {
  countModulePayloadRecords,
  countSnapshotRecords,
  toCloudModuleDocId,
} from '../firebaseSync';
import type { FinanceDatabase, HomeStaffMember } from '../../micro-apps/finance/types';
import type { UserProfile } from '../types';

function makeMinimalDb(overrides: Partial<FinanceDatabase> = {}): FinanceDatabase {
  return {
    version: 3,
    currency: 'INR',
    accounts: [],
    transactions: [],
    budgets: [],
    customCategories: [],
    archivedCategories: [],
    recurringBills: [],
    subscriptions: [],
    homeStaff: [],
    invoices: [],
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function makeProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: 'prof_test',
    name: 'Test User',
    role: 'member',
    avatarColor: '#10B981',
    currency: 'INR',
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('Vault Encryption (AES-256-GCM + PBKDF2)', () => {
  it('encrypts/decrypts round-trip including Unicode/INR/emoji', async () => {
    const secret = JSON.stringify({ note: 'HDFC ₹1,25,000 🔐 தமிழ்' });
    const encrypted = await encryptVaultPayload(secret, 'StrongPassphrase#2026');
    expect(encrypted.encrypted).toBe(true);
    expect(encrypted.alg).toBe('AES-256-GCM');
    expect(encrypted.iterations).toBe(310_000);
    expect(encrypted.ciphertext).not.toContain('HDFC');

    const decrypted = await decryptVaultPayload(encrypted, 'StrongPassphrase#2026');
    expect(decrypted).toBe(secret);
  });

  it('rejects wrong passphrase and tampered ciphertext', async () => {
    const encrypted = await encryptVaultPayload({ secret: '42' }, 'CorrectPass#123');
    await expect(decryptVaultPayload(encrypted, 'WrongPass#123')).rejects.toThrow();

    const tampered = {
      ...encrypted,
      ciphertext: encrypted.ciphertext.slice(0, -2) + (encrypted.ciphertext.endsWith('AA') ? 'BB' : 'AA'),
    };
    await expect(decryptVaultPayload(tampered, 'CorrectPass#123')).rejects.toThrow();
  });
});

describe('Home Staff Salary & Calendar Math', () => {
  it('calculates exact calendar days per month (28, 29, 30, 31)', () => {
    expect(getCalendarDaysInMonth('2025-02')).toBe(28);
    expect(getCalendarDaysInMonth('2024-02')).toBe(29);
    expect(getCalendarDaysInMonth('2026-04')).toBe(30);
    expect(getCalendarDaysInMonth('2026-01')).toBe(31);
  });

  it('computes net salary with paid quota, excess paid overflow, and half-day deductions', () => {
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
        { id: 'l2', date: '2026-01-06', type: 'planned', salaryImpact: 'included' },
        { id: 'l3', date: '2026-01-07', type: 'sick', salaryImpact: 'included' }, // 3rd paid exceeds quota 2 => 1d cut
        { id: 'l4', date: '2026-01-12', type: 'unplanned', salaryImpact: 'deducted' },
        { id: 'l5', date: '2026-01-20', type: 'half_day', salaryImpact: 'deducted' },
      ],
    };

    // Jan 2026 = 31 days => 9300 / 31 = 300/day
    // Paid quota = 2, paid = 3 => 1 extra deducted + 1.5 deducted = 2.5 days * 300 = 750 deducted => 8550 net
    const res = computeMonthlyStaffSalary(staff, '2026-01');
    expect(res.workingDays).toBe(31);
    expect(res.perDayRate).toBe(300);
    expect(res.totalBillableDeductionDays).toBe(2.5);
    expect(res.deductionAmount).toBe(750);
    expect(res.netPayable).toBe(8550);
  });
});

describe('Finance Merge & Zero Data-Loss Guards', () => {
  it('preserves homeStaff, subscriptions, and invoices during mergeFinanceDatabases', () => {
    const olderTs = '2026-12-20T10:00:00.000Z';
    const newerTs = '2026-12-20T10:00:01.000Z';
    const local = makeMinimalDb({
      updatedAt: olderTs,
      homeStaff: [
        {
          id: 's1',
          name: 'Maid',
          role: 'Maid / Housekeeping',
          monthlySalary: 5000,
          payDay: 5,
          active: true,
          payments: [],
          updatedAt: olderTs,
        },
      ],
      subscriptions: [
        {
          id: 'sub1',
          name: 'Spotify',
          amount: 119,
          billingCycle: 'monthly',
          nextRenewalDate: '2026-02-01',
          category: 'News & Music',
          status: 'active',
          updatedAt: olderTs,
        },
      ],
      invoices: [
        {
          id: 'inv1',
          invoiceNo: 'INV-001',
          vendor: 'Maid',
          category: 'Home Staff',
          amount: 5000,
          issueDate: '2026-01-31',
          status: 'paid',
          updatedAt: olderTs,
        },
      ],
    });

    // Even when remote is a newer empty shell (same-ms or +1s race), populated local lists are preserved.
    const remote = makeMinimalDb({ updatedAt: newerTs });
    const merged = mergeFinanceDatabases(local, remote);
    expect(merged.homeStaff?.length).toBe(1);
    expect(merged.subscriptions?.length).toBe(1);
    expect(merged.invoices?.length).toBe(1);
  });

  it('never lets a newer EMPTY local DB overwrite populated remote envelopes, wealth, or recurring bills', () => {
    const oldTs = '2026-01-01T00:00:00.000Z';
    const newTs = '2026-12-18T12:00:00.000Z';
    const emptyLocal = makeMinimalDb({
      updatedAt: newTs,
      transactions: [],
      recurringBills: [],
      paydayPlan: {
        hubAccount: '',
        contributors: [],
        envelopes: [],
        completedTransfers: {},
        completedTimestamps: {},
        monthlyOverrides: {},
        updatedAt: newTs,
      },
      wealthProfile: {
        householdName: 'Empty',
        members: [],
        expectedSipReturnPct: 12,
        sips: [],
        assets: [],
        liabilities: [],
        insurances: [],
        updatedAt: newTs,
      },
    });
    const populatedRemote = makeMinimalDb({
      updatedAt: oldTs,
      transactions: [
        {
          id: 'tx1',
          displayTime: 'Jan 01, 2026 12:00 PM',
          type: 'expense',
          amount: 500,
          account: 'HDFC',
          category: 'Food',
          notes: 'Lunch',
          timestamp: oldTs,
          updatedAt: oldTs,
        },
      ],
      recurringBills: [
        {
          id: 'b1',
          name: 'Internet',
          account: 'HDFC',
          category: 'Bills',
          amount: 999,
          frequency: 'monthly',
          anchorMonth: 1,
          dueDay: 5,
          paidMonths: {},
          updatedAt: oldTs,
        },
      ],
      paydayPlan: {
        hubAccount: 'HDFC',
        contributors: [],
        envelopes: [
          {
            id: 'e1',
            label: 'Rent',
            account: 'HDFC',
            category: 'Bills',
            amount: 15000,
            mode: 'stay',
          },
        ],
        completedTransfers: {},
        completedTimestamps: {},
        monthlyOverrides: {},
        updatedAt: oldTs,
      },
      wealthProfile: {
        householdName: 'Vignesh',
        members: [],
        expectedSipReturnPct: 12,
        sips: [],
        assets: [
          {
            id: 'a1',
            name: 'Digital Gold',
            assetClass: 'Gold',
            owner: 'Vignesh',
            investedAmount: 20000,
            currentValue: 25000,
          },
        ],
        liabilities: [],
        insurances: [
          {
            id: 'i1',
            name: 'Term Life',
            kind: 'Term Life',
            provider: 'Max Life',
            coveredPerson: 'Vignesh',
            sumAssured: 10000000,
            annualPremium: 12000,
            renewalMonth: 'Jan',
          },
        ],
        updatedAt: oldTs,
      },
    });

    const merged = mergeFinanceDatabases(emptyLocal, populatedRemote);
    expect(merged.transactions.length).toBe(1);
    expect(merged.recurringBills?.length).toBe(1);
    expect(merged.paydayPlan?.envelopes.length).toBe(1);
    expect(merged.wealthProfile?.assets.length).toBe(1);
    expect(merged.wealthProfile?.insurances.length).toBe(1);
  });

  it('merges divergent Desktop vs Web finance edits bidirectionally even when local updatedAt is newer', () => {
    const tBase = '2026-12-21T08:00:00.000Z';
    const tWebEdit = '2026-12-21T08:05:00.000Z';
    const tDesktopTouch = '2026-12-21T08:10:00.000Z';

    const desktopOlderDataNewerTimestamp = makeMinimalDb({
      updatedAt: tDesktopTouch,
      accounts: [
        { name: 'Airtel', openingBalance: 13253.53, color: '#F43F5E', group: 'bank', updatedAt: tBase },
      ],
      transactions: [
        {
          id: 'tx_existing',
          displayTime: 'Dec 21, 2026 8:00 AM',
          type: 'expense',
          amount: 3212.2,
          account: 'Airtel',
          category: 'Bills',
          subCategory: 'Internet / Wi-Fi',
          notes: 'Internet',
          timestamp: tBase,
          updatedAt: tBase,
        },
        {
          id: 'tx_desktop_only',
          displayTime: 'Dec 21, 2026 8:10 AM',
          type: 'expense',
          amount: 50,
          account: 'Airtel',
          category: 'Food',
          notes: 'Tea',
          timestamp: tDesktopTouch,
          updatedAt: tDesktopTouch,
        },
      ],
      paydayPlan: {
        hubAccount: 'Airtel',
        contributors: [],
        envelopes: [
          { id: 'env_net', label: 'Internet', account: 'Airtel', category: 'Bills', subCategory: 'Internet / Wi-Fi', amount: 1000, mode: 'stay' },
        ],
        completedTransfers: {},
        completedTimestamps: {},
        monthlyOverrides: {},
        updatedAt: tBase,
      },
    });

    const webNewerDataOlderTopTimestamp = makeMinimalDb({
      updatedAt: tWebEdit,
      accounts: [
        {
          name: 'Airtel',
          openingBalance: 13253.53,
          color: '#F43F5E',
          group: 'bank',
          unallocatedPolicy: 'keep_unallocated',
          updatedAt: tWebEdit,
        },
      ],
      transactions: [
        {
          id: 'tx_existing',
          displayTime: 'Dec 21, 2026 8:00 AM',
          type: 'expense',
          amount: 3212.2,
          account: 'Airtel',
          category: 'Bills',
          subCategory: 'Internet / Wi-Fi',
          notes: 'Internet',
          timestamp: tBase,
          updatedAt: tBase,
        },
        {
          id: 'tx_sewage',
          displayTime: 'Dec 21, 2026 8:05 AM',
          type: 'expense',
          amount: 1500,
          account: 'Airtel',
          category: 'Bills',
          subCategory: 'Sewage / Water',
          notes: 'Sewage',
          timestamp: tWebEdit,
          updatedAt: tWebEdit,
        },
      ],
      paydayPlan: {
        hubAccount: 'Airtel',
        contributors: [],
        envelopes: [
          {
            id: 'env_net',
            label: 'Internet',
            account: 'Airtel',
            category: 'Bills',
            subCategory: 'Internet / Wi-Fi',
            amount: 1000,
            startingBalance: 2000,
            mode: 'stay',
          },
        ],
        completedTransfers: {},
        completedTimestamps: {},
        monthlyOverrides: {},
        updatedAt: tWebEdit,
      },
    });

    const mergedDesktop = mergeFinanceDatabases(desktopOlderDataNewerTimestamp, webNewerDataOlderTopTimestamp);
    const mergedWeb = mergeFinanceDatabases(webNewerDataOlderTopTimestamp, desktopOlderDataNewerTimestamp);

    for (const m of [mergedDesktop, mergedWeb]) {
      expect(m.transactions.map((t) => t.id).sort()).toEqual(['tx_desktop_only', 'tx_existing', 'tx_sewage']);
      expect(m.accounts.find((a) => a.name === 'Airtel')?.unallocatedPolicy).toBe('keep_unallocated');
      expect(m.paydayPlan?.envelopes.find((e) => e.id === 'env_net')?.startingBalance).toBe(2000);
    }
    expect(mergedDesktop.transactions.map((t) => t.id)).toEqual(mergedWeb.transactions.map((t) => t.id));
  });
});

describe('Strict Dual-Check RBAC', () => {
  const adminCloud = {
    uid: 'u1',
    email: PERMANENT_ADMIN_EMAIL,
    displayName: 'Vignesh R',
    emailVerified: true,
  };
  const unverifiedAdminCloud = { ...adminCloud, emailVerified: false };
  const memberCloud = {
    uid: 'u2',
    email: 'tester@example.com',
    displayName: 'Tester',
    emailVerified: true,
  };

  it('never grants Admin to newly created member profiles even under Primary Admin cloud login', () => {
    const newProfile = makeProfile({ name: 'tse', role: 'member' });
    const configuredAdmin = makeProfile({ name: 'Vignesh R', role: 'admin' });

    expect(isPrimaryCloudAdmin(adminCloud)).toBe(true);
    expect(isPrimaryCloudAdmin(unverifiedAdminCloud)).toBe(false);
    expect(isConfiguredAdminProfile(newProfile)).toBe(false);
    expect(isConfiguredAdminProfile(configuredAdmin)).toBe(true);

    expect(getProfileEffectiveRole(newProfile, adminCloud)).toBe('member');
    expect(getProfileEffectiveRole(configuredAdmin, adminCloud)).toBe('admin');
    expect(getProfileEffectiveRole(configuredAdmin, unverifiedAdminCloud)).toBe('local');
    expect(getProfileEffectiveRole(configuredAdmin, memberCloud)).toBe('member');
  });
});

describe('Tab Order & Delta Sync Helpers', () => {
  it('merges saved order while dropping deleted IDs and appending newly added IDs', () => {
    expect(mergeOrder(['c', 'removed', 'a'], ['a', 'b', 'c', 'd'])).toEqual(['c', 'a', 'b', 'd']);
    const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(applyItemOrder(items, ['c', 'a', 'b']).map((x) => x.id)).toEqual(['c', 'a', 'b']);
  });

  it('sanitizes cloud delta module IDs and accurately scores populated snapshots', () => {
    const docId = toCloudModuleDocId('prof_mxne4nca_mvg7::finance');
    expect(docId).toMatch(/^mod_[a-zA-Z0-9_-]{1,64}$/);
    expect(docId).toBe('mod_prof_mxne4nca_mvg7__finance');

    expect(countModulePayloadRecords({ transactions: [{ id: 1 }], accounts: [{ id: 1 }] })).toBe(8);
    expect(countModulePayloadRecords({})).toBe(0);
    expect(
      countSnapshotRecords(JSON.stringify({ microApps: [{ appId: 'p::finance', payload: { transactions: [{}] } }] }))
    ).toBe(5);
    expect(countSnapshotRecords('not-json')).toBe(0);
  });
});

describe('Release Integrity & CSP Compliance', () => {
  it('keeps APP_VERSION synced with package.json', () => {
    const pkg = JSON.parse(readFileSync(resolve(process.cwd(), 'package.json'), 'utf8')) as { version: string };
    expect(APP_VERSION).toBe(pkg.version);
  });

  it('serves Keep-Awake Mini popup as a strict CSP-safe external script', () => {
    const html = readFileSync(resolve(process.cwd(), 'public/keep-awake.html'), 'utf8');
    expect(html).toContain('<script src="./keep-awake.js" defer></script>');
    // Ensure zero inline executable script blocks
    const scriptTags = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
    expect(scriptTags.length).toBe(1);
    expect(scriptTags[0][1]).toMatch(/src="\.\/keep-awake\.js"/);
    expect(scriptTags[0][2].trim()).toBe('');
  });

  it('correctly classifies compressible images and estimates base64 payload bytes', () => {
    expect(isCompressibleImage('image/jpeg')).toBe(true);
    expect(isCompressibleImage('image/png')).toBe(true);
    expect(isCompressibleImage('image/webp')).toBe(true);
    expect(isCompressibleImage('application/pdf')).toBe(false);
    expect(isCompressibleImage('image/svg+xml')).toBe(false);
    expect(isCompressibleImage('audio/mpeg')).toBe(false);
    expect(estimateDataUrlBytes('data:image/png;base64,QUJD')).toBe(3);
    expect(estimateDataUrlBytes('data:image/png;base64,QUI=')).toBe(2);
  });

  it('ships valid macOS icon.icns and Windows icon.ico binaries', () => {
    const icns = readFileSync(resolve(process.cwd(), 'build/icon.icns'));
    expect(icns.subarray(0, 4).toString('ascii')).toBe('icns');
    expect(icns.readUInt32BE(4)).toBe(icns.length);
    const ico = readFileSync(resolve(process.cwd(), 'build/icon.ico'));
    expect(ico.length).toBeGreaterThan(100);
  });
});

describe('Multi-Currency Formatting & Diagnostics Ring Buffer', () => {
  it('formats INR/USD/EUR/JPY accurately and tracks active profile currency', () => {
    setActiveCurrency('INR');
    expect(getActiveCurrency()).toBe('INR');
    expect(getCurrencySymbol()).toBe('₹');
    expect(getCurrencyLocale()).toBe('en-IN');
    expect(formatMoney(125000, 'INR', { decimals: 0 })).toBe('₹1,25,000');
    expect(formatMoney(150000, 'INR', { compact: true })).toBe('₹1.50L');

    expect(formatMoney(1250.5, 'USD')).toBe('$1,250.50');
    expect(formatMoney(2500000, 'USD', { compact: true })).toBe('$2.50M');
    expect(getCurrencySymbol('EUR')).toBe('€');
    expect(getCurrencySymbol('GBP')).toBe('£');
    expect(formatMoney(5000, 'JPY')).toBe('¥5,000');

    setActiveCurrency('USD');
    expect(getActiveCurrency()).toBe('USD');
    setActiveCurrency('INR');
  });

  it('records and caps non-fatal diagnostics cleanly', () => {
    clearDiagnostics();
    for (let i = 0; i < 60; i++) {
      logDiagnostic('test.scope', new Error(`err-${i}`));
    }
    const list = getDiagnostics();
    expect(list.length).toBe(50);
    expect(list[0].message).toBe('err-10');
    expect(list[49].message).toBe('err-59');
    clearDiagnostics();
    expect(getDiagnostics().length).toBe(0);
  });
});

describe('Grocery Master Sheet Parser, Quantified Qty & Shareable Checklist', () => {
  it('ships a generic multi-user 6-row template with zero personal list hardcoding', () => {
    expect(GENERIC_MASTER_TEMPLATE_ROWS.length).toBe(6);
    expect(GENERIC_MASTER_TEMPLATE_ROWS.some((r) => r.category === 'Food')).toBe(true);
    expect(GENERIC_MASTER_TEMPLATE_ROWS.some((r) => r.category === 'Non Food')).toBe(true);
    expect(GENERIC_MASTER_TEMPLATE_ROWS.find((r) => r.name === 'Garbage Bags')?.qty).toBe('');
  });

  it('normalizes messy real-world quantity strings into unified qtyValue + qtyUnit', () => {
    expect(parseQuantifiedQty('5KG')).toEqual({ qtyValue: 5, qtyUnit: 'kg', qty: '5 kg' });
    expect(parseQuantifiedQty('400 gm')).toEqual({ qtyValue: 400, qtyUnit: 'g', qty: '400 g' });
    expect(parseQuantifiedQty('1/2 kg')).toEqual({ qtyValue: 0.5, qtyUnit: 'kg', qty: '0.5 kg' });
    expect(parseQuantifiedQty('13LTR')).toEqual({ qtyValue: 13, qtyUnit: 'L', qty: '13 L' });
    expect(parseQuantifiedQty('6 number')).toEqual({ qtyValue: 6, qtyUnit: 'nos', qty: '6 nos' });
    expect(parseQuantifiedQty('3 Packet')).toEqual({ qtyValue: 3, qtyUnit: 'pkt', qty: '3 pkt' });
    expect(parseQuantifiedQty('3 dozen')).toEqual({ qtyValue: 3, qtyUnit: 'doz', qty: '3 doz' });
    expect(parseQuantifiedQty('4 (100 grm)')).toEqual({ qtyValue: 4, qtyUnit: 'nos', qty: '4 (100 grm)' });
    expect(parseQuantifiedQty('')).toEqual({ qtyValue: undefined, qtyUnit: '', qty: '' });
    expect(formatQuantifiedQty(2.5, 'L')).toBe('2.5 L');
  });

  it('round-trips 5-column Master CSV, Checklist CSV, and TSV pasted from Excel', () => {
    const seeded = seedToGroceryItems();
    const csv = buildMasterSheetCsv(seeded);
    expect(csv).toContain('"Item","Quantity","Category","Pantry Status","Last checked on"');
    const reparsed = parseGroceryMasterSheetText(csv);
    expect(reparsed.length).toBe(6);
    expect(reparsed[0].qtyValue).toBe(5);
    expect(reparsed[0].qtyUnit).toBe('kg');

    const checkCsv = buildChecklistCsv(seeded);
    expect(checkCsv).toContain('"Done","Item","Quantity","Category","Pantry Status","Last checked on"');

    const tsv = [
      'Item\tQuantity\tCategory\tPantry Status\tLast checked on',
      'Flour\t2Kg\tFood\tNeed to check\t2026-12-19',
      'Soap\t3\tNon Food\tRunning Low\t',
      'Bags\t\tNon Food\tNot required\t2026-12-18',
    ].join('\n');
    const tsvParsed = parseGroceryMasterSheetText(tsv);
    expect(tsvParsed.length).toBe(3);
    expect(tsvParsed[0].qty).toBe('2 kg');
    expect(tsvParsed[1].qty).toBe('3 nos');
    expect(tsvParsed[1].stockStatus).toBe('running_low');
    expect(tsvParsed[2].qty).toBe('');
    expect(tsvParsed[2].stockStatus).toBe('not_required');
  });

  it('upserts by normalized name, resets qty blank or from master, builds shareable link, and counts sync records', () => {
    const master = seedToGroceryItems().slice(0, 2);
    const active = master.map((m) => ({ ...m, qty: '99 kg', qtyValue: 99, qtyUnit: 'kg' as const }));
    const blanked = resetItemsQuantities(active, 'blank', master, new Set([active[0].id]));
    expect(blanked[0].qty).toBe('');
    expect(blanked[0].qtyValue).toBeUndefined();
    expect(blanked[1].qty).toBe('99 kg');

    const restored = resetItemsQuantities(blanked, 'master', master);
    expect(restored[0].qty).toBe(master[0].qty);
    expect(restored[0].qtyUnit).toBe(master[0].qtyUnit);

    const added = upsertItemsByName(
      master,
      [{ ...master[0], name: '  RICE  ', qty: '10 kg', qtyValue: 10, qtyUnit: 'kg' }, { ...master[1], id: 'new2', name: 'Ghee', qty: '1 L', qtyValue: 1, qtyUnit: 'L' }],
      { overwriteFields: true }
    );
    expect(added.length).toBe(3);
    expect(added[0].qty).toBe('10 kg');
    expect(added[2].name).toBe('Ghee');

    const url = buildShareableChecklistUrl(added, 'Weekend Shop');
    expect(url).toMatch(/\/shop\.html(\?v=\d+)?#list=/);
    const shopHtml = readFileSync(resolve(process.cwd(), 'public/shop.html'), 'utf8');
    expect(shopHtml).toMatch(/<script src="\.\/shop\.js(\?v=[\d.]+)?" defer><\/script>/);
    expect(countModulePayloadRecords({ groceryItems: active, groceryMasterItems: master })).toBe(4);
  });

  it('creates unguessable short shopping IDs and merges phone edits, prices, and new items cleanly', () => {
    const id = generateShortShopId(8);
    expect(id).toMatch(/^[A-Za-z0-9]{8}$/);
    expect(buildShortShopUrl(id)).toMatch(/\/shop\.html\?v=\d+#s=[A-Za-z0-9]{8}$/);

    const seeded = seedToGroceryItems().slice(0, 2);
    const shared = toSharedShopItems(seeded);
    expect(shared.length).toBe(2);

    // Simulate phone user: changes qty/unit + price + checks item 0, clears price later, adds brand-new item
    const phoneEdited = [
      { ...shared[0], qv: 7, qu: 'kg' as const, q: '7 kg', p: 420, d: true },
      { ...shared[1], p: undefined, d: false },
      { id: 'new_1', n: 'Fresh Coriander', q: '1 pkt', qv: 1, qu: 'pkt' as const, c: 'Produce', p: 20, d: true },
    ];
    const { next, changed } = mergeSharedItemsIntoPantry(seeded, phoneEdited);
    expect(changed).toBe(true);
    expect(next.length).toBe(3);
    expect(next[0].name).toBe('Fresh Coriander');
    expect(next[0].estPrice).toBe(20);
    expect(next[0].stockStatus).toBe('in_pantry');

    const updatedFirst = next.find((x) => x.id === seeded[0].id)!;
    expect(updatedFirst.qty).toBe('7 kg');
    expect(updatedFirst.qtyValue).toBe(7);
    expect(updatedFirst.estPrice).toBe(420);
    expect(updatedFirst.checked).toBe(true);
    expect(updatedFirst.stockStatus).toBe('in_pantry');

    // Re-applying identical remote payload causes zero churn (prevents snapshot echo loops)
    const noop = mergeSharedItemsIntoPantry(next, phoneEdited);
    expect(noop.changed).toBe(false);

    // Clearing price on phone clears it cleanly in Orbit Hub
    const cleared = phoneEdited.map((it) => (it.id === seeded[0].id ? { ...it, p: undefined, d: false } : it));
    const afterClear = mergeSharedItemsIntoPantry(next, cleared);
    expect(afterClear.changed).toBe(true);
    const clearedFirst = afterClear.next.find((x) => x.id === seeded[0].id)!;
    expect(clearedFirst.estPrice).toBeUndefined();
    expect(clearedFirst.stockStatus).toBe('out_of_stock');

    // Only items with stockStatus === 'out_of_stock' ("Need to Buy") are included in the shared link
    const mixed = [
      { ...seeded[0], id: 'm1', name: 'Buy Me', stockStatus: 'out_of_stock' as const },
      { ...seeded[0], id: 'm2', name: 'Check Me', stockStatus: 'need_to_check' as const },
      { ...seeded[0], id: 'm3', name: 'Have It', stockStatus: 'in_pantry' as const },
      { ...seeded[0], id: 'm4', name: 'Running Low', stockStatus: 'running_low' as const },
      { ...seeded[0], id: 'm5', name: 'Skip Me', stockStatus: 'not_required' as const },
    ];
    expect(selectNeedToBuyForLink(mixed).map((i) => i.name)).toEqual(['Buy Me']);

    // Decoupled Master List <-> Active List: fresh IDs, clearing Active never mutates Master, 1-click re-add works
    const masterCopy = seedToGroceryItems().slice(0, 3);
    const activePartial = [{ ...cloneMasterItemForActive(masterCopy[0], 0), estPrice: 120 }];
    expect(activePartial[0].id).not.toBe(masterCopy[0].id);
    const merged = mergeMissingFromMaster(activePartial, masterCopy, { resetStatus: true });
    expect(merged.addedCount).toBe(2);
    expect(merged.next.length).toBe(3);
    expect(merged.next[0].estPrice).toBe(120); // Existing active row preserved
    expect(merged.next[1].stockStatus).toBe('need_to_check');
    expect(masterCopy.length).toBe(3); // Master untouched

    // Clearing active completely still restores all 3 items cleanly in 1 click
    const restoredAll = mergeMissingFromMaster([], masterCopy, { resetStatus: true });
    expect(restoredAll.addedCount).toBe(3);
    expect(restoredAll.next.length).toBe(3);
  });
});
