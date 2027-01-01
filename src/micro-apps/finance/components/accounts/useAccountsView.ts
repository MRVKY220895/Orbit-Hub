import React, { useEffect, useMemo, useState } from 'react';
import { computeEnvelopeMonthStatus, createDefaultPaydayPlan, getMonthKey, resolveEffectiveRollover, type BucketStatusKind } from '../../store';
import { computeCreditCardBillHolds, summarizeCreditCards } from '../../creditCardEngine';
import type { ComputedAccount } from '../../store';
import type { AccountMeta, BudgetEnvelopeItem, CreditCardNetwork, CustomIconConfig, LiabilityItem, PaydayPlan, Transaction } from '../../types';
import type { AccountMetaDraft } from './AccountMetaEditor';

export interface AccountsViewProps {
  accounts: ComputedAccount[];
  allTransactions: Transaction[];
  categories: string[];
  subCategoriesMap?: Record<string, string[]>;
  paydayPlan?: PaydayPlan;
  liabilities?: LiabilityItem[];
  activeMonth: string;
  customAccountIcons?: Record<string, CustomIconConfig>;
  customCategoryIcons?: Record<string, CustomIconConfig>;
  openPaydaySignal?: number;
  onOpenPaydayInBills?: () => void;
  onAddAccount: (acc: AccountMeta) => void;
  onUpdateOpeningBalance: (name: string, openingBalance: number) => void;
  onUpdateAccountNote: (name: string, note: string) => void;
  onUpdateAccountMeta?: (name: string, patch: Partial<AccountMeta>) => void;
  onRenameAccount?: (oldName: string, newName: string, metaPatch?: Partial<AccountMeta>) => Promise<{ ok: boolean; finalName?: string; error?: string }>;
  onDeleteEmptyAccount?: (accountName: string) => Promise<{ ok: boolean; error?: string }>;
  onPayCreditCard?: (fromAccount: string, cardName: string, amount: number, dateStr: string, notes: string) => void;
  onPayLoanEmi?: (loanId: string, account: string, amount: number) => void;
  onQuickTransfer: () => void;
  onSelectAccount: (accountName: string) => void;
  onOpenCategoryLedger: (account: string, category: string) => void;
  onCustomizeAccountIcon: (accountName: string) => void;
  onSavePaydayPlan: (next: PaydayPlan) => void;
  onExecutePaydayTransfer: (fromAccount: string, toAccount: string, amount: number, notes: string, monthKey?: string) => void;
  onExecuteDirectPayout: (account: string, category: string, amount: number, notes: string, subCategory?: string, monthKey?: string) => void;
  onLogSalaryIncome: (account: string, amount: number, contributorName: string, monthKey?: string) => void;
}

