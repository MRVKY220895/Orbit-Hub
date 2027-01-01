import { loadMicroAppData, saveMicroAppData } from '../../core/db';
import { formatMoney, getActiveCurrency } from '../../core/currency';
import type {
  AccountMeta,
  BudgetEnvelopeItem,
  CategoryBudget,
  CategoryKind,
  FinanceDatabase,
  PaydayPlan,
  SavingsGoal,
  Transaction,
  WealthProfile,
} from './types';

export const FINANCE_APP_ID = 'finance';
const CURRENT_DB_VERSION = 3;

const STARTER_CATEGORIES = [
  'Salary',
  'Refunds',
  'Rent',
  'Grocery',
  'Food',
  'Bills',
  'Transport',
  'Health',
  'Entertainment',
  'Shopping',
  'Savings',
  'Others',
];

const ACCOUNT_PALETTE = [
  '#10B981',
  '#6366F1',
  '#F59E0B',
  '#06B6D4',
  '#EC4899',
  '#8B5CF6',
  '#F97316',
  '#14B8A6',
];

/** Infer 50/30/20 bucket (Need / Want / Savings) for any category */
export function inferCategoryKind(category: string, customKinds?: Record<string, CategoryKind>): CategoryKind {
  if (customKinds?.[category]) return customKinds[category];
  const c = category.trim().toLowerCase();
  if (
    c.includes('gold') ||
    c.includes('emergency') ||
    c.includes('saving') ||
    c.includes('sip') ||
    c.includes('mutual') ||
    c.includes('loan') ||
    c.includes('emi')
  ) {
    return 'savings';
  }
  if (
    c.includes('entertainment') ||
    c.includes('ott') ||
    c.includes('spotify') ||
    c.includes('hotel') ||
    c.includes('snack') ||
    c.includes('dress') ||
    c.includes('shopping') ||
    c.includes('others')
  ) {
    return 'want';
  }
  return 'need';
}

export function createDefaultWealthProfile(profileName = 'My Household'): WealthProfile {
  return {
    householdName: profileName,
    members: [{ name: profileName, role: 'Primary' }],
    expectedSipReturnPct: 12,
    sips: [],
    assets: [],
    liabilities: [],
    insurances: [],
    updatedAt: new Date().toISOString(),
  };
}

export function createDefaultGoals(): SavingsGoal[] {
  return [];
}

export function createDefaultPaydayPlan(profileName = 'Primary', defaultHub = ''): PaydayPlan {
  return {
    hubAccount: defaultHub,
    upiDailyLimit: 100000,
    transferSourceOverrides: {},
    contributors: [
      {
        id: 'primary',
        name: `${profileName} Salary`,
        sourceAccount: defaultHub,
        originalSalary: 0,
        budgetedShare: 0,
      },
    ],
    envelopes: [],
    completedTransfers: {},
    completedTimestamps: {},
    monthlyOverrides: {},
    updatedAt: new Date().toISOString(),
  };
}

export const DEFAULT_SUBCATEGORIES: Record<string, string[]> = {
  Food: ['Milk', 'Grocery', 'Veggies & Meat', 'Dining / Hotel', 'Snacks & Coffee'],
  Bills: ['Rent', 'Electricity', 'Internet / Wi-Fi', 'Sewage / Water', 'Gas', 'Phone Recharge', 'Loan / EMI'],
  Loan: ['Personal Loan', 'Home Loan', 'Vehicle Loan', 'Credit Card EMI'],
  Transport: ['Petrol / Fuel', 'Cab / Auto', 'Vehicle Service', 'Public Transit'],
  Health: ['Insurance', 'Medicine', 'Doctor / Hospital', 'Fitness'],
  Entertainment: ['Movies', 'OTT Subscriptions', 'Music / Spotify', 'Outings'],
  Shopping: ['Clothing', 'Electronics', 'Home Essentials', 'Gifts'],
  Family: ['Parents Support', 'Kids / School', 'Family Events'],
  Savings: ['Emergency Fund', 'Gold', 'Mutual Funds / SIP', 'Fixed Deposit'],
  Salary: ['Primary Salary', 'Bonus', 'Freelance / Refund'],
};

export function getEffectiveSubCategories(
  db: FinanceDatabase | null
): Record<string, string[]> {
  const map: Record<string, Set<string>> = {};
  const add = (parent: string, sub: string) => {
    const p = parent.trim();
    const s = sub.trim();
    if (!p || !s) return;
    if (!map[p]) map[p] = new Set();
    map[p].add(s);
  };

  for (const [p, subs] of Object.entries(DEFAULT_SUBCATEGORIES)) {
    for (const s of subs) add(p, s);
  }
  if (db?.subCategories) {
    for (const [p, subs] of Object.entries(db.subCategories)) {
      // If user explicitly configured a parent's subCategories, replace defaults for that parent
      map[p] = new Set(subs.filter(Boolean));
    }
  }
  if (db?.transactions) {
    for (const t of db.transactions) {
      if (!t.deletedAt && t.category && t.subCategory) {
        add(t.category, t.subCategory);
      }
    }
  }
  if (db?.paydayPlan?.envelopes) {
    for (const env of db.paydayPlan.envelopes) {
      if (env.category && env.subCategory) {
        add(env.category, env.subCategory);
      }
    }
  }

  const result: Record<string, string[]> = {};
  for (const [p, set] of Object.entries(map)) {
    result[p] = Array.from(set).sort((a, b) => a.localeCompare(b));
  }
  return result;
}

export function getEnvelopeMonthAmount(plan: PaydayPlan, envId: string, monthKey: string): number {
  const override = plan.monthlyOverrides?.[monthKey]?.[envId];
  if (override !== undefined) return override;
  const env = plan.envelopes.find((e) => e.id === envId);
  return env?.amount ?? 0;
}

