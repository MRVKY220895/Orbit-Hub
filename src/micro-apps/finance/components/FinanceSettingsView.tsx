import React, { useRef, useState } from 'react';
import { getCurrencySymbol } from '../../../core/currency';
import {
  Tags,
  ShieldAlert,
  Plus,
  Trash2,
  AlertTriangle,
  Database,
  Download,
  Upload,
  RotateCcw,
  FileJson,
  FileSpreadsheet,
  Palette,
  Sun,
  Moon,
  SlidersHorizontal,
  Type,
} from 'lucide-react';
import type { FontStyleMode, TextSizeMode, ThemeMode } from '../../../core/types';
import { createDefaultPaydayPlan, type ComputedAccount } from '../store';
import { getCategoryIcon } from '../icons';
import { CategoriesView } from './CategoriesView';
import type {
  CategoryBudget,
  CategoryKind,
  CustomIconConfig,
  FinanceDatabase,
  PaydayPlan,
  Transaction,
} from '../types';

interface FinanceSettingsViewProps {
  db: FinanceDatabase;
  accounts: ComputedAccount[];
  transactions: Transaction[];
  allCategories: string[];
  archivedCategories: string[];
  subCategoriesMap?: Record<string, string[]>;
  budgets: CategoryBudget[];
  selectedMonth: string;
  categoryKinds?: Record<string, CategoryKind>;
  customCategoryIcons?: Record<string, CustomIconConfig>;
  theme: ThemeMode;
  fontStyle: FontStyleMode;
  textSize: TextSizeMode;
  onToggleTheme: () => void;
  onChangeFontStyle: (mode: FontStyleMode) => void;
  onChangeTextSize: (size: TextSizeMode) => void;
  onSavePaydayPlan: (next: PaydayPlan) => void;
  onAddCategory: (name: string) => void;
  onAddSubCategory: (parent: string, subName: string) => void;
  onRemoveSubCategory: (parent: string, subName: string) => void;
  onArchiveCategory: (name: string) => void;
  onRestoreCategory: (name: string) => void;
  onDeleteArchivedCategory: (name: string) => void;
  onMergeCategories: (source: string, target: string) => void;
  onMergeSubCategories?: (sourceCat: string, sourceSub: string, targetCat: string, targetSub: string) => void;
  onSetCategoryKind: (category: string, kind: CategoryKind) => void;
  onSaveBudget: (category: string, limit: number) => void;
  onDeleteBudget: (category: string) => void;
  onCustomizeIcon: (name: string) => void;
  onOpenCategoryLedger: (name: string) => void;
  onExportFullFinanceJSON: () => void;
  onImportFullFinanceJSON: (file: File) => void;
  onExportCSV: () => void;
  onImportCSV: (file: File) => void;
  onResetAllFinance: () => void;
}

type SettingsSection = 'appearance' | 'categories' | 'caps' | 'payday' | 'data';

