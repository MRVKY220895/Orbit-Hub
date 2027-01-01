import React, { useMemo, useState } from 'react';
import { orbitConfirm } from '../../../../shell/ConfirmDialog';
import { computeEnvelopeMonthStatus, createDefaultPaydayPlan, formatMonthLabel, getEnvelopeMonthAmount, getMonthKey, resolveEffectiveRollover } from '../../store';
import type { ComputedAccount } from '../../store';
import type { AccountMeta, BudgetEnvelopeItem, CustomIconConfig, PaydayPlan, Transaction } from '../../types';

export interface PaydayPlanViewProps {
  plan?: PaydayPlan;
  transactions: Transaction[];
  accounts: ComputedAccount[];
  categories: string[];
  subCategoriesMap?: Record<string, string[]>;
  selectedMonth: string;
  customCategoryIcons?: Record<string, CustomIconConfig>;
  customAccountIcons?: Record<string, CustomIconConfig>;
  /** When embedded inside AccountsView, start directly in Payday Runbook mode with a Back button */
  embeddedInAccounts?: boolean;
  onBackToAccounts?: () => void;
  onSavePlan: (next: PaydayPlan) => void;
  onExecuteTransfer: (fromAccount: string, toAccount: string, amount: number, notes: string, monthKey?: string) => void;
  onExecuteDirectPayout: (account: string, category: string, amount: number, notes: string, subCategory?: string, monthKey?: string) => void;
  onLogSalaryIncome: (account: string, amount: number, contributorName: string, monthKey?: string) => void;
  onUpdateAccountMeta?: (name: string, patch: Partial<AccountMeta>) => void;
  onOpenCategoryLedger: (account: string, category: string) => void;
}

