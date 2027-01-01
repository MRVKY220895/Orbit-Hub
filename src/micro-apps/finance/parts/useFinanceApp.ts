import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { getCurrencySymbol } from '../../../core/currency';
import type { MicroAppProps, TabOrderPreferences } from '../../../core/types';
import { DEFAULT_FINANCE_TAB_ORDER, loadTabOrderPreferences, TAB_ORDER_EVENT } from '../../../core/tabOrder';
import { exportFinanceCSV, formatDisplayTime, parseFinanceCSV } from '../csvCodec';
import { syncReceiptItemsToGrocery } from '../billItems';
import { buildCardBillPaymentTxn } from '../creditCardEngine';
import { buildEmiPaymentAndUpdateLoan, syncManualTransactionToLoans } from '../emiSync';
import {
  getInsuranceInstallmentAmount,
  syncAllPastTransactionsToWealth,
  syncTransactionToAssets,
  syncTransactionToInsurances,
} from '../wealthSync';
import { computeAccountBalances, deleteEmptyAccountInFinanceDB, doesTransactionMatchEnvelope, extractAccountsFromTransactions, formatMonthLabel, getEffectiveSubCategories, getMonthKey, loadFinanceDB, mergeSubCategoryInFinanceDB, renameAccountInFinanceDB, resolveMonthActionDate, saveFinanceDB } from '../store';
import type { AccountMeta, FinanceDatabase, RecurringBillConfig, SavingsGoal, SplitContact, SplitExpense, SplitGroup, SplitSettlement, Transaction, TransactionType } from '../types';
import { filterTransactionsByDateRange } from '../components/DateRangeBar';
import type { DateRangeFilter } from '../components/DateRangeBar';
import { FinanceTab } from './financeMeta';