export interface EnvelopeMatchOptions {
  /** Set of account names whose group === 'credit_card' (from db.accounts) */
  creditCardNames?: Set<string>;
  /** Full list of envelopes so an unlinked CC expense matches AT MOST ONE bank envelope */
  allEnvelopes?: BudgetEnvelopeItem[];
  /** Primary hub account (tie-breaker when multiple bank accounts hold matching buckets) */
  hubAccount?: string;
}

export function buildCreditCardNameSet(
  accounts?: Array<Pick<AccountMeta, 'name' | 'group'>>
): Set<string> | undefined {
  if (!accounts) return undefined;
  return new Set(accounts.filter((a) => a.group === 'credit_card').map((a) => a.name));
}

export function isCreditCardName(name: string, creditCardNames?: Set<string>): boolean {
  if (!name) return false;
  if (creditCardNames) return creditCardNames.has(name);
  return inferAccountGroup(name) === 'credit_card';
}

function matchesEnvelopeCategory(
  t: {
    category: string;
    subCategory?: string;
    notes?: string;
  },
  env: { category: string; subCategory?: string; label: string }
): boolean {
  const tCat = t.category.trim().toLowerCase();
  const tSub = (t.subCategory || '').trim().toLowerCase();
  const tNotes = (t.notes || '').trim().toLowerCase();
  const eCat = env.category.trim().toLowerCase();
  const eSub = (env.subCategory || '').trim().toLowerCase();
  const eLabel = env.label.trim().toLowerCase();

  // Case 1: Bucket is bound to a specific Sub-Category (e.g. Food › Milk, Bills › Gas)
  if (eSub) {
    if (tCat === eCat && tSub === eSub) return true;
    if (!tSub && (tCat === eSub || (eLabel && tCat === eLabel))) return true;
    if (!tSub && tCat === eCat && tNotes && (tNotes.includes(eSub) || (eLabel.length >= 3 && tNotes.includes(eLabel)))) {
      return true;
    }
    return false;
  }

  // Case 2: Whole-category bucket (e.g. label "Loan" + category "Loan", or label "Food" + category "Food")
  if (!eLabel || eLabel === eCat) {
    return tCat === eCat;
  }

  // Case 3: Unaligned bucket where label differs from category (e.g. label "Milk", category "Food", no subCategory)
  if (tSub) {
    return tSub === eLabel || eLabel.includes(tSub) || tSub.includes(eLabel);
  }
  if (tCat === eLabel) return true;
  if (tCat === eCat && tNotes && eLabel.length >= 3 && tNotes.includes(eLabel)) return true;
  return false;
}

/**
 * Resolves the SINGLE envelope (if any) funded by a transaction.
 * - Normal (Bank/Wallet/etc.) expense: strictly matches envelopes inside `t.account`.
 * - Credit Card expense: consumes the user's chosen `t.bucketAccount` (or '__none__' for Card Only),
 *   or automatically matches the best envelope directly on the card -> else across Bank/Wallet accounts
 *   (sub-category > hubAccount > label match). Guarantees zero double-counting across buckets!
 */
export function resolveEnvelopeForTransaction(
  t: {
    account: string;
    type: string;
    category: string;
    subCategory?: string;
    bucketAccount?: string;
    notes?: string;
    deletedAt?: string;
  },
  envelopes: BudgetEnvelopeItem[],
  options?: EnvelopeMatchOptions
): BudgetEnvelopeItem | null {
  if (t.deletedAt || t.type !== 'expense' || !envelopes.length) return null;
  if (t.bucketAccount === '__none__') return null;

  const onCard = isCreditCardName(t.account, options?.creditCardNames);
  const pickBest = (candidates: BudgetEnvelopeItem[]) => {
    if (candidates.length === 0) return null;
    if (candidates.length === 1) return candidates[0];
    const tCat = t.category.trim().toLowerCase();
    const tSub = (t.subCategory || '').trim().toLowerCase();
    return [...candidates].sort((a, b) => {
      const score = (e: BudgetEnvelopeItem) => {
        let s = 0;
        if (e.subCategory) s += 4;
        if (options?.hubAccount && e.account === options.hubAccount) s += 2;
        const lbl = e.label.trim().toLowerCase();
        if (lbl && (lbl === tCat || (tSub && lbl === tSub))) s += 1;
        return s;
      };
      return score(b) - score(a);
    })[0];
  };

  if (!onCard) {
    return pickBest(envelopes.filter((e) => e.account === t.account && matchesEnvelopeCategory(t, e)));
  }

  // Credit Card expense with explicit funding bucket account chosen
  if (t.bucketAccount) {
    return pickBest(
      envelopes.filter((e) => e.account === t.bucketAccount && matchesEnvelopeCategory(t, e))
    );
  }

  // Auto mode on Credit Card: prefer card's own bucket first, else best matching non-card bucket
  const onSameCard = pickBest(
    envelopes.filter((e) => e.account === t.account && matchesEnvelopeCategory(t, e))
  );
  if (onSameCard) return onSameCard;

  return pickBest(
    envelopes.filter(
      (e) =>
        !isCreditCardName(e.account, options?.creditCardNames) && matchesEnvelopeCategory(t, e)
    )
  );
}

/**
 * Unified Category + Sub-Category + Budget Bucket matcher (Credit-Card aware).
 * Strict on Sub-Category so unrelated buckets under the same parent category NEVER collide.
 */
export function doesTransactionMatchEnvelope(
  t: {
    account: string;
    type: string;
    category: string;
    subCategory?: string;
    bucketAccount?: string;
    notes?: string;
    deletedAt?: string;
  },
  env: { id?: string; account: string; category: string; subCategory?: string; label: string },
  options?: EnvelopeMatchOptions
): boolean {
  if (t.deletedAt || t.type !== 'expense') return false;
  if (t.bucketAccount === '__none__') return false;

  if (options?.allEnvelopes?.length) {
    const resolved = resolveEnvelopeForTransaction(t, options.allEnvelopes, options);
    if (!resolved) return false;
    if (env.id && resolved.id) return resolved.id === env.id;
    return (
      resolved.account === env.account &&
      resolved.category === env.category &&
      resolved.label === env.label &&
      (resolved.subCategory || '') === (env.subCategory || '')
    );
  }

  if (!matchesEnvelopeCategory(t, env)) return false;
  if (t.account === env.account) return true;
  if (isCreditCardName(t.account, options?.creditCardNames)) {
    if (t.bucketAccount) return env.account === t.bucketAccount;
    return !isCreditCardName(env.account, options?.creditCardNames);
  }
  return false;
}