export const FinanceSettingsView: React.FC<FinanceSettingsViewProps> = ({
  db,
  accounts,
  transactions,
  allCategories,
  archivedCategories,
  subCategoriesMap = {},
  budgets,
  selectedMonth: _selectedMonth,
  categoryKinds,
  customCategoryIcons,
  theme,
  fontStyle,
  textSize,
  onToggleTheme,
  onChangeFontStyle,
  onChangeTextSize,
  onSavePaydayPlan,
  onAddCategory,
  onAddSubCategory,
  onRemoveSubCategory,
  onArchiveCategory,
  onRestoreCategory,
  onDeleteArchivedCategory,
  onMergeCategories,
  onMergeSubCategories,
  onSetCategoryKind,
  onSaveBudget,
  onDeleteBudget,
  onCustomizeIcon,
  onOpenCategoryLedger,
  onExportFullFinanceJSON,
  onImportFullFinanceJSON,
  onExportCSV,
  onImportCSV,
  onResetAllFinance,
}) => {
  const [section, setSection] = useState<SettingsSection>('appearance');
  const [newCategory, setNewCategory] = useState(allCategories[0] || '');
  const [newLimit, setNewLimit] = useState('');
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [resetText, setResetText] = useState('');
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);

  const plan = db.paydayPlan || createDefaultPaydayPlan('Primary', accounts[0]?.name || '');
  const updatePaydayPlan = (partial: Partial<PaydayPlan>) => {
    onSavePaydayPlan({
      ...plan,
      ...partial,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAddCap = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(newLimit);
    if (!newCategory || Number.isNaN(num) || num <= 0) return;
    onSaveBudget(newCategory, num);
    setNewLimit('');
  };

  const navItems: Array<{
    id: SettingsSection;
    label: string;
    desc: string;
    icon: React.ReactNode;
    badge?: string;
  }> = [
    {
      id: 'appearance',
      label: 'Appearance & Display',
      desc: 'Theme, font style & text size',
      icon: <Palette className="w-4 h-4" />,
    },
    {
      id: 'categories',
      label: 'Categories & Icons',
      desc: 'Add, archive, merge & customize',
      icon: <Tags className="w-4 h-4" />,
      badge: String(allCategories.length - archivedCategories.length),
    },
    {
      id: 'caps',
      label: 'Spending Caps',
      desc: 'Monthly limits per category',
      icon: <ShieldAlert className="w-4 h-4" />,
      badge: budgets.length > 0 ? String(budgets.length) : undefined,
    },
    {
      id: 'payday',
      label: 'Payday & UPI Defaults',
      desc: `Hub bank, ${getCurrencySymbol()}1L limit & guide rules`,
      icon: <SlidersHorizontal className="w-4 h-4" />,
    },
    {
      id: 'data',
      label: 'Import, Export & Reset',
      desc: 'Full JSON backup, CSV & reset',
      icon: <Database className="w-4 h-4" />,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="pb-4 border-b border-white/8">
        <h2 className="text-lg font-bold text-white tracking-tight">Settings & Customization</h2>
        <p className="text-xs text-slate-400">
          All app preferences, categories, spending caps, payday defaults, backups, and reset controls in one place
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Navigation Sidebar */}
        <div className="lg:col-span-3 flex flex-wrap lg:flex-col gap-1.5 pb-1 lg:pb-0">
          {navItems.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl border text-left transition shrink-0 lg:w-full ${
                  active
                    ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-400'
                    : 'bg-orbit-card border-white/6 text-slate-300 hover:border-white/15 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="shrink-0">{item.icon}</span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{item.label}</div>
                    <div className="hidden lg:block text-[10px] text-slate-500 truncate">{item.desc}</div>
                  </div>
                </div>
                {item.badge && (
                  <span className="text-[10px] font-mono-num px-1.5 py-0.5 rounded-md bg-white/8 text-slate-300 shrink-0">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Right Content Area */}
        <div className="lg:col-span-9 min-w-0">
          {/* SECTION 1: APPEARANCE & DISPLAY */}
          {section === 'appearance' && (
            <div className="space-y-5">
              {/* Theme Mode */}
              <div className="rounded-2xl bg-orbit-card border border-white/8 p-5 space-y-3.5">
                <div>
                  <h3 className="text-sm font-bold text-white">Theme Mode</h3>
                  <p className="text-xs text-slate-400">Choose between Obsidian Dark and Crisp Paper Light mode</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => theme !== 'dark' && onToggleTheme()}
                    className={`p-4 rounded-xl border text-left flex items-center gap-3 transition ${
                      theme === 'dark'
                        ? 'bg-emerald-500/12 border-emerald-500/45'
                        : 'bg-orbit-bg border-white/8 hover:border-white/20'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-slate-900 border border-white/10 flex items-center justify-center text-amber-400 shrink-0">
                      <Moon className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white">Obsidian Dark</div>
                      <div className="text-[11px] text-slate-400">Low-glare dark workspace for desktop & night</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => theme !== 'light' && onToggleTheme()}
                    className={`p-4 rounded-xl border text-left flex items-center gap-3 transition ${
                      theme === 'light'
                        ? 'bg-emerald-500/12 border-emerald-500/45'
                        : 'bg-orbit-bg border-white/8 hover:border-white/20'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                      <Sun className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white">Paper Light</div>
                      <div className="text-[11px] text-slate-400">High-contrast daylight reading theme</div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Typography & Font Style */}
              <div className="rounded-2xl bg-orbit-card border border-white/8 p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <Type className="w-4 h-4 text-indigo-400" />
                  <div>
                    <h3 className="text-sm font-bold text-white">Typography & Text Scale</h3>
                    <p className="text-xs text-slate-400">Applies instantly across every tab in Orbit Hub</p>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    Font Style
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {(
                      [
                        { id: 'jakarta', label: 'Jakarta', sub: 'Clean Modern' },
                        { id: 'outfit', label: 'Outfit', sub: 'Geometric' },
                        { id: 'editorial', label: 'Editorial', sub: 'Serif Headings' },
                        { id: 'mono', label: 'Mono', sub: 'Technical' },
                      ] as Array<{ id: FontStyleMode; label: string; sub: string }>
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => onChangeFontStyle(f.id)}
                        className={`p-3 rounded-xl border text-left transition ${
                          fontStyle === f.id
                            ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-400'
                            : 'bg-orbit-bg border-white/8 text-slate-300 hover:border-white/20'
                        }`}
                      >
                        <div className="text-xs font-bold">{f.label}</div>
                        <div className="text-[10px] text-slate-500 mt-0.5">{f.sub}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    Text Size
                  </label>
                  <div className="grid grid-cols-3 gap-2.5 max-w-md">
                    {(
                      [
                        { id: 'compact', label: 'Compact' },
                        { id: 'default', label: 'Default' },
                        { id: 'large', label: 'Large' },
                      ] as Array<{ id: TextSizeMode; label: string }>
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onChangeTextSize(s.id)}
                        className={`py-2.5 rounded-xl border text-xs font-semibold transition ${
                          textSize === s.id
                            ? 'bg-indigo-500/20 border-indigo-500/45 text-indigo-300'
                            : 'bg-orbit-bg border-white/8 text-slate-300 hover:border-white/20'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 2: CATEGORIES & ICONS */}
          {section === 'categories' && (
            <CategoriesView
              transactions={transactions}
              allCategories={allCategories}
              archivedCategories={archivedCategories}
              subCategoriesMap={subCategoriesMap}
              categoryKinds={categoryKinds}
              customCategoryIcons={customCategoryIcons}
              onAddCategory={onAddCategory}
              onAddSubCategory={onAddSubCategory}
              onRemoveSubCategory={onRemoveSubCategory}
              onArchiveCategory={onArchiveCategory}
              onRestoreCategory={onRestoreCategory}
              onDeleteArchivedCategory={onDeleteArchivedCategory}
              onMergeCategories={onMergeCategories}
              onMergeSubCategories={onMergeSubCategories}
              onSetCategoryKind={onSetCategoryKind}
              onCustomizeIcon={onCustomizeIcon}
              onOpenCategoryLedger={onOpenCategoryLedger}
            />
          )}

          {/* SECTION 3: CUSTOM CATEGORY CAPS (Clean Configuration Only) */}
          {section === 'caps' && (
            <div className="space-y-5">
              <div className="rounded-2xl bg-orbit-card border border-white/8 p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-white">Custom Monthly Spending Caps</h3>
                  <p className="text-xs text-slate-400">
                    Configure monthly spending cap limits per category (live spend tracking is shown in Overview & New Transaction Preview)
                  </p>
                </div>

                <form
                  onSubmit={handleAddCap}
                  className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end p-3.5 rounded-xl bg-orbit-bg border border-white/6"
                >
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] text-slate-400 mb-1">Category</label>
                    <select
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                    >
                      {allCategories
                        .filter((c) => !archivedCategories.includes(c))
                        .map((c) => (
                          <option key={c} value={c} className="bg-orbit-card">
                            {c}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">{`Monthly Limit (${getCurrencySymbol()})`}</label>
                    <input
                      type="number"
                      min="1"
                      step="100"
                      required
                      placeholder="e.g. 10000"
                      value={newLimit}
                      onChange={(e) => setNewLimit(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs h-[34px] transition"
                  >
                    <Plus className="w-3.5 h-3.5" /> Save Cap
                  </button>
                </form>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {budgets.map((b) => {
                    const catStyle = getCategoryIcon(b.category, 'expense', 'w-4 h-4', customCategoryIcons);

                    return (
                      <div
                        key={b.category}
                        className="rounded-xl bg-orbit-bg border border-white/8 px-3.5 py-3 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${catStyle.bg} ${catStyle.text}`}>
                            {catStyle.icon}
                          </span>
                          <span className="text-xs font-semibold text-white truncate">{b.category}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <div className="flex items-center gap-1 text-xs font-mono-num">
                            <span className="text-slate-500">{`${getCurrencySymbol()}`}</span>
                            <input
                              type="number"
                              min="1"
                              step="100"
                              value={b.monthlyLimit}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value);
                                if (!Number.isNaN(val) && val > 0) onSaveBudget(b.category, val);
                              }}
                              className="w-24 px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-right text-white font-semibold focus:border-emerald-500 focus:outline-none"
                            />
                            <span className="text-[10px] text-slate-500">/mo</span>
                          </div>
                          <button
                            onClick={() => onDeleteBudget(b.category)}
                            title="Remove spending cap"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  {budgets.length === 0 && (
                    <p className="text-xs text-slate-500 py-8 text-center col-span-full">
                      No custom category caps configured yet.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* SECTION 4: PAYDAY & UPI DEFAULTS */}
          {section === 'payday' && (
            <div className="rounded-2xl bg-orbit-card border border-white/8 p-5 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-white">Payday Split & UPI Defaults</h3>
                <p className="text-xs text-slate-400">
                  Configure your primary source hub bank, daily UPI transfer cap, and Step-by-Step Guide behavior
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Primary Hub Account</label>
                  <select
                    value={plan.hubAccount}
                    onChange={(e) => updatePaydayPlan({ hubAccount: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
                  >
                    {accounts.map((a) => (
                      <option key={a.name} value={a.name} className="bg-orbit-card">
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">{`Daily UPI Limit per Account (${getCurrencySymbol()})`}</label>
                  <input
                    type="number"
                    step="10000"
                    value={plan.upiDailyLimit ?? 100000}
                    onChange={(e) =>
                      updatePaydayPlan({ upiDailyLimit: Math.max(10000, parseFloat(e.target.value) || 100000) })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-orbit-bg border border-white/6 flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={plan.runbookIncludePayouts !== false}
                    onChange={(e) => updatePaydayPlan({ runbookIncludePayouts: e.target.checked })}
                    className="accent-emerald-500"
                  />
                  <span>Include Pending Direct Payouts inside the Step-by-Step Payday Transfer Guide</span>
                </label>

                <button
                  type="button"
                  onClick={() =>
                    updatePaydayPlan({
                      runbookOrder: [],
                      runbookHiddenKeys: [],
                      runbookIncludePayouts: true,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-slate-300 transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset Guide Order
                </button>
              </div>
            </div>
          )}

          {/* SECTION 5: IMPORT, EXPORT & RESET */}
          {section === 'data' && (
            <div className="space-y-5">
              <input
                ref={jsonInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onImportFullFinanceJSON(file);
                  e.target.value = '';
                }}
              />
              <input
                ref={csvInputRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onImportCSV(file);
                  e.target.value = '';
                }}
              />

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {[
                  { label: 'Transactions', count: transactions.length },
                  { label: 'Accounts', count: db.accounts.length },
                  { label: 'Envelopes', count: db.paydayPlan?.envelopes.length || 0 },
                  { label: 'Goals & Bills', count: (db.goals?.length || 0) + (db.recurringBills?.length || 0) },
                  {
                    label: 'Wealth & Loans',
                    count:
                      (db.wealthProfile?.sips.length || 0) +
                      (db.wealthProfile?.assets.length || 0) +
                      (db.wealthProfile?.liabilities.length || 0) +
                      (db.wealthProfile?.insurances.length || 0),
                  },
                  { label: 'Split Groups', count: db.splitGroups?.length || 0 },
                ].map((item) => (
                  <div key={item.label} className="p-3.5 rounded-xl bg-orbit-card border border-white/8">
                    <span className="block text-[10px] uppercase tracking-wider text-slate-500">{item.label}</span>
                    <span className="text-lg font-bold font-mono-num text-white">{item.count}</span>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl bg-orbit-card border border-emerald-500/25 p-5 space-y-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                      <FileJson className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">Complete Finance Backup (.json)</h3>
                      <p className="text-xs text-slate-400">
                        Includes Ledger, Accounts, Payday, Buckets, Targets, Bills, Wealth/Loans, Splits & Categories.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={onExportFullFinanceJSON}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold transition"
                    >
                      <Download className="w-3.5 h-3.5" /> Export All (.json)
                    </button>
                    <button
                      type="button"
                      onClick={() => jsonInputRef.current?.click()}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-semibold transition"
                    >
                      <Upload className="w-3.5 h-3.5" /> Import Backup (.json)
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl bg-orbit-card border border-white/8 p-5 space-y-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center shrink-0">
                      <FileSpreadsheet className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">Transactions Ledger (.csv)</h3>
                      <p className="text-xs text-slate-400">
                        Export transactions to Excel/Sheets or import a bank/app CSV transaction export.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={onExportCSV}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-semibold transition"
                    >
                      <Download className="w-3.5 h-3.5" /> Export Ledger (.csv)
                    </button>
                    <button
                      type="button"
                      onClick={() => csvInputRef.current?.click()}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-semibold transition"
                    >
                      <Upload className="w-3.5 h-3.5" /> Import Ledger (.csv)
                    </button>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-rose-500/[0.05] border border-rose-500/30 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="text-sm font-bold text-rose-400">Danger Zone — Reset All Finance Data</h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Permanently clears all transactions, accounts, payday splits, goals, bills, wealth/SIPs/loans, and group splits for this profile.
                      </p>
                    </div>
                  </div>

                  {!showResetConfirm && (
                    <button
                      type="button"
                      onClick={() => {
                        setResetText('');
                        setShowResetConfirm(true);
                      }}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 text-xs font-semibold transition shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Reset Everything
                    </button>
                  )}
                </div>

                {showResetConfirm && (
                  <div className="rounded-xl bg-orbit-bg border border-rose-500/40 p-4 space-y-3">
                    <p className="text-xs text-slate-200">
                      Type <strong className="font-mono-num text-rose-400">RESET</strong> below to confirm wiping the entire Finance section:
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        autoFocus
                        placeholder="Type RESET to confirm"
                        value={resetText}
                        onChange={(e) => setResetText(e.target.value)}
                        className="px-3 py-2 rounded-xl bg-orbit-card border border-rose-500/40 text-xs font-mono-num text-white focus:outline-none w-52"
                      />
                      <button
                        type="button"
                        disabled={resetText.trim().toUpperCase() !== 'RESET'}
                        onClick={() => {
                          onResetAllFinance();
                          setShowResetConfirm(false);
                          setResetText('');
                        }}
                        className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-35 text-white text-xs font-bold transition"
                      >
                        Confirm Permanent Reset
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowResetConfirm(false);
                          setResetText('');
                        }}
                        className="px-3 py-2 rounded-xl bg-white/5 text-slate-400 hover:text-white text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