export function usePaydayPlan({ plan: incomingPlan, transactions, accounts, categories, subCategoriesMap = {}, selectedMonth, customCategoryIcons, customAccountIcons, embeddedInAccounts = false, onBackToAccounts, onSavePlan, onExecuteTransfer, onExecuteDirectPayout, onLogSalaryIncome, onUpdateAccountMeta, onOpenCategoryLedger }: PaydayPlanViewProps) {
  const plan = incomingPlan || createDefaultPaydayPlan();
  const [subView, setSubView] = useState<'envelopes' | 'split'>(embeddedInAccounts ? 'split' : 'envelopes');
  const [splitFilter, setSplitFilter] = useState<'pending' | 'completed' | 'all'>('pending');
  const [showStep1Salary, setShowStep1Salary] = useState(true);
  const [showStep3Details, setShowStep3Details] = useState(true);

  // Contextual inline Add Budget form (lives directly inside each Bank Transfer card, Direct Payouts, or Hub)
  type InlineAddTarget =
    | { kind: 'transfer'; account: string }
    | { kind: 'direct' }
    | { kind: 'stay' }
    | { kind: 'new-bank' };
  const [inlineAddTarget, setInlineAddTarget] = useState<InlineAddTarget | null>(null);
  const [newLabel, setNewLabel] = useState('');
  const [newAccount, setNewAccount] = useState(accounts[0]?.name || '');
  const [newCategory, setNewCategory] = useState(categories[0] || 'Bills');
  const [newSubCategory, setNewSubCategory] = useState('');
  const [newAmount, setNewAmount] = useState('');

  // Inline item editor state
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<BudgetEnvelopeItem | null>(null);
  const [customizeGuide, setCustomizeGuide] = useState(false);

  // Add / Edit Salary Contributor state
  const [showSalaryForm, setShowSalaryForm] = useState(false);
  const [editingSalaryId, setEditingSalaryId] = useState<string | null>(null);
  const [salName, setSalName] = useState('');
  const [salBank, setSalBank] = useState(accounts[0]?.name || '');
  const [salOriginal, setSalOriginal] = useState('');
  const [salBudgeted, setSalBudgeted] = useState('');

  const activeMonth = selectedMonth || getMonthKey(new Date().toISOString());
  const completedKeys = useMemo(
    () => new Set(plan.completedTransfers[activeMonth] || []),
    [plan.completedTransfers, activeMonth]
  );
  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.name, a])), [accounts]);

  const updatePlan = (partial: Partial<PaydayPlan>) => {
    onSavePlan({
      ...plan,
      ...partial,
      updatedAt: new Date().toISOString(),
    });
  };

  // Totals for salary contributors
  const totalOriginal = plan.contributors.reduce((s, c) => s + (c.originalSalary || 0), 0);
  const totalBudgetedSalary = plan.contributors.reduce((s, c) => s + (c.budgetedShare || 0), 0);
  const totalNonBudgeted = totalOriginal - totalBudgetedSalary;
  const totalPlannedEnvelopes = plan.envelopes.reduce(
    (s, e) => s + getEnvelopeMonthAmount(plan, e.id, activeMonth),
    0
  );
  const unallocated = totalBudgetedSalary - totalPlannedEnvelopes;

  const upiLimit = plan.upiDailyLimit ?? 100000;

  // Group transfer envelopes by destination account (using month-specific overrides + source routing!)
  const transferGroups = useMemo(() => {
    const map = new Map<string, { account: string; sourceAccount: string; total: number; items: BudgetEnvelopeItem[] }>();
    for (const env of plan.envelopes) {
      if (env.mode !== 'transfer' || env.account === plan.hubAccount) continue;
      const effAmount = getEnvelopeMonthAmount(plan, env.id, activeMonth);
      const sourceAccount = plan.transferSourceOverrides?.[env.account] || plan.hubAccount;
      const g = map.get(env.account) || { account: env.account, sourceAccount, total: 0, items: [] };
      g.total += effAmount;
      g.items.push({ ...env, amount: effAmount });
      map.set(env.account, g);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [plan, activeMonth]);

  // Compute live UPI daily outflow load per source bank (Transfers + Direct Payouts) & Day 1 / Day 2 batching
  const upiLoadAnalysis = useMemo(() => {
    const loadBySource = new Map<string, { total: number; pending: number; count: number }>();
    const dayBatchByDest = new Map<string, 1 | 2>();
    const runningDay1BySource = new Map<string, number>();

    for (const g of transferGroups) {
      const src = g.sourceAccount;
      const entry = loadBySource.get(src) || { total: 0, pending: 0, count: 0 };
      entry.total += g.total;
      entry.count += 1;
      const isPending = !completedKeys.has(`transfer::${g.account}`);
      if (isPending) entry.pending += g.total;
      loadBySource.set(src, entry);

      const usedDay1 = runningDay1BySource.get(src) || 0;
      if (usedDay1 + g.total <= upiLimit) {
        dayBatchByDest.set(g.account, 1);
        runningDay1BySource.set(src, usedDay1 + g.total);
      } else {
        dayBatchByDest.set(g.account, 2);
      }
    }

    for (const p of plan.envelopes) {
      if (p.mode !== 'direct') continue;
      const amt = getEnvelopeMonthAmount(plan, p.id, activeMonth);
      const src = p.account || plan.hubAccount;
      const entry = loadBySource.get(src) || { total: 0, pending: 0, count: 0 };
      entry.total += amt;
      entry.count += 1;
      if (!completedKeys.has(`direct::${p.id}`)) entry.pending += amt;
      loadBySource.set(src, entry);
    }

    const sources = Array.from(loadBySource.entries()).map(([account, stats]) => ({
      account,
      ...stats,
      overLimit: stats.total > upiLimit,
      pct: upiLimit > 0 ? Math.min(100, (stats.total / upiLimit) * 100) : 0,
    }));

    return {
      sources,
      anyOverLimit: sources.some((s) => s.overLimit),
      dayBatchByDest,
    };
  }, [transferGroups, plan, activeMonth, completedKeys, upiLimit]);

  /**
   * Auto-Optimize UPI Routing:
   * Balances transfer destinations across all salary contributor accounts (up to each contributor's
   * budgeted share & the ₹1,00,000 daily UPI limit) so no single account hits the UPI cap!
   */
  const handleAutoOptimizeUPI = () => {
    const pools = plan.contributors
      .map((c) => ({
        account: c.sourceAccount || plan.hubAccount,
        capacity: Math.min(c.budgetedShare || 0, upiLimit),
        used: 0,
      }))
      .filter((p) => p.capacity > 0);

    if (pools.length === 0) return;

    // Reserve direct payouts on hub account first
    const hubDirectTotal = plan.envelopes
      .filter((e) => e.mode === 'direct' && (e.account || plan.hubAccount) === plan.hubAccount)
      .reduce((s, e) => s + getEnvelopeMonthAmount(plan, e.id, activeMonth), 0);
    const hubPool = pools.find((p) => p.account === plan.hubAccount);
    if (hubPool) hubPool.used += hubDirectTotal;

    const overrides: Record<string, string> = {};
    // Greedy largest-first assignment to secondary contributor accounts first,
    // keeping the hub account well below ₹1,00,000!
    const secondaryPools = pools.filter((p) => p.account !== plan.hubAccount);
    const sortedGroups = [...transferGroups].sort((a, b) => b.total - a.total);

    for (const g of sortedGroups) {
      // Prefer secondary salary account if it fits within both budgeted share and ₹1L UPI cap
      const secondaryFit = secondaryPools.find((p) => p.used + g.total <= p.capacity && p.account !== g.account);
      if (secondaryFit) {
        overrides[g.account] = secondaryFit.account;
        secondaryFit.used += g.total;
      } else if (hubPool && hubPool.used + g.total <= upiLimit) {
        overrides[g.account] = hubPool.account;
        hubPool.used += g.total;
      } else {
        // Fallback: pick pool with most remaining UPI headroom
        const best = [...pools].sort((a, b) => (upiLimit - b.used) - (upiLimit - a.used))[0];
        overrides[g.account] = best ? best.account : plan.hubAccount;
        if (best) best.used += g.total;
      }
    }

    updatePlan({ transferSourceOverrides: overrides });
  };

  const pendingTransfers = useMemo(
    () => transferGroups.filter((g) => !completedKeys.has(`transfer::${g.account}`)),
    [transferGroups, completedKeys]
  );
  const completedTransfers = useMemo(
    () => transferGroups.filter((g) => completedKeys.has(`transfer::${g.account}`)),
    [transferGroups, completedKeys]
  );

  const directPayouts = useMemo(
    () => plan.envelopes.filter((e) => e.mode === 'direct'),
    [plan.envelopes]
  );
  const pendingPayouts = useMemo(
    () => directPayouts.filter((p) => !completedKeys.has(`direct::${p.id}`)),
    [directPayouts, completedKeys]
  );
  const completedPayouts = useMemo(
    () => directPayouts.filter((p) => completedKeys.has(`direct::${p.id}`)),
    [directPayouts, completedKeys]
  );

  const hubStayEnvelopes = useMemo(
    () => plan.envelopes.filter((e) => e.mode === 'stay' || (e.mode === 'transfer' && e.account === plan.hubAccount)),
    [plan.envelopes, plan.hubAccount]
  );

  // Compute monthly spent per (account, category) for Virtual Envelopes
  const spentStats = useMemo(() => {
    const byAccCat = new Map<string, number>();
    for (const t of transactions) {
      if (t.deletedAt || t.type !== 'expense') continue;
      if (getMonthKey(t.timestamp) !== activeMonth) continue;
      const key = `${t.account}::${t.category.toLowerCase()}`;
      byAccCat.set(key, (byAccCat.get(key) || 0) + t.amount);
    }
    return byAccCat;
  }, [transactions, activeMonth]);

  const envelopesByAccount = useMemo(() => {
    const map = new Map<string, BudgetEnvelopeItem[]>();
    for (const env of plan.envelopes) {
      const list = map.get(env.account) || [];
      list.push(env);
      map.set(env.account, list);
    }
    return Array.from(map.entries()).map(([accountName, items]) => {
      const acc = accountMap.get(accountName);
      const defaultRollover = acc?.defaultRollover ?? true;
      const enriched = items.map((item) => {
        const st = computeEnvelopeMonthStatus(plan, item.id, activeMonth, transactions, accounts);
        return {
          ...item,
          amount: st.allocated,
          carryIn: st.carryIn,
          spent: st.spent,
          remaining: st.remaining,
          pct: st.pct,
          effectiveRollover: st.effectiveRollover,
          excludedCarryIn: st.excludedCarryIn,
          excludedStartingBalance: st.excludedStartingBalance,
        };
      });
      const totalAllocated = enriched.reduce((s, i) => s + i.amount + i.carryIn, 0);
      const totalSpent = enriched.reduce((s, i) => s + i.spent, 0);
      const totalRemaining = enriched.reduce((s, i) => s + Math.max(0, i.remaining), 0);
      const excludedCarryIn = enriched.reduce((s, i) => s + i.excludedCarryIn, 0);
      const excludedStartingBalance = enriched.reduce((s, i) => s + i.excludedStartingBalance, 0);
      const overrideCount = enriched.filter((i) => i.rollover !== undefined).length;
      const actualBalance = acc?.balance ?? 0;
      const buffer = actualBalance - totalRemaining;
      return {
        accountName,
        defaultRollover,
        overrideCount,
        excludedCarryIn,
        excludedStartingBalance,
        actualBalance,
        items: enriched,
        totalAllocated,
        totalSpent,
        totalRemaining,
        buffer,
      };
    });
  }, [plan, accountMap, activeMonth, transactions, accounts]);

  const markKeyDone = (key: string) => {
    const nowIso = new Date().toISOString();
    const nextList = Array.from(new Set([...(plan.completedTransfers[activeMonth] || []), key]));
    const nextMonthTimes = { ...(plan.completedTimestamps?.[activeMonth] || {}), [key]: nowIso };
    updatePlan({
      completedTransfers: {
        ...plan.completedTransfers,
        [activeMonth]: nextList,
      },
      completedTimestamps: {
        ...(plan.completedTimestamps || {}),
        [activeMonth]: nextMonthTimes,
      },
    });
  };

  const unmarkKey = (key: string) => {
    const nextList = (plan.completedTransfers[activeMonth] || []).filter((k) => k !== key);
    const nextMonthTimes = { ...(plan.completedTimestamps?.[activeMonth] || {}) };
    delete nextMonthTimes[key];
    updatePlan({
      completedTransfers: {
        ...plan.completedTransfers,
        [activeMonth]: nextList,
      },
      completedTimestamps: {
        ...(plan.completedTimestamps || {}),
        [activeMonth]: nextMonthTimes,
      },
    });
  };

  const handleSingleTapTransfer = (group: { account: string; sourceAccount: string; total: number; items: BudgetEnvelopeItem[] }) => {
    if (group.total <= 0) return;
    const breakdown = group.items
      .filter((i) => i.amount > 0)
      .map((i) => `${i.label} - ${i.amount}`)
      .join('\n');
    onExecuteTransfer(group.sourceAccount, group.account, group.total, `Payday Split (${formatMonthLabel(activeMonth)}):\n${breakdown}`, activeMonth);
    markKeyDone(`transfer::${group.account}`);
  };

  const handleExecuteAllRemaining = () => {
    const actionable = pendingTransfers.filter((g) => g.total > 0);
    if (actionable.length === 0) return;
    const nextDone = [...(plan.completedTransfers[activeMonth] || [])];
    for (const g of actionable) {
      const breakdown = g.items
        .filter((i) => i.amount > 0)
        .map((i) => `${i.label} - ${i.amount}`)
        .join('\n');
      onExecuteTransfer(g.sourceAccount, g.account, g.total, `Payday Split (${formatMonthLabel(activeMonth)}):\n${breakdown}`, activeMonth);
      nextDone.push(`transfer::${g.account}`);
    }
    updatePlan({
      completedTransfers: {
        ...plan.completedTransfers,
        [activeMonth]: Array.from(new Set(nextDone)),
      },
    });
  };

  const handleDirectPayout = (item: BudgetEnvelopeItem) => {
    if (item.amount <= 0) return;
    onExecuteDirectPayout(
      item.account,
      item.category,
      item.amount,
      `Payday Payout (${formatMonthLabel(activeMonth)}): ${item.label}`,
      item.subCategory,
      activeMonth
    );
    markKeyDone(`direct::${item.id}`);
  };

  const handleEnvelopeAmountChange = (id: string, amount: number) => {
    const clean = Math.max(0, amount);
    // Save as month-specific override so editing Dec doesn't alter Jan!
    const currentMonthOverrides = { ...(plan.monthlyOverrides?.[activeMonth] || {}), [id]: clean };
    updatePlan({
      monthlyOverrides: {
        ...(plan.monthlyOverrides || {}),
        [activeMonth]: currentMonthOverrides,
      },
    });
  };

  const handleToggleRollover = (id: string) => {
    updatePlan({
      envelopes: plan.envelopes.map((e) =>
        e.id === id ? { ...e, rollover: !resolveEffectiveRollover(e, accounts) } : e
      ),
    });
  };

  const handleSetBucketRollover = (id: string, value: boolean | undefined) => {
    updatePlan({
      envelopes: plan.envelopes.map((e) => (e.id === id ? { ...e, rollover: value } : e)),
    });
  };

  const handleClearAccountRolloverOverrides = (accountName: string) => {
    updatePlan({
      envelopes: plan.envelopes.map((e) =>
        e.account === accountName && e.rollover !== undefined ? { ...e, rollover: undefined } : e
      ),
    });
  };

  const handleMoveEnvelopeToAccount = (id: string, targetAccount: string) => {
    updatePlan({
      envelopes: plan.envelopes.map((e) => {
        if (e.id !== id) return e;
        const nextMode: BudgetEnvelopeItem['mode'] =
          e.mode === 'direct'
            ? 'direct'
            : targetAccount === plan.hubAccount
            ? 'stay'
            : 'transfer';
        return { ...e, account: targetAccount, mode: nextMode };
      }),
    });
  };

  const handleCopyPrevMonthOverrides = () => {
    const [y, m] = activeMonth.split('-').map(Number);
    const prevDate = new Date(y, (m || 1) - 2, 1);
    const prevKey = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
    const prevOverrides = plan.monthlyOverrides?.[prevKey];
    if (!prevOverrides) return;
    updatePlan({
      monthlyOverrides: {
        ...(plan.monthlyOverrides || {}),
        [activeMonth]: { ...prevOverrides },
      },
    });
  };

  const handleDeleteEnvelope = (id: string) => {
    updatePlan({
      envelopes: plan.envelopes.filter((e) => e.id !== id),
    });
  };

  const handleRemoveBankGroup = async (accountName: string) => {
    if (!(await orbitConfirm({ title: 'Remove Transfer Budgets', message: `Remove all transfer budget items for "${accountName}" from your payday plan?`, confirmLabel: 'Remove' }))) return;
    updatePlan({
      envelopes: plan.envelopes.filter((e) => !(e.mode === 'transfer' && e.account === accountName)),
    });
  };

  const startEditItem = (item: BudgetEnvelopeItem) => {
    setEditingItemId(item.id);
    setEditDraft({ ...item });
  };

  const saveEditItem = () => {
    if (!editDraft || !editDraft.label.trim()) return;
    updatePlan({
      envelopes: plan.envelopes.map((e) => (e.id === editDraft.id ? editDraft : e)),
    });
    setEditingItemId(null);
    setEditDraft(null);
  };

  const openInlineAdd = (target: InlineAddTarget) => {
    setInlineAddTarget(target);
    setNewLabel('');
    setNewAmount('');
    setNewCategory(categories[0] || 'Bills');
    setNewSubCategory('');
    if (target.kind === 'transfer') {
      setNewAccount(target.account);
    } else if (target.kind === 'stay') {
      setNewAccount(plan.hubAccount);
    } else if (target.kind === 'direct') {
      setNewAccount(plan.hubAccount || accounts[0]?.name || '');
    } else {
      const existingTransferAccs = new Set(transferGroups.map((g) => g.account));
      const candidate =
        accounts.find((a) => a.name !== plan.hubAccount && !existingTransferAccs.has(a.name))?.name ||
        accounts.find((a) => a.name !== plan.hubAccount)?.name ||
        accounts[0]?.name ||
        '';
      setNewAccount(candidate);
    }
  };

  const handleSaveSalaryContributor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!salName.trim()) return;
    const orig = Math.max(0, parseFloat(salOriginal) || 0);
    const bud = Math.max(0, parseFloat(salBudgeted) || 0);
    if (editingSalaryId) {
      updatePlan({
        contributors: plan.contributors.map((x) =>
          x.id === editingSalaryId
            ? {
                ...x,
                name: salName.trim(),
                sourceAccount: salBank || plan.hubAccount,
                originalSalary: orig,
                budgetedShare: bud,
              }
            : x
        ),
      });
    } else {
      updatePlan({
        contributors: [
          ...plan.contributors,
          {
            id: `sal_${Date.now().toString(36)}`,
            name: salName.trim(),
            sourceAccount: salBank || plan.hubAccount,
            originalSalary: orig,
            budgetedShare: bud,
          },
        ],
      });
    }
    setShowSalaryForm(false);
    setEditingSalaryId(null);
    setSalName('');
    setSalOriginal('');
    setSalBudgeted('');
  };

  const handleDeleteSalaryContributor = async (id: string, name: string) => {
    if (!(await orbitConfirm({ title: 'Remove Contributor', message: `Remove "${name}" from Salary Pool?`, confirmLabel: 'Remove' }))) return;
    updatePlan({
      contributors: plan.contributors.filter((c) => c.id !== id),
    });
  };

  const handleAddEnvelope = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inlineAddTarget) return;
    const amt = parseFloat(newAmount);
    if (!newLabel.trim() || Number.isNaN(amt)) return;

    const targetAccount =
      inlineAddTarget.kind === 'transfer'
        ? inlineAddTarget.account
        : inlineAddTarget.kind === 'stay'
        ? plan.hubAccount
        : newAccount || plan.hubAccount;

    const targetMode: BudgetEnvelopeItem['mode'] =
      inlineAddTarget.kind === 'direct'
        ? 'direct'
        : inlineAddTarget.kind === 'stay' || targetAccount === plan.hubAccount
        ? 'stay'
        : 'transfer';

    const nextItem: BudgetEnvelopeItem = {
      id: `env_${Date.now().toString(36)}`,
      label: newLabel.trim(),
      account: targetAccount,
      category: newCategory,
      subCategory: newSubCategory.trim() || undefined,
      amount: Math.max(0, amt),
      mode: targetMode,
    };
    updatePlan({ envelopes: [...plan.envelopes, nextItem] });
    setNewLabel('');
    setNewAmount('');
    setNewSubCategory('');
    setInlineAddTarget(null);
  };

  const totalPendingCount = pendingTransfers.filter((g) => g.total > 0).length + pendingPayouts.length;
  const totalCompletedCount = completedTransfers.length + completedPayouts.length;

  // Most recent completion timestamp for this month so user knows exactly where they stopped
  const monthTimestamps = plan.completedTimestamps?.[activeMonth] || {};
  const lastStoppedInfo = useMemo(() => {
    const entries = Object.entries(monthTimestamps);
    if (entries.length === 0) return null;
    entries.sort((a, b) => new Date(b[1]).getTime() - new Date(a[1]).getTime());
    const [latestKey, iso] = entries[0];
    let cleanLabel = latestKey.replace(/^transfer::/, '');
    if (latestKey.startsWith('direct::')) {
      const envId = latestKey.slice('direct::'.length);
      const env = plan.envelopes.find((e) => e.id === envId);
      cleanLabel = env ? env.label : 'Direct Payout';
    } else if (latestKey.startsWith('salary::')) {
      const salId = latestKey.slice('salary::'.length);
      const contrib = plan.contributors.find((c) => c.id === salId);
      cleanLabel = contrib ? contrib.name : 'Salary';
    }
    return { label: cleanLabel, time: new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) };
  }, [monthTimestamps, plan.envelopes, plan.contributors]);

  const includePayoutsInGuide = plan.runbookIncludePayouts !== false;
  const hiddenGuideKeys = useMemo(() => new Set(plan.runbookHiddenKeys || []), [plan.runbookHiddenKeys]);

  // Unified Step-by-Step Payday Guide (Bank Transfers + Direct Payouts) with custom ordering & visibility
  type RunbookStep =
    | {
        key: string;
        kind: 'transfer';
        sourceAccount: string;
        targetLabel: string;
        amount: number;
        day: 1 | 2;
        done: boolean;
        hidden: boolean;
        completedAt?: string;
        group: { account: string; sourceAccount: string; total: number; items: BudgetEnvelopeItem[] };
      }
    | {
        key: string;
        kind: 'direct';
        sourceAccount: string;
        targetLabel: string;
        category: string;
        amount: number;
        day: 1;
        done: boolean;
        hidden: boolean;
        completedAt?: string;
        item: BudgetEnvelopeItem;
      };

  const allRunbookSteps = useMemo<RunbookStep[]>(() => {
    const transferSteps: RunbookStep[] = transferGroups
      .filter((g) => g.total > 0)
      .map((g) => {
        const key = `transfer::${g.account}`;
        return {
          key,
          kind: 'transfer',
          sourceAccount: g.sourceAccount,
          targetLabel: g.account,
          amount: g.total,
          day: upiLoadAnalysis.dayBatchByDest.get(g.account) || 1,
          done: completedKeys.has(key),
          hidden: hiddenGuideKeys.has(key),
          completedAt: monthTimestamps[key],
          group: g,
        };
      });

    const payoutSteps: RunbookStep[] = includePayoutsInGuide
      ? directPayouts
          .map((p) => ({ ...p, amount: getEnvelopeMonthAmount(plan, p.id, activeMonth) }))
          .filter((p) => p.amount > 0)
          .map((p) => {
            const key = `direct::${p.id}`;
            return {
              key,
              kind: 'direct',
              sourceAccount: p.account || plan.hubAccount,
              targetLabel: p.label,
              category: p.category,
              amount: p.amount,
              day: 1 as const,
              done: completedKeys.has(key),
              hidden: hiddenGuideKeys.has(key),
              completedAt: monthTimestamps[key],
              item: p,
            };
          })
      : [];

    const combined = [...transferSteps, ...payoutSteps];
    const customOrder = plan.runbookOrder || [];
    const orderIndex = new Map(customOrder.map((k, i) => [k, i]));

    return combined.sort((a, b) => {
      const ia = orderIndex.has(a.key) ? orderIndex.get(a.key)! : 9999;
      const ib = orderIndex.has(b.key) ? orderIndex.get(b.key)! : 9999;
      if (ia !== ib) return ia - ib;
      if (a.day !== b.day) return a.day - b.day;
      if (a.kind !== b.kind) return a.kind === 'transfer' ? -1 : 1;
      return b.amount - a.amount;
    });
  }, [
    transferGroups,
    directPayouts,
    includePayoutsInGuide,
    upiLoadAnalysis.dayBatchByDest,
    completedKeys,
    hiddenGuideKeys,
    monthTimestamps,
    plan,
    activeMonth,
  ]);

  const orderedRunbook = useMemo(
    () => (customizeGuide ? allRunbookSteps : allRunbookSteps.filter((s) => !s.hidden)),
    [allRunbookSteps, customizeGuide]
  );

  const visibleRunbookCount = allRunbookSteps.filter((s) => !s.hidden).length;
  const visibleRunbookDone = allRunbookSteps.filter((s) => !s.hidden && s.done).length;

  const moveRunbookStep = (key: string, dir: -1 | 1) => {
    const keys = allRunbookSteps.map((s) => s.key);
    const idx = keys.indexOf(key);
    const targetIdx = idx + dir;
    if (idx < 0 || targetIdx < 0 || targetIdx >= keys.length) return;
    [keys[idx], keys[targetIdx]] = [keys[targetIdx], keys[idx]];
    updatePlan({ runbookOrder: keys });
  };

  const toggleHideRunbookStep = (key: string) => {
    const next = new Set(plan.runbookHiddenKeys || []);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    updatePlan({ runbookHiddenKeys: Array.from(next) });
  };

  return {
    accounts,
    activeMonth,
    allRunbookSteps,
    categories,
    completedKeys,
    completedPayouts,
    completedTransfers,
    customAccountIcons,
    customCategoryIcons,
    customizeGuide,
    directPayouts,
    editDraft,
    editingItemId,
    editingSalaryId,
    embeddedInAccounts,
    envelopesByAccount,
    handleAddEnvelope,
    handleAutoOptimizeUPI,
    handleClearAccountRolloverOverrides,
    handleCopyPrevMonthOverrides,
    handleDeleteEnvelope,
    handleDeleteSalaryContributor,
    handleDirectPayout,
    handleEnvelopeAmountChange,
    handleExecuteAllRemaining,
    handleMoveEnvelopeToAccount,
    handleRemoveBankGroup,
    handleSaveSalaryContributor,
    handleSetBucketRollover,
    handleSingleTapTransfer,
    handleToggleRollover,
    hubStayEnvelopes,
    includePayoutsInGuide,
    inlineAddTarget,
    lastStoppedInfo,
    markKeyDone,
    moveRunbookStep,
    newAccount,
    newAmount,
    newCategory,
    newLabel,
    newSubCategory,
    onBackToAccounts,
    onLogSalaryIncome,
    onOpenCategoryLedger,
    onUpdateAccountMeta,
    openInlineAdd,
    orderedRunbook,
    pendingPayouts,
    pendingTransfers,
    plan,
    salBank,
    salBudgeted,
    salName,
    salOriginal,
    saveEditItem,
    setCustomizeGuide,
    setEditDraft,
    setEditingItemId,
    setEditingSalaryId,
    setInlineAddTarget,
    setNewAccount,
    setNewAmount,
    setNewCategory,
    setNewLabel,
    setNewSubCategory,
    setSalBank,
    setSalBudgeted,
    setSalName,
    setSalOriginal,
    setShowSalaryForm,
    setShowStep1Salary,
    setShowStep3Details,
    setSplitFilter,
    setSubView,
    showSalaryForm,
    showStep1Salary,
    showStep3Details,
    splitFilter,
    startEditItem,
    subCategoriesMap,
    subView,
    toggleHideRunbookStep,
    totalBudgetedSalary,
    totalCompletedCount,
    totalNonBudgeted,
    totalOriginal,
    totalPendingCount,
    unallocated,
    unmarkKey,
    updatePlan,
    upiLimit,
    upiLoadAnalysis,
    visibleRunbookCount,
    visibleRunbookDone,
  };
}

export type PaydayPlanController = ReturnType<typeof usePaydayPlan>;