const BUCKET_ALIGNMENT_RULES: Array<{ match: RegExp; category: string; subCategory?: string }> = [
  { match: /\b(gas)\b/i, category: 'Bills', subCategory: 'Gas' },
  { match: /\b(current|electric|electricity|eb bill)\b/i, category: 'Bills', subCategory: 'Electricity' },
  { match: /\b(internet|wi-?fi|broadband|fiber)\b/i, category: 'Bills', subCategory: 'Internet / Wi-Fi' },
  { match: /\b(sewage|water)\b/i, category: 'Bills', subCategory: 'Sewage / Water' },
  { match: /\b(phone|mobile|recharge)\b/i, category: 'Bills', subCategory: 'Phone Recharge' },
  { match: /\b(rent|house rent)\b/i, category: 'Bills', subCategory: 'Rent' },
  { match: /\b(milk)\b/i, category: 'Food', subCategory: 'Milk' },
  { match: /\b(grocer|grocery)\b/i, category: 'Food', subCategory: 'Grocery' },
  { match: /\b(veggie|vegetable|meat|chicken|fish)\b/i, category: 'Food', subCategory: 'Veggies & Meat' },
  { match: /\b(dining|hotel|restaurant|swiggy|zomato)\b/i, category: 'Food', subCategory: 'Dining / Hotel' },
  { match: /\b(snack|coffee|tea)\b/i, category: 'Food', subCategory: 'Snacks & Coffee' },
  { match: /\b(petrol|fuel|diesel)\b/i, category: 'Transport', subCategory: 'Petrol / Fuel' },
  { match: /\b(ott|netflix|spotify|prime|hotstar)\b/i, category: 'Entertainment', subCategory: 'OTT Subscriptions' },
  { match: /\b(insurance)\b/i, category: 'Health', subCategory: 'Insurance' },
  { match: /\b(loan|emi)\b/i, category: 'Loan' },
];

/**
 * Automatically aligns legacy buckets that had no subCategory set so each bucket
 * maps cleanly to its exact Category + Sub-Category (and registers its subCategory).
 */
export function alignEnvelopesWithSubCategories(db: FinanceDatabase): { db: FinanceDatabase; changed: boolean } {
  if (!db.paydayPlan?.envelopes?.length) return { db, changed: false };
  let changed = false;
  const nextEnvelopes = db.paydayPlan.envelopes.map((env) => {
    if (env.subCategory) return env;
    const label = env.label.trim();
    const cat = env.category.trim();
    if (!label || label.toLowerCase() === cat.toLowerCase()) return env;

    // Check known keyword rules first
    for (const rule of BUCKET_ALIGNMENT_RULES) {
      if (rule.match.test(label)) {
        changed = true;
        return {
          ...env,
          category: rule.category,
          subCategory: rule.subCategory,
        };
      }
    }

    // For custom buckets (e.g. "Family Support", "Cloud Storage", "Emergency Fund"),
    // bind subCategory = label under its parent category so it never collides with sibling buckets
    changed = true;
    return {
      ...env,
      subCategory: label,
    };
  });

  if (!changed) return { db, changed: false };
  return {
    changed: true,
    db: {
      ...db,
      paydayPlan: {
        ...db.paydayPlan,
        envelopes: nextEnvelopes,
      },
    },
  };
}

export type BucketStatusKind = 'ok' | 'saved_pool' | 'sinking_covered' | 'over';

/**
 * Resolves whether a budget bucket accumulates unspent balances month-to-month.
 * Tri-state inheritance: explicit bucket override (`true`/`false`) beats the account's
 * `defaultRollover`, which itself defaults to `true` for backward compatibility.
 */
export function resolveEffectiveRollover(
  env: Pick<BudgetEnvelopeItem, 'rollover' | 'account'>,
  accounts?: Array<Pick<AccountMeta, 'name' | 'defaultRollover'>>
): boolean {
  if (env.rollover !== undefined) return env.rollover;
  const acc = accounts?.find((a) => a.name === env.account);
  return acc?.defaultRollover ?? true;
}

