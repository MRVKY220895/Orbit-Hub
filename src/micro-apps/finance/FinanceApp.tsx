import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { orbitConfirm } from '../../shell/ConfirmDialog';
import {
  LayoutDashboard,
  ListOrdered,
  Landmark,
  Settings,
  Trophy,
  PieChart,
  Plus,
  UserCircle2,
  Users,
  Repeat,
} from 'lucide-react';
import { syncAllAppsToCalendar } from '../../core/crossAppSync';
import type { MicroAppProps, TabOrderPreferences } from '../../core/types';
import {
  applyItemOrder,
  DEFAULT_FINANCE_TAB_ORDER,
  loadTabOrderPreferences,
  TAB_ORDER_EVENT,
} from '../../core/tabOrder';
import { exportFinanceCSV, formatDisplayTime, parseFinanceCSV } from './csvCodec';
import {
  computeAccountBalances,
  createEmptyFinanceDB,
  doesTransactionMatchEnvelope,
  extractAccountsFromTransactions,
  formatMonthLabel,
  getEffectiveSubCategories,
  getMonthKey,
  loadFinanceDB,
  saveFinanceDB,
} from './store';
import type {
  AccountMeta,
  CategoryKind,
  CustomIconConfig,
  FinanceDatabase,
  PaydayPlan,
  RecurringBillConfig,
  SavingsGoal,
  SplitContact,
  SplitExpense,
  SplitGroup,
  SplitSettlement,
  Transaction,
  TransactionType,
  WealthProfile,
} from './types';
import { OverviewView } from './components/OverviewView';
import { TransactionsView } from './components/TransactionsView';
import { AccountsView } from './components/AccountsView';
import { FinanceSettingsView } from './components/FinanceSettingsView';
import { BudgetsView } from './components/BudgetsView';
import { AnalyticsView } from './components/AnalyticsView';
import { ProfileView } from './components/ProfileView';
import { SplitsView } from './components/SplitsView';
import { SubscriptionsStaffView } from './components/SubscriptionsStaffView';
import { TransactionModal } from './components/TransactionModal';
import { IconPickerModal } from './components/IconPickerModal';
import {
  DateRangeBar,
  filterTransactionsByDateRange,
  type DateRangeFilter,
} from './components/DateRangeBar';

type FinanceTab = 'overview' | 'ledger' | 'splits' | 'accounts' | 'budgets' | 'subs' | 'analytics' | 'profile' | 'settings';