export function useAccountsView({ accounts, allTransactions, categories, subCategoriesMap = {}, paydayPlan: incomingPlan, liabilities = [], activeMonth, customAccountIcons, customCategoryIcons, openPaydaySignal = 0, onOpenPaydayInBills, onAddAccount, onUpdateOpeningBalance, onUpdateAccountNote, onUpdateAccountMeta, onRenameAccount, onDeleteEmptyAccount, onPayCreditCard, onPayLoanEmi, onQuickTransfer, onSelectAccount, onOpenCategoryLedger, onCustomizeAccountIcon, onSavePaydayPlan, onExecutePaydayTransfer, onExecuteDirectPayout, onLogSalaryIncome }: AccountsViewProps) {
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
  const [newCreditLimit, setNewCreditLimit] = useState('');
  const [newStatementDay, setNewStatementDay] = useState('');
  const [newDueDay, setNewDueDay] = useState('');
  const [newLast4, setNewLast4] = useState('');
  const [newNetwork, setNewNetwork] = useState<CreditCardNetwork>('Visa');
  const [payingCard, setPayingCard] = useState<ComputedAccount | null>(null);
  const [editingAccountAcc, setEditingAccountAcc] = useState<string | null>(null);
  const [accountEditError, setAccountEditError] = useState<string | null>(null);
  const [accountDraft, setAccountDraft] = useState<AccountMetaDraft>({
    name: '',
    group: 'bank',
    note: '',
    defaultRollover: true,
    creditLimit: '',
    statementDay: '',
    dueDay: '',
    last4: '',
    network: 'Visa',
  });

  // Quick Add Category Bucket form
  const [addingBucketForAccount, setAddingBucketForAccount] = useState<string | null>(null);
  const [bucketLabel, setBucketLabel] = useState('');
  const [bucketCategory, setBucketCategory] = useState(categories[0] || 'Bills');
  const [bucketSubCategory, setBucketSubCategory] = useState('');
  const [bucketAmount, setBucketAmount] = useState('');
  const [bucketStartingBalance, setBucketStartingBalance] = useState('');
  const [bucketCycleMonths, setBucketCycleMonths] = useState<1 | 2 | 3 | 6 | 12>(1);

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
        e.id === envId ? { ...e, rollover: !resolveEffectiveRollover(e, accounts) } : e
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
    const startBal = Math.max(0, parseFloat(bucketStartingBalance) || 0);
    const nextItem: BudgetEnvelopeItem = {
      id: `env_${Date.now().toString(36)}`,
      label: bucketLabel.trim(),
      account: addingBucketForAccount,
      category: bucketCategory,
      subCategory: bucketSubCategory.trim() || undefined,
      amount: amt,
      startingBalance: startBal > 0 ? startBal : undefined,
      cycleMonths: bucketCycleMonths > 1 ? bucketCycleMonths : undefined,
      mode: addingBucketForAccount === plan.hubAccount ? 'stay' : 'transfer',
      rollover: bucketCycleMonths > 1 ? true : undefined,
    };
    updatePlan({ envelopes: [...plan.envelopes, nextItem] });
    setAddingBucketForAccount(null);
    setBucketLabel('');
    setBucketSubCategory('');
    setBucketAmount('');
    setBucketStartingBalance('');
    setBucketCycleMonths(1);
  };

  /**
   * Adds cash directly into selected buckets' accumulated startingBalance pools
   * (sets rollover = true so the allocated money stays accumulated month-to-month).
   */
  const handleAllocateExcessToBuckets = (allocations: Record<string, number>) => {
    updatePlan({
      envelopes: plan.envelopes.map((env) => {
        const add = Math.round((allocations[env.id] || 0) * 100) / 100;
        if (add <= 0) return env;
        return {
          ...env,
          rollover: true,
          startingBalance: Math.round(((env.startingBalance || 0) + add) * 100) / 100,
        };
      }),
    });
  };

  /**
   * Records missing prior savings for overdrawn buckets (e.g. Internet paid ₹3,212.20 from earlier deposits)
   * so they clear from red OVER without touching today's live bank balance or unallocated cash.
   */
  const handleCoverOverdrawnPriorPool = (deficits: Array<{ id: string; deficit: number }>) => {
    const map = new Map(deficits.map((d) => [d.id, d.deficit]));
    updatePlan({
      envelopes: plan.envelopes.map((env) => {
        const deficit = map.get(env.id);
        if (!deficit || deficit <= 0) return env;
        return {
          ...env,
          rollover: true,
          startingBalance: Math.round(((env.startingBalance || 0) + deficit) * 100) / 100,
        };
      }),
    });
  };

  const totalBalance = accounts.reduce((s, a) => s + a.balance, 0);
  const savingsAccounts = accounts.filter((a) => a.group === 'savings');
  const savingsTotal = savingsAccounts.reduce((s, a) => s + a.balance, 0);
  const bankAccounts = accounts.filter((a) => a.group === 'bank');
  const bankTotal = bankAccounts.reduce((s, a) => s + a.balance, 0);
  const cashWalletAccounts = accounts.filter((a) => a.group === 'wallet');
  const cashWalletTotal = cashWalletAccounts.reduce((s, a) => s + a.balance, 0);
  const liquidTotal = Math.round((bankTotal + cashWalletTotal) * 100) / 100;
  const positiveTotal = accounts.reduce((s, a) => s + Math.max(0, a.balance), 0);
  const creditSummary = useMemo(() => summarizeCreditCards(accounts), [accounts]);

  const quickAddCashInHand = () => {
    setNewName('Cash in Hand');
    setNewGroup('wallet');
    setNewOpening('0');
    setNewNote('Physical cash & daily wallet');
    setShowAdd(true);
  };

  // Enriched accumulated category buckets per account + CC Bill Holds + monthly inflow/outflow + latest transaction
  const accountInsights = useMemo(() => {
    const reserved = new Map<string, number>();
    const ccHolds = computeCreditCardBillHolds(allTransactions, accounts, plan.envelopes, plan.hubAccount);
    const bucketsByAcc = new Map<
      string,
      Array<
        BudgetEnvelopeItem & {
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
        }
      >
    >();

    for (const env of plan.envelopes) {
      const status = computeEnvelopeMonthStatus(plan, env.id, activeMonth, allTransactions, accounts);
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

    return { reserved, ccHolds, bucketsByAcc, pendingPaydayCount, monthFlow, lastTxn };
  }, [plan, activeMonth, allTransactions, accounts]);

  const filteredAccounts = useMemo(
    () => (groupFilter === 'all' ? accounts : accounts.filter((a) => a.group === groupFilter)),
    [accounts, groupFilter]
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const isCard = newGroup === 'credit_card';
    // For Credit Cards, users enter positive "Current Due" and we store openingBalance as negative (-due)!
    const rawOpening = parseFloat(newOpening) || 0;
    const openingBalance = isCard ? (rawOpening > 0 ? -Math.abs(rawOpening) : rawOpening) : rawOpening;
    const stmt = parseInt(newStatementDay, 10);
    const due = parseInt(newDueDay, 10);
    onAddAccount({
      name: newName.trim(),
      group: newGroup,
      openingBalance,
      note: newNote.trim() || undefined,
      color: isCard ? '#06B6D4' : '#10B981',
      creditLimit: isCard ? Math.max(0, parseFloat(newCreditLimit) || 0) : undefined,
      statementDay: isCard && stmt >= 1 && stmt <= 31 ? stmt : undefined,
      dueDay: isCard && due >= 1 && due <= 31 ? due : undefined,
      last4: isCard && newLast4.trim() ? newLast4.replace(/\D/g, '').slice(-4) : undefined,
      network: isCard ? newNetwork : undefined,
      updatedAt: new Date().toISOString(),
    });
    setNewName('');
    setNewOpening('0');
    setNewNote('');
    setNewCreditLimit('');
    setNewStatementDay('');
    setNewDueDay('');
    setNewLast4('');
    setShowAdd(false);
  };

  const startEditAccount = (acc: ComputedAccount) => {
    setAccountEditError(null);
    setEditingAccountAcc(acc.name);
    setAccountDraft({
      name: acc.name,
      group: acc.group,
      note: acc.note || '',
      defaultRollover: acc.defaultRollover ?? true,
      creditLimit: acc.creditLimit ? String(acc.creditLimit) : '',
      statementDay: acc.statementDay ? String(acc.statementDay) : '',
      dueDay: acc.dueDay ? String(acc.dueDay) : '',
      last4: acc.last4 || '',
      network: acc.network || 'Visa',
    });
  };

  const saveEditAccount = async (accName: string) => {
    setAccountEditError(null);
    const trimmedName = accountDraft.name.trim();
    if (!trimmedName) {
      setAccountEditError('Account name cannot be empty');
      return;
    }
    const isCard = accountDraft.group === 'credit_card';
    const stmt = parseInt(accountDraft.statementDay, 10);
    const due = parseInt(accountDraft.dueDay, 10);
    const metaPatch: Partial<AccountMeta> = {
      group: accountDraft.group,
      note: accountDraft.note.trim() || undefined,
      defaultRollover: accountDraft.defaultRollover,
      creditLimit: isCard ? Math.max(0, parseFloat(accountDraft.creditLimit) || 0) : undefined,
      statementDay: isCard && stmt >= 1 && stmt <= 31 ? stmt : undefined,
      dueDay: isCard && due >= 1 && due <= 31 ? due : undefined,
      last4: isCard ? accountDraft.last4.replace(/\D/g, '').slice(-4) || undefined : undefined,
      network: isCard ? accountDraft.network : undefined,
    };
    if (onRenameAccount) {
      const res = await onRenameAccount(accName, trimmedName, metaPatch);
      if (!res.ok) {
        setAccountEditError(res.error || 'Could not update account');
        return;
      }
      const finalName = res.finalName || trimmedName;
      if (selectedBentoAcc === accName) setSelectedBentoAcc(finalName);
    } else if (onUpdateAccountMeta) {
      onUpdateAccountMeta(accName, metaPatch);
    }
    setEditingAccountAcc(null);
  };

  const handleDeleteEmpty = async (accName: string) => {
    if (!onDeleteEmptyAccount) return;
    setAccountEditError(null);
    const res = await onDeleteEmptyAccount(accName);
    if (!res.ok) {
      setAccountEditError(res.error || 'Could not remove account');
      return;
    }
    if (selectedBentoAcc === accName) setSelectedBentoAcc(null);
    setEditingAccountAcc(null);
  };

  const handleApplyReconcile = (acc: ComputedAccount) => {
    const rawTarget = parseFloat(actualBalInput);
    if (Number.isNaN(rawTarget)) return;
    // For Credit Cards, entering positive actual due (e.g. 12000) maps cleanly to -12000!
    const target = acc.group === 'credit_card' ? -Math.abs(rawTarget) : rawTarget;
    const diff = target - acc.balance;
    const nextOpening = Math.round(((acc.openingBalance || 0) + diff) * 100) / 100;
    onUpdateOpeningBalance(acc.name, nextOpening);
    setReconcilingAcc(null);
  };
  return {
    accountDraft,
    accountEditError,
    accountInsights,
    accounts,
    activeMonth,
    actualBalInput,
    addingBucketForAccount,
    allTransactions,
    bankCount: bankAccounts.length,
    bankTotal,
    bucketAmount,
    bucketCategory,
    bucketCycleMonths,
    bucketEditDraft,
    bucketLabel,
    bucketStartingBalance,
    bucketSubCategory,
    cashWalletCount: cashWalletAccounts.length,
    cashWalletTotal,
    categories,
    creditSummary,
    customAccountIcons,
    customCategoryIcons,
    editingAccountAcc,
    editingBucketId,
    editingNoteAcc,
    expandedTableRows,
    filteredAccounts,
    groupFilter,
    handleAllocateExcessToBuckets,
    handleApplyReconcile,
    handleBucketAmountChange,
    handleCoverOverdrawnPriorPool,
    handleCreate,
    handleCreateBucket,
    handleDeleteBucket,
    handleDeleteEmpty,
    handleMoveBucketAccount,
    handleToggleBucketRollover,
    liabilities,
    liquidTotal,
    microChartMode,
    newCreditLimit,
    newDueDay,
    newGroup,
    newLast4,
    newName,
    newNetwork,
    newNote,
    newOpening,
    newStatementDay,
    noteInput,
    onAddAccount,
    onCustomizeAccountIcon,
    onDeleteEmptyAccount,
    onExecuteDirectPayout,
    onExecutePaydayTransfer,
    onLogSalaryIncome,
    onOpenCategoryLedger,
    onOpenPaydayInBills,
    onPayCreditCard,
    onPayLoanEmi,
    onQuickTransfer,
    onSavePaydayPlan,
    onSelectAccount,
    onUpdateAccountMeta,
    onUpdateAccountNote,
    onUpdateOpeningBalance,
    paydayOpen,
    payingCard,
    plan,
    positiveTotal,
    quickAddCashInHand,
    reconcilingAcc,
    saveEditAccount,
    saveEditBucket,
    savingsCount: savingsAccounts.length,
    savingsTotal,
    selectedBentoAcc,
    setAccountDraft,
    setActualBalInput,
    setAddingBucketForAccount,
    setBucketAmount,
    setBucketCategory,
    setBucketCycleMonths,
    setBucketEditDraft,
    setBucketLabel,
    setBucketStartingBalance,
    setBucketSubCategory,
    setEditingAccountAcc,
    setEditingBucketId,
    setEditingNoteAcc,
    setExpandedTableRows,
    setGroupFilter,
    setMicroChartMode,
    setNewCreditLimit,
    setNewDueDay,
    setNewGroup,
    setNewLast4,
    setNewName,
    setNewNetwork,
    setNewNote,
    setNewOpening,
    setNewStatementDay,
    setNoteInput,
    setPaydayOpen,
    setPayingCard,
    setReconcilingAcc,
    setSelectedBentoAcc,
    setShowAdd,
    setShowTileBucketsGlobal,
    setTileBucketOverrides,
    setViewMode,
    showAdd,
    showTileBucketsGlobal,
    startEditAccount,
    startEditBucket,
    subCategoriesMap,
    tileBucketOverrides,
    totalBalance,
    viewMode,
  };
}

export type AccountsViewController = ReturnType<typeof useAccountsView>;