export function computeEnvelopeMonthStatus(
  plan: PaydayPlan,
  envId: string,
  monthKey: string,
  allTransactions: Transaction[],
  accounts?: Array<Pick<AccountMeta, 'name' | 'group' | 'defaultRollover'>>
): {
  allocated: number;
  carryIn: number;
  spent: number;
  viaCardSpent: number;
  remaining: number;
  pct: number;
  cycleMonths: 1 | 2 | 3 | 6 | 12;
  cycleTarget: number;
  poolTotal: number;
  statusKind: BucketStatusKind;
  effectiveRollover: boolean;
  excludedCarryIn: number;
  excludedStartingBalance: number;
} {
  const env = plan.envelopes.find((e) => e.id === envId);
  if (!env) {
    return {
      allocated: 0,
      carryIn: 0,
      spent: 0,
      viaCardSpent: 0,
      remaining: 0,
      pct: 0,
      cycleMonths: 1,
      cycleTarget: 0,
      poolTotal: 0,
      statusKind: 'ok',
      effectiveRollover: true,
      excludedCarryIn: 0,
      excludedStartingBalance: 0,
    };
  }

  const effectiveRollover = resolveEffectiveRollover(env, accounts);
  const creditCardNames = buildCreditCardNameSet(accounts);
  const matchOpts: EnvelopeMatchOptions = {
    creditCardNames,
    allEnvelopes: plan.envelopes,
    hubAccount: plan.hubAccount,
  };
  const allocated = getEnvelopeMonthAmount(plan, envId, monthKey);
  const matchesEnv = (t: Transaction) => doesTransactionMatchEnvelope(t, env, matchOpts);

  let spent = 0;
  let viaCardSpent = 0;
  for (const t of allTransactions) {
    if (!matchesEnv(t)) continue;
    if (getMonthKey(t.timestamp) === monthKey) {
      spent += t.amount;
      if (t.account !== env.account && isCreditCardName(t.account, creditCardNames)) {
        viaCardSpent += t.amount;
      }
    }
  }
  viaCardSpent = Math.round(viaCardSpent * 100) / 100;

  // Compute prior months' unspent carry-in (up to 12 prior active months) and manual startingBalance
  const rawStarting = env.startingBalance || 0;
  let rawPriorCarry = 0;
  const txnMonths = new Set<string>();
  for (const t of allTransactions) {
    if (!t.deletedAt) txnMonths.add(getMonthKey(t.timestamp));
  }
  const [y, m] = monthKey.split('-').map(Number);
  for (let offset = 1; offset <= 12; offset++) {
    const prevDate = new Date(y, (m || 1) - 1 - offset, 1);
    const pmKey = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
    const hasOverride = plan.monthlyOverrides?.[pmKey]?.[envId] !== undefined;
    if (!txnMonths.has(pmKey) && !hasOverride) continue;
    const pAlloc = getEnvelopeMonthAmount(plan, envId, pmKey);
    let pSpent = 0;
    for (const t of allTransactions) {
      if (!matchesEnv(t)) continue;
      if (getMonthKey(t.timestamp) === pmKey) pSpent += t.amount;
    }
    rawPriorCarry += pAlloc - pSpent;
  }

  // When effectiveRollover is OFF, skip BOTH prior unspent carryIn AND saved startingBalance (never deleted)
  const carryIn = effectiveRollover ? Math.max(0, Math.round((rawStarting + rawPriorCarry) * 100) / 100) : 0;
  const excludedStartingBalance = effectiveRollover ? 0 : Math.max(0, Math.round(rawStarting * 100) / 100);
  const excludedCarryIn = effectiveRollover ? 0 : Math.max(0, Math.round(rawPriorCarry * 100) / 100);

  const totalAvailable = Math.round((allocated + carryIn) * 100) / 100;
  const cycleMonths: 1 | 2 | 3 | 6 | 12 = env.cycleMonths && env.cycleMonths > 1 ? env.cycleMonths : 1;
  const cycleTarget = Math.round(allocated * cycleMonths * 100) / 100;
  const effectiveCap = Math.max(totalAvailable, cycleMonths > 1 ? cycleTarget : 0);
  const remaining = Math.round((totalAvailable - spent) * 100) / 100;
  const pct = effectiveCap > 0 ? (spent / effectiveCap) * 100 : 0;

  let statusKind: BucketStatusKind = 'ok';
  if (spent > totalAvailable) {
    // Paying a multi-month bill (e.g. ₹6,000 for 6-month Internet saved at ₹1,000/mo) is NOT over limit!
    if (cycleMonths > 1 && spent <= cycleTarget) {
      statusKind = 'sinking_covered';
    } else {
      statusKind = 'over';
    }
  } else if (spent > allocated && (carryIn > 0 || effectiveRollover)) {
    // Spent above this month's deposit, cleanly covered by accumulated prior-month pool!
    statusKind = 'saved_pool';
  }

  return {
    allocated,
    carryIn,
    spent,
    viaCardSpent,
    remaining,
    pct,
    cycleMonths,
    cycleTarget,
    poolTotal: totalAvailable,
    statusKind,
    effectiveRollover,
    excludedCarryIn,
    excludedStartingBalance,
  };
}

export function inferAccountGroup(name: string): AccountMeta['group'] {
  const lower = name.toLowerCase();
  if (
    !lower.includes('debit') &&
    (lower.includes('credit') ||
      lower.includes('rupay') ||
      lower.includes('visa') ||
      lower.includes('mastercard') ||
      lower.includes('amex') ||
      /\bcc\b/.test(lower) ||
      lower.includes('card'))
  ) {
    return 'credit_card';
  }
  if (lower.includes('loan')) return 'loan';
  if (lower.includes('saving') || lower.includes('emergency')) return 'savings';
  if (lower.includes('wallet') || lower.includes('paytm') || lower.includes('cash')) return 'wallet';
  return 'bank';
}

export function resolveRenamedAccountName(
  name: string,
  renamedAccounts?: Record<string, { to: string; at: string }>
): string {
  if (!renamedAccounts) return name;
  let current = name;
  const seen = new Set<string>();
  while (renamedAccounts[current]?.to && !seen.has(current)) {
    seen.add(current);
    current = renamedAccounts[current].to;
  }
  return current;
}

export function extractAccountsFromTransactions(
  transactions: Transaction[],
  existing: AccountMeta[] = [],
  renamedAccounts?: Record<string, { to: string; at: string }>
): AccountMeta[] {
  const byName = new Map<string, AccountMeta>();
  for (const acc of existing) {
    byName.set(acc.name, acc);
  }
  const now = new Date().toISOString();
  let colorIdx = existing.length;

  for (const t of transactions) {
    if (t.deletedAt) continue;
    const names = [t.account, t.toAccount].filter((n): n is string => Boolean(n && n.trim()));
    for (const rawName of names) {
      const name = resolveRenamedAccountName(rawName, renamedAccounts);
      if (!byName.has(name)) {
        byName.set(name, {
          name,
          openingBalance: 0,
          color: ACCOUNT_PALETTE[colorIdx % ACCOUNT_PALETTE.length],
          group: inferAccountGroup(name),
          updatedAt: now,
        });
        colorIdx++;
      }
    }
  }
  return Array.from(byName.values());
}

/**
 * Clean-slate empty Finance database for any new user profile
 */