export const FinanceApp: React.FC<MicroAppProps> = ({
  profile,
  onDataMutated,
  syncVersion,
  theme,
  fontStyle,
  textSize,
  onToggleTheme,
  onChangeFontStyle,
  onChangeTextSize,
}) => {
  const [db, setDb] = useState<FinanceDatabase | null>(null);
  const dbRef = useRef<FinanceDatabase | null>(null);
  const persistChainRef = useRef<Promise<void>>(Promise.resolve());
  const [tab, setTab] = useState<FinanceTab>('overview');
  const [financeTabOrder, setFinanceTabOrder] = useState<string[]>(DEFAULT_FINANCE_TAB_ORDER);

  useEffect(() => {
    loadTabOrderPreferences().then((p) => setFinanceTabOrder(p.financeTabs));
    const onOrderChange = (e: Event) => {
      const detail = (e as CustomEvent<Required<TabOrderPreferences>>).detail;
      if (detail?.financeTabs) setFinanceTabOrder(detail.financeTabs);
    };
    window.addEventListener(TAB_ORDER_EVENT, onOrderChange);
    return () => window.removeEventListener(TAB_ORDER_EVENT, onOrderChange);
  }, []);
  const [openPaydaySignal, setOpenPaydaySignal] = useState(0);
  const [dateRange, setDateRange] = useState<DateRangeFilter>({
    preset: 'month',
    month: getMonthKey(new Date().toISOString()),
    from: '',
    to: '',
  });
  const [ledgerAccountFilter, setLedgerAccountFilter] = useState<string>('ALL');
  const [ledgerCategoryFilter, setLedgerCategoryFilter] = useState<string>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [modalType, setModalType] = useState<TransactionType>('expense');
  const [modalPresetCat, setModalPresetCat] = useState<string | undefined>(undefined);
  const [modalPresetAcc, setModalPresetAcc] = useState<string | undefined>(undefined);
  const [editingTxn, setEditingTxn] = useState<Transaction | null>(null);
  const [iconPicker, setIconPicker] = useState<{
    type: 'account' | 'category';
    name: string;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }, []);

  useEffect(() => {
    let active = true;
    loadFinanceDB(profile.id, profile.name, profile.currency).then((loaded) => {
      if (!active) return;
      dbRef.current = loaded;
      setDb(loaded);
      const activeTxns = loaded.transactions.filter((t) => !t.deletedAt);
      if (activeTxns.length > 0) {
        const sorted = [...activeTxns].sort(
          (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
        );
        const latestMonth = getMonthKey(sorted[0].timestamp);
        setDateRange((prev) => ({ ...prev, month: latestMonth }));
      }
    });
    return () => {
      active = false;
    };
  }, [profile.id, profile.name, profile.currency, syncVersion]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key.toLowerCase() === 'n' &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement)
      ) {
        e.preventDefault();
        setEditingTxn(null);
        setModalPresetCat(undefined);
        setModalPresetAcc(undefined);
        setModalType('expense');
        setModalOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeTransactions = useMemo(() => {
    if (!db) return [];
    return db.transactions
      .filter((t) => !t.deletedAt)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [db]);

  const filteredTransactions = useMemo(
    () => filterTransactionsByDateRange(activeTransactions, dateRange),
    [activeTransactions, dateRange]
  );

  const computedAccounts = useMemo(() => (db ? computeAccountBalances(db) : []), [db]);
  const accountNames = useMemo(() => computedAccounts.map((a) => a.name), [computedAccounts]);

  const categories = useMemo(() => {
    const set = new Set<string>(db?.customCategories || []);
    for (const t of activeTransactions) {
      if (t.type !== 'transfer' && t.category) set.add(t.category);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [activeTransactions, db?.customCategories]);

  const archivedCategories = db?.archivedCategories || [];
  const activeCategories = useMemo(() => {
    const archived = new Set(archivedCategories);
    return categories.filter((c) => !archived.has(c));
  }, [categories, archivedCategories]);
  const subCategoriesMap = useMemo(() => getEffectiveSubCategories(db), [db]);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const t of activeTransactions) set.add(getMonthKey(t.timestamp));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [activeTransactions]);

  /**
   * Race-free, serialized persistence: updates dbRef & React state synchronously so
   * back-to-back mutations in the same click (e.g. Payday Transfer + Mark Completed,
   * Transfer All Pending, Split Sync + Save Group) NEVER overwrite each other!
   */
  const persistPatch = (updater: (curr: FinanceDatabase) => FinanceDatabase) => {
    const current = dbRef.current;
    if (!current) return Promise.resolve();
    const next: FinanceDatabase = {
      ...updater(current),
      updatedAt: new Date().toISOString(),
    };
    dbRef.current = next;
    setDb(next);
    const job = persistChainRef.current.then(async () => {
      await saveFinanceDB(profile.id, next);
      onDataMutated();
    });
    persistChainRef.current = job.catch(() => {});
    return job;
  };

  const persist = async (next: FinanceDatabase) => {
    await persistPatch(() => next);
  };

  const handleSaveTransactions = async (
    txns: Transaction[],
    newCategory?: string,
    newSubCategory?: { parent: string; name: string }
  ) => {
    if (!dbRef.current || txns.length === 0) return;
    const existed = dbRef.current.transactions.some((t) => t.id === txns[0].id);
    await persistPatch((curr) => {
      let transactions = [...curr.transactions];
      for (const txn of txns) {
        const exists = transactions.some((t) => t.id === txn.id);
        transactions = exists
          ? transactions.map((t) => (t.id === txn.id ? txn : t))
          : [txn, ...transactions];
      }

      const accounts = extractAccountsFromTransactions(transactions, curr.accounts);
      const customCategories = newCategory
        ? Array.from(new Set([...(curr.customCategories || []), newCategory]))
        : curr.customCategories;

      let subCategories = curr.subCategories;
      if (newSubCategory && newSubCategory.parent && newSubCategory.name) {
        const currentMap = getEffectiveSubCategories(curr);
        const existingSubs = currentMap[newSubCategory.parent] || [];
        subCategories = {
          ...(curr.subCategories || {}),
          [newSubCategory.parent]: Array.from(new Set([...existingSubs, newSubCategory.name])),
        };
      }

      return { ...curr, transactions, accounts, customCategories, subCategories };
    });
    showToast(
      txns.length > 1
        ? `Added ${txns.length} split entries`
        : existed
        ? 'Transaction updated'
        : 'Transaction added'
    );
  };

  const handleAddSubCategory = async (parent: string, subName: string) => {
    await persistPatch((curr) => {
      const currentMap = getEffectiveSubCategories(curr);
      const existingSubs = currentMap[parent] || [];
      return {
        ...curr,
        subCategories: {
          ...(curr.subCategories || {}),
          [parent]: Array.from(new Set([...existingSubs, subName])),
        },
      };
    });
    showToast(`Added "${subName}" under ${parent}`);
  };

  const handleRemoveSubCategory = async (parent: string, subName: string) => {
    await persistPatch((curr) => {
      const currentMap = getEffectiveSubCategories(curr);
      const existingSubs = currentMap[parent] || [];
      return {
        ...curr,
        subCategories: {
          ...(curr.subCategories || {}),
          [parent]: existingSubs.filter((s) => s !== subName),
        },
      };
    });
    showToast(`Removed sub-category "${subName}"`);
  };

  const handleDeleteTransaction = async (id: string) => {
    if (!db) return;
    const now = new Date().toISOString();
    const transactions = db.transactions.map((t) =>
      t.id === id ? { ...t, deletedAt: now, updatedAt: now } : t
    );
    await persist({ ...db, transactions });
    showToast('Transaction deleted');
  };

  const handleDuplicateTransaction = async (source: Transaction) => {
    if (!db) return;
    const now = new Date();
    const copy: Transaction = {
      ...source,
      id: `txn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: now.toISOString(),
      displayTime: formatDisplayTime(now),
      updatedAt: now.toISOString(),
      deletedAt: undefined,
    };
    await persist({ ...db, transactions: [copy, ...db.transactions] });
    showToast(`Duplicated "${source.category}"`);
  };

  const handleBulkRecategorize = async (ids: string[], category: string, subCategory?: string) => {
    if (!db) return;
    const idSet = new Set(ids);
    const now = new Date().toISOString();
    const transactions = db.transactions.map((t) =>
      idSet.has(t.id) && t.type !== 'transfer'
        ? { ...t, category, subCategory: subCategory?.trim() || undefined, updatedAt: now }
        : t
    );
    await persist({ ...db, transactions });
    showToast(`Updated category on ${ids.length} transactions`);
  };

  const handleBulkMoveAccount = async (ids: string[], account: string) => {
    if (!db) return;
    const idSet = new Set(ids);
    const now = new Date().toISOString();
    const transactions = db.transactions.map((t) =>
      idSet.has(t.id) ? { ...t, account, updatedAt: now } : t
    );
    await persist({ ...db, transactions });
    showToast(`Moved ${ids.length} transactions to ${account}`);
  };

  const handleBulkDelete = async (ids: string[]) => {
    if (!db) return;
    const idSet = new Set(ids);
    const now = new Date().toISOString();
    const transactions = db.transactions.map((t) =>
      idSet.has(t.id) ? { ...t, deletedAt: now, updatedAt: now } : t
    );
    await persist({ ...db, transactions });
    showToast(`Deleted ${ids.length} transactions`);
  };

  const handleImportCSV = async (csvText: string) => {
    if (!db) return;
    try {
      const imported = parseFinanceCSV(csvText);
      const map = new Map<string, Transaction>();
      for (const t of db.transactions) map.set(t.id, t);
      let added = 0;
      for (const t of imported) {
        if (!map.has(t.id)) {
          map.set(t.id, t);
          added++;
        }
      }
      const transactions = Array.from(map.values());
      const accounts = extractAccountsFromTransactions(transactions, db.accounts);
      await persist({ ...db, transactions, accounts });
      showToast(`Imported ${added} new transactions (${imported.length - added} already existed)`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to parse CSV');
    }
  };

  const handleExportCSV = () => {
    if (!db) return;
    const csv = exportFinanceCSV(db.transactions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const filename = `export_${pad(now.getDate())}_${pad(now.getMonth() + 1)}_${String(now.getFullYear()).slice(-2)}_${pad(now.getHours())}${pad(now.getMinutes())}.csv`;
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filename}`);
  };

  const handleAddAccount = async (acc: AccountMeta) => {
    if (!db) return;
    if (db.accounts.some((a) => a.name.toLowerCase() === acc.name.toLowerCase())) {
      showToast('Account already exists');
      return;
    }
    await persist({ ...db, accounts: [...db.accounts, acc] });
    showToast(`Added account "${acc.name}"`);
  };

  const handleUpdateOpeningBalance = async (name: string, openingBalance: number) => {
    if (!db) return;
    const now = new Date().toISOString();
    const accounts = db.accounts.map((a) =>
      a.name === name ? { ...a, openingBalance, updatedAt: now } : a
    );
    await persist({ ...db, accounts });
    showToast(`Reconciled balance for ${name}`);
  };

  const handleUpdateAccountNote = async (name: string, note: string) => {
    if (!db) return;
    const now = new Date().toISOString();
    const accounts = db.accounts.map((a) =>
      a.name === name ? { ...a, note: note || undefined, updatedAt: now } : a
    );
    await persist({ ...db, accounts });
    showToast('Account note saved');
  };

  const handleSaveBudget = async (category: string, monthlyLimit: number) => {
    if (!db) return;
    const now = new Date().toISOString();
    const exists = db.budgets.some((b) => b.category === category);
    const budgets = exists
      ? db.budgets.map((b) => (b.category === category ? { ...b, monthlyLimit, updatedAt: now } : b))
      : [...db.budgets, { category, monthlyLimit, updatedAt: now }];
    await persist({ ...db, budgets });
    showToast(`Budget cap set for ${category}`);
  };

  const handleDeleteBudget = async (category: string) => {
    if (!db) return;
    const budgets = db.budgets.filter((b) => b.category !== category);
    await persist({ ...db, budgets });
  };

  const handleSaveGoals = async (goals: SavingsGoal[]) => {
    if (!db) return;
    await persist({ ...db, goals });
    showToast('Goals updated');
  };

  const handleSaveRecurringBills = async (incomingBills: FinanceDatabase['recurringBills']) => {
    const bills = incomingBills || [];
    const nowIso = new Date().toISOString();
    let syncedToSplitsCount = 0;

    await persistPatch((curr) => {
      let nextGroups = [...(curr.splitGroups || [])];
      const nextBills = bills.map((bill) => {
        if (!bill.shareMode || bill.shareMode === 'regular') return bill;

        // Immediately create/link the Split Group so it appears in the Splits tab right away
        const ensured = ensureSplitGroupForBill(nextGroups, bill);
        nextGroups = ensured.groups;
        const group = ensured.group;
        const person = ensured.person;

        let updatedBill: RecurringBillConfig = {
          ...bill,
          splitGroupId: group.id,
          sharedWith: person,
        };

        // For family-paid annual/installment bills (e.g. Parent Insurance ₹40k paid by family),
        // post the cycle share into Splits immediately on Save if not yet posted
        if (
          bill.shareMode === 'family-pays-installment' &&
          bill.amount > 0 &&
          !bill.cyclePostedToSplits
        ) {
          const myShare = bill.myShareAmount ?? Math.round((bill.amount / 2) * 100) / 100;
          const otherShare = Math.max(0, Math.round((bill.amount - myShare) * 100) / 100);
          const exp: SplitExpense = {
            id: `sp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
            title: `${bill.name} (Cycle)`,
            amount: bill.amount,
            paidBy: person,
            date: nowIso.slice(0, 10),
            splitMode: 'exact',
            shares: { [group.myName]: myShare, [person]: otherShare },
            notes: `Full cycle bill paid by ${person}`,
          };

          const extraSettlements: SplitSettlement[] = [];
          if ((bill.cyclePaidSoFar || 0) > 0) {
            extraSettlements.push({
              id: `stl_${Date.now().toString(36)}_init`,
              from: group.myName,
              to: person,
              amount: bill.cyclePaidSoFar!,
              date: nowIso.slice(0, 10),
              note: `${bill.name} (Already paid this cycle)`,
            });
          }

          nextGroups = nextGroups.map((g) =>
            g.id === group.id
              ? {
                  ...g,
                  expenses: [exp, ...g.expenses],
                  settlements: [...extraSettlements, ...g.settlements],
                  updatedAt: nowIso,
                }
              : g
          );
          updatedBill = { ...updatedBill, cyclePostedToSplits: true };
          syncedToSplitsCount++;
        } else if (bill.shareMode === 'i-pay-split' && !bill.splitGroupId) {
          syncedToSplitsCount++;
        }

        return updatedBill;
      });

      return { ...curr, recurringBills: nextBills, splitGroups: nextGroups };
    });

    showToast(
      syncedToSplitsCount > 0
        ? 'Bill saved & synced to Splits tab'
        : 'Bill schedules updated'
    );
  };

  const ensureSplitGroupForBill = (
    groups: SplitGroup[],
    bill: RecurringBillConfig
  ): { groups: SplitGroup[]; group: SplitGroup; person: string } => {
    const person = (bill.sharedWith || 'Family').trim() || 'Family';
    const existing =
      (bill.splitGroupId ? groups.find((g) => g.id === bill.splitGroupId) : undefined) ||
      groups.find((g) => g.name.trim().toLowerCase() === person.toLowerCase());

    if (existing) {
      const hasPerson = existing.members.some((m) => m.toLowerCase() === person.toLowerCase());
      if (hasPerson) {
        const canonicalPerson =
          existing.members.find((m) => m.toLowerCase() === person.toLowerCase()) || person;
        return { groups, group: existing, person: canonicalPerson };
      }
      const updated: SplitGroup = {
        ...existing,
        members: [...existing.members, person],
        updatedAt: new Date().toISOString(),
      };
      return {
        groups: groups.map((g) => (g.id === updated.id ? updated : g)),
        group: updated,
        person,
      };
    }

    const nowIso = new Date().toISOString();
    const created: SplitGroup = {
      id: `grp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      name: person,
      tag: 'Shared Bills',
      date: nowIso.slice(0, 10),
      members: ['Me', person],
      myName: 'Me',
      expenses: [],
      settlements: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    return { groups: [created, ...groups], group: created, person };
  };

  const handlePostBillCycleToSplits = async (bill: RecurringBillConfig, monthKey: string) => {
    if (!dbRef.current) return;
    const nowIso = new Date().toISOString();
    const monthLabel = formatMonthLabel(monthKey);
    const myShare = bill.myShareAmount ?? Math.round((bill.amount / 2) * 100) / 100;
    const otherShare = Math.max(0, Math.round((bill.amount - myShare) * 100) / 100);

    let linkedPerson = bill.sharedWith || 'Family';
    await persistPatch((curr) => {
      const { groups, group, person } = ensureSplitGroupForBill(curr.splitGroups || [], bill);
      linkedPerson = person;
      const exp: SplitExpense = {
        id: `sp_${Date.now().toString(36)}`,
        title: `${bill.name} (${monthLabel} Cycle)`,
        amount: bill.amount,
        paidBy: person,
        date: nowIso.slice(0, 10),
        splitMode: 'exact',
        shares: { [group.myName]: myShare, [person]: otherShare },
        notes: `Full cycle bill paid by ${person}`,
      };
      const updatedGroups = groups.map((g) =>
        g.id === group.id ? { ...g, expenses: [exp, ...g.expenses], updatedAt: nowIso } : g
      );
      const updatedBills = (curr.recurringBills || []).map((b) =>
        b.id === bill.id
          ? { ...b, splitGroupId: group.id, cyclePostedToSplits: true, updatedAt: nowIso }
          : b
      );
      return { ...curr, splitGroups: updatedGroups, recurringBills: updatedBills };
    });
    showToast(`Posted ₹${myShare.toLocaleString('en-IN')} ${bill.name} share to ${linkedPerson}'s Splits`);
  };

  const handlePayRecurringBill = async (bill: RecurringBillConfig, monthKey: string) => {
    if (!dbRef.current) return;
    const now = new Date();
    const nowIso = now.toISOString();
    const monthLabel = formatMonthLabel(monthKey);
    const shareMode = bill.shareMode || 'regular';
    const myShare = bill.myShareAmount ?? (shareMode === 'regular' ? bill.amount : Math.round((bill.amount / 2) * 100) / 100);
    const payAmt =
      shareMode === 'family-pays-installment'
        ? bill.installmentAmount ?? myShare
        : bill.amount;

    if (payAmt <= 0) return;

    const noteSuffix =
      shareMode === 'family-pays-installment' && bill.sharedWith
        ? ` (to ${bill.sharedWith})`
        : shareMode === 'i-pay-split' && bill.sharedWith
        ? ` (Split with ${bill.sharedWith})`
        : '';

    const txn: Transaction = {
      id: `txn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: nowIso,
      displayTime: formatDisplayTime(now),
      type: 'expense',
      amount: Math.round(payAmt * 100) / 100,
      category: bill.category,
      subCategory: bill.subCategory?.trim() || undefined,
      account: bill.account,
      notes: `${monthLabel} ${bill.name}${noteSuffix}`,
      updatedAt: nowIso,
    };

    let toastMsg = `Logged ₹${payAmt.toLocaleString('en-IN')} for ${bill.name}`;

    await persistPatch((curr) => {
      const transactions = [txn, ...curr.transactions];
      const accounts = extractAccountsFromTransactions(transactions, curr.accounts);

      // Two-way Paid sync: if this bill corresponds to a Payday Direct Payout bucket, mark it done in Payday too!
      let nextPaydayPlan = curr.paydayPlan;
      if (nextPaydayPlan?.envelopes?.length) {
        const matchedDirect = nextPaydayPlan.envelopes.find(
          (env) =>
            env.mode === 'direct' &&
            (bill.id === `envbill_${env.id}` || doesTransactionMatchEnvelope(txn, env))
        );
        if (matchedDirect) {
          const directKey = `direct::${matchedDirect.id}`;
          const prevDone = nextPaydayPlan.completedTransfers?.[monthKey] || [];
          const prevTimes = nextPaydayPlan.completedTimestamps?.[monthKey] || {};
          nextPaydayPlan = {
            ...nextPaydayPlan,
            completedTransfers: {
              ...nextPaydayPlan.completedTransfers,
              [monthKey]: Array.from(new Set([...prevDone, directKey])),
            },
            completedTimestamps: {
              ...(nextPaydayPlan.completedTimestamps || {}),
              [monthKey]: { ...prevTimes, [directKey]: nowIso },
            },
            updatedAt: nowIso,
          };
        }
      }

      if (shareMode === 'regular') {
        const updatedBills = (curr.recurringBills || []).map((b) =>
          b.id === bill.id
            ? { ...b, paidMonths: { ...(b.paidMonths || {}), [monthKey]: nowIso }, updatedAt: nowIso }
            : b
        );
        return { ...curr, transactions, accounts, recurringBills: updatedBills, paydayPlan: nextPaydayPlan };
      }

      const { groups, group, person } = ensureSplitGroupForBill(curr.splitGroups || [], bill);
      let nextExpenses = [...group.expenses];
      let nextSettlements = [...group.settlements];
      let nextCyclePaid = bill.cyclePaidSoFar || 0;
      let nextCyclePosted = Boolean(bill.cyclePostedToSplits);

      if (shareMode === 'i-pay-split') {
        const otherOwes = Math.max(0, Math.round((bill.amount - myShare) * 100) / 100);
        const exp: SplitExpense = {
          id: `sp_${Date.now().toString(36)}`,
          title: `${bill.name} (${monthLabel})`,
          amount: bill.amount,
          paidBy: group.myName,
          date: nowIso.slice(0, 10),
          splitMode: 'exact',
          shares: { [group.myName]: myShare, [person]: otherOwes },
          syncedToFinance: true,
          syncedAccount: bill.account,
          syncedCategory: bill.category,
          syncedMode: 'full',
        };
        nextExpenses = [exp, ...nextExpenses];
        toastMsg = `Paid ₹${bill.amount.toLocaleString('en-IN')} in Ledger · ${person} owes ₹${otherOwes.toLocaleString('en-IN')} in Splits`;
      } else if (shareMode === 'family-pays-installment') {
        const isInstallment = payAmt < myShare;
        if (isInstallment) {
          if (!nextCyclePosted) {
            const otherShare = Math.max(0, Math.round((bill.amount - myShare) * 100) / 100);
            const cycleExp: SplitExpense = {
              id: `sp_${Date.now().toString(36)}_cyc`,
              title: `${bill.name} (${monthLabel} Cycle)`,
              amount: bill.amount,
              paidBy: person,
              date: nowIso.slice(0, 10),
              splitMode: 'exact',
              shares: { [group.myName]: myShare, [person]: otherShare },
              notes: `Full cycle bill paid by ${person}`,
            };
            nextExpenses = [cycleExp, ...nextExpenses];
            nextCyclePosted = true;
          }
          nextCyclePaid = Math.round((nextCyclePaid + payAmt) * 100) / 100;
        } else {
          // Simple monthly family-paid share (e.g. OTT ₹300/mo): post expense + settlement so history is complete
          const otherShare = Math.max(0, Math.round((bill.amount - payAmt) * 100) / 100);
          const monthlyExp: SplitExpense = {
            id: `sp_${Date.now().toString(36)}_mo`,
            title: `${bill.name} (${monthLabel})`,
            amount: bill.amount >= payAmt ? bill.amount : payAmt,
            paidBy: person,
            date: nowIso.slice(0, 10),
            splitMode: 'exact',
            shares: { [group.myName]: payAmt, [person]: otherShare },
          };
          nextExpenses = [monthlyExp, ...nextExpenses];
        }

        const stl: SplitSettlement = {
          id: `stl_${Date.now().toString(36)}`,
          from: group.myName,
          to: person,
          amount: payAmt,
          date: nowIso.slice(0, 10),
          note: `${bill.name} (${monthLabel})`,
          syncedToFinance: true,
          syncedAccount: bill.account,
        };
        nextSettlements = [stl, ...nextSettlements];
        toastMsg = `Paid ₹${payAmt.toLocaleString('en-IN')} to ${person} · Synced in Ledger & Splits`;
      }

      const updatedGroups = groups.map((g) =>
        g.id === group.id
          ? { ...g, expenses: nextExpenses, settlements: nextSettlements, updatedAt: nowIso }
          : g
      );
      const updatedBills = (curr.recurringBills || []).map((b) =>
        b.id === bill.id
          ? {
              ...b,
              splitGroupId: group.id,
              cyclePaidSoFar: shareMode === 'family-pays-installment' ? nextCyclePaid : b.cyclePaidSoFar,
              cyclePostedToSplits: shareMode === 'family-pays-installment' ? nextCyclePosted : b.cyclePostedToSplits,
              paidMonths: { ...(b.paidMonths || {}), [monthKey]: nowIso },
              updatedAt: nowIso,
            }
          : b
      );

      return {
        ...curr,
        transactions,
        accounts,
        splitGroups: updatedGroups,
        recurringBills: updatedBills,
        paydayPlan: nextPaydayPlan,
      };
    });

    showToast(toastMsg);
  };

  const handleSaveSplitGroups = async (splitGroups: SplitGroup[]) => {
    await persistPatch((curr) => ({ ...curr, splitGroups }));
  };

  const handleSaveSplitContacts = async (splitContacts: SplitContact[]) => {
    await persistPatch((curr) => ({ ...curr, splitContacts }));
    showToast('Friends & UPI directory updated');
  };

  const handleSyncSplitReimbursement = async (account: string, amount: number, notes: string) => {
    const now = new Date();
    const txn: Transaction = {
      id: `txn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: now.toISOString(),
      displayTime: formatDisplayTime(now),
      type: 'income',
      amount,
      category: 'Split Refund',
      account,
      notes,
      updatedAt: now.toISOString(),
    };
    await persistPatch((curr) => {
      const transactions = [txn, ...curr.transactions];
      const accounts = extractAccountsFromTransactions(transactions, curr.accounts);
      return { ...curr, transactions, accounts };
    });
    showToast(`Logged ₹${amount.toLocaleString('en-IN')} reimbursement into ${account}`);
  };

  const handleExportFullFinanceJSON = () => {
    if (!db) return;
    const payload = {
      app: 'Orbit Hub Finance Backup',
      exportedAt: new Date().toISOString(),
      profileName: profile.name,
      data: db,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeName = profile.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    a.download = `orbit-finance-${safeName}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported complete Finance backup (.json)');
  };

  const handleImportFullFinanceJSON = async (file: File) => {
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw);
      const imported: FinanceDatabase = parsed?.data && Array.isArray(parsed.data.transactions)
        ? parsed.data
        : Array.isArray(parsed?.transactions)
        ? parsed
        : null;
      if (!imported || !Array.isArray(imported.transactions)) {
        showToast('Invalid Orbit Finance backup JSON file');
        return;
      }
      if (
        !(await orbitConfirm({
          title: 'Import Finance Backup',
          message: `Import complete Finance backup from "${file.name}" (${imported.transactions.length} transactions, ${imported.accounts?.length || 0} accounts)? This will replace the current profile's Finance data.`,
          confirmLabel: 'Import & Replace',
          tone: 'primary',
        }))
      ) {
        return;
      }
      await persist({
        ...createEmptyFinanceDB(profile.name, profile.currency),
        ...imported,
        updatedAt: new Date().toISOString(),
      });
      showToast('Complete Finance backup restored!');
    } catch {
      showToast('Could not read JSON backup file');
    }
  };

  const handleResetAllFinance = async () => {
    const fresh = createEmptyFinanceDB(profile.name, profile.currency);
    await persist(fresh);
    setLedgerAccountFilter('ALL');
    setLedgerCategoryFilter('ALL');
    setTab('overview');
    showToast('All Finance data has been reset to a clean slate');
  };

  const handleSaveWealthProfile = async (wealthProfile: WealthProfile) => {
    if (!db) return;
    await persist({ ...db, wealthProfile });
  };

  const handleLogSipPayment = async (account: string, fundName: string, amount: number) => {
    await handleLogExpenseQuick(account, 'SIP / Mutual Funds', amount, `Monthly SIP: ${fundName}`);
  };

  const handleAddCategory = async (name: string) => {
    if (!db) return;
    const customCategories = Array.from(new Set([...(db.customCategories || []), name]));
    const nextArchived = (db.archivedCategories || []).filter((c) => c !== name);
    await persist({ ...db, customCategories, archivedCategories: nextArchived });
    showToast(`Category "${name}" added`);
  };

  const handleArchiveCategory = async (name: string) => {
    if (!db) return;
    const nextArchived = Array.from(new Set([...(db.archivedCategories || []), name]));
    await persist({ ...db, archivedCategories: nextArchived });
    showToast(`Archived "${name}" (past transactions preserved)`);
  };

  const handleRestoreCategory = async (name: string) => {
    if (!db) return;
    const nextArchived = (db.archivedCategories || []).filter((c) => c !== name);
    await persist({ ...db, archivedCategories: nextArchived });
    showToast(`Restored "${name}"`);
  };

  const handleDeleteArchivedCategory = async (name: string) => {
    if (!db) return;
    const now = new Date().toISOString();
    const nextArchived = (db.archivedCategories || []).filter((c) => c !== name);
    const nextCustom = (db.customCategories || []).filter((c) => c !== name);
    const nextTransactions = db.transactions.map((t) =>
      !t.deletedAt && t.type !== 'transfer' && t.category === name
        ? { ...t, category: 'others', updatedAt: now }
        : t
    );
    const nextBudgets = db.budgets.filter((b) => b.category !== name);
    await persist({
      ...db,
      transactions: nextTransactions,
      budgets: nextBudgets,
      customCategories: nextCustom,
      archivedCategories: nextArchived,
    });
    showToast(`Deleted "${name}" permanently`);
  };

  const handleMergeCategories = async (source: string, target: string) => {
    if (!db || source === target) return;
    const now = new Date().toISOString();
    const transactions = db.transactions.map((t) =>
      !t.deletedAt && t.type !== 'transfer' && t.category === source
        ? { ...t, category: target, updatedAt: now }
        : t
    );
    const customCategories = (db.customCategories || []).filter((c) => c !== source);
    const archivedCategories = (db.archivedCategories || []).filter((c) => c !== source);
    await persist({ ...db, transactions, customCategories, archivedCategories });
    showToast(`Merged "${source}" → "${target}"`);
  };

  const handleSetCategoryKind = async (category: string, kind: CategoryKind) => {
    if (!db) return;
    await persist({
      ...db,
      categoryKinds: { ...(db.categoryKinds || {}), [category]: kind },
    });
  };

  const handleSavePaydayPlan = async (paydayPlan: PaydayPlan) => {
    await persistPatch((curr) => ({ ...curr, paydayPlan }));
  };

  const handleExecutePaydayTransfer = async (
    fromAccount: string,
    toAccount: string,
    amount: number,
    notes: string
  ) => {
    if (!dbRef.current) return;
    const now = new Date();
    const txn: Transaction = {
      id: `txn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: now.toISOString(),
      displayTime: formatDisplayTime(now),
      type: 'transfer',
      amount: Math.round(amount * 100) / 100,
      category: 'Transfer',
      account: fromAccount,
      toAccount,
      notes,
      updatedAt: now.toISOString(),
    };
    await persistPatch((curr) => {
      const transactions = [txn, ...curr.transactions];
      const accounts = extractAccountsFromTransactions(transactions, curr.accounts);
      return { ...curr, transactions, accounts };
    });
    showToast(`Transferred ₹${amount.toLocaleString('en-IN')} → ${toAccount}`);
  };

  const handleLogExpenseQuick = async (
    account: string,
    category: string,
    amount: number,
    notes: string,
    subCategory?: string
  ) => {
    if (!dbRef.current) return;
    const now = new Date();
    const txn: Transaction = {
      id: `txn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: now.toISOString(),
      displayTime: formatDisplayTime(now),
      type: 'expense',
      amount: Math.round(amount * 100) / 100,
      category,
      subCategory: subCategory?.trim() || undefined,
      account,
      notes,
      updatedAt: now.toISOString(),
    };
    await persistPatch((curr) => {
      const transactions = [txn, ...curr.transactions];
      const accounts = extractAccountsFromTransactions(transactions, curr.accounts);
      return { ...curr, transactions, accounts };
    });
    showToast(`Logged ₹${amount.toLocaleString('en-IN')} for ${category}`);
  };

  const handleLogSalaryIncome = async (
    account: string,
    amount: number,
    contributorName: string
  ) => {
    if (!dbRef.current || amount <= 0) return;
    const now = new Date();
    const txn: Transaction = {
      id: `txn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: now.toISOString(),
      displayTime: formatDisplayTime(now),
      type: 'income',
      amount: Math.round(amount * 100) / 100,
      category: 'Salary',
      account,
      notes: `${contributorName} (Payday)`,
      updatedAt: now.toISOString(),
    };
    await persistPatch((curr) => {
      const transactions = [txn, ...curr.transactions];
      const accounts = extractAccountsFromTransactions(transactions, curr.accounts);
      return { ...curr, transactions, accounts };
    });
    showToast(`Logged ₹${amount.toLocaleString('en-IN')} salary into ${account}`);
  };

  const handleSaveCustomIcon = async (config: CustomIconConfig | null) => {
    if (!db || !iconPicker) return;
    if (iconPicker.type === 'account') {
      const nextMap = { ...(db.customAccountIcons || {}) };
      if (config) nextMap[iconPicker.name] = config;
      else delete nextMap[iconPicker.name];
      await persist({ ...db, customAccountIcons: nextMap });
    } else {
      const nextMap = { ...(db.customCategoryIcons || {}) };
      if (config) nextMap[iconPicker.name] = config;
      else delete nextMap[iconPicker.name];
      await persist({ ...db, customCategoryIcons: nextMap });
    }
    showToast(config ? `Icon updated for ${iconPicker.name}` : `Reset icon for ${iconPicker.name}`);
  };

  // Power-user keyboard shortcuts: 1-8 to jump tabs (when not typing in an input)
  useEffect(() => {
    const tabOrder: FinanceTab[] = [
      'overview',
      'ledger',
      'splits',
      'accounts',
      'budgets',
      'analytics',
      'profile',
      'settings',
    ];
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const idx = parseInt(e.key, 10) - 1;
      if (idx >= 0 && idx < tabOrder.length) {
        setTab(tabOrder[idx]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (!db) {
    return (
      <div className="flex items-center justify-center h-64 text-sm text-slate-400">
        Loading your finance ledger...
      </div>
    );
  }

  // Default order: Overview -> Accounts -> Ledger -> Splits -> Bills & Goals -> Analytics -> Wealth & Loans -> Settings (customizable in Orbit Settings)
  const baseTabs: Array<{
    id: FinanceTab;
    label: string;
    shortcut: string;
    icon: React.ReactNode;
    dividerBefore?: boolean;
  }> = [
    { id: 'overview', label: 'Overview', shortcut: '1', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'accounts', label: 'Accounts', shortcut: '2', icon: <Landmark className="w-4 h-4" /> },
    { id: 'ledger', label: 'Ledger', shortcut: '3', icon: <ListOrdered className="w-4 h-4" /> },
    { id: 'splits', label: 'Splits', shortcut: '4', icon: <Users className="w-4 h-4" /> },
    { id: 'budgets', label: 'Bills & Goals', shortcut: '5', icon: <Trophy className="w-4 h-4" /> },
    { id: 'subs', label: 'Subs & Staff', shortcut: '6', icon: <Repeat className="w-4 h-4" /> },
    { id: 'analytics', label: 'Analytics', shortcut: '7', icon: <PieChart className="w-4 h-4" /> },
    { id: 'profile', label: 'Wealth & Loans', shortcut: '8', icon: <UserCircle2 className="w-4 h-4" /> },
    { id: 'settings', label: 'Settings', shortcut: '9', icon: <Settings className="w-4 h-4" /> },
  ];

  const tabs = applyItemOrder(baseTabs, financeTabOrder).map((t, idx) => ({
    ...t,
    shortcut: String(idx + 1),
  }));

  const showDateFilter = tab === 'overview' || tab === 'ledger' || tab === 'analytics' || tab === 'accounts';
  const activeMonth = dateRange.month || availableMonths[0] || '2026-12';

  return (
    <div className="flex flex-col h-full">
      {/* Sub-navigation bar + Unified Global Date Range Filter */}
      <div className="sticky top-0 z-20 bg-[#0B0D12]/90 backdrop-blur-md border-b border-white/6 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {tabs.map((t) => {
            const active = tab === t.id;
            return (
              <React.Fragment key={t.id}>
                {t.dividerBefore && (
                  <span className="h-4 w-px bg-white/10 mx-1 shrink-0 hidden sm:inline-block" />
                )}
                <button
                  onClick={() => setTab(t.id)}
                  title={`${t.label} (Shortcut: ${t.shortcut})`}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition ${
                    active
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                </button>
              </React.Fragment>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 ml-auto">
          {showDateFilter && (
            <DateRangeBar
              filter={dateRange}
              availableMonths={availableMonths}
              onChange={setDateRange}
            />
          )}

          <button
            onClick={() => {
              setEditingTxn(null);
              setModalPresetCat(undefined);
              setModalPresetAcc(undefined);
              setModalType('expense');
              setModalOpen(true);
            }}
            className="hidden sm:flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-slate-950 transition shrink-0"
            title="Shortcut: Press N"
          >
            <Plus className="w-4 h-4" /> New Entry
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 pb-24 sm:pb-8 max-w-7xl w-full mx-auto">
        {tab === 'overview' && (
          <OverviewView
            transactions={filteredTransactions}
            allTransactions={activeTransactions}
            accounts={computedAccounts}
            paydayPlan={db.paydayPlan}
            budgets={db.budgets}
            recurringBills={db.recurringBills}
            dateRange={dateRange}
            customCategoryIcons={db.customCategoryIcons}
            customAccountIcons={db.customAccountIcons}
            onEditTransaction={(t) => {
              setEditingTxn(t);
              setModalOpen(true);
            }}
            onViewAllTransactions={() => {
              setLedgerAccountFilter('ALL');
              setLedgerCategoryFilter('ALL');
              setTab('ledger');
            }}
            onOpenPayday={() => {
              setTab('budgets');
              setOpenPaydaySignal((n) => n + 1);
            }}
            onQuickAddPreset={(cat, acc) => {
              setEditingTxn(null);
              setModalType('expense');
              setModalPresetCat(cat);
              setModalPresetAcc(acc);
              setModalOpen(true);
            }}
            onQuickPayBill={handleLogExpenseQuick}
            onPayRecurringBill={handlePayRecurringBill}
            onSelectAccountLedger={(accountName) => {
              setLedgerAccountFilter(accountName);
              setLedgerCategoryFilter('ALL');
              setDateRange((prev) => ({ ...prev, preset: 'all' }));
              setTab('ledger');
            }}
            onSelectCategoryLedger={(cat) => {
              setLedgerAccountFilter('ALL');
              setLedgerCategoryFilter(cat);
              setTab('ledger');
            }}
          />
        )}

        {tab === 'ledger' && (
          <TransactionsView
            transactions={filteredTransactions}
            allTransactions={activeTransactions}
            accounts={accountNames}
            computedAccounts={computedAccounts}
            categories={categories}
            subCategoriesMap={subCategoriesMap}
            accountFilter={ledgerAccountFilter}
            categoryFilter={ledgerCategoryFilter}
            customCategoryIcons={db.customCategoryIcons}
            customAccountIcons={db.customAccountIcons}
            onAccountFilterChange={setLedgerAccountFilter}
            onCategoryFilterChange={setLedgerCategoryFilter}
            onBackToAccounts={() => setTab('accounts')}
            onEditTransaction={(t) => {
              setEditingTxn(t);
              setModalOpen(true);
            }}
            onDuplicateTransaction={handleDuplicateTransaction}
            onBulkRecategorize={handleBulkRecategorize}
            onBulkMoveAccount={handleBulkMoveAccount}
            onBulkDelete={handleBulkDelete}
            onCustomizeCategoryIcon={(cat) => setIconPicker({ type: 'category', name: cat })}
            onImportCSV={handleImportCSV}
            onExportCSV={handleExportCSV}
          />
        )}

        {tab === 'accounts' && (
          <AccountsView
            accounts={computedAccounts}
            allTransactions={activeTransactions}
            categories={activeCategories}
            subCategoriesMap={subCategoriesMap}
            paydayPlan={db.paydayPlan}
            activeMonth={activeMonth}
            customAccountIcons={db.customAccountIcons}
            customCategoryIcons={db.customCategoryIcons}
            openPaydaySignal={0}
            onOpenPaydayInBills={() => {
              setTab('budgets');
              setOpenPaydaySignal((n) => n + 1);
            }}
            onAddAccount={handleAddAccount}
            onUpdateOpeningBalance={handleUpdateOpeningBalance}
            onUpdateAccountNote={handleUpdateAccountNote}
            onQuickTransfer={() => {
              setEditingTxn(null);
              setModalType('transfer');
              setModalOpen(true);
            }}
            onSelectAccount={(accountName) => {
              setLedgerAccountFilter(accountName);
              setLedgerCategoryFilter('ALL');
              setDateRange((prev) => ({ ...prev, preset: 'all' }));
              setTab('ledger');
            }}
            onOpenCategoryLedger={(acc, cat) => {
              setLedgerAccountFilter(acc);
              setLedgerCategoryFilter(cat);
              setTab('ledger');
            }}
            onCustomizeAccountIcon={(accountName) => setIconPicker({ type: 'account', name: accountName })}
            onSavePaydayPlan={handleSavePaydayPlan}
            onExecutePaydayTransfer={handleExecutePaydayTransfer}
            onExecuteDirectPayout={handleLogExpenseQuick}
            onLogSalaryIncome={handleLogSalaryIncome}
          />
        )}

        {tab === 'budgets' && (
          <BudgetsView
            transactions={activeTransactions}
            accounts={computedAccounts}
            categories={activeCategories}
            subCategoriesMap={subCategoriesMap}
            goals={db.goals}
            recurringBillConfigs={db.recurringBills}
            splitGroups={db.splitGroups || []}
            paydayPlan={db.paydayPlan}
            selectedMonth={activeMonth}
            customCategoryIcons={db.customCategoryIcons}
            customAccountIcons={db.customAccountIcons}
            openPaydaySignal={openPaydaySignal}
            onSaveGoals={handleSaveGoals}
            onSaveRecurringBills={handleSaveRecurringBills}
            onQuickPayRecurring={handleLogExpenseQuick}
            onPayRecurringBill={handlePayRecurringBill}
            onPostBillCycleToSplits={handlePostBillCycleToSplits}
            onSavePaydayPlan={handleSavePaydayPlan}
            onExecutePaydayTransfer={handleExecutePaydayTransfer}
            onLogSalaryIncome={handleLogSalaryIncome}
            onOpenCategoryLedger={(acc, cat) => {
              setLedgerAccountFilter(acc);
              setLedgerCategoryFilter(cat);
              setTab('ledger');
            }}
          />
        )}

        {tab === 'splits' && (
          <SplitsView
            groups={db.splitGroups || []}
            contacts={db.splitContacts || []}
            accounts={computedAccounts}
            categories={categories}
            onSaveGroups={handleSaveSplitGroups}
            onSaveContacts={handleSaveSplitContacts}
            onSyncExpenseToFinance={handleLogExpenseQuick}
            onSyncReimbursementToFinance={handleSyncSplitReimbursement}
          />
        )}

        {tab === 'profile' && (
          <ProfileView
            profile={db.wealthProfile}
            accounts={computedAccounts}
            allTransactions={activeTransactions}
            categoryKinds={db.categoryKinds}
            onSaveProfile={handleSaveWealthProfile}
            onLogSipPayment={handleLogSipPayment}
            onSyncToCalendar={async () => {
              const rep = await syncAllAppsToCalendar(profile.id);
              onDataMutated();
              showToast(`Synced ${rep.totalSynced} reminders (${rep.insuranceCount} insurance, ${rep.billsCount} bills, ${rep.sipsCount} SIPs) to Calendar`);
            }}
          />
        )}

        {tab === 'settings' && (
          <FinanceSettingsView
            db={db}
            accounts={computedAccounts}
            transactions={activeTransactions}
            allCategories={categories}
            archivedCategories={archivedCategories}
            subCategoriesMap={subCategoriesMap}
            budgets={db.budgets}
            selectedMonth={activeMonth}
            categoryKinds={db.categoryKinds}
            customCategoryIcons={db.customCategoryIcons}
            theme={theme}
            fontStyle={fontStyle}
            textSize={textSize}
            onToggleTheme={onToggleTheme}
            onChangeFontStyle={onChangeFontStyle}
            onChangeTextSize={onChangeTextSize}
            onSavePaydayPlan={handleSavePaydayPlan}
            onAddCategory={handleAddCategory}
            onAddSubCategory={handleAddSubCategory}
            onRemoveSubCategory={handleRemoveSubCategory}
            onArchiveCategory={handleArchiveCategory}
            onRestoreCategory={handleRestoreCategory}
            onDeleteArchivedCategory={handleDeleteArchivedCategory}
            onMergeCategories={handleMergeCategories}
            onSetCategoryKind={handleSetCategoryKind}
            onSaveBudget={handleSaveBudget}
            onDeleteBudget={handleDeleteBudget}
            onCustomizeIcon={(cat) => setIconPicker({ type: 'category', name: cat })}
            onOpenCategoryLedger={(cat) => {
              setLedgerAccountFilter('ALL');
              setLedgerCategoryFilter(cat);
              setDateRange((prev) => ({ ...prev, preset: 'all' }));
              setTab('ledger');
            }}
            onExportFullFinanceJSON={handleExportFullFinanceJSON}
            onImportFullFinanceJSON={handleImportFullFinanceJSON}
            onExportCSV={handleExportCSV}
            onImportCSV={(file) => {
              file.text().then((txt) => handleImportCSV(txt));
            }}
            onResetAllFinance={handleResetAllFinance}
          />
        )}

        {tab === 'subs' && (
          <SubscriptionsStaffView
            currency={db.currency || 'INR'}
            accounts={computedAccounts.map((a) => a.name)}
            subscriptions={db.subscriptions || []}
            homeStaff={db.homeStaff || []}
            invoices={db.invoices || []}
            onSaveSubscriptions={async (subscriptions) => {
              await persistPatch((curr) => ({ ...curr, subscriptions }));
              syncAllAppsToCalendar(profile.id).catch(() => {});
              showToast('Subscriptions updated & synced to Calendar');
            }}
            onSaveHomeStaff={async (homeStaff) => {
              await persistPatch((curr) => ({ ...curr, homeStaff }));
              syncAllAppsToCalendar(profile.id).catch(() => {});
              showToast('Home Staff updated & synced to Calendar');
            }}
            onSaveInvoices={async (invoices) => {
              await persistPatch((curr) => ({ ...curr, invoices }));
              syncAllAppsToCalendar(profile.id).catch(() => {});
              showToast('Invoices updated');
            }}
            onLogExpenseToLedger={async ({ amount, category, subCategory, account, notes }) => {
              await handleLogExpenseQuick(account, category, amount, notes, subCategory);
            }}
          />
        )}

        {tab === 'analytics' && (
          <AnalyticsView
            filteredTransactions={filteredTransactions}
            allTransactions={activeTransactions}
            accounts={computedAccounts}
            availableMonths={availableMonths}
            dateRange={dateRange}
            categoryKinds={db.categoryKinds}
            customCategoryIcons={db.customCategoryIcons}
            onDrillDownCategory={(cat) => {
              setLedgerAccountFilter('ALL');
              setLedgerCategoryFilter(cat);
              setTab('ledger');
            }}
            onDrillDownAccount={(accountName) => {
              setLedgerAccountFilter(accountName);
              setLedgerCategoryFilter('ALL');
              setDateRange((prev) => ({ ...prev, preset: 'all' }));
              setTab('ledger');
            }}
            onCustomizeCategoryIcon={(cat) => setIconPicker({ type: 'category', name: cat })}
          />
        )}
      </div>

      {/* Mobile Floating Action Button */}
      <button
        onClick={() => {
          setEditingTxn(null);
          setModalPresetCat(undefined);
          setModalPresetAcc(undefined);
          setModalType('expense');
          setModalOpen(true);
        }}
        className="sm:hidden fixed right-4 bottom-20 z-30 w-13 h-13 rounded-2xl bg-emerald-500 active:scale-95 text-slate-950 shadow-lg shadow-emerald-500/30 flex items-center justify-center transition"
        aria-label="Add Transaction"
      >
        <Plus className="w-6 h-6" />
      </button>

      {/* Add/Edit/Split Transaction Modal */}
      <TransactionModal
        isOpen={modalOpen}
        editing={editingTxn}
        accounts={accountNames}
        computedAccounts={computedAccounts}
        allTransactions={activeTransactions}
        paydayPlan={db.paydayPlan}
        budgets={db.budgets}
        categories={activeCategories}
        subCategoriesMap={subCategoriesMap}
        customCategoryIcons={db.customCategoryIcons}
        defaultType={modalType}
        defaultCategory={modalPresetCat}
        defaultAccount={modalPresetAcc}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveTransactions}
        onDelete={handleDeleteTransaction}
      />

      {/* Icon Changer Modal */}
      <IconPickerModal
        isOpen={Boolean(iconPicker)}
        targetType={iconPicker?.type || 'category'}
        targetName={iconPicker?.name || ''}
        current={
          iconPicker
            ? iconPicker.type === 'account'
              ? db.customAccountIcons?.[iconPicker.name]
              : db.customCategoryIcons?.[iconPicker.name]
            : undefined
        }
        onClose={() => setIconPicker(null)}
        onSave={handleSaveCustomIcon}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-[#181C27] border border-emerald-500/40 text-xs font-medium text-emerald-300 shadow-2xl">
          {toast}
        </div>
      )}
    </div>
  );
};
