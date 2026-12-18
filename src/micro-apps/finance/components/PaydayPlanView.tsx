import React, { useMemo, useState } from 'react';
import { orbitConfirm } from '../../../shell/ConfirmDialog';
import {
  CheckCircle2,
  ArrowRight,
  Plus,
  Trash2,
  X,
  Layers,
  Send,
  Wallet,
  Sparkles,
  CheckCheck,
  Edit3,
  Check,
  Clock,
  RefreshCw,
  IndianRupee,
  Copy,
  ShieldCheck,
  AlertTriangle,
  Wand2,
  SlidersHorizontal,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  ArrowRightLeft,
} from 'lucide-react';
import {
  computeEnvelopeMonthStatus,
  createDefaultPaydayPlan,
  formatINR,
  formatMonthLabel,
  getEnvelopeMonthAmount,
  getMonthKey,
  type ComputedAccount,
} from '../store';
import { getAccountBadge, getCategoryIcon } from '../icons';
import type {
  BudgetEnvelopeItem,
  CustomIconConfig,
  PaydayPlan,
  Transaction,
} from '../types';

interface PaydayPlanViewProps {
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
  onExecuteTransfer: (fromAccount: string, toAccount: string, amount: number, notes: string) => void;
  onExecuteDirectPayout: (account: string, category: string, amount: number, notes: string, subCategory?: string) => void;
  onLogSalaryIncome: (account: string, amount: number, contributorName: string) => void;
  onOpenCategoryLedger: (account: string, category: string) => void;
}