export function createEmptyFinanceDB(profileName = 'My Workspace', currency = 'INR'): FinanceDatabase {
  return {
    version: CURRENT_DB_VERSION,
    currency,
    transactions: [],
    accounts: [],
    budgets: [],
    customCategories: [...STARTER_CATEGORIES],
    archivedCategories: [],
    categoryKinds: {},
    customCategoryIcons: {},
    customAccountIcons: {},
    paydayPlan: createDefaultPaydayPlan(profileName, ''),
    goals: [],
    wealthProfile: createDefaultWealthProfile(profileName),
    updatedAt: new Date().toISOString(),
  };
}

export async function loadFinanceDB(
  profileId: string,
  profileName = 'My Workspace',
  currency = 'INR'
): Promise<FinanceDatabase> {
  const existing = await loadMicroAppData<FinanceDatabase>(profileId, FINANCE_APP_ID);
  if (existing && Array.isArray(existing.transactions)) {
    const aligned = alignEnvelopesWithSubCategories(existing);
    if (aligned.changed) {
      await saveMicroAppData(profileId, FINANCE_APP_ID, aligned.db);
      return aligned.db;
    }
    return existing;
  }

  // Brand-new profile: return a blank in-memory shell without stamping/persisting
  // a newer timestamp that could block incoming cloud deltas during initial sync.
  return createEmptyFinanceDB(profileName, currency);
}

export async function saveFinanceDB(profileId: string, db: FinanceDatabase): Promise<FinanceDatabase> {
  const next: FinanceDatabase = {
    ...db,
    updatedAt: new Date().toISOString(),
  };
  await saveMicroAppData(profileId, FINANCE_APP_ID, next);
  return next;
}

