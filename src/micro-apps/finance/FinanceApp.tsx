import React, { useEffect } from 'react';
import { MobileTabDropdown } from '../../shell/MobileTabDropdown';
import { getCurrencySymbol } from '../../core/currency';
import { orbitConfirm } from '../../shell/ConfirmDialog';
import { LayoutDashboard, ListOrdered, Landmark, Settings, Trophy, PieChart, Plus, UserCircle2, Users, Repeat } from 'lucide-react';
import { syncAllAppsToCalendar } from '../../core/crossAppSync';
import type { MicroAppProps } from '../../core/types';
import { applyItemOrder, filterVisibleItems } from '../../core/tabOrder';
import { formatDisplayTime } from './csvCodec';
import { createEmptyFinanceDB, extractAccountsFromTransactions, formatMonthLabel, getMonthKey, resolveMonthActionDate } from './store';
import type { CategoryKind, CustomIconConfig, FinanceDatabase, PaydayPlan, Transaction, WealthProfile } from './types';
import { OverviewView } from './components/OverviewView';
import { TransactionsView } from './components/TransactionsView';
import { AccountsView } from './components/AccountsView';
import { FinanceSettingsView } from './components/FinanceSettingsView';
import { BudgetsView } from './components/BudgetsView';
import { AnalyticsView } from './components/AnalyticsView';
import { FinanceOverviewSkeleton } from './components/overview/FinanceOverviewSkeleton';
import { ProfileView } from './components/ProfileView';
import { SplitsView } from './components/SplitsView';
import { SubscriptionsStaffView } from './components/SubscriptionsStaffView';
import { TransactionModal } from './components/TransactionModal';
import { IconPickerModal } from './components/IconPickerModal';
import { DateRangeBar } from './components/DateRangeBar';
import { useFinanceApp } from './parts/useFinanceApp';
import type { FinanceTab } from './parts/financeMeta';

