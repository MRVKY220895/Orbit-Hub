import React from 'react';
import { getCurrencySymbol } from '../../../core/currency';
import { Plus, ArrowLeftRight, X, LayoutGrid, LayoutDashboard, List, Wallet, PiggyBank, Building2, Send, Layers, BarChart3, PieChart as PieChartIcon } from 'lucide-react';
import { formatINR } from '../store';
import { getAccountBadge } from '../icons';
import { PaydayPlanView } from './PaydayPlanView';
import type { AccountMeta } from '../types';
import { useAccountsView, type AccountsViewProps } from './accounts/useAccountsView';
import { AccountsTableView } from './accounts/AccountsTableView';
import { AccountsCardsView } from './accounts/AccountsCardsView';

export const AccountsView: React.FC<AccountsViewProps> = (props) => {
  const ctx = useAccountsView(props);
  const { accountInsights, accounts, activeMonth, allTransactions, categories, customAccountIcons, customCategoryIcons, groupFilter, handleCreate, liquidTotal, microChartMode, newGroup, newName, newNote, newOpening, onExecuteDirectPayout, onExecutePaydayTransfer, onLogSalaryIncome, onOpenCategoryLedger, onOpenPaydayInBills, onQuickTransfer, onSavePaydayPlan, onSelectAccount, paydayOpen, plan, positiveTotal, savingsTotal, setGroupFilter, setMicroChartMode, setNewGroup, setNewName, setNewNote, setNewOpening, setPaydayOpen, setShowAdd, setShowTileBucketsGlobal, setTileBucketOverrides, setViewMode, showAdd, showTileBucketsGlobal, subCategoriesMap, totalBalance, viewMode } = ctx;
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

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => (onOpenPaydayInBills ? onOpenPaydayInBills() : setPaydayOpen(true))}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-xs font-semibold text-white transition"
          >
            <Send className="w-3.5 h-3.5" /> Run Payday Split
            {accountInsights.pendingPaydayCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-white text-[10px] font-mono-num">
                {accountInsights.pendingPaydayCount}
              </span>
            )}
          </button>
          <button
            onClick={onQuickTransfer}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-xs font-semibold text-slate-200 transition"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" /> Transfer
          </button>
          <button
            onClick={() => setShowAdd((v) => !v)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-slate-950 transition"
          >
            <Plus className="w-3.5 h-3.5" /> Add Account
          </button>
        </div>
      </div>
      <div className="rounded-2xl bg-gradient-to-br from-[#151B28] to-orbit-card border border-white/8 p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">Total Net Balance</span>
              <span className="text-xl font-bold font-mono-num text-white">{formatINR(totalBalance)}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">Liquid / Daily Cash</span>
              <span className="text-xl font-bold font-mono-num text-white">{formatINR(liquidTotal)}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-pink-500/15 text-pink-400 flex items-center justify-center shrink-0">
              <PiggyBank className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">Savings & Emergency</span>
              <span className="text-xl font-bold font-mono-num text-emerald-400">{formatINR(savingsTotal)}</span>
            </div>
          </div>
        </div>

        {/* Stacked Bank Distribution Bar */}
        {positiveTotal > 0 && (
          <div className="space-y-2 pt-2 border-t border-white/6">
            <div className="h-2.5 rounded-full bg-white/5 overflow-hidden flex gap-0.5">
              {accounts
                .filter((a) => a.balance > 0)
                .map((a) => {
                  const badge = getAccountBadge(a.name, 'w-3 h-3', customAccountIcons);
                  const pct = (a.balance / positiveTotal) * 100;
                  return (
                    <button
                      key={a.name}
                      type="button"
                      onClick={() => onSelectAccount(a.name)}
                      style={{ width: `${pct}%`, backgroundColor: badge.color }}
                      title={`${a.name}: ${formatINR(a.balance)} (${pct.toFixed(1)}%)`}
                      className="h-full hover:opacity-80 transition"
                    />
                  );
                })}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
              {accounts
                .filter((a) => a.balance > 0)
                .map((a) => {
                  const badge = getAccountBadge(a.name, 'w-3 h-3', customAccountIcons);
                  const pct = (a.balance / positiveTotal) * 100;
                  return (
                    <button
                      key={a.name}
                      type="button"
                      onClick={() => onSelectAccount(a.name)}
                      className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white transition"
                    >
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: badge.color }} />
                      <span>{a.name}</span>
                      <span className="font-mono-num text-slate-500">{pct.toFixed(0)}%</span>
                    </button>
                  );
                })}
            </div>
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-orbit-card border border-white/8">
          {(['all', 'bank', 'savings', 'loan', 'wallet'] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGroupFilter(g)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition ${
                groupFilter === g ? 'bg-emerald-500/20 text-emerald-400' : 'text-slate-400 hover:text-white'
              }`}
            >
              {g}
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
          className="rounded-2xl bg-orbit-card border border-emerald-500/30 p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
        >
          <div className="sm:col-span-2">
            <label className="block text-[11px] text-slate-400 mb-1">Account Name</label>
            <input
              type="text"
              required
              autoFocus
              placeholder="e.g. SBI Savings or UPI Wallet"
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
              <option value="loan" className="bg-orbit-card">Loan / EMI Account</option>
              <option value="wallet" className="bg-orbit-card">Wallet / Cash</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Note / Tag (Optional)</label>
            <input
              type="text"
              placeholder="e.g. Auto-debit 5th"
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
            />
          </div>
          <div className="flex gap-1.5">
            <div className="flex-1 min-w-0">
              <label className="block text-[11px] text-slate-400 mb-1">{`Opening ${getCurrencySymbol()}`}</label>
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
              className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs h-[38px] self-end transition"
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
              className="px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white text-xs h-[38px] self-end flex items-center justify-center transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </form>
      )}
      {viewMode === 'table' ? <AccountsTableView ctx={ctx} /> : <AccountsCardsView ctx={ctx} />}
    </div>
  );
};