export function mergeFinanceDatabases(local: FinanceDatabase, remote: FinanceDatabase): FinanceDatabase {
  const txnMap = new Map<string, Transaction>();
  for (const t of local.transactions) txnMap.set(t.id, t);
  for (const t of remote.transactions) {
    const existing = txnMap.get(t.id);
    if (!existing || new Date(t.updatedAt).getTime() > new Date(existing.updatedAt).getTime()) {
      txnMap.set(t.id, t);
    }
  }

  // Merge account rename tombstones (latest rename timestamp per old account name wins)
  const renamedAccounts: Record<string, { to: string; at: string }> = {};
  for (const [k, v] of Object.entries(remote.renamedAccounts || {})) {
    if (v?.to && v?.at) renamedAccounts[k] = v;
  }
  for (const [k, v] of Object.entries(local.renamedAccounts || {})) {
    if (!v?.to || !v?.at) continue;
    const prev = renamedAccounts[k];
    if (!prev || new Date(v.at).getTime() >= new Date(prev.at).getTime()) {
      renamedAccounts[k] = v;
    }
  }
  const hasRenames = Object.keys(renamedAccounts).length > 0;

  const accMap = new Map<string, AccountMeta>();
  for (const a of local.accounts) accMap.set(a.name, a);
  for (const a of remote.accounts) {
    const existing = accMap.get(a.name);
    if (!existing || new Date(a.updatedAt).getTime() > new Date(existing.updatedAt).getTime()) {
      accMap.set(a.name, a);
    }
  }
  // Drop ghost old accounts superseded by a rename tombstone so Cloud Sync NEVER resurrects them
  if (hasRenames) {
    for (const [oldName, info] of Object.entries(renamedAccounts)) {
      const targetName = resolveRenamedAccountName(oldName, renamedAccounts);
      if (targetName === oldName) continue;
      const oldAcc = accMap.get(oldName);
      if (!oldAcc) continue;
      const renameMs = new Date(info.at).getTime();
      const oldMs = new Date(oldAcc.updatedAt || 0).getTime();
      if (oldMs <= renameMs) {
        if (!accMap.has(targetName)) {
          accMap.set(targetName, { ...oldAcc, name: targetName, deletedAt: undefined, updatedAt: info.at });
        }
        accMap.delete(oldName);
      }
    }
  }

  const budgetMap = new Map<string, CategoryBudget>();
  for (const b of local.budgets) budgetMap.set(b.category, b);
  for (const b of remote.budgets) {
    const existing = budgetMap.get(b.category);
    if (!existing || new Date(b.updatedAt).getTime() > new Date(existing.updatedAt).getTime()) {
      budgetMap.set(b.category, b);
    }
  }

  const mergedTxns = Array.from(txnMap.values())
    .map((t) => {
      if (!hasRenames) return t;
      const txMs = new Date(t.updatedAt || 0).getTime();
      const renAcc = renamedAccounts[t.account];
      const renTo = t.toAccount ? renamedAccounts[t.toAccount] : undefined;
      const nextAcc =
        renAcc && txMs <= new Date(renAcc.at).getTime()
          ? resolveRenamedAccountName(t.account, renamedAccounts)
          : t.account;
      const nextTo =
        t.toAccount && renTo && txMs <= new Date(renTo.at).getTime()
          ? resolveRenamedAccountName(t.toAccount, renamedAccounts)
          : t.toAccount;
      if (nextAcc === t.account && nextTo === t.toAccount) return t;
      return { ...t, account: nextAcc, toAccount: nextTo };
    })
    .sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime() ||
        a.id.localeCompare(b.id)
    );

  const mergedAccounts = extractAccountsFromTransactions(
    mergedTxns,
    Array.from(accMap.values()),
    hasRenames ? renamedAccounts : undefined
  ).sort((a, b) => a.name.localeCompare(b.name));
  const customCategories = Array.from(new Set([...(local.customCategories || []), ...(remote.customCategories || [])])).sort();
  const archivedCategories = Array.from(new Set([...(local.archivedCategories || []), ...(remote.archivedCategories || [])])).sort();

  // Timestamp-authoritative selection for deletable lists, EXCEPT when one side is a freshly initialized
  // empty shell (0 transactions and empty operational lists) — an empty device must NEVER wipe populated
  // bills, staff, subscriptions, invoices, split groups, envelopes, or wealth on the other side!
  const localTs = new Date(local.updatedAt || 0).getTime();
  const remoteTs = new Date(remote.updatedAt || 0).getTime();
  const hasTxns = (db: FinanceDatabase) => (db.transactions?.length || 0) > 0;
  const isEmptyShell = (db: FinanceDatabase) =>
    !hasTxns(db) &&
    (db.recurringBills?.length || 0) === 0 &&
    (db.subscriptions?.length || 0) === 0 &&
    (db.homeStaff?.length || 0) === 0 &&
    (db.invoices?.length || 0) === 0 &&
    (db.splitGroups?.length || 0) === 0 &&
    (db.splitContacts?.length || 0) === 0;
  const localIsEmptyFresh = !hasTxns(local) && hasTxns(remote);
  const remoteIsEmptyFresh = !hasTxns(remote) && hasTxns(local);
  const preferLocal =
    (isEmptyShell(remote) && !isEmptyShell(local)) ||
    (remoteIsEmptyFresh && isEmptyShell(remote))
      ? true
      : (isEmptyShell(local) && !isEmptyShell(remote)) || localIsEmptyFresh
      ? false
      : localTs >= remoteTs;

  const mergedSubCategories = preferLocal
    ? local.subCategories ?? remote.subCategories
    : remote.subCategories ?? local.subCategories;

  const mergedRecurringBills = preferLocal
    ? local.recurringBills ?? remote.recurringBills ?? []
    : remote.recurringBills ?? local.recurringBills ?? [];

  const mergedSplitGroups = preferLocal
    ? local.splitGroups ?? remote.splitGroups ?? []
    : remote.splitGroups ?? local.splitGroups ?? [];

  const mergedSplitContacts = preferLocal
    ? local.splitContacts ?? remote.splitContacts ?? []
    : remote.splitContacts ?? local.splitContacts ?? [];

  const mergedSubscriptions = preferLocal
    ? local.subscriptions ?? remote.subscriptions ?? []
    : remote.subscriptions ?? local.subscriptions ?? [];

  const mergedHomeStaff = preferLocal
    ? local.homeStaff ?? remote.homeStaff ?? []
    : remote.homeStaff ?? local.homeStaff ?? [];

  const mergedInvoices = preferLocal
    ? local.invoices ?? remote.invoices ?? []
    : remote.invoices ?? local.invoices ?? [];

  // Never let an empty default paydayPlan overwrite a populated one with envelopes
  const localEnvCount = local.paydayPlan?.envelopes?.length || 0;
  const remoteEnvCount = remote.paydayPlan?.envelopes?.length || 0;
  const mergedPaydayPlan =
    local.paydayPlan && remote.paydayPlan
      ? localEnvCount === 0 && remoteEnvCount > 0
        ? remote.paydayPlan
        : remoteEnvCount === 0 && localEnvCount > 0
        ? local.paydayPlan
        : new Date(remote.paydayPlan.updatedAt).getTime() > new Date(local.paydayPlan.updatedAt).getTime()
        ? remote.paydayPlan
        : local.paydayPlan
      : local.paydayPlan || remote.paydayPlan;

  // Never let an empty default wealthProfile overwrite a populated one (SIPs/Assets/Insurances/Liabilities)
  const wealthScore = (wp?: WealthProfile) =>
    (wp?.sips?.length || 0) +
    (wp?.assets?.length || 0) +
    (wp?.liabilities?.length || 0) +
    (wp?.insurances?.length || 0);
  const localWealthScore = wealthScore(local.wealthProfile);
  const remoteWealthScore = wealthScore(remote.wealthProfile);
  const mergedWealthProfile =
    local.wealthProfile && remote.wealthProfile
      ? localWealthScore === 0 && remoteWealthScore > 0
        ? remote.wealthProfile
        : remoteWealthScore === 0 && localWealthScore > 0
        ? local.wealthProfile
        : new Date(remote.wealthProfile.updatedAt).getTime() > new Date(local.wealthProfile.updatedAt).getTime()
        ? remote.wealthProfile
        : local.wealthProfile
      : local.wealthProfile || remote.wealthProfile;

  return {
    version: Math.max(local.version || 1, remote.version || 1),
    currency: local.currency || remote.currency || 'INR',
    transactions: mergedTxns,
    accounts: mergedAccounts,
    budgets: Array.from(budgetMap.values()),
    customCategories,
    subCategories: mergedSubCategories,
    archivedCategories,
    categoryKinds: { ...(remote.categoryKinds || {}), ...(local.categoryKinds || {}) },
    customCategoryIcons: { ...(remote.customCategoryIcons || {}), ...(local.customCategoryIcons || {}) },
    customAccountIcons: { ...(remote.customAccountIcons || {}), ...(local.customAccountIcons || {}) },
    paydayPlan: mergedPaydayPlan,
    goals: local.goals?.length ? local.goals : remote.goals || [],
    recurringBills: mergedRecurringBills,
    wealthProfile: mergedWealthProfile,
    splitGroups: mergedSplitGroups,
    splitContacts: mergedSplitContacts,
    subscriptions: mergedSubscriptions,
    homeStaff: mergedHomeStaff,
    invoices: mergedInvoices,
    renamedAccounts: hasRenames ? renamedAccounts : undefined,
    updatedAt: new Date().toISOString(),
  };
}

export function formatINR(amount: number, compact = false): string {
  return formatMoney(amount, getActiveCurrency(), { compact });
}

export interface ComputedAccount extends AccountMeta {
  balance: number;
  totalIn: number;
  totalOut: number;
  txCount: number;
}

