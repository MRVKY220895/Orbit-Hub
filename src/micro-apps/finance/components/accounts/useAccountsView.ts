import React, { useEffect, useMemo, useState } from 'react';
import { computeEnvelopeMonthStatus, createDefaultPaydayPlan, getMonthKey } from '../../store';
import type { ComputedAccount } from '../../store';
import type { AccountMeta, BudgetEnvelopeItem, CustomIconConfig, PaydayPlan, Transaction } from '../../types';

export interface AccountsViewProps {
  accounts: ComputedAccount[];
  allTransactions: Transaction[];
  categories: string[];
  subCategoriesMap?: Record<string, string[]>;
  paydayPlan?: PaydayPlan;
  activeMonth: string;
  customAccountIcons?: Record<string, CustomIconConfig>;
  customCategoryIcons?: Record<string, CustomIconConfig>;
  openPaydaySignal?: number;
  onOpenPaydayInBills?: () => void;
  onAddAccount: (acc: AccountMeta) => void;
  onUpdateOpeningBalance: (name: string, openingBalance: number) => void;
  onUpdateAccountNote: (name: string, note: string) => void;
  onQuickTransfer: () => void;
  onSelectAccount: (accountName: string) => void;
  onOpenCategoryLedger: (account: string, category: string) => void;
  onCustomizeAccountIcon: (accountName: string) => void;
  onSavePaydayPlan: (next: PaydayPlan) => void;
  onExecutePaydayTransfer: (fromAccount: string, toAccount: string, amount: number, notes: string) => void;
  onExecuteDirectPayout: (account: string, category: string, amount: number, notes: string, subCategory?: string) => void;
  onLogSalaryIncome: (account: string, amount: number, contributorName: string) => void;
}

