import React from 'react';
import { getCurrencySymbol } from '../../../core/currency';
import { Plus, ArrowLeftRight, X, LayoutGrid, LayoutDashboard, List, Wallet, PiggyBank, Building2, Send, Layers, BarChart3, PieChart as PieChartIcon, CreditCard, Banknote } from 'lucide-react';
import { formatINR } from '../store';
import { getAccountBadge } from '../icons';
import { PaydayPlanView } from './PaydayPlanView';
import type { AccountMeta, CreditCardNetwork } from '../types';
import { useAccountsView, type AccountsViewProps } from './accounts/useAccountsView';
import { AccountsTableView } from './accounts/AccountsTableView';
import { AccountsCardsView } from './accounts/AccountsCardsView';
import { PayCardBillModal } from './accounts/PayCardBillModal';

export const AccountsView: React.FC<AccountsViewProps> = (props) => {
  const ctx = useAccountsView(props);
  const { accountInsights, accounts, activeMonth, allTransactions, bankCount, bankTotal, cashWalletCount, cashWalletTotal, categories, creditSummary, customAccountIcons, customCategoryIcons, groupFilter, handleCreate, microChartMode, newCreditLimit, newDueDay, newGroup, newLast4, newName, newNetwork, newNote, newOpening, newStatementDay, onExecuteDirectPayout, onExecutePaydayTransfer, onLogSalaryIncome, onOpenCategoryLedger, onOpenPaydayInBills, onPayCreditCard, onQuickTransfer, onSavePaydayPlan, onSelectAccount, onUpdateAccountMeta, paydayOpen, payingCard, plan, positiveTotal, quickAddCashInHand, savingsCount, savingsTotal, setGroupFilter, setMicroChartMode, setNewCreditLimit, setNewDueDay, setNewGroup, setNewLast4, setNewName, setNewNetwork, setNewNote, setNewOpening, setNewStatementDay, setPaydayOpen, setPayingCard, setShowAdd, setShowTileBucketsGlobal, setTileBucketOverrides, setViewMode, showAdd, showTileBucketsGlobal, subCategoriesMap, totalBalance, viewMode } = ctx;
  const barPalette = ['#10B981', '#6366F1', '#F59E0B', '#EC4899', '#06B6D4', '#8B5CF6', '#F43F5E', '#3B82F6'];
  const greenFamily = new Set(['#10b981', '#14b8a6', '#059669', '#22c55e', '#0d9488']);
  const colorBucketKey = (hex: string) => (greenFamily.has(hex.toLowerCase()) ? '__green__' : hex.toLowerCase());
  const usedBarColors = new Set<string>();
  const barSegments = accounts
    .filter((a) => a.balance > 0)
    .map((a) => {
      const raw = getAccountBadge(a.name, 'w-3 h-3', customAccountIcons).color;
      const color = usedBarColors.has(colorBucketKey(raw))
        ? barPalette.find((c) => !usedBarColors.has(colorBucketKey(c))) || raw
        : raw;
      usedBarColors.add(colorBucketKey(color));
      return { acc: a, color, pct: positiveTotal > 0 ? (a.balance / positiveTotal) * 100 : 0 };
    });
  const breakdownCount = 2 + (cashWalletCount > 0 ? 1 : 0) + (creditSummary.cards.length > 0 ? 1 : 0);
  const breakdownGridCls =
    breakdownCount >= 4
      ? 'sm:grid-cols-2 lg:grid-cols-4'
      : breakdownCount === 3
      ? 'sm:grid-cols-2 lg:grid-cols-3'
      : 'sm:grid-cols-2';
  if (paydayOpen) {
    return (
      <PaydayPlanView
        plan={plan}
        transactions={allTransactions}
        accounts={accounts}
        categories={categories}
        subCategoriesMap={subCategoriesMap}
        selectedMonth={activeMonth}
        customCategoryIcons={customCategoryIcons}
        customAccountIcons={customAccountIcons}
        embeddedInAccounts
        onBackToAccounts={() => setPaydayOpen(false)}
        onSavePlan={onSavePaydayPlan}
        onExecuteTransfer={onExecutePaydayTransfer}
        onExecuteDirectPayout={onExecuteDirectPayout}
        onLogSalaryIncome={onLogSalaryIncome}
        onUpdateAccountMeta={onUpdateAccountMeta}
        onOpenCategoryLedger={onOpenCategoryLedger}
      />
    );
  }
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white tracking-tight">Accounts, Buckets & Payday</h2>
          <p className="text-xs text-slate-400">
            Track live bank balances, accumulated monthly category buckets inside each account, and run your Payday Split
          </p>
        </div>

        <div className="w-full sm:w-auto grid grid-cols-3 sm:flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => (onOpenPaydayInBills ? onOpenPaydayInBills() : setPaydayOpen(true))}
            className="flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-[11px] sm:text-xs font-semibold text-white transition whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">Payday</span>
            <span className="hidden sm:inline">Run Payday Split</span>
            {accountInsights.pendingPaydayCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-white text-[10px] font-mono-num">
                {accountInsights.pendingPaydayCount}
              </span>
            )}
          </button>
          <button
            onClick={onQuickTransfer}
            className="flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-[11px] sm:text-xs font-semibold text-slate-200 transition whitespace-nowrap"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" /> Transfer
          </button>
          <button
            onClick={() => setShowAdd((v) => !v)}
            className="flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[11px] sm:text-xs font-semibold text-slate-950 transition whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">Account</span>
            <span className="hidden sm:inline">Add Account</span>
          </button>
        </div>
      </div>
      <div className="orbit-surface-hero rounded-2xl border border-white/8 p-4 sm:p-5 space-y-4">
        {/* Tier 1: Hero Net Balance + Contextual Cash Quick Action */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setGroupFilter('all')}
            className="flex items-center gap-3 text-left cursor-pointer group min-w-0"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition">
              <Wallet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] text-slate-400">
                <span className="font-medium">Total Net Balance</span>
                <span className="text-slate-600">·</span>
                <span className="text-slate-500">
                  {accounts.length} account{accounts.length !== 1 ? 's' : ''}
                </span>
              </div>
              <span className="text-2xl sm:text-[26px] font-bold font-mono-num tracking-tight leading-tight text-white block mt-0.5">
                {formatINR(totalBalance)}
              </span>
            </div>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {groupFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setGroupFilter('all')}
                className="px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-[11px] font-semibold text-slate-300 hover:text-white transition cursor-pointer"
              >
                Show all
              </button>
            )}
            {cashWalletCount === 0 && (
              <button
                type="button"
                onClick={quickAddCashInHand}
                title="Track physical cash in hand or daily wallets"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/15 border border-amber-500/20 text-xs font-semibold text-amber-300 transition cursor-pointer"
              >
                <Banknote className="w-3.5 h-3.5" />
                <span>+ Cash in Hand</span>
              </button>
            )}
          </div>
        </div>

        {/* Tier 2: Calm Surface-Separated Category Mini-Cards */}
        <div className={`grid grid-cols-1 gap-3 ${breakdownGridCls}`}>
          <button
            type="button"
            onClick={() => setGroupFilter('bank')}
            className={`flex flex-col justify-start rounded-xl border p-3.5 text-left transition cursor-pointer ${
              groupFilter === 'bank'
                ? 'border-indigo-500/45 bg-indigo-500/10'
                : 'border-white/6 bg-white/[0.025] hover:bg-white/[0.05] hover:border-white/12'
            }`}
          >
            <div className="w-full flex items-center justify-between gap-2 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1.5 font-medium truncate">
                <Building2 className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                Bank Accounts
              </span>
              <span className="text-[10px] text-slate-500 shrink-0">
                {bankCount} {bankCount === 1 ? 'bank' : 'banks'}
              </span>
            </div>
            <div className="text-lg font-bold font-mono-num tracking-tight text-white mt-1.5">
              {formatINR(bankTotal)}
            </div>
          </button>

          {cashWalletCount > 0 && (
            <button
              type="button"
              onClick={() => setGroupFilter('wallet')}
              className={`flex flex-col justify-start rounded-xl border p-3.5 text-left transition cursor-pointer ${
                groupFilter === 'wallet'
                  ? 'border-amber-500/45 bg-amber-500/10'
                  : 'border-white/6 bg-white/[0.025] hover:bg-white/[0.05] hover:border-white/12'
              }`}
            >
              <div className="w-full flex items-center justify-between gap-2 text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1.5 font-medium truncate">
                  <Banknote className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  Cash in Hand
                </span>
                <span className="text-[10px] text-slate-500 shrink-0">
                  {cashWalletCount} wallet{cashWalletCount !== 1 ? 's' : ''}
                </span>
              </div>
              <div className="text-lg font-bold font-mono-num tracking-tight text-amber-300 mt-1.5">
                {formatINR(cashWalletTotal)}
              </div>
            </button>
          )}

          <button
            type="button"
            onClick={() => setGroupFilter('savings')}
            className={`flex flex-col justify-start rounded-xl border p-3.5 text-left transition cursor-pointer ${
              groupFilter === 'savings'
                ? 'border-emerald-500/45 bg-emerald-500/10'
                : 'border-white/6 bg-white/[0.025] hover:bg-white/[0.05] hover:border-white/12'
            }`}
          >
            <div className="w-full flex items-center justify-between gap-2 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1.5 font-medium truncate">
                <PiggyBank className="w-3.5 h-3.5 text-pink-400 shrink-0" />
                Savings &amp; Emergency
              </span>
              <span className="text-[10px] text-slate-500 shrink-0">
                {savingsCount} acct{savingsCount !== 1 ? 's' : ''}
              </span>
            </div>
            <div className="text-lg font-bold font-mono-num tracking-tight text-emerald-400 mt-1.5">
              {formatINR(savingsTotal)}
            </div>
          </button>

          {creditSummary.cards.length > 0 && (
            <button
              type="button"
              onClick={() => setGroupFilter('credit_card')}
              className={`flex flex-col justify-start rounded-xl border p-3.5 text-left transition cursor-pointer ${
                groupFilter === 'credit_card'
                  ? 'border-cyan-500/45 bg-cyan-500/10'
                  : 'border-white/6 bg-white/[0.025] hover:bg-white/[0.05] hover:border-white/12'
              }`}
            >
              <div className="w-full flex items-center justify-between gap-2 text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1.5 font-medium truncate">
                  <CreditCard className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                  Card Dues ({creditSummary.cards.length})
                </span>
                {creditSummary.totalLimit > 0 && (
                  <span className="text-[10px] font-mono-num text-cyan-300 shrink-0">
                    {creditSummary.overallUtilizationPct}% used
                  </span>
                )}
              </div>
              <div className="w-full flex items-baseline justify-between gap-2 mt-1.5">
                <span className={`text-lg font-bold font-mono-num tracking-tight ${creditSummary.totalUsed > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                  {creditSummary.totalUsed > 0 ? `-${formatINR(creditSummary.totalUsed)}` : `${getCurrencySymbol()}0`}
                </span>
                {creditSummary.totalLimit > 0 && (
                  <span className="text-[10px] font-mono-num text-slate-400 truncate">
                    Avail {formatINR(creditSummary.totalAvailable, true)}
                  </span>
                )}
              </div>
              {creditSummary.totalLimit > 0 && (
                <div className="w-full h-1 rounded-full bg-white/10 overflow-hidden mt-2">
                  <div
                    className={`h-full rounded-full transition-all ${
                      creditSummary.overallUtilizationPct >= 75
                        ? 'bg-rose-400'
                        : creditSummary.overallUtilizationPct >= 30
                        ? 'bg-amber-400'
                        : 'bg-cyan-400'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, creditSummary.overallUtilizationPct))}%` }}
                  />
                </div>
              )}
            </button>
          )}
        </div>

        {/* Tier 3: Stacked Account Distribution Bar with Distinct Colors */}
        {positiveTotal > 0 && (
          <div className="space-y-2 pt-3 border-t border-white/6">
            <div className="h-2 rounded-full bg-white/5 overflow-hidden flex gap-0.5">
              {barSegments.map(({ acc, color, pct }) => (
                <button
                  key={acc.name}
                  type="button"
                  onClick={() => onSelectAccount(acc.name)}
                  style={{ width: `${pct}%`, backgroundColor: color }}
                  title={`${acc.name}: ${formatINR(acc.balance)} (${pct.toFixed(1)}%)`}
                  className="h-full hover:opacity-80 transition cursor-pointer"
                />
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px]">
              {barSegments.map(({ acc, color, pct }) => (
                <button
                  key={acc.name}
                  type="button"
                  onClick={() => onSelectAccount(acc.name)}
                  className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white transition cursor-pointer"
                >
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
                  <span>{acc.name}</span>
                  <span className="font-mono-num text-slate-500">{pct.toFixed(0)}%</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-orbit-card border border-white/8 max-w-full">
          {(
            [
              ['all', 'All'],
              ['bank', 'Bank'],
              ['savings', 'Savings'],
              ['credit_card', 'Cards'],
              ['loan', 'Loan'],
              ['wallet', 'Cash / Wallet'],
            ] as const
          ).map(([g, label]) => (
            <button
              key={g}
              type="button"
              onClick={() => setGroupFilter(g)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                groupFilter === g ? 'bg-emerald-500/20 text-emerald-400' : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-0.5 p-1 rounded-xl bg-orbit-card border border-white/8" title="Switch Spent vs Balance Micro-Charts between Bar and Pie">
            <button
              type="button"
              onClick={() => setMicroChartMode('bar')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition ${
                microChartMode === 'bar'
                  ? 'bg-emerald-500/20 text-emerald-400'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" /> Bar
            </button>
            <button
              type="button"
              onClick={() => setMicroChartMode('pie')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition ${
                microChartMode === 'pie'
                  ? 'bg-indigo-500/20 text-indigo-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <PieChartIcon className="w-3.5 h-3.5" /> Pie
            </button>
          </div>
          {viewMode === 'cards' && (
            <button
              type="button"
              onClick={() => {
                setShowTileBucketsGlobal((v) => !v);
                setTileBucketOverrides({});
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition ${
                showTileBucketsGlobal
                  ? 'bg-indigo-500/15 border-indigo-500/35 text-indigo-300'
                  : 'bg-orbit-card border-white/8 text-slate-400 hover:text-white'
              }`}
              title="Show or hide Category Buckets across all account tiles"
            >
              <Layers className="w-3.5 h-3.5" />
              {showTileBucketsGlobal ? 'Hide Buckets' : 'Show Buckets'}
            </button>
          )}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-orbit-card border border-white/8">
          <button
            type="button"
            onClick={() => setViewMode('bento')}
            className={`p-1.5 rounded-lg transition ${
              viewMode === 'bento' ? 'bg-emerald-500/20 text-emerald-400' : 'text-slate-400 hover:text-white'
            }`}
            title="Bento Compact View (click card to unfold)"
          >
            <LayoutDashboard className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('cards')}
            className={`p-1.5 rounded-lg transition ${
              viewMode === 'cards' ? 'bg-emerald-500/20 text-emerald-400' : 'text-slate-400 hover:text-white'
            }`}
            title="Expanded Card View"
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`p-1.5 rounded-lg transition ${
              viewMode === 'table' ? 'bg-emerald-500/20 text-emerald-400' : 'text-slate-400 hover:text-white'
            }`}
            title="Table View"
          >
            <List className="w-4 h-4" />
          </button>
        </div>
        </div>
      </div>
      {showAdd && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl bg-orbit-card border border-emerald-500/30 p-4 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
            <div className="sm:col-span-2">
              <label className="block text-[11px] text-slate-400 mb-1">
                {newGroup === 'credit_card' ? 'Credit Card Name' : 'Account Name'}
              </label>
              <input
                type="text"
                required
                autoFocus
                placeholder={newGroup === 'credit_card' ? 'e.g. HDFC Regalia, ICICI Amazon Pay' : 'e.g. SBI Savings or UPI Wallet'}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Type</label>
              <select
                value={newGroup}
                onChange={(e) => setNewGroup(e.target.value as AccountMeta['group'])}
                className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-sm text-white focus:outline-none"
              >
                <option value="bank" className="bg-orbit-card">Bank Account</option>
                <option value="savings" className="bg-orbit-card">Savings / Emergency</option>
                <option value="credit_card" className="bg-orbit-card">Credit Card</option>
                <option value="loan" className="bg-orbit-card">Loan / EMI Account</option>
                <option value="wallet" className="bg-orbit-card">Cash in Hand / Wallet</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Note / Tag (Optional)</label>
              <input
                type="text"
                placeholder={newGroup === 'credit_card' ? 'e.g. 5% cashback on online' : 'e.g. Auto-debit 5th'}
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
              />
            </div>
            <div className="flex gap-1.5">
              <div className="flex-1 min-w-0">
                <label className="block text-[11px] text-slate-400 mb-1">
                  {newGroup === 'credit_card' ? `Current Due ${getCurrencySymbol()}` : `Opening ${getCurrencySymbol()}`}
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={newOpening}
                  onChange={(e) => setNewOpening(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-sm font-mono-num text-white focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs h-[38px] self-end transition cursor-pointer"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAdd(false);
                  setNewName('');
                  setNewOpening('0');
                  setNewNote('');
                }}
                title="Close without saving"
                className="px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white text-xs h-[38px] self-end flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {newGroup === 'credit_card' && (
            <div className="p-3 rounded-xl bg-orbit-bg border border-cyan-500/25 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-cyan-300 inline-flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5" /> Credit Card Rules &amp; Limits
                </span>
                <span className="text-slate-400">
                  Spends go in minus (−); paying from Bank nullifies to {getCurrencySymbol()}0 with zero double-counting.
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">{`Credit Limit (${getCurrencySymbol()})`}</label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="1"
                    placeholder="e.g. 150000"
                    value={newCreditLimit}
                    onChange={(e) => setNewCreditLimit(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:border-cyan-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Bill Gen Day (1–31)</label>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    placeholder="e.g. 15"
                    value={newStatementDay}
                    onChange={(e) => setNewStatementDay(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:border-cyan-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Due Day (1–31)</label>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    placeholder="e.g. 5"
                    value={newDueDay}
                    onChange={(e) => setNewDueDay(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:border-cyan-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Last 4 Digits</label>
                  <input
                    type="text"
                    maxLength={4}
                    placeholder="e.g. 4821"
                    value={newLast4}
                    onChange={(e) => setNewLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:border-cyan-400 focus:outline-none"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-[10px] text-slate-400 mb-1">Network</label>
                  <select
                    value={newNetwork}
                    onChange={(e) => setNewNetwork(e.target.value as CreditCardNetwork)}
                    className="w-full px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                  >
                    {(['Visa', 'Mastercard', 'RuPay', 'Amex', 'Other'] as const).map((net) => (
                      <option key={net} value={net} className="bg-orbit-card">{net}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}
        </form>
      )}
      {viewMode === 'table' ? <AccountsTableView ctx={ctx} /> : <AccountsCardsView ctx={ctx} />}
      <PayCardBillModal
        card={payingCard}
        accounts={accounts}
        billHolds={payingCard ? accountInsights.ccHolds.holdByCard.get(payingCard.name) || [] : []}
        defaultFromAccount={plan.hubAccount}
        onClose={() => setPayingCard(null)}
        onConfirmPay={(fromAcc, cardName, amt, dateStr, notes) => {
          onPayCreditCard?.(fromAcc, cardName, amt, dateStr, notes);
        }}
      />
    </div>
  );
};