export function computeAccountBalances(db: FinanceDatabase): ComputedAccount[] {
  const map = new Map<string, ComputedAccount>();
  for (const acc of db.accounts) {
    if (acc.deletedAt) continue;
    map.set(acc.name, {
      ...acc,
      balance: acc.openingBalance || 0,
      totalIn: 0,
      totalOut: 0,
      txCount: 0,
    });
  }

  for (const t of db.transactions) {
    if (t.deletedAt) continue;

    if (t.type === 'income') {
      const a = map.get(t.account);
      if (a) {
        a.balance += t.amount;
        a.totalIn += t.amount;
        a.txCount++;
      }
    } else if (t.type === 'expense') {
      const a = map.get(t.account);
      if (a) {
        a.balance -= t.amount;
        a.totalOut += t.amount;
        a.txCount++;
      }
    } else if (t.type === 'transfer') {
      const from = map.get(t.account);
      if (from) {
        from.balance -= t.amount;
        from.totalOut += t.amount;
        from.txCount++;
      }
      if (t.toAccount) {
        const to = map.get(t.toAccount);
        if (to) {
          to.balance += t.amount;
          to.totalIn += t.amount;
          to.txCount++;
        }
      }
    }
  }

  return Array.from(map.values())
    .map((a) => ({
      ...a,
      balance: Math.abs(a.balance) < 0.005 ? 0 : Math.round(a.balance * 100) / 100,
    }))
    .sort((a, b) => b.balance - a.balance);
}

export function getMonthKey(isoTimestamp: string): string {
  const d = new Date(isoTimestamp);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * Resolve the transaction date for month-scoped actions (Payday Runbook & Recurring Bills).
 * - Current month (or omitted): returns `now` unchanged.
 * - Future month (e.g. early salary received Dec 31 while Jan 2027 is selected):
 *   returns the 1st of that month so income is the opening transaction of that month
 *   (hour clamped to 06..23 so local & UTC dates both land on the 1st while keeping click order).
 * - Past month: returns the last day of that month (hour clamped to 06..23).
 */
export function resolveMonthActionDate(monthKey?: string, now: Date = new Date()): Date {
  const currentKey = getMonthKey(now.toISOString());
  if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey) || monthKey === currentKey) {
    return now;
  }
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m || m < 1 || m > 12) return now;
  const hour = Math.max(6, Math.min(23, now.getHours()));
  if (monthKey > currentKey) {
    return new Date(y, m - 1, 1, hour, now.getMinutes(), now.getSeconds(), now.getMilliseconds());
  }
  return new Date(y, m, 0, hour, now.getMinutes(), now.getSeconds(), now.getMilliseconds());
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

/**
 * Safely renames an account and cascades the new name across ALL Finance references:
 * accounts, transactions, goals, recurringBills, subscriptions, homeStaff, paydayPlan
 * (hubAccount, contributors, envelopes, overrides, completedTransfers/Timestamps, runbook order/hidden),
 * customAccountIcons, and wealthProfile (liabilities, sips, assets, insurances).
 */
export function renameAccountInFinanceDB(
  db: FinanceDatabase,
  oldName: string,
  rawNewName: string,
  metaPatch?: Partial<AccountMeta>
): { next: FinanceDatabase; finalName?: string; error?: string } {
  const newName = rawNewName.trim();
  if (!newName) return { next: db, error: 'Account name cannot be empty' };
  if (newName === oldName) {
    if (!metaPatch) return { next: db, finalName: oldName };
    const nowSame = new Date().toISOString();
    return {
      finalName: oldName,
      next: {
        ...db,
        accounts: db.accounts.map((a) =>
          a.name === oldName ? { ...a, ...metaPatch, name: oldName, deletedAt: undefined, updatedAt: nowSame } : a
        ),
        updatedAt: nowSame,
      },
    };
  }

  const collision = db.accounts.some(
    (a) => !a.deletedAt && a.name !== oldName && a.name.trim().toLowerCase() === newName.toLowerCase()
  );
  if (collision) {
    return { next: db, error: `An account named "${newName}" already exists` };
  }

  const nowIso = new Date().toISOString();
  const swap = (val?: string) => (val === oldName ? newName : val);
  const swapKey = (key: string) => (key === `transfer::${oldName}` ? `transfer::${newName}` : key);

  // Record rename tombstone so Cloud Sync NEVER resurrects oldName from another device
  const renamedAccounts: Record<string, { to: string; at: string }> = {
    ...(db.renamedAccounts || {}),
    [oldName]: { to: newName, at: nowIso },
  };
  // If user renamed A -> B and now B -> A, drop stale cycle tombstone
  if (renamedAccounts[newName]?.to === oldName) {
    delete renamedAccounts[newName];
  }

  const withoutTombstonedTarget = db.accounts.filter((a) => !(a.name === newName && a.deletedAt));
  const accounts = withoutTombstonedTarget.map((a) =>
    a.name === oldName
      ? { ...a, ...(metaPatch || {}), name: newName, deletedAt: undefined, updatedAt: nowIso }
      : a
  );
  const transactions = db.transactions.map((t) =>
    t.account === oldName || t.toAccount === oldName
      ? {
          ...t,
          account: swap(t.account) || t.account,
          toAccount: swap(t.toAccount),
          updatedAt: nowIso,
        }
      : t
  );
  const goals = db.goals?.map((g) =>
    g.linkedAccount === oldName ? { ...g, linkedAccount: newName, updatedAt: nowIso } : g
  );
  const recurringBills = db.recurringBills?.map((b) =>
    b.account === oldName ? { ...b, account: newName, updatedAt: nowIso } : b
  );
  const subscriptions = db.subscriptions?.map((s) =>
    s.account === oldName ? { ...s, account: newName, updatedAt: nowIso } : s
  );
  const homeStaff = db.homeStaff?.map((st) =>
    st.account === oldName ? { ...st, account: newName, updatedAt: nowIso } : st
  );

  let customAccountIcons = db.customAccountIcons;
  if (customAccountIcons && customAccountIcons[oldName]) {
    customAccountIcons = { ...customAccountIcons, [newName]: customAccountIcons[oldName] };
    delete customAccountIcons[oldName];
  }

  let paydayPlan = db.paydayPlan;
  if (paydayPlan) {
    const nextOverrides: Record<string, string> = {};
    for (const [k, v] of Object.entries(paydayPlan.transferSourceOverrides || {})) {
      nextOverrides[k === oldName ? newName : k] = v === oldName ? newName : v;
    }
    const nextCompleted: Record<string, string[]> = {};
    for (const [mk, list] of Object.entries(paydayPlan.completedTransfers || {})) {
      nextCompleted[mk] = Array.from(new Set(list.map(swapKey)));
    }
    const nextTimestamps: Record<string, Record<string, string>> = {};
    for (const [mk, map] of Object.entries(paydayPlan.completedTimestamps || {})) {
      const m: Record<string, string> = {};
      for (const [k, ts] of Object.entries(map)) {
        m[swapKey(k)] = ts;
      }
      nextTimestamps[mk] = m;
    }
    paydayPlan = {
      ...paydayPlan,
      hubAccount: swap(paydayPlan.hubAccount) || paydayPlan.hubAccount,
      contributors: paydayPlan.contributors.map((c) => ({
        ...c,
        sourceAccount: swap(c.sourceAccount),
      })),
      envelopes: paydayPlan.envelopes.map((e) => ({
        ...e,
        account: swap(e.account) || e.account,
      })),
      transferSourceOverrides: nextOverrides,
      completedTransfers: nextCompleted,
      completedTimestamps: nextTimestamps,
      runbookOrder: paydayPlan.runbookOrder?.map(swapKey),
      runbookHiddenKeys: paydayPlan.runbookHiddenKeys?.map(swapKey),
      updatedAt: nowIso,
    };
  }

  let wealthProfile = db.wealthProfile;
  if (wealthProfile) {
    wealthProfile = {
      ...wealthProfile,
      liabilities: wealthProfile.liabilities.map((l) =>
        l.paymentAccount === oldName ? { ...l, paymentAccount: newName } : l
      ),
      sips: wealthProfile.sips.map((s) =>
        s.debitAccount === oldName ? { ...s, debitAccount: newName } : s
      ),
      assets: wealthProfile.assets.map((a) =>
        a.linkedAccount === oldName ? { ...a, linkedAccount: newName } : a
      ),
      insurances: wealthProfile.insurances.map((p) =>
        p.paymentAccount === oldName ? { ...p, paymentAccount: newName } : p
      ),
      updatedAt: nowIso,
    };
  }

  return {
    finalName: newName,
    next: {
      ...db,
      accounts,
      transactions,
      goals,
      recurringBills,
      subscriptions,
      homeStaff,
      customAccountIcons,
      paydayPlan,
      wealthProfile,
      renamedAccounts,
      updatedAt: nowIso,
    },
  };
}