export const FinanceApp: React.FC<MicroAppProps> = (props) => {
  const ctx = useFinanceApp(props);
  const { accountNames, activeCategories, activeTransactions, archivedCategories, availableMonths, categories, computedAccounts, dateRange, db, dbRef, editingTxn, filteredTransactions, financeTabOrder, hiddenFinanceTabs, fontStyle, handleAddAccount, handleAddSubCategory, handleBulkDelete, handleBulkMoveAccount, handleBulkRecategorize, handleDeleteBudget, handleDeleteEmptyAccount, handleDeleteTransaction, handleDuplicateTransaction, handleExportCSV, handleImportCSV, handleMergeSubCategories, handlePayCreditCard, handlePayInsurancePremium, handlePayLoanEmi, handlePayRecurringBill, handlePostBillCycleToSplits, handleRemoveSubCategory, handleRenameAccount, handleSaveBudget, handleSaveGoals, handleSaveRecurringBills, handleSaveSplitContacts, handleSaveSplitGroups, handleSaveTransactions, handleSyncSplitReimbursement, handleSyncWealthTransactions, handleUpdateAccountMeta, handleUpdateAccountNote, handleUpdateOpeningBalance, iconPicker, ledgerAccountFilter, ledgerCategoryFilter, modalOpen, modalPresetAcc, modalPresetCat, modalType, onChangeFontStyle, onChangeTextSize, onDataMutated, onToggleTheme, openPaydaySignal, persist, persistPatch, profile, setDateRange, setEditingTxn, setIconPicker, setLedgerAccountFilter, setLedgerCategoryFilter, setModalOpen, setModalPresetAcc, setModalPresetCat, setModalType, setOpenPaydaySignal, setTab, showToast, subCategoriesMap, tab, textSize, theme, toast } = ctx;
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
    notes: string,
    monthKey?: string
  ) => {
    if (!dbRef.current) return;
    const realNow = new Date();
    const effectiveMonth = monthKey || activeMonth;
    const txDate = resolveMonthActionDate(effectiveMonth, realNow);
    const isOtherMonth = effectiveMonth !== getMonthKey(realNow.toISOString());
    const txn: Transaction = {
      id: `txn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: txDate.toISOString(),
      displayTime: formatDisplayTime(txDate),
      type: 'transfer',
      amount: Math.round(amount * 100) / 100,
      category: 'Transfer',
      account: fromAccount,
      toAccount,
      notes,
      updatedAt: realNow.toISOString(),
    };
    await persistPatch((curr) => {
      const transactions = [txn, ...curr.transactions];
      const accounts = extractAccountsFromTransactions(transactions, curr.accounts);
      return { ...curr, transactions, accounts };
    });
    showToast(
      `Transferred ${getCurrencySymbol()}${amount.toLocaleString('en-IN')} → ${toAccount}${
        isOtherMonth ? ` (for ${formatMonthLabel(effectiveMonth)})` : ''
      }`
    );
  };

  const handleLogExpenseQuick = async (
    account: string,
    category: string,
    amount: number,
    notes: string,
    subCategory?: string,
    monthKey?: string
  ) => {
    if (!dbRef.current) return;
    const realNow = new Date();
    const effectiveMonth = monthKey || activeMonth;
    const txDate = resolveMonthActionDate(effectiveMonth, realNow);
    const isOtherMonth = effectiveMonth !== getMonthKey(realNow.toISOString());
    const txn: Transaction = {
      id: `txn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: txDate.toISOString(),
      displayTime: formatDisplayTime(txDate),
      type: 'expense',
      amount: Math.round(amount * 100) / 100,
      category,
      subCategory: subCategory?.trim() || undefined,
      account,
      notes,
      updatedAt: realNow.toISOString(),
    };
    await persistPatch((curr) => {
      const transactions = [txn, ...curr.transactions];
      const accounts = extractAccountsFromTransactions(transactions, curr.accounts);
      return { ...curr, transactions, accounts };
    });
    showToast(
      `Logged ${getCurrencySymbol()}${amount.toLocaleString('en-IN')} for ${category}${
        isOtherMonth ? ` (for ${formatMonthLabel(effectiveMonth)})` : ''
      }`
    );
  };

  const handleLogSalaryIncome = async (
    account: string,
    amount: number,
    contributorName: string,
    monthKey?: string
  ) => {
    if (!dbRef.current || amount <= 0) return;
    const realNow = new Date();
    const effectiveMonth = monthKey || activeMonth;
    const txDate = resolveMonthActionDate(effectiveMonth, realNow);
    const isOtherMonth = effectiveMonth !== getMonthKey(realNow.toISOString());
    const monthTag = isOtherMonth ? ` · ${formatMonthLabel(effectiveMonth)}` : '';
    const txn: Transaction = {
      id: `txn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: txDate.toISOString(),
      displayTime: formatDisplayTime(txDate),
      type: 'income',
      amount: Math.round(amount * 100) / 100,
      category: 'Salary',
      account,
      notes: `${contributorName} (Payday${monthTag})`,
      updatedAt: realNow.toISOString(),
    };
    await persistPatch((curr) => {
      const transactions = [txn, ...curr.transactions];
      const accounts = extractAccountsFromTransactions(transactions, curr.accounts);
      return { ...curr, transactions, accounts };
    });
    showToast(
      `Logged ${getCurrencySymbol()}${amount.toLocaleString('en-IN')} salary into ${account}${
        isOtherMonth ? ` (for ${formatMonthLabel(effectiveMonth)})` : ''
      }`
    );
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

  // Power-user keyboard shortcuts: 1-9 to jump across visible tabs in user's order
  useEffect(() => {
    const visibleIds = financeTabOrder.filter((id) => !hiddenFinanceTabs.includes(id)) as FinanceTab[];
    const tabList = visibleIds.length > 0 ? visibleIds : (financeTabOrder as FinanceTab[]);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const idx = parseInt(e.key, 10) - 1;
      if (idx >= 0 && idx < tabList.length) {
        setTab(tabList[idx]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [financeTabOrder, hiddenFinanceTabs, setTab]);

  if (!db) {
    return <FinanceOverviewSkeleton />;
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
    { id: 'budgets', label: 'Bills & Targets', shortcut: '5', icon: <Trophy className="w-4 h-4" /> },
    { id: 'subs', label: 'Subs & Staff', shortcut: '6', icon: <Repeat className="w-4 h-4" /> },
    { id: 'analytics', label: 'Analytics', shortcut: '7', icon: <PieChart className="w-4 h-4" /> },
    { id: 'profile', label: 'Wealth & Loans', shortcut: '8', icon: <UserCircle2 className="w-4 h-4" /> },
    { id: 'settings', label: 'Settings', shortcut: '9', icon: <Settings className="w-4 h-4" /> },
  ];

  const tabs = filterVisibleItems(
    applyItemOrder(baseTabs, financeTabOrder),
    hiddenFinanceTabs
  ).map((t, idx) => ({
    ...t,
    shortcut: String(idx + 1),
  }));

  const showDateFilter = tab === 'overview' || tab === 'ledger' || tab === 'analytics' || tab === 'accounts' || tab === 'budgets';
  const activeMonth = dateRange.month || availableMonths[0] || getMonthKey(new Date().toISOString());

  return (
    <div className="flex flex-col h-full">
      {/* Sub-navigation bar: compact dropdown on mobile, horizontal strip on desktop */}
      <div className="sticky top-0 z-20 bg-orbit-bg/90 backdrop-blur-md border-b border-white/6 px-3 sm:px-6 py-2 sm:py-2.5 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2">
        <MobileTabDropdown
          ariaLabel="Finances tabs"
          className="w-full"
          activeId={tab}
          onSelect={(id) => setTab(id as FinanceTab)}
          options={tabs.map((t) => ({
            id: t.id,
            label: t.label,
            shortLabel:
              t.label === 'Bills & Targets'
                ? 'Bills & Targets'
                : t.label === 'Subs & Staff'
                ? 'Subs & Staff'
                : t.label === 'Wealth & Loans'
                ? 'Wealth & Loans'
                : t.label,
            icon: t.icon,
          }))}
        />

        <div className="hidden sm:flex sm:flex-wrap items-center gap-1 min-w-0">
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
                  className={`orbit-tap flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-0.5 sm:gap-1.5 px-1 sm:px-2.5 py-1 sm:py-1.5 rounded-xl text-[10px] sm:text-xs font-medium whitespace-nowrap shrink-0 transition cursor-pointer min-h-[38px] sm:min-h-0 min-w-0 ${
                    active
                      ? 'orbit-accent-pill bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <span className="shrink-0">{t.icon}</span>
                  <span className="truncate">{t.label === 'Bills & Targets' ? 'Bills' : t.label === 'Subs & Staff' ? 'Subs' : t.label === 'Wealth & Loans' ? 'Wealth' : t.label}</span>
                </button>
              </React.Fragment>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 w-full sm:w-auto sm:ml-auto">
          {showDateFilter && (
            <DateRangeBar
              filter={dateRange}
              availableMonths={availableMonths}
              onChange={setDateRange}
              monthOnly={tab === 'budgets'}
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
            className="orbit-accent-btn hidden sm:flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-slate-950 transition shrink-0 cursor-pointer"
            title="Shortcut: Press N"
          >
            <Plus className="w-4 h-4" /> New Entry
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-3.5 sm:px-6 py-4 sm:py-5 pb-36 sm:pb-8 max-w-7xl w-full mx-auto">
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
            liabilities={db.wealthProfile?.liabilities || []}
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
            onUpdateAccountMeta={handleUpdateAccountMeta}
            onRenameAccount={handleRenameAccount}
            onDeleteEmptyAccount={handleDeleteEmptyAccount}
            onPayCreditCard={handlePayCreditCard}
            onPayLoanEmi={handlePayLoanEmi}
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
            onUpdateAccountMeta={handleUpdateAccountMeta}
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
            onPayLoanEmi={handlePayLoanEmi}
            onSyncWealthTransactions={handleSyncWealthTransactions}
            onPayInsurancePremium={handlePayInsurancePremium}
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
            onMergeSubCategories={handleMergeSubCategories}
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
            paydayPlan={db.paydayPlan}
            budgets={db.budgets}
            liabilities={db.wealthProfile?.liabilities || []}
            subscriptions={db.subscriptions || []}
            homeStaff={db.homeStaff || []}
            recurringBills={db.recurringBills || []}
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

      {/* Mobile Floating Action Button (lifted clear of floating island dock) */}
      <button
        onClick={() => {
          setEditingTxn(null);
          setModalPresetCat(undefined);
          setModalPresetAcc(undefined);
          setModalType('expense');
          setModalOpen(true);
        }}
        className="orbit-tap orbit-accent-btn sm:hidden fixed right-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] z-30 w-14 h-14 rounded-[18px] bg-emerald-500 text-slate-950 shadow-[0_10px_28px_rgba(16,185,129,0.38)] flex items-center justify-center cursor-pointer"
        aria-label="Add Transaction"
      >
        <Plus className="w-6 h-6 stroke-[2.5]" />
      </button>

      {/* Add/Edit/Split Transaction Modal */}
      <TransactionModal
        isOpen={modalOpen}
        profileId={profile.id}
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
        <div className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] sm:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-orbit-card border border-emerald-500/40 text-xs font-medium text-emerald-300 shadow-2xl max-w-[90vw] truncate">
          {toast}
        </div>
      )}
    </div>
  );
};
