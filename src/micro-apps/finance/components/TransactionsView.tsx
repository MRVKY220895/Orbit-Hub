import React, { useMemo, useState, useRef } from 'react';
import { orbitConfirm } from '../../../shell/ConfirmDialog';
import {
  Search,
  Download,
  Upload,
  Filter,
  ArrowLeft,
  X,
  Copy,
  CheckSquare,
  Square,
  Trash2,
  Tags,
  Landmark,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ShoppingBasket,
} from 'lucide-react';
import { buildItemsSearchBlob, formatBillItemQty } from '../billItems';
import { formatINR, type ComputedAccount } from '../store';
import { getAccountBadge, getCategoryIcon } from '../icons';
import { AccountDrilldownCharts } from './AccountDrilldownCharts';
import type { CustomIconConfig, Transaction, TransactionType } from '../types';

interface TransactionsViewProps {
  transactions: Transaction[];
  allTransactions: Transaction[];
  accounts: string[];
  computedAccounts: ComputedAccount[];
  categories: string[];
  subCategoriesMap?: Record<string, string[]>;
  accountFilter: string;
  categoryFilter: string;
  customCategoryIcons?: Record<string, CustomIconConfig>;
  customAccountIcons?: Record<string, CustomIconConfig>;
  onAccountFilterChange: (acc: string) => void;
  onCategoryFilterChange: (cat: string) => void;
  onBackToAccounts?: () => void;
  onEditTransaction: (t: Transaction) => void;
  onDuplicateTransaction: (t: Transaction) => void;
  onBulkRecategorize: (ids: string[], category: string, subCategory?: string) => void;
  onBulkMoveAccount: (ids: string[], account: string) => void;
  onBulkDelete: (ids: string[]) => void;
  onCustomizeCategoryIcon: (category: string) => void;
  onImportCSV: (csvText: string) => void;
  onExportCSV: () => void;
}

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  transactions,
  allTransactions,
  accounts,
  computedAccounts,
  categories,
  subCategoriesMap = {},
  accountFilter,
  categoryFilter,
  customCategoryIcons,
  customAccountIcons,
  onAccountFilterChange,
  onCategoryFilterChange,
  onBackToAccounts,
  onEditTransaction,
  onDuplicateTransaction,
  onBulkRecategorize,
  onBulkMoveAccount,
  onBulkDelete,
  onCustomizeCategoryIcon,
  onImportCSV,
  onExportCSV,
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [subCategoryFilter, setSubCategoryFilter] = useState<string>('ALL');
  const [visibleCount, setVisibleCount] = useState(60);
  const [expandedItemsIds, setExpandedItemsIds] = useState<Set<string>>(new Set());
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkCat, setBulkCat] = useState(categories[0] || 'others');
  const [bulkSubCat, setBulkSubCat] = useState('');
  const [bulkAcc, setBulkAcc] = useState(accounts[0] || '');
  const fileRef = useRef<HTMLInputElement>(null);

  const availableSubCategories = useMemo(() => {
    const set = new Set<string>();
    if (categoryFilter !== 'ALL') {
      for (const s of subCategoriesMap[categoryFilter] || []) set.add(s);
    } else {
      for (const subs of Object.values(subCategoriesMap)) {
        for (const s of subs) set.add(s);
      }
    }
    for (const t of transactions) {
      if (t.subCategory && (categoryFilter === 'ALL' || t.category === categoryFilter)) {
        set.add(t.subCategory);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [categoryFilter, subCategoriesMap, transactions]);

  const selectedAccountMeta = useMemo(
    () => (accountFilter !== 'ALL' ? computedAccounts.find((a) => a.name === accountFilter) : undefined),
    [accountFilter, computedAccounts]
  );

  // Compute running statement balance after every transaction when a single account is selected
  const runningBalanceMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!selectedAccountMeta) return map;
    const chronological = allTransactions
      .filter((t) => !t.deletedAt && (t.account === selectedAccountMeta.name || t.toAccount === selectedAccountMeta.name))
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    let running = selectedAccountMeta.openingBalance || 0;
    for (const t of chronological) {
      if (t.type === 'income' && t.account === selectedAccountMeta.name) running += t.amount;
      else if (t.type === 'expense' && t.account === selectedAccountMeta.name) running -= t.amount;
      else if (t.type === 'transfer') {
        if (t.account === selectedAccountMeta.name) running -= t.amount;
        if (t.toAccount === selectedAccountMeta.name) running += t.amount;
      }
      running = Math.abs(running) < 0.005 ? 0 : Math.round(running * 100) / 100;
      map.set(t.id, running);
    }
    return map;
  }, [selectedAccountMeta, allTransactions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      if (typeFilter !== 'all' && t.type !== typeFilter) return false;
      if (accountFilter !== 'ALL' && t.account !== accountFilter && t.toAccount !== accountFilter)
        return false;
      if (categoryFilter !== 'ALL' && t.category !== categoryFilter) return false;
      if (subCategoryFilter !== 'ALL' && (t.subCategory || '') !== subCategoryFilter) return false;
      if (q) {
        const hay = `${t.category} ${t.subCategory || ''} ${t.account} ${t.toAccount || ''} ${t.notes} ${t.amount} ${t.displayTime || ''} ${t.type} ${buildItemsSearchBlob(t.items)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, search, typeFilter, accountFilter, categoryFilter, subCategoryFilter]);

  const groupedByDay = useMemo(() => {
    const slice = filtered.slice(0, visibleCount);
    const groups: Array<{ dateLabel: string; items: Transaction[]; dayNet: number }> = [];
    const map = new Map<string, { dateLabel: string; items: Transaction[]; dayNet: number }>();

    for (const t of slice) {
      const d = new Date(t.timestamp);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      let g = map.get(key);
      if (!g) {
        g = {
          dateLabel: d.toLocaleDateString('en-IN', {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          }),
          items: [],
          dayNet: 0,
        };
        map.set(key, g);
        groups.push(g);
      }
      g.items.push(t);
      if (t.type === 'income') {
        g.dayNet += t.amount;
      } else if (t.type === 'expense') {
        g.dayNet -= t.amount;
      } else if (t.type === 'transfer' && accountFilter !== 'ALL') {
        if (t.toAccount === accountFilter) g.dayNet += t.amount;
        if (t.account === accountFilter) g.dayNet -= t.amount;
      }
    }
    return groups;
  }, [filtered, visibleCount, accountFilter]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const exitSelectMode = () => {
    setSelectMode(false);
    setSelectedIds(new Set());
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportCSV(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-4 pb-28 sm:pb-0">
      {/* Selected Account Ledger Banner with Top Account Switcher */}
      {selectedAccountMeta && (() => {
        const currentIdx = computedAccounts.findIndex((a) => a.name === selectedAccountMeta.name);
        const canCycle = computedAccounts.length > 1;
        const goPrev = () => {
          if (!canCycle) return;
          const prevIdx = (currentIdx - 1 + computedAccounts.length) % computedAccounts.length;
          onAccountFilterChange(computedAccounts[prevIdx].name);
        };
        const goNext = () => {
          if (!canCycle) return;
          const nextIdx = (currentIdx + 1) % computedAccounts.length;
          onAccountFilterChange(computedAccounts[nextIdx].name);
        };

        return (
        <div className="rounded-2xl bg-gradient-to-r from-[#151B28] to-orbit-card border border-emerald-500/30 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            {onBackToAccounts && (
              <button
                onClick={onBackToAccounts}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition shrink-0"
                title="Back to Accounts"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0 flex items-center gap-2.5">
              {(() => {
                const badge = getAccountBadge(selectedAccountMeta.name, 'w-4 h-4', customAccountIcons);
                return (
                  <span
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: badge.bg, color: badge.color }}
                  >
                    {badge.icon}
                  </span>
                );
              })()}
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  {canCycle && (
                    <button
                      type="button"
                      onClick={goPrev}
                      title="Previous account"
                      className="p-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition shrink-0"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <select
                    value={selectedAccountMeta.name}
                    onChange={(e) => onAccountFilterChange(e.target.value)}
                    title="Switch account"
                    className="bg-transparent text-base font-bold text-white focus:outline-none cursor-pointer pr-1 max-w-[260px] truncate"
                  >
                    {computedAccounts.map((a) => (
                      <option key={a.name} value={a.name} className="bg-orbit-card text-sm font-medium text-white">
                        {a.name} ({formatINR(a.balance, true)})
                      </option>
                    ))}
                  </select>
                  {canCycle && (
                    <button
                      type="button"
                      onClick={goNext}
                      title="Next account"
                      className="p-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition shrink-0"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {selectedAccountMeta.txCount} transactions · Opening {formatINR(selectedAccountMeta.openingBalance || 0)}
                  {selectedAccountMeta.note ? ` · ${selectedAccountMeta.note}` : ''}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <div className="text-right">
              <span className="block text-[10px] uppercase tracking-wider text-slate-500">Inflow</span>
              <span className="text-xs font-mono-num text-emerald-400">+{formatINR(selectedAccountMeta.totalIn)}</span>
            </div>
            <div className="text-right">
              <span className="block text-[10px] uppercase tracking-wider text-slate-500">Outflow</span>
              <span className="text-xs font-mono-num text-rose-400">-{formatINR(selectedAccountMeta.totalOut)}</span>
            </div>
            <div className="text-right">
              <span className="block text-[10px] uppercase tracking-wider text-slate-500">Balance</span>
              <span
                className={`text-base font-bold font-mono-num ${
                  selectedAccountMeta.balance >= 0 ? 'text-white' : 'text-rose-400'
                }`}
              >
                {formatINR(selectedAccountMeta.balance)}
              </span>
            </div>
            <button
              onClick={() => onAccountFilterChange('ALL')}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] text-slate-300 transition"
            >
              <X className="w-3.5 h-3.5" /> Show All
            </button>
          </div>
          </div>

          {/* 1-Click Top Account Switcher Pills */}
          {canCycle && (
            <div className="flex items-center gap-1.5 overflow-x-auto pt-2.5 border-t border-white/6">
              {computedAccounts.map((acc) => {
                const isActive = acc.name === selectedAccountMeta.name;
                return (
                  <button
                    key={acc.name}
                    type="button"
                    onClick={() => onAccountFilterChange(acc.name)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition flex items-center gap-1.5 shrink-0 ${
                      isActive
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 font-semibold'
                        : 'bg-orbit-bg/60 text-slate-400 hover:text-white border border-white/6 hover:border-white/15'
                    }`}
                  >
                    <span>{acc.name}</span>
                    <span className="font-mono-num text-[10px] opacity-80">{formatINR(acc.balance, true)}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
        );
      })()}

      {/* Account Drill-Down Insights & Charts */}
      {selectedAccountMeta && (
        <AccountDrilldownCharts
          account={selectedAccountMeta}
          allTransactions={allTransactions}
          customCategoryIcons={customCategoryIcons}
          onSelectCategory={(cat) => onCategoryFilterChange(cat)}
        />
      )}

      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search notes, category, item"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setVisibleCount(60);
            }}
            className="w-full min-h-[42px] sm:min-h-0 pl-10 pr-9 py-2.5 rounded-xl bg-orbit-card border border-white/8 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              title="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/10"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => (selectMode ? exitSelectMode() : setSelectMode(true))}
            className={`min-h-[40px] sm:min-h-0 flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl border text-xs font-medium whitespace-nowrap transition cursor-pointer ${
              selectMode
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                : 'bg-orbit-card border-white/8 hover:border-white/20 text-slate-200'
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5 shrink-0" /> <span>{selectMode ? `Done (${selectedIds.size})` : 'Bulk Edit'}</span>
          </button>

          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={handleFileChange}
          />
          <button
            onClick={() => fileRef.current?.click()}
            className="min-h-[40px] sm:min-h-0 flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-orbit-card border border-white/8 hover:border-white/20 text-xs font-medium text-slate-200 whitespace-nowrap transition cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> <span>Import</span><span className="hidden sm:inline"> CSV</span>
          </button>
          <button
            onClick={onExportCSV}
            className="min-h-[40px] sm:min-h-0 flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-orbit-card border border-white/8 hover:border-white/20 text-xs font-medium text-slate-200 whitespace-nowrap transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-indigo-400 shrink-0" /> <span>Export</span><span className="hidden sm:inline"> CSV</span>
          </button>
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectMode && selectedIds.size > 0 && (
        <div className="rounded-2xl bg-indigo-500/10 border border-indigo-500/30 p-3 flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold text-indigo-300">
            {selectedIds.size} selected
          </span>

          <div className="flex flex-wrap items-center gap-1.5">
            <Tags className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={bulkCat}
              onChange={(e) => {
                setBulkCat(e.target.value);
                setBulkSubCat('');
              }}
              className="px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none max-w-[150px]"
            >
              {categories.map((c) => (
                <option key={c} value={c} className="bg-orbit-card">{c}</option>
              ))}
            </select>
            <select
              value={bulkSubCat}
              onChange={(e) => setBulkSubCat(e.target.value)}
              className="px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none max-w-[150px]"
            >
              <option value="" className="bg-orbit-card">No Sub-Category</option>
              {(subCategoriesMap[bulkCat] || []).map((s) => (
                <option key={s} value={s} className="bg-orbit-card">{s}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                onBulkRecategorize(Array.from(selectedIds), bulkCat, bulkSubCat || undefined);
                exitSelectMode();
              }}
              className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-[11px]"
            >
              Set Category
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <Landmark className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={bulkAcc}
              onChange={(e) => setBulkAcc(e.target.value)}
              className="px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none max-w-[160px]"
            >
              {accounts.map((a) => (
                <option key={a} value={a} className="bg-orbit-card">{a}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                onBulkMoveAccount(Array.from(selectedIds), bulkAcc);
                exitSelectMode();
              }}
              className="px-2.5 py-1 rounded-lg bg-indigo-500 text-white font-semibold text-[11px]"
            >
              Move Account
            </button>
          </div>

          <button
            type="button"
            onClick={async () => {
              if (await orbitConfirm({ title: 'Delete Transactions', message: `Delete ${selectedIds.size} selected transactions?` })) {
                onBulkDelete(Array.from(selectedIds));
                exitSelectMode();
              }
            }}
            className="ml-auto flex items-center gap-1 px-3 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-semibold text-[11px] transition"
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete
          </button>
        </div>
      )}

      {/* Filters Row */}
      <div className="p-3 rounded-2xl bg-orbit-card border border-white/8 space-y-2.5 sm:space-y-0 sm:flex sm:flex-wrap sm:items-center sm:gap-2">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 min-w-0 sm:w-auto">
          <div className="flex sm:hidden items-center justify-between text-[11px] font-medium text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 shrink-0" /> Filter entries
            </span>
            <span className="font-mono-num shrink-0">{filtered.length} matching</span>
          </div>
          <Filter className="hidden sm:block w-3.5 h-3.5 text-slate-500 shrink-0" />
          <div className="grid grid-cols-4 sm:flex items-center gap-1 bg-orbit-bg p-0.5 rounded-lg border border-white/6 w-full sm:w-auto">
            {(['all', 'expense', 'income', 'transfer'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTypeFilter(t)}
                className={`min-h-[34px] sm:min-h-0 px-2 sm:px-2.5 py-1 rounded-md text-[11px] font-medium capitalize whitespace-nowrap transition cursor-pointer ${
                  typeFilter === t ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 flex-1 min-w-0">
          <select
            aria-label="Filter transactions by account"
            value={accountFilter}
            onChange={(e) => onAccountFilterChange(e.target.value)}
            className="w-full sm:w-auto min-w-0 h-[40px] sm:h-auto px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/8 text-xs text-slate-200 focus:outline-none sm:max-w-[180px] truncate cursor-pointer"
          >
            <option value="ALL" className="bg-orbit-card">All Accounts</option>
            {accounts.map((a) => (
              <option key={a} value={a} className="bg-orbit-card">
                {a}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter transactions by category"
            value={categoryFilter}
            onChange={(e) => {
              onCategoryFilterChange(e.target.value);
              setSubCategoryFilter('ALL');
            }}
            className="w-full sm:w-auto min-w-0 h-[40px] sm:h-auto px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/8 text-xs text-slate-200 focus:outline-none sm:max-w-[170px] truncate cursor-pointer"
          >
            <option value="ALL" className="bg-orbit-card">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c} className="bg-orbit-card">
                {c}
              </option>
            ))}
          </select>

          {availableSubCategories.length > 0 && (
            <select
              aria-label="Filter transactions by sub-category"
              value={subCategoryFilter}
              onChange={(e) => setSubCategoryFilter(e.target.value)}
              className="col-span-2 sm:col-span-1 w-full sm:w-auto min-w-0 h-[40px] sm:h-auto px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/8 text-xs text-slate-200 focus:outline-none sm:max-w-[170px] truncate cursor-pointer"
            >
              <option value="ALL" className="bg-orbit-card">All Sub-Categories</option>
              {availableSubCategories.map((sub) => (
                <option key={sub} value={sub} className="bg-orbit-card">
                  {sub}
                </option>
              ))}
            </select>
          )}
        </div>

        {(search || typeFilter !== 'all' || accountFilter !== 'ALL' || categoryFilter !== 'ALL' || subCategoryFilter !== 'ALL') && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setTypeFilter('all');
              onAccountFilterChange('ALL');
              onCategoryFilterChange('ALL');
              setSubCategoryFilter('ALL');
            }}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] text-slate-300 transition"
          >
            <X className="w-3 h-3" /> Reset
          </button>
        )}

        <span className="hidden sm:inline ml-auto text-[11px] text-slate-500 font-mono-num">
          {filtered.length} matching
        </span>
      </div>

      {/* Grouped Ledger */}
      <div className="space-y-4">
        {groupedByDay.map((group) => (
          <div key={group.dateLabel} className="rounded-2xl bg-orbit-card border border-white/8 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2.5 bg-white/[0.02] border-b border-white/6">
              <span className="text-xs font-semibold text-slate-300">{group.dateLabel}</span>
              <span
                className={`text-xs font-mono-num font-medium ${
                  group.dayNet >= 0 ? 'text-emerald-400' : 'text-slate-400'
                }`}
              >
                {group.dayNet >= 0 ? '+' : ''}
                {formatINR(group.dayNet)}
              </span>
            </div>

            <div className="divide-y divide-white/5">
              {group.items.map((t) => {
                const iconStyle = getCategoryIcon(t.category, t.type, 'w-4 h-4', customCategoryIcons);
                const isSelected = selectedIds.has(t.id);
                const runningBal = runningBalanceMap.get(t.id);

                return (
                  <div
                    key={t.id}
                    onClick={() => (selectMode ? toggleSelect(t.id) : onEditTransaction(t))}
                    className={`orbit-tap group w-full min-h-[54px] flex items-start sm:items-center justify-between gap-2.5 sm:gap-3 px-3.5 sm:px-4 py-3 hover:bg-white/[0.025] transition text-left cursor-pointer ${
                      isSelected ? 'bg-indigo-500/10' : ''
                    }`}
                  >
                    <div className="flex items-start sm:items-center gap-3 min-w-0">
                      {selectMode && (
                        <span className="text-indigo-400 mt-1 sm:mt-0 shrink-0">
                          {isSelected ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4 text-slate-500" />}
                        </span>
                      )}

                      <span
                        onClick={(e) => {
                          if (!selectMode && t.type !== 'transfer') {
                            e.stopPropagation();
                            onCustomizeCategoryIcon(t.category);
                          }
                        }}
                        title={t.type !== 'transfer' ? `Click to change icon for ${t.category}` : undefined}
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 sm:mt-0 hover:scale-105 transition ${iconStyle.bg} ${iconStyle.text}`}
                      >
                        {iconStyle.icon}
                      </span>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-white">
                            {t.type === 'transfer' ? `${t.account} → ${t.toAccount}` : t.category}
                          </span>
                          {t.type !== 'transfer' && t.subCategory && (
                            <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300">
                              › {t.subCategory}
                            </span>
                          )}
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/5 text-slate-400">
                            {t.type === 'transfer' ? 'Transfer' : t.account}
                          </span>
                        </div>
                        {t.notes && (
                          <p className="text-xs text-slate-400 mt-0.5 whitespace-pre-line line-clamp-2">
                            {t.notes}
                          </p>
                        )}
                        {t.items && t.items.length > 0 && (() => {
                          const isExpanded = expandedItemsIds.has(t.id);
                          return (
                            <div className="mt-1 space-y-1.5" onClick={(e) => e.stopPropagation()}>
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedItemsIds((prev) => {
                                    const next = new Set(prev);
                                    if (next.has(t.id)) next.delete(t.id);
                                    else next.add(t.id);
                                    return next;
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/12 border border-emerald-500/30 text-[10.5px] font-semibold text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                              >
                                <ShoppingBasket className="w-3 h-3" />
                                <span>{t.items.length} item{t.items.length === 1 ? '' : 's'}</span>
                                <ChevronDown className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                              </button>
                              {isExpanded && (
                                <div className="rounded-lg bg-orbit-bg border border-white/8 divide-y divide-white/5 text-[11px] max-w-md overflow-hidden">
                                  {t.items.map((it) => (
                                    <div key={it.id} className="flex items-center justify-between gap-2 px-2.5 py-1.5">
                                      <span className="text-slate-200 truncate">{it.name}</span>
                                      <span className="inline-flex items-center gap-2 font-mono-num shrink-0">
                                        {formatBillItemQty(it) && (
                                          <span className="text-slate-400">{formatBillItemQty(it)}</span>
                                        )}
                                        <span className="font-semibold text-white">{formatINR(it.price)}</span>
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      {!selectMode && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDuplicateTransaction(t);
                          }}
                          title="Duplicate / Repeat this transaction now"
                          aria-label={`Duplicate ${t.notes || t.category}`}
                          className="orbit-tap inline-flex sm:opacity-0 sm:group-hover:opacity-100 p-1.5 rounded-lg text-slate-500 hover:text-emerald-400 hover:bg-emerald-500/10 transition-colors cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <div className="text-right">
                        <div
                          className={`text-sm font-semibold font-mono-num ${
                            t.type === 'income'
                              ? 'text-emerald-400'
                              : t.type === 'transfer'
                              ? 'text-indigo-300'
                              : 'text-slate-100'
                          }`}
                        >
                          {t.type === 'income' ? '+' : t.type === 'expense' ? '-' : ''}
                          {formatINR(t.amount)}
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono-num flex items-center justify-end gap-1.5">
                          <span>
                            {new Date(t.timestamp).toLocaleTimeString('en-US', {
                              hour: 'numeric',
                              minute: '2-digit',
                            })}
                          </span>
                          {runningBal !== undefined && (
                            <span className="text-emerald-400/80">· Bal {formatINR(runningBal)}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}

        {filtered.length === 0 && (
          <div className="rounded-2xl bg-orbit-card border border-white/8 p-12 text-center">
            <p className="text-sm text-slate-400">No transactions match your filters.</p>
          </div>
        )}

        {filtered.length > visibleCount && (
          <div className="text-center pt-2">
            <button
              onClick={() => setVisibleCount((c) => c + 80)}
              className="px-5 py-2.5 rounded-xl bg-orbit-card border border-white/10 hover:border-emerald-500/40 text-xs font-semibold text-slate-200 transition"
            >
              Load more ({filtered.length - visibleCount} remaining)
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