export function useFinanceApp({ profile, onDataMutated, syncVersion, theme, fontStyle, textSize, onToggleTheme, onChangeFontStyle, onChangeTextSize }: MicroAppProps) {
  const [db, setDb] = useState<FinanceDatabase | null>(null);
  const dbRef = useRef<FinanceDatabase | null>(null);
  const persistChainRef = useRef<Promise<void>>(Promise.resolve());
  const [tab, setTab] = useState<FinanceTab>('overview');
  const [financeTabOrder, setFinanceTabOrder] = useState<string[]>(DEFAULT_FINANCE_TAB_ORDER);
  const [hiddenFinanceTabs, setHiddenFinanceTabs] = useState<string[]>([]);

  useEffect(() => {
    const ensureVisible = (order: string[], hidden: string[]) => {
      const visible = order.filter((id) => !hidden.includes(id));
      const fallback = (visible[0] || order[0] || 'overview') as FinanceTab;
      setTab((cur) => (hidden.includes(cur) ? fallback : cur));
    };
    loadTabOrderPreferences().then((p) => {
      setFinanceTabOrder(p.financeTabs);
      setHiddenFinanceTabs(p.hiddenFinanceTabs);
      ensureVisible(p.financeTabs, p.hiddenFinanceTabs);
    });
    const onOrderChange = (e: Event) => {
      const detail = (e as CustomEvent<Required<TabOrderPreferences>>).detail;
      if (detail?.financeTabs) setFinanceTabOrder(detail.financeTabs);
      if (detail?.hiddenFinanceTabs) setHiddenFinanceTabs(detail.hiddenFinanceTabs);
      if (detail?.financeTabs && detail?.hiddenFinanceTabs) {
        ensureVisible(detail.financeTabs, detail.hiddenFinanceTabs);
      }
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
    const now = new Date();
    const curMonth = getMonthKey(now.toISOString());
    const nextMonth = getMonthKey(new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString());
    set.add(curMonth);
    set.add(nextMonth);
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
    newSubCategory?: { parent: string; name: string },
    options?: { syncGroceryIds?: string[]; syncTargets?: Record<string, string> }
  ) => {
    if (!dbRef.current || txns.length === 0) return;
    const existed = dbRef.current.transactions.some((t) => t.id === txns[0].id);
    let syncedLoanName: string | undefined;
    let updatedGroceryCount = 0;
    let addedGroceryCount = 0;
    let finalTxns = txns;

    if (options?.syncGroceryIds?.length) {
      const selectedSet = new Set(options.syncGroceryIds);
      const targets = options.syncTargets || {};
      const enriched: Transaction[] = [];
      for (const txn of txns) {
        if (txn.items?.length) {
          const toSync = txn.items
            .filter((it) => selectedSet.has(it.id) && it.name.trim())
            .map((it) => {
              const target = targets[it.id];
              if (target === '__new__') return { ...it, groceryItemId: undefined };
              if (target) return { ...it, groceryItemId: target };
              return it;
            });
          if (toSync.length > 0) {
            try {
              const res = await syncReceiptItemsToGrocery(
                profile.id,
                toSync,
                txn.timestamp.slice(0, 10)
              );
              updatedGroceryCount += res.updatedCount;
              addedGroceryCount += res.addedCount;
              const linkedById = new Map(res.linkedItems.map((x) => [x.id, x]));
              enriched.push({
                ...txn,
                items: txn.items.map((orig) => linkedById.get(orig.id) || orig),
              });
              continue;
            } catch {
              // Non-blocking: still save the transaction even if pantry sync fails
            }
          }
        }
        enriched.push(txn);
      }
      finalTxns = enriched;
    }

    let syncedAssetName: string | undefined;
    let syncedPolicyName: string | undefined;
    await persistPatch((curr) => {
      let transactions = [...curr.transactions];
      let nextWealth = curr.wealthProfile;
      for (const txn of finalTxns) {
        const exists = transactions.some((t) => t.id === txn.id);
        transactions = exists
          ? transactions.map((t) => (t.id === txn.id ? txn : t))
          : [txn, ...transactions];
        if (!exists && nextWealth) {
          let wealthChanged = false;
          let nextLiabs = nextWealth.liabilities;
          let nextAssets = nextWealth.assets;
          let nextInsurances = nextWealth.insurances;

          if (nextLiabs?.length) {
            const syncRes = syncManualTransactionToLoans(nextLiabs, txn);
            if (syncRes.syncedLoanName) {
              syncedLoanName = syncRes.syncedLoanName;
              nextLiabs = syncRes.liabilities;
              wealthChanged = true;
            }
          }
          if (nextAssets?.length) {
            const assetRes = syncTransactionToAssets(nextAssets, txn);
            if (assetRes.syncedAssetName) {
              syncedAssetName = assetRes.syncedAssetName;
              nextAssets = assetRes.assets;
              wealthChanged = true;
            }
          }
          if (nextInsurances?.length) {
            const insRes = syncTransactionToInsurances(nextInsurances, txn);
            if (insRes.syncedPolicyName) {
              syncedPolicyName = insRes.syncedPolicyName;
              nextInsurances = insRes.insurances;
              wealthChanged = true;
            }
          }
          if (wealthChanged) {
            nextWealth = {
              ...nextWealth,
              liabilities: nextLiabs,
              assets: nextAssets,
              insurances: nextInsurances,
              updatedAt: new Date().toISOString(),
            };
          }
        }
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

      return { ...curr, transactions, accounts, customCategories, subCategories, wealthProfile: nextWealth };
    });
    const grocTotal = updatedGroceryCount + addedGroceryCount;
    const syncNotes: string[] = [];
    if (syncedLoanName) syncNotes.push(`EMI → ${syncedLoanName}`);
    if (syncedAssetName) syncNotes.push(`Asset → ${syncedAssetName}`);
    if (syncedPolicyName) syncNotes.push(`Paid → ${syncedPolicyName}`);
    showToast(
      syncNotes.length > 0
        ? `Transaction added · ${syncNotes.join(' · ')}`
        : grocTotal > 0
        ? `${existed ? 'Updated' : 'Saved'} · synced ${grocTotal} item${grocTotal === 1 ? '' : 's'} to Grocery (${updatedGroceryCount} updated, ${addedGroceryCount} added)`
        : txns.length > 1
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

  const handleUpdateAccountMeta = async (name: string, patch: Partial<AccountMeta>) => {
    await persistPatch((curr) => {
      const now = new Date().toISOString();
      const accounts = curr.accounts.map((a) =>
        a.name === name ? { ...a, ...patch, name: a.name, updatedAt: now } : a
      );
      return { ...curr, accounts };
    });
    showToast(`Updated ${name}`);
  };

  const handleRenameAccount = async (
    oldName: string,
    newName: string,
    metaPatch?: Partial<AccountMeta>
  ): Promise<{ ok: boolean; finalName?: string; error?: string }> => {
    const curr = dbRef.current;
    if (!curr) return { ok: false, error: 'Database not loaded yet' };
    const check = renameAccountInFinanceDB(curr, oldName, newName, metaPatch);
    if (check.error) return { ok: false, error: check.error };
    const finalName = check.finalName || oldName;
    await persistPatch((c) => renameAccountInFinanceDB(c, oldName, finalName, metaPatch).next);
    if (finalName !== oldName) {
      setLedgerAccountFilter((prev) => (prev === oldName ? finalName : prev));
      showToast(`Renamed "${oldName}" → "${finalName}" across all records`);
    } else {
      showToast(`Updated ${finalName}`);
    }
    return { ok: true, finalName };
  };

  const handleDeleteEmptyAccount = async (
    accountName: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const curr = dbRef.current;
    if (!curr) return { ok: false, error: 'Database not loaded yet' };
    const check = deleteEmptyAccountInFinanceDB(curr, accountName);
    if (check.error) return { ok: false, error: check.error };
    await persistPatch((c) => deleteEmptyAccountInFinanceDB(c, accountName).next);
    setLedgerAccountFilter((prev) => (prev === accountName ? 'ALL' : prev));
    showToast(`Removed empty account "${accountName}"`);
    return { ok: true };
  };

  const handleMergeSubCategories = async (
    sourceCategory: string,
    sourceSub: string,
    targetCategory: string,
    targetSub: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const curr = dbRef.current;
    if (!curr) return { ok: false, error: 'Database not loaded yet' };
    const check = mergeSubCategoryInFinanceDB(curr, sourceCategory, sourceSub, targetCategory, targetSub);
    if (check.error) {
      showToast(check.error);
      return { ok: false, error: check.error };
    }
    await persistPatch((c) => mergeSubCategoryInFinanceDB(c, sourceCategory, sourceSub, targetCategory, targetSub).next);
    showToast(`Merged "${sourceCategory} › ${sourceSub}" → "${targetCategory} › ${targetSub}"`);
    return { ok: true };
  };

  const handleSyncWealthTransactions = async (scope: 'assets' | 'insurances' | 'both' = 'both') => {
    const curr = dbRef.current;
    if (!curr?.wealthProfile) return;
    const res = syncAllPastTransactionsToWealth({
      transactions: curr.transactions,
      assets: scope === 'insurances' ? [] : curr.wealthProfile.assets,
      insurances: scope === 'assets' ? [] : curr.wealthProfile.insurances,
    });
    if (res.assetSyncCount === 0 && res.insuranceSyncCount === 0) {
      showToast('All matching past transactions are already synced');
      return;
    }
    await persistPatch((c) => {
      if (!c.wealthProfile) return c;
      const r2 = syncAllPastTransactionsToWealth({
        transactions: c.transactions,
        assets: scope === 'insurances' ? [] : c.wealthProfile.assets,
        insurances: scope === 'assets' ? [] : c.wealthProfile.insurances,
      });
      return {
        ...c,
        wealthProfile: {
          ...c.wealthProfile,
          assets: scope === 'insurances' ? c.wealthProfile.assets : r2.assets,
          insurances: scope === 'assets' ? c.wealthProfile.insurances : r2.insurances,
          updatedAt: new Date().toISOString(),
        },
      };
    });
    const parts: string[] = [];
    if (res.assetSyncCount > 0) parts.push(`${res.assetSyncCount} asset purchase${res.assetSyncCount === 1 ? '' : 's'}`);
    if (res.insuranceSyncCount > 0) parts.push(`${res.insuranceSyncCount} insurance payment${res.insuranceSyncCount === 1 ? '' : 's'}`);
    showToast(`Synced ${parts.join(' & ')} from Ledger`);
  };

  const handlePayInsurancePremium = async (policyId: string, account: string) => {
    const curr = dbRef.current;
    const pol = curr?.wealthProfile?.insurances.find((p) => p.id === policyId);
    if (!curr || !pol || !account) return;
    const amt = getInsuranceInstallmentAmount(pol);
    if (amt <= 0) return;
    const now = new Date();
    const txn: Transaction = {
      id: `txn_ins_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: now.toISOString(),
      displayTime: formatDisplayTime(now),
      type: 'expense',
      amount: amt,
      category: 'Health',
      subCategory: 'Insurance',
      account,
      notes: `${pol.name} (${pol.paymentFrequency || 'Annual'} premium)`,
      updatedAt: now.toISOString(),
    };
    await handleSaveTransactions([txn]);
  };

  const handlePayCreditCard = async (
    fromAccount: string,
    cardName: string,
    amount: number,
    dateStr: string,
    notes: string
  ) => {
    if (!fromAccount || !cardName || amount <= 0) return;
    const txn = buildCardBillPaymentTxn({
      fromAccount,
      cardAccount: cardName,
      amount,
      dateStr,
      notes,
    });
    await handleSaveTransactions([txn]);
    showToast(`Paid ${getCurrencySymbol()}${amount.toLocaleString('en-IN')} from ${fromAccount} → ${cardName}`);
  };

  const handlePayLoanEmi = async (loanId: string, account: string, amount?: number) => {
    const curr = dbRef.current;
    const loan = curr?.wealthProfile?.liabilities.find((l) => l.id === loanId);
    if (!curr || !loan || !account) return;

    const { txn, updatedLoan, monthKey } = buildEmiPaymentAndUpdateLoan({
      loan,
      account,
      amount,
    });
    if (loan.lastPaidMonths?.[monthKey]) {
      showToast(`EMI for ${loan.name} (${monthKey}) already logged`);
      return;
    }

    await persistPatch((c) => {
      const transactions = [txn, ...c.transactions];
      const accounts = extractAccountsFromTransactions(transactions, c.accounts);
      const nextLiabilities = (c.wealthProfile?.liabilities || []).map((l) =>
        l.id === loanId ? updatedLoan : l
      );
      return {
        ...c,
        transactions,
        accounts,
        wealthProfile: c.wealthProfile
          ? { ...c.wealthProfile, liabilities: nextLiabilities, updatedAt: new Date().toISOString() }
          : undefined,
      };
    });
    showToast(`Logged EMI ${getCurrencySymbol()}${txn.amount.toLocaleString('en-IN')} on ${account} · synced to Loans Tracker`);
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
    showToast(`Posted ${getCurrencySymbol()}${myShare.toLocaleString('en-IN')} ${bill.name} share to ${linkedPerson}'s Splits`);
  };

  const handlePayRecurringBill = async (bill: RecurringBillConfig, monthKey: string) => {
    if (!dbRef.current) return;
    const realNow = new Date();
    const nowIso = realNow.toISOString();
    const txDate = resolveMonthActionDate(monthKey, realNow);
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
      timestamp: txDate.toISOString(),
      displayTime: formatDisplayTime(txDate),
      type: 'expense',
      amount: Math.round(payAmt * 100) / 100,
      category: bill.category,
      subCategory: bill.subCategory?.trim() || undefined,
      account: bill.account,
      notes: `${monthLabel} ${bill.name}${noteSuffix}`,
      updatedAt: nowIso,
    };

    let toastMsg = `Logged ${getCurrencySymbol()}${payAmt.toLocaleString('en-IN')} for ${bill.name}`;

    await persistPatch((curr) => {
      const transactions = [txn, ...curr.transactions];
      const accounts = extractAccountsFromTransactions(transactions, curr.accounts);

      // Two-way Paid sync: if this bill corresponds to a Payday Direct Payout bucket, mark it done in Payday too!
      let nextPaydayPlan = curr.paydayPlan;
      if (nextPaydayPlan?.envelopes?.length) {
        const matchedDirect = nextPaydayPlan.envelopes.find(
          (env) =>
            env.mode === 'direct' &&
            (bill.id === `envbill_${env.id}` ||
              doesTransactionMatchEnvelope(txn, env, {
                creditCardNames: new Set(accounts.filter((a) => a.group === 'credit_card').map((a) => a.name)),
                allEnvelopes: nextPaydayPlan?.envelopes,
                hubAccount: nextPaydayPlan?.hubAccount,
              }))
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
        toastMsg = `Paid ${getCurrencySymbol()}${bill.amount.toLocaleString('en-IN')} in Ledger · ${person} owes ${getCurrencySymbol()}${otherOwes.toLocaleString('en-IN')} in Splits`;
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
        toastMsg = `Paid ${getCurrencySymbol()}${payAmt.toLocaleString('en-IN')} to ${person} · Synced in Ledger & Splits`;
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
    showToast(`Logged ${getCurrencySymbol()}${amount.toLocaleString('en-IN')} reimbursement into ${account}`);
  };
  return {
    accountNames,
    activeCategories,
    activeTransactions,
    archivedCategories,
    availableMonths,
    categories,
    computedAccounts,
    dateRange,
    db,
    dbRef,
    editingTxn,
    filteredTransactions,
    financeTabOrder,
    hiddenFinanceTabs,
    fontStyle,
    handleAddAccount,
    handleAddSubCategory,
    handleBulkDelete,
    handleBulkMoveAccount,
    handleBulkRecategorize,
    handleDeleteBudget,
    handleDeleteEmptyAccount,
    handleDeleteTransaction,
    handleDuplicateTransaction,
    handleExportCSV,
    handleImportCSV,
    handleMergeSubCategories,
    handlePayRecurringBill,
    handlePostBillCycleToSplits,
    handleRemoveSubCategory,
    handleSaveBudget,
    handleSaveGoals,
    handleSaveRecurringBills,
    handleSaveSplitContacts,
    handleSaveSplitGroups,
    handleSaveTransactions,
    handleSyncSplitReimbursement,
    handlePayCreditCard,
    handlePayInsurancePremium,
    handlePayLoanEmi,
    handleRenameAccount,
    handleSyncWealthTransactions,
    handleUpdateAccountMeta,
    handleUpdateAccountNote,
    handleUpdateOpeningBalance,
    iconPicker,
    ledgerAccountFilter,
    ledgerCategoryFilter,
    modalOpen,
    modalPresetAcc,
    modalPresetCat,
    modalType,
    onChangeFontStyle,
    onChangeTextSize,
    onDataMutated,
    onToggleTheme,
    openPaydaySignal,
    persist,
    persistPatch,
    profile,
    setDateRange,
    setEditingTxn,
    setIconPicker,
    setLedgerAccountFilter,
    setLedgerCategoryFilter,
    setModalOpen,
    setModalPresetAcc,
    setModalPresetCat,
    setModalType,
    setOpenPaydaySignal,
    setTab,
    showToast,
    subCategoriesMap,
    tab,
    textSize,
    theme,
    toast,
  };
}

export type FinanceAppController = ReturnType<typeof useFinanceApp>;