export function useAccountsView({ accounts, allTransactions, categories, subCategoriesMap = {}, paydayPlan: incomingPlan, activeMonth, customAccountIcons, customCategoryIcons, openPaydaySignal = 0, onOpenPaydayInBills, onAddAccount, onUpdateOpeningBalance, onUpdateAccountNote, onQuickTransfer, onSelectAccount, onOpenCategoryLedger, onCustomizeAccountIcon, onSavePaydayPlan, onExecutePaydayTransfer, onExecuteDirectPayout, onLogSalaryIncome }: AccountsViewProps) {
  const plan = incomingPlan || createDefaultPaydayPlan();
  const [paydayOpen, setPaydayOpen] = useState(false);
  const [groupFilter, setGroupFilter] = useState<'all' | AccountMeta['group']>('all');
  const [microChartMode, setMicroChartMode] = useState<'bar' | 'pie'>('bar');
  const [viewMode, setViewMode] = useState<'bento' | 'cards' | 'table'>('bento');
  const [selectedBentoAcc, setSelectedBentoAcc] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newGroup, setNewGroup] = useState<AccountMeta['group']>('bank');
  const [newOpening, setNewOpening] = useState('0');
  const [newNote, setNewNote] = useState('');

  // Quick Add Category Bucket form
  const [addingBucketForAccount, setAddingBucketForAccount] = useState<string | null>(null);
  const [bucketLabel, setBucketLabel] = useState('');
  const [bucketCategory, setBucketCategory] = useState(categories[0] || 'Bills');
  const [bucketSubCategory, setBucketSubCategory] = useState('');
  const [bucketAmount, setBucketAmount] = useState('');

  // Inline bucket editor (keeps tile cards ultra-clean until user clicks Edit)
  const [editingBucketId, setEditingBucketId] = useState<string | null>(null);
  const [bucketEditDraft, setBucketEditDraft] = useState<BudgetEnvelopeItem | null>(null);

  // Expanded sub-dropdown rows in Table / List view
  const [expandedTableRows, setExpandedTableRows] = useState<Record<string, boolean>>({});
  // Show / Hide Category Buckets on Tile cards (global + per-account override)
  const [showTileBucketsGlobal, setShowTileBucketsGlobal] = useState(true);
  const [tileBucketOverrides, setTileBucketOverrides] = useState<Record<string, boolean>>({});

  const [reconcilingAcc, setReconcilingAcc] = useState<string | null>(null);
  const [actualBalInput, setActualBalInput] = useState('');
  const [editingNoteAcc, setEditingNoteAcc] = useState<string | null>(null);
  const [noteInput, setNoteInput] = useState('');

  useEffect(() => {
    if (openPaydaySignal > 0) setPaydayOpen(true);
  }, [openPaydaySignal]);

  const updatePlan = (partial: Partial<PaydayPlan>) => {
    onSavePaydayPlan({
      ...plan,
      ...partial,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleBucketAmountChange = (envId: string, amount: number) => {
    const clean = Math.max(0, amount);
    const currentMonthOverrides = { ...(plan.monthlyOverrides?.[activeMonth] || {}), [envId]: clean };
    updatePlan({
      monthlyOverrides: {
        ...(plan.monthlyOverrides || {}),
        [activeMonth]: currentMonthOverrides,
      },
    });
  };

  const handleToggleBucketRollover = (envId: string) => {
    updatePlan({
      envelopes: plan.envelopes.map((e) =>
        e.id === envId ? { ...e, rollover: e.rollover === false ? true : false } : e
      ),
    });
  };

  const handleMoveBucketAccount = (envId: string, targetAccount: string) => {
    updatePlan({
      envelopes: plan.envelopes.map((e) => {
        if (e.id !== envId) return e;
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

  const handleDeleteBucket = (envId: string) => {
    updatePlan({
      envelopes: plan.envelopes.filter((e) => e.id !== envId),
    });
  };

  const startEditBucket = (item: BudgetEnvelopeItem) => {
    setEditingBucketId(item.id);
    setBucketEditDraft({ ...item });
  };

  const saveEditBucket = () => {
    if (!bucketEditDraft || !bucketEditDraft.label.trim()) return;
    const nextMode: BudgetEnvelopeItem['mode'] =
      bucketEditDraft.mode === 'direct'
        ? 'direct'
        : bucketEditDraft.account === plan.hubAccount
        ? 'stay'
        : 'transfer';
    updatePlan({
      envelopes: plan.envelopes.map((e) =>
        e.id === bucketEditDraft.id ? { ...bucketEditDraft, mode: nextMode } : e
      ),
    });
    setEditingBucketId(null);
    setBucketEditDraft(null);
  };

  const handleCreateBucket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addingBucketForAccount || !bucketLabel.trim()) return;
    const amt = Math.max(0, parseFloat(bucketAmount) || 0);
    const nextItem: BudgetEnvelopeItem = {
      id: `env_${Date.now().toString(36)}`,
      label: bucketLabel.trim(),
      account: addingBucketForAccount,
      category: bucketCategory,
      subCategory: bucketSubCategory.trim() || undefined,
      amount: amt,
      mode: addingBucketForAccount === plan.hubAccount ? 'stay' : 'transfer',
      rollover: true,
    };
    updatePlan({ envelopes: [...plan.envelopes, nextItem] });
    setAddingBucketForAccount(null);
    setBucketLabel('');
    setBucketSubCategory('');
    setBucketAmount('');
  };

  const totalBalance = accounts.reduce((s, a) => s + a.balance, 0);
  const savingsTotal = accounts.filter((a) => a.group === 'savings').reduce((s, a) => s + a.balance, 0);
  const liquidTotal = totalBalance - savingsTotal;
  const positiveTotal = accounts.reduce((s, a) => s + Math.max(0, a.balance), 0);

  // Enriched accumulated category buckets per account + monthly inflow/outflow + latest transaction
  const accountInsights = useMemo(() => {
    const reserved = new Map<string, number>();
    const bucketsByAcc = new Map<
      string,
      Array<
        BudgetEnvelopeItem & {
          allocated: number;
          carryIn: number;
          spent: number;
          remaining: number;
          pct: number;
        }
      >
    >();

    for (const env of plan.envelopes) {
      const status = computeEnvelopeMonthStatus(plan, env.id, activeMonth, allTransactions);
      if (status.remaining > 0) {
        reserved.set(env.account, (reserved.get(env.account) || 0) + status.remaining);
      }
      const list = bucketsByAcc.get(env.account) || [];
      list.push({ ...env, ...status });
      bucketsByAcc.set(env.account, list);
    }

    // Pending payday count badge for "Run Payday Split" button
    const doneSet = new Set(plan.completedTransfers[activeMonth] || []);
    const transferDestSet = new Set(
      plan.envelopes
        .filter((e) => e.mode === 'transfer' && e.account !== plan.hubAccount)
        .map((e) => e.account)
    );
    let pendingPaydayCount = 0;
    for (const dest of transferDestSet) {
      if (!doneSet.has(`transfer::${dest}`)) pendingPaydayCount++;
    }
    if (plan.runbookIncludePayouts !== false) {
      for (const e of plan.envelopes) {
        if (e.mode === 'direct' && !doneSet.has(`direct::${e.id}`)) pendingPaydayCount++;
      }
    }

    const monthFlow = new Map<string, { in: number; out: number }>();
    const lastTxn = new Map<string, Transaction>();

    for (const t of allTransactions) {
      if (t.deletedAt) continue;
      const involved = [t.account, t.toAccount].filter((n): n is string => Boolean(n));
      for (const accName of involved) {
        if (!lastTxn.has(accName)) lastTxn.set(accName, t);
      }
      if (getMonthKey(t.timestamp) === activeMonth) {
        if (t.type === 'income') {
          const m = monthFlow.get(t.account) || { in: 0, out: 0 };
          m.in += t.amount;
          monthFlow.set(t.account, m);
        } else if (t.type === 'expense') {
          const m = monthFlow.get(t.account) || { in: 0, out: 0 };
          m.out += t.amount;
          monthFlow.set(t.account, m);
        } else if (t.type === 'transfer') {
          const mf = monthFlow.get(t.account) || { in: 0, out: 0 };
          mf.out += t.amount;
          monthFlow.set(t.account, mf);
          if (t.toAccount) {
            const mt = monthFlow.get(t.toAccount) || { in: 0, out: 0 };
            mt.in += t.amount;
            monthFlow.set(t.toAccount, mt);
          }
        }
      }
    }

    return { reserved, bucketsByAcc, pendingPaydayCount, monthFlow, lastTxn };
  }, [plan, activeMonth, allTransactions]);

  const filteredAccounts = useMemo(
    () => (groupFilter === 'all' ? accounts : accounts.filter((a) => a.group === groupFilter)),
    [accounts, groupFilter]
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onAddAccount({
      name: newName.trim(),
      group: newGroup,
      openingBalance: parseFloat(newOpening) || 0,
      note: newNote.trim() || undefined,
      color: '#10B981',
      updatedAt: new Date().toISOString(),
    });
    setNewName('');
    setNewOpening('0');
    setNewNote('');
    setShowAdd(false);
  };

  const handleApplyReconcile = (acc: ComputedAccount) => {
    const target = parseFloat(actualBalInput);
    if (Number.isNaN(target)) return;
    const diff = target - acc.balance;
    const nextOpening = Math.round(((acc.openingBalance || 0) + diff) * 100) / 100;
    onUpdateOpeningBalance(acc.name, nextOpening);
    setReconcilingAcc(null);
  };
  return {
    accountInsights,
    accounts,
    activeMonth,
    actualBalInput,
    addingBucketForAccount,
    allTransactions,
    bucketAmount,
    bucketCategory,
    bucketEditDraft,
    bucketLabel,
    bucketSubCategory,
    categories,
    customAccountIcons,
    customCategoryIcons,
    editingBucketId,
    editingNoteAcc,
    expandedTableRows,
    filteredAccounts,
    groupFilter,
    handleApplyReconcile,
    handleBucketAmountChange,
    handleCreate,
    handleCreateBucket,
    handleDeleteBucket,
    handleMoveBucketAccount,
    handleToggleBucketRollover,
    liquidTotal,
    microChartMode,
    newGroup,
    newName,
    newNote,
    newOpening,
    noteInput,
    onAddAccount,
    onCustomizeAccountIcon,
    onExecuteDirectPayout,
    onExecutePaydayTransfer,
    onLogSalaryIncome,
    onOpenCategoryLedger,
    onOpenPaydayInBills,
    onQuickTransfer,
    onSavePaydayPlan,
    onSelectAccount,
    onUpdateAccountNote,
    onUpdateOpeningBalance,
    paydayOpen,
    plan,
    positiveTotal,
    reconcilingAcc,
    saveEditBucket,
    savingsTotal,
    selectedBentoAcc,
    setActualBalInput,
    setAddingBucketForAccount,
    setBucketAmount,
    setBucketCategory,
    setBucketEditDraft,
    setBucketLabel,
    setBucketSubCategory,
    setEditingBucketId,
    setEditingNoteAcc,
    setExpandedTableRows,
    setGroupFilter,
    setMicroChartMode,
    setNewGroup,
    setNewName,
    setNewNote,
    setNewOpening,
    setNoteInput,
    setPaydayOpen,
    setReconcilingAcc,
    setSelectedBentoAcc,
    setShowAdd,
    setShowTileBucketsGlobal,
    setTileBucketOverrides,
    setViewMode,
    showAdd,
    showTileBucketsGlobal,
    startEditBucket,
    subCategoriesMap,
    tileBucketOverrides,
    totalBalance,
    viewMode,
  };
}

export type AccountsViewController = ReturnType<typeof useAccountsView>;
