import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  ArrowLeftRight,
  Edit3,
  Check,
  ArrowRight,
  RotateCcw,
  X,
  Scale,
  LayoutGrid,
  LayoutDashboard,
  List,
  Wallet,
  PiggyBank,
  Building2,
  Send,
  RefreshCw,
  Trash2,
  Layers,
  ChevronDown,
  ChevronRight,
  BarChart3,
  PieChart as PieChartIcon,
} from 'lucide-react';
import {
  computeEnvelopeMonthStatus,
  createDefaultPaydayPlan,
  formatINR,
  getMonthKey,
  type ComputedAccount,
} from '../store';
import { getAccountBadge, getCategoryIcon } from '../icons';
import { PaydayPlanView } from './PaydayPlanView';
import type {
  AccountMeta,
  BudgetEnvelopeItem,
  CustomIconConfig,
  PaydayPlan,
  Transaction,
} from '../types';

interface AccountsViewProps {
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

export const AccountsView: React.FC<AccountsViewProps> = ({
  accounts,
  allTransactions,
  categories,
  subCategoriesMap = {},
  paydayPlan: incomingPlan,
  activeMonth,
  customAccountIcons,
  customCategoryIcons,
  openPaydaySignal = 0,
  onOpenPaydayInBills,
  onAddAccount,
  onUpdateOpeningBalance,
  onUpdateAccountNote,
  onQuickTransfer,
  onSelectAccount,
  onOpenCategoryLedger,
  onCustomizeAccountIcon,
  onSavePaydayPlan,
  onExecutePaydayTransfer,
  onExecuteDirectPayout,
  onLogSalaryIncome,
}) => {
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
      {/* Header + Actions */}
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

      {/* Portfolio Summary KPI Strip + Wealth Distribution Bar */}
      <div className="rounded-2xl bg-gradient-to-br from-[#151B28] to-[#12151E] border border-white/8 p-5 space-y-4">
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

      {/* Filter & View Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#12151E] border border-white/8">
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
          <div className="flex items-center gap-0.5 p-1 rounded-xl bg-[#12151E] border border-white/8" title="Switch Spent vs Balance Micro-Charts between Bar and Pie">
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
                  : 'bg-[#12151E] border-white/8 text-slate-400 hover:text-white'
              }`}
              title="Show or hide Category Buckets across all account tiles"
            >
              <Layers className="w-3.5 h-3.5" />
              {showTileBucketsGlobal ? 'Hide Buckets' : 'Show Buckets'}
            </button>
          )}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#12151E] border border-white/8">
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

      {/* Add Account Form */}
      {showAdd && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl bg-[#12151E] border border-emerald-500/30 p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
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
              className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Type</label>
            <select
              value={newGroup}
              onChange={(e) => setNewGroup(e.target.value as AccountMeta['group'])}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-sm text-white focus:outline-none"
            >
              <option value="bank" className="bg-[#12151E]">Bank Account</option>
              <option value="savings" className="bg-[#12151E]">Savings / Emergency</option>
              <option value="loan" className="bg-[#12151E]">Loan / EMI Account</option>
              <option value="wallet" className="bg-[#12151E]">Wallet / Cash</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Note / Tag (Optional)</label>
            <input
              type="text"
              placeholder="e.g. Auto-debit 5th"
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white focus:outline-none"
            />
          </div>
          <div className="flex gap-1.5">
            <div className="flex-1 min-w-0">
              <label className="block text-[11px] text-slate-400 mb-1">Opening ₹</label>
              <input
                type="number"
                step="0.01"
                value={newOpening}
                onChange={(e) => setNewOpening(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-sm font-mono-num text-white focus:outline-none"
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

      {/* Cards View vs Table View (with expandable Category Buckets sub-dropdown) */}
      {viewMode === 'table' ? (
        <div className="rounded-2xl bg-[#12151E] border border-white/8 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-[10px] uppercase tracking-wider text-slate-500 border-b border-white/8 bg-white/[0.02]">
                  <th className="text-left py-3 px-4">Account & Buckets</th>
                  <th className="text-left py-3 px-3">Group</th>
                  <th className="text-right py-3 px-3">This Month In</th>
                  <th className="text-right py-3 px-3">This Month Out</th>
                  <th className="text-right py-3 px-3">Buckets Reserved</th>
                  <th className="text-right py-3 px-4">Live Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 font-mono-num">
                {filteredAccounts.map((acc) => {
                  const badge = getAccountBadge(acc.name, 'w-3.5 h-3.5', customAccountIcons);
                  const mf = accountInsights.monthFlow.get(acc.name) || { in: 0, out: 0 };
                  const res = accountInsights.reserved.get(acc.name) || 0;
                  const buckets = accountInsights.bucketsByAcc.get(acc.name) || [];
                  const isOpen = Boolean(expandedTableRows[acc.name]);

                  return (
                    <React.Fragment key={acc.name}>
                      <tr className="hover:bg-white/[0.03] transition">
                        <td className="py-3 px-4 font-sans">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedTableRows((prev) => ({
                                  ...prev,
                                  [acc.name]: !prev[acc.name],
                                }))
                              }
                              title={isOpen ? 'Collapse category buckets' : 'Expand category buckets'}
                              className="p-1 rounded-md hover:bg-white/10 text-slate-400 hover:text-white transition shrink-0"
                            >
                              {isOpen ? (
                                <ChevronDown className="w-4 h-4 text-emerald-400" />
                              ) : (
                                <ChevronRight className="w-4 h-4" />
                              )}
                            </button>
                            <span
                              className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                              style={{ backgroundColor: badge.bg, color: badge.color }}
                            >
                              {badge.icon}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => onSelectAccount(acc.name)}
                                  className="font-semibold text-white hover:text-emerald-400 transition truncate"
                                >
                                  {acc.name}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedTableRows((prev) => ({
                                      ...prev,
                                      [acc.name]: !prev[acc.name],
                                    }))
                                  }
                                  className="text-[10px] px-1.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 font-medium shrink-0"
                                >
                                  {buckets.length} bucket{buckets.length !== 1 ? 's' : ''}
                                </button>
                              </div>
                              {acc.note && <div className="text-[10px] text-slate-500">{acc.note}</div>}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 font-sans uppercase text-[10px] text-slate-400">{acc.group}</td>
                        <td className="py-3 px-3 text-right text-emerald-400">+{formatINR(mf.in, true)}</td>
                        <td className="py-3 px-3 text-right text-rose-400">-{formatINR(mf.out, true)}</td>
                        <td className="py-3 px-3 text-right text-indigo-300">{formatINR(res, true)}</td>
                        <td className={`py-3 px-4 text-right font-bold ${acc.balance >= 0 ? 'text-white' : 'text-rose-400'}`}>
                          {formatINR(acc.balance)}
                        </td>
                      </tr>

                      {/* Sub-dropdown Row: All Category Buckets inside this Account */}
                      {isOpen && (
                        <tr className="bg-[#0B0D12]/80">
                          <td colSpan={6} className="px-6 py-3 font-sans">
                            <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                  Category Buckets in {acc.name}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAddingBucketForAccount(addingBucketForAccount === acc.name ? null : acc.name);
                                    setBucketLabel('');
                                    setBucketAmount('');
                                    setBucketCategory(categories[0] || 'others');
                                  }}
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 hover:text-emerald-300"
                                >
                                  <Plus className="w-3 h-3" /> Add Bucket
                                </button>
                              </div>

                              {addingBucketForAccount === acc.name && (
                                <form
                                  onSubmit={handleCreateBucket}
                                  className="p-2.5 rounded-xl bg-[#12151E] border border-emerald-500/35 grid grid-cols-1 sm:grid-cols-5 gap-2 items-center"
                                >
                                  <input
                                    type="text"
                                    required
                                    autoFocus
                                    placeholder="Bucket name (e.g. Internet, Sewage)"
                                    value={bucketLabel}
                                    onChange={(e) => setBucketLabel(e.target.value)}
                                    className="px-2.5 py-1.5 rounded-lg bg-[#0B0D12] border border-white/10 text-xs text-white focus:outline-none"
                                  />
                                  <select
                                    value={bucketCategory}
                                    onChange={(e) => {
                                      setBucketCategory(e.target.value);
                                      setBucketSubCategory('');
                                    }}
                                    className="px-2 py-1.5 rounded-lg bg-[#0B0D12] border border-white/10 text-xs text-white focus:outline-none"
                                  >
                                    {categories.map((c) => (
                                      <option key={c} value={c} className="bg-[#12151E]">{c}</option>
                                    ))}
                                  </select>
                                  <select
                                    value={bucketSubCategory}
                                    onChange={(e) => setBucketSubCategory(e.target.value)}
                                    className="px-2 py-1.5 rounded-lg bg-[#0B0D12] border border-white/10 text-xs text-white focus:outline-none"
                                  >
                                    <option value="" className="bg-[#12151E]">All {bucketCategory}</option>
                                    {(subCategoriesMap[bucketCategory] || []).map((sub) => (
                                      <option key={sub} value={sub} className="bg-[#12151E]">{sub}</option>
                                    ))}
                                  </select>
                                  <input
                                    type="number"
                                    step="100"
                                    placeholder="Payday Add ₹"
                                    value={bucketAmount}
                                    onChange={(e) => setBucketAmount(e.target.value)}
                                    className="px-2.5 py-1.5 rounded-lg bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                                  />
                                  <div className="flex gap-1.5">
                                    <button type="submit" className="flex-1 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs">
                                      Add
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setAddingBucketForAccount(null)}
                                      className="px-2 py-1.5 rounded-lg bg-white/5 text-slate-400"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </form>
                              )}

                              {buckets.length === 0 ? (
                                <p className="text-xs text-slate-500 py-2">No category buckets assigned to {acc.name} yet.</p>
                              ) : (
                                <div className="rounded-xl border border-white/8 overflow-hidden">
                                  <table className="w-full text-[11px]">
                                    <thead>
                                      <tr className="text-[10px] uppercase text-slate-500 bg-[#12151E] border-b border-white/6">
                                        <th className="text-left py-2 px-3">Category Bucket</th>
                                        <th className="text-right py-2 px-2">Prev Accum.</th>
                                        <th className="text-right py-2 px-2">Payday Add</th>
                                        <th className="text-right py-2 px-2">Spent</th>
                                        <th className="text-right py-2 px-3">Available</th>
                                        <th className="text-right py-2 px-3">Move / Actions</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/5 font-mono-num">
                                      {buckets.map((item) => {
                                        const over = item.remaining < 0;
                                        const isAcc = item.rollover !== false;
                                        const iconStyle = getCategoryIcon(item.category, 'expense', 'w-3 h-3', customCategoryIcons);
                                        return (
                                          <tr key={item.id} className="hover:bg-white/[0.02]">
                                            <td className="py-2 px-3 font-sans">
                                              <button
                                                type="button"
                                                onClick={() => onOpenCategoryLedger(acc.name, item.category)}
                                                className="flex items-center gap-2 hover:text-emerald-400 transition"
                                              >
                                                <span className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${iconStyle.bg} ${iconStyle.text}`}>
                                                  {iconStyle.icon}
                                                </span>
                                                <span className="font-medium text-slate-200">{item.label}</span>
                                              </button>
                                            </td>
                                            <td className="py-2 px-2 text-right text-indigo-300">
                                              {item.carryIn > 0 ? formatINR(item.carryIn) : '—'}
                                            </td>
                                            <td className="py-2 px-2 text-right">
                                              <input
                                                type="number"
                                                step="100"
                                                value={item.allocated}
                                                onChange={(e) => handleBucketAmountChange(item.id, parseFloat(e.target.value) || 0)}
                                                className="w-20 px-1.5 py-0.5 rounded bg-[#12151E] border border-white/10 text-right text-white font-semibold focus:outline-none"
                                              />
                                            </td>
                                            <td className="py-2 px-2 text-right text-slate-300">{formatINR(item.spent)}</td>
                                            <td className={`py-2 px-3 text-right font-bold ${over ? 'text-rose-400' : 'text-emerald-400'}`}>
                                              {over ? `-${formatINR(Math.abs(item.remaining))}` : formatINR(item.remaining)}
                                            </td>
                                            <td className="py-2 px-3 text-right font-sans">
                                              <div className="inline-flex items-center gap-1.5">
                                                <button
                                                  type="button"
                                                  onClick={() => handleToggleBucketRollover(item.id)}
                                                  title={isAcc ? 'Accumulates monthly' : 'Resets monthly'}
                                                  className={`p-1 rounded ${isAcc ? 'bg-emerald-500/15 text-emerald-400' : 'text-slate-500 hover:text-white'}`}
                                                >
                                                  <RefreshCw className="w-3 h-3" />
                                                </button>
                                                <select
                                                  value={item.account}
                                                  onChange={(e) => handleMoveBucketAccount(item.id, e.target.value)}
                                                  title="Move bucket to another account"
                                                  className="px-1.5 py-0.5 rounded bg-[#12151E] border border-white/10 text-[10px] text-slate-300 focus:outline-none max-w-[120px]"
                                                >
                                                  {accounts.map((a) => (
                                                    <option key={a.name} value={a.name} className="bg-[#12151E]">{a.name}</option>
                                                  ))}
                                                </select>
                                                <button
                                                  type="button"
                                                  onClick={() => handleDeleteBucket(item.id)}
                                                  className="p-1 text-slate-500 hover:text-rose-400"
                                                >
                                                  <Trash2 className="w-3 h-3" />
                                                </button>
                                              </div>
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (() => {
        const renderAccountDetailCard = (acc: ComputedAccount, onCollapse?: () => void) => {
          const isReconciling = reconcilingAcc === acc.name;
          const isEditingNote = editingNoteAcc === acc.name;
          const badge = getAccountBadge(acc.name, 'w-4 h-4', customAccountIcons);
          const reserved = accountInsights.reserved.get(acc.name) || 0;
          const buckets = accountInsights.bucketsByAcc.get(acc.name) || [];
          const freeBuffer = acc.balance - reserved;
          const reservedPct = acc.balance > 0 ? Math.min(100, (reserved / acc.balance) * 100) : 0;
          const mf = accountInsights.monthFlow.get(acc.name) || { in: 0, out: 0 };
          const recent = accountInsights.lastTxn.get(acc.name);

          return (
            <div
              key={acc.name}
              className="rounded-2xl bg-[#12151E] border border-white/8 p-5 flex flex-col justify-between gap-4 hover:border-white/15 transition"
            >
              {/* ZONE 1: Clean Identity + Hero Balance + Allocation Strip */}
              <div className="space-y-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => onCustomizeAccountIcon(acc.name)}
                      title="Change account icon"
                      className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 hover:scale-105 transition"
                      style={{ backgroundColor: badge.bg, color: badge.color }}
                    >
                      {badge.icon}
                    </button>
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-white truncate">{acc.name}</h3>
                      <div className="flex items-center gap-2 text-[11px] text-slate-400">
                        <span className="uppercase tracking-wider text-[10px] font-semibold" style={{ color: badge.color }}>
                          {acc.group}
                        </span>
                        <span>·</span>
                        <span>{acc.txCount} txns</span>
                        {recent && (
                          <>
                            <span>·</span>
                            <span className="truncate">Last: {recent.category}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onSelectAccount(acc.name)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-emerald-500/15 text-[11px] font-semibold text-slate-300 hover:text-emerald-400 transition"
                    >
                      Ledger <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    {onCollapse && (
                      <button
                        type="button"
                        onClick={onCollapse}
                        title="Fold card back"
                        className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                  {/* Hero Balance + Monthly Flow Pill */}
                  <div className="p-3.5 rounded-xl bg-[#0B0D12] border border-white/6 space-y-2.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <span className="block text-[10px] uppercase tracking-wider text-slate-500">Live Bank Balance</span>
                        <div className={`text-2xl font-extrabold font-mono-num tracking-tight ${acc.balance >= 0 ? 'text-white' : 'text-rose-400'}`}>
                          {formatINR(acc.balance)}
                        </div>
                      </div>
                      {(mf.in > 0 || mf.out > 0) && (
                        <div className="flex items-center gap-2 text-[11px] font-mono-num">
                          <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400">
                            +{formatINR(mf.in, true)}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-400">
                            -{formatINR(mf.out, true)}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Account-Level Spent vs Balance Micro-Chart */}
                    {buckets.length > 0 && (() => {
                      const totalBudgeted = buckets.reduce((s, b) => s + Math.max(0, b.allocated + (b.carryIn || 0)), 0);
                      const totalSpent = buckets.reduce((s, b) => s + Math.max(0, b.spent), 0);
                      const totalBalLeft = buckets.reduce((s, b) => s + Math.max(0, b.remaining), 0);
                      const overCount = buckets.filter((b) => b.remaining < 0).length;
                      const spentPct = totalBudgeted > 0 ? Math.min(100, Math.round((totalSpent / totalBudgeted) * 100)) : 0;
                      const remainPct = Math.max(0, 100 - spentPct);
                      const spentColorHex =
                        spentPct >= 95 ? '#F43F5E' : spentPct >= 75 ? '#FBBF24' : '#818CF8';
                      const r = 20;
                      const c = 2 * Math.PI * r;
                      const spentDash = (spentPct / 100) * c;
                      return (
                        <div className="space-y-2 pt-2.5 border-t border-white/6">
                          {microChartMode === 'pie' ? (
                            <div className="flex items-center gap-3.5 py-0.5">
                              <div className="relative w-14 h-14 shrink-0">
                                <svg viewBox="0 0 52 52" className="w-14 h-14 -rotate-90">
                                  <circle cx="26" cy="26" r={r} fill="none" stroke="rgba(16,185,129,0.75)" strokeWidth="7" />
                                  <circle
                                    cx="26"
                                    cy="26"
                                    r={r}
                                    fill="none"
                                    stroke={spentColorHex}
                                    strokeWidth="7"
                                    strokeDasharray={`${spentDash} ${c}`}
                                    className="transition-all duration-500"
                                  />
                                </svg>
                                <div className="absolute inset-0 flex items-center justify-center text-[10px] font-mono-num font-bold text-white">
                                  {spentPct}%
                                </div>
                              </div>
                              <div className="flex-1 grid grid-cols-2 gap-1.5 text-[11px] font-mono-num">
                                <div>
                                  <div className="text-[10px] text-slate-400 flex items-center gap-1 font-sans">
                                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: spentColorHex }} />
                                    Spent
                                  </div>
                                  <div className="font-bold text-rose-400">{formatINR(totalSpent, true)}</div>
                                </div>
                                <div>
                                  <div className="text-[10px] text-slate-400 flex items-center gap-1 font-sans">
                                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                                    Balance Left
                                  </div>
                                  <div className="font-bold text-emerald-400">{formatINR(totalBalLeft, true)}</div>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <>
                              {/* Dual-color Spent vs Remaining Balance Micro-Bar */}
                              <div className="flex items-center justify-between text-[10px] font-semibold">
                                <span className="flex items-center gap-1.5 text-rose-400">
                                  <span className="w-2 h-2 rounded-full bg-rose-400" />
                                  Spent: {formatINR(totalSpent, true)} ({spentPct}%)
                                </span>
                                <span className="flex items-center gap-1.5 text-emerald-400">
                                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                                  Bucket Balance: {formatINR(totalBalLeft, true)}
                                </span>
                              </div>
                              <div className="h-2.5 rounded-full bg-white/8 overflow-hidden flex gap-0.5 p-0.5">
                                <div
                                  className={`h-full rounded-l-full transition-all duration-500 ${
                                    spentPct >= 95 ? 'bg-rose-500' : spentPct >= 75 ? 'bg-amber-400' : 'bg-indigo-400'
                                  }`}
                                  style={{ width: `${spentPct}%` }}
                                  title={`Spent: ${formatINR(totalSpent)} (${spentPct}%)`}
                                />
                                <div
                                  className="h-full rounded-r-full bg-emerald-400/85 transition-all duration-500"
                                  style={{ width: `${remainPct}%` }}
                                  title={`Balance Remaining: ${formatINR(totalBalLeft)} (${remainPct}%)`}
                                />
                              </div>
                            </>
                          )}
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num">
                            <span className="text-indigo-300">
                              Reserved: <strong>{formatINR(reserved)}</strong>
                              {overCount > 0 && (
                                <span className="ml-2 px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-400 text-[10px] font-sans font-semibold">
                                  {overCount} over budget
                                </span>
                              )}
                            </span>
                            <span className={freeBuffer >= 0 ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>
                              {freeBuffer >= 0 ? `Free Cash: ${formatINR(freeBuffer)}` : `Short: ${formatINR(freeBuffer)}`}
                            </span>
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* ZONE 2: Clean, Scannable Category Buckets (Collapsible per card or globally) */}
                  {(() => {
                    const isBucketsVisible =
                      tileBucketOverrides[acc.name] !== undefined
                        ? tileBucketOverrides[acc.name]
                        : showTileBucketsGlobal;
                    return (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() =>
                          setTileBucketOverrides((prev) => ({
                            ...prev,
                            [acc.name]: !isBucketsVisible,
                          }))
                        }
                        className="text-[11px] font-semibold text-slate-300 hover:text-white flex items-center gap-1.5 transition"
                      >
                        {isBucketsVisible ? (
                          <ChevronDown className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                        )}
                        <Layers className="w-3.5 h-3.5 text-indigo-400" />
                        Category Buckets ({buckets.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTileBucketOverrides((prev) => ({ ...prev, [acc.name]: true }));
                          setAddingBucketForAccount(addingBucketForAccount === acc.name ? null : acc.name);
                          setBucketLabel('');
                          setBucketAmount('');
                          setBucketCategory(categories[0] || 'others');
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 hover:text-emerald-300"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Bucket
                      </button>
                    </div>

                    {isBucketsVisible && addingBucketForAccount === acc.name && (
                      <form
                        onSubmit={handleCreateBucket}
                        className="p-3 rounded-xl bg-[#0B0D12] border border-emerald-500/35 space-y-2"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            required
                            autoFocus
                            placeholder="e.g. Internet, Sewage, Current"
                            value={bucketLabel}
                            onChange={(e) => setBucketLabel(e.target.value)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                          />
                          <select
                            value={bucketCategory}
                            onChange={(e) => {
                              setBucketCategory(e.target.value);
                              setBucketSubCategory('');
                            }}
                            className="px-2 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                          >
                            {categories.map((c) => (
                              <option key={c} value={c} className="bg-[#12151E]">{c}</option>
                            ))}
                          </select>
                          <select
                            value={bucketSubCategory}
                            onChange={(e) => setBucketSubCategory(e.target.value)}
                            className="px-2 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                          >
                            <option value="" className="bg-[#12151E]">All {bucketCategory}</option>
                            {(subCategoriesMap[bucketCategory] || []).map((sub) => (
                              <option key={sub} value={sub} className="bg-[#12151E]">{sub}</option>
                            ))}
                          </select>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            step="100"
                            placeholder="Monthly Payday Add ₹"
                            value={bucketAmount}
                            onChange={(e) => setBucketAmount(e.target.value)}
                            className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                          />
                          <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs">
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setAddingBucketForAccount(null)}
                            className="p-1.5 rounded-lg bg-white/5 text-slate-400"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </form>
                    )}

                    {isBucketsVisible && (buckets.length === 0 ? (
                      <p className="text-[11px] text-slate-500 py-2">
                        No category buckets assigned here yet.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {buckets.map((item) => {
                          const over = item.remaining < 0;
                          const isEditingThis = editingBucketId === item.id && bucketEditDraft;
                          const iconStyle = getCategoryIcon(item.category, 'expense', 'w-3.5 h-3.5', customCategoryIcons);

                          if (isEditingThis && bucketEditDraft) {
                            return (
                              <div
                                key={item.id}
                                className="p-3 rounded-xl bg-[#0B0D12] border border-emerald-500/40 space-y-2"
                              >
                                <div className="grid grid-cols-2 gap-2">
                                  <input
                                    type="text"
                                    value={bucketEditDraft.label}
                                    onChange={(e) => setBucketEditDraft({ ...bucketEditDraft, label: e.target.value })}
                                    className="px-2 py-1 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                                  />
                                  <input
                                    type="number"
                                    step="100"
                                    placeholder="Payday ₹"
                                    value={bucketEditDraft.amount}
                                    onChange={(e) =>
                                      setBucketEditDraft({ ...bucketEditDraft, amount: parseFloat(e.target.value) || 0 })
                                    }
                                    className="px-2 py-1 rounded-lg bg-[#12151E] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                                  />
                                </div>
                                <div className="grid grid-cols-3 gap-2">
                                  <select
                                    value={bucketEditDraft.account}
                                    onChange={(e) => setBucketEditDraft({ ...bucketEditDraft, account: e.target.value })}
                                    className="px-2 py-1 rounded-lg bg-[#12151E] border border-white/10 text-[11px] text-white focus:outline-none"
                                  >
                                    {accounts.map((a) => (
                                      <option key={a.name} value={a.name} className="bg-[#12151E]">{a.name}</option>
                                    ))}
                                  </select>
                                  <select
                                    value={bucketEditDraft.category}
                                    onChange={(e) => setBucketEditDraft({ ...bucketEditDraft, category: e.target.value, subCategory: undefined })}
                                    className="px-2 py-1 rounded-lg bg-[#12151E] border border-white/10 text-[11px] text-white focus:outline-none"
                                  >
                                    {categories.map((c) => (
                                      <option key={c} value={c} className="bg-[#12151E]">{c}</option>
                                    ))}
                                  </select>
                                  <select
                                    value={bucketEditDraft.subCategory || ''}
                                    onChange={(e) => setBucketEditDraft({ ...bucketEditDraft, subCategory: e.target.value || undefined })}
                                    className="px-2 py-1 rounded-lg bg-[#12151E] border border-white/10 text-[11px] text-white focus:outline-none"
                                  >
                                    <option value="" className="bg-[#12151E]">All {bucketEditDraft.category}</option>
                                    {(subCategoriesMap[bucketEditDraft.category] || []).map((sub) => (
                                      <option key={sub} value={sub} className="bg-[#12151E]">{sub}</option>
                                    ))}
                                  </select>
                                </div>
                                <div className="flex items-center justify-between pt-1">
                                  <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={bucketEditDraft.rollover !== false}
                                      onChange={(e) => setBucketEditDraft({ ...bucketEditDraft, rollover: e.target.checked })}
                                      className="accent-emerald-500"
                                    />
                                    Accumulate monthly
                                  </label>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        handleDeleteBucket(item.id);
                                        setEditingBucketId(null);
                                      }}
                                      className="px-2 py-1 rounded-lg bg-rose-500/15 text-rose-400 text-[11px]"
                                    >
                                      Delete
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingBucketId(null)}
                                      className="px-2 py-1 rounded-lg bg-white/5 text-slate-400 text-[11px]"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      onClick={saveEditBucket}
                                      className="px-3 py-1 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-[11px]"
                                    >
                                      Save
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          }

                          const budgetTotal = Math.max(0, item.allocated + (item.carryIn || 0));
                          const rawPct = budgetTotal > 0 ? Math.round((item.spent / budgetTotal) * 100) : item.spent > 0 ? 100 : 0;
                          const clampedSpentPct = Math.min(100, rawPct);
                          const remPct = Math.max(0, 100 - clampedSpentPct);
                          const todayDate = new Date();
                          const daysInMonth = new Date(todayDate.getFullYear(), todayDate.getMonth() + 1, 0).getDate();
                          const daysLeft = Math.max(1, daysInMonth - todayDate.getDate() + 1);
                          const safeDaily = item.remaining > 0 ? Math.floor(item.remaining / daysLeft) : 0;

                          return (
                            <div
                              key={item.id}
                              className={`group/row px-3 py-2.5 rounded-xl bg-[#0B0D12] border transition space-y-2 ${
                                over
                                  ? 'border-rose-500/25 hover:border-rose-500/45'
                                  : 'border-white/5 hover:border-white/15'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${iconStyle.bg} ${iconStyle.text}`}>
                                    {iconStyle.icon}
                                  </span>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                      <button
                                        type="button"
                                        onClick={() => onOpenCategoryLedger(acc.name, item.category)}
                                        className="text-xs font-semibold text-white hover:text-emerald-400 transition truncate text-left"
                                      >
                                        {item.label}
                                      </button>
                                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/5 text-slate-400 shrink-0 truncate max-w-[140px]">
                                        {item.category}
                                        {item.subCategory ? ` › ${item.subCategory}` : ''}
                                      </span>
                                    </div>
                                    <div className="text-[10px] font-mono-num text-slate-500 truncate flex items-center gap-2">
                                      <span>
                                        {item.carryIn > 0 ? `Prev ${formatINR(item.carryIn, true)} + ` : ''}
                                        Budget {formatINR(item.allocated, true)}
                                      </span>
                                      <span className="text-rose-400/90">Spent {formatINR(item.spent, true)}</span>
                                      {safeDaily > 0 && (
                                        <span className="text-emerald-400/80 hidden sm:inline">
                                          · {formatINR(safeDaily, true)}/day left
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2.5 shrink-0">
                                  {microChartMode === 'pie' && (() => {
                                    const br = 11;
                                    const bc = 2 * Math.PI * br;
                                    const bDash = (clampedSpentPct / 100) * bc;
                                    const bColor = over ? '#F43F5E' : rawPct >= 80 ? '#FBBF24' : '#38BDF8';
                                    return (
                                      <div
                                        className="relative w-7 h-7 shrink-0"
                                        title={`Spent: ${formatINR(item.spent)} (${rawPct}%) · Balance: ${formatINR(item.remaining)}`}
                                      >
                                        <svg viewBox="0 0 28 28" className="w-7 h-7 -rotate-90">
                                          <circle
                                            cx="14"
                                            cy="14"
                                            r={br}
                                            fill="none"
                                            stroke={over ? 'rgba(244,63,94,0.2)' : 'rgba(16,185,129,0.75)'}
                                            strokeWidth="4.5"
                                          />
                                          {clampedSpentPct > 0 && (
                                            <circle
                                              cx="14"
                                              cy="14"
                                              r={br}
                                              fill="none"
                                              stroke={bColor}
                                              strokeWidth="4.5"
                                              strokeDasharray={`${bDash} ${bc}`}
                                            />
                                          )}
                                        </svg>
                                      </div>
                                    );
                                  })()}
                                  <div className="text-right">
                                    <div
                                      className={`font-mono-num text-xs font-bold leading-none ${
                                        over ? 'text-rose-400' : 'text-emerald-400'
                                      }`}
                                    >
                                      {over ? `-${formatINR(Math.abs(item.remaining))}` : formatINR(item.remaining)}
                                    </div>
                                    <div className={`text-[9px] font-mono-num mt-0.5 ${over ? 'text-rose-400' : 'text-slate-400'}`}>
                                      {over ? `${rawPct}% OVER` : `${rawPct}% spent`}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => startEditBucket(item)}
                                    title="Edit bucket, move account, or delete"
                                    className="p-1 rounded-lg text-slate-500 hover:text-emerald-400 hover:bg-white/5 transition"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              {/* Per-Bucket Spent vs Balance Micro-Chart Bar (shown in Bar mode) */}
                              {microChartMode === 'bar' && (
                                <div className="h-1.5 rounded-full bg-white/6 overflow-hidden flex gap-0.5">
                                  {clampedSpentPct > 0 && (
                                    <div
                                      className={`h-full rounded-l-full transition-all duration-500 ${
                                        over
                                          ? 'bg-rose-500'
                                          : rawPct >= 80
                                            ? 'bg-amber-400'
                                            : 'bg-sky-400'
                                      }`}
                                      style={{ width: `${clampedSpentPct}%` }}
                                      title={`Spent: ${formatINR(item.spent)} (${rawPct}%)`}
                                    />
                                  )}
                                  {!over && remPct > 0 && (
                                    <div
                                      className="h-full rounded-r-full bg-emerald-500/75 transition-all duration-500"
                                      style={{ width: `${remPct}%` }}
                                      title={`Balance: ${formatINR(item.remaining)} (${remPct}%)`}
                                    />
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                    );
                  })()}
                </div>

                <div className="space-y-2 pt-3 border-t border-white/6" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>Actual Bank Balance</span>
                    {isReconciling ? (
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          step="0.01"
                          autoFocus
                          placeholder="Real ₹"
                          value={actualBalInput}
                          onChange={(e) => setActualBalInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleApplyReconcile(acc);
                            else if (e.key === 'Escape') setReconcilingAcc(null);
                          }}
                          className="w-24 px-2 py-0.5 rounded bg-[#0B0D12] border border-emerald-500/50 text-white font-mono-num text-xs focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleApplyReconcile(acc)}
                          className="p-1 text-emerald-400 hover:bg-emerald-500/10 rounded"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setReconcilingAcc(null)}
                          className="p-1 text-slate-400 hover:text-white rounded"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setReconcilingAcc(acc.name);
                          setActualBalInput(String(acc.balance));
                        }}
                        className="flex items-center gap-1 text-emerald-400 hover:text-emerald-300 font-medium transition"
                      >
                        <Scale className="w-3 h-3" /> Reconcile
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    {isEditingNote ? (
                      <div className="flex items-center gap-1 w-full">
                        <input
                          type="text"
                          autoFocus
                          placeholder="Add note (e.g. Auto-debit 5th)..."
                          value={noteInput}
                          onChange={(e) => setNoteInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              onUpdateAccountNote(acc.name, noteInput.trim());
                              setEditingNoteAcc(null);
                            } else if (e.key === 'Escape') setEditingNoteAcc(null);
                          }}
                          className="flex-1 px-2 py-0.5 rounded bg-[#0B0D12] border border-white/15 text-xs text-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateAccountNote(acc.name, noteInput.trim());
                            setEditingNoteAcc(null);
                          }}
                          className="p-1 text-emerald-400"
                        >
                          <Check className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNoteAcc(acc.name);
                          setNoteInput(acc.note || '');
                        }}
                        className="flex items-center gap-1 text-slate-400 hover:text-slate-200 truncate max-w-full"
                      >
                        <Edit3 className="w-3 h-3 shrink-0" />
                        <span className="truncate">{acc.note || 'Add bank note / tag...'}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
        };

        if (viewMode === 'bento') {
          const activeBentoAccount =
            filteredAccounts.find((a) => a.name === selectedBentoAcc) || null;

          return (
            <div className="space-y-4">
              {/* Compact Bento Cards Grid — Name, Icon & Balance Amount Alone */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {filteredAccounts.map((acc) => {
                  const badge = getAccountBadge(acc.name, 'w-4 h-4', customAccountIcons);
                  const isSelected = activeBentoAccount?.name === acc.name;
                  return (
                    <button
                      key={acc.name}
                      type="button"
                      onClick={() =>
                        setSelectedBentoAcc((prev) => (prev === acc.name ? null : acc.name))
                      }
                      className={`group text-left rounded-2xl p-4 border transition-all duration-200 flex flex-col justify-between gap-3 ${
                        isSelected
                          ? 'bg-[#12151E] border-emerald-500/60 ring-2 ring-emerald-500/20 shadow-lg shadow-emerald-500/10 -translate-y-0.5'
                          : 'bg-[#12151E] border-white/8 hover:border-white/20 hover:-translate-y-0.5'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span
                          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105"
                          style={{ backgroundColor: badge.bg, color: badge.color }}
                        >
                          {badge.icon}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 transition-transform duration-300 shrink-0 ${
                            isSelected ? 'rotate-180 text-emerald-400' : 'text-slate-500 group-hover:text-slate-300'
                          }`}
                        />
                      </div>

                      <div className="min-w-0 w-full space-y-0.5">
                        <div className="text-xs font-semibold text-slate-300 truncate">
                          {acc.name}
                        </div>
                        <div
                          className={`text-lg sm:text-xl font-extrabold font-mono-num tracking-tight truncate ${
                            acc.balance >= 0 ? 'text-white' : 'text-rose-400'
                          }`}
                        >
                          {formatINR(acc.balance)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* macOS-Style Unfolding Expanded Card Drawer at the Bottom */}
              {activeBentoAccount ? (
                <div
                  key={activeBentoAccount.name}
                  className="animate-mac-unfold pt-1"
                >
                  {renderAccountDetailCard(activeBentoAccount, () => setSelectedBentoAcc(null))}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-white/10 py-4 px-5 text-center text-xs text-slate-500">
                  Click any bento card above to unfold its full balance breakdown, category buckets &amp; reconcile tools.
                </div>
              )}
            </div>
          );
        }

        return (
          /* REDESIGNED TILE VIEW: Calm, Scannable 3-Zone Cards */
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {filteredAccounts.map((acc) => renderAccountDetailCard(acc))}
          </div>
        );
      })()}
    </div>
  );
};