export const PaydayPlanView: React.FC<PaydayPlanViewProps> = ({
  plan: incomingPlan,
  transactions,
  accounts,
  categories,
  subCategoriesMap = {},
  selectedMonth,
  customCategoryIcons,
  customAccountIcons,
  embeddedInAccounts = false,
  onBackToAccounts,
  onSavePlan,
  onExecuteTransfer,
  onExecuteDirectPayout,
  onLogSalaryIncome,
  onOpenCategoryLedger,
}) => {
  const plan = incomingPlan || createDefaultPaydayPlan();
  const [subView, setSubView] = useState<'envelopes' | 'split'>(embeddedInAccounts ? 'split' : 'envelopes');
  const [splitFilter, setSplitFilter] = useState<'pending' | 'completed' | 'all'>('pending');
  const [showStep1Salary, setShowStep1Salary] = useState(false);
  const [showStep3Details, setShowStep3Details] = useState(false);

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
      const enriched = items.map((item) => {
        const st = computeEnvelopeMonthStatus(plan, item.id, activeMonth, transactions);
        return {
          ...item,
          amount: st.allocated,
          carryIn: st.carryIn,
          spent: st.spent,
          remaining: st.remaining,
          pct: st.pct,
        };
      });
      const totalAllocated = enriched.reduce((s, i) => s + i.amount + i.carryIn, 0);
      const totalSpent = enriched.reduce((s, i) => s + i.spent, 0);
      const totalRemaining = enriched.reduce((s, i) => s + Math.max(0, i.remaining), 0);
      const actualBalance = acc?.balance ?? 0;
      const buffer = actualBalance - totalRemaining;
      return {
        accountName,
        actualBalance,
        items: enriched,
        totalAllocated,
        totalSpent,
        totalRemaining,
        buffer,
      };
    });
  }, [plan, accountMap, activeMonth, transactions]);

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
    onExecuteTransfer(group.sourceAccount, group.account, group.total, `Payday Split (${formatMonthLabel(activeMonth)}):\n${breakdown}`);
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
      onExecuteTransfer(g.sourceAccount, g.account, g.total, `Payday Split (${formatMonthLabel(activeMonth)}):\n${breakdown}`);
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
      item.subCategory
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
        e.id === id ? { ...e, rollover: e.rollover === false ? true : false } : e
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
    let cleanLabel = latestKey.replace(/^transfer::/, '').replace(/^salary::/, 'Salary ');
    if (latestKey.startsWith('direct::')) {
      const envId = latestKey.slice('direct::'.length);
      const env = plan.envelopes.find((e) => e.id === envId);
      cleanLabel = env ? env.label : 'Direct Payout';
    }
    return { label: cleanLabel, time: new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) };
  }, [monthTimestamps, plan.envelopes]);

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

  const renderTransferCard = (
    group: { account: string; sourceAccount: string; total: number; items: BudgetEnvelopeItem[] },
    done: boolean
  ) => {
    const key = `transfer::${group.account}`;
    const badge = getAccountBadge(group.account, 'w-4 h-4', customAccountIcons);
    const dayBatch = upiLoadAnalysis.dayBatchByDest.get(group.account) || 1;

    return (
      <div
        key={group.account}
        className={`rounded-2xl border p-4 space-y-3 transition ${
          done
            ? 'bg-[#12151E]/60 border-emerald-500/30'
            : 'bg-[#12151E] border-white/8 hover:border-white/15'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: badge.bg, color: badge.color }}
            >
              {badge.icon}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold text-white truncate">{group.account}</span>
                {dayBatch === 2 && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 shrink-0">
                    Day 2 / NEFT
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                <span>From:</span>
                <select
                  value={group.sourceAccount}
                  onChange={(e) =>
                    updatePlan({
                      transferSourceOverrides: {
                        ...(plan.transferSourceOverrides || {}),
                        [group.account]: e.target.value,
                      },
                    })
                  }
                  className="bg-[#0B0D12] border border-white/10 rounded px-1.5 py-0.5 text-[10px] text-emerald-400 font-medium focus:outline-none max-w-[165px]"
                >
                  {accounts
                    .filter((a) => a.name !== group.account)
                    .map((a) => (
                      <option key={a.name} value={a.name} className="bg-[#12151E]">
                        {a.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="text-lg font-bold font-mono-num text-white">{formatINR(group.total)}</div>
            <div className="flex items-center justify-end gap-1.5 mt-1">
              {done ? (
                <button
                  type="button"
                  onClick={() => unmarkKey(key)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 text-[11px] font-semibold text-emerald-400 hover:bg-emerald-500/25 transition"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Done · Undo
                </button>
              ) : (
                <button
                  type="button"
                  disabled={group.total <= 0}
                  onClick={() => handleSingleTapTransfer(group)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-[11px] font-semibold text-slate-950 transition"
                >
                  <Send className="w-3 h-3" /> Transfer & Mark
                </button>
              )}
              <button
                type="button"
                onClick={() => handleRemoveBankGroup(group.account)}
                title={`Remove ${group.account} transfer group`}
                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Editable sub-items */}
        <div className="divide-y divide-white/5 pt-2 border-t border-white/6">
          {group.items.map((item) => {
            const isEditing = editingItemId === item.id && editDraft;
            if (isEditing) {
              return (
                <div key={item.id} className="py-2 space-y-2 bg-[#0B0D12] p-2.5 rounded-xl my-1 border border-emerald-500/30">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={editDraft.label}
                      onChange={(e) => setEditDraft({ ...editDraft, label: e.target.value })}
                      placeholder="Budget name"
                      className="px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                    />
                    <input
                      type="number"
                      step="100"
                      value={editDraft.amount}
                      onChange={(e) => setEditDraft({ ...editDraft, amount: parseFloat(e.target.value) || 0 })}
                      className="px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={editDraft.account}
                      onChange={(e) => setEditDraft({ ...editDraft, account: e.target.value })}
                      className="px-2 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-[11px] text-white focus:outline-none"
                    >
                      {accounts.map((a) => (
                        <option key={a.name} value={a.name} className="bg-[#12151E]">{a.name}</option>
                      ))}
                    </select>
                    <select
                      value={editDraft.category}
                      onChange={(e) => setEditDraft({ ...editDraft, category: e.target.value, subCategory: undefined })}
                      className="px-2 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-[11px] text-white focus:outline-none"
                    >
                      {categories.map((c) => (
                        <option key={c} value={c} className="bg-[#12151E]">{c}</option>
                      ))}
                    </select>
                    <select
                      value={editDraft.subCategory || ''}
                      onChange={(e) => setEditDraft({ ...editDraft, subCategory: e.target.value || undefined })}
                      className="px-2 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-[11px] text-white focus:outline-none"
                    >
                      <option value="" className="bg-[#12151E]">All {editDraft.category}</option>
                      {(subCategoriesMap[editDraft.category] || []).map((sub) => (
                        <option key={sub} value={sub} className="bg-[#12151E]">{sub}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => { setEditingItemId(null); setEditDraft(null); }}
                      className="px-2.5 py-1 rounded-lg bg-white/5 text-[11px] text-slate-300"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={saveEditItem}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-[11px]"
                    >
                      <Check className="w-3 h-3" /> Save
                    </button>
                  </div>
                </div>
              );
            }

            const catIcon = getCategoryIcon(item.category, 'expense', 'w-3 h-3', customCategoryIcons);
            return (
              <div key={item.id} className="flex items-center justify-between gap-2 py-1.5 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${catIcon.bg} ${catIcon.text}`}>
                    {catIcon.icon}
                  </span>
                  <div className="min-w-0">
                    <span className="text-slate-200 truncate block">{item.label}</span>
                    <span className="text-[10px] text-slate-500 truncate block">
                      {item.category}
                      {item.subCategory ? ` › ${item.subCategory}` : ''}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <input
                    type="number"
                    step="100"
                    value={item.amount}
                    onChange={(e) => handleEnvelopeAmountChange(item.id, parseFloat(e.target.value) || 0)}
                    className="w-22 px-2 py-1 rounded-lg bg-[#0B0D12] border border-white/8 text-right font-mono-num text-xs text-white focus:border-emerald-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => startEditItem(item)}
                    title="Edit label, bank or category"
                    className="p-1 text-slate-500 hover:text-emerald-400 transition"
                  >
                    <Edit3 className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteEnvelope(item.id)}
                    title="Remove item"
                    className="p-1 text-slate-500 hover:text-rose-400 transition"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Inline Quick-Add directly inside this Bank Transfer card */}
        {inlineAddTarget?.kind === 'transfer' && inlineAddTarget.account === group.account ? (
          <form
            onSubmit={handleAddEnvelope}
            className="rounded-xl bg-[#0B0D12] border border-emerald-500/35 p-3 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-emerald-400">
                Add Budget to {group.account}
              </span>
              <button
                type="button"
                onClick={() => setInlineAddTarget(null)}
                className="text-slate-400 hover:text-white p-0.5"
                title="Cancel"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                required
                autoFocus
                placeholder="Budget name (e.g. Internet, Sewage...)"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:border-emerald-500 focus:outline-none"
              />
              <input
                type="number"
                required
                min="0"
                step="100"
                placeholder="Monthly amount ₹"
                value={newAmount}
                onChange={(e) => setNewAmount(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs font-mono-num text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={newCategory}
                onChange={(e) => {
                  setNewCategory(e.target.value);
                  setNewSubCategory('');
                }}
                className="px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
              >
                {categories.map((c) => (
                  <option key={c} value={c} className="bg-[#12151E]">{c}</option>
                ))}
              </select>
              <select
                value={newSubCategory}
                onChange={(e) => setNewSubCategory(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
              >
                <option value="" className="bg-[#12151E]">Sub-Category: All {newCategory}</option>
                {(subCategoriesMap[newCategory] || []).map((sub) => (
                  <option key={sub} value={sub} className="bg-[#12151E]">{sub}</option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setInlineAddTarget(null)}
                className="px-2.5 py-1 rounded-lg bg-white/5 text-[11px] text-slate-300 hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-[11px]"
              >
                Add Budget
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => openInlineAdd({ kind: 'transfer', account: group.account })}
            className="w-full py-1.5 rounded-lg border border-dashed border-white/10 hover:border-emerald-500/40 text-[11px] font-medium text-slate-400 hover:text-emerald-400 flex items-center justify-center gap-1 transition"
          >
            <Plus className="w-3 h-3" /> Add Budget to {group.account}
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header + Sub-View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            Account Buckets & Payday Split
          </h2>
          <p className="text-xs text-slate-400">
            Track accumulated category balances inside each bank account & run your payday split ({formatMonthLabel(activeMonth)})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {embeddedInAccounts && onBackToAccounts ? (
            <button
              type="button"
              onClick={onBackToAccounts}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 transition"
            >
              ← Back to Accounts & Buckets
            </button>
          ) : (
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#12151E] border border-white/8">
              <button
                type="button"
                onClick={() => setSubView('envelopes')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  subView === 'envelopes'
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" /> Account Buckets
              </button>
              <button
                type="button"
                onClick={() => setSubView('split')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  subView === 'split'
                    ? 'bg-indigo-500/20 text-indigo-400'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Send className="w-3.5 h-3.5" /> Payday Runbook
                {visibleRunbookCount - visibleRunbookDone > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-mono-num">
                    {visibleRunbookCount - visibleRunbookDone}
                  </span>
                )}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ===================================================================
          SUB-VIEW 1: PAYDAY RUNBOOK (3 CLEAN, GUIDED STEPS)
         =================================================================== */}
      {subView === 'split' && (
        <div className="space-y-4">
          {/* STEP 1: Salary Pool (Collapsible compact bar) */}
          <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowStep1Salary((v) => !v)}
                className="flex items-center gap-2 text-left group"
              >
                <span className="w-6 h-6 rounded-full bg-emerald-500/15 text-emerald-400 text-xs font-bold flex items-center justify-center shrink-0">
                  1
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-white group-hover:text-emerald-300 transition flex items-center gap-1.5">
                    Salary Pool & Hub Account
                    {showStep1Salary ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Hub: <strong className="text-emerald-400">{plan.hubAccount}</strong> · Click to edit salaries or log payday income
                  </p>
                </div>
              </button>

              <div className="flex flex-wrap items-center gap-4 text-xs font-mono-num">
                <div>
                  <span className="text-[10px] uppercase text-slate-500 block">Original</span>
                  <span className="text-white font-semibold">{formatINR(totalOriginal)}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-500 block">Budgeted</span>
                  <span className="text-emerald-400 font-semibold">{formatINR(totalBudgetedSalary)}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-500 block">Personal</span>
                  <span className="text-indigo-400 font-semibold">{formatINR(totalNonBudgeted)}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-500 block">Unallocated</span>
                  <span className={`font-bold ${unallocated === 0 ? 'text-emerald-400' : unallocated > 0 ? 'text-amber-400' : 'text-rose-400'}`}>
                    {unallocated >= 0 ? '+' : ''}
                    {formatINR(unallocated)}
                  </span>
                </div>
              </div>
            </div>

            {showStep1Salary && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/6 text-[11px] text-slate-400">
                  <div className="flex items-center gap-1.5">
                    <span>Source Hub Bank:</span>
                    <select
                      value={plan.hubAccount}
                      onChange={(e) => updatePlan({ hubAccount: e.target.value })}
                      className="px-2 py-1 rounded-lg bg-[#0B0D12] border border-white/10 text-xs font-medium text-emerald-400 focus:outline-none"
                    >
                      {accounts.map((a) => (
                        <option key={a.name} value={a.name} className="bg-[#12151E]">
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSalaryId(null);
                        setSalName('');
                        setSalBank(accounts[0]?.name || plan.hubAccount);
                        setSalOriginal('');
                        setSalBudgeted('');
                        setShowSalaryForm((v) => !v);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-semibold transition"
                    >
                      <Plus className="w-3 h-3" /> Add Salary
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyPrevMonthOverrides}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-emerald-400 transition"
                    >
                      <Copy className="w-3 h-3" /> Copy Last Month's Amounts
                    </button>
                  </div>
                </div>

                {showSalaryForm && (
                  <form
                    onSubmit={handleSaveSalaryContributor}
                    className="p-3.5 rounded-xl bg-[#0B0D12] border border-emerald-500/35 grid grid-cols-1 sm:grid-cols-5 gap-2.5 items-end"
                  >
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">Salary Name *</label>
                      <input
                        type="text"
                        required
                        autoFocus
                        placeholder="e.g. Partner Salary"
                        value={salName}
                        onChange={(e) => setSalName(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">Salary Bank</label>
                      <select
                        value={salBank}
                        onChange={(e) => setSalBank(e.target.value)}
                        className="w-full px-2 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                      >
                        {accounts.map((a) => (
                          <option key={a.name} value={a.name} className="bg-[#12151E]">{a.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">Original Salary ₹</label>
                      <input
                        type="number"
                        step="500"
                        placeholder="e.g. 85000"
                        value={salOriginal}
                        onChange={(e) => setSalOriginal(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">Budgeted Share ₹</label>
                      <input
                        type="number"
                        step="500"
                        placeholder="e.g. 50000"
                        value={salBudgeted}
                        onChange={(e) => setSalBudgeted(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-emerald-500/30 text-xs font-mono-num text-emerald-400 focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="submit"
                        className="flex-1 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs"
                      >
                        {editingSalaryId ? 'Save' : 'Add'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowSalaryForm(false);
                          setEditingSalaryId(null);
                        }}
                        className="p-1.5 rounded-lg bg-white/5 text-slate-400 hover:text-white"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </form>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {plan.contributors.map((c) => {
                const personal = (c.originalSalary || 0) - (c.budgetedShare || 0);
                const salKey = `salary::${c.id}`;
                const salLogged = completedKeys.has(salKey);
                return (
                  <div
                    key={c.id}
                    className="rounded-xl bg-[#0B0D12] border border-white/6 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-white">{c.name}</div>
                        <div className="text-[10px] text-indigo-400 font-mono-num">
                          Personal share: {formatINR(personal)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {salLogged ? (
                          <button
                            type="button"
                            onClick={() => unmarkKey(salKey)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/15 text-[10px] font-semibold text-emerald-400"
                          >
                            <CheckCircle2 className="w-3 h-3" /> Salary Logged
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              onLogSalaryIncome(c.sourceAccount || plan.hubAccount, c.budgetedShare, c.name);
                              markKeyDone(salKey);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-[10px] font-semibold text-emerald-400 transition"
                          >
                            <IndianRupee className="w-3 h-3" /> Log Salary
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSalaryId(c.id);
                            setSalName(c.name);
                            setSalBank(c.sourceAccount || plan.hubAccount);
                            setSalOriginal(String(c.originalSalary || 0));
                            setSalBudgeted(String(c.budgetedShare || 0));
                            setShowSalaryForm(true);
                          }}
                          title="Edit salary contributor"
                          className="p-1 text-slate-400 hover:text-emerald-400"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        {plan.contributors.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteSalaryContributor(c.id, c.name)}
                            title="Remove salary contributor"
                            className="p-1 text-slate-500 hover:text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[10px] text-slate-500 mb-0.5">Salary Bank</label>
                        <select
                          value={c.sourceAccount || plan.hubAccount}
                          onChange={(e) => {
                            const val = e.target.value;
                            updatePlan({
                              contributors: plan.contributors.map((x) =>
                                x.id === c.id ? { ...x, sourceAccount: val } : x
                              ),
                            });
                          }}
                          className="w-full px-1.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-[11px] text-slate-200 focus:outline-none"
                        >
                          {accounts.map((a) => (
                            <option key={a.name} value={a.name} className="bg-[#12151E]">{a.name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-500 mb-0.5">Original ₹</label>
                        <input
                          type="number"
                          step="500"
                          value={c.originalSalary}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 0;
                            updatePlan({
                              contributors: plan.contributors.map((x) =>
                                x.id === c.id ? { ...x, originalSalary: val } : x
                              ),
                            });
                          }}
                          className="w-full px-2 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs font-mono-num text-white focus:border-emerald-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-500 mb-0.5">Budgeted ₹</label>
                        <input
                          type="number"
                          step="500"
                          value={c.budgetedShare}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 0;
                            updatePlan({
                              contributors: plan.contributors.map((x) =>
                                x.id === c.id ? { ...x, budgetedShare: val } : x
                              ),
                            });
                          }}
                          className="w-full px-2 py-1.5 rounded-lg bg-[#12151E] border border-emerald-500/30 text-xs font-mono-num text-emerald-400 focus:border-emerald-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
                </div>
              </>
            )}
          </div>

          {/* STEP 2: UPI ₹1,00,000 Daily Limit Optimizer + Step-by-Step Guide */}
          <div
            className={`rounded-2xl border p-4 space-y-3 ${
              upiLoadAnalysis.anyOverLimit
                ? 'bg-rose-500/[0.06] border-rose-500/35'
                : 'bg-[#12151E] border-emerald-500/25'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {upiLoadAnalysis.anyOverLimit ? (
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                )}
                <div>
                  <h3 className="text-xs font-bold text-white">
                    UPI Daily Limit Optimizer ({formatINR(upiLimit, true)} / account / day)
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {upiLoadAnalysis.anyOverLimit
                      ? 'One or more source accounts exceed the ₹1L UPI daily limit. Click Auto-Optimize to split across both salary accounts!'
                      : 'All payday outflows stay safely within the ₹1,00,000 daily UPI limit per bank account.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 text-[11px] text-slate-400">
                  <span>Limit ₹</span>
                  <input
                    type="number"
                    step="10000"
                    value={upiLimit}
                    onChange={(e) => updatePlan({ upiDailyLimit: Math.max(10000, parseFloat(e.target.value) || 100000) })}
                    className="w-24 px-2 py-1 rounded-lg bg-[#0B0D12] border border-white/10 font-mono-num text-xs text-white focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAutoOptimizeUPI}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold transition"
                >
                  <Wand2 className="w-3.5 h-3.5" /> Auto-Optimize UPI
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {upiLoadAnalysis.sources.map((src) => (
                <div key={src.account} className="p-3 rounded-xl bg-[#0B0D12] border border-white/6 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-200 truncate pr-2">{src.account}</span>
                    <span className={`font-mono-num font-bold shrink-0 ${src.overLimit ? 'text-rose-400' : 'text-emerald-400'}`}>
                      {formatINR(src.total)} / {formatINR(upiLimit, true)}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/8 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        src.overLimit ? 'bg-rose-500' : src.pct >= 85 ? 'bg-amber-400' : 'bg-emerald-500'
                      }`}
                      style={{ width: `${src.pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono-num">
                    <span>{src.count} outgoing transfer{src.count > 1 ? 's' : ''}</span>
                    <span>
                      {src.overLimit
                        ? `Over by ${formatINR(src.total - upiLimit)} — split to Day 2 or NEFT`
                        : `${formatINR(upiLimit - src.total)} UPI headroom left`}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Step-by-Step Transfer & Payout Runbook + Customization + Last Updated Bookmark */}
            {(allRunbookSteps.length > 0 || customizeGuide) && (
              <div className="pt-3 border-t border-white/8 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                      Step-by-Step Payday Transfer Guide ({visibleRunbookDone}/{visibleRunbookCount} done)
                    </span>
                    <button
                      type="button"
                      onClick={() => setCustomizeGuide((v) => !v)}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold transition ${
                        customizeGuide
                          ? 'bg-indigo-500 text-white'
                          : 'bg-white/5 hover:bg-white/10 text-slate-300'
                      }`}
                    >
                      <SlidersHorizontal className="w-3 h-3" />
                      {customizeGuide ? 'Done Customizing' : 'Customize'}
                    </button>
                  </div>
                  <span className="text-[11px] text-slate-400 font-mono-num">
                    {lastStoppedInfo
                      ? `Last updated: ${lastStoppedInfo.time} (${lastStoppedInfo.label})`
                      : `Plan updated: ${new Date(plan.updatedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}`}
                  </span>
                </div>

                {customizeGuide && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-indigo-500/10 border border-indigo-500/25 text-[11px]">
                    <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includePayoutsInGuide}
                        onChange={(e) => updatePlan({ runbookIncludePayouts: e.target.checked })}
                        className="accent-emerald-500 rounded"
                      />
                      <span>Include Direct Payouts ({directPayouts.length}) in Step-by-Step Guide</span>
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        updatePlan({
                          runbookOrder: [],
                          runbookHiddenKeys: [],
                          runbookIncludePayouts: true,
                        })
                      }
                      className="inline-flex items-center gap-1 text-slate-300 hover:text-white transition"
                    >
                      <RotateCcw className="w-3 h-3" /> Reset Order & Visibility
                    </button>
                  </div>
                )}

                <div className="space-y-1.5">
                  {orderedRunbook.map((step, idx) => {
                    const isEditingDirect =
                      step.kind === 'direct' && editingItemId === step.item.id && editDraft;

                    if (isEditingDirect && editDraft) {
                      return (
                        <div
                          key={step.key}
                          className="p-3 rounded-xl bg-[#0B0D12] border border-emerald-500/40 space-y-2 text-xs"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                            <input
                              type="text"
                              value={editDraft.label}
                              onChange={(e) => setEditDraft({ ...editDraft, label: e.target.value })}
                              placeholder="Payout name"
                              className="px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                            />
                            <select
                              value={editDraft.account}
                              onChange={(e) => setEditDraft({ ...editDraft, account: e.target.value })}
                              className="px-2 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                            >
                              {accounts.map((a) => (
                                <option key={a.name} value={a.name} className="bg-[#12151E]">{a.name}</option>
                              ))}
                            </select>
                            <select
                              value={editDraft.category}
                              onChange={(e) => setEditDraft({ ...editDraft, category: e.target.value, subCategory: undefined })}
                              className="px-2 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                            >
                              {categories.map((c) => (
                                <option key={c} value={c} className="bg-[#12151E]">{c}</option>
                              ))}
                            </select>
                            <select
                              value={editDraft.subCategory || ''}
                              onChange={(e) => setEditDraft({ ...editDraft, subCategory: e.target.value || undefined })}
                              className="px-2 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                            >
                              <option value="" className="bg-[#12151E]">All {editDraft.category}</option>
                              {(subCategoriesMap[editDraft.category] || []).map((sub) => (
                                <option key={sub} value={sub} className="bg-[#12151E]">{sub}</option>
                              ))}
                            </select>
                            <input
                              type="number"
                              step="100"
                              value={editDraft.amount}
                              onChange={(e) => setEditDraft({ ...editDraft, amount: parseFloat(e.target.value) || 0 })}
                              className="px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                            />
                          </div>
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingItemId(null);
                                setEditDraft(null);
                              }}
                              className="px-3 py-1 rounded-lg bg-white/5 text-slate-400 text-[11px]"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={saveEditItem}
                              className="px-3.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-[11px]"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={step.key}
                        className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs transition ${
                          step.hidden
                            ? 'bg-[#0B0D12]/40 border-dashed border-white/10 opacity-50'
                            : step.done
                            ? 'bg-emerald-500/[0.06] border-emerald-500/25 opacity-75'
                            : 'bg-[#0B0D12] border-white/8'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                              step.done
                                ? 'bg-emerald-500/20 text-emerald-400'
                                : step.kind === 'direct'
                                ? 'bg-amber-500/20 text-amber-300'
                                : 'bg-indigo-500/20 text-indigo-300'
                            }`}
                          >
                            {step.done ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-slate-200">{step.sourceAccount}</span>
                              <ArrowRight className="w-3 h-3 text-slate-500 shrink-0" />
                              <span className="font-semibold text-white">{step.targetLabel}</span>
                              {step.kind === 'direct' ? (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded uppercase bg-amber-500/15 text-amber-300">
                                  Direct Payout
                                </span>
                              ) : (
                                <span
                                  className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase ${
                                    step.day === 1
                                      ? 'bg-emerald-500/15 text-emerald-400'
                                      : 'bg-amber-500/20 text-amber-300'
                                  }`}
                                >
                                  {step.day === 1 ? 'Day 1 · UPI' : 'Day 2 · UPI / NEFT'}
                                </span>
                              )}
                            </div>
                            {step.completedAt && (
                              <span className="text-[10px] text-emerald-400/80 font-mono-num">
                                Completed {new Date(step.completedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono-num font-bold text-white">{formatINR(step.amount)}</span>
                          {customizeGuide ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => moveRunbookStep(step.key, -1)}
                                disabled={idx === 0}
                                title="Move step up"
                                className="p-1 rounded bg-white/5 hover:bg-white/10 disabled:opacity-30 text-slate-300"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveRunbookStep(step.key, 1)}
                                disabled={idx === orderedRunbook.length - 1}
                                title="Move step down"
                                className="p-1 rounded bg-white/5 hover:bg-white/10 disabled:opacity-30 text-slate-300"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleHideRunbookStep(step.key)}
                                title={step.hidden ? 'Show step in guide' : 'Hide step from guide'}
                                className="p-1 rounded bg-white/5 hover:bg-white/10 text-slate-300"
                              >
                                {step.hidden ? <EyeOff className="w-3.5 h-3.5 text-rose-400" /> : <Eye className="w-3.5 h-3.5 text-emerald-400" />}
                              </button>
                            </div>
                          ) : (
                            <>
                              {step.done ? (
                                <button
                                  type="button"
                                  onClick={() => unmarkKey(step.key)}
                                  className="text-[11px] text-slate-400 hover:text-white underline"
                                >
                                  Undo
                                </button>
                              ) : step.kind === 'transfer' ? (
                                <button
                                  type="button"
                                  onClick={() => handleSingleTapTransfer(step.group)}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-semibold transition"
                                >
                                  Mark Completed
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleDirectPayout(step.item)}
                                  className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-semibold transition"
                                >
                                  Log Paid
                                </button>
                              )}

                              {/* Edit & Delete controls on every guide step */}
                              <button
                                type="button"
                                onClick={() => {
                                  if (step.kind === 'direct') {
                                    startEditItem(step.item);
                                  } else {
                                    setShowStep3Details(true);
                                    setSplitFilter('all');
                                  }
                                }}
                                title={step.kind === 'direct' ? 'Edit direct payout' : 'Edit bank transfer items in Step 3'}
                                className="p-1 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-white/5 transition"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (step.kind === 'direct') {
                                    if (await orbitConfirm({ title: 'Delete Direct Payout', message: `Delete direct payout "${step.item.label}"?` })) {
                                      handleDeleteEnvelope(step.item.id);
                                    }
                                  } else {
                                    handleRemoveBankGroup(step.group.account);
                                  }
                                }}
                                title={step.kind === 'direct' ? 'Delete direct payout' : 'Remove bank transfer group'}
                                className="p-1 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* STEP 3: Detailed Bank Transfer Cards & Direct Payouts (Collapsible to keep screen calm) */}
          <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowStep3Details((v) => !v)}
                className="flex items-center gap-2 text-left group"
              >
                <span className="w-6 h-6 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-bold flex items-center justify-center shrink-0">
                  3
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-white group-hover:text-indigo-300 transition flex items-center gap-1.5">
                    Edit Transfer Breakdown by Bank & Direct Payouts
                    {showStep3Details ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {totalPendingCount} pending · {totalCompletedCount} completed · Expand to tweak individual items or source banks
                  </p>
                </div>
              </button>

              {pendingTransfers.filter((g) => g.total > 0).length > 0 && (
                <button
                  type="button"
                  onClick={handleExecuteAllRemaining}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-xs font-semibold text-white transition"
                >
                  <CheckCheck className="w-4 h-4" /> Transfer All Pending ({pendingTransfers.filter((g) => g.total > 0).length})
                </button>
              )}
            </div>

            {showStep3Details && (
              <div className="space-y-4 pt-3 border-t border-white/6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0B0D12] border border-white/8 w-fit">
                    <button
                      type="button"
                      onClick={() => setSplitFilter('pending')}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                        splitFilter === 'pending'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" /> Pending ({totalPendingCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setSplitFilter('completed')}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                        splitFilter === 'completed'
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Completed ({totalCompletedCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setSplitFilter('all')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                        splitFilter === 'all' ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      All
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openInlineAdd({ kind: 'new-bank' })}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 transition"
                    >
                      <Plus className="w-3.5 h-3.5 text-emerald-400" /> Add Bank Transfer
                    </button>
                    <button
                      type="button"
                      onClick={() => openInlineAdd({ kind: 'direct' })}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-xs font-semibold text-amber-300 transition"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Direct Payout
                    </button>
                  </div>
                </div>

                {/* Inline form to start a transfer to a new bank account */}
                {inlineAddTarget?.kind === 'new-bank' && (
                  <form
                    onSubmit={handleAddEnvelope}
                    className="rounded-2xl bg-[#0B0D12] border border-emerald-500/35 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-xs font-semibold text-emerald-400">New Bank Transfer Budget</h4>
                        <p className="text-[11px] text-slate-400">Pick which bank account receives this budget from {plan.hubAccount}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setInlineAddTarget(null)}
                        className="p-1 text-slate-400 hover:text-white"
                        title="Cancel"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Transfer To Bank</label>
                        <select
                          value={newAccount}
                          onChange={(e) => setNewAccount(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-xl bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                        >
                          {accounts
                            .filter((a) => a.name !== plan.hubAccount)
                            .map((a) => (
                              <option key={a.name} value={a.name} className="bg-[#12151E]">{a.name}</option>
                            ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Budget Label</label>
                        <input
                          type="text"
                          required
                          autoFocus
                          placeholder="e.g. Internet, EMI..."
                          value={newLabel}
                          onChange={(e) => setNewLabel(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-xl bg-[#12151E] border border-white/10 text-xs text-white focus:border-emerald-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Category</label>
                        <select
                          value={newCategory}
                          onChange={(e) => {
                            setNewCategory(e.target.value);
                            setNewSubCategory('');
                          }}
                          className="w-full px-2.5 py-2 rounded-xl bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                        >
                          {categories.map((c) => (
                            <option key={c} value={c} className="bg-[#12151E]">{c}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Sub-Category</label>
                        <select
                          value={newSubCategory}
                          onChange={(e) => setNewSubCategory(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-xl bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                        >
                          <option value="" className="bg-[#12151E]">All {newCategory}</option>
                          {(subCategoriesMap[newCategory] || []).map((sub) => (
                            <option key={sub} value={sub} className="bg-[#12151E]">{sub}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Monthly Amount (₹)</label>
                        <div className="flex gap-1.5">
                          <input
                            type="number"
                            required
                            min="0"
                            step="100"
                            placeholder="1000"
                            value={newAmount}
                            onChange={(e) => setNewAmount(e.target.value)}
                            className="flex-1 min-w-0 px-2.5 py-2 rounded-xl bg-[#12151E] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                          />
                          <button
                            type="submit"
                            className="px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs shrink-0"
                          >
                            Add
                          </button>
                        </div>
                      </div>
                    </div>
                  </form>
                )}

          {/* Pending Section */}
          {(splitFilter === 'pending' || splitFilter === 'all') && (
            <div className="space-y-4">
              {pendingTransfers.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" /> Pending Bank Transfers ({pendingTransfers.length})
                  </h3>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {pendingTransfers.map((g) => renderTransferCard(g, false))}
                  </div>
                </div>
              )}

              {(pendingPayouts.length > 0 || inlineAddTarget?.kind === 'direct') && (
                <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                      Pending Direct Payouts ({pendingPayouts.length})
                    </h3>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono-num text-slate-400">
                        {formatINR(pendingPayouts.reduce((s, i) => s + i.amount, 0))}
                      </span>
                      <button
                        type="button"
                        onClick={() => openInlineAdd({ kind: 'direct' })}
                        className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-[11px] font-semibold text-amber-300 flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" /> Add Payout
                      </button>
                    </div>
                  </div>

                  {inlineAddTarget?.kind === 'direct' && (
                    <form
                      onSubmit={handleAddEnvelope}
                      className="rounded-xl bg-[#0B0D12] border border-amber-500/35 p-3 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-amber-300">
                          New Direct Payout (Paid directly to person / landlord / biller)
                        </span>
                        <button
                          type="button"
                          onClick={() => setInlineAddTarget(null)}
                          className="text-slate-400 hover:text-white p-0.5"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                        <input
                          type="text"
                          required
                          autoFocus
                          placeholder="Payee / Label (e.g. Rent, Family Support)"
                          value={newLabel}
                          onChange={(e) => setNewLabel(e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:border-amber-500 focus:outline-none"
                        />
                        <select
                          value={newAccount}
                          onChange={(e) => setNewAccount(e.target.value)}
                          title="Pay from which account"
                          className="px-2 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                        >
                          {accounts.map((a) => (
                            <option key={a.name} value={a.name} className="bg-[#12151E]">From: {a.name}</option>
                          ))}
                        </select>
                        <select
                          value={newCategory}
                          onChange={(e) => {
                            setNewCategory(e.target.value);
                            setNewSubCategory('');
                          }}
                          className="px-2 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                        >
                          {categories.map((c) => (
                            <option key={c} value={c} className="bg-[#12151E]">{c}</option>
                          ))}
                        </select>
                        <select
                          value={newSubCategory}
                          onChange={(e) => setNewSubCategory(e.target.value)}
                          className="px-2 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                        >
                          <option value="" className="bg-[#12151E]">All {newCategory}</option>
                          {(subCategoriesMap[newCategory] || []).map((sub) => (
                            <option key={sub} value={sub} className="bg-[#12151E]">{sub}</option>
                          ))}
                        </select>
                        <div className="flex gap-1.5">
                          <input
                            type="number"
                            required
                            min="0"
                            step="100"
                            placeholder="₹ Amount"
                            value={newAmount}
                            onChange={(e) => setNewAmount(e.target.value)}
                            className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                          />
                          <button
                            type="submit"
                            className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs shrink-0"
                          >
                            Add
                          </button>
                        </div>
                      </div>
                    </form>
                  )}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {pendingPayouts.map((item) => {
                      const iconStyle = getCategoryIcon(item.category, 'expense', 'w-3.5 h-3.5', customCategoryIcons);
                      const isEditing = editingItemId === item.id && editDraft;
                      if (isEditing && editDraft) {
                        return (
                          <div
                            key={item.id}
                            className="p-2.5 rounded-xl bg-[#0B0D12] border border-emerald-500/40 space-y-2"
                          >
                            <div className="grid grid-cols-2 gap-1.5">
                              <input
                                type="text"
                                value={editDraft.label}
                                onChange={(e) => setEditDraft({ ...editDraft, label: e.target.value })}
                                className="px-2 py-1 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                              />
                              <input
                                type="number"
                                step="100"
                                value={editDraft.amount}
                                onChange={(e) => setEditDraft({ ...editDraft, amount: parseFloat(e.target.value) || 0 })}
                                className="px-2 py-1 rounded-lg bg-[#12151E] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                              />
                            </div>
                            <div className="grid grid-cols-3 gap-1.5">
                              <select
                                value={editDraft.account}
                                onChange={(e) => setEditDraft({ ...editDraft, account: e.target.value })}
                                className="px-1.5 py-1 rounded-lg bg-[#12151E] border border-white/10 text-[10px] text-white focus:outline-none"
                              >
                                {accounts.map((a) => (
                                  <option key={a.name} value={a.name} className="bg-[#12151E]">{a.name}</option>
                                ))}
                              </select>
                              <select
                                value={editDraft.category}
                                onChange={(e) => setEditDraft({ ...editDraft, category: e.target.value, subCategory: undefined })}
                                className="px-1.5 py-1 rounded-lg bg-[#12151E] border border-white/10 text-[10px] text-white focus:outline-none"
                              >
                                {categories.map((c) => (
                                  <option key={c} value={c} className="bg-[#12151E]">{c}</option>
                                ))}
                              </select>
                              <select
                                value={editDraft.subCategory || ''}
                                onChange={(e) => setEditDraft({ ...editDraft, subCategory: e.target.value || undefined })}
                                className="px-1.5 py-1 rounded-lg bg-[#12151E] border border-white/10 text-[10px] text-white focus:outline-none"
                              >
                                <option value="" className="bg-[#12151E]">All {editDraft.category}</option>
                                {(subCategoriesMap[editDraft.category] || []).map((sub) => (
                                  <option key={sub} value={sub} className="bg-[#12151E]">{sub}</option>
                                ))}
                              </select>
                            </div>
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingItemId(null);
                                  setEditDraft(null);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-white/5 text-[11px] text-slate-400"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={saveEditItem}
                                className="px-3 py-1 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-[11px]"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        );
                      }
                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#0B0D12] border border-white/6"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${iconStyle.bg} ${iconStyle.text}`}>
                              {iconStyle.icon}
                            </span>
                            <div className="min-w-0">
                              <span className="text-xs font-medium text-slate-200 truncate block">{item.label}</span>
                              <span className="text-[10px] text-slate-500 truncate block">
                                {item.account} · {item.category}{item.subCategory ? ` › ${item.subCategory}` : ''}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <input
                              type="number"
                              step="100"
                              value={item.amount}
                              onChange={(e) => handleEnvelopeAmountChange(item.id, parseFloat(e.target.value) || 0)}
                              className="w-20 px-2 py-1 rounded-lg bg-[#12151E] border border-white/10 text-right font-mono-num text-xs text-white focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleDirectPayout(item)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-semibold transition"
                            >
                              Log Paid
                            </button>
                            <button
                              type="button"
                              onClick={() => startEditItem(item)}
                              title="Edit payout details"
                              className="p-1 text-slate-400 hover:text-emerald-400"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteEnvelope(item.id)}
                              className="p-1 text-slate-500 hover:text-rose-400"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {pendingTransfers.length === 0 && pendingPayouts.length === 0 && (
                <div className="rounded-2xl bg-[#12151E] border border-emerald-500/25 p-8 text-center space-y-1">
                  <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-white">All payday transfers & payouts are complete for {formatMonthLabel(activeMonth)}!</p>
                  <p className="text-xs text-slate-400">Switch to the Completed tab to review or undo any mark.</p>
                </div>
              )}
            </div>
          )}

          {/* Completed Section */}
          {(splitFilter === 'completed' || splitFilter === 'all') && (
            <div className="space-y-4">
              {completedTransfers.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Completed Bank Transfers ({completedTransfers.length})
                  </h3>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {completedTransfers.map((g) => renderTransferCard(g, true))}
                  </div>
                </div>
              )}

              {completedPayouts.length > 0 && (
                <div className="rounded-2xl bg-[#12151E] border border-emerald-500/20 p-4 space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                    Completed Direct Payouts ({completedPayouts.length})
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {completedPayouts.map((item) => {
                      const key = `direct::${item.id}`;
                      const iconStyle = getCategoryIcon(item.category, 'expense', 'w-3.5 h-3.5', customCategoryIcons);
                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#0B0D12] border border-emerald-500/20"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${iconStyle.bg} ${iconStyle.text}`}>
                              {iconStyle.icon}
                            </span>
                            <span className="text-xs font-medium text-slate-200 truncate">{item.label}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xs font-mono-num text-emerald-400 font-semibold">
                              {formatINR(item.amount)}
                            </span>
                            <button
                              type="button"
                              onClick={() => unmarkKey(key)}
                              className="text-[11px] text-slate-400 hover:text-white underline"
                            >
                              Undo
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {splitFilter === 'completed' && completedTransfers.length === 0 && completedPayouts.length === 0 && (
                <div className="rounded-2xl bg-[#12151E] border border-white/8 p-8 text-center">
                  <p className="text-xs text-slate-400">No transfers marked completed for {formatMonthLabel(activeMonth)} yet.</p>
                </div>
              )}
            </div>
          )}

          {/* Hub Daily Envelopes Summary */}
          <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-white">Stays in {plan.hubAccount} (Daily Envelopes)</h3>
                <p className="text-[11px] text-slate-400">No transfer needed — stays in your hub account for daily spends</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-mono-num text-emerald-400 font-bold">
                  {formatINR(hubStayEnvelopes.reduce((s, i) => s + i.amount, 0))}
                </span>
                <button
                  type="button"
                  onClick={() => openInlineAdd({ kind: 'stay' })}
                  className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-medium text-slate-300 flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> Add Daily Budget
                </button>
              </div>
            </div>

            {inlineAddTarget?.kind === 'stay' && (
              <form
                onSubmit={handleAddEnvelope}
                className="rounded-xl bg-[#0B0D12] border border-emerald-500/35 p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-emerald-400">
                    Add Daily Budget in {plan.hubAccount}
                  </span>
                  <button
                    type="button"
                    onClick={() => setInlineAddTarget(null)}
                    className="text-slate-400 hover:text-white p-0.5"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="Budget label (e.g. Grocery, Milk)"
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:border-emerald-500 focus:outline-none"
                  />
                  <select
                    value={newCategory}
                    onChange={(e) => {
                      setNewCategory(e.target.value);
                      setNewSubCategory('');
                    }}
                    className="px-2 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c} className="bg-[#12151E]">{c}</option>
                    ))}
                  </select>
                  <select
                    value={newSubCategory}
                    onChange={(e) => setNewSubCategory(e.target.value)}
                    className="px-2 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                  >
                    <option value="" className="bg-[#12151E]">All {newCategory}</option>
                    {(subCategoriesMap[newCategory] || []).map((sub) => (
                      <option key={sub} value={sub} className="bg-[#12151E]">{sub}</option>
                    ))}
                  </select>
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      required
                      min="0"
                      step="100"
                      placeholder="₹ Amount"
                      value={newAmount}
                      onChange={(e) => setNewAmount(e.target.value)}
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs shrink-0"
                    >
                      Add
                    </button>
                  </div>
                </div>
              </form>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {hubStayEnvelopes.map((item) => {
                const catIcon = getCategoryIcon(item.category, 'expense', 'w-3 h-3', customCategoryIcons);
                const isEditing = editingItemId === item.id && editDraft;
                if (isEditing && editDraft) {
                  return (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-xl bg-[#0B0D12] border border-emerald-500/40 space-y-2"
                    >
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          value={editDraft.label}
                          onChange={(e) => setEditDraft({ ...editDraft, label: e.target.value })}
                          className="px-2 py-1 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                        />
                        <input
                          type="number"
                          step="100"
                          value={editDraft.amount}
                          onChange={(e) => setEditDraft({ ...editDraft, amount: parseFloat(e.target.value) || 0 })}
                          className="px-2 py-1 rounded-lg bg-[#12151E] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        <select
                          value={editDraft.account}
                          onChange={(e) => {
                            const nextAcc = e.target.value;
                            setEditDraft({
                              ...editDraft,
                              account: nextAcc,
                              mode: nextAcc === plan.hubAccount ? 'stay' : 'transfer',
                            });
                          }}
                          className="px-1.5 py-1 rounded-lg bg-[#12151E] border border-white/10 text-[10px] text-white focus:outline-none"
                        >
                          {accounts.map((a) => (
                            <option key={a.name} value={a.name} className="bg-[#12151E]">{a.name}</option>
                          ))}
                        </select>
                        <select
                          value={editDraft.category}
                          onChange={(e) => setEditDraft({ ...editDraft, category: e.target.value, subCategory: undefined })}
                          className="px-1.5 py-1 rounded-lg bg-[#12151E] border border-white/10 text-[10px] text-white focus:outline-none"
                        >
                          {categories.map((c) => (
                            <option key={c} value={c} className="bg-[#12151E]">{c}</option>
                          ))}
                        </select>
                        <select
                          value={editDraft.subCategory || ''}
                          onChange={(e) => setEditDraft({ ...editDraft, subCategory: e.target.value || undefined })}
                          className="px-1.5 py-1 rounded-lg bg-[#12151E] border border-white/10 text-[10px] text-white focus:outline-none"
                        >
                          <option value="" className="bg-[#12151E]">All {editDraft.category}</option>
                          {(subCategoriesMap[editDraft.category] || []).map((sub) => (
                            <option key={sub} value={sub} className="bg-[#12151E]">{sub}</option>
                          ))}
                        </select>
                      </div>
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingItemId(null);
                            setEditDraft(null);
                          }}
                          className="px-2 py-1 rounded-lg bg-white/5 text-[11px] text-slate-400"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={saveEditItem}
                          className="px-3 py-1 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-[11px]"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  );
                }
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/6 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${catIcon.bg} ${catIcon.text}`}>
                        {catIcon.icon}
                      </span>
                      <div className="min-w-0">
                        <span className="text-slate-300 truncate block">{item.label}</span>
                        <span className="text-[10px] text-slate-500 truncate block">
                          {item.category}{item.subCategory ? ` › ${item.subCategory}` : ''}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <input
                        type="number"
                        step="100"
                        value={item.amount}
                        onChange={(e) => handleEnvelopeAmountChange(item.id, parseFloat(e.target.value) || 0)}
                        className="w-20 px-1.5 py-0.5 rounded bg-[#12151E] border border-white/8 text-right font-mono-num text-xs text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => startEditItem(item)}
                        title="Edit daily envelope"
                        className="p-1 text-slate-400 hover:text-emerald-400"
                      >
                        <Edit3 className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteEnvelope(item.id)}
                        className="p-1 text-slate-500 hover:text-rose-400"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================
          SUB-VIEW 2: ACCOUNT BUCKETS (ACCUMULATED CATEGORY BALANCES PER BANK)
         =================================================================== */}
      {subView === 'envelopes' && (
        <div className="space-y-5">
          <div className="rounded-2xl bg-gradient-to-r from-[#151B28] to-[#12151E] border border-emerald-500/25 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Wallet className="w-5 h-5 text-emerald-400 shrink-0" />
              <div>
                <h3 className="text-sm font-semibold text-white">Accumulated Category Buckets per Bank Account</h3>
                <p className="text-[11px] text-slate-400">
                  See exactly how much has accumulated from previous months + this payday inside each bank account. Move any category between accounts in 1 click.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSubView('split')}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/35 text-xs font-semibold text-indigo-300 transition"
            >
              <Send className="w-3.5 h-3.5" /> Open Payday Runbook
            </button>
          </div>

          {envelopesByAccount.length === 0 ? (
            <div className="rounded-2xl bg-[#12151E] border border-dashed border-white/10 p-8 text-center space-y-2">
              <p className="text-sm font-semibold text-white">No Account Buckets Set Up Yet</p>
              <p className="text-xs text-slate-400">
                Click <strong>+ Add Budget Bucket</strong> above to assign categories like Internet, Sewage, Current Bill, or Daily Spends to your bank accounts.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {envelopesByAccount.map((group) => {
                const badge = getAccountBadge(group.accountName, 'w-4 h-4', customAccountIcons);
                return (
                  <div
                    key={group.accountName}
                    className="rounded-2xl bg-[#12151E] border border-white/8 p-5 flex flex-col justify-between space-y-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/6">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                            style={{ backgroundColor: badge.bg, color: badge.color }}
                          >
                            {badge.icon}
                          </span>
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold text-white truncate">{group.accountName}</h3>
                            <span className="text-[11px] text-slate-400">
                              {group.items.length} category bucket{group.items.length > 1 ? 's' : ''}
                            </span>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="block text-[10px] uppercase text-slate-500">Actual Bank Balance</span>
                          <span className="text-base font-bold font-mono-num text-white">
                            {formatINR(group.actualBalance)}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-3 mt-4">
                        {group.items.map((item) => {
                          const over = item.remaining < 0;
                          const isAccumulating = item.rollover !== false;
                          const iconStyle = getCategoryIcon(item.category, 'expense', 'w-3.5 h-3.5', customCategoryIcons);

                          return (
                            <div
                              key={item.id}
                              className="p-3 rounded-xl bg-[#0B0D12] border border-white/6 space-y-2"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <button
                                  type="button"
                                  onClick={() => onOpenCategoryLedger(group.accountName, item.category)}
                                  className="flex items-center gap-2 min-w-0 text-left group"
                                >
                                  <span className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${iconStyle.bg} ${iconStyle.text}`}>
                                    {iconStyle.icon}
                                  </span>
                                  <span className="font-semibold text-white truncate group-hover:text-emerald-400 transition">
                                    {item.label}
                                  </span>
                                </button>

                                <span
                                  className={`font-mono-num font-bold px-2 py-0.5 rounded-md text-xs ${
                                    over
                                      ? 'bg-rose-500/15 text-rose-400'
                                      : item.remaining === 0
                                      ? 'bg-white/5 text-slate-400'
                                      : 'bg-emerald-500/15 text-emerald-400'
                                  }`}
                                >
                                  {over ? `-${formatINR(Math.abs(item.remaining))}` : `${formatINR(item.remaining)} available`}
                                </span>
                              </div>

                              {/* Clear Accumulation Formula Strip */}
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-mono-num text-slate-400">
                                {item.carryIn > 0 && (
                                  <span className="text-indigo-300">
                                    Prev Accumulated: <strong>{formatINR(item.carryIn)}</strong>
                                  </span>
                                )}
                                <span className="flex items-center gap-1">
                                  Payday Add:
                                  <input
                                    type="number"
                                    step="100"
                                    value={item.amount}
                                    onChange={(e) => handleEnvelopeAmountChange(item.id, parseFloat(e.target.value) || 0)}
                                    className="w-18 px-1.5 py-0.5 rounded bg-[#12151E] border border-white/10 text-right text-white font-semibold focus:border-emerald-500 focus:outline-none"
                                  />
                                </span>
                                <span>
                                  Spent: <strong className="text-slate-200">{formatINR(item.spent)}</strong>
                                </span>
                              </div>

                              {/* Quick Controls: Accumulate Toggle + 1-Click Move to Another Account + Delete */}
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/5 text-[10px]">
                                <button
                                  type="button"
                                  onClick={() => handleToggleRollover(item.id)}
                                  title="Toggle whether unspent money accumulates month-to-month"
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold transition ${
                                    isAccumulating
                                      ? 'bg-emerald-500/15 text-emerald-400'
                                      : 'bg-white/5 text-slate-400 hover:text-white'
                                  }`}
                                >
                                  <RefreshCw className="w-3 h-3" />
                                  {isAccumulating ? 'Accumulates Monthly' : 'Resets Monthly'}
                                </button>

                                <div className="flex items-center gap-1.5">
                                  <span className="text-slate-500 flex items-center gap-1">
                                    <ArrowRightLeft className="w-3 h-3" />
                                  </span>
                                  <select
                                    value={item.account}
                                    onChange={(e) => handleMoveEnvelopeToAccount(item.id, e.target.value)}
                                    title="Move this category bucket to another bank account"
                                    className="px-2 py-0.5 rounded-md bg-[#12151E] border border-white/10 text-[10px] text-slate-300 focus:border-emerald-500 focus:outline-none max-w-[140px]"
                                  >
                                    {accounts.map((a) => (
                                      <option key={a.name} value={a.name} className="bg-[#12151E]">
                                        {a.name}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteEnvelope(item.id)}
                                    title="Remove bucket"
                                    className="p-1 text-slate-500 hover:text-rose-400"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-white/6 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num">
                        <span className="text-slate-400">
                          Total Reserved in Buckets: <strong className="text-white">{formatINR(group.totalRemaining)}</strong>
                        </span>
                        <span className={group.buffer >= 0 ? 'text-emerald-400' : 'text-amber-400'}>
                          {group.buffer >= 0
                            ? `Unassigned Free Cash: +${formatINR(group.buffer)}`
                            : `Short vs Buckets: ${formatINR(group.buffer)}`}
                        </span>
                      </div>
                      {((inlineAddTarget?.kind === 'transfer' && inlineAddTarget.account === group.accountName) ||
                        (inlineAddTarget?.kind === 'stay' && group.accountName === plan.hubAccount)) ? (
                        <form
                          onSubmit={handleAddEnvelope}
                          className="rounded-xl bg-[#0B0D12] border border-emerald-500/35 p-3 space-y-2"
                        >
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              required
                              autoFocus
                              placeholder="Budget name"
                              value={newLabel}
                              onChange={(e) => setNewLabel(e.target.value)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                            />
                            <input
                              type="number"
                              required
                              min="0"
                              step="100"
                              placeholder="₹ Amount"
                              value={newAmount}
                              onChange={(e) => setNewAmount(e.target.value)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <select
                              value={newCategory}
                              onChange={(e) => {
                                setNewCategory(e.target.value);
                                setNewSubCategory('');
                              }}
                              className="px-2 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                            >
                              {categories.map((c) => (
                                <option key={c} value={c} className="bg-[#12151E]">{c}</option>
                              ))}
                            </select>
                            <select
                              value={newSubCategory}
                              onChange={(e) => setNewSubCategory(e.target.value)}
                              className="px-2 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                            >
                              <option value="" className="bg-[#12151E]">All {newCategory}</option>
                              {(subCategoriesMap[newCategory] || []).map((sub) => (
                                <option key={sub} value={sub} className="bg-[#12151E]">{sub}</option>
                              ))}
                            </select>
                          </div>
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setInlineAddTarget(null)}
                              className="px-2.5 py-1 rounded-lg bg-white/5 text-[11px] text-slate-300"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              className="px-3 py-1 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-[11px]"
                            >
                              Add Bucket
                            </button>
                          </div>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            openInlineAdd(
                              group.accountName === plan.hubAccount
                                ? { kind: 'stay' }
                                : { kind: 'transfer', account: group.accountName }
                            )
                          }
                          className="w-full py-1.5 rounded-lg border border-dashed border-white/10 hover:border-emerald-500/40 text-[11px] font-medium text-slate-400 hover:text-emerald-400 flex items-center justify-center gap-1 transition"
                        >
                          <Plus className="w-3 h-3" /> Add Category Bucket to {group.accountName}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