/**
 * Soft-deletes (tombstones) an unused/duplicate account so Cloud Sync removes it everywhere without resurrecting it.
 */
export function deleteEmptyAccountInFinanceDB(
  db: FinanceDatabase,
  accountName: string
): { next: FinanceDatabase; error?: string } {
  const hasTxns = db.transactions.some(
    (t) => !t.deletedAt && (t.account === accountName || t.toAccount === accountName)
  );
  if (hasTxns) {
    return { next: db, error: 'Cannot delete an account that still has transactions. Rename or move them first.' };
  }
  const nowIso = new Date().toISOString();
  const accounts = db.accounts.map((a) =>
    a.name === accountName ? { ...a, deletedAt: nowIso, updatedAt: nowIso } : a
  );
  return {
    next: { ...db, accounts, updatedAt: nowIso },
  };
}

/**
 * Merges a sub-category (within the same parent category OR across different parent categories,
 * e.g. Health › Google Drive Sub -> Entertainment › Google Drive Subscription).
 * Cascades across transactions, subCategories map, recurringBills, and paydayPlan envelopes.
 */
export function mergeSubCategoryInFinanceDB(
  db: FinanceDatabase,
  sourceCategory: string,
  sourceSub: string,
  targetCategory: string,
  rawTargetSub: string
): { next: FinanceDatabase; error?: string } {
  const srcCat = sourceCategory.trim();
  const srcSub = sourceSub.trim();
  const tgtCat = targetCategory.trim();
  const tgtSub = rawTargetSub.trim();

  if (!srcCat || !srcSub || !tgtCat || !tgtSub) {
    return { next: db, error: 'Please select source and target sub-categories' };
  }
  if (srcCat === tgtCat && srcSub === tgtSub) {
    return { next: db, error: 'Source and target sub-categories must be different' };
  }

  const nowIso = new Date().toISOString();
  const transactions = db.transactions.map((t) =>
    !t.deletedAt && t.type !== 'transfer' && t.category === srcCat && (t.subCategory || '') === srcSub
      ? { ...t, category: tgtCat, subCategory: tgtSub, updatedAt: nowIso }
      : t
  );

  const effectiveSubs = getEffectiveSubCategories(db);
  const nextSubMap: Record<string, string[]> = {};
  for (const [k, list] of Object.entries(effectiveSubs)) {
    nextSubMap[k] = [...list];
  }
  // Remove sourceSub from sourceCategory
  nextSubMap[srcCat] = (nextSubMap[srcCat] || []).filter((s) => s !== srcSub);
  // Ensure targetSub exists under targetCategory (preserving deduped order)
  const targetList = nextSubMap[tgtCat] || [];
  if (!targetList.includes(tgtSub)) {
    nextSubMap[tgtCat] = [...targetList, tgtSub].sort((a, b) => a.localeCompare(b));
  }

  const recurringBills = db.recurringBills?.map((b) =>
    b.category === srcCat && (b.subCategory || '') === srcSub
      ? { ...b, category: tgtCat, subCategory: tgtSub, updatedAt: nowIso }
      : b
  );

  const paydayPlan = db.paydayPlan
    ? {
        ...db.paydayPlan,
        envelopes: db.paydayPlan.envelopes.map((e) =>
          e.category === srcCat && (e.subCategory || '') === srcSub
            ? { ...e, category: tgtCat, subCategory: tgtSub }
            : e
        ),
        updatedAt: nowIso,
      }
    : undefined;

  return {
    next: {
      ...db,
      transactions,
      subCategories: nextSubMap,
      recurringBills,
      paydayPlan,
      updatedAt: nowIso,
    },
  };
}
